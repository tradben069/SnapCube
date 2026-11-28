import React, { useMemo, useState } from 'react';
import {
  Check,
  Crown,
  Loader2,
  LogOut,
  RotateCcw,
  ShieldCheck,
  X,
} from 'lucide-react';
import { Language, TRANSLATIONS } from '../i18n/translations';
import { CubeWatermarkGuide } from './CubeWatermarkGuide';

export type SubscriptionPlanId =
  | 'sub_monthly_2eur'
  | 'sub_annual_12eur'
  | 'lifetime_18eur';

export interface DynamicStoreOffer {
  productId: SubscriptionPlanId;
  tier: 'monthly' | 'annual' | 'lifetime';
  amountMicros: number;
  formattedPrice: string;
  hasFreeTrial: boolean;
  trialDays: number;
}

interface PaywallScreenProps {
  lang: Language;
  userEmail: string | null;
  onUnlockPremium: (planId: SubscriptionPlanId) => Promise<void>;
  onRestorePurchases: () => Promise<boolean>;
  onSignOut: () => Promise<void>;
}

const LOCALE_MAP: Record<Language, string> = {
  fr: 'fr-FR',
  en: 'en-US',
  ar: 'ar-SA',
  es: 'es-ES',
  de: 'de-DE',
};

/**
 * Mirrors dynamic StoreProduct / Package formatting returned by Google Play Billing via RevenueCat.
 */
function buildLocalizedOffers(lang: Language): DynamicStoreOffer[] {
  const formatter = new Intl.NumberFormat(LOCALE_MAP[lang], {
    style: 'currency',
    currency: 'EUR',
  });
  return [
    {
      productId: 'sub_monthly_2eur',
      tier: 'monthly',
      amountMicros: 2_000_000,
      formattedPrice: formatter.format(2.0),
      hasFreeTrial: true,
      trialDays: 7,
    },
    {
      productId: 'sub_annual_12eur',
      tier: 'annual',
      amountMicros: 12_000_000,
      formattedPrice: formatter.format(12.0),
      hasFreeTrial: true,
      trialDays: 7,
    },
    {
      productId: 'lifetime_18eur',
      tier: 'lifetime',
      amountMicros: 18_000_000,
      formattedPrice: formatter.format(18.0),
      hasFreeTrial: false,
      trialDays: 0,
    },
  ];
}

export const PaywallScreen: React.FC<PaywallScreenProps> = ({
  lang,
  userEmail,
  onUnlockPremium,
  onRestorePurchases,
  onSignOut,
}) => {
  const t = TRANSLATIONS[lang];
  const offers = useMemo(() => buildLocalizedOffers(lang), [lang]);

  const [selectedId, setSelectedId] = useState<SubscriptionPlanId>('sub_annual_12eur');
  const [busyAction, setBusyAction] = useState<'purchase' | 'restore' | null>(null);
  const [statusMessage, setStatusMessage] = useState<{
    kind: 'error' | 'info';
    text: string;
  } | null>(null);
  const [legalSheet, setLegalSheet] = useState<'privacy' | 'terms' | null>(null);

  const savingsPct = useMemo(() => {
    const monthly = offers.find((o) => o.tier === 'monthly');
    const annual = offers.find((o) => o.tier === 'annual');
    if (!monthly || !annual || monthly.amountMicros <= 0) return 50;
    const yearlyAtMonthly = monthly.amountMicros * 12;
    return Math.max(0, Math.round(((yearlyAtMonthly - annual.amountMicros) / yearlyAtMonthly) * 100));
  }, [offers]);

  const selectedOffer = offers.find((o) => o.productId === selectedId) ?? offers[1];

  const handlePurchase = async () => {
    setBusyAction('purchase');
    setStatusMessage(null);
    try {
      await onUnlockPremium(selectedOffer.productId);
    } catch {
      setStatusMessage({ kind: 'error', text: t.paywall.purchaseError });
    } finally {
      setBusyAction(null);
    }
  };

  const handleRestore = async () => {
    setBusyAction('restore');
    setStatusMessage(null);
    try {
      const restored = await onRestorePurchases();
      setStatusMessage({
        kind: restored ? 'info' : 'error',
        text: restored ? t.paywall.restoreSuccess : t.paywall.restoreEmpty,
      });
    } catch {
      setStatusMessage({ kind: 'error', text: t.paywall.purchaseError });
    } finally {
      setBusyAction(null);
    }
  };

  return (
    <div className="min-h-screen flex flex-col bg-[#F7F8FA] dark:bg-[#0B0E14] text-[#0F172A] dark:text-[#F1F5F9]">
      <header className="w-full max-w-5xl mx-auto px-4 sm:px-6 pt-5 flex items-center justify-between gap-4">
        <span className="font-display text-lg font-bold tracking-tight text-slate-900 dark:text-white whitespace-nowrap">
          {t.brand}
        </span>

        <div className="flex items-center gap-3 text-xs text-slate-500 dark:text-slate-400 min-w-0">
          {userEmail && <span className="truncate max-w-[160px] sm:max-w-[240px]">{userEmail}</span>}
          <button
            type="button"
            onClick={() => void onSignOut()}
            className="min-h-[38px] px-3 py-1.5 rounded-xl bg-white dark:bg-[#131822] border border-slate-200 dark:border-slate-800 text-xs font-medium text-slate-700 dark:text-slate-200 flex items-center gap-1.5 whitespace-nowrap shrink-0 cursor-pointer"
          >
            <LogOut className="w-3.5 h-3.5" />
            <span>{t.auth.signOut}</span>
          </button>
        </div>
      </header>

      <main className="flex-1 flex items-center justify-center p-4 sm:p-6">
        <div className="w-full max-w-xl bg-white dark:bg-[#131822] border border-slate-200 dark:border-slate-800 rounded-3xl p-6 sm:p-8 shadow-sm space-y-6">
          {/* Header & Value Proposition */}
          <div className="flex flex-col items-center text-center space-y-3">
            <div className="relative">
              <CubeWatermarkGuide activeFace="F" size={76} opacity={1} />
              <span className="absolute -bottom-1 -end-1 w-7 h-7 rounded-full bg-amber-500 text-slate-950 flex items-center justify-center shadow-sm">
                <Crown className="w-4 h-4" />
              </span>
            </div>
            <h1 className="text-2xl sm:text-3xl font-bold tracking-tight text-slate-900 dark:text-white [text-wrap:balance]">
              {t.paywall.title}
            </h1>
            <p className="text-sm text-slate-600 dark:text-slate-400 leading-relaxed max-w-md">
              {t.paywall.subtitle}
            </p>
          </div>

          {/* 3 Core Included Features */}
          <ul className="space-y-2.5 text-sm text-slate-700 dark:text-slate-200 border-y border-slate-100 dark:border-slate-800 py-4">
            {[t.paywall.featureScan, t.paywall.featureSolver, t.paywall.featureMultiAngle].map(
              (feature, idx) => (
                <li key={idx} className="flex items-start gap-2.5">
                  <ShieldCheck className="w-4 h-4 text-blue-600 dark:text-blue-400 shrink-0 mt-0.5" />
                  <span>{feature}</span>
                </li>
              )
            )}
          </ul>

          {/* Dynamic 3-Plan Selector */}
          <div className="space-y-3" role="radiogroup" aria-label={t.paywall.title}>
            {offers.map((offer) => {
              const selected = offer.productId === selectedId;
              const title =
                offer.tier === 'monthly'
                  ? t.paywall.monthlyTitle
                  : offer.tier === 'annual'
                    ? t.paywall.annualTitle
                    : t.paywall.lifetimeTitle;

              const periodSuffix =
                offer.tier === 'monthly'
                  ? t.paywall.perMonth
                  : offer.tier === 'annual'
                    ? t.paywall.perYear
                    : '';

              const priceWithPeriod = periodSuffix
                ? `${offer.formattedPrice} ${periodSuffix}`
                : offer.formattedPrice;

              const subtitle = offer.hasFreeTrial
                ? t.paywall.trialPriceDetail.replace('{price}', priceWithPeriod)
                : t.paywall.oneTimePriceNote;

              return (
                <button
                  key={offer.productId}
                  type="button"
                  role="radio"
                  aria-checked={selected}
                  disabled={busyAction !== null}
                  onClick={() => setSelectedId(offer.productId)}
                  className={`w-full min-h-[72px] p-4 rounded-2xl border text-start flex items-center justify-between gap-4 transition-colors cursor-pointer ${
                    selected
                      ? 'border-blue-600 dark:border-blue-500 bg-blue-50/70 dark:bg-blue-950/35'
                      : 'border-slate-200 dark:border-slate-800 bg-slate-50/50 dark:bg-slate-900/40 hover:border-slate-300 dark:hover:border-slate-700'
                  }`}
                >
                  <div className="flex items-start gap-3 min-w-0">
                    <span
                      className={`mt-0.5 w-5 h-5 rounded-full flex items-center justify-center shrink-0 border ${
                        selected
                          ? 'bg-blue-600 border-blue-600 text-white'
                          : 'border-slate-300 dark:border-slate-700'
                      }`}
                    >
                      {selected && <Check className="w-3 h-3" />}
                    </span>

                    <div className="min-w-0 space-y-0.5">
                      <div className="flex flex-wrap items-center gap-2 text-sm font-bold text-slate-900 dark:text-white">
                        <span>{title}</span>
                        {offer.tier === 'annual' && savingsPct > 0 && (
                          <span className="text-xs font-semibold text-emerald-600 dark:text-emerald-400">
                            · {t.paywall.saveBadge.replace('{pct}', String(savingsPct))}
                          </span>
                        )}
                      </div>
                      <p className="text-xs text-slate-600 dark:text-slate-400">{subtitle}</p>
                      <p className="text-[11px] font-medium text-blue-600 dark:text-blue-400">
                        {offer.hasFreeTrial ? t.paywall.trialBadge : t.paywall.oneTimeBadge}
                      </p>
                    </div>
                  </div>

                  <div className="text-end shrink-0 tabular-nums">
                    <div className="text-base font-bold text-slate-900 dark:text-white">
                      {offer.formattedPrice}
                    </div>
                    {periodSuffix && (
                      <div className="text-[11px] text-slate-500 dark:text-slate-400">
                        {periodSuffix}
                      </div>
                    )}
                  </div>
                </button>
              );
            })}
          </div>

          {statusMessage && (
            <div
              className={`p-3 rounded-xl text-xs border ${
                statusMessage.kind === 'error'
                  ? 'bg-rose-50 dark:bg-rose-950/40 border-rose-200 dark:border-rose-800/60 text-rose-700 dark:text-rose-300'
                  : 'bg-emerald-50 dark:bg-emerald-950/40 border-emerald-200 dark:border-emerald-800/60 text-emerald-700 dark:text-emerald-300'
              }`}
            >
              {statusMessage.text}
            </div>
          )}

          {/* Primary Purchase CTA + Mandatory Restore Purchases */}
          <div className="space-y-2.5">
            <button
              type="button"
              disabled={busyAction !== null}
              onClick={handlePurchase}
              className="w-full min-h-[52px] px-5 py-3 rounded-2xl bg-blue-600 hover:bg-blue-700 disabled:opacity-60 text-white font-semibold text-sm flex items-center justify-center gap-2 transition-colors cursor-pointer"
            >
              {busyAction === 'purchase' && <Loader2 className="w-4 h-4 animate-spin" />}
              <span>
                {selectedOffer.hasFreeTrial ? t.paywall.ctaStartTrial : t.paywall.ctaLifetime}
              </span>
            </button>

            <button
              type="button"
              disabled={busyAction !== null}
              onClick={handleRestore}
              className="w-full min-h-[44px] px-4 py-2 rounded-xl border border-slate-200 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-800/70 disabled:opacity-60 text-xs font-semibold text-slate-700 dark:text-slate-200 flex items-center justify-center gap-2 transition-colors cursor-pointer"
            >
              {busyAction === 'restore' ? (
                <Loader2 className="w-3.5 h-3.5 animate-spin" />
              ) : (
                <RotateCcw className="w-3.5 h-3.5" />
              )}
              <span>
                {busyAction === 'restore' ? t.paywall.restoring : t.paywall.restorePurchases}
              </span>
            </button>
          </div>

          {/* Mandatory Auto-Renewal Legal Notice & Clickable Legal Links */}
          <div className="pt-2 border-t border-slate-100 dark:border-slate-800 space-y-3 text-center">
            <p className="text-[11px] leading-relaxed text-slate-500 dark:text-slate-400">
              {t.paywall.legalAutoRenew}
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
      </main>

      {/* In-app Legal Document Sheet (safe in sandboxed iframes) */}
      {legalSheet && (
        <div
          className="fixed inset-0 z-50 bg-black/50 backdrop-blur-xs flex items-center justify-center p-4"
          role="dialog"
          aria-modal="true"
        >
          <div className="w-full max-w-md bg-white dark:bg-[#131822] border border-slate-200 dark:border-slate-800 rounded-2xl p-6 space-y-4 shadow-xl">
            <div className="flex items-center justify-between gap-2">
              <h2 className="text-base font-bold text-slate-900 dark:text-white">
                {legalSheet === 'privacy' ? t.paywall.privacyPolicy : t.paywall.termsOfUse}
              </h2>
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
              {legalSheet === 'privacy' ? t.settings.deleteConfirmBody : t.paywall.legalAutoRenew}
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
