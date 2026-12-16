import { useState } from 'react';
import type { FormEvent } from 'react';
import { Lock } from 'lucide-react';
import { useLanguage } from '../LanguageContext';
import { supabase } from '../supabase';

export function AuthScreen({ onSkip }: { onSkip: () => void }) {
  const { t, lang } = useLanguage();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!supabase || submitting) return;

    setError('');
    setSubmitting(true);
    try {
      const { error: signInError } = await supabase.auth.signInWithPassword({ email, password });
      if (signInError) setError(t('signInFailed'));
    } catch (signInError) {
      console.error('Error signing in:', signInError);
      setError(t('signInFailed'));
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <main className="flex min-h-screen items-center justify-center bg-slate-50 p-4" dir={lang === 'ar' ? 'rtl' : 'ltr'}>
      <form onSubmit={handleSubmit} className="w-full max-w-sm space-y-5 rounded-xl bg-white p-8 shadow-xl">
        <div className="text-center">
          <div className="mx-auto mb-4 flex h-14 w-14 items-center justify-center rounded-full bg-primary-light/10 text-primary">
            <Lock className="h-7 w-7" />
          </div>
          <h1 className="text-xl font-bold text-primary">{t('signIn')}</h1>
        </div>
        <label className="block space-y-1 text-sm font-bold text-slate-700">
          <span>{t('email')}</span>
          <input
            type="email"
            autoComplete="username"
            required
            value={email}
            onChange={event => setEmail(event.target.value)}
            className="w-full rounded-lg border border-slate-300 px-3 py-2 font-normal"
            dir="ltr"
          />
        </label>
        <label className="block space-y-1 text-sm font-bold text-slate-700">
          <span>{t('password')}</span>
          <input
            type="password"
            autoComplete="current-password"
            required
            value={password}
            onChange={event => setPassword(event.target.value)}
            className="w-full rounded-lg border border-slate-300 px-3 py-2 font-normal"
            dir="ltr"
          />
        </label>
        {error && <p role="alert" className="text-sm text-red-600">{error}</p>}
        <button
          type="submit"
          disabled={submitting}
          className="w-full rounded-lg bg-primary py-2.5 font-bold text-white disabled:opacity-60"
        >
          {submitting ? t('loading') : t('signIn')}
        </button>
        <button
          type="button"
          onClick={onSkip}
          className="w-full rounded-lg border border-slate-300 py-2.5 font-bold text-slate-600 hover:bg-slate-50"
        >
          {t('skip')}
        </button>
        <p className="text-center text-xs text-slate-500">{t('guestModeNotice')}</p>
      </form>
    </main>
  );
}
