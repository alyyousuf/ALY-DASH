import fs from 'fs';
import path from 'path';
import { createClient } from '@supabase/supabase-js';

const SUPABASE_URL = process.env.SUPABASE_URL || process.env.VITE_SUPABASE_URL || process.env.NEXT_PUBLIC_SUPABASE_URL;
const SUPABASE_KEY = process.env.SUPABASE_ANON_KEY || process.env.VITE_SUPABASE_ANON_KEY || process.env.SUPABASE_SERVICE_ROLE_KEY;
const realSupabase = (SUPABASE_URL && SUPABASE_KEY) ? createClient(SUPABASE_URL, SUPABASE_KEY) : null;

const DATA_FILE = path.resolve(process.cwd(), '.data_store.json');

let categories = [
  { id: 'cat-1', name: 'أدوات الذكاء الاصطناعي', order_index: 0 },
  { id: 'cat-2', name: 'الملاحظات والمهام', order_index: 1 },
  { id: 'cat-3', name: 'الأكواد والتطبيقات', order_index: 2 },
  { id: 'cat-4', name: 'روابط هامة', order_index: 3 },
];

let items = [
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
        html: '<p>مرحباً بك في <strong>لوحة تحكم علي</strong>! يمكنك حفظ الملاحظات وتعديلها بسهولة هنا.</p>',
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
    <p>يمكنك تحرير كود HTML/CSS/JS هنا وتشغيله مباشرة في المعاينة الفورية.</p>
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

function initStore() {
  try {
    if (fs.existsSync(DATA_FILE)) {
      const parsed = JSON.parse(fs.readFileSync(DATA_FILE, 'utf8'));
      if (Array.isArray(parsed?.categories) && parsed.categories.length > 0) categories = parsed.categories;
      if (Array.isArray(parsed?.items) && parsed.items.length > 0) items = parsed.items;
    }
  } catch {}
}

function persistStore() {
  try {
    fs.writeFileSync(DATA_FILE, JSON.stringify({ categories, items }, null, 2), 'utf8');
  } catch {}
}

initStore();

class QueryBuilder {
  constructor(tableName) {
    this.tableName = tableName;
    this.action = 'select';
    this.filters = [];
    this.sort = null;
    this.payload = null;
    this.isSingle = false;
  }

  select() {
    return this;
  }

  order(field, { ascending = true } = {}) {
    this.sort = { field, ascending };
    return this;
  }

  eq(field, value) {
    this.filters.push({ field, value });
    return this;
  }

  insert(data) {
    this.action = 'insert';
    this.payload = data;
    return this;
  }

  update(data) {
    this.action = 'update';
    this.payload = data;
    return this;
  }

  delete() {
    this.action = 'delete';
    return this;
  }

  single() {
    this.isSingle = true;
    return this;
  }

  async execute() {
    let table = this.tableName === 'aly_categories' ? categories : items;

    if (this.action === 'select') {
      let result = [...table];
      for (const f of this.filters) {
        result = result.filter(item => item[f.field] === f.value);
      }
      if (this.sort) {
        result.sort((a, b) => {
          const valA = a[this.sort.field];
          const valB = b[this.sort.field];
          if (valA < valB) return this.sort.ascending ? -1 : 1;
          if (valA > valB) return this.sort.ascending ? 1 : -1;
          return 0;
        });
      }
      return {
        data: this.isSingle ? (result[0] || null) : result,
        error: null,
      };
    }

    if (this.action === 'insert') {
      const newRecord = { ...this.payload };
      if (!newRecord.id) {
        newRecord.id = Date.now().toString();
      }
      if (this.tableName === 'aly_categories') {
        const idx = categories.findIndex(c => c.id === newRecord.id);
        if (idx >= 0) {
          categories[idx] = { ...categories[idx], ...newRecord };
        } else {
          categories.push(newRecord);
        }
      } else {
        const idx = items.findIndex(i => i.id === newRecord.id);
        if (idx >= 0) {
          items[idx] = { ...items[idx], ...newRecord };
        } else {
          items.push(newRecord);
        }
      }
      persistStore();
      return {
        data: this.isSingle ? newRecord : [newRecord],
        error: null,
      };
    }

    if (this.action === 'update') {
      let updated = null;
      if (this.tableName === 'aly_categories') {
        categories = categories.map(c => {
          const match = this.filters.every(f => c[f.field] === f.value);
          if (match) {
            updated = { ...c, ...this.payload };
            return updated;
          }
          return c;
        });
      } else {
        items = items.map(i => {
          const match = this.filters.every(f => i[f.field] === f.value);
          if (match) {
            updated = { ...i, ...this.payload };
            return updated;
          }
          return i;
        });
      }
      persistStore();
      return {
        data: this.isSingle ? updated : (updated ? [updated] : []),
        error: null,
      };
    }

    if (this.action === 'delete') {
      if (this.tableName === 'aly_categories') {
        categories = categories.filter(c => !this.filters.every(f => c[f.field] === f.value));
      } else {
        items = items.filter(i => !this.filters.every(f => i[f.field] === f.value));
      }
      persistStore();
      return { data: null, error: null };
    }

    return { data: null, error: null };
  }

  then(resolve, reject) {
    return this.execute().then(resolve, reject);
  }
}

const mockSupabase = {
  from(tableName) {
    return new QueryBuilder(tableName);
  },
};

const client = realSupabase || mockSupabase;
export default client;
