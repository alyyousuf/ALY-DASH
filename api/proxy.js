import { authenticateRequest } from './_supabase.js';

export default async function handler(req, res) {
  if (req.method !== 'GET') return res.status(405).end();
  if (!await authenticateRequest(req, res)) return;

  const { url } = req.query;
  if (typeof url !== 'string') return res.status(400).json({ error: 'Missing or invalid URL' });
  
  try {
    let target;
    try {
      target = new URL(url);
    } catch {
      return res.status(400).json({ error: 'Invalid URL' });
    }
    if (target.protocol !== 'http:' && target.protocol !== 'https:') {
      return res.status(400).json({ error: 'Only HTTP and HTTPS URLs are supported' });
    }

    const response = await fetch(target, {
      headers: {
        'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/91.0.4472.124 Safari/537.36'
      }
    });
    
    const contentType = response.headers.get('content-type');
    let body = await response.text();
    
    // Inject base tag to fix relative assets (CSS, JS, Images)
    if (contentType && contentType.includes('text/html')) {
      try {
        const origin = new URL(url).origin;
        body = body.replace(/<head>/i, `<head><base href="${origin}/">`);
        
        // Remove X-Frame-Options blocking scripts if they exist
        body = body.replace(/if\s*\(\s*window\.top\s*!==\s*window\.self\s*\)/g, 'if(false)');
        
        const injectionScript = `
        <script>
          // Intercept links
          document.addEventListener('click', function(e) {
            const a = e.target.closest('a');
            if (a && a.href && (a.target === '_blank' || a.target === '_new' || e.ctrlKey || e.metaKey)) {
              e.preventDefault();
              window.parent.postMessage({ type: 'open_new_link_tab', url: a.href }, '*');
            }
          });
        </script>
        `;
        if (body.includes('</body>')) {
          body = body.replace(/<\/body>/i, injectionScript + '</body>');
        } else {
          body += injectionScript;
        }
      } catch(e) {}
    }
    
    res.setHeader('Content-Type', contentType || 'text/html');
    res.setHeader('Content-Security-Policy', 'sandbox allow-scripts allow-forms allow-popups;');
    res.setHeader('Access-Control-Allow-Origin', '*');
    res.send(body);
  } catch (e) {
    res.status(500).json({ error: e.message });
  }
}