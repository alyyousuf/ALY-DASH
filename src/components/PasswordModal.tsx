import { useState } from 'react';
import { X, Lock, Key } from 'lucide-react';
import { useLanguage } from '../LanguageContext';

export function PasswordModal({ onClose, onSuccess }: { onClose: () => void, onSuccess: () => void }) {
  const { t, lang } = useLanguage();
  const [password, setPassword] = useState('');
  const [error, setError] = useState(false);

  const handlePasswordChange = (val: string) => {
    setPassword(val);
    const configuredPassword = localStorage.getItem('aly_admin_password') || '1977';
    if (val === configuredPassword) {
      onSuccess();
    } else if (val.length >= configuredPassword.length) {
      setError(true);
      setTimeout(() => {
        setPassword('');
        setError(false);
      }, 500);
    }
  };

  return (
    <div className="fixed inset-0 bg-slate-900/80 z-[200] flex items-center justify-center p-4 backdrop-blur-sm" onClick={onClose} dir={lang === 'ar' ? 'rtl' : 'ltr'}>
      <div className="bg-white rounded-xl shadow-2xl w-full max-w-sm overflow-hidden" onClick={e => e.stopPropagation()}>
        <div className="flex items-center justify-between p-4 border-b border-slate-200 bg-slate-50">
          <h3 className="text-primary font-bold flex items-center gap-2"><Lock className="w-5 h-5"/> {t('unlockSettings')}</h3>
          <button onClick={onClose} className="text-slate-400 hover:text-primary"><X className="w-5 h-5"/></button>
        </div>
        <div className="p-6 space-y-4">
          <div className="flex flex-col items-center justify-center py-4">
            <div className={`w-16 h-16 rounded-full flex items-center justify-center mb-6 transition-colors ${error ? 'bg-red-100 text-red-500' : 'bg-primary-light/10 text-primary'}`}>
              <Key className="w-8 h-8" />
            </div>
            <label className="block text-sm font-bold text-slate-700 mb-4 text-center">
              {t('passwordPrompt')}
            </label>
            <input 
              autoFocus
              type="password" 
              value={password}
              onChange={e => handlePasswordChange(e.target.value)}
              placeholder="••••"
              maxLength={64}
              className={`w-64 text-center text-xl tracking-[0.25em] border-b-2 bg-transparent px-4 py-2 focus:outline-none transition-colors ${error ? 'border-red-500 text-red-500' : 'border-primary text-slate-800 focus:border-secondary'}`}
              dir="ltr"
            />
            <div className="h-4 mt-2">
              {error && <span className="text-xs text-red-500 font-bold">{t('wrongPassword')}</span>}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}