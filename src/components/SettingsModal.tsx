import { useState, useEffect } from 'react';
import { X, Key, Settings, Globe } from 'lucide-react';
import { useLanguage } from '../LanguageContext';

export function SettingsModal({ onClose }: { onClose: () => void }) {
  const { t, lang, setLang } = useLanguage();
  const [geminiKey, setGeminiKey] = useState('');

  useEffect(() => {
    setGeminiKey(localStorage.getItem('gemini_api_key') || '');
  }, []);

  const handleSave = () => {
    localStorage.setItem('gemini_api_key', geminiKey);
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
        <div className="p-6 space-y-4">
          <div className="mb-4">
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

          <div>
            <label className="block text-sm font-bold text-slate-700 mb-2 flex items-center gap-2">
              <Key className="w-4 h-4 text-secondary"/> {t('geminiKey')}
            </label>
            <input 
              type="password" 
              value={geminiKey}
              onChange={e => setGeminiKey(e.target.value)}
              placeholder="AIzaSy..."
              className="w-full border border-slate-300 rounded-lg px-4 py-2 text-sm focus:outline-none focus:border-primary focus:ring-1 focus:ring-primary text-left bg-slate-50"
              dir="ltr"
            />
            <p className="text-xs text-slate-500 mt-2 leading-relaxed">
              {t('geminiDesc')}
            </p>
            <a href="https://aistudio.google.com/app/apikey" target="_blank" rel="noopener noreferrer" className="text-xs text-blue-500 hover:underline mt-1 inline-block">
              {t('getGemini')}
            </a>
          </div>
          
          <button onClick={handleSave} className="w-full bg-primary text-secondary font-bold py-2.5 rounded-lg hover:bg-primary-light transition-colors mt-4">
            {t('saveSettings')}
          </button>
        </div>
      </div>
    </div>
  );
}