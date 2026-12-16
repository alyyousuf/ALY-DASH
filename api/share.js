import { authenticateRequest } from './_supabase.js';

export default async function handler(req, res) {
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.setHeader('Access-Control-Allow-Methods', 'GET, OPTIONS');
  if (req.method === 'OPTIONS') return res.status(204).end();
  if (req.method !== 'GET') return res.status(405).end();

  const { id } = req.query;
  if (!id) return res.status(400).json({ error: 'Missing id' });

  try {
    const supabase = await authenticateRequest(req, res);
    if (!supabase) return;

    const { data, error } = await supabase
      .from('aly_items')
      .select('*')
      .eq('id', id)
      .single();

    if (error || !data) {
      return res.status(404).send('<h1>عنصر غير موجود</h1>');
    }

    if (data.type === 'code' || data.type === 'canvas') {
      res.setHeader('Content-Type', 'text/html; charset=utf-8');
      res.setHeader('Content-Security-Policy', 'sandbox allow-scripts;');
      return res.send(data.content);
    } else if (data.type === 'link' || data.type === 'prototype') {
      // Redirect to the link
      res.redirect(data.content);
    } else {
      // For notes, images, etc.
      res.setHeader('Content-Type', 'text/html; charset=utf-8');
      res.setHeader('Content-Security-Policy', 'sandbox allow-scripts;');
      return res.send(`
        <html dir="rtl">
        <head>
          <title>${data.name}</title>
          <style>body { font-family: system-ui, sans-serif; padding: 2rem; background: #f8fafc; }</style>
        </head>
        <body>
          <div style="max-w: 800px; margin: 0 auto; background: white; padding: 2rem; border-radius: 8px; box-shadow: 0 4px 6px -1px rgb(0 0 0 / 0.1);">
            <h1 style="margin-top: 0;">${data.name}</h1>
            <hr style="border: 1px solid #eee; margin: 1rem 0;" />
            <div>${data.content}</div>
          </div>
        </body>
        </html>
      `);
    }
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
}