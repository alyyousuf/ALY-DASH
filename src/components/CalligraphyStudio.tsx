import { useState, useRef } from 'react';
import { resolveGeminiApiKey } from '../utils/gemini';
import { 
  PenTool, Wand2, RotateCcw, Clock, Sparkles, Check, ChevronDown, 
  Send, Download, Scissors, FileImage, Image as ImageIcon, 
  Trash2, X, Maximize, Minimize, AlertCircle, CheckCircle, Info, Layers, Palette, Sun, Type
} from 'lucide-react';

interface CalligraphyStudioProps {
  isFullscreen?: boolean;
  onToggleFullscreen?: () => void;
}

interface HistoryItem {
  id: string;
  base64: string;
  text: string;
  style: string;
  aspectRatio: string;
  timestamp: string;
}

interface ToastMessage {
  id: string;
  text: string;
  type: 'success' | 'error' | 'info';
}

export function CalligraphyStudio({ isFullscreen, onToggleFullscreen }: CalligraphyStudioProps) {
  // Input & Script State
  const [inputText, setInputText] = useState('خط عربي أصيل');
  const [isVocalized, setIsVocalized] = useState(false);
  const [originalUnvocalized, setOriginalUnvocalized] = useState('');
  const [scriptType, setScriptType] = useState('ديواني جلي عثماني');
  const [ribbon3D, setRibbon3D] = useState(true);

  // Colors & Materials State
  const [bodyColor, setBodyColor] = useState('بلا');
  const [customBodyColor, setCustomBodyColor] = useState('#D4AF37');
  const [inkTexture, setInkTexture] = useState('بلا');
  const [tashkeelColor, setTashkeelColor] = useState('بلا');
  const [customTashkeelColor, setCustomTashkeelColor] = useState('#10B981');

  // Composition State
  const [compositionStyle, setCompositionStyle] = useState('تركيب بيضاوي محكم');
  const [tashkeelDensity, setTashkeelDensity] = useState('تشكيل كامل مكثف');
  const [flourishType, setFlourishType] = useState('زخارف نباتية دقيقة إسلامية (أرابيسك)');

  // Lighting & Background State
  const [shadingStyle, setShadingStyle] = useState('ظلال مسقطة سينمائية حادة');
  const [bgMaterial, setBgMaterial] = useState('ورق أبيض ناصع فاخر');
  const [leatherColor, setLeatherColor] = useState('#4A3B2C');
  const [satinWave, setSatinWave] = useState(5);
  const [enableDropShadow, setEnableDropShadow] = useState(false);
  const [enableEngraved, setEnableEngraved] = useState(false);
  const [extraDirectives, setExtraDirectives] = useState('');

  // Generation & Viewport State
  const [aspectRatio, setAspectRatio] = useState('1:1');
  const [currentImage, setCurrentImage] = useState<string | null>(null);
  const [isLoading, setIsLoading] = useState(false);
  const [loadingProgress, setLoadingProgress] = useState(0);
  const [loadingTitle, setLoadingTitle] = useState('جاري صياغة الخط العربي ونقشه بذكاء...');
  const [loadingSubtext, setLoadingSubtext] = useState('دقة 8K');
  const [multiTurnPrompt, setMultiTurnPrompt] = useState('');

  // Accordion open states
  const [accOpen, setAccOpen] = useState({
    acc1: true,
    acc2: true,
    acc3: true,
    acc4: true,
  });

  // History & Toasts
  const [isHistoryOpen, setIsHistoryOpen] = useState(false);
  const [historyItems, setHistoryItems] = useState<HistoryItem[]>(() => {
    try {
      const saved = localStorage.getItem('aly_calligraphy_history');
      return saved ? JSON.parse(saved) : [];
    } catch {
      return [];
    }
  });
  const [toasts, setToasts] = useState<ToastMessage[]>([]);
  const nextIdRef = useRef(1);

  const progressTimerRef = useRef<ReturnType<typeof setInterval> | null>(null);

  const toggleAccordion = (key: 'acc1' | 'acc2' | 'acc3' | 'acc4') => {
    setAccOpen(prev => ({ ...prev, [key]: !prev [key] }));
  };

  const showToast = (text: string, type: 'success' | 'error' | 'info' = 'info') => {
    nextIdRef.current += 1;
    const id = `toast-${nextIdRef.current}`;
    setToasts(prev => [...prev, { id, text, type }]);
    setTimeout(() => {
      setToasts(prev => prev.filter(t => t.id !== id));
    }, 3500);
  };

  // Get dynamic API key from environment or user settings
  const getApiKey = () => {
    return resolveGeminiApiKey();
  };

  // Arabic Vocalization helper
  const vocalizationMap: Record<string, string> = {
    'علي': 'عَلِيّ', 'يوسف': 'يُوسُف', 'كسبر': 'كَسْبَر', 'محمد': 'مُحَمَّد', 'الله': 'اللَّه',
    'عبدالله': 'عَبْدُ اللَّهِ', 'الرحمن': 'الرَّحْمَن', 'الرحيم': 'الرَّحِيم', 'بسم': 'بِسْمِ',
    'الحمد': 'الْحَمْدُ', 'رب': 'رَبِّ', 'العالمين': 'الْعَالَمِينَ', 'رمضان': 'رَمَضَانُ',
    'كريم': 'كَرِيمٌ', 'عيد': 'عِيدٌ', 'مبارك': 'مُبَارَكٌ'
  };

  const removeArabicTashkeel = (text: string) => {
    return text.replace(/[\u064B-\u0652\u0670]/g, '');
  };

  const handleTashkeelToggle = () => {
    const text = inputText.trim();
    if (!text) {
      showToast('يرجى إدخال النص أولاً.', 'error');
      return;
    }

    if (!isVocalized) {
      const plain = removeArabicTashkeel(text);
      setOriginalUnvocalized(plain);
      const vocalized = plain.split(' ').map(w => vocalizationMap[w] || w).join(' ');
      setInputText(vocalized);
      setIsVocalized(true);
      showToast('تم تفعيل التشكيل العربي', 'info');
    } else {
      setInputText(originalUnvocalized || removeArabicTashkeel(text));
      setIsVocalized(false);
      showToast('تم إزالة التشكيل', 'info');
    }
  };

  // Executive Master Prompt Builder
  const buildExecutiveMasterPrompt = () => {
    const userTxt = inputText.trim() || 'خط عربي';
    const script = scriptType;
    const is3D = ribbon3D;

    const bColStr = bodyColor === 'custom' ? `Custom Hex ${customBodyColor}` : bodyColor;
    let colorAndMaterialPrompt = '';
    if ((!bodyColor || bodyColor === 'بلا') && (!inkTexture || inkTexture === 'بلا')) {
      colorAndMaterialPrompt = 'Main Letter Bodies: Rendered strictly in solid deep charcoal black ink (أسود كربوني غامق) on a pure clean white background with zero physical paper texture, grain, or organic pulp fibers.';
    } else if ((!bodyColor || bodyColor === 'بلا') && inkTexture !== 'بلا') {
      colorAndMaterialPrompt = `Main Letter Bodies: Rendered strictly with ${inkTexture} physical material texture as the primary letterform surface without forcing additional body colors.`;
    } else if (bodyColor !== 'بلا' && (!inkTexture || inkTexture === 'بلا')) {
      colorAndMaterialPrompt = `Main Letter Bodies: Rendered strictly in pure solid ${bColStr} color with a smooth, flat, uniform finish (zero physical paper texture or grain).`;
    } else {
      colorAndMaterialPrompt = `Main Letter Bodies: Rendered by seamlessly fusing pure ${bColStr} color into the physical ${inkTexture} surface texture finish.`;
    }

    const tColStr = tashkeelColor === 'custom' ? `Custom Hex ${customTashkeelColor}` : tashkeelColor;
    let diacriticsColorPrompt = '';
    if (tashkeelColor && tashkeelColor !== 'بلا') {
      diacriticsColorPrompt = `CRITICAL COLOR RULE: Render all Arabic diacritics/tashkeel marks (Fatha, Kasra, Damma, Sukun, Shadda, Tanween) STRICTLY in ${tColStr} color, while rendering the main letter bodies/stems strictly in ${bodyColor !== 'بلا' ? bColStr : 'solid charcoal black'} color.`;
    } else {
      diacriticsColorPrompt = 'Diacritics Color: Match diacritics naturally with main letter body color.';
    }

    let densityInstruction = '';
    if (tashkeelDensity.includes('بدون')) {
      densityInstruction = 'CRITICAL CONSTRAINT: ABSOLUTELY NO DIACRITICS OR TASHKEEL MARKS. RENDER PLAIN BARE SCRIPT ONLY.';
    } else if (tashkeelDensity.includes('جزئي')) {
      densityInstruction = 'Tashkeel Vocalization Density: Partial and balanced. Add essential diacritics only when enabled.';
    } else {
      densityInstruction = 'Tashkeel Vocalization Density: Full, intense, heavily vocalized with classical diacritic marks.';
    }

    const shadowEffect = enableDropShadow ? 'Apply a realistic 3D drop shadow, spatial elevation, soft casting shadow.' : 'STRICTLY NO DROP SHADOW.';
    const engravedEffect = enableEngraved ? 'Apply a deeply carved/engraved (Debossed inset) effect into the surface with inner relief micro-shadows.' : 'STRICTLY NO ENGRAVED EFFECT.';

    let bg = bgMaterial;
    if (bg === 'جلد صناعي فاخر (Synthetic Leather)') {
      bg = `Synthetic Leather with color hex ${leatherColor}`;
    }

    return `1. STRICT TEXT & CALLIGRAPHY ACCURACY:
- Primary Text Subject: Render ONLY the exact Arabic letters '${userTxt}' without adding, repeating, removing, or altering any character, dot, or diacritic mark (Tashkeel).
- Tashkeel Control: ${densityInstruction}
- Absolute Text Integrity: Every single letter must be fully legible, unbroken, and anatomically correct according to the chosen Arabic script style (${script}).
- ABSOLUTE TEXT PURITY: render strictly ONLY the specified Arabic calligraphy phrase inside the composition; absolutely NO font names, NO captions, NO bottom labels, NO metadata text, NO watermarks, and NO commentary text.

2. DYNAMIC COLOR & INK MATERIAL SELECTION LOGIC:
- ${colorAndMaterialPrompt}
- ${diacriticsColorPrompt}
- Ribbon Dynamics: ${is3D ? 'Rendered as fluid 3D ribbon letterforms with crisp folded geometry.' : 'Standard calligraphic strokes.'}
- Composition Structure: Arranged in a strict ${compositionStyle}.
- Surrounding Flourishes: Encircled by ${flourishType}.

3. FRAME ALIGNMENT, DEPTH & SURFACE EFFECTS:
- Framing & Borders: Impeccably clean and crisp artwork border, perfectly aligned and centered frame, zero clipping, complete letterforms, zero edge distortion, balanced margins, structurally sound calligraphic layout.
- Drop Shadow Effect: ${shadowEffect}
- Engraved/Debossed Effect: ${engravedEffect}
- Shading Dynamics: ${shadingStyle}. Realistic ambient occlusion at letter overlaps and micro-shadows along edges.

4. BACKGROUND & HIGH-PRECISION ISOLATION:
- Background Setup: ${bg.includes('شفافة') ? 'Pure solid neutral White background optimized for clean alpha matte extraction. Enforce razor-sharp vector-like edge separation between letterforms and background, completely free of color bleeding, halo artifacts, edge blurring, or residual pixel noise.' : `Set against ${bg}.`}
- Studio Lighting: Professional multi-point directional studio lighting enhancing micro-shadows, gentle rim highlights.
${bg.includes('ساتان') ? `- Satin Wave Density: Scale level ${satinWave}/10.` : ''}
${extraDirectives.trim() ? `- User Directives: ${extraDirectives.trim()}` : ''}

5. NEGATIVE PROMPT DIRECTIVES (STRICTLY AVOID):
- Framing Negative Constraints: crooked frame, asymmetrical borders, distorted edges, floating artifacts, warped margins, truncated strokes, broken boundary lines, frame overlapping text, messy outer noise.
- Diacritics Negative Constraints: monochrome diacritics, same color for text and tashkeel, merged colors, diacritics matching letter color when custom diacritic color is active.
- Overlay & Caption Negative Constraints: labels, captions, text overlays, font names, metadata text, signatures, watermarks, subtitles, bottom text, footer text, extraneous characters, commentary, annotations, model signatures.
- General Negative Constraints: soft blurry outlines, background color bleeding, fringe artifacts, white edge halos, semi-transparent floating noise around letter edges, paper ribbon texture, rough pulp fibers, or paper grain UNLESS explicitly selected in Ink Materials, extra floating dots, misaligned characters, distorted strokes, duplicate letters, unreadable calligraphy, unwanted background gradients when default options are selected, cropped, cut off, out of frame, partial text, clipped letters, truncated edges, missing dots.

6. QUALITY, FRAMING & STOCK EXPORT SPECIFICATIONS:
- FULL ARTWORK FITTING: complete artwork composition, perfectly centered within canvas, zero clipping, complete letters, high safety margin padding, full framed view, sub-pixel detail rendering, razor-sharp edge definition, 300 DPI metadata injection, 8K ultra-high resolution rendering.`;
  };

  const startProgressAnimation = () => {
    setLoadingProgress(0);
    if (progressTimerRef.current) clearInterval(progressTimerRef.current);
    progressTimerRef.current = setInterval(() => {
      setLoadingProgress(prev => {
        const next = prev + Math.floor(Math.random() * 8) + 2;
        return next > 97 ? 97 : next;
      });
    }, 380);
  };

  const stopProgressAnimation = () => {
    if (progressTimerRef.current) clearInterval(progressTimerRef.current);
    setLoadingProgress(100);
  };

  const safePostApi = async (body: Record<string, unknown>, apiKey: string) => {
    try {
      const response = await fetch('/api/gemini', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          ...(apiKey ? { 'x-gemini-api-key': apiKey } : {})
        },
        body: JSON.stringify(body)
      });
      const text = await response.text();
      let data: Record<string, unknown> | null = null;
      if (text && text.trim()) {
        try {
          data = JSON.parse(text) as Record<string, unknown>;
        } catch {
          data = null;
        }
      }
      return { ok: response.ok, status: response.status, data };
    } catch {
      return { ok: false, status: 0, data: null };
    }
  };

  // Generate Calligraphy Image via Server-side Gemini API
  const handleGenerate = async () => {
    const textVal = inputText.trim();
    if (!textVal) {
      showToast('يرجى إدخال النص المراد توليده أولاً.', 'error');
      return;
    }

    const apiKey = getApiKey();
    const promptToSend = buildExecutiveMasterPrompt();
    setIsLoading(true);
    setLoadingTitle('جاري صياغة الخط العربي بالذكاء الاصطناعي...');
    setLoadingSubtext(`طراز ${scriptType} • دقة 8K`);
    startProgressAnimation();

    try {
      const serverResult = await safePostApi({
        action: 'generate-image',
        prompt: promptToSend,
        aspectRatio: aspectRatio
      }, apiKey);

      const serverImg = typeof serverResult.data?.imageUrl === 'string' ? serverResult.data.imageUrl : null;
      if (serverResult.ok && serverImg) {
        setCurrentImage(serverImg);
        saveToHistory(serverImg, textVal, scriptType);
        showToast('تم توليد المخطوطة الفائقة بنجاح!', 'success');
        return;
      }

      const serverErrMsg = typeof serverResult.data?.message === 'string' ? serverResult.data.message : null;
      const errMsg = serverErrMsg || 'فشل توليد المخطوطة من خدمة الذكاء الاصطناعي. يرجى المحاولة مجدداً.';
      showToast(errMsg, 'error');
    } catch (err: unknown) {
      console.error('Calligraphy generation error:', err);
      const msg = err instanceof Error ? err.message : 'تعذر توليد المخطوطة، يرجى المحاولة مجدداً.';
      showToast(msg, 'error');
    } finally {
      stopProgressAnimation();
      setIsLoading(false);
    }
  };

  // Multi-Turn Iterative Edit via Server-side Gemini API
  const handleMultiTurnEdit = async () => {
    const editPrompt = multiTurnPrompt.trim();
    if (!editPrompt) {
      showToast('يرجى كتابة التعديل المطلوب.', 'error');
      return;
    }
    if (!currentImage) {
      showToast('لا توجد مخطوطة سابقة للتعديل عليها.', 'error');
      return;
    }

    const apiKey = getApiKey();
    setIsLoading(true);
    setLoadingTitle('جاري إعادة تطبيق التعديلات الزخرفية...');
    setLoadingSubtext(editPrompt);
    startProgressAnimation();

    try {
      const fullPrompt = `${editPrompt} - STRICT CONSTRAINTS: render ONLY exact Arabic text without hallucinated strokes or extra dots, no font names or text captions, complete artwork composition, perfectly centered, zero clipping, 8K resolution, 300 DPI.`;

      const serverResult = await safePostApi({
        action: 'edit-image',
        prompt: fullPrompt,
        imageBase64: currentImage
      }, apiKey);

      const editImg = typeof serverResult.data?.imageUrl === 'string' ? serverResult.data.imageUrl : null;
      if (serverResult.ok && editImg) {
        setCurrentImage(editImg);
        saveToHistory(editImg, inputText, `تعديل: ${editPrompt}`);
        setMultiTurnPrompt('');
        showToast('تم تحديث المخطوطة بناءً على طلبك!', 'success');
        return;
      }

      if (serverResult.data?.error === 'MISSING_API_KEY' && !apiKey) {
        showToast('يرجى حفظ مفتاح Gemini API في إعدادات اللوحة أولاً.', 'info');
        return;
      }

      const serverErrMsg = typeof serverResult.data?.message === 'string' ? serverResult.data.message : null;
      const errMsg = serverErrMsg || (apiKey ? 'تعذر تطبيق التعديل حالياً، يرجى المحاولة لاحقاً.' : 'يرجى إضافة مفتاح Gemini API في الإعدادات أولاً.');
      showToast(errMsg, 'error');
    } catch (err: unknown) {
      console.error('Multi-turn edit error:', err);
      const msg = err instanceof Error ? err.message : 'فشل التعديل، يرجى المحاولة مرة أخرى.';
      showToast(msg, 'error');
    } finally {
      stopProgressAnimation();
      setIsLoading(false);
    }
  };

  // AI Prompt Enhancement via Server-side Gemini API with Fallback
  const handleEnhancePrompt = async () => {
    const txt = inputText.trim();
    if (!txt) {
      showToast('يرجى إدخال النص أولاً لتعزيز التوجيه.', 'error');
      return;
    }

    const apiKey = getApiKey();
    showToast('جاري تحسين التوجيه الفني بالذكاء الاصطناعي...', 'info');

    try {
      const serverResult = await safePostApi({
        action: 'enhance-prompt',
        text: txt,
        scriptType: scriptType
      }, apiKey);

      const enhancedPrompt = typeof serverResult.data?.enhancedPrompt === 'string' ? serverResult.data.enhancedPrompt : null;
      if (serverResult.ok && enhancedPrompt) {
        setExtraDirectives(enhancedPrompt);
        showToast('تم تحسين التوجيهات بنجاح!', 'success');
        return;
      }

      const serverMsg = typeof serverResult.data?.message === 'string' ? serverResult.data.message : 'تعذر التحسين التلقائي حالياً، يرجى المحاولة لاحقاً.';
      showToast(serverMsg, 'error');
    } catch (e: unknown) {
      console.warn('Enhance prompt error:', e);
      showToast('تعذر التحسين التلقائي حالياً.', 'error');
    }
  };

  // Export and Upscale Functions
  const exportImage = (format: 'png' | 'jpg' | 'transparent') => {
    if (!currentImage) {
      showToast('لا توجد مخطوطة مولدة للتصدير. يرجى التوليد أولاً.', 'error');
      return;
    }

    showToast(format === 'transparent' ? 'جاري تفريغ الخلفية وتصدير صورة مفرغة دقيقة 8K...' : 'جاري معالجة الصورة لرفع الجودة (8K) والحجم...', 'info');

    const img = new Image();
    img.onload = () => {
      const canvas = document.createElement('canvas');
      const scale = 4;
      canvas.width = img.width * scale;
      canvas.height = img.height * scale;
      const ctx = canvas.getContext('2d');
      if (!ctx) return;

      ctx.imageSmoothingEnabled = true;
      ctx.imageSmoothingQuality = 'high';

      if (format === 'jpg') {
        ctx.fillStyle = '#FFFFFF';
        ctx.fillRect(0, 0, canvas.width, canvas.height);
      }

      ctx.drawImage(img, 0, 0, canvas.width, canvas.height);

      if (format === 'transparent') {
        const imgData = ctx.getImageData(0, 0, canvas.width, canvas.height);
        const pixels = imgData.data;
        const w = canvas.width;
        const h = canvas.height;

        const sampleIndices = [0, (w - 1) * 4, (h - 1) * w * 4, ((h - 1) * w + (w - 1)) * 4];
        let bgR = 0, bgG = 0, bgB = 0;
        sampleIndices.forEach(idx => {
          bgR += pixels[idx];
          bgG += pixels[idx + 1];
          bgB += pixels[idx + 2];
        });
        bgR /= 4; bgG /= 4; bgB /= 4;

        const tolerance = 50;
        for (let i = 0; i < pixels.length; i += 4) {
          const r = pixels[i];
          const g = pixels[i + 1];
          const b = pixels[i + 2];
          const distance = Math.sqrt((r - bgR) ** 2 + (g - bgG) ** 2 + (b - bgB) ** 2);
          if (distance < tolerance) {
            const alphaFactor = distance / tolerance;
            pixels[i + 3] = Math.floor(pixels[i + 3] * Math.pow(alphaFactor, 1.8));
          }
        }
        ctx.putImageData(imgData, 0, 0);
      }

      const mimeType = format === 'jpg' ? 'image/jpeg' : 'image/png';
      const quality = format === 'jpg' ? 1.0 : undefined;
      const upscaledData = canvas.toDataURL(mimeType, quality);

      const cleanName = (inputText.trim() || 'خط_عربي').replace(/[^\u0600-\u06FFa-zA-Z0-9]/g, '_');
      const filename = `Aly Yousuf Calligraphy - ${cleanName}`;
      const a = document.createElement('a');
      a.download = format === 'transparent' ? `${filename}_Alpha.png` : `${filename}_8K.${format}`;
      a.href = upscaledData;
      a.click();
      showToast('تم بدء التنزيل بنجاح!', 'success');
    };
    img.onerror = () => {
      showToast('حدث خطأ أثناء قراءة الصورة للتصدير.', 'error');
    };
    img.src = currentImage;
  };

  // History Management
  const saveToHistory = (b64: string, text: string, style: string) => {
    nextIdRef.current += 1;
    const newItem: HistoryItem = {
      id: `calligraphy-${nextIdRef.current}-${text.length}`,
      base64: b64,
      text,
      style,
      aspectRatio,
      timestamp: 'الآن'
    };

    setHistoryItems(prev => {
      const updated = [newItem, ...prev.slice(0, 29)];
      try {
        localStorage.setItem('aly_calligraphy_history', JSON.stringify(updated));
      } catch (e) {
        console.warn('Storage quota limit reached:', e);
      }
      return updated;
    });
  };

  const handleRestoreFromHistory = (item: HistoryItem) => {
    setCurrentImage(item.base64);
    setInputText(item.text);
    if (item.aspectRatio) setAspectRatio(item.aspectRatio);
    setIsHistoryOpen(false);
    showToast('تم استعادة المخطوطة بنجاح.', 'info');
  };

  const handleClearHistory = () => {
    setHistoryItems([]);
    localStorage.removeItem('aly_calligraphy_history');
    setIsHistoryOpen(false);
    showToast('تم مسح السجل.', 'info');
  };

  const handleResetAll = () => {
    setInputText('');
    setRibbon3D(true);
    setEnableDropShadow(false);
    setEnableEngraved(false);
    setExtraDirectives('');
    setIsVocalized(false);
    setBodyColor('بلا');
    setInkTexture('بلا');
    setTashkeelColor('بلا');
    setCompositionStyle('تركيب بيضاوي محكم');
    setTashkeelDensity('تشكيل كامل مكثف');
    setFlourishType('زخارف نباتية دقيقة إسلامية (أرابيسك)');
    setShadingStyle('ظلال مسقطة سينمائية حادة');
    setBgMaterial('ورق أبيض ناصع فاخر');
    setAspectRatio('1:1');
    setCurrentImage(null);
    setMultiTurnPrompt('');
    showToast('تم إعادة ضبط جميع الإعدادات.', 'info');
  };

  return (
    <div className="flex flex-col h-full w-full bg-slate-950 text-slate-100 antialiased overflow-hidden font-['Cairo',sans-serif]" dir="rtl">
      
      {/* HEADER BAR */}
      <header className="h-[76px] bg-gradient-to-r from-[#004d40] via-[#00695c] to-[#00796b] border-b border-teal-500/60 flex items-center justify-between px-4 shrink-0 z-30 shadow-md">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 bg-gradient-to-tr from-emerald-700 to-teal-300 rounded-xl flex items-center justify-center text-amber-300 font-bold shadow-inner">
            <PenTool className="w-5 h-5" />
          </div>
          <div>
            <h1 className="font-extrabold text-base tracking-wide flex items-center gap-2 text-white">
              <span>استوديو الخط العربي والزخرفة</span>
              <span className="text-[10px] bg-amber-400/20 text-amber-200 border border-amber-400/30 px-2 py-0.5 rounded font-mono">v3.2 AI 8K</span>
            </h1>
            <p className="text-[11px] text-emerald-100 font-semibold leading-none mt-1">فكرة وإعداد وتطوير: علي يوسف</p>
          </div>
        </div>

        <div className="flex items-center gap-3 text-xs">
          <div className="flex items-center gap-1.5 px-3 py-1 bg-slate-900/80 rounded-full border border-slate-700">
            <div className={`w-2 h-2 rounded-full ${isLoading ? 'bg-amber-400 animate-ping' : 'bg-emerald-400'}`}></div>
            <span className="text-slate-300 font-bold text-[10px]">
              {isLoading ? 'جاري التوليد...' : 'المحرك جاهز'}
            </span>
          </div>

          <button 
            type="button" 
            onClick={() => setIsHistoryOpen(true)}
            className="flex items-center gap-1.5 px-3 py-1.5 bg-slate-900 hover:bg-slate-800 text-slate-200 rounded-lg border border-slate-700 transition font-bold text-xs"
          >
            <Clock className="w-3.5 h-3.5 text-amber-400" />
            <span>السجل ({historyItems.length})</span>
          </button>

          <button 
            type="button" 
            onClick={handleResetAll}
            className="text-slate-300 hover:text-amber-400 transition font-bold text-xs px-2 flex items-center gap-1"
          >
            <RotateCcw className="w-3.5 h-3.5" />
            <span>إعادة ضبط</span>
          </button>

          {onToggleFullscreen && (
            <button
              type="button"
              onClick={onToggleFullscreen}
              className="p-1.5 bg-slate-900 hover:bg-slate-800 text-slate-300 hover:text-white rounded-lg border border-slate-700 transition"
              title={isFullscreen ? 'تصغير' : 'ملء الشاشة'}
            >
              {isFullscreen ? <Minimize className="w-4 h-4" /> : <Maximize className="w-4 h-4" />}
            </button>
          )}
        </div>
      </header>

      {/* MAIN STUDIO AREA */}
      <div className="flex-1 flex overflow-hidden p-2 gap-2">
        
        {/* SIDEBAR CONTROL PANEL */}
        <aside className="w-[390px] max-w-[100vw] bg-slate-900 border border-slate-800 rounded-xl flex flex-col shrink-0 h-full shadow-lg z-20 overflow-hidden">
          <div className="p-2 overflow-y-auto h-full flex flex-col gap-2 custom-scrollbar">
            
            {/* SECTION 1: Text & Script Type */}
            <div className="border border-slate-800 rounded-lg bg-slate-950/60 overflow-hidden">
              <button 
                type="button" 
                className="w-full bg-amber-600 hover:bg-amber-700 text-white px-3 py-2 flex items-center justify-between font-bold text-xs transition" 
                onClick={() => toggleAccordion('acc1')}
              >
                <span className="flex items-center gap-2">
                  <Type className="w-4 h-4" />
                  النص والخط
                </span>
                <ChevronDown className={`w-3.5 h-3.5 transition-transform ${accOpen.acc1 ? 'rotate-180' : ''}`} />
              </button>
              
              {accOpen.acc1 && (
                <div className="p-2.5 space-y-2 bg-slate-900/40">
                  <div className="flex items-center gap-2">
                    <label className="text-[11px] font-bold text-slate-300 shrink-0">النص</label>
                    <input 
                      type="text" 
                      value={inputText}
                      onChange={e => setInputText(e.target.value)}
                      className="flex-1 text-xs bg-slate-950 border border-slate-700/80 rounded-lg px-2.5 py-1.5 text-slate-100 focus:border-teal-500 focus:ring-1 focus:ring-teal-500 outline-none h-8 font-bold placeholder-slate-500" 
                      placeholder="اكتب النص العربي هنا..."
                    />
                    <button 
                      type="button" 
                      onClick={handleTashkeelToggle}
                      className={`text-white text-[10px] px-2.5 py-1.5 rounded-lg transition flex items-center gap-1 font-bold shadow shrink-0 ${isVocalized ? 'bg-amber-600 hover:bg-amber-500' : 'bg-slate-700 hover:bg-slate-600'}`}
                    >
                      <Sparkles className="w-3 h-3" />
                      <span>{isVocalized ? 'بدون تشكيل' : 'تشكيل'}</span>
                    </button>
                  </div>

                  <div className="flex items-center gap-2 pt-1">
                    <label className="text-[10px] font-bold text-slate-400 shrink-0">الخط</label>
                    <select 
                      value={scriptType} 
                      onChange={e => setScriptType(e.target.value)}
                      className="flex-1 text-[11px] bg-slate-950 border border-slate-700 rounded-lg px-2 h-8 focus:border-teal-500 outline-none font-bold text-amber-300"
                    >
                      <optgroup label="العصر العثماني الكلاسيكي" className="bg-slate-900 text-teal-300 font-bold">
                        <option value="ثلث عثماني أصيل">ثلث عثماني أصيل</option>
                        <option value="جلي ثلث عثماني">جلي ثلث عثماني</option>
                        <option value="ديواني جلي عثماني">ديواني جلي عثماني</option>
                        <option value="رقعة عثمانية كلاسيكية">رقعة عثمانية كلاسيكية</option>
                        <option value="طغراء عثمانية سلطانية">طغراء عثمانية سلطانية</option>
                      </optgroup>
                      <optgroup label="العصر المملوكي والأيوبي" className="bg-slate-900 text-amber-300 font-bold">
                        <option value="كوفي مملوكي هندسي">كوفي مملوكي هندسي</option>
                        <option value="ثلث مملوكي جلي">ثلث مملوكي جلي</option>
                        <option value="نسخ مملوكي فاخر">نسخ مملوكي فاخر</option>
                        <option value="كوفي أيوبي زخرفي">كوفي أيوبي زخرفي</option>
                      </optgroup>
                      <optgroup label="العصر الأندلسي والمغربي" className="bg-slate-900 text-fuchsia-300 font-bold">
                        <option value="مغربي مبسوط">مغربي مبسوط</option>
                        <option value="مغربي مجوَّهر أندلسي">مغربي مجوَّهر أندلسي</option>
                        <option value="أندلسي ثلثي متصل">أندلسي ثلثي متصل</option>
                        <option value="كوفي أندلسي زخرفي">كوفي أندلسي زخرفي</option>
                      </optgroup>
                      <optgroup label="المدرسة المعاصرة والحديثة" className="bg-slate-900 text-sky-300 font-bold">
                        <option value="خط كوفي حديث متزن">خط كوفي حديث متزن</option>
                        <option value="خط عربي ثلاثي الأبعاد معاصر">خط عربي 3D معاصر</option>
                        <option value="خط حُر معاصر">خط حُر معاصر</option>
                        <option value="كوفي مزهر حديث">كوفي مزهر حديث</option>
                      </optgroup>
                    </select>
                    
                    <label className="flex items-center gap-1 cursor-pointer text-xs font-bold text-slate-200 shrink-0">
                      <input 
                        type="checkbox" 
                        checked={ribbon3D} 
                        onChange={e => setRibbon3D(e.target.checked)}
                        className="w-3.5 h-3.5 text-teal-600 rounded border-slate-700 bg-slate-900" 
                      />
                      <span>3D</span>
                    </label>
                  </div>
                </div>
              )}
            </div>

            {/* SECTION 2: Colors & Materials */}
            <div className="border border-slate-800 rounded-lg bg-slate-950/60 overflow-hidden">
              <button 
                type="button" 
                className="w-full bg-emerald-700 hover:bg-emerald-800 text-white px-3 py-2 flex items-center justify-between font-bold text-xs transition" 
                onClick={() => toggleAccordion('acc2')}
              >
                <span className="flex items-center gap-2">
                  <Palette className="w-4 h-4" />
                  الألوان والخامات
                </span>
                <ChevronDown className={`w-3.5 h-3.5 transition-transform ${accOpen.acc2 ? 'rotate-180' : ''}`} />
              </button>
              
              {accOpen.acc2 && (
                <div className="p-2.5 bg-slate-900/40">
                  <div className="grid grid-cols-3 gap-1.5">
                    <div>
                      <label className="block text-[9px] font-bold text-slate-400 mb-1">لون الحرف</label>
                      <div className="flex gap-1">
                        <select 
                          value={bodyColor} 
                          onChange={e => setBodyColor(e.target.value)}
                          className="flex-1 text-[10px] bg-slate-950 border border-slate-700 rounded-lg p-1 h-7 outline-none font-bold text-slate-200"
                        >
                          <option value="بلا">بلا</option>
                          <option value="أسود كربوني معتق">أسود كربوني</option>
                          <option value="تدرج ذهبي برّاق 24 قيراط">ذهب 24K</option>
                          <option value="تدرج فضي كرومي مصقول">فضة كروم</option>
                          <option value="تدرج برونزي ملكي معتق">برونز معتق</option>
                          <option value="تدرج ياقوتي متلألئ">ياقوت متلألئ</option>
                          <option value="أزرق لاجوردي إمبريالي">أزرق لاجوردي</option>
                          <option value="أخضر زمردي ملكي">أخضر زمردي</option>
                          <option value="عاج ملكي فاخر">عاج ملكي</option>
                          <option value="فيروز نيشابوري أصيل">فيروز نيشابوري</option>
                          <option value="عقيق يماني أحمر">عقيق يماني</option>
                          <option value="نحاس مصقول برّاق">نحاس مصقول</option>
                          <option value="تيتانيوم معدني رمادي">تيتانيوم معدني</option>
                          <option value="لؤلؤ أسود براق">لؤلؤ أسود</option>
                          <option value="مرجان وردي ملكي">مرجان وردي</option>
                          <option value="ذهب أبيض ملكي">ذهب أبيض</option>
                          <option value="custom">مخصص...</option>
                        </select>
                        {bodyColor === 'custom' && (
                          <input 
                            type="color" 
                            value={customBodyColor} 
                            onChange={e => setCustomBodyColor(e.target.value)}
                            className="w-6 h-7 shrink-0 cursor-pointer border border-slate-700 rounded bg-slate-900 p-0" 
                          />
                        )}
                      </div>
                    </div>

                    <div>
                      <label className="block text-[9px] font-bold text-slate-400 mb-1">مواد الحبر</label>
                      <select 
                        value={inkTexture} 
                        onChange={e => setInkTexture(e.target.value)}
                        className="w-full text-[10px] bg-slate-950 border border-slate-700 rounded-lg p-1 h-7 outline-none font-bold text-slate-200"
                      >
                        <option value="بلا">بلا</option>
                        <option value="سطح أملس ناعم">أملس ناعم</option>
                        <option value="رقائق ذهبية معتقة">رقائق ذهب معتق</option>
                        <option value="ملمس معدني ثلاثي الأبعاد مصقول">معدن 3D مصقول</option>
                        <option value="حبر بارز ببريق عالي">حبر بارز براق</option>
                        <option value="خشب ماهوجني فاخر">خشب ماهوجني</option>
                        <option value="خامة رخامية ناعمة">رخام ناعم</option>
                        <option value="خامة الورق/الكرتون المقوى الفاخر (Textured Matte Paper / Cardboard)">ورق مقوى فاخر (مات)</option>
                        <option value="اللون واللون العكسي (Ivory & Dual-Tone Shadowing)">عاجي بظل مزدوج</option>
                        <option value="عرق اللؤلؤ الطبيعي المموج">عرق اللؤلؤ</option>
                        <option value="حبر الذهب الخام البارز">حبر الذهب الخام</option>
                        <option value="خشب الأبنوسي الداكن">خشب أبنوس</option>
                        <option value="ورق البردي الفرعوني المعتق">بردي فرعوني</option>
                        <option value="قماش الجوخ الفاخر المحبب">قماش الجوخ</option>
                        <option value="سيراميك مصقول براق">سيراميك مصقول</option>
                        <option value="نحاس مطروق يدوياً">نحاس مطروق</option>
                        <option value="ورق ياباني يدوي محبب">ورق ياباني</option>
                        <option value="زجاج زمردي شفاف">زجاج زمردي</option>
                        <option value="حجر رخامي أبلق">حجر رخامي</option>
                      </select>
                    </div>

                    <div>
                      <label className="block text-[9px] font-bold text-slate-400 mb-1">لون التشكيل</label>
                      <div className="flex gap-1">
                        <select 
                          value={tashkeelColor} 
                          onChange={e => setTashkeelColor(e.target.value)}
                          className="flex-1 text-[10px] bg-slate-950 border border-slate-700 rounded-lg p-1 h-7 outline-none font-bold text-slate-200"
                        >
                          <option value="بلا">بلا</option>
                          <option value="أخضر زمردي فاخر">أخضر زمردي</option>
                          <option value="أحمر ياقوتي زاهي">أحمر ياقوتي</option>
                          <option value="تدرج ذهبي برّاق 24 قيراط">ذهب 24K</option>
                          <option value="كحلي ملكي">كحلي ملكي</option>
                          <option value="أسود حبر تقليدي">أسود حبر</option>
                          <option value="فيروزي فارسي">فيروزي</option>
                          <option value="custom">مخصص...</option>
                        </select>
                        {tashkeelColor === 'custom' && (
                          <input 
                            type="color" 
                            value={customTashkeelColor} 
                            onChange={e => setCustomTashkeelColor(e.target.value)}
                            className="w-6 h-7 shrink-0 cursor-pointer border border-slate-700 rounded bg-slate-900 p-0" 
                          />
                        )}
                      </div>
                    </div>
                  </div>
                </div>
              )}
            </div>

            {/* SECTION 3: Composition & Tezhib */}
            <div className="border border-slate-800 rounded-lg bg-slate-950/60 overflow-hidden">
              <button 
                type="button" 
                className="w-full bg-amber-600 hover:bg-amber-700 text-white px-3 py-2 flex items-center justify-between font-bold text-xs transition" 
                onClick={() => toggleAccordion('acc3')}
              >
                <span className="flex items-center gap-2">
                  <Layers className="w-4 h-4" />
                  الهيكل والتركيب
                </span>
                <ChevronDown className={`w-3.5 h-3.5 transition-transform ${accOpen.acc3 ? 'rotate-180' : ''}`} />
              </button>
              
              {accOpen.acc3 && (
                <div className="p-2.5 bg-slate-900/40">
                  <div className="grid grid-cols-3 gap-1.5">
                    <div>
                      <label className="block text-[9px] font-bold text-slate-400 mb-1">نمط الهيكل</label>
                      <select 
                        value={compositionStyle} 
                        onChange={e => setCompositionStyle(e.target.value)}
                        className="w-full text-[10px] bg-slate-950 border border-slate-700 rounded-lg p-1 h-7 outline-none font-bold text-slate-200"
                      >
                        <option value="بدون تركيب خاص">حر متوازن</option>
                        <option value="تركيب بيضاوي محكم">بيضاوي محكم</option>
                        <option value="تركيب دائري مركزي">دائري مركزي</option>
                        <option value="شريط أفقي متناظر">شريط متناظر</option>
                        <option value="تركيب طغراء سلطانية">طغراء سلطانية</option>
                        <option value="جلي ثلث مركّب متداخل">ثلث متداخل</option>
                        <option value="أسلوب الشريط الملتوي (Paper/Ribbon Effect)">الشريط الملتوي 3D</option>
                        <option value="البروز والعمق (Extrusion & Depth)">بروز عميق وتجسيم</option>
                        <option value="التداخل والتركيب الهيكلي (Layering)">طبقات متداخلة</option>
                        <option value="نمط هيكل مستقيم (Straight Structural Alignment)">هيكل هندسي مستقيم</option>
                      </select>
                    </div>
                    
                    <div>
                      <label className="block text-[9px] font-bold text-slate-400 mb-1">كثافة التشكيل</label>
                      <select 
                        value={tashkeelDensity} 
                        onChange={e => setTashkeelDensity(e.target.value)}
                        className="w-full text-[10px] bg-slate-950 border border-slate-700 rounded-lg p-1 h-7 outline-none font-bold text-slate-200"
                      >
                        <option value="تشكيل كامل مكثف">كامل مكثف</option>
                        <option value="تشكيل جزئي متوازن">جزئي متوازن</option>
                        <option value="بدون علامات تشكيل">بدون تشكيل</option>
                      </select>
                    </div>

                    <div>
                      <label className="block text-[9px] font-bold text-slate-400 mb-1">الزخارف المحيطة</label>
                      <select 
                        value={flourishType} 
                        onChange={e => setFlourishType(e.target.value)}
                        className="w-full text-[10px] bg-slate-950 border border-slate-700 rounded-lg p-1 h-7 outline-none font-bold text-slate-200"
                      >
                        <option value="بدون زخارف محيطة">بدون زخارف</option>
                        <option value="زخارف نباتية دقيقة إسلامية (أرابيسك)">نباتية (أرابيسك)</option>
                        <option value="أنماط هندسية إسلامية معقدة">هندسية إسلامية</option>
                        <option value="إطار زخرفي عثماني فاخر مذهب">إطار عثماني مذهب</option>
                      </select>
                    </div>
                  </div>
                </div>
              )}
            </div>

            {/* SECTION 4: Lighting & Environment */}
            <div className="border border-slate-800 rounded-lg bg-slate-950/60 overflow-hidden">
              <button 
                type="button" 
                className="w-full bg-emerald-700 hover:bg-emerald-800 text-white px-3 py-2 flex items-center justify-between font-bold text-xs transition" 
                onClick={() => toggleAccordion('acc4')}
              >
                <span className="flex items-center gap-2">
                  <Sun className="w-4 h-4" />
                  التظليل والخلفية
                </span>
                <ChevronDown className={`w-3.5 h-3.5 transition-transform ${accOpen.acc4 ? 'rotate-180' : ''}`} />
              </button>
              
              {accOpen.acc4 && (
                <div className="p-2.5 bg-slate-900/40 space-y-2">
                  <div className="grid grid-cols-2 gap-1.5">
                    <div>
                      <label className="block text-[9px] font-bold text-slate-400 mb-1">نمط التظليل</label>
                      <select 
                        value={shadingStyle} 
                        onChange={e => setShadingStyle(e.target.value)}
                        className="w-full text-[10px] bg-slate-950 border border-slate-700 rounded-lg p-1 h-7 outline-none font-bold text-slate-200"
                      >
                        <option value="ظلال مسقطة سينمائية حادة">سينمائي حاد</option>
                        <option value="تظليل واقعي ناعم انتشار الضوء">واقعي ناعم</option>
                        <option value="ظلال عميقة للتداخل بين الحروف">تداخل عميق</option>
                        <option value="بروز حاد وارتفاع ملموس">بروز حاد</option>
                        <option value="بدون ظلال مسقطة">بدون ظلال</option>
                      </select>
                    </div>

                    <div>
                      <label className="block text-[9px] font-bold text-slate-400 mb-1">الخلفية</label>
                      <div className="flex gap-1">
                        <select 
                          value={bgMaterial} 
                          onChange={e => setBgMaterial(e.target.value)}
                          className="flex-1 text-[10px] bg-slate-950 border border-slate-700 rounded-lg p-1 h-7 outline-none font-bold text-slate-200"
                        >
                          <option value="ورق أبيض ناصع فاخر">ورق أبيض ناصع</option>
                          <option value="رخام كارا أبيض فاخر">رخام كارا أبيض</option>
                          <option value="ورق مقهر معتق عتيق">ورق معتق عتيق</option>
                          <option value="خشب طبيعي فاخر (Natural Fine Wood)">خشب طبيعي فاخر</option>
                          <option value="خشب داكن معتق (Dark Aged Wood)">خشب داكن معتق</option>
                          <option value="ورق محبب خشن (Rough Grainy Cotton Paper)">ورق محبب خشن</option>
                          <option value="ورق بردي أثري (Vintage Papyrus Paper)">ورق بردي أثري</option>
                          <option value="جلد صناعي فاخر (Synthetic Leather)">جلد صناعي فاخر</option>
                          <option value="جلد ملكي معتق">جلد ملكي معتق</option>
                          <option value="رخام ماركينا أسود">رخام ماركينا أسود</option>
                          <option value="مخمل زمردي داكن">مخمل زمردي</option>
                          <option value="ساتان مموج فاخر">ساتان مموج</option>
                          <option value="خلفية شفافة مفرغة للقص">خلفية شفافة (Alpha)</option>
                        </select>
                        {bgMaterial === 'جلد صناعي فاخر (Synthetic Leather)' && (
                          <input 
                            type="color" 
                            value={leatherColor} 
                            onChange={e => setLeatherColor(e.target.value)}
                            className="w-6 h-7 shrink-0 cursor-pointer border border-slate-700 rounded bg-slate-900 p-0" 
                            title="اختر لون الجلد"
                          />
                        )}
                      </div>
                    </div>
                  </div>

                  {bgMaterial.includes('ساتان') && (
                    <div className="flex items-center gap-2 bg-slate-950 border border-slate-800 rounded-lg p-1.5">
                      <span className="text-[9px] font-bold text-slate-400 shrink-0">تموج الساتان:</span>
                      <input 
                        type="range" 
                        min="1" 
                        max="10" 
                        value={satinWave} 
                        onChange={e => setSatinWave(Number(e.target.value))}
                        className="w-full accent-teal-500 h-1 cursor-pointer" 
                      />
                    </div>
                  )}

                  <div className="flex items-center gap-4 mt-1">
                    <label className="flex items-center gap-1.5 cursor-pointer text-[10px] font-bold text-slate-200">
                      <input 
                        type="checkbox" 
                        checked={enableDropShadow} 
                        onChange={e => setEnableDropShadow(e.target.checked)}
                        className="w-3.5 h-3.5 text-teal-600 rounded border-slate-700 bg-slate-900" 
                      />
                      <span>إضافة ظل</span>
                    </label>
                    <label className="flex items-center gap-1.5 cursor-pointer text-[10px] font-bold text-slate-200">
                      <input 
                        type="checkbox" 
                        checked={enableEngraved} 
                        onChange={e => setEnableEngraved(e.target.checked)}
                        className="w-3.5 h-3.5 text-teal-600 rounded border-slate-700 bg-slate-900" 
                      />
                      <span>تأثير غائر</span>
                    </label>
                  </div>

                  <div>
                    <div className="flex justify-between items-center mb-0.5">
                      <label className="block text-[9px] font-bold text-slate-400">توجيهات تفصيلية إضافية</label>
                      <button 
                        type="button" 
                        onClick={handleEnhancePrompt}
                        className="text-[9px] text-amber-400 hover:text-amber-300 flex items-center gap-1 font-bold"
                      >
                        <Sparkles className="w-3 h-3" />
                        <span>تحسين بالتوجيه الذكي</span>
                      </button>
                    </div>
                    <input 
                      type="text" 
                      value={extraDirectives} 
                      onChange={e => setExtraDirectives(e.target.value)}
                      placeholder="مثال: إضافة إضاءة ذهبية دافئة جانبيّة، مع لمسات حبر زبرجدي..." 
                      className="w-full text-[10px] bg-slate-950 border border-slate-700 rounded-lg p-1.5 h-7 outline-none font-bold text-slate-200 focus:border-teal-500"
                    />
                  </div>
                </div>
              )}
            </div>

          </div>
        </aside>

        {/* MAIN VIEWPORT CANVAS */}
        <section className="flex-1 flex flex-col gap-2 h-full overflow-hidden relative">
          
          <div className="flex-1 bg-slate-900 border border-slate-800 rounded-xl shadow-md flex flex-col overflow-hidden relative">
            
            {/* Viewport Header */}
            <div className="h-9 border-b border-slate-800 bg-slate-950/80 px-3 flex items-center justify-between shrink-0 z-10">
              <div className="flex items-center gap-2">
                <ImageIcon className="w-3.5 h-3.5 text-teal-400" />
                <span className="text-xs font-bold text-slate-200">المعاينة المولدة بالذكاء الاصطناعي</span>
              </div>

              <div className="flex items-center gap-2">
                <span className={`text-[9px] px-2 py-0.5 rounded-full font-bold border ${currentImage ? 'bg-teal-950 text-teal-300 border-teal-700/60' : 'bg-slate-800 text-slate-400 border-slate-700'}`}>
                  {currentImage ? 'مكتمل AI 8K' : 'بانتظار التوليد'}
                </span>
              </div>
            </div>

            {/* Image Canvas with Checkerboard Background */}
            <div className="flex-1 w-full h-full flex items-center justify-center relative overflow-hidden bg-slate-950" style={{
              backgroundImage: 'linear-gradient(45deg, #1e293b 25%, transparent 25%), linear-gradient(-45deg, #1e293b 25%, transparent 25%), linear-gradient(45deg, transparent 75%, #1e293b 75%), linear-gradient(-45deg, transparent 75%, #1e293b 75%)',
              backgroundSize: '16px 16px',
              backgroundPosition: '0 0, 0 8px, 8px -8px, -8px 0px'
            }}>
              
              {/* Empty State */}
              {!currentImage && !isLoading && (
                <div className="flex flex-col items-center justify-center text-slate-600 gap-3 p-6 text-center">
                  <PenTool className="w-12 h-12 opacity-30 text-teal-400" />
                  <span className="text-xs font-bold text-slate-400">قم بإدخال النص وضبط الإعدادات، ثم اضغط على "توليد 8K" بالأسفل</span>
                </div>
              )}

              {/* Display Result Image */}
              {currentImage && (
                <img 
                  src={currentImage} 
                  alt="المخطوطة المولدة" 
                  className="max-w-full max-h-full object-contain absolute inset-0 m-auto shadow-2xl transition-all z-10" 
                />
              )}

              {/* Loading Overlay */}
              {isLoading && (
                <div className="absolute inset-0 bg-slate-950/90 backdrop-blur-md flex flex-col items-center justify-center gap-3 z-50">
                  <div className="relative flex items-center justify-center">
                    <div className="w-16 h-16 border-4 border-amber-500/20 border-t-amber-400 rounded-full animate-spin"></div>
                    <PenTool className="w-5 h-5 text-amber-400 absolute animate-pulse" />
                  </div>
                  <div className="text-center space-y-1">
                    <div className="text-3xl font-black text-amber-400 mb-1 font-mono drop-shadow-md">{loadingProgress}%</div>
                    <span className="text-xs font-black text-amber-300 block animate-pulse">{loadingTitle}</span>
                    <span className="text-[10px] text-slate-400 block font-mono">{loadingSubtext}</span>
                  </div>
                </div>
              )}

            </div>
          </div>

          {/* ACTION BARS STACKED AT BOTTOM */}
          <div className="flex flex-col items-center gap-2 w-full shrink-0 z-40">
            
            {/* Primary Action Bar */}
            <div className="w-full max-w-4xl bg-slate-900/90 backdrop-blur-md border border-slate-700/60 shadow-2xl rounded-xl px-4 py-2.5 flex flex-wrap items-center justify-between gap-3">
              
              <button 
                type="button" 
                onClick={handleGenerate}
                disabled={isLoading}
                className="bg-gradient-to-r from-amber-600 via-amber-500 to-orange-500 hover:from-amber-500 hover:to-orange-400 text-slate-950 font-black text-xs py-2.5 px-6 rounded-xl shadow-lg shadow-amber-500/20 transition-all flex items-center gap-2 active:scale-95 shrink-0 disabled:opacity-50 disabled:cursor-not-allowed"
              >
                <Wand2 className="w-4 h-4" />
                <span>توليد 8K</span>
              </button>
              
              <div className="hidden sm:block h-8 w-px bg-slate-700/60 mx-1"></div>
              
              <div className="flex flex-wrap items-center justify-center gap-4 flex-1">
                {/* Aspect Ratio Selector */}
                <div className="bg-slate-950/80 rounded-xl p-1 border border-slate-700/80 flex items-center shadow-inner shrink-0">
                  {[
                    { val: '1:1', label: 'مربع' },
                    { val: '16:9', label: 'أفقي' },
                    { val: '9:16', label: 'رأسي' },
                    { val: '4:3', label: 'كلاسيكي' },
                  ].map(ar => (
                    <button
                      key={ar.val}
                      type="button"
                      onClick={() => setAspectRatio(ar.val)}
                      className={`px-3 py-1 rounded-lg text-[10px] font-bold transition-all ${aspectRatio === ar.val ? 'bg-slate-800 text-amber-300' : 'text-slate-400 hover:text-white'}`}
                    >
                      {ar.label}
                    </button>
                  ))}
                </div>
                
                {/* Export Buttons */}
                <div className="flex items-center gap-1.5 shrink-0">
                  <button 
                    type="button" 
                    onClick={() => exportImage('png')}
                    disabled={!currentImage}
                    className="bg-slate-800 hover:bg-teal-600 text-white text-[10px] font-bold px-3 py-2 rounded-xl transition-colors flex items-center gap-1.5 shadow border border-slate-700 hover:border-teal-500 disabled:opacity-40"
                    title="تنزيل كصورة PNG"
                  >
                    <FileImage className="w-3.5 h-3.5" />
                    <span>PNG</span>
                  </button>
                  <button 
                    type="button" 
                    onClick={() => exportImage('jpg')}
                    disabled={!currentImage}
                    className="bg-slate-800 hover:bg-blue-600 text-white text-[10px] font-bold px-3 py-2 rounded-xl transition-colors flex items-center gap-1.5 shadow border border-slate-700 hover:border-blue-500 disabled:opacity-40"
                    title="تنزيل كصورة JPG"
                  >
                    <Download className="w-3.5 h-3.5" />
                    <span>JPG</span>
                  </button>
                  <button 
                    type="button" 
                    onClick={() => exportImage('transparent')}
                    disabled={!currentImage}
                    className="bg-slate-800 hover:bg-amber-600 text-white text-[10px] font-bold px-3 py-2 rounded-xl transition-colors flex items-center gap-1.5 shadow border border-slate-700 hover:border-amber-500 disabled:opacity-40"
                    title="تنزيل بخلفية مفرغة (شفافة)"
                  >
                    <Scissors className="w-3.5 h-3.5" />
                    <span>مفرغ</span>
                  </button>
                </div>
              </div>
            </div>

            {/* Multi-Turn Refinement Bar */}
            {currentImage && (
              <div className="w-full max-w-4xl bg-slate-900/90 backdrop-blur-md border border-amber-500/40 rounded-xl p-1.5 shadow-2xl flex items-center gap-1.5 transition-all">
                <Sparkles className="w-4 h-4 text-amber-400 mr-1 ml-1 shrink-0" />
                <input 
                  type="text" 
                  value={multiTurnPrompt} 
                  onChange={e => setMultiTurnPrompt(e.target.value)}
                  onKeyDown={e => e.key === 'Enter' && handleMultiTurnEdit()}
                  placeholder="تعديل المخطوطة المولدة (مثال: اجعل الزخارف أكثر كثافة، أو غير خلفية اللوحة لمخمل أسود)..." 
                  className="flex-1 text-[11px] bg-slate-950 border border-slate-700 rounded-lg px-2.5 py-2 text-slate-100 outline-none focus:border-amber-400 font-bold"
                />
                <button 
                  type="button" 
                  onClick={handleMultiTurnEdit}
                  disabled={isLoading}
                  className="bg-amber-500 hover:bg-amber-400 text-slate-950 text-[10px] font-black px-4 py-2 rounded-lg transition shrink-0 flex items-center gap-1 shadow disabled:opacity-50"
                >
                  <span>تعديل</span>
                  <Send className="w-3 h-3" />
                </button>
              </div>
            )}

          </div>

        </section>

      </div>

      {/* HISTORY DRAWER */}
      {isHistoryOpen && (
        <div className="fixed inset-0 z-50 flex justify-start">
          <div 
            className="absolute inset-0 bg-slate-950/60 backdrop-blur-sm transition-opacity" 
            onClick={() => setIsHistoryOpen(false)}
          />
          <div className="relative bg-slate-900 border-l border-slate-800 h-full w-[380px] max-w-[85vw] flex flex-col shadow-2xl z-10 transition-transform">
            <div className="p-4 border-b border-slate-800 flex items-center justify-between bg-slate-950/80">
              <div className="flex items-center gap-2">
                <Clock className="w-4 h-4 text-amber-400" />
                <h3 className="font-extrabold text-sm text-slate-100">سجل الأعمال والتنزيلات</h3>
              </div>
              <button 
                type="button" 
                onClick={() => setIsHistoryOpen(false)} 
                className="text-slate-400 hover:text-white p-1 rounded-full hover:bg-slate-800 transition"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            
            <div className="p-3 overflow-y-auto flex flex-col gap-3 flex-1 bg-slate-900/50 custom-scrollbar">
              {historyItems.length === 0 ? (
                <div className="flex flex-col items-center justify-center p-8 text-slate-500 text-center gap-2">
                  <PenTool className="w-8 h-8 opacity-40 text-slate-600" />
                  <span className="text-xs font-bold">لا توجد أعمال محفوظة حالياً</span>
                </div>
              ) : (
                historyItems.map(item => (
                  <div key={item.id} className="bg-slate-950 border border-slate-800 rounded-xl overflow-hidden group hover:border-amber-500/50 transition shadow-lg flex flex-col">
                    <div className="h-32 bg-slate-900 relative overflow-hidden flex items-center justify-center p-2 shrink-0" style={{
                      backgroundImage: 'linear-gradient(45deg, #1e293b 25%, transparent 25%), linear-gradient(-45deg, #1e293b 25%, transparent 25%), linear-gradient(45deg, transparent 75%, #1e293b 75%), linear-gradient(-45deg, transparent 75%, #1e293b 75%)',
                      backgroundSize: '16px 16px',
                      backgroundPosition: '0 0, 0 8px, 8px -8px, -8px 0px'
                    }}>
                      <img src={item.base64} alt={item.text} className="max-h-full max-w-full object-contain drop-shadow-md rounded" />
                    </div>
                    <div className="p-3 space-y-1.5 flex-1 flex flex-col justify-between bg-slate-900/80">
                      <div>
                        <p className="font-bold text-xs text-slate-200 truncate" title={item.text || 'مخطوطة'}>{item.text || 'مخطوطة بدون نص'}</p>
                        <p className="text-[10px] text-amber-400 truncate">{item.style || ''}</p>
                      </div>
                      
                      <div className="grid grid-cols-2 gap-1.5 mt-2 pt-2 border-t border-slate-800/60">
                        <button 
                          type="button" 
                          onClick={() => handleRestoreFromHistory(item)} 
                          className="bg-slate-800 hover:bg-slate-700 text-slate-200 text-[10px] font-bold py-1.5 rounded transition flex justify-center items-center gap-1"
                        >
                          <RotateCcw className="w-3 h-3" />
                          <span>استعادة</span>
                        </button>
                        <button 
                          type="button" 
                          onClick={() => {
                            const a = document.createElement('a');
                            a.download = `Calligraphy-${item.id}.png`;
                            a.href = item.base64;
                            a.click();
                          }} 
                          className="bg-teal-900/40 hover:bg-teal-700 text-teal-300 hover:text-white text-[10px] font-bold py-1.5 rounded transition flex justify-center items-center gap-1 border border-teal-800/50"
                        >
                          <Download className="w-3 h-3" />
                          <span>تنزيل</span>
                        </button>
                      </div>
                    </div>
                  </div>
                ))
              )}
            </div>
            
            <div className="p-3 border-t border-slate-800 bg-slate-950 flex justify-between items-center text-[10px] shrink-0">
              <span className="text-emerald-400 font-bold flex items-center gap-1">
                <Check className="w-3 h-3" /> متزامن محلياً
              </span>
              <button 
                type="button" 
                onClick={handleClearHistory} 
                className="text-rose-400 hover:text-rose-300 font-bold px-2 py-1 rounded hover:bg-rose-950/30 transition flex items-center gap-1"
              >
                <Trash2 className="w-3 h-3" /> مسح السجل
              </button>
            </div>
          </div>
        </div>
      )}

      {/* FLOATING TOAST NOTIFICATIONS */}
      <div className="fixed top-14 left-4 z-50 flex flex-col gap-2 pointer-events-none">
        {toasts.map(toast => (
          <div 
            key={toast.id} 
            className={`pointer-events-auto px-3 py-2 rounded-lg border shadow-xl text-xs font-bold flex items-center gap-2 transition-all ${
              toast.type === 'success' ? 'bg-emerald-950 border-emerald-700 text-emerald-200' :
              toast.type === 'error' ? 'bg-rose-950 border-rose-700 text-rose-200' :
              'bg-amber-950 border-amber-700 text-amber-200'
            }`}
          >
            {toast.type === 'success' ? <CheckCircle className="w-3.5 h-3.5" /> :
             toast.type === 'error' ? <AlertCircle className="w-3.5 h-3.5" /> :
             <Info className="w-3.5 h-3.5" />}
            <span>{toast.text}</span>
          </div>
        ))}
      </div>

    </div>
  );
}
