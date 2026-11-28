import React, { useState } from 'react';
import {
  Check,
  Crown,
  Globe,
  Loader2,
  Moon,
  RotateCcw,
  Sun,
  X,
} from 'lucide-react';
import {
  Language,
  SUPPORTED_LANGUAGES,
  TRANSLATIONS,
} from '../i18n/translations';

interface SettingsModalProps {
  lang: Language;
  isDark: boolean;
  isProUser: boolean;
  sessionRewardUnlocked: boolean;
  onSelectLang: (lang: Language) => void;
  onToggleTheme: () => void;
  onOpenProModal: () => void;
  onRestorePurchases: () => Promise<boolean>;
  onResetLanguageOnboarding: () => void;
  onClose: () => void;
}

export const SettingsModal: React.FC<SettingsModalProps> = ({
  lang,
  isDark,
  isProUser,
  sessionRewardUnlocked,
  onSelectLang,
  onToggleTheme,
  onOpenProModal,
  onRestorePurchases,
  onResetLanguageOnboarding,
  onClose,
}) => {
  const t = TRANSLATIONS[lang];
  const f = t.freemium;

  const [restoring, setRestoring] = useState(false);
  const [restoreFeedback, setRestoreFeedback] = useState<{
    kind: 'success' | 'info';
    text: string;
  } | null>(null);

  const handleRestore = async () => {
    setRestoring(true);
    setRestoreFeedback(null);
    try {
      const ok = await onRestorePurchases();
      setRestoreFeedback({
        kind: ok ? 'success' : 'info',
        text: ok ? f.restoreSuccess : f.restoreEmpty,
      });
    } finally {
      setRestoring(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 bg-black/55 backdrop-blur-xs flex items-center justify-center p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="settings-modal-title"
    >
      <div className="w-full max-w-lg max-h-[90vh] overflow-y-auto bg-white dark:bg-[#131822] border border-slate-200 dark:border-slate-800 rounded-3xl p-6 shadow-xl space-y-6">
        {/* Header */}
        <div className="flex items-center justify-between gap-4 border-b border-slate-100 dark:border-slate-800 pb-4">
          <h2 id="settings-modal-title" className="text-lg font-bold text-slate-900 dark:text-white">
            {t.settings.title}
          </h2>
          <button
            type="button"
            onClick={onClose}
            aria-label={t.settings.closeBtn}
            className="min-h-[40px] min-w-[40px] rounded-xl flex items-center justify-center hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-600 dark:text-slate-300 cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Pro Version & Google Play Billing Restore Section */}
        <section className="space-y-3">
          <h3 className="text-xs font-semibold text-slate-500 dark:text-slate-400">
            {t.settings.subscriptionSection}
          </h3>
          <div className="p-4 rounded-2xl bg-slate-50 dark:bg-slate-900/60 border border-slate-200/80 dark:border-slate-800 space-y-3">
            <div className="flex items-center justify-between gap-3">
              <div className="flex items-center gap-2.5 min-w-0">
                <Crown
                  className={`w-5 h-5 shrink-0 ${
                    isProUser ? 'text-amber-500' : 'text-slate-400 dark:text-slate-500'
                  }`}
                />
                <div className="min-w-0">
                  <p className="text-sm font-semibold text-slate-900 dark:text-white">
                    {isProUser ? f.proPlanLabel : f.freePlanLabel}
                  </p>
                  <p className="text-[11px] text-slate-500 dark:text-slate-400 truncate">
                    {isProUser
                      ? 'pro_version_lifetime'
                      : sessionRewardUnlocked
                        ? f.sessionUnlockedLabel
                        : f.oneTimeTag}
                  </p>
                </div>
              </div>

              {!isProUser && (
                <button
                  type="button"
                  onClick={() => {
                    onClose();
                    onOpenProModal();
                  }}
                  className="min-h-[38px] px-3.5 py-1.5 rounded-xl bg-amber-500 hover:bg-amber-600 text-slate-950 text-xs font-bold flex items-center gap-1.5 whitespace-nowrap shrink-0 cursor-pointer transition-colors"
                >
                  <Crown className="w-3.5 h-3.5" />
                  <span>{f.goProButton}</span>
                </button>
              )}
              {isProUser && (
                <span className="inline-flex items-center gap-1 text-xs font-semibold text-emerald-600 dark:text-emerald-400 shrink-0">
                  <Check className="w-4 h-4" />
                  <span>{f.proActiveBadge}</span>
                </span>
              )}
            </div>

            {/* Mandatory Restore Purchases Button in Settings */}
            <button
              type="button"
              disabled={restoring}
              onClick={() => void handleRestore()}
              className="w-full min-h-[42px] px-3.5 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-[#131822] hover:bg-slate-50 dark:hover:bg-slate-800 disabled:opacity-60 text-xs font-semibold text-slate-700 dark:text-slate-200 flex items-center justify-center gap-2 transition-colors cursor-pointer"
            >
              {restoring ? (
                <Loader2 className="w-3.5 h-3.5 animate-spin" />
              ) : (
                <RotateCcw className="w-3.5 h-3.5" />
              )}
              <span>{restoring ? f.restoring : f.restorePurchases}</span>
            </button>

            {restoreFeedback && (
              <p
                className={`text-xs ${
                  restoreFeedback.kind === 'success'
                    ? 'text-emerald-600 dark:text-emerald-400'
                    : 'text-slate-500 dark:text-slate-400'
                }`}
              >
                {restoreFeedback.text}
              </p>
            )}
          </div>
        </section>

        {/* Preferences Section */}
        <section className="space-y-3">
          <h3 className="text-xs font-semibold text-slate-500 dark:text-slate-400">
            {t.settings.preferencesSection}
          </h3>

          <div className="space-y-2">
            <div className="flex items-center gap-1.5 text-xs font-medium text-slate-600 dark:text-slate-300">
              <Globe className="w-3.5 h-3.5" />
              <span>{t.settings.languageLabel}</span>
            </div>
            <div className="flex flex-wrap gap-1.5">
              {SUPPORTED_LANGUAGES.map((item) => (
                <button
                  key={item.code}
                  type="button"
                  onClick={() => onSelectLang(item.code)}
                  className={`min-h-[38px] px-3 py-1.5 rounded-xl text-xs font-semibold border transition-colors cursor-pointer ${
                    lang === item.code
                      ? 'bg-blue-600 border-blue-600 text-white'
                      : 'border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800'
                  }`}
                >
                  {item.nativeName}
                </button>
              ))}
            </div>
          </div>

          <div className="flex items-center justify-between gap-3 pt-1">
            <span className="text-xs font-medium text-slate-600 dark:text-slate-300">
              {t.settings.themeLabel}
            </span>
            <button
              type="button"
              onClick={onToggleTheme}
              className="min-h-[40px] px-3.5 py-2 rounded-xl border border-slate-200 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-800 text-xs font-semibold text-slate-700 dark:text-slate-200 flex items-center gap-2 cursor-pointer"
            >
              {isDark ? (
                <>
                  <Sun className="w-4 h-4 text-amber-400" />
                  <span>{t.actions.themeLight}</span>
                </>
              ) : (
                <>
                  <Moon className="w-4 h-4 text-slate-600" />
                  <span>{t.actions.themeDark}</span>
                </>
              )}
            </button>
          </div>

          <button
            type="button"
            onClick={() => {
              onClose();
              onResetLanguageOnboarding();
            }}
            className="text-xs font-medium text-blue-600 dark:text-blue-400 hover:underline cursor-pointer"
          >
            {t.settings.resetOnboardingBtn}
          </button>
        </section>
      </div>
    </div>
  );
};
