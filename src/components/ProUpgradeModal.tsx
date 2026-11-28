import React, { useMemo, useState } from 'react';
import {
  Check,
  CheckCircle2,
  Crown,
  Loader2,
  PlayCircle,
  RotateCcw,
  ShieldCheck,
  X,
} from 'lucide-react';
import { Language, TRANSLATIONS } from '../i18n/translations';
import { CubeWatermarkGuide } from './CubeWatermarkGuide';

export type ProFeatureReason = 'general' | 'speed' | 'patterns' | 'themes';

interface ProUpgradeModalProps {
  lang: Language;
  isProUser: boolean;
  sessionRewardUnlocked: boolean;
  reason?: ProFeatureReason;
  onPurchasePro: () => Promise<void>;
  onRestorePurchases: () => Promise<boolean>;
  onWatchRewardedAd: () => void;
  onClose: () => void;
}

const LOCALE_MAP: Record<Language, string> = {
  fr: 'fr-FR',
  en: 'en-US',
  ar: 'ar-SA',
  es: 'es-ES',
  de: 'de-DE',
};

function formatDynamicProPrice(lang: Language): string {
  return new Intl.NumberFormat(LOCALE_MAP[lang], {
    style: 'currency',
    currency: 'EUR',
  }).format(4.99);
}

export const ProUpgradeModal: React.FC<ProUpgradeModalProps> = ({
  lang,
  isProUser,
  sessionRewardUnlocked,
  reason = 'general',
  onPurchasePro,
  onRestorePurchases,
  onWatchRewardedAd,
  onClose,
}) => {
  const t = TRANSLATIONS[lang];
  const f = t.freemium;
  const formattedPrice = useMemo(() => formatDynamicProPrice(lang), [lang]);

  const [busyAction, setBusyAction] = useState<'buy' | 'restore' | null>(null);
  const [feedback, setFeedback] = useState<{ kind: 'success' | 'error'; text: string } | null>(null);
  const [legalSheet, setLegalSheet] = useState<'privacy' | 'terms' | null>(null);

  const lockedFeatureName =
    reason === 'speed'
      ? f.featureUltraSpeed
      : reason === 'patterns'
        ? f.featureSpecialPatterns
        : reason === 'themes'
          ? f.featurePremiumThemes
          : null;

  const handleBuy = async () => {
    setBusyAction('buy');
    setFeedback(null);
    try {
      await onPurchasePro();
      setFeedback({ kind: 'success', text: f.purchaseSuccess });
    } catch {
      setFeedback({ kind: 'error', text: f.purchaseError });
    } finally {
      setBusyAction(null);
    }
  };

  const handleRestore = async () => {
    setBusyAction('restore');
    setFeedback(null);
    try {
      const restored = await onRestorePurchases();
      setFeedback({
        kind: restored ? 'success' : 'error',
        text: restored ? f.restoreSuccess : f.restoreEmpty,
      });
    } catch {
      setFeedback({ kind: 'error', text: f.purchaseError });
    } finally {
      setBusyAction(null);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 bg-black/60 backdrop-blur-xs flex items-center justify-center p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="pro-upgrade-title"
    >
      <div className="w-full max-w-lg max-h-[92vh] overflow-y-auto bg-white dark:bg-[#131822] border border-slate-200 dark:border-slate-800 rounded-3xl p-6 shadow-xl space-y-5">
        {/* Top Dismiss Row (strictly non-blocking modal) */}
        <div className="flex items-start justify-between gap-3">
          <div className="text-xs font-semibold text-amber-600 dark:text-amber-400">
            {lockedFeatureName
              ? `${f.lockedFeaturePrefix} · ${lockedFeatureName}`
              : f.oneTimeTag}
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label={t.settings.closeBtn}
            className="min-h-[40px] min-w-[40px] -mt-1 -me-1 rounded-xl flex items-center justify-center hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-500 dark:text-slate-300 cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Visual Hero & Value Proposition */}
        <div className="flex flex-col items-center text-center space-y-2.5">
          <div className="relative">
            <CubeWatermarkGuide activeFace="F" size={72} opacity={1} />
            <span className="absolute -bottom-1 -end-1 w-7 h-7 rounded-full bg-amber-500 text-slate-950 flex items-center justify-center shadow-sm">
              <Crown className="w-4 h-4" />
            </span>
          </div>
          <h2
            id="pro-upgrade-title"
            className="text-2xl font-bold tracking-tight text-slate-900 dark:text-white [text-wrap:balance]"
          >
            {f.modalTitle}
          </h2>
          <p className="text-sm text-slate-600 dark:text-slate-400 leading-relaxed max-w-md">
            {f.modalSubtitle}
          </p>
        </div>

        {/* 4 Clear Pro Benefits */}
        <ul className="space-y-2.5 text-sm text-slate-700 dark:text-slate-200 border-y border-slate-100 dark:border-slate-800 py-4">
          {[f.benefitNoAds, f.benefitSpeed, f.benefitPatterns, f.benefitThemes].map((item, idx) => (
            <li key={idx} className="flex items-start gap-2.5">
              <ShieldCheck className="w-4 h-4 text-blue-600 dark:text-blue-400 shrink-0 mt-0.5" />
              <span>{item}</span>
            </li>
          ))}
        </ul>

        {/* One-Time Lifetime Product Summary Card */}
        <div className="p-4 rounded-2xl border border-amber-400/70 dark:border-amber-500/50 bg-amber-50/60 dark:bg-amber-950/20 flex items-center justify-between gap-4">
          <div className="space-y-0.5 min-w-0">
            <p className="text-sm font-bold text-slate-900 dark:text-white">
              {t.brand} Pro
            </p>
            <p className="text-xs text-slate-600 dark:text-slate-300">{f.oneTimeTag}</p>
          </div>
          <div className="text-end shrink-0 tabular-nums">
            <div className="text-xl font-bold text-slate-900 dark:text-white">{formattedPrice}</div>
            <div className="text-[11px] font-mono text-slate-500 dark:text-slate-400">
              pro_version_lifetime
            </div>
          </div>
        </div>

        {feedback && (
          <div
            className={`p-3 rounded-xl text-xs border ${
              feedback.kind === 'error'
                ? 'bg-rose-50 dark:bg-rose-950/40 border-rose-200 dark:border-rose-800/60 text-rose-700 dark:text-rose-300'
                : 'bg-emerald-50 dark:bg-emerald-950/40 border-emerald-200 dark:border-emerald-800/60 text-emerald-700 dark:text-emerald-300'
            }`}
          >
            {feedback.text}
          </div>
        )}

        {/* Primary Lifetime Unlock + Optional Rewarded Ad 1-Session Unlock */}
        {isProUser ? (
          <div className="p-4 rounded-2xl bg-emerald-50 dark:bg-emerald-950/35 border border-emerald-200 dark:border-emerald-800/70 flex items-center justify-center gap-2 text-sm font-semibold text-emerald-700 dark:text-emerald-300">
            <Check className="w-4 h-4" />
            <span>{f.proPlanLabel}</span>
          </div>
        ) : (
          <div className="space-y-3">
            <button
              type="button"
              disabled={busyAction !== null}
              onClick={() => void handleBuy()}
              className="w-full min-h-[52px] px-5 py-3 rounded-2xl bg-blue-600 hover:bg-blue-700 disabled:opacity-60 text-white font-semibold text-sm flex items-center justify-center gap-2 transition-colors cursor-pointer"
            >
              {busyAction === 'buy' ? (
                <>
                  <Loader2 className="w-4 h-4 animate-spin" />
                  <span>{f.buyingCta}</span>
                </>
              ) : (
                <>
                  <Crown className="w-4 h-4" />
                  <span>{f.buyProCta.replace('{price}', formattedPrice)}</span>
                </>
              )}
            </button>

            {!sessionRewardUnlocked ? (
              <>
                <div className="flex items-center gap-3 text-xs text-slate-400">
                  <span className="flex-1 h-px bg-slate-200 dark:bg-slate-800" />
                  <span>{f.orDivider}</span>
                  <span className="flex-1 h-px bg-slate-200 dark:bg-slate-800" />
                </div>

                <button
                  type="button"
                  disabled={busyAction !== null}
                  onClick={() => {
                    onClose();
                    onWatchRewardedAd();
                  }}
                  className="w-full min-h-[48px] px-4 py-2.5 rounded-2xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900/70 hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-800 dark:text-slate-100 text-xs font-semibold flex items-center justify-center gap-2 transition-colors cursor-pointer"
                >
                  <PlayCircle className="w-4 h-4 text-blue-600 dark:text-blue-400 shrink-0" />
                  <span>{f.watchRewardedCta}</span>
                </button>
                <p className="text-[11px] text-center text-slate-500 dark:text-slate-400">
                  {f.rewardedDesc}
                </p>
              </>
            ) : (
              <div className="flex items-center justify-center gap-1.5 text-xs font-medium text-emerald-600 dark:text-emerald-400">
                <CheckCircle2 className="w-3.5 h-3.5" />
                <span>{f.sessionUnlockedLabel}</span>
              </div>
            )}

            <button
              type="button"
              disabled={busyAction !== null}
              onClick={() => void handleRestore()}
              className="w-full min-h-[42px] px-4 py-2 rounded-xl text-xs font-semibold text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 flex items-center justify-center gap-2 transition-colors cursor-pointer"
            >
              {busyAction === 'restore' ? (
                <Loader2 className="w-3.5 h-3.5 animate-spin" />
              ) : (
                <RotateCcw className="w-3.5 h-3.5" />
              )}
              <span>{busyAction === 'restore' ? f.restoring : f.restorePurchases}</span>
            </button>
          </div>
        )}

        {/* Legal Footer */}
        <div className="pt-2 border-t border-slate-100 dark:border-slate-800 space-y-2 text-center">
          <p className="text-[11px] leading-relaxed text-slate-500 dark:text-slate-400">
            {f.oneTimeLegal}
          </p>
          <div className="flex items-center justify-center gap-3 text-xs font-medium text-blue-600 dark:text-blue-400">
            <button
              type="button"
              onClick={() => setLegalSheet('privacy')}
              className="underline hover:text-blue-700 dark:hover:text-blue-300 cursor-pointer"
            >
              {t.paywall.privacyPolicy}
            </button>
            <span aria-hidden="true" className="text-slate-400">·</span>
            <button
              type="button"
              onClick={() => setLegalSheet('terms')}
              className="underline hover:text-blue-700 dark:hover:text-blue-300 cursor-pointer"
            >
              {t.paywall.termsOfUse}
            </button>
          </div>
        </div>
      </div>

      {legalSheet && (
        <div
          className="fixed inset-0 z-[60] bg-black/50 flex items-center justify-center p-4"
          role="dialog"
          aria-modal="true"
        >
          <div className="w-full max-w-md bg-white dark:bg-[#131822] border border-slate-200 dark:border-slate-800 rounded-2xl p-6 space-y-4 shadow-xl">
            <div className="flex items-center justify-between gap-2">
              <h3 className="text-base font-bold text-slate-900 dark:text-white">
                {legalSheet === 'privacy' ? t.paywall.privacyPolicy : t.paywall.termsOfUse}
              </h3>
              <button
                type="button"
                onClick={() => setLegalSheet(null)}
                className="min-h-[36px] min-w-[36px] rounded-lg flex items-center justify-center hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
                aria-label={t.settings.closeBtn}
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <p className="text-xs leading-relaxed text-slate-600 dark:text-slate-300">
              {f.oneTimeLegal}
            </p>
            <button
              type="button"
              onClick={() => setLegalSheet(null)}
              className="w-full min-h-[44px] rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-xs font-semibold cursor-pointer"
            >
              {t.settings.closeBtn}
            </button>
          </div>
        </div>
      )}
    </div>
  );
};
