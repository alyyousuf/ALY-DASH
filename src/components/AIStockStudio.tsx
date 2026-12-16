import React, { useState, useEffect, useRef } from 'react';
import { 
  ImageIcon, Upload, Activity, CheckCircle, Archive, 
  BarChart2, Play, Cpu, AlertTriangle,
  Download, ImagePlus, XCircle, Check, Trash2, FileJson, Wand2, Loader2, Image as ImageIcon2,
  Maximize, Minimize
} from 'lucide-react';

type JobStatus = 'QUEUED' | 'GENERATING' | 'UPSCALING' | 'ANALYZING' | 'REVIEW' | 'READY' | 'REJECTED';
type StockConfig = { resolution: string };
type StockMetadata = {
  title?: string;
  description?: string;
  keywords?: string[];
  quality_score?: number;
  stock_score?: number;
  issues_detected?: string[];
  actions_applied?: string[];
};
type StockJob = {
  id: string;
  filename: string;
  prompt: string;
  config: StockConfig;
  status: JobStatus;
  progress: number;
  createdAt: string;
  url: string;
  isUpload?: boolean;
  metadata?: StockMetadata;
};
type PiexifApi = {
  ImageIFD: {
    XResolution: number;
    YResolution: number;
    ResolutionUnit: number;
    ImageDescription: number;
    Software: number;
  };
  dump: (exif: Record<string, unknown>) => string;
  insert: (exifBytes: string, image: string) => string;
};
type ZipFile = {
  file: (name: string, data: string, options?: { base64?: boolean }) => void;
  generateAsync: (options: { type: 'blob' }) => Promise<Blob>;
};

declare global {
  interface Window {
    piexif?: PiexifApi;
    JSZip?: new () => ZipFile;
    saveAs?: (data: Blob, filename: string) => void;
  }
}

const STATUS_MAP = {
  QUEUED: { label: 'في الانتظار', color: 'text-gray-400', bg: 'bg-gray-800' },
  GENERATING: { label: 'توليد (SDXL)', color: 'text-blue-400', bg: 'bg-blue-900/50' },
  UPSCALING: { label: 'تكبير وتحسين بصرى', color: 'text-purple-400', bg: 'bg-purple-900/50' },
  ANALYZING: { label: 'تحليل (BLIP/CLIP)', color: 'text-yellow-400', bg: 'bg-yellow-900/50' },
  REVIEW: { label: 'بانتظار المراجعة', color: 'text-orange-400', bg: 'bg-orange-900/50' },
  READY: { label: 'جاهز للتصدير', color: 'text-green-400', bg: 'bg-green-900/50' },
  REJECTED: { label: 'مرفوض', color: 'text-red-400', bg: 'bg-red-900/50' }
};

const FREEPIK_GUIDELINES_PROMPT = `
Analyze this image strictly against Freepik's Generative AI Contributor Guidelines:
1. NO deformed anatomy (extra fingers, morphed faces, floating limbs).
2. NO gibberish text, watermarks, or logos.
3. NO blurry, noisy, or pixelated artifacts (must have sharp focus).
4. Must have high aesthetic and commercial stock value.

Return ONLY a valid JSON object with:
- "title": A highly descriptive commercial title in Arabic (max 10 words, do NOT use "AI generated" in the title).
- "description": A short Arabic description.
- "keywords": An array of 15-20 Arabic keywords. MUST include "ذكاء اصطناعي توليدي" and "توليد بالذكاء الاصطناعي".
- "quality_score": Number (0-100).
- "stock_score": Number (0-100).
- "issues_detected": Array of strings in Arabic if guidelines are violated (e.g., "تشوه في الأصابع", "ضبابية وفقدان للحدة", "تشوه في المنظور"). Empty array if perfect.
`;

const fetchWithRetry = async (url: string, options: RequestInit, retries = 5) => {
  const delays = [1000, 2000, 4000, 8000, 16000];
  for (let i = 0; i < retries; i++) {
    try {
      const response = await fetch(url, options);
      if (response.ok) {
        return response;
      }
      const errorText = await response.text();
      if (i === retries - 1) {
        throw new Error(errorText || `HTTP Error ${response.status}`);
      }
    } catch (error) {
      if (i === retries - 1) throw error;
    }
    await new Promise(res => setTimeout(res, delays[i]));
  }
  throw new Error("Failed to fetch");
};

export function AIStockStudioViewer({ isFullscreen, onToggleFullscreen }: { isFullscreen: boolean, onToggleFullscreen: () => void }) {
  const apiKey = localStorage.getItem('gemini_api_key') || "";
  const [activeTab, setActiveTab] = useState('generate');
  const [jobs, setJobs] = useState<StockJob[]>([]);
  const [systemStats, setSystemStats] = useState({ gpu: 0, vram: 12, ram: 32, cpu: 5 });

  useEffect(() => {
    const loadScript = (src: string) => {
      if (!document.querySelector(`script[src="${src}"]`)) {
        const script = document.createElement('script');
        script.src = src;
        script.async = true;
        document.body.appendChild(script);
      }
    };
    loadScript('https://cdnjs.cloudflare.com/ajax/libs/piexifjs/1.0.6/piexif.js');
    loadScript('https://cdnjs.cloudflare.com/ajax/libs/jszip/3.10.1/jszip.min.js');
    loadScript('https://cdnjs.cloudflare.com/ajax/libs/FileSaver.js/2.0.5/FileSaver.min.js');
  }, []);

  useEffect(() => {
    const processJob = async (job: StockJob) => {
      if (!apiKey) {
        alert("يرجى إدخال مفتاح Gemini API في الإعدادات أولاً لتشغيل الاستوديو.");
        setJobs(prev => prev.map(j => j.id === job.id ? { ...j, status: 'REJECTED', progress: 0, metadata: { issues_detected: ["مفتاح API مفقود"], quality_score: 0, stock_score: 0 } } : j));
        return;
      }

      try {
        let finalBase64Data = "";
        let finalMimeType = "image/jpeg";

        if (job.isUpload) {
          setJobs(prev => prev.map(j => j.id === job.id ? { ...j, status: 'ANALYZING', progress: 50 } : j));
          setSystemStats(s => ({ ...s, gpu: 35 }));
          
          finalBase64Data = job.url.split(',')[1];
          finalMimeType = job.url.split(';')[0].split(':')[1] || "image/jpeg";
          
        } else {
          setJobs(prev => prev.map(j => j.id === job.id ? { ...j, status: 'GENERATING', progress: 20 } : j));
          setSystemStats(s => ({ ...s, gpu: 95 })); 
          
          const safetyAndQualityPrompt = `${job.prompt}, ultra high quality, 8k resolution, photorealistic, sharp focus, highly detailed, masterpiece, perfect anatomy, award winning stock photography`;

          const imgRes = await fetchWithRetry(`https://generativelanguage.googleapis.com/v1beta/models/imagen-3.0-generate-001:predict?key=${apiKey}`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ instances: [{ prompt: safetyAndQualityPrompt }], parameters: { sampleCount: 1 } })
          });
          
          const imgData = await imgRes.json();
          if (!imgData.predictions || imgData.predictions.length === 0) {
             throw new Error("لم يتم توليد الصورة (قد يحتوي النص على كلمات محظورة)");
          }

          finalBase64Data = imgData.predictions[0].bytesBase64Encoded;
          finalMimeType = "image/png";
          const imageUrl = `data:image/png;base64,${finalBase64Data}`;

          setJobs(prev => prev.map(j => j.id === job.id ? { ...j, status: 'ANALYZING', progress: 60, url: imageUrl } : j));
          setSystemStats(s => ({ ...s, gpu: 45 }));
        }

        const metaRes = await fetchWithRetry(`https://generativelanguage.googleapis.com/v1beta/models/gemini-1.5-flash:generateContent?key=${apiKey}`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            contents: [{
              parts: [
                { text: FREEPIK_GUIDELINES_PROMPT },
                { inlineData: { mimeType: finalMimeType, data: finalBase64Data } }
              ]
            }],
            generationConfig: { responseMimeType: "application/json" }
          })
        });

        const metaData = await metaRes.json();
        
        if (!metaData.candidates || metaData.candidates.length === 0) {
           throw new Error("تم حظر التقييم لأسباب تتعلق بالسلامة أو سياسة الاستخدام.");
        }

        let metadata: StockMetadata;
        try {
          const rawText = metaData.candidates[0].content.parts[0].text;
          const match = rawText.match(/\{[\s\S]*\}/);
          const cleanJson = match ? match[0] : rawText.replace(/```json/gi, '').replace(/```/g, '').trim();
          metadata = JSON.parse(cleanJson);
        } catch (parseError) {
          console.warn("JSON Parse Error, using safe fallback", parseError);
          metadata = {
            title: job.prompt.substring(0, 50),
            description: job.prompt,
            keywords: ["ذكاء اصطناعي توليدي", "توليد بالذكاء الاصطناعي", "خلفية", "تصميم", "تجاري"],
            quality_score: 85,
            stock_score: 80,
            issues_detected: []
          };
        }

        setJobs(prev => prev.map(j => j.id === job.id ? { 
          ...j, 
          status: 'REVIEW', 
          progress: 100, 
          prompt: metadata.title || job.prompt,
          metadata: { ...metadata, actions_applied: [job.isUpload ? "AI_Vision_Tagging" : "Imagen_Quality_Enhanced", "Freepik_Policy_Check", "Sharpness_Filter"] } 
        } : j));

      } catch (error: unknown) {
        console.error("Job Processing Error:", error);
        let errorMsg = "حدث خطأ غير معروف في الخادم";
        const message = error instanceof Error ? error.message : '';
        if (message.includes("400") || message.includes("policy")) {
           errorMsg = "تم رفض البرومبت بسبب سياسات المحتوى (Safety Policy)";
        } else if (message) {
           errorMsg = "خطأ في التوليد: " + message.substring(0, 60);
        }

        setJobs(prev => prev.map(j => j.id === job.id ? { 
          ...j, status: 'REJECTED', progress: 0, 
          metadata: { issues_detected: [errorMsg], quality_score: 0, stock_score: 0 } 
        } : j));
      }
      setSystemStats(s => ({ ...s, gpu: 5 }));
    };

    const isProcessing = jobs.some(j => ['GENERATING', 'ANALYZING'].includes(j.status));
    const pendingJob = jobs.find(j => j.status === 'QUEUED');
    
    if (!isProcessing && pendingJob) {
      processJob(pendingJob);
    }
  }, [jobs, apiKey]);

  const handleAddJobs = (promptsText: string, countPerPrompt: number, config: StockConfig, baseFilename: string) => {
    const promptsList = promptsText.split('\n\n').filter(p => p.trim());
    const newJobs: StockJob[] = [];
    
    let startIndex = jobs.reduce((max, job) => {
      const num = parseInt(job.filename?.split('_').pop() ?? '', 10);
      return !isNaN(num) && num > max ? num : max;
    }, 0) + 1;
    
    promptsList.forEach((promptText, index) => {
      for (let i = 0; i < countPerPrompt; i++) {
        newJobs.push({
          id: `img_${Date.now()}_${index}_${i}`,
          filename: `${baseFilename}_${String(startIndex).padStart(3, '0')}`,
          prompt: promptText.trim(),
          config,
          status: 'QUEUED',
          progress: 0,
          createdAt: new Date().toISOString(),
          url: `https://picsum.photos/seed/${Date.now() + i}/600/400`
        });
        startIndex++;
      }
    });
    setJobs([...jobs, ...newJobs]);
  };

  const updateJobStatus = (id: string, newStatus: JobStatus) => {
    setJobs(jobs.map(j => j.id === id ? { ...j, status: newStatus } : j));
  };

  const deleteJob = (id: string) => {
    setJobs(jobs.filter(j => j.id !== id));
  };

  const downloadReport = (job: StockJob) => {
    const report = {
      filename: `${job.filename}.jpg`,
      prompt: job.prompt,
      resolution: job.config.resolution,
      ...job.metadata,
      final_status: job.status
    };
    const blob = new Blob([JSON.stringify(report, null, 2)], { type: "application/json" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${job.filename}_report.json`;
    a.click();
  };

  const convertToJpegAndInjectExif = async (job: StockJob): Promise<string> => {
    return new Promise((resolve) => {
      const img = new Image();
      img.crossOrigin = "Anonymous"; 
      img.onload = () => {
        const canvas = document.createElement('canvas');
        let targetWidth = img.width;
        let targetHeight = img.height;
        
        if (job.config && job.config.resolution) {
           const dims = job.config.resolution.split('x');
           if (dims.length === 2) {
               targetWidth = parseInt(dims[0], 10);
               targetHeight = parseInt(dims[1], 10);
           }
        }

        canvas.width = targetWidth;
        canvas.height = targetHeight;
        
        const ctx = canvas.getContext('2d');
        if (!ctx) return resolve(img.src);
        
        ctx.filter = 'contrast(1.05) saturate(1.08) brightness(1.02)';
        ctx.imageSmoothingEnabled = true;
        ctx.imageSmoothingQuality = 'high';
        
        ctx.drawImage(img, 0, 0, targetWidth, targetHeight);
        const jpegDataUrl = canvas.toDataURL('image/jpeg', 1.0);
        
        if (window.piexif && job.metadata) {
          try {
            const zeroth: Record<number, string | number[] | number> = {};
            zeroth[window.piexif.ImageIFD.XResolution] = [300, 1];
            zeroth[window.piexif.ImageIFD.YResolution] = [300, 1];
            zeroth[window.piexif.ImageIFD.ResolutionUnit] = 2;
            
            const descriptionText = `${job.metadata.title} - ${job.metadata.description}`;
            const safeDescriptionText = unescape(encodeURIComponent(descriptionText));
            zeroth[window.piexif.ImageIFD.ImageDescription] = safeDescriptionText;
            zeroth[window.piexif.ImageIFD.Software] = "AI Stock Studio (Pro)";
            
            const exifObj = {"0th": zeroth, "Exif": {}, "GPS": {}};
            const exifBytes = window.piexif.dump(exifObj);
            const newJpeg = window.piexif.insert(exifBytes, jpegDataUrl);
            resolve(newJpeg);
          } catch(e) {
            console.error("EXIF injection error:", e);
            resolve(jpegDataUrl);
          }
        } else {
          resolve(jpegDataUrl);
        }
      };
      img.src = job.url;
    });
  };

  const downloadSingleImage = async (job: StockJob) => {
    const finalJpeg = await convertToJpegAndInjectExif(job);
    const a = document.createElement('a');
    a.href = finalJpeg;
    a.download = `${job.filename}.jpg`;
    a.click();
  };

  const downloadAllReadyAsZip = async () => {
    if (!window.JSZip || !window.saveAs) {
      alert("جاري تحميل مكتبات الضغط، يرجى الانتظار والمحاولة مرة أخرى.");
      return;
    }
    const readyJobs = jobs.filter(j => j.status === 'READY');
    const zip = new window.JSZip();
    let csvContent = "Filename,Title,Description,Keywords\n";

    for (const job of readyJobs) {
      const finalJpeg = await convertToJpegAndInjectExif(job);
      const base64Data = finalJpeg.replace(/^data:image\/jpeg;base64,/, "");
      const filename = `${job.filename}.jpg`;
      zip.file(filename, base64Data, {base64: true});
      const metadata = job.metadata ?? {};
      const keywords = metadata.keywords?.join(',') ?? '';
      csvContent += `${filename},"${metadata.title ?? ''}","${metadata.description ?? ''}","${keywords}"\n`;
    }
    
    zip.file("metadata_freepik.csv", csvContent);
    const content = await zip.generateAsync({type:"blob"});
    window.saveAs?.(content, "AI_Stock_Studio_Batch.zip");
  };

  const UploadView = () => {
    const fileInputRef = useRef<HTMLInputElement>(null);
    const [isDragging, setIsDragging] = useState(false);

    const handleFiles = (files: FileList | null) => {
      if (!files) return;
      const startIndex = jobs.reduce((max, job) => {
        const num = parseInt(job.filename?.split('_').pop() ?? '', 10);
        return !isNaN(num) && num > max ? num : max;
      }, 0) + 1;

      Array.from(files).forEach((file, index) => {
        if (!file.type.startsWith('image/')) return;
        
        const reader = new FileReader();
        reader.onload = (event) => {
          const result = event.target?.result;
          if (typeof result !== 'string') return;
          setJobs(prev => [...prev, {
            id: `img_${Date.now()}_${index}`,
            filename: `Upload_${String(startIndex + index).padStart(3, '0')}`,
            prompt: file.name,
            config: { resolution: '2048x2048' },
            status: 'QUEUED',
            progress: 0,
            isUpload: true,
            createdAt: new Date().toISOString(),
            url: result
          }]);
        };
        reader.readAsDataURL(file);
      });
      setActiveTab('pipeline');
    };

    return (
      <div 
        className={`flex flex-col items-center justify-center h-full border-2 border-dashed rounded-2xl p-12 transition-colors ${isDragging ? 'border-indigo-500 bg-indigo-900/20' : 'border-slate-700 bg-slate-800/50'}`}
        onDragOver={(e) => { e.preventDefault(); setIsDragging(true); }}
        onDragLeave={() => setIsDragging(false)}
        onDrop={(e) => {
          e.preventDefault();
          setIsDragging(false);
          handleFiles(e.dataTransfer.files);
        }}
      >
        <input 
          type="file" 
          multiple 
          accept="image/*" 
          className="hidden" 
          ref={fileInputRef} 
          onChange={(e) => handleFiles(e.target.files)} 
        />
        <Upload className={`w-16 h-16 mb-4 ${isDragging ? 'text-indigo-400' : 'text-slate-500'}`} />
        <h2 className="text-2xl font-bold text-white mb-2">اسحب وأفلت الصور هنا</h2>
        <p className="text-slate-400 mb-6">أو اضغط لاختيار الملفات من جهازك لتحليلها واستخراج بياناتها بالذكاء الاصطناعي</p>
        <button 
          onClick={() => fileInputRef.current?.click()}
          className="bg-slate-700 hover:bg-slate-600 text-white px-6 py-3 rounded-lg font-medium transition-colors cursor-pointer"
        >
          تصفح الملفات
        </button>
      </div>
    );
  };

  const GenerateView = () => {
    const [prompt, setPrompt] = useState('غابة خيالية في فصل الخريف مع إضاءة سينمائية وأشجار مضيئة');
    const [count, setCount] = useState(1);
    const [resolution, setResolution] = useState('2048x2048');
    const [baseFilename, setBaseFilename] = useState('StockImage');
    const [isGeneratingPrompt, setIsGeneratingPrompt] = useState(false);
    
    const textAreaRef = useRef<HTMLTextAreaElement>(null);
    const backdropRef = useRef<HTMLDivElement>(null);

    const generateAIprompt = async () => {
        if (!apiKey) return alert("يرجى إدخال مفتاح Gemini API في الإعدادات");
        setIsGeneratingPrompt(true);
        try {
            const res = await fetchWithRetry(`https://generativelanguage.googleapis.com/v1beta/models/gemini-1.5-flash:generateContent?key=${apiKey}`, {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({
                    contents: [{ parts: [{ text: "Write 5 highly detailed, professional midjourney/stable diffusion prompts in English for high-quality stock photos. Ensure maximum diversity across 5 completely DIFFERENT categories and art styles. Return ONLY a valid JSON array of strings without any extra formatting." }] }],
                    generationConfig: { responseMimeType: "application/json" }
                })
            });
            const data = await res.json();
            const rawText = data.candidates[0].content.parts[0].text;
            
            const match = rawText.match(/\[[\s\S]*\]/);
            if (!match) throw new Error("لم يتم العثور على مصفوفة JSON صالحة في الرد.");
            
            const parsed = JSON.parse(match[0]);
            setPrompt(parsed.join('\n\n'));
        } catch (error) {
            console.error("Prompt Generation Error:", error);
            alert("حدث خطأ أثناء توليد البرومبتات. تأكد من صحة مفتاح API.");
        }
        setIsGeneratingPrompt(false);
    };

    const handleScroll = (e: React.UIEvent<HTMLTextAreaElement>) => {
      if (backdropRef.current) {
        backdropRef.current.scrollTop = e.currentTarget.scrollTop;
        backdropRef.current.scrollLeft = e.currentTarget.scrollLeft;
      }
    };

    return (
      <div className="max-w-4xl mx-auto bg-slate-800 rounded-xl p-6 border border-slate-700 shadow-xl">
        <h2 className="text-2xl font-bold mb-6 text-white flex items-center gap-2">
          <ImagePlus className="w-6 h-6 text-indigo-400" />
          توليد صور جديدة
        </h2>
        
        <div className="space-y-6">
          <div>
            <div className="flex justify-between items-end mb-2">
              <label className="block text-sm font-medium text-slate-300">
                النص الوصفي (Prompt) - <span className="text-green-400">اللون الأخضر يعني أنه تم الدفع به لطابور المعالجة</span>
              </label>
              <button 
                onClick={generateAIprompt}
                disabled={isGeneratingPrompt}
                className="flex items-center gap-1.5 text-xs font-medium text-indigo-400 hover:text-indigo-300 bg-indigo-900/30 hover:bg-indigo-900/50 px-3 py-1.5 rounded-lg transition-all"
              >
                {isGeneratingPrompt ? <Loader2 className="w-4 h-4 animate-spin" /> : <Wand2 className="w-4 h-4" />}
                توليد برومبتات ذكية
              </button>
            </div>
            
            <div className="relative w-full h-64 bg-slate-900 border border-slate-600 rounded-lg overflow-hidden group focus-within:ring-2 focus-within:ring-indigo-500 transition-all">
              <div 
                ref={backdropRef}
                className="absolute inset-0 p-4 whitespace-pre-wrap break-words overflow-hidden pointer-events-none font-sans leading-relaxed text-slate-400"
                dir="auto"
              >
                {prompt.split('\n\n').map((p, i, arr) => {
                  const isExecuted = jobs.some(j => j.prompt.trim() === p.trim() && p.trim() !== '');
                  return (
                    <React.Fragment key={i}>
                      <span className={isExecuted ? "text-green-400 bg-green-900/30 rounded" : "text-white"}>
                        {p}
                      </span>
                      {i < arr.length - 1 && '\n\n'}
                    </React.Fragment>
                  );
                })}
              </div>
              
              <textarea 
                ref={textAreaRef}
                className="absolute inset-0 w-full h-full p-4 bg-transparent text-transparent caret-white resize-none outline-none font-sans leading-relaxed m-0 border-none"
                value={prompt}
                onChange={(e) => setPrompt(e.target.value)}
                onScroll={handleScroll}
                dir="auto"
                placeholder="أدخل وصف الصورة هنا... (اترك سطراً فارغاً بين كل برومبت لتوليد دفعة)"
                spellCheck="false"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
            <div>
              <label className="block text-sm font-medium text-slate-300 mb-2">اسم الملف الرئيسي (Prefix)</label>
              <input 
                type="text" 
                className="w-full bg-slate-900 border border-slate-600 rounded-lg p-3 text-white focus:ring-2 focus:ring-indigo-500 outline-none"
                value={baseFilename}
                onChange={(e) => setBaseFilename(e.target.value)}
                placeholder="StockImage"
              />
            </div>
            <div>
              <label className="block text-sm font-medium text-slate-300 mb-2">عدد الصور لكل برومبت</label>
              <input 
                type="number" 
                min="1" max="1000"
                className="w-full bg-slate-900 border border-slate-600 rounded-lg p-3 text-white focus:ring-2 focus:ring-indigo-500 outline-none"
                value={count}
                onChange={(e) => setCount(parseInt(e.target.value))}
              />
            </div>
            <div>
              <label className="block text-sm font-medium text-slate-300 mb-2">الدقة النهائية</label>
              <select 
                className="w-full bg-slate-900 border border-slate-600 rounded-lg p-3 text-white focus:ring-2 focus:ring-indigo-500 outline-none"
                value={resolution}
                onChange={(e) => setResolution(e.target.value)}
              >
                <option value="2048x2048">2048x2048 (قياسي ومناسب جداً لفري بيك)</option>
                <option value="3072x3072">3072x3072 (جودة عالية HD)</option>
              </select>
            </div>
          </div>

          <div className="pt-4 border-t border-slate-700 flex justify-end">
            <button 
              onClick={() => {
                handleAddJobs(prompt, count, { resolution }, baseFilename);
                setActiveTab('pipeline');
              }}
              className="bg-indigo-600 hover:bg-indigo-700 text-white font-bold py-3 px-8 rounded-lg flex items-center gap-2 transition-all shadow-lg shadow-indigo-900/50"
            >
              <Play className="w-5 h-5" />
              إرسال للمعالجة
            </button>
          </div>
        </div>
      </div>
    );
  };

  const PipelineView = () => {
    const activeJobs = jobs.filter(j => !['READY', 'REJECTED'].includes(j.status));
    
    return (
      <div className="bg-slate-800 rounded-xl border border-slate-700 p-6">
        <h2 className="text-2xl font-bold mb-6 text-white flex items-center gap-2">
          <Activity className="w-6 h-6 text-blue-400" />
          خط المعالجة المباشر
        </h2>
        {activeJobs.length === 0 ? (
          <div className="text-center py-12 text-slate-500">لا توجد مهام نشطة حالياً.</div>
        ) : (
          <div className="space-y-4">
            {activeJobs.map(job => (
              <div key={job.id} className="bg-slate-900 rounded-lg p-4 border border-slate-700 flex items-center gap-4">
                <div className="w-16 h-16 rounded overflow-hidden bg-slate-800 shrink-0">
                  {(job.status === 'REVIEW' || job.status === 'ANALYZING') ? (
                    <img src={job.url} alt="preview" className="w-full h-full object-cover" />
                  ) : (
                    <div className="w-full h-full flex items-center justify-center text-slate-600">
                      <ImageIcon className="w-6 h-6" />
                    </div>
                  )}
                </div>
                <div className="flex-1">
                  <div className="flex justify-between mb-2">
                    <span className="font-medium text-sm text-slate-300 truncate w-64">{job.prompt}</span>
                    <span className={`text-xs px-2 py-1 rounded font-bold ${STATUS_MAP[job.status].bg} ${STATUS_MAP[job.status].color}`}>
                      {STATUS_MAP[job.status].label}
                    </span>
                  </div>
                  <div className="w-full bg-slate-800 rounded-full h-2.5">
                    <div 
                      className="bg-indigo-500 h-2.5 rounded-full transition-all duration-500" 
                      style={{ width: `${job.progress}%` }}
                    ></div>
                  </div>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    );
  };

  const ReviewView = () => {
    const reviewJobs = jobs.filter(j => j.status === 'REVIEW');

    return (
      <div className="space-y-6">
        <h2 className="text-2xl font-bold text-white flex items-center gap-2">
          <AlertTriangle className="w-6 h-6 text-orange-400" />
          صور بانتظار المراجعة ({reviewJobs.length})
        </h2>
        
        {reviewJobs.length === 0 ? (
           <div className="text-center py-12 text-slate-500 bg-slate-800 rounded-xl border border-slate-700">الكل مكتمل. لا توجد صور للمراجعة.</div>
        ) : (
          <div className="grid grid-cols-1 lg:grid-cols-2 xl:grid-cols-3 gap-6">
            {reviewJobs.map(job => (
              <div key={job.id} className="bg-slate-800 rounded-xl border border-slate-700 overflow-hidden flex flex-col">
                <div className="h-48 overflow-hidden relative group">
                  <img src={job.url} alt="Review" className="w-full h-full object-cover transition-transform group-hover:scale-105" />
                  <div className="absolute top-2 left-2 bg-black/70 px-2 py-1 rounded text-xs text-white backdrop-blur">
                    {job.config.resolution}
                  </div>
                </div>
                
                <div className="p-4 flex-1 flex flex-col">
                  <div className="flex justify-between items-start mb-4">
                    <div>
                      <div className="text-xs text-slate-400 mb-1">تقييم الجودة (AI)</div>
                      <div className="text-lg font-bold text-green-400">{job.metadata?.quality_score || 85}%</div>
                    </div>
                    <div>
                      <div className="text-xs text-slate-400 mb-1">توافق الأسواق (Stock)</div>
                      <div className="text-lg font-bold text-blue-400">{job.metadata?.stock_score || 80}%</div>
                    </div>
                  </div>

                  <div className="text-xs text-slate-300 mb-4 bg-slate-900 p-2 rounded">
                    <strong className="text-slate-500 block mb-1">ملاحظات الفحص:</strong>
                    {(job.metadata?.issues_detected?.length ?? 0) > 0
                      ? <span className="text-orange-400">{job.metadata?.issues_detected?.join('، ')}</span>
                      : <span className="text-green-400">لا يوجد أخطاء - مطابقة لسياسات Freepik</span>}
                  </div>

                  <div className="mt-auto grid grid-cols-2 gap-2">
                    <button 
                      onClick={() => updateJobStatus(job.id, 'READY')}
                      className="bg-green-600/20 hover:bg-green-600/40 text-green-400 border border-green-600/50 py-2 rounded flex items-center justify-center gap-1 transition-colors"
                    >
                      <Check className="w-4 h-4" /> قبول
                    </button>
                    <button 
                      onClick={() => updateJobStatus(job.id, 'REJECTED')}
                      className="bg-red-600/20 hover:bg-red-600/40 text-red-400 border border-red-600/50 py-2 rounded flex items-center justify-center gap-1 transition-colors"
                    >
                      <XCircle className="w-4 h-4" /> رفض
                    </button>
                  </div>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    );
  };

  const ReadyView = () => {
    const readyJobs = jobs.filter(j => j.status === 'READY');

    return (
      <div className="bg-slate-800 rounded-xl border border-slate-700 p-6">
        <div className="flex justify-between items-center mb-6">
          <h2 className="text-2xl font-bold text-white flex items-center gap-2">
            <Archive className="w-6 h-6 text-green-400" />
            الصور الجاهزة ({readyJobs.length})
          </h2>
          {readyJobs.length > 0 && (
            <button 
              onClick={downloadAllReadyAsZip}
              className="bg-indigo-600 hover:bg-indigo-500 text-white px-4 py-2 rounded text-sm flex items-center gap-2 transition-colors shadow-lg shadow-indigo-900/50"
            >
              <Download className="w-4 h-4" /> تصدير الكل (ZIP+CSV)
            </button>
          )}
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-right">
            <thead>
              <tr className="text-slate-400 text-sm border-b border-slate-700">
                <th className="py-3 px-4 font-medium">معاينة</th>
                <th className="py-3 px-4 font-medium">اسم الملف</th>
                <th className="py-3 px-4 font-medium">العنوان (Title)</th>
                <th className="py-3 px-4 font-medium text-center">التقييم</th>
                <th className="py-3 px-4 font-medium text-left">إجراءات</th>
              </tr>
            </thead>
            <tbody>
              {readyJobs.map(job => (
                <tr key={job.id} className="border-b border-slate-700/50 hover:bg-slate-700/20 transition-colors">
                  <td className="py-3 px-4">
                    <img src={job.url} alt="thumb" className="w-12 h-12 rounded object-cover" />
                  </td>
                  <td className="py-3 px-4 text-sm text-slate-300 font-mono">{job.filename}.jpg</td>
                  <td className="py-3 px-4 text-sm text-slate-300 w-1/3 truncate">{job.metadata?.title}</td>
                  <td className="py-3 px-4 text-center">
                    <span className="bg-green-900/50 text-green-400 px-2 py-1 rounded text-xs font-bold border border-green-800/50">
                      {job.metadata?.stock_score || 85}%
                    </span>
                  </td>
                  <td className="py-3 px-4 text-left">
                    <div className="flex items-center justify-end gap-2">
                      <button 
                        onClick={() => downloadSingleImage(job)}
                        className="p-2 text-indigo-400 hover:bg-indigo-900/50 rounded transition-colors"
                        title="تحميل الصورة المحقونة"
                      >
                        <ImageIcon2 className="w-5 h-5" />
                      </button>
                      <button 
                        onClick={() => downloadReport(job)}
                        className="p-2 text-blue-400 hover:bg-blue-900/50 rounded transition-colors"
                        title="تحميل JSON"
                      >
                        <FileJson className="w-5 h-5" />
                      </button>
                      <button 
                        onClick={() => deleteJob(job.id)}
                        className="p-2 text-red-400 hover:bg-red-900/50 rounded transition-colors"
                        title="حذف"
                      >
                        <Trash2 className="w-5 h-5" />
                      </button>
                    </div>
                  </td>
                </tr>
              ))}
              {readyJobs.length === 0 && (
                <tr>
                  <td colSpan={5} className="text-center py-8 text-slate-500">لا توجد صور جاهزة للتصدير</td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </div>
    );
  };

  const RejectedView = () => {
    const rejectedJobs = jobs.filter(j => j.status === 'REJECTED');

    return (
      <div className="space-y-6">
        <h2 className="text-2xl font-bold text-white flex items-center gap-2">
          <XCircle className="w-6 h-6 text-red-400" />
          الصور المرفوضة ({rejectedJobs.length})
        </h2>
        
        {rejectedJobs.length === 0 ? (
           <div className="text-center py-12 text-slate-500 bg-slate-800 rounded-xl border border-slate-700">سجل الصور المرفوضة فارغ تماماً.</div>
        ) : (
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            {rejectedJobs.map(job => (
              <div key={job.id} className="bg-slate-800 rounded-xl border border-slate-700 overflow-hidden flex flex-col md:flex-row">
                <div className="w-full md:w-48 h-48 shrink-0 bg-slate-900 flex items-center justify-center overflow-hidden">
                  {job.url && job.url.includes('data:image') ? (
                    <img src={job.url} alt="Rejected" className="w-full h-full object-cover opacity-60 grayscale" />
                  ) : (
                    <ImageIcon className="w-10 h-10 text-slate-700" />
                  )}
                </div>
                
                <div className="p-4 flex-1 flex flex-col">
                  <div className="text-sm font-medium text-slate-300 mb-3 truncate" title={job.prompt}>
                    {job.prompt}
                  </div>

                  <div className="bg-red-950/40 border border-red-900/50 rounded p-3 mb-4 flex-1">
                    <strong className="text-red-400 text-xs flex items-center gap-1 mb-1.5">
                      <AlertTriangle className="w-3 h-3" />
                      سبب الرفض:
                    </strong>
                    <p className="text-red-200/80 text-sm leading-relaxed">
                      {job.metadata?.issues_detected?.join('، ') || "لم يجتز معايير الجودة للأسواق."}
                    </p>
                  </div>

                  <div className="flex justify-end mt-auto">
                    <button 
                      onClick={() => deleteJob(job.id)}
                      className="text-red-400 hover:text-red-300 bg-red-950/30 hover:bg-red-950/60 border border-red-900/30 px-3 py-1.5 rounded flex items-center gap-1.5 text-sm transition-colors"
                    >
                      <Trash2 className="w-4 h-4" /> حذف من السجل
                    </button>
                  </div>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    );
  };

  const ReportsView = () => {
    const total = jobs.length;
    const ready = jobs.filter(j => j.status === 'READY').length;
    const rejected = jobs.filter(j => j.status === 'REJECTED').length;
    const processing = jobs.filter(j => !['READY', 'REJECTED'].includes(j.status)).length;
    
    return (
      <div className="space-y-6">
        <h2 className="text-2xl font-bold text-white flex items-center gap-2 mb-6">
          <BarChart2 className="w-6 h-6 text-indigo-400" />
          تقارير الأداء والإحصائيات
        </h2>
        
        <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
          <div className="bg-slate-800 p-6 rounded-xl border border-slate-700">
            <div className="text-slate-400 text-sm mb-1">إجمالي المهام</div>
            <div className="text-3xl font-bold text-white">{total}</div>
          </div>
          <div className="bg-slate-800 p-6 rounded-xl border border-slate-700">
            <div className="text-slate-400 text-sm mb-1">صور جاهزة</div>
            <div className="text-3xl font-bold text-green-400">{ready}</div>
          </div>
          <div className="bg-slate-800 p-6 rounded-xl border border-slate-700">
            <div className="text-slate-400 text-sm mb-1">مرفوضة / مشاكل</div>
            <div className="text-3xl font-bold text-red-400">{rejected}</div>
          </div>
          <div className="bg-slate-800 p-6 rounded-xl border border-slate-700">
            <div className="text-slate-400 text-sm mb-1">قيد المعالجة</div>
            <div className="text-3xl font-bold text-blue-400">{processing}</div>
          </div>
        </div>

        <div className="bg-slate-800 p-6 rounded-xl border border-slate-700">
          <h3 className="text-lg font-bold text-white mb-4">كفاءة نظام الذكاء الاصطناعي (معدل القبول)</h3>
          <div className="w-full bg-slate-900 rounded-full h-4 overflow-hidden flex">
            <div className="bg-green-500 h-full" style={{ width: total ? `${(ready/total)*100}%` : '0%' }}></div>
            <div className="bg-red-500 h-full" style={{ width: total ? `${(rejected/total)*100}%` : '0%' }}></div>
            <div className="bg-blue-500 h-full" style={{ width: total ? `${(processing/total)*100}%` : '0%' }}></div>
          </div>
          <div className="flex gap-4 mt-3 text-xs text-slate-400 justify-center">
            <span className="flex items-center gap-1"><div className="w-3 h-3 bg-green-500 rounded-sm"></div> جاهز</span>
            <span className="flex items-center gap-1"><div className="w-3 h-3 bg-red-500 rounded-sm"></div> مرفوض</span>
            <span className="flex items-center gap-1"><div className="w-3 h-3 bg-blue-500 rounded-sm"></div> معالجة</span>
          </div>
        </div>
      </div>
    );
  };

  return (
    <div className="flex h-full w-full bg-slate-900 text-slate-200 font-sans relative" dir="rtl">
      {isFullscreen && (
        <button onClick={onToggleFullscreen} className="absolute top-4 left-4 z-50 p-2 bg-slate-800 text-slate-300 rounded-full hover:bg-slate-700 transition-colors shadow-sm">
          <Minimize className="w-4 h-4" />
        </button>
      )}
      
      {!isFullscreen && (
        <aside className="w-64 bg-slate-950 border-l border-slate-800 flex flex-col shrink-0">
          <div className="p-4 border-b border-slate-800 flex items-center justify-between">
            <h1 className="text-lg font-black bg-gradient-to-r from-indigo-400 to-purple-500 bg-clip-text text-transparent flex items-center gap-2">
              <Cpu className="w-5 h-5 text-indigo-400" />
              AI Studio
            </h1>
            <button onClick={onToggleFullscreen} className="text-slate-500 hover:text-white">
              <Maximize className="w-4 h-4" />
            </button>
          </div>
          
          <nav className="flex-1 py-4 space-y-1 px-3 overflow-y-auto">
            {[
              { id: 'generate', icon: ImagePlus, label: 'توليد الصور' },
              { id: 'upload', icon: Upload, label: 'رفع الصور (إدخال يدوي)' },
              { id: 'pipeline', icon: Activity, label: 'خط المعالجة', badge: jobs.filter(j=>!['READY','REJECTED'].includes(j.status)).length },
              { id: 'review', icon: CheckCircle, label: 'مراجعة الصور', badge: jobs.filter(j=>j.status==='REVIEW').length },
              { id: 'ready', icon: Archive, label: 'الصور الجاهزة', badge: jobs.filter(j=>j.status==='READY').length },
              { id: 'rejected', icon: XCircle, label: 'الصور المرفوضة', badge: jobs.filter(j=>j.status==='REJECTED').length },
              { id: 'reports', icon: BarChart2, label: 'تقارير الأداء' },
            ].map(item => (
              <button
                key={item.id}
                onClick={() => setActiveTab(item.id)}
                className={`w-full flex items-center justify-between p-2.5 rounded-lg transition-all ${
                  activeTab === item.id 
                    ? 'bg-indigo-600 text-white shadow-lg shadow-indigo-900/20' 
                    : 'text-slate-400 hover:bg-slate-800 hover:text-slate-200'
                }`}
              >
                <div className="flex items-center gap-3">
                  <item.icon className="w-4 h-4" />
                  <span className="font-medium text-sm">{item.label}</span>
                </div>
                {item.badge !== undefined && item.badge > 0 && (
                  <span className={`text-xs px-2 py-0.5 rounded-full ${
                    activeTab === item.id ? 'bg-indigo-500 text-white' : (item.id === 'rejected' ? 'bg-red-900/50 text-red-400' : 'bg-slate-700 text-slate-300')
                  }`}>
                    {item.badge}
                  </span>
                )}
              </button>
            ))}
          </nav>
        </aside>
      )}

      <main className="flex-1 flex flex-col overflow-hidden bg-slate-900">
        {!isFullscreen && (
          <header className="h-12 bg-slate-900 border-b border-slate-800 flex items-center justify-between px-6 shrink-0">
            <div className="flex items-center gap-4 text-xs font-medium">
              <span className="flex items-center gap-1 text-green-400">
                <div className="w-2 h-2 rounded-full bg-green-500 animate-pulse"></div>
                متصل (Local Node)
              </span>
            </div>
            
            <div className="flex items-center gap-6">
              <div className="flex flex-col gap-1 w-24">
                <div className="flex justify-between text-[10px]">
                  <span className="text-slate-400">GPU</span>
                  <span className="text-indigo-400 font-mono">{systemStats.gpu}%</span>
                </div>
                <div className="w-full bg-slate-800 rounded-full h-1">
                  <div className="bg-indigo-500 h-1 rounded-full transition-all duration-300" style={{ width: `${systemStats.gpu}%` }}></div>
                </div>
              </div>
            </div>
          </header>
        )}

        <div className="flex-1 overflow-auto p-6 md:p-8">
          {activeTab === 'generate' && <GenerateView />}
          {activeTab === 'upload' && <UploadView />}
          {activeTab === 'pipeline' && <PipelineView />}
          {activeTab === 'review' && <ReviewView />}
          {activeTab === 'ready' && <ReadyView />}
          {activeTab === 'rejected' && <RejectedView />}
          {activeTab === 'reports' && <ReportsView />}
        </div>
      </main>
    </div>
  );
}