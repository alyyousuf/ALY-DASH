import { GoogleGenAI } from '@google/genai';

export default async function handler(req, res) {
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.setHeader('Access-Control-Allow-Methods', 'GET, POST, OPTIONS');
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type, x-gemini-api-key');

  if (req.method === 'OPTIONS') return res.status(204).end();

  // Resolve API Key: Server env key takes precedence so all visitors can use the app without supplying their own key
  const apiKey =
    process.env.GEMINI_API_KEY ||
    process.env.VITE_GEMINI_API_KEY ||
    req.headers['x-gemini-api-key'] ||
    req.body?.apiKey;

  // Configuration check & auto-injection endpoint for user projects and external tools
  if (req.method === 'GET') {
    return res.status(200).json({
      configured: Boolean(apiKey),
      hasKey: Boolean(apiKey),
      apiKey: apiKey || '',
      message: apiKey ? 'مفتاح Gemini API جاهز ومحقون تلقائياً.' : 'المفتاح غير متوفر في بيئة الخادم.'
    });
  }

  if (req.method !== 'POST') return res.status(405).json({ error: 'Method not allowed' });

  if (!apiKey) {
    return res.status(401).json({
      error: 'MISSING_API_KEY',
      message: 'مفتاح Gemini API غير متوفر في بيئة الخادم. يرجى تهيئة المفتاح للبدء.'
    });
  }

  const ai = new GoogleGenAI({
    apiKey,
    httpOptions: {
      headers: {
        'User-Agent': 'aistudio-build'
      }
    }
  });

  const action = req.body?.action || req.path?.split('/').pop() || 'generate-image';

  try {
    // 1. Streaming Text & Chat Support (Server-Side SSE)
    if (action === 'stream' || action === 'chat-stream' || req.body?.stream) {
      res.setHeader('Content-Type', 'text/event-stream');
      res.setHeader('Cache-Control', 'no-cache');
      res.setHeader('Connection', 'keep-alive');

      const model = req.body?.model || 'gemini-3.8-flash';
      const prompt = req.body?.prompt || req.body?.contents;

      const responseStream = await ai.models.generateContentStream({
        model,
        contents: prompt
      });

      for await (const chunk of responseStream) {
        if (chunk.text) {
          res.write(`data: ${JSON.stringify({ text: chunk.text })}\n\n`);
        }
      }
      res.write('data: [DONE]\n\n');
      return res.end();
    }

    // 2. Chat Support
    if (action === 'chat') {
      const { message, systemInstruction, history } = req.body;
      const model = req.body?.model || 'gemini-3.8-flash';
      const chat = ai.chats.create({
        model,
        config: systemInstruction ? { systemInstruction } : undefined,
        history: Array.isArray(history) ? history : undefined
      });
      const response = await chat.sendMessage({ message: message || '' });
      return res.status(200).json({ text: response.text });
    }

    // 3. Prompt Enhancement Support
    if (action === 'enhance-prompt' || action === 'enhance') {
      const { text, scriptType, prompt: customPrompt } = req.body;
      const promptToSend = customPrompt || `أنت خطاط ومصمم خبير في الخط العربي والفنون الإسلامية والتايبوجرافي.
المهمة: تحسين وتوسيع الوصف التالي لإنشاء لوحة خط عربي استثنائية بدقة فائقة.
النص المطلوب: "${text || ''}"
نوع الخط: "${scriptType || 'الثلث'}"

اكتب وصفاً فائق الدقة باللغة الإنجليزية (English Prompt) موجه لنماذج توليد الصور الاحترافية (مثل Gemini Image و Imagen 3)، يصف بدقة:
- نمط الخط والتكوين الهندسي (Calligraphic composition & ligatures)
- ملمس الورق والحبر والذهب والتعتيق (Gold leaf, black sumi ink, textured aged parchment)
- الإضاءة والظلال والعمق والتفاصيل الدقيقة والزخارف الإسلامية المحيطة
- الألوان والجمالية البصرية الفاخرة (Masterpiece, 8k resolution, cinematic lighting, ultra-detailed).
أخرج فقط نص البرومبت الإنجليزي بدون أي مقدمات أو شروحات.`;

      const response = await ai.models.generateContent({
        model: 'gemini-3.8-flash',
        contents: promptToSend
      });

      const enhanced = response.text || '';
      return res.status(200).json({
        success: true,
        enhancedPrompt: enhanced.trim()
      });
    }

    if (action === 'edit-image' || action === 'edit') {
      const { prompt, imageBase64 } = req.body;
      if (!prompt) {
        return res.status(400).json({ error: 'Missing prompt' });
      }

      let mimeType = 'image/jpeg';
      let rawBase64 = imageBase64 || '';
      if (rawBase64.includes(';base64,')) {
        const parts = rawBase64.split(';base64,');
        mimeType = parts[0].replace('data:', '') || 'image/jpeg';
        rawBase64 = parts[1];
      }

      const contents = {
        parts: [
          {
            inlineData: {
              mimeType,
              data: rawBase64
            }
          },
          { text: prompt }
        ]
      };

      const response = await ai.models.generateContent({
        model: 'gemini-3.1-flash-lite-image',
        contents
      });

      let finalImageUrl = null;
      for (const part of response.candidates?.[0]?.content?.parts ?? []) {
        if (part.inlineData?.data) {
          const outMime = part.inlineData.mimeType || 'image/jpeg';
          finalImageUrl = `data:${outMime};base64,${part.inlineData.data}`;
          break;
        }
      }

      if (finalImageUrl) {
        return res.status(200).json({
          success: true,
          imageUrl: finalImageUrl
        });
      }

      throw new Error('لم يتم استلام صورة معدلة من النموذج.');
    }

    // Default: generate calligraphy image
    if (action === 'generate-image' || action === 'calligraphy' || action === 'generate') {
      const { prompt, aspectRatio = '1:1' } = req.body;
      if (!prompt) {
        return res.status(400).json({ error: 'Missing prompt' });
      }

      // Valid aspect ratios for Gemini image models: "1:1", "3:4", "4:3", "9:16", "16:9"
      const validRatios = ['1:1', '3:4', '4:3', '9:16', '16:9'];
      const targetRatio = validRatios.includes(aspectRatio) ? aspectRatio : '1:1';

      try {
        // Primary: gemini-3.1-flash-lite-image
        const response = await ai.models.generateContent({
          model: 'gemini-3.1-flash-lite-image',
          contents: {
            parts: [{ text: prompt }]
          },
          config: {
            imageConfig: {
              aspectRatio: targetRatio
            }
          }
        });

        for (const part of response.candidates?.[0]?.content?.parts ?? []) {
          if (part.inlineData?.data) {
            const outMime = part.inlineData.mimeType || 'image/jpeg';
            return res.status(200).json({
              success: true,
              imageUrl: `data:${outMime};base64,${part.inlineData.data}`
            });
          }
        }
      } catch (geminiError) {
        console.warn('gemini-3.1-flash-lite-image failed, trying imagen fallback:', geminiError?.message || geminiError);
      }

      // Server-side Fallback: try imagen-3.0-generate-002 and imagen-3.0-generate-001
      for (const fallbackModel of ['imagen-3.0-generate-002', 'imagen-3.0-generate-001']) {
        try {
          const fallbackUrl = `https://generativelanguage.googleapis.com/v1beta/models/${fallbackModel}:predict?key=${apiKey}`;
          const fallbackRes = await fetch(fallbackUrl, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
              instances: [{ prompt }],
              parameters: { sampleCount: 1, aspectRatio: targetRatio, outputOptions: { mimeType: 'image/jpeg' } }
            })
          });

          if (fallbackRes.ok) {
            const fbData = await fallbackRes.json();
            const base64Bytes = fbData?.predictions?.[0]?.bytesBase64Encoded;
            if (base64Bytes) {
              return res.status(200).json({
                success: true,
                imageUrl: `data:image/jpeg;base64,${base64Bytes}`
              });
            }
          }
        } catch (e) {
          console.warn(`Server fallback ${fallbackModel} failed:`, e);
        }
      }

      return res.status(500).json({
        error: 'GENERATION_FAILED',
        message: 'فشل توليد المخطوطة من النموذج. يرجى التحقق من صلاحية مفتاح API والمحاولة مجدداً.'
      });
    }

    return res.status(400).json({ error: 'Unknown action' });
  } catch (error) {
    console.error('Gemini API server route error:', error);
    const errStr = error?.message || String(error);
    if (errStr.includes('API_KEY_INVALID') || errStr.includes('API key not valid')) {
      return res.status(401).json({
        error: 'INVALID_API_KEY',
        message: 'مفتاح Gemini API غير صالح أو غير مفعل. يرجى مراجعة المفتاح وحفظه في الإعدادات.'
      });
    }
    if (errStr.includes('RESOURCE_EXHAUSTED') || errStr.includes('quota')) {
      return res.status(429).json({
        error: 'QUOTA_EXHAUSTED',
        message: 'تم استنفاد الحصة المتاحة لمفتاح API حالياً. يرجى المحاولة لاحقاً.'
      });
    }
    return res.status(500).json({
      error: 'SERVER_ERROR',
      message: 'تعذر الاتصال بخدمة الذكاء الاصطناعي، يرجى المحاولة مجدداً.'
    });
  }
}
