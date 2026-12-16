import { useState, useRef, useEffect } from 'react';
import ReactCrop, { type Crop } from 'react-image-crop';
import 'react-image-crop/dist/ReactCrop.css';
import { Maximize, Minimize, Upload, Download, Scissors, Droplet, Settings2, Sparkles, Wand2 } from 'lucide-react';

export function BackgroundRemoverViewer({ content, onSave, isFullscreen, onToggleFullscreen }: { content: string, onSave: (c: string) => void, isFullscreen: boolean, onToggleFullscreen: () => void }) {
  const [imgSrc, setImgSrc] = useState(content || '');
  const [crop, setCrop] = useState<Crop | undefined>();
  const [completedCrop, setCompletedCrop] = useState<Crop>();
  const [isProcessing, setIsProcessing] = useState(false);
  const [processedImg, setProcessedImg] = useState('');
  
  // Settings
  const [tolerance, setTolerance] = useState(30);
  const [smoothing, setSmoothing] = useState(1);
  const [enhanceQuality, setEnhanceQuality] = useState(false);
  
  const imgRef = useRef<HTMLImageElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    if (processedImg) onSave(processedImg);
    else if (imgSrc) onSave(imgSrc);
  }, [processedImg, imgSrc, onSave]);

  const onSelectFile = (e: React.ChangeEvent<HTMLInputElement>) => {
    if (e.target.files && e.target.files.length > 0) {
      setCrop(undefined);
      setCompletedCrop(undefined);
      setProcessedImg('');
      const reader = new FileReader();
      reader.addEventListener('load', () => setImgSrc(reader.result?.toString() || ''));
      reader.readAsDataURL(e.target.files[0]);
    }
  };

  // Simple client-side magic wand / background removal using canvas
  const processImage = () => {
    if (!imgRef.current || !canvasRef.current) return;
    setIsProcessing(true);

    setTimeout(() => {
      const img = imgRef.current;
      const canvas = canvasRef.current;
      if (!img || !canvas) return;
      
      const ctx = canvas.getContext('2d', { willReadFrequently: true });
      if (!ctx) return;

      // If no crop is selected, use the whole image
      const cropX = completedCrop ? completedCrop.x : 0;
      const cropY = completedCrop ? completedCrop.y : 0;
      const cropWidth = completedCrop?.width || img.width;
      const cropHeight = completedCrop?.height || img.height;

      const scaleX = img.naturalWidth / img.width;
      const scaleY = img.naturalHeight / img.height;

      canvas.width = cropWidth * scaleX;
      canvas.height = cropHeight * scaleY;

      ctx.drawImage(
        img,
        cropX * scaleX,
        cropY * scaleY,
        cropWidth * scaleX,
        cropHeight * scaleY,
        0,
        0,
        cropWidth * scaleX,
        cropHeight * scaleY
      );

      // Basic chromakey / background removal logic (assuming white/light bg for demo)
      // In a real pro app, you'd use a WASM library like rembg or an API.
      const imageData = ctx.getImageData(0, 0, canvas.width, canvas.height);
      const data = imageData.data;
      
      // Sample edge pixels to guess background color
      let rBg = 0, gBg = 0, bBg = 0, count = 0;
      for (let i = 0; i < canvas.width * 4; i += 4) { rBg+=data[i]; gBg+=data[i+1]; bBg+=data[i+2]; count++; }
      rBg /= count; gBg /= count; bBg /= count;

      for (let i = 0; i < data.length; i += 4) {
        const r = data[i];
        const g = data[i + 1];
        const b = data[i + 2];
        
        // Calculate color distance
        const distance = Math.sqrt(Math.pow(r - rBg, 2) + Math.pow(g - gBg, 2) + Math.pow(b - bBg, 2));
        
        if (distance < tolerance * 2.5) {
          // Soft edge based on smoothing
          const alpha = smoothing > 0 ? Math.min(255, Math.max(0, (distance - (tolerance * 2)) * (5 / smoothing))) : 0;
          data[i + 3] = alpha;
        }
      }

      ctx.putImageData(imageData, 0, 0);
      
      // If enhance quality is checked, we can scale up the canvas (simulated)
      if (enhanceQuality) {
        const hqCanvas = document.createElement('canvas');
        hqCanvas.width = canvas.width * 2;
        hqCanvas.height = canvas.height * 2;
        const hqCtx = hqCanvas.getContext('2d');
        if (hqCtx) {
          hqCtx.imageSmoothingEnabled = true;
          hqCtx.imageSmoothingQuality = 'high';
          hqCtx.drawImage(canvas, 0, 0, hqCanvas.width, hqCanvas.height);
          setProcessedImg(hqCanvas.toDataURL('image/png', 1.0));
        }
      } else {
        setProcessedImg(canvas.toDataURL('image/png'));
      }
      
      setIsProcessing(false);
    }, 100);
  };

  const handleDownload = () => {
    if (!processedImg) return;
    const a = document.createElement('a');
    a.href = processedImg;
    a.download = 'transparent_image.png';
    a.click();
  };

  return (
    <div className="flex flex-col h-full bg-slate-900 text-slate-200 relative">
      {isFullscreen && (
        <button onClick={onToggleFullscreen} className="absolute top-4 right-4 z-50 p-2 bg-slate-800/80 text-white rounded-full hover:bg-slate-700 transition-colors shadow-lg">
          <Minimize className="w-4 h-4" />
        </button>
      )}

      {!isFullscreen && (
        <div className="flex items-center justify-between p-3 border-b border-slate-800 bg-slate-950 shadow-sm">
          <div className="flex items-center gap-4">
            <label className="flex items-center gap-2 bg-primary hover:bg-primary-light text-secondary font-bold px-4 py-2 rounded-lg cursor-pointer transition-colors text-sm">
              <Upload className="w-4 h-4" /> رفع صورة
              <input type="file" accept="image/*" onChange={onSelectFile} className="hidden" />
            </label>
            {imgSrc && (
              <button onClick={processImage} disabled={isProcessing} className="flex items-center gap-2 bg-emerald-600 hover:bg-emerald-500 text-white font-bold px-4 py-2 rounded-lg transition-colors disabled:opacity-50 text-sm">
                {isProcessing ? <Sparkles className="w-4 h-4 animate-spin" /> : <Wand2 className="w-4 h-4" />}
                معالجة وقص
              </button>
            )}
          </div>
          <div className="flex items-center gap-2">
            {processedImg && (
              <button onClick={handleDownload} className="flex items-center gap-2 bg-slate-800 hover:bg-slate-700 text-white px-4 py-2 rounded-lg transition-colors border border-slate-700 text-sm">
                <Download className="w-4 h-4" /> تحميل شفاف
              </button>
            )}
            <button onClick={onToggleFullscreen} className="p-2 text-slate-400 hover:text-white rounded-lg hover:bg-slate-800 transition-colors">
              <Maximize className="w-4 h-4" />
            </button>
          </div>
        </div>
      )}

      <div className={`flex-1 flex flex-col md:flex-row overflow-hidden ${isFullscreen ? 'pt-16' : ''}`}>
        
        {/* Settings Panel */}
        {imgSrc && !isFullscreen && (
          <div className="w-full md:w-64 bg-slate-950 border-l border-slate-800 p-4 flex flex-col gap-6 overflow-y-auto">
            <div>
              <h4 className="text-xs font-bold text-slate-400 uppercase tracking-wider mb-4 flex items-center gap-2"><Settings2 className="w-4 h-4"/> إعدادات الإزالة</h4>
              
              <div className="space-y-4">
                <div>
                  <label className="flex justify-between text-xs text-slate-300 mb-1">
                    <span>قوة الإزالة (Tolerance)</span>
                    <span className="text-emerald-400">{tolerance}</span>
                  </label>
                  <input type="range" min="0" max="100" value={tolerance} onChange={e => setTolerance(Number(e.target.value))} className="w-full accent-emerald-500" />
                </div>
                
                <div>
                  <label className="flex justify-between text-xs text-slate-300 mb-1">
                    <span>تنعيم الحواف (Smoothing)</span>
                    <span className="text-emerald-400">{smoothing}</span>
                  </label>
                  <input type="range" min="0" max="10" step="0.5" value={smoothing} onChange={e => setSmoothing(Number(e.target.value))} className="w-full accent-emerald-500" />
                </div>

                <label className="flex items-center gap-2 text-sm text-slate-300 cursor-pointer mt-4 bg-slate-900 p-2 rounded border border-slate-800 hover:border-slate-700 transition-colors">
                  <input type="checkbox" checked={enhanceQuality} onChange={e => setEnhanceQuality(e.target.checked)} className="accent-emerald-500 w-4 h-4" />
                  رفع الجودة (Upscale 2x)
                </label>
              </div>
            </div>

            <div className="bg-slate-900/50 p-3 rounded-lg border border-slate-800 text-xs text-slate-400 leading-relaxed">
              <p className="flex items-center gap-1 mb-1 text-slate-300 font-bold"><Scissors className="w-3 h-3"/> طريقة الاستخدام:</p>
              1. ارفع الصورة.<br/>
              2. حدد الجزء المطلوب (القص).<br/>
              3. اضبط قوة الإزالة والتنعيم.<br/>
              4. اضغط "معالجة وقص".
            </div>
          </div>
        )}

        {/* Workspace */}
        <div className="flex-1 flex flex-col md:flex-row relative bg-slate-900 overflow-hidden">
          
          {/* Original Image Area */}
          <div className="flex-1 p-4 flex items-center justify-center border-b md:border-b-0 md:border-l border-slate-800 overflow-auto bg-[url('data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAABAAAAAQCAYAAAAf8/9hAAAAMUlEQVQ4T2NkYNgvwEAIYMRqwEGGAQH+I8MwMBqNRoPRaDQajUaj0Wg0Go1GoymORgA2BwUxz4k9+AAAAABJRU5ErkJggg==')]">
            {imgSrc ? (
              <ReactCrop
                crop={crop}
                onChange={(_, percentCrop) => setCrop(percentCrop)}
                onComplete={(c) => setCompletedCrop(c)}
                className="max-w-full max-h-full shadow-2xl"
              >
                <img 
                  ref={imgRef} 
                  src={imgSrc} 
                  alt="Original" 
                  className="max-w-full max-h-[70vh] object-contain" 
                  onLoad={(e) => {
                    const { naturalWidth, naturalHeight } = e.currentTarget;
                    setCrop({ unit: '%', width: 100, height: 100, x: 0, y: 0 });
                    setCompletedCrop({ unit: 'px', width: naturalWidth, height: naturalHeight, x: 0, y: 0 } as any);
                  }}
                />
              </ReactCrop>
            ) : (
              <div className="text-slate-500 flex flex-col items-center gap-3">
                <Droplet className="w-12 h-12 text-slate-700" />
                <span>قم برفع صورة للبدء</span>
              </div>
            )}
          </div>

          {/* Result Area */}
          <div className="flex-1 p-4 flex items-center justify-center overflow-auto bg-[url('data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAABAAAAAQCAYAAAAf8/9hAAAAMUlEQVQ4T2NkYNgvwEAIYMRqwEGGAQH+I8MwMBqNRoPRaDQajUaj0Wg0Go1GoymORgA2BwUxz4k9+AAAAABJRU5ErkJggg==')]">
            {processedImg ? (
              <img src={processedImg} alt="Processed" className="max-w-full max-h-[70vh] object-contain drop-shadow-2xl" />
            ) : (
              <div className="text-slate-600 text-sm flex flex-col items-center gap-2">
                <Scissors className="w-8 h-8 text-slate-700" />
                النتيجة ستظهر هنا
              </div>
            )}
            <canvas ref={canvasRef} className="hidden" />
          </div>

        </div>
      </div>
    </div>
  );
}