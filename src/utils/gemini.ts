/**
 * Global Gemini API Auto-Wiring & Injection Utility
 * Automatically resolves and injects ready API keys into all child projects,
 * iframes, React components, and HTML applications.
 */

let inMemoryServerKey = '';

/**
 * Resolves the Gemini API Key according to the strict priority order:
 * 1. import.meta.env.VITE_GEMINI_API_KEY
 * 2. localStorage.getItem('gemini_api_key')
 * 3. window.process?.env?.VITE_GEMINI_API_KEY
 * 4. In-memory or session server key fetched from backend
 */
export function resolveGeminiApiKey(): string {
  try {
    if (import.meta.env?.VITE_GEMINI_API_KEY) {
      const k = String(import.meta.env.VITE_GEMINI_API_KEY).trim();
      if (k) return k;
    }
  } catch {
    // ignore
  }

  try {
    const stored = localStorage.getItem('gemini_api_key');
    if (stored && stored.trim()) {
      return stored.trim();
    }
  } catch {
    // ignore
  }

  try {
    const winProcess = (window as unknown as { process?: { env?: Record<string, string> } })?.process?.env?.VITE_GEMINI_API_KEY;
    if (winProcess && winProcess.trim()) {
      return winProcess.trim();
    }
  } catch {
    // ignore
  }

  if (inMemoryServerKey) {
    return inMemoryServerKey;
  }

  try {
    const sessionKey = sessionStorage.getItem('server_gemini_api_key');
    if (sessionKey && sessionKey.trim()) {
      return sessionKey.trim();
    }
  } catch {
    // ignore
  }

  return '';
}

/**
 * Checks if an API key exists or is ready.
 */
export function hasGeminiApiKey(): boolean {
  return Boolean(resolveGeminiApiKey());
}

/**
 * Initializes Gemini auto-wiring by querying the server's configured key
 * if none is explicitly saved locally.
 */
export async function initGeminiAutoWiring(apiBase = ''): Promise<string> {
  const currentKey = resolveGeminiApiKey();
  if (currentKey) {
    return currentKey;
  }

  try {
    const targetUrl = `${apiBase}/api/gemini`;
    const res = await fetch(targetUrl, { method: 'GET' });
    if (res.ok) {
      const data = await res.json() as { apiKey?: string; hasKey?: boolean };
      if (data?.apiKey && typeof data.apiKey === 'string') {
        const key = data.apiKey.trim();
        inMemoryServerKey = key;
        try {
          sessionStorage.setItem('server_gemini_api_key', key);
          if (!localStorage.getItem('gemini_api_key')) {
            localStorage.setItem('gemini_api_key', key);
          }
        } catch {
          // ignore storage quota
        }
        return key;
      }
    }
  } catch {
    // ignore fetch errors
  }

  return '';
}

/**
 * Injects a ready, auto-configured Gemini API environment into arbitrary HTML / React
 * single-file code that executes inside an iframe sandbox.
 * 
 * Injected globals:
 * - window.process.env.GEMINI_API_KEY
 * - window.process.env.VITE_GEMINI_API_KEY
 * - window.process.env.API_KEY
 * - window.__GEMINI_API_KEY__
 * - window.GEMINI_API_KEY
 * 
 * Also intercepts calls to generativelanguage.googleapis.com to automatically
 * append the key query parameter if absent.
 */
export function injectGeminiApiIntoHtml(html: string): string {
  if (!html || typeof html !== 'string') return html;

  const key = resolveGeminiApiKey();
  const safeKeyStr = JSON.stringify(key || '');

  const injectionScript = `
<script id="gemini-auto-injector">
(function() {
  try {
    var KEY = ${safeKeyStr};
    window.process = window.process || { env: {} };
    window.process.env = window.process.env || {};
    if (KEY) {
      window.process.env.GEMINI_API_KEY = KEY;
      window.process.env.VITE_GEMINI_API_KEY = KEY;
      window.process.env.API_KEY = KEY;
      window.__GEMINI_API_KEY__ = KEY;
      window.GEMINI_API_KEY = KEY;
    }

    // Auto-intercept fetch requests to Google GenAI endpoints to append the key
    if (KEY && typeof window.fetch === 'function') {
      var origFetch = window.fetch;
      window.fetch = function(resource, init) {
        try {
          var url = typeof resource === 'string' ? resource : (resource && resource.url ? resource.url : '');
          if (url && url.indexOf('generativelanguage.googleapis.com') !== -1 && url.indexOf('key=') === -1) {
            var sep = url.indexOf('?') === -1 ? '?' : '&';
            var patchedUrl = url + sep + 'key=' + encodeURIComponent(KEY);
            if (typeof resource === 'string') {
              return origFetch.call(this, patchedUrl, init);
            } else if (resource instanceof Request) {
              return origFetch.call(this, new Request(patchedUrl, resource), init);
            }
          }
        } catch(e) {
          console.warn('Gemini auto-injector warning:', e);
        }
        return origFetch.apply(this, arguments);
      };
    }
  } catch(err) {
    console.warn('Gemini auto-injector init error:', err);
  }
})();
</script>`;

  // Don't inject multiple times
  if (html.includes('gemini-auto-injector')) {
    return html;
  }

  // Inject right after <head> or at the beginning of document
  if (html.includes('<head>')) {
    return html.replace('<head>', `<head>${injectionScript}`);
  } else if (html.includes('<html')) {
    return html.replace(/<html[^>]*>/, `$&${injectionScript}`);
  } else {
    return `${injectionScript}\n${html}`;
  }
}
