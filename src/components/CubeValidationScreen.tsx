import React, { useMemo, useState } from 'react';
import {
  AlertCircle,
  AlertTriangle,
  ArrowLeftRight,
  CheckCircle2,
  Eye,
  HelpCircle,
  Loader2,
  Play,
  RotateCcw,
  RotateCw,
  Shuffle,
  Sliders,
  Wand2,
} from 'lucide-react';
import { APP_CONFIG, FaceCode } from '../config/appConfig';
import {
  CubeValidationResult,
  findClosestStickerSwapFixes,
  findSingleStickerFixes,
  findValidFaceRotations,
} from '../engine/cubeValidator';
import { Language, TRANSLATIONS } from '../i18n/translations';
import { ValidationHelpModal } from './ValidationHelpModal';

interface CubeValidationScreenProps {
  lang: Language;
  facelets: FaceCode[];
  validation: CubeValidationResult;
  isSolving: boolean;
  hasRawSamples: boolean;
  onUpdateFacelet: (index: number, color: FaceCode) => void;
  onApplyFacelets: (nextFacelets: FaceCode[]) => void;
  onRotateFace: (faceIdx: number) => void;
  onRecalibrateCenters: () => void;
  onResetSolved: () => void;
  onScramble: () => void;
  onSolve: () => void;
}

const NET_LAYOUT: { face: FaceCode; faceIdx: number; colStart: number; rowStart: number }[] = [
  { face: 'U', faceIdx: 0, colStart: 2, rowStart: 1 },
  { face: 'L', faceIdx: 4, colStart: 1, rowStart: 2 },
  { face: 'F', faceIdx: 2, colStart: 2, rowStart: 2 },
  { face: 'R', faceIdx: 1, colStart: 3, rowStart: 2 },
  { face: 'B', faceIdx: 5, colStart: 4, rowStart: 2 },
  { face: 'D', faceIdx: 3, colStart: 2, rowStart: 3 },
];

export const CubeValidationScreen: React.FC<CubeValidationScreenProps> = ({
  lang,
  facelets,
  validation,
  isSolving,
  hasRawSamples,
  onUpdateFacelet,
  onApplyFacelets,
  onRotateFace,
  onRecalibrateCenters,
  onResetSolved,
  onScramble,
  onSolve,
}) => {
  const t = TRANSLATIONS[lang];
  const [selectedColor, setSelectedColor] = useState<FaceCode>('R');
  const [helpOpen, setHelpOpen] = useState(false);
  const [highlightedIndices, setHighlightedIndices] = useState<number[]>([]);

  const faultySet = useMemo(
    () => new Set(validation.faultyIndices),
    [validation.faultyIndices]
  );

  const highlightSet = useMemo(
    () => new Set(highlightedIndices),
    [highlightedIndices]
  );

  const integrityItems = [
    { key: 'counts', ok: validation.countsOk, label: t.validation.checks.counts },
    { key: 'centers', ok: validation.centersOk, label: t.validation.checks.centers },
    { key: 'corners', ok: validation.cornersOk, label: t.validation.checks.corners },
    { key: 'edges', ok: validation.edgesOk, label: t.validation.checks.edges },
    { key: 'parity', ok: validation.parityOk, label: t.validation.checks.parity },
  ];

  const inlineRotationFix = useMemo(
    () => (!validation.isValid ? findValidFaceRotations(facelets) : null),
    [validation.isValid, facelets]
  );

  const inlineSingleFixes = useMemo(
    () => (!validation.isValid && !inlineRotationFix ? findSingleStickerFixes(facelets, 3) : []),
    [validation.isValid, inlineRotationFix, facelets]
  );

  const inlineSwapFixes = useMemo(
    () =>
      !validation.isValid && !inlineRotationFix && inlineSingleFixes.length === 0
        ? findClosestStickerSwapFixes(facelets, 3)
        : [],
    [validation.isValid, inlineRotationFix, inlineSingleFixes.length, facelets]
  );

  const canSolve = validation.isValid && !validation.isSolved && !isSolving;

  const handleStickerTap = (globalIdx: number) => {
    setHighlightedIndices([]);
    onUpdateFacelet(globalIdx, selectedColor);
  };

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-6">
      {/* Header */}
      <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-4 pb-6 border-b border-slate-200 dark:border-slate-800">
        <div className="space-y-1.5 max-w-2xl">
          <div className="flex items-center gap-2 text-xs font-medium text-slate-500 dark:text-slate-400">
            <span>02. {t.nav.validation}</span>
            <span aria-hidden="true">·</span>
            <span>54 / 54</span>
          </div>
          <h1 className="text-2xl sm:text-3xl font-bold tracking-tight text-slate-900 dark:text-slate-50">
            {t.validation.title}
          </h1>
          <p className="text-sm text-slate-600 dark:text-slate-400 leading-relaxed">
            {t.validation.subtitle}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5 shrink-0">
          <button
            type="button"
            onClick={() => setHelpOpen(true)}
            className="min-h-[44px] px-4 py-2 rounded-xl border border-amber-300 dark:border-amber-700 bg-amber-50 dark:bg-amber-950/40 hover:bg-amber-100 dark:hover:bg-amber-900/50 text-amber-800 dark:text-amber-200 text-sm font-semibold flex items-center gap-2 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            <HelpCircle className="w-4 h-4" />
            <span>{t.validation.help.buttonLabel}</span>
          </button>

          {hasRawSamples && (
            <button
              type="button"
              onClick={onRecalibrateCenters}
              className="min-h-[44px] px-4 py-2 rounded-xl border border-blue-200 dark:border-blue-800 bg-blue-50 dark:bg-blue-950/40 hover:bg-blue-100 dark:hover:bg-blue-900/50 text-blue-700 dark:text-blue-300 text-sm font-semibold flex items-center gap-2 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              <Sliders className="w-4 h-4" />
              <span>{t.actions.recalibrateCenters}</span>
            </button>
          )}
          <button
            type="button"
            onClick={() => {
              setHighlightedIndices([]);
              onResetSolved();
            }}
            className="min-h-[44px] px-4 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-[#131822] hover:bg-slate-50 dark:hover:bg-slate-800 text-slate-700 dark:text-slate-200 text-sm font-medium flex items-center gap-2 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            <RotateCcw className="w-4 h-4" />
            <span>{t.actions.loadSolved}</span>
          </button>
          <button
            type="button"
            onClick={() => {
              setHighlightedIndices([]);
              onScramble();
            }}
            className="min-h-[44px] px-4 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-[#131822] hover:bg-slate-50 dark:hover:bg-slate-800 text-slate-700 dark:text-slate-200 text-sm font-medium flex items-center gap-2 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            <Shuffle className="w-4 h-4" />
            <span>{t.actions.randomScramble}</span>
          </button>
        </div>
      </div>

      {/* Main Grid */}
      <div className="mt-6 grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Left: Interactive 2D Unfolded Net (with 1-Tap Face Rotate 90° & Faulty / Candidate Highlighting) + Color Palette */}
        <div className="lg:col-span-7 bg-white dark:bg-[#131822] border border-slate-200 dark:border-slate-800 rounded-2xl p-5 sm:p-6">
          {/* 4x3 Cross Unfolded Net kept physically LTR so Left/Front/Right/Back stay true */}
          <div dir="ltr" className="overflow-x-auto pb-2">
            <div className="grid grid-cols-4 grid-rows-3 gap-2.5 sm:gap-3.5 min-w-[360px] max-w-[580px] mx-auto">
              {NET_LAYOUT.map(({ face, faceIdx, colStart, rowStart }) => {
                const start = faceIdx * 9;
                return (
                  <div
                    key={face}
                    style={{ gridColumnStart: colStart, gridRowStart: rowStart }}
                    className="space-y-1.5"
                  >
                    <div className="flex items-center justify-between gap-1 px-0.5">
                      <span className="text-[11px] font-semibold text-slate-700 dark:text-slate-200 truncate">
                        {t.colorNames[face]}
                      </span>
                      <button
                        type="button"
                        onClick={() => {
                          setHighlightedIndices([]);
                          onRotateFace(faceIdx);
                        }}
                        title={t.actions.rotateFace90}
                        className="px-1.5 py-0.5 rounded-md border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 hover:bg-blue-50 dark:hover:bg-blue-950/50 text-slate-600 dark:text-slate-300 hover:text-blue-600 dark:hover:text-blue-400 text-[10px] font-semibold flex items-center gap-0.5 transition-colors cursor-pointer shrink-0"
                      >
                        <RotateCw className="w-2.5 h-2.5" />
                        <span>90°</span>
                      </button>
                    </div>
                    <div className="grid grid-cols-3 gap-1 p-1.5 rounded-xl bg-slate-900 dark:bg-black/80 aspect-square">
                      {Array.from({ length: 9 }).map((_, cellIdx) => {
                        const globalIdx = start + cellIdx;
                        const code = facelets[globalIdx];
                        const isCenter = cellIdx === APP_CONFIG.CENTER_INDEX_IN_FACE;
                        const isFaulty = faultySet.has(globalIdx);
                        const isHighlighted = highlightSet.has(globalIdx);
                        return (
                          <button
                            key={cellIdx}
                            type="button"
                            onClick={() => handleStickerTap(globalIdx)}
                            title={`${t.colorNames[face]} #${cellIdx + 1}`}
                            aria-label={`${t.colorNames[face]} ${cellIdx + 1}`}
                            className={`relative rounded-[5px] border hover:scale-[1.06] active:scale-95 transition-transform focus-visible:outline-2 focus-visible:outline-blue-500 cursor-pointer flex items-center justify-center ${
                              isHighlighted
                                ? 'border-cyan-400 ring-2 ring-cyan-400 ring-offset-1 ring-offset-slate-900 z-20 animate-pulse'
                                : isFaulty
                                  ? 'border-rose-500 ring-2 ring-rose-500 ring-offset-1 ring-offset-slate-900 z-10'
                                  : 'border-black/20'
                            }`}
                            style={{ backgroundColor: APP_CONFIG.COLORS[code].hex }}
                          >
                            {isCenter && (
                              <span
                                className={`w-2 h-2 rounded-full ${
                                  code === 'U' || code === 'D'
                                    ? 'bg-slate-800/50'
                                    : 'bg-white/70'
                                }`}
                              />
                            )}
                            {isHighlighted && !isCenter && (
                              <span className="w-3 h-3 rounded-full bg-cyan-500 border-2 border-white shadow-xs" />
                            )}
                            {!isHighlighted && isFaulty && !isCenter && (
                              <span className="w-2.5 h-2.5 rounded-full bg-rose-600 border border-white shadow-xs" />
                            )}
                          </button>
                        );
                      })}
                    </div>
                  </div>
                );
              })}
            </div>
          </div>

          {/* Ergonomic Bottom Color Palette */}
          <div className="mt-6 pt-5 border-t border-slate-200 dark:border-slate-800">
            <div className="flex flex-wrap items-center justify-between gap-2 mb-3">
              <span className="text-sm font-semibold text-slate-900 dark:text-slate-100">
                {t.validation.paletteTitle}
              </span>
              <span className="text-xs text-slate-500 dark:text-slate-400">
                {t.validation.centerHint}
              </span>
            </div>

            <div className="grid grid-cols-3 sm:grid-cols-6 gap-2.5">
              {APP_CONFIG.FACE_ORDER.map((code) => {
                const ref = APP_CONFIG.COLORS[code];
                const count = validation.colorCounts[code];
                const active = selectedColor === code;
                const countOk = count === APP_CONFIG.FACELETS_PER_FACE;

                return (
                  <button
                    key={code}
                    type="button"
                    onClick={() => setSelectedColor(code)}
                    className={`min-h-[58px] p-2.5 rounded-xl border flex flex-col items-center justify-center gap-1 transition-all cursor-pointer ${
                      active
                        ? 'border-blue-600 ring-2 ring-blue-600/25 bg-blue-50/50 dark:bg-blue-950/30'
                        : 'border-slate-200 dark:border-slate-800 hover:border-slate-300 dark:hover:border-slate-700'
                    }`}
                  >
                    <span
                      className="w-6 h-6 rounded-md border border-slate-400/40 shadow-xs"
                      style={{ backgroundColor: ref.hex }}
                    />
                    <div className="flex items-center gap-1 text-[11px] font-medium">
                      <span className="text-slate-800 dark:text-slate-200">
                        {t.colorNames[code]}
                      </span>
                      <span
                        className={`font-mono tabular-nums ${
                          countOk
                            ? 'text-emerald-600 dark:text-emerald-400'
                            : 'text-rose-600 dark:text-rose-400 font-bold'
                        }`}
                      >
                        {count}/9
                      </span>
                    </div>
                  </button>
                );
              })}
            </div>
          </div>
        </div>

        {/* Right: Pinpoint Mathematical Diagnostics & Solve CTA */}
        <div className="lg:col-span-5 space-y-5">
          <div className="bg-white dark:bg-[#131822] border border-slate-200 dark:border-slate-800 rounded-2xl p-5 space-y-4">
            <div className="flex items-center justify-between gap-3">
              <h2 className="text-base font-semibold text-slate-900 dark:text-slate-100">
                {t.validation.integrityTitle}
              </h2>
              <span
                className={`text-xs font-semibold flex items-center gap-1.5 ${
                  validation.isValid
                    ? 'text-emerald-600 dark:text-emerald-400'
                    : 'text-rose-600 dark:text-rose-400'
                }`}
              >
                {validation.isValid ? (
                  <CheckCircle2 className="w-4 h-4 shrink-0" />
                ) : (
                  <AlertCircle className="w-4 h-4 shrink-0" />
                )}
                <span className="truncate">
                  {validation.isValid ? t.validation.validCube : t.validation.invalidCube}
                </span>
              </span>
            </div>

            <div className="divide-y divide-slate-100 dark:divide-slate-800/80">
              {integrityItems.map((item) => (
                <div
                  key={item.key}
                  className="py-2.5 flex items-center justify-between gap-3 text-sm"
                >
                  <span className="text-slate-700 dark:text-slate-300">{item.label}</span>
                  {item.ok ? (
                    <CheckCircle2 className="w-4 h-4 text-emerald-600 dark:text-emerald-400 shrink-0" />
                  ) : (
                    <AlertCircle className="w-4 h-4 text-rose-500 shrink-0" />
                  )}
                </div>
              ))}
            </div>

            {/* Pinpoint Exact Error Details Box + Interactive Help CTA */}
            {!validation.isValid && (
              <div className="p-4 rounded-xl bg-rose-50 dark:bg-rose-950/35 border border-rose-200 dark:border-rose-800/60 space-y-3">
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2 text-xs font-bold text-rose-800 dark:text-rose-300">
                    <AlertTriangle className="w-4 h-4 shrink-0" />
                    <span>{t.validation.exactErrorsTitle}</span>
                  </div>
                  <button
                    type="button"
                    onClick={() => setHelpOpen(true)}
                    className="px-2.5 py-1 rounded-lg bg-rose-600 hover:bg-rose-700 text-white text-[11px] font-semibold flex items-center gap-1 whitespace-nowrap shrink-0 cursor-pointer"
                  >
                    <HelpCircle className="w-3.5 h-3.5" />
                    <span>{t.validation.help.buttonLabel}</span>
                  </button>
                </div>

                {/* Color Count Deltas */}
                {validation.colorDeltas.length > 0 && (
                  <div className="flex flex-wrap gap-2">
                    {validation.colorDeltas.map((delta) => (
                      <div
                        key={delta.code}
                        className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-white dark:bg-[#131822] border border-rose-200 dark:border-rose-800/70 text-xs font-semibold text-slate-800 dark:text-slate-100"
                      >
                        <span
                          className="w-3 h-3 rounded-xs border border-slate-400/50"
                          style={{ backgroundColor: APP_CONFIG.COLORS[delta.code].hex }}
                        />
                        <span>{t.colorNames[delta.code]}:</span>
                        <span className="text-rose-600 dark:text-rose-400 font-mono tabular-nums">
                          {delta.diff > 0 ? `+${delta.diff}` : delta.diff}
                        </span>
                        <span className="text-slate-500 dark:text-slate-400 font-normal">
                          {delta.diff > 0 ? t.validation.errors.tooMany : t.validation.errors.tooFew}
                        </span>
                      </div>
                    ))}
                  </div>
                )}

                {/* Specific Structural / Parity Issues */}
                <ul className="space-y-2 text-xs text-rose-800 dark:text-rose-200">
                  {validation.issues
                    .filter((iss) => iss.kind !== 'color_counts')
                    .slice(0, 6)
                    .map((issue, idx) => (
                      <li key={`${issue.kind}-${idx}`} className="flex items-start gap-2">
                        <span className="mt-1 w-1.5 h-1.5 rounded-full bg-rose-500 shrink-0" />
                        <div className="space-y-1">
                          <p className="leading-relaxed">
                            {issue.kind === 'duplicate_centers' && t.validation.errors.duplicateCenter}
                            {issue.kind === 'invalid_corner' && t.validation.errors.invalidCorner}
                            {issue.kind === 'corner_twist' && t.validation.errors.cornerTwist}
                            {issue.kind === 'invalid_edge' && t.validation.errors.invalidEdge}
                            {issue.kind === 'edge_flip' && t.validation.errors.edgeFlip}
                            {issue.kind === 'permutation_parity' && t.validation.errors.permutationParity}
                          </p>
                          {issue.colors && issue.colors.length > 0 && (
                            <div className="inline-flex items-center gap-1.5">
                              {issue.colors.map((col, ci) => (
                                <span
                                  key={ci}
                                  className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded bg-white/80 dark:bg-slate-900/80 border border-rose-200 dark:border-rose-800 text-[10px] font-medium text-slate-700 dark:text-slate-200"
                                >
                                  <span
                                    className="w-2.5 h-2.5 rounded-xs border border-slate-400/50"
                                    style={{ backgroundColor: APP_CONFIG.COLORS[col].hex }}
                                  />
                                  {t.colorNames[col]}
                                </span>
                              ))}
                            </div>
                          )}
                        </div>
                      </li>
                    ))}
                </ul>

                <p className="text-[11px] text-rose-700/90 dark:text-rose-300/90 pt-2 border-t border-rose-200/70 dark:border-rose-800/50 leading-relaxed">
                  {t.validation.rotateHint}
                </p>
              </div>
            )}

            {/* Instant 1-Tap Auto-Repair Banners directly above Solve CTA */}
            {!validation.isValid && inlineRotationFix && (
              <div className="p-3.5 rounded-xl bg-emerald-50 dark:bg-emerald-950/35 border border-emerald-300 dark:border-emerald-800 space-y-2.5">
                <div className="flex items-start gap-2.5">
                  <Wand2 className="w-4 h-4 text-emerald-600 dark:text-emerald-400 shrink-0 mt-0.5" />
                  <div className="space-y-1 min-w-0">
                    <p className="text-xs font-bold text-emerald-900 dark:text-emerald-200">
                      {t.validation.help.autoRotationTitle}
                    </p>
                    <p className="text-[11px] text-emerald-800 dark:text-emerald-300 leading-relaxed">
                      {inlineRotationFix.mode === 'swap_lr'
                        ? t.validation.help.swapLrModeNote
                        : inlineRotationFix.mode === 'mirror'
                          ? t.validation.help.mirrorModeNote
                          : t.validation.help.autoRotationDesc}
                    </p>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => {
                    setHighlightedIndices([]);
                    onApplyFacelets(inlineRotationFix.rotatedFacelets);
                  }}
                  className="w-full min-h-[40px] px-3.5 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold flex items-center justify-center gap-2 transition-colors cursor-pointer"
                >
                  <Wand2 className="w-3.5 h-3.5" />
                  <span>{t.validation.help.applyAutoRotation}</span>
                </button>
              </div>
            )}

            {!validation.isValid && !inlineRotationFix && inlineSingleFixes.length > 0 && (
              <div className="p-3.5 rounded-xl bg-emerald-50 dark:bg-emerald-950/35 border border-emerald-300 dark:border-emerald-800 space-y-2.5">
                <div className="flex items-center gap-2 text-xs font-bold text-emerald-900 dark:text-emerald-200">
                  <Wand2 className="w-4 h-4 text-emerald-600 dark:text-emerald-400 shrink-0" />
                  <span>{t.validation.help.singleFixTitle}</span>
                </div>
                <div className="space-y-1.5">
                  {inlineSingleFixes.map((fix) => (
                    <div
                      key={fix.idx}
                      className="p-2.5 rounded-lg bg-white dark:bg-[#131822] border border-emerald-200 dark:border-slate-800 flex items-center justify-between gap-2"
                    >
                      <div className="flex flex-wrap items-center gap-1.5 text-[11px] text-slate-800 dark:text-slate-100">
                        <span className="font-semibold">
                          {t.colorNames[fix.face]} ({t.validation.help.rowLabel}{fix.row},{t.validation.help.colLabel}{fix.col})
                        </span>
                        <span
                          className="w-3 h-3 rounded-xs border border-slate-400/50 inline-block"
                          style={{ backgroundColor: APP_CONFIG.COLORS[fix.fromColor].hex }}
                        />
                        <span>→</span>
                        <span
                          className="w-3 h-3 rounded-xs border border-slate-400/50 inline-block"
                          style={{ backgroundColor: APP_CONFIG.COLORS[fix.toColor].hex }}
                        />
                      </div>
                      <div className="flex items-center gap-1.5 shrink-0">
                        <button
                          type="button"
                          onClick={() => setHighlightedIndices([fix.idx])}
                          className="px-2 py-1 rounded-md border border-slate-200 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-800 text-[11px] font-semibold text-slate-700 dark:text-slate-200 flex items-center gap-1 cursor-pointer"
                        >
                          <Eye className="w-3 h-3" />
                          <span>{t.validation.help.highlightBtn}</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            const next = [...facelets];
                            next[fix.idx] = fix.toColor;
                            setHighlightedIndices([]);
                            onApplyFacelets(next);
                          }}
                          className="px-2.5 py-1 rounded-md bg-emerald-600 hover:bg-emerald-700 text-white text-[11px] font-semibold cursor-pointer"
                        >
                          {t.validation.help.applySingleFix}
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            )}

            {!validation.isValid && !inlineRotationFix && inlineSingleFixes.length === 0 && inlineSwapFixes.length > 0 && (
              <div className="p-3.5 rounded-xl bg-blue-50/80 dark:bg-blue-950/30 border border-blue-200 dark:border-blue-800/60 space-y-2.5">
                <div className="flex items-center gap-2 text-xs font-bold text-blue-900 dark:text-blue-200">
                  <ArrowLeftRight className="w-4 h-4 shrink-0" />
                  <span>{t.validation.help.swapSuggestionsTitle}</span>
                </div>
                <div className="space-y-1.5">
                  {inlineSwapFixes.map((s) => (
                    <div
                      key={`${s.idxA}-${s.idxB}`}
                      className="p-2.5 rounded-lg bg-white dark:bg-[#131822] border border-blue-200/70 dark:border-slate-800 flex items-center justify-between gap-2"
                    >
                      <div className="flex flex-wrap items-center gap-1.5 text-[11px] text-slate-800 dark:text-slate-100">
                        <span
                          className="w-3 h-3 rounded-xs border border-slate-400/50 inline-block"
                          style={{ backgroundColor: APP_CONFIG.COLORS[s.colorA].hex }}
                        />
                        <span className="font-medium">
                          {t.colorNames[s.faceA]} ({t.validation.help.rowLabel}{s.rowA},{t.validation.help.colLabel}{s.colA})
                        </span>
                        <span className="text-slate-400 font-bold">↔</span>
                        <span
                          className="w-3 h-3 rounded-xs border border-slate-400/50 inline-block"
                          style={{ backgroundColor: APP_CONFIG.COLORS[s.colorB].hex }}
                        />
                        <span className="font-medium">
                          {t.colorNames[s.faceB]} ({t.validation.help.rowLabel}{s.rowB},{t.validation.help.colLabel}{s.colB})
                        </span>
                      </div>
                      <div className="flex items-center gap-1.5 shrink-0">
                        <button
                          type="button"
                          onClick={() => setHighlightedIndices([s.idxA, s.idxB])}
                          className="px-2 py-1 rounded-md border border-slate-200 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-800 text-[11px] font-semibold text-slate-700 dark:text-slate-200 flex items-center gap-1 cursor-pointer"
                        >
                          <Eye className="w-3 h-3" />
                          <span>{t.validation.help.highlightBtn}</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            const next = [...facelets];
                            next[s.idxA] = s.colorB;
                            next[s.idxB] = s.colorA;
                            setHighlightedIndices([]);
                            onApplyFacelets(next);
                          }}
                          className="px-2.5 py-1 rounded-md bg-blue-600 hover:bg-blue-700 text-white text-[11px] font-semibold cursor-pointer"
                        >
                          {t.validation.help.applySwapBtn}
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            )}

            {validation.isSolved && (
              <p className="text-xs text-amber-700 dark:text-amber-300 bg-amber-50 dark:bg-amber-950/40 border border-amber-200/80 dark:border-amber-800/60 rounded-xl p-3">
                {t.validation.alreadySolved}
              </p>
            )}

            <button
              type="button"
              disabled={!canSolve}
              onClick={onSolve}
              className="w-full min-h-[48px] px-5 py-3 rounded-xl bg-blue-600 hover:bg-blue-700 disabled:bg-slate-300 dark:disabled:bg-slate-800 disabled:text-slate-500 text-white font-semibold text-sm flex items-center justify-center gap-2 transition-colors cursor-pointer disabled:cursor-not-allowed"
            >
              {isSolving ? (
                <>
                  <Loader2 className="w-4 h-4 animate-spin" />
                  <span>{t.actions.solving}</span>
                </>
              ) : (
                <>
                  <Play className="w-4 h-4 fill-current" />
                  <span>{t.actions.solveCube}</span>
                </>
              )}
            </button>
          </div>

          {/* 54-char Singmaster State String */}
          <div className="bg-white dark:bg-[#131822] border border-slate-200 dark:border-slate-800 rounded-2xl p-5 space-y-2">
            <h3 className="text-xs font-semibold text-slate-500 dark:text-slate-400">
              {t.validation.stateStringLabel}
            </h3>
            <div
              dir="ltr"
              className="p-3 rounded-xl bg-slate-50 dark:bg-[#0B0E14] border border-slate-200/80 dark:border-slate-800 font-mono text-xs break-all leading-relaxed text-slate-800 dark:text-slate-200 select-all"
            >
              {validation.normalizedState ?? facelets.join('')}
            </div>
          </div>
        </div>
      </div>

      {/* Interactive Diagnostic & Repair Assistant Modal */}
      <ValidationHelpModal
        open={helpOpen}
        lang={lang}
        facelets={facelets}
        validation={validation}
        onClose={() => setHelpOpen(false)}
        onApplyFacelets={onApplyFacelets}
        onHighlightIndices={setHighlightedIndices}
      />
    </div>
  );
};
