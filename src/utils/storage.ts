import type { Category, Item } from '../App';

export const DEFAULT_CATEGORIES: Category[] = [
  { id: 'cat-1', name: 'أدوات الذكاء الاصطناعي', order_index: 0 },
  { id: 'cat-2', name: 'الملاحظات والمهام', order_index: 1 },
  { id: 'cat-3', name: 'الأكواد والتطبيقات', order_index: 2 },
  { id: 'cat-4', name: 'روابط هامة', order_index: 3 },
];

export const DEFAULT_ITEMS: Item[] = [
  {
    id: 'item-calligraphy',
    category_id: 'cat-1',
    name: 'استوديو الخط العربي والزخرفة',
    type: 'calligraphy',
    content: '',
    order_index: 0,
  },
  {
    id: 'item-2',
    category_id: 'cat-2',
    name: 'ملاحظات سريعة',
    type: 'note',
    content: JSON.stringify([
      {
        id: '1',
        title: 'ملاحظة ترحيبية',
        html: '<p>مرحباً بك في <strong>لوحة تحكم علي</strong>! جميع بياناتك وتعديلاتك محفوظة سحابياً أونلاين وتتزامن فورياً عبر مختلف أجهزتك.</p>',
      },
    ]),
    order_index: 0,
  },
  {
    id: 'item-3',
    category_id: 'cat-3',
    name: 'تطبيق تجريبي HTML',
    type: 'code',
    content: `<!DOCTYPE html>
<html lang="ar" dir="rtl">
<head>
  <meta charset="utf-8" />
  <style>
    body { font-family: system-ui, sans-serif; display: flex; flex-direction: column; align-items: center; justify-content: center; height: 100vh; margin: 0; background: #f0fdf4; color: #166534; }
    .card { background: white; padding: 2rem 3rem; border-radius: 12px; box-shadow: 0 4px 6px -1px rgba(0,0,0,0.1); text-align: center; }
    button { background: #166534; color: white; border: none; padding: 0.5rem 1.5rem; border-radius: 6px; font-size: 1rem; cursor: pointer; margin-top: 1rem; }
    button:hover { background: #15803d; }
  </style>
</head>
<body>
  <div class="card">
    <h2>🎉 محرر الأكواد والتطبيقات</h2>
    <p>يمكنك تحرير كود HTML/CSS/JS هنا وتشغيله مباشرة في المعاينة الفورية مع مفتاح الذكاء الاصطناعي المحقون تلقائياً.</p>
    <button onclick="alert('لوحة تحكم علي تعمل بنجاح!')">اضغط للتجربة</button>
  </div>
</body>
</html>`,
    order_index: 0,
  },
  {
    id: 'item-4',
    category_id: 'cat-4',
    name: 'محرك بحث Google',
    type: 'link',
    content: JSON.stringify([
      { id: 'link-1', title: 'Google', url: 'https://www.google.com' },
    ]),
    order_index: 0,
  },
];

const CATS_STORAGE_KEY = 'aly_categories';
const ITEMS_STORAGE_KEY = 'aly_items';
const CLOUD_FALLBACK_URL = 'https://ais-pre-tgjwik5uyuale5xqsg6e7z-628779683389.europe-west2.run.app';

/**
 * Returns the resolved API Base URL.
 * When hosted on Cloudflare Workers or static hosts, routes to the cloud backend.
 */
export function getApiBaseUrl(): string {
  try {
    const custom = localStorage.getItem('aly_backend_url');
    if (custom && custom.trim()) {
      return custom.trim().replace(/\/+$/, '');
    }
  } catch {
    // ignore
  }

  if (typeof window !== 'undefined' && window.location) {
    const hostname = window.location.hostname || '';
    // If running on local server or Google Cloud Run host, relative /api is direct
    if (
      hostname === 'localhost' ||
      hostname === '127.0.0.1' ||
      hostname.endsWith('.run.app')
    ) {
      return '';
    }
    // If running on Cloudflare Workers or other static deployment, route to live cloud backend
    if (
      hostname.endsWith('.workers.dev') ||
      hostname.endsWith('.pages.dev') ||
      hostname.endsWith('.github.io') ||
      hostname.includes('pages.dev')
    ) {
      return CLOUD_FALLBACK_URL;
    }
  }

  return '';
}

/**
 * Safely fetches JSON with automatic base URL routing and timeout handling.
 */
export async function safeFetchJson<T>(url: string, options?: RequestInit): Promise<T | null> {
  const fullUrl = url.startsWith('/api') ? `${getApiBaseUrl()}${url}` : url;
  const controller = new AbortController();
  const timeoutId = setTimeout(() => controller.abort(), 10000);

  try {
    const res = await fetch(fullUrl, {
      ...options,
      signal: controller.signal,
    });
    clearTimeout(timeoutId);

    if (!res.ok) return null;
    const contentType = res.headers.get('content-type') || '';
    if (!contentType.includes('application/json')) {
      return null;
    }
    return (await res.json()) as T;
  } catch {
    clearTimeout(timeoutId);
    return null;
  }
}

/**
 * Loads categories from local cache for instant initial render.
 */
export function getLocalCategories(): Category[] {
  try {
    const raw = localStorage.getItem(CATS_STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw);
      if (Array.isArray(parsed) && parsed.length > 0) {
        return parsed;
      }
    }
  } catch {
    // fallback
  }
  return DEFAULT_CATEGORIES;
}

export function saveLocalCategories(cats: Category[]): void {
  try {
    localStorage.setItem(CATS_STORAGE_KEY, JSON.stringify(cats));
  } catch {
    // ignore quota errors
  }
}

/**
 * Loads items from local cache for instant initial render.
 */
export function getLocalItems(): Item[] {
  try {
    const raw = localStorage.getItem(ITEMS_STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw);
      if (Array.isArray(parsed) && parsed.length > 0) {
        return parsed;
      }
    }
  } catch {
    // fallback
  }
  return DEFAULT_ITEMS;
}

export function saveLocalItems(items: Item[]): void {
  try {
    localStorage.setItem(ITEMS_STORAGE_KEY, JSON.stringify(items));
  } catch {
    // ignore quota errors
  }
}
