import React, { useEffect, useState } from 'react';
import { Award, Crown, PlayCircle, X } from 'lucide-react';
import { Language, TRANSLATIONS } from '../i18n/translations';

interface AdaptiveBannerSlotProps {
  lang: Language;
  isProUser: boolean;
  onOpenProModal: () => void;
}

/**
 * Anchored Adaptive Banner slot cleanly placed below main content (never overlapping 3D cube or controls).
 * Renders NOTHING when isProUser === true (zero ad UI and zero ad requests).
 */
export const AdaptiveBannerSlot: React.FC<AdaptiveBannerSlotProps> = ({
  lang,
  isProUser,
  onOpenProModal,
}) => {
  if (isProUser) return null;
  const f = TRANSLATIONS[lang].freemium;

  return (
    <div className="w-full bg-slate-100 dark:bg-[#0F141E] border-t border-slate-200 dark:border-slate-800">
      <div className="max-w-7xl mx-auto px-4 py-2 flex items-center justify-between gap-3 text-xs">
        <div className="flex items-center gap-2.5 min-w-0 text-slate-600 dark:text-slate-300">
          <span className="font-mono text-[10px] font-bold px-1.5 py-0.5 rounded bg-slate-200 dark:bg-slate-800 text-slate-700 dark:text-slate-300 shrink-0">
            {f.adBannerLabel}
          </span>
          <span className="truncate">{f.adBannerCopy}</span>
        </div>

        <button
          type="button"
          onClick={onOpenProModal}
          className="min-h-[32px] px-3 py-1 rounded-lg bg-amber-500/15 hover:bg-amber-500/25 text-amber-700 dark:text-amber-300 font-semibold text-[11px] flex items-center gap-1.5 whitespace-nowrap shrink-0 cursor-pointer transition-colors"
        >
          <Crown className="w-3.5 h-3.5" />
          <span>{f.adBannerRemoveCta}</span>
        </button>
      </div>
    </div>
  );
};

interface InterstitialAdModalProps {
  lang: Language;
  onDismiss: () => void;
  onOpenProModal: () => void;
}

export const InterstitialAdModal: React.FC<InterstitialAdModalProps> = ({
  lang,
  onDismiss,
  onOpenProModal,
}) => {
  const f = TRANSLATIONS[lang].freemium;
  const [countdown, setCountdown] = useState(3);

  useEffect(() => {
    if (countdown <= 0) return;
    const id = window.setTimeout(() => setCountdown((c) => c - 1), 1000);
    return () => window.clearTimeout(id);
  }, [countdown]);

  return (
    <div
      className="fixed inset-0 z-50 bg-black/70 backdrop-blur-xs flex items-center justify-center p-4"
      role="dialog"
      aria-modal="true"
    >
      <div className="w-full max-w-md bg-white dark:bg-[#131822] border border-slate-200 dark:border-slate-800 rounded-3xl p-6 shadow-2xl space-y-5 text-center">
        <div className="flex items-center justify-between text-xs text-slate-500 dark:text-slate-400">
          <span className="font-mono font-semibold">
            {f.adBannerLabel} · Interstitial (Test ID)
          </span>
          {countdown > 0 ? (
            <span className="tabular-nums font-medium">
              {f.interstitialSkipIn.replace('{sec}', String(countdown))}
            </span>
          ) : (
            <button
              type="button"
              onClick={onDismiss}
              className="min-h-[36px] px-2.5 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-700 dark:text-slate-200 font-semibold flex items-center gap-1 cursor-pointer"
            >
              <X className="w-4 h-4" />
              <span>{f.interstitialClose}</span>
            </button>
          )}
        </div>

        <div className="py-6 px-4 rounded-2xl bg-slate-50 dark:bg-slate-900/70 border border-slate-200/80 dark:border-slate-800 space-y-2">
          <h3 className="text-lg font-bold text-slate-900 dark:text-white">
            {f.interstitialTitle}
          </h3>
          <p className="text-xs text-slate-600 dark:text-slate-400 leading-relaxed">
            {f.interstitialSubtitle}
          </p>
          <p className="text-[11px] font-medium text-emerald-600 dark:text-emerald-400 pt-1">
            {f.interstitialCapNote}
          </p>
        </div>

        <div className="flex items-center gap-2.5">
          <button
            type="button"
            onClick={() => {
              onDismiss();
              onOpenProModal();
            }}
            className="flex-1 min-h-[44px] px-4 py-2 rounded-xl border border-amber-400/70 bg-amber-500/10 hover:bg-amber-500/20 text-amber-700 dark:text-amber-300 text-xs font-semibold flex items-center justify-center gap-1.5 cursor-pointer"
          >
            <Crown className="w-4 h-4" />
            <span>{f.goProButton}</span>
          </button>
          <button
            type="button"
            disabled={countdown > 0}
            onClick={onDismiss}
            className="flex-1 min-h-[44px] px-4 py-2 rounded-xl bg-blue-600 hover:bg-blue-700 disabled:opacity-50 text-white text-xs font-semibold cursor-pointer"
          >
            {countdown > 0
              ? f.interstitialSkipIn.replace('{sec}', String(countdown))
              : f.interstitialClose}
          </button>
        </div>
      </div>
    </div>
  );
};

interface RewardedAdModalProps {
  lang: Language;
  onEarnedReward: () => void;
  onCancel: () => void;
}

export const RewardedAdModal: React.FC<RewardedAdModalProps> = ({
  lang,
  onEarnedReward,
  onCancel,
}) => {
  const f = TRANSLATIONS[lang].freemium;
  const [countdown, setCountdown] = useState(4);

  useEffect(() => {
    if (countdown <= 0) return;
    const id = window.setTimeout(() => setCountdown((c) => c - 1), 1000);
    return () => window.clearTimeout(id);
  }, [countdown]);

  return (
    <div
      className="fixed inset-0 z-50 bg-black/75 backdrop-blur-xs flex items-center justify-center p-4"
      role="dialog"
      aria-modal="true"
    >
      <div className="w-full max-w-md bg-white dark:bg-[#131822] border border-slate-200 dark:border-slate-800 rounded-3xl p-6 shadow-2xl space-y-5 text-center">
        <div className="flex items-center justify-between text-xs text-slate-500 dark:text-slate-400">
          <span className="font-mono font-semibold flex items-center gap-1.5">
            <PlayCircle className="w-4 h-4 text-blue-500" />
            <span>AdMob Rewarded</span>
          </span>
          <button
            type="button"
            onClick={onCancel}
            className="min-h-[36px] min-w-[36px] rounded-lg flex items-center justify-center hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
            aria-label={TRANSLATIONS[lang].settings.cancelBtn}
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="py-6 px-4 rounded-2xl bg-slate-900 text-white space-y-3">
          <Award className="w-8 h-8 text-amber-400 mx-auto" />
          <h3 className="text-lg font-bold">{f.rewardedModalTitle}</h3>
          <p className="text-xs text-slate-300 leading-relaxed">{f.rewardedModalSubtitle}</p>
          <div className="w-full h-1.5 rounded-full bg-slate-700 overflow-hidden mt-3">
            <div
              className="h-full bg-amber-400 transition-all duration-500"
              style={{ width: `${((4 - countdown) / 4) * 100}%` }}
            />
          </div>
        </div>

        <button
          type="button"
          disabled={countdown > 0}
          onClick={onEarnedReward}
          className="w-full min-h-[48px] px-5 py-2.5 rounded-2xl bg-blue-600 hover:bg-blue-700 disabled:opacity-55 text-white text-sm font-semibold transition-colors cursor-pointer"
        >
          {countdown > 0
            ? f.rewardedCountdown.replace('{sec}', String(countdown))
            : f.rewardedClaimBtn}
        </button>
      </div>
    </div>
  );
};
