import { useState } from 'react';
import { X, Key, Settings, Globe, Cloud, CheckCircle2 } from 'lucide-react';
import { useLanguage } from '../LanguageContext';
import { resolveGeminiApiKey } from '../utils/gemini';
import { getApiBaseUrl } from '../utils/storage';

export function SettingsModal({ onClose }: { onClose: () => void }) {
  const { t, lang, setLang } = useLanguage();
  const [geminiKey, setGeminiKey] = useState(() => localStorage.getItem('gemini_api_key') || '');
  const [backendUrl, setBackendUrl] = useState(() => localStorage.getItem('aly_backend_url') || '');
  const [adminPassword, setAdminPassword] = useState('');

  const hasActiveKey = Boolean(resolveGeminiApiKey());
  const activeBaseUrl = getApiBaseUrl() || (typeof window !== 'undefined' ? window.location.origin : '');

  const handleSave = () => {
    if (geminiKey.trim()) {
      localStorage.setItem('gemini_api_key', geminiKey.trim());
    } else {
      localStorage.removeItem('gemini_api_key');
    }

    if (backendUrl.trim()) {
      localStorage.setItem('aly_backend_url', backendUrl.trim().replace(/\/+$/, ''));
    } else {
      localStorage.removeItem('aly_backend_url');
    }

    if (adminPassword.trim()) {
      localStorage.setItem('aly_admin_password', adminPassword.trim());
    }

    onClose();
    window.location.reload();
  };

  return (
    <div className="fixed inset-0 bg-slate-900/80 z-[200] flex items-center justify-center p-4 backdrop-blur-sm" onClick={onClose} dir={lang === 'ar' ? 'rtl' : 'ltr'}>
      <div className="bg-white rounded-xl shadow-2xl w-full max-w-md overflow-hidden" onClick={e => e.stopPropagation()}>
        <div className="flex items-center justify-between p-4 border-b border-slate-200 bg-slate-50">
          <h3 className="text-primary font-bold flex items-center gap-2"><Settings className="w-5 h-5"/> {t('settings')}</h3>
          <button onClick={onClose} className="text-slate-400 hover:text-primary"><X className="w-5 h-5"/></button>
        </div>
        <div className="p-6 space-y-4 max-h-[85vh] overflow-y-auto">
          <div>
            <label className="block text-sm font-bold text-slate-700 mb-2 flex items-center gap-2">
              <Globe className="w-4 h-4 text-secondary"/> {t('language')}
            </label>
            <select 
              value={lang} 
              onChange={e => setLang(e.target.value as 'ar' | 'en')}
              className="w-full border border-slate-300 rounded-lg px-4 py-2 text-sm focus:outline-none focus:border-primary bg-slate-50"
            >
              <option value="ar">{t('arabic')}</option>
              <option value="en">{t('english')}</option>
            </select>
          </div>

          <div className="pt-2 border-t border-slate-100">
            <div className="flex items-center justify-between mb-2">
              <label className="block text-sm font-bold text-slate-700 flex items-center gap-2">
                <Key className="w-4 h-4 text-secondary"/> {t('geminiKey')}
              </label>
              {hasActiveKey && (
                <span className="text-[11px] font-bold text-emerald-700 bg-emerald-50 border border-emerald-200 px-2 py-0.5 rounded-full flex items-center gap-1">
                  <CheckCircle2 className="w-3 h-3 text-emerald-600" />
                  محقون ونشط تلقائياً
                </span>
              )}
            </div>
            <input 
              type="password" 
              value={geminiKey}
              onChange={e => setGeminiKey(e.target.value)}
              placeholder="المفتاح محقون وجاهز تلقائياً (أو الصق مفتاحك المخصص)..."
              className="w-full border border-slate-300 rounded-lg px-4 py-2 text-sm focus:outline-none focus:border-primary focus:ring-1 focus:ring-primary text-left bg-slate-50"
              dir="ltr"
            />
            <p className="text-xs text-slate-500 mt-2 leading-relaxed">
              يتم حقن مفتاح Gemini API وتمريره تلقائياً لجميع المشاريع ومكونات React وتطبيقات HTML دون الحاجة لإدخاله يدوياً في كل مرة.
            </p>
          </div>

          <div className="pt-2 border-t border-slate-100">
            <div className="flex items-center justify-between mb-2">
              <label className="block text-sm font-bold text-slate-700 flex items-center gap-2">
                <Cloud className="w-4 h-4 text-secondary"/> الحفظ والمزامنة السحابية (أونلاين)
              </label>
              <span className="text-[11px] font-bold text-emerald-700 bg-emerald-50 border border-emerald-200 px-2 py-0.5 rounded-full flex items-center gap-1">
                <CheckCircle2 className="w-3 h-3 text-emerald-600" />
                متصل
              </span>
            </div>
            <input 
              type="text" 
              value={backendUrl}
              onChange={e => setBackendUrl(e.target.value)}
              placeholder={activeBaseUrl || 'https://...'}
              className="w-full border border-slate-300 rounded-lg px-4 py-2 text-sm focus:outline-none focus:border-primary focus:ring-1 focus:ring-primary text-left bg-slate-50 font-mono text-xs"
              dir="ltr"
            />
            <p className="text-xs text-slate-500 mt-2 leading-relaxed">
              جميع التبويبات والأقسام والتطبيقات يتم حفظها سحابياً على الخادم أونلاين لفتحها وتعديلها بسهولة من أي متصفح أو جهاز.
            </p>
          </div>

          <div className="pt-2 border-t border-slate-100">
            <label className="block text-sm font-bold text-slate-700 mb-2 flex items-center gap-2">
              <Key className="w-4 h-4 text-secondary"/> {t('adminPassword')}
            </label>
            <input
              type="password"
              value={adminPassword}
              onChange={event => setAdminPassword(event.target.value)}
              placeholder={t('adminPasswordPlaceholder')}
              autoComplete="new-password"
              className="w-full border border-slate-300 rounded-lg px-4 py-2 text-sm focus:outline-none focus:border-primary focus:ring-1 focus:ring-primary text-left bg-slate-50"
              dir="ltr"
            />
          </div>
          
          <button onClick={handleSave} className="w-full bg-primary text-secondary font-bold py-2.5 rounded-lg hover:bg-primary-light transition-colors mt-4">
            {t('saveSettings')}
          </button>
        </div>
      </div>
    </div>
  );
}