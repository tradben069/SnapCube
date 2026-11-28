import React from 'react';
import { ArrowRight, Check, Globe, Moon, Sun } from 'lucide-react';
import {
  Language,
  SUPPORTED_LANGUAGES,
  TRANSLATIONS,
} from '../i18n/translations';
import { CubeWatermarkGuide } from './CubeWatermarkGuide';

interface LanguageOnboardingScreenProps {
  selectedLang: Language;
  detectedLang: Language;
  isDark: boolean;
  onSelectLang: (lang: Language) => void;
  onToggleTheme: () => void;
  onConfirm: () => void;
}

export const LanguageOnboardingScreen: React.FC<LanguageOnboardingScreenProps> = ({
  selectedLang,
  detectedLang,
  isDark,
  onSelectLang,
  onToggleTheme,
  onConfirm,
}) => {
  const t = TRANSLATIONS[selectedLang];

  return (
    <div className="min-h-screen flex flex-col bg-[#F7F8FA] dark:bg-[#0B0E14] text-[#0F172A] dark:text-[#F1F5F9] transition-colors">
      <header className="w-full max-w-5xl mx-auto px-4 sm:px-6 pt-5 flex items-center justify-between gap-4">
        <span className="font-display text-lg font-bold tracking-tight text-slate-900 dark:text-white whitespace-nowrap">
          {t.brand}
        </span>

        <button
          type="button"
          onClick={onToggleTheme}
          className="min-h-[40px] px-3 py-1.5 rounded-xl bg-white dark:bg-[#131822] border border-slate-200 dark:border-slate-800 text-xs font-medium text-slate-700 dark:text-slate-200 flex items-center gap-1.5 whitespace-nowrap cursor-pointer"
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
      </header>

      <main className="flex-1 flex items-center justify-center p-4 sm:p-6">
        <div className="w-full max-w-lg bg-white dark:bg-[#131822] border border-slate-200 dark:border-slate-800 rounded-3xl p-6 sm:p-8 shadow-sm space-y-6">
          <div className="flex flex-col items-center text-center space-y-3">
            <CubeWatermarkGuide activeFace="F" size={84} opacity={1} />
            <div className="inline-flex items-center gap-1.5 text-xs font-medium text-blue-600 dark:text-blue-400">
              <Globe className="w-3.5 h-3.5" />
              <span>{t.onboarding.systemDetected}</span>
            </div>
            <h1 className="text-2xl sm:text-3xl font-bold tracking-tight text-slate-900 dark:text-white [text-wrap:balance]">
              {t.onboarding.title}
            </h1>
            <p className="text-sm text-slate-600 dark:text-slate-400 leading-relaxed max-w-md">
              {t.onboarding.subtitle}
            </p>
          </div>

          <div className="space-y-2.5" role="radiogroup" aria-label={t.onboarding.title}>
            {SUPPORTED_LANGUAGES.map((item) => {
              const isSelected = selectedLang === item.code;
              const isDetected = detectedLang === item.code;
              return (
                <button
                  key={item.code}
                  type="button"
                  role="radio"
                  aria-checked={isSelected}
                  onClick={() => onSelectLang(item.code)}
                  className={`w-full min-h-[56px] px-4 py-3 rounded-2xl border text-start flex items-center justify-between gap-3 transition-colors cursor-pointer ${
                    isSelected
                      ? 'border-blue-600 dark:border-blue-500 bg-blue-50/70 dark:bg-blue-950/35 text-slate-900 dark:text-white'
                      : 'border-slate-200 dark:border-slate-800 bg-slate-50/60 dark:bg-slate-900/40 text-slate-700 dark:text-slate-300 hover:border-slate-300 dark:hover:border-slate-700'
                  }`}
                >
                  <div className="flex flex-col min-w-0">
                    <span className="text-sm font-semibold truncate">{item.nativeName}</span>
                    {isDetected && (
                      <span className="text-[11px] text-blue-600 dark:text-blue-400 font-medium">
                        {t.onboarding.systemDetected}
                      </span>
                    )}
                  </div>

                  <span
                    className={`w-6 h-6 rounded-full flex items-center justify-center shrink-0 border transition-colors ${
                      isSelected
                        ? 'bg-blue-600 border-blue-600 text-white'
                        : 'border-slate-300 dark:border-slate-700 bg-transparent'
                    }`}
                  >
                    {isSelected && <Check className="w-3.5 h-3.5" />}
                  </span>
                </button>
              );
            })}
          </div>

          <button
            type="button"
            onClick={onConfirm}
            className="w-full min-h-[50px] px-5 py-3 rounded-2xl bg-blue-600 hover:bg-blue-700 text-white font-semibold text-sm flex items-center justify-center gap-2 transition-colors cursor-pointer"
          >
            <span>{t.onboarding.continueBtn}</span>
            <ArrowRight className="w-4 h-4 rtl:rotate-180" />
          </button>
        </div>
      </main>
    </div>
  );
};
