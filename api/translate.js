import { authenticateRequest } from './_supabase.js';

export default async function handler(req, res) {
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.setHeader('Access-Control-Allow-Methods', 'POST, OPTIONS');
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type');
  if (req.method === 'OPTIONS') return res.status(204).end();

  if (req.method !== 'POST') return res.status(405).end();
  
  if (!await authenticateRequest(req, res)) return;

  const { text, from = 'ar', to = 'en' } = req.body;
  if (!text) return res.status(400).json({ error: 'Missing text' });

  try {
    const url = `https://translate.googleapis.com/translate_a/single?client=gtx&sl=${from}&tl=${to}&dt=t&q=${encodeURIComponent(text)}`;
    const response = await fetch(url, {
      headers: {
        'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/91.0.4472.124 Safari/537.36'
      }
    });
    
    if (!response.ok) {
      throw new Error(`Google API returned ${response.status}`);
    }
    
    const data = await response.json();
    const translatedText = data[0].map(item => item[0]).join('');
    
    res.status(200).json({ translatedText });
  } catch (e) {
    console.error('Translation error:', e);
    // Fallback to MyMemory if Google fails
    try {
      const fallbackUrl = `https://api.mymemory.translated.net/get?q=${encodeURIComponent(text)}&langpair=${from}|${to}`;
      const fallbackRes = await fetch(fallbackUrl);
      const fallbackData = await fallbackRes.json();
      res.status(200).json({ translatedText: fallbackData.responseData.translatedText });
    } catch (fallbackError) {
      res.status(500).json({ error: e.message });
    }
  }
}