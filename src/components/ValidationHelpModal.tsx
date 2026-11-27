import React, { useMemo } from 'react';
import {
  AlertTriangle,
  ArrowLeftRight,
  CheckCircle2,
  Compass,
  Eye,
  HelpCircle,
  Info,
  RotateCw,
  Wand2,
  X,
} from 'lucide-react';
import { APP_CONFIG, FaceCode } from '../config/appConfig';
import {
  CubeValidationResult,
  findClosestStickerSwapFixes,
  findSingleStickerFixes,
  findValidFaceRotations,
  SingleStickerFix,
  StickerSwapSuggestion,
} from '../engine/cubeValidator';
import { Language, TRANSLATIONS } from '../i18n/translations';

interface ValidationHelpModalProps {
  open: boolean;
  lang: Language;
  facelets: FaceCode[];
  validation: CubeValidationResult;
  onClose: () => void;
  onApplyFacelets: (nextFacelets: FaceCode[]) => void;
  onHighlightIndices: (indices: number[]) => void;
}

export const ValidationHelpModal: React.FC<ValidationHelpModalProps> = ({
  open,
  lang,
  facelets,
  validation,
  onClose,
  onApplyFacelets,
  onHighlightIndices,
}) => {
  const t = TRANSLATIONS[lang];
  const h = t.validation.help;

  const rotationFix = useMemo(
    () => (open && !validation.isValid ? findValidFaceRotations(facelets) : null),
    [open, validation.isValid, facelets]
  );

  const singleFixes = useMemo(
    () => (open && !validation.isValid && !rotationFix ? findSingleStickerFixes(facelets, 4) : []),
    [open, validation.isValid, rotationFix, facelets]
  );

  const swapSuggestions = useMemo(
    () =>
      open && !validation.isValid && !rotationFix && singleFixes.length === 0
        ? findClosestStickerSwapFixes(facelets, 4)
        : [],
    [open, validation.isValid, rotationFix, singleFixes.length, facelets]
  );

  if (!open) return null;

  const uniqueIssueKinds = Array.from(new Set(validation.issues.map((i) => i.kind)));

  const handleApplySingleFix = (fix: SingleStickerFix) => {
    const next = [...facelets];
    next[fix.idx] = fix.toColor;
    onApplyFacelets(next);
    onHighlightIndices([]);
    onClose();
  };

  const handleLocateSingleFix = (fix: SingleStickerFix) => {
    onHighlightIndices([fix.idx]);
    onClose();
  };

  const handleApplySwap = (s: StickerSwapSuggestion) => {
    const next = [...facelets];
    next[s.idxA] = s.colorB;
    next[s.idxB] = s.colorA;
    onApplyFacelets(next);
    onHighlightIndices([]);
    onClose();
  };

  const handleLocateSwap = (s: StickerSwapSuggestion) => {
    onHighlightIndices([s.idxA, s.idxB]);
    onClose();
  };

  const handleApplyAutoRotation = () => {
    if (!rotationFix) return;
    onApplyFacelets(rotationFix.rotatedFacelets);
    onHighlightIndices([]);
    onClose();
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/65"
      role="dialog"
      aria-modal="true"
      aria-labelledby="validation-help-title"
    >
      <div className="w-full max-w-2xl max-h-[88vh] flex flex-col bg-white dark:bg-[#131822] border border-slate-200 dark:border-slate-800 rounded-2xl shadow-xl overflow-hidden">
        {/* Header */}
        <div className="px-5 py-4 border-b border-slate-200 dark:border-slate-800 flex items-start justify-between gap-4">
          <div className="flex items-start gap-3">
            <div className="w-9 h-9 rounded-xl bg-blue-50 dark:bg-blue-950/60 text-blue-600 dark:text-blue-400 flex items-center justify-center shrink-0 mt-0.5">
              <HelpCircle className="w-5 h-5" />
            </div>
            <div>
              <h2
                id="validation-help-title"
                className="text-base sm:text-lg font-bold text-slate-900 dark:text-white"
              >
                {h.modalTitle}
              </h2>
              <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                {h.modalSubtitle}
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label={h.close}
            className="w-9 h-9 rounded-xl border border-slate-200 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-600 dark:text-slate-300 flex items-center justify-center shrink-0 cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Scrollable Body */}
        <div className="flex-1 overflow-y-auto p-5 space-y-5">
          {validation.isValid ? (
            <div className="p-4 rounded-xl bg-emerald-50 dark:bg-emerald-950/35 border border-emerald-200 dark:border-emerald-800/60 flex items-start gap-3">
              <CheckCircle2 className="w-5 h-5 text-emerald-600 dark:text-emerald-400 shrink-0 mt-0.5" />
              <div>
                <p className="text-sm font-semibold text-emerald-800 dark:text-emerald-300">
                  {h.allGoodTitle}
                </p>
                <p className="text-xs text-emerald-700 dark:text-emerald-300/90 mt-0.5">
                  {h.allGoodDesc}
                </p>
              </div>
            </div>
          ) : (
            <>
              {/* 1. Automatic Face Orientation / L↔R / Mirror Fix */}
              {rotationFix && (
                <div className="p-4 rounded-xl bg-emerald-50 dark:bg-emerald-950/35 border border-emerald-300 dark:border-emerald-800 space-y-3">
                  <div className="flex items-start gap-3">
                    <Wand2 className="w-5 h-5 text-emerald-600 dark:text-emerald-400 shrink-0 mt-0.5" />
                    <div className="space-y-1">
                      <p className="text-sm font-bold text-emerald-900 dark:text-emerald-200">
                        {h.autoRotationTitle}
                      </p>
                      <p className="text-xs text-emerald-800 dark:text-emerald-300 leading-relaxed">
                        {rotationFix.mode === 'swap_lr'
                          ? h.swapLrModeNote
                          : rotationFix.mode === 'mirror'
                            ? h.mirrorModeNote
                            : h.autoRotationDesc}
                      </p>
                      <div className="flex flex-wrap gap-1.5 pt-1">
                        {rotationFix.rotationsByFace.map((turns, fi) => {
                          if (turns === 0) return null;
                          const code = APP_CONFIG.FACE_ORDER[fi];
                          return (
                            <span
                              key={code}
                              className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-white dark:bg-[#131822] border border-emerald-300 dark:border-emerald-700 text-xs font-semibold text-slate-800 dark:text-slate-100"
                            >
                              <span
                                className="w-3 h-3 rounded-xs border border-slate-400/50"
                                style={{ backgroundColor: APP_CONFIG.COLORS[code].hex }}
                              />
                              <span>{t.colorNames[code]}</span>
                              <RotateCw className="w-3 h-3 text-emerald-600" />
                              <span className="font-mono">{turns * 90}°</span>
                            </span>
                          );
                        })}
                      </div>
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={handleApplyAutoRotation}
                    className="w-full min-h-[42px] px-4 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs sm:text-sm font-semibold flex items-center justify-center gap-2 transition-colors cursor-pointer"
                  >
                    <Wand2 className="w-4 h-4" />
                    <span>{h.applyAutoRotation}</span>
                  </button>
                </div>
              )}

              {/* 1b. Exact Single-Sticker (+1 / -1) Instant Fix */}
              {singleFixes.length > 0 && (
                <div className="p-4 rounded-xl bg-emerald-50 dark:bg-emerald-950/35 border border-emerald-300 dark:border-emerald-800 space-y-3">
                  <div className="space-y-1">
                    <div className="flex items-center gap-2 text-sm font-bold text-emerald-900 dark:text-emerald-200">
                      <Wand2 className="w-4 h-4 shrink-0" />
                      <span>{h.singleFixTitle}</span>
                    </div>
                    <p className="text-xs text-emerald-800 dark:text-emerald-300 leading-relaxed">
                      {h.singleFixDesc}
                    </p>
                  </div>

                  <div className="space-y-2">
                    {singleFixes.map((fix) => (
                      <div
                        key={fix.idx}
                        className="p-3 rounded-xl bg-white dark:bg-[#131822] border border-emerald-200 dark:border-slate-800 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                      >
                        <div className="flex flex-wrap items-center gap-2 text-xs text-slate-800 dark:text-slate-100">
                          <span className="font-semibold">
                            {t.colorNames[fix.face]} ({h.rowLabel}{fix.row},{h.colLabel}{fix.col})
                          </span>
                          <span className="inline-flex items-center gap-1">
                            <span
                              className="w-3.5 h-3.5 rounded-xs border border-slate-400/60"
                              style={{ backgroundColor: APP_CONFIG.COLORS[fix.fromColor].hex }}
                            />
                            <span>{t.colorNames[fix.fromColor]}</span>
                          </span>
                          <span className="text-slate-400 font-bold">→</span>
                          <span className="inline-flex items-center gap-1 font-semibold">
                            <span
                              className="w-3.5 h-3.5 rounded-xs border border-slate-400/60"
                              style={{ backgroundColor: APP_CONFIG.COLORS[fix.toColor].hex }}
                            />
                            <span>{t.colorNames[fix.toColor]}</span>
                          </span>
                        </div>

                        <div className="flex items-center gap-2 shrink-0">
                          <button
                            type="button"
                            onClick={() => handleLocateSingleFix(fix)}
                            className="min-h-[34px] px-2.5 py-1 rounded-lg border border-slate-200 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-700 dark:text-slate-200 text-xs font-semibold flex items-center gap-1 cursor-pointer"
                          >
                            <Eye className="w-3.5 h-3.5" />
                            <span>{h.highlightBtn}</span>
                          </button>
                          <button
                            type="button"
                            onClick={() => handleApplySingleFix(fix)}
                            className="min-h-[34px] px-3 py-1 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold flex items-center gap-1 cursor-pointer"
                          >
                            <Wand2 className="w-3.5 h-3.5" />
                            <span>{h.applySingleFix}</span>
                          </button>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {/* 2. Plain-language explanation of EVERY active error */}
              <div className="space-y-3">
                {uniqueIssueKinds.map((kind) => {
                  const guide = h.guides[kind];
                  return (
                    <div
                      key={kind}
                      className="p-4 rounded-xl bg-rose-50/80 dark:bg-rose-950/30 border border-rose-200 dark:border-rose-800/60 space-y-2"
                    >
                      <div className="flex items-center gap-2 text-sm font-bold text-rose-800 dark:text-rose-300">
                        <AlertTriangle className="w-4 h-4 shrink-0" />
                        <span>{guide.title}</span>
                      </div>
                      <p className="text-xs text-slate-700 dark:text-slate-300 leading-relaxed">
                        {guide.why}
                      </p>
                      <div className="p-2.5 rounded-lg bg-white/80 dark:bg-[#0B0E14]/80 border border-rose-200/70 dark:border-rose-800/40 text-xs font-medium text-slate-800 dark:text-slate-100 leading-relaxed">
                        ✓ {guide.how}
                      </div>
                    </div>
                  );
                })}
              </div>

              {/* 3. Smart 2-Sticker Repair Candidates (especially helpful for parity/twist/flip) */}
              {swapSuggestions.length > 0 && (
                <div className="p-4 rounded-xl bg-blue-50/70 dark:bg-blue-950/30 border border-blue-200 dark:border-blue-800/60 space-y-3">
                  <div className="space-y-1">
                    <div className="flex items-center gap-2 text-sm font-bold text-blue-900 dark:text-blue-200">
                      <ArrowLeftRight className="w-4 h-4 shrink-0" />
                      <span>{h.swapSuggestionsTitle}</span>
                    </div>
                    <p className="text-xs text-slate-700 dark:text-slate-300 leading-relaxed">
                      {h.swapSuggestionsDesc}
                    </p>
                  </div>

                  <div className="space-y-2">
                    {swapSuggestions.map((s, idx) => (
                      <div
                        key={`${s.idxA}-${s.idxB}-${idx}`}
                        className="p-3 rounded-xl bg-white dark:bg-[#131822] border border-blue-200/80 dark:border-slate-800 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                      >
                        <div className="flex flex-wrap items-center gap-2 text-xs text-slate-800 dark:text-slate-100">
                          {s.sameFace && (
                            <span className="px-2 py-0.5 rounded-md bg-blue-100 dark:bg-blue-900/60 text-blue-800 dark:text-blue-200 font-semibold text-[10px]">
                              {h.sameFaceTag}
                            </span>
                          )}
                          <span className="inline-flex items-center gap-1.5 font-medium">
                            <span
                              className="w-3.5 h-3.5 rounded-xs border border-slate-400/60"
                              style={{ backgroundColor: APP_CONFIG.COLORS[s.colorA].hex }}
                            />
                            <span>
                              {t.colorNames[s.faceA]} ({h.rowLabel}{s.rowA},{h.colLabel}{s.colA}: {t.colorNames[s.colorA]})
                            </span>
                          </span>
                          <span className="text-slate-400 font-bold">↔</span>
                          <span className="inline-flex items-center gap-1.5 font-medium">
                            <span
                              className="w-3.5 h-3.5 rounded-xs border border-slate-400/60"
                              style={{ backgroundColor: APP_CONFIG.COLORS[s.colorB].hex }}
                            />
                            <span>
                              {t.colorNames[s.faceB]} ({h.rowLabel}{s.rowB},{h.colLabel}{s.colB}: {t.colorNames[s.colorB]})
                            </span>
                          </span>
                        </div>

                        <div className="flex items-center gap-2 shrink-0">
                          <button
                            type="button"
                            onClick={() => handleLocateSwap(s)}
                            className="min-h-[34px] px-2.5 py-1 rounded-lg border border-slate-200 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-700 dark:text-slate-200 text-xs font-semibold flex items-center gap-1 cursor-pointer"
                          >
                            <Eye className="w-3.5 h-3.5" />
                            <span>{h.highlightBtn}</span>
                          </button>
                          <button
                            type="button"
                            onClick={() => handleApplySwap(s)}
                            className="min-h-[34px] px-3 py-1 rounded-lg bg-blue-600 hover:bg-blue-700 text-white text-xs font-semibold flex items-center gap-1 cursor-pointer"
                          >
                            <ArrowLeftRight className="w-3.5 h-3.5" />
                            <span>{h.applySwapBtn}</span>
                          </button>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </>
          )}

          {/* 4. Visual 6-Face Orientation Reference Card */}
          <div className="p-4 rounded-xl bg-slate-50 dark:bg-[#0B0E14] border border-slate-200 dark:border-slate-800 space-y-3">
            <div className="flex items-center gap-2 text-xs font-bold text-slate-900 dark:text-slate-100">
              <Compass className="w-4 h-4 text-blue-600 dark:text-blue-400 shrink-0" />
              <span>{h.orientationTitle}</span>
            </div>
            <p className="text-xs text-slate-600 dark:text-slate-400 leading-relaxed">
              {h.orientationDesc}
            </p>
            <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
              {APP_CONFIG.GUIDED_SCAN_ORDER.map((face) => {
                const n = APP_CONFIG.COLORS[face].neighbors;
                return (
                  <div
                    key={face}
                    className="p-2 rounded-lg bg-white dark:bg-[#131822] border border-slate-200/80 dark:border-slate-800 flex items-center gap-2 text-[11px]"
                  >
                    <span
                      className="w-5 h-5 rounded-md border border-slate-400/50 shrink-0"
                      style={{ backgroundColor: APP_CONFIG.COLORS[face].hex }}
                    />
                    <div className="min-w-0">
                      <div className="font-semibold text-slate-900 dark:text-slate-100 truncate">
                        {t.colorNames[face]}
                      </div>
                      <div className="text-[10px] text-slate-500 dark:text-slate-400 flex items-center gap-1">
                        <span>▲</span>
                        <span
                          className="w-2.5 h-2.5 rounded-xs border border-slate-400/50 inline-block"
                          style={{ backgroundColor: APP_CONFIG.COLORS[n.top].hex }}
                        />
                        <span className="truncate">{t.colorNames[n.top]}</span>
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
            <div className="pt-2 border-t border-slate-200/70 dark:border-slate-800 flex items-start gap-2 text-[11px] text-slate-500 dark:text-slate-400 leading-relaxed">
              <Info className="w-3.5 h-3.5 shrink-0 mt-0.5 text-slate-400" />
              <span>{h.physicalNote}</span>
            </div>
          </div>
        </div>

        {/* Footer */}
        <div className="px-5 py-3.5 border-t border-slate-200 dark:border-slate-800 flex justify-end">
          <button
            type="button"
            onClick={onClose}
            className="min-h-[40px] px-5 py-2 rounded-xl bg-slate-900 dark:bg-white text-white dark:text-slate-900 text-xs font-semibold hover:opacity-90 transition-opacity cursor-pointer"
          >
            {h.close}
          </button>
        </div>
      </div>
    </div>
  );
};
