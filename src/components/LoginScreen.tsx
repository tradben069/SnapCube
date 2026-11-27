import React, { useState } from 'react';
import { Globe, Loader2, LogIn, Moon, Sun, UserRound } from 'lucide-react';
import { Language, SUPPORTED_LANGUAGES, TRANSLATIONS } from '../i18n/translations';
import { CubeWatermarkGuide } from './CubeWatermarkGuide';

interface LoginScreenProps {
  lang: Language;
  isDark: boolean;
  onSelectLang: (lang: Language) => void;
  onToggleTheme: () => void;
  onGoogleSignIn: () => Promise<void>;
  onContinueGuest: () => void;
}

export const LoginScreen: React.FC<LoginScreenProps> = ({
  lang,
  isDark,
  onSelectLang,
  onToggleTheme,
  onGoogleSignIn,
  onContinueGuest,
}) => {
  const t = TRANSLATIONS[lang];
  const [busy, setBusy] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const handleGoogle = async () => {
    setBusy(true);
    setErrorMsg(null);
    try {
      await onGoogleSignIn();
    } catch {
      setErrorMsg(t.auth.authError);
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="min-h-screen flex flex-col bg-[#F7F8FA] dark:bg-[#0B0E14] text-[#0F172A] dark:text-[#F1F5F9]">
      {/* Top Language & Theme Bar */}
      <div className="w-full max-w-5xl mx-auto px-4 sm:px-6 pt-5 flex flex-wrap items-center justify-between gap-3">
        <span className="font-display text-lg font-bold tracking-tight text-slate-900 dark:text-white">
          {t.brand}
        </span>

        <div className="flex flex-wrap items-center gap-2">
          <div className="inline-flex items-center gap-1 p-1 rounded-xl bg-white dark:bg-[#131822] border border-slate-200 dark:border-slate-800">
            <Globe className="w-3.5 h-3.5 text-slate-400 mx-1.5 shrink-0" />
            {SUPPORTED_LANGUAGES.map((item) => (
              <button
                key={item.code}
                type="button"
                onClick={() => onSelectLang(item.code)}
                className={`px-2.5 py-1 rounded-lg text-xs font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                  lang === item.code
                    ? 'bg-blue-600 text-white'
                    : 'text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800'
                }`}
              >
                {item.nativeName}
              </button>
            ))}
          </div>

          <button
            type="button"
            onClick={onToggleTheme}
            className="min-h-[38px] px-3 py-1.5 rounded-xl bg-white dark:bg-[#131822] border border-slate-200 dark:border-slate-800 text-xs font-medium text-slate-700 dark:text-slate-200 flex items-center gap-1.5 cursor-pointer"
          >
            {isDark ? (
              <>
                <Sun className="w-3.5 h-3.5 text-amber-400" />
                <span>{t.actions.themeLight}</span>
              </>
            ) : (
              <>
                <Moon className="w-3.5 h-3.5 text-slate-600" />
                <span>{t.actions.themeDark}</span>
              </>
            )}
          </button>
        </div>
      </div>

      {/* Centered Auth Card */}
      <div className="flex-1 flex items-center justify-center p-4 sm:p-6">
        <div className="w-full max-w-md bg-white dark:bg-[#131822] border border-slate-200 dark:border-slate-800 rounded-3xl p-6 sm:p-8 shadow-sm space-y-6">
          <div className="flex flex-col items-center text-center space-y-3">
            <CubeWatermarkGuide activeFace="F" size={92} opacity={1} />
            <h1 className="text-2xl sm:text-3xl font-bold tracking-tight text-slate-900 dark:text-white">
              {t.auth.title}
            </h1>
            <p className="text-sm text-slate-600 dark:text-slate-400 leading-relaxed">
              {t.auth.subtitle}
            </p>
          </div>

          {errorMsg && (
            <div className="p-3 rounded-xl bg-rose-50 dark:bg-rose-950/40 border border-rose-200 dark:border-rose-800/60 text-xs text-rose-700 dark:text-rose-300">
              {errorMsg}
            </div>
          )}

          <div className="space-y-3">
            <button
              type="button"
              disabled={busy}
              onClick={handleGoogle}
              className="w-full min-h-[48px] px-5 py-3 rounded-xl bg-blue-600 hover:bg-blue-700 disabled:opacity-60 text-white font-semibold text-sm flex items-center justify-center gap-2.5 transition-colors cursor-pointer"
            >
              {busy ? (
                <Loader2 className="w-4 h-4 animate-spin" />
              ) : (
                <LogIn className="w-4 h-4" />
              )}
              <span>{t.auth.signInGoogle}</span>
            </button>

            <button
              type="button"
              disabled={busy}
              onClick={onContinueGuest}
              className="w-full min-h-[48px] px-5 py-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-800 dark:text-slate-100 font-semibold text-sm flex items-center justify-center gap-2.5 transition-colors cursor-pointer"
            >
              <UserRound className="w-4 h-4" />
              <span>{t.auth.continueGuest}</span>
            </button>
          </div>

          <div className="pt-4 border-t border-slate-100 dark:border-slate-800 flex items-center justify-center gap-2 text-xs text-slate-500 dark:text-slate-400">
            <span>3×3×3 CIELAB</span>
            <span aria-hidden="true">·</span>
            <span>Kociemba 3D</span>
            <span aria-hidden="true">·</span>
            <span>FR / EN / عربي / ES / DE</span>
          </div>
        </div>
      </div>
    </div>
  );
};
