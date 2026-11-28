import React, { useEffect, useRef, useState } from 'react';
import {
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  ChevronUp,
  Crown,
  Lock,
  Pause,
  Play,
  RotateCcw,
  RotateCw,
  Shuffle,
  SlidersHorizontal,
} from 'lucide-react';
import { APP_CONFIG, FaceCode } from '../config/appConfig';
import { getMoveDescription, ProPatternId, SolveResult } from '../engine/cubeSolver';
import { Language, TRANSLATIONS } from '../i18n/translations';
import { ProFeatureReason } from './ProUpgradeModal';
import {
  ActiveSliceAnimation,
  CameraPreset,
  Cube3DViewport,
} from './Cube3DViewport';

const FREE_MAX_SPEED = 1.5;

interface SolutionPlayerScreenProps {
  lang: Language;
  isDark: boolean;
  isProUser: boolean;
  sessionRewardUnlocked: boolean;
  solution: SolveResult | null;
  fallbackFacelets: FaceCode[];
  onLaunchDemo: () => void;
  onLaunchPattern: (patternId: ProPatternId) => void;
  onRequestProFeature: (reason: ProFeatureReason) => void;
  onSolveCompleted: () => void;
  onGoToScanner: () => void;
}

export const SolutionPlayerScreen: React.FC<SolutionPlayerScreenProps> = ({
  lang,
  isDark,
  isProUser,
  sessionRewardUnlocked,
  solution,
  fallbackFacelets,
  onLaunchDemo,
  onLaunchPattern,
  onRequestProFeature,
  onSolveCompleted,
  onGoToScanner,
}) => {
  const t = TRANSLATIONS[lang];
  const f = t.freemium;
  const hasProAccess = isProUser || sessionRewardUnlocked;

  const [currentStep, setCurrentStep] = useState(0);
  const [isPlaying, setIsPlaying] = useState(false);
  const [speedMultiplier, setSpeedMultiplier] = useState<number>(
    APP_CONFIG.ANIMATION.DEFAULT_SPEED
  );
  const [activeAnim, setActiveAnim] = useState<ActiveSliceAnimation | null>(null);
  const [controlsCollapsed, setControlsCollapsed] = useState(false);
  const [cameraPresetReq, setCameraPresetReq] = useState<{
    preset: CameraPreset;
    seq: number;
  } | null>(null);

  const animSeqRef = useRef(0);
  const pendingStepRef = useRef<number | null>(null);
  const playPauseTimerRef = useRef<number | null>(null);
  const activeStepBtnRef = useRef<HTMLButtonElement | null>(null);
  const notifiedCompletionRef = useRef(false);

  const totalMoves = solution?.moves.length ?? 0;
  const remainingMoves = Math.max(0, totalMoves - currentStep);
  const currentFacelets = solution
    ? solution.statesByStep[currentStep] ?? solution.initialState
    : fallbackFacelets;
  const nextMove =
    solution && currentStep < totalMoves ? solution.moves[currentStep] : null;
  const displayedMove = activeAnim
    ? activeAnim.move
    : nextMove ?? (totalMoves > 0 ? solution!.moves[totalMoves - 1] : null);

  // Reset playback state whenever a new solution arrives
  useEffect(() => {
    setCurrentStep(0);
    setIsPlaying(false);
    setActiveAnim(null);
    pendingStepRef.current = null;
    notifiedCompletionRef.current = false;
    if (playPauseTimerRef.current) {
      window.clearTimeout(playPauseTimerRef.current);
      playPauseTimerRef.current = null;
    }
  }, [solution]);

  // Auto-scroll active move button into view inside the horizontal timeline
  useEffect(() => {
    activeStepBtnRef.current?.scrollIntoView({
      behavior: 'smooth',
      inline: 'center',
      block: 'nearest',
    });
  }, [currentStep]);

  // Trigger next move animation automatically while playing
  useEffect(() => {
    if (!isPlaying || !solution || activeAnim) return;
    if (currentStep >= totalMoves) {
      setIsPlaying(false);
      return;
    }

    const pauseMs = Math.max(
      40,
      APP_CONFIG.ANIMATION.PAUSE_BETWEEN_MOVES_MS / speedMultiplier
    );
    playPauseTimerRef.current = window.setTimeout(() => {
      const move = solution.moves[currentStep];
      if (!move) return;
      animSeqRef.current += 1;
      pendingStepRef.current = currentStep + 1;
      setActiveAnim({ id: animSeqRef.current, move, reversed: false });
    }, pauseMs);

    return () => {
      if (playPauseTimerRef.current) {
        window.clearTimeout(playPauseTimerRef.current);
        playPauseTimerRef.current = null;
      }
    };
  }, [isPlaying, solution, activeAnim, currentStep, totalMoves, speedMultiplier]);

  const handleAnimationComplete = (animId: number) => {
    if (animId !== animSeqRef.current) return;
    const targetStep = pendingStepRef.current;
    pendingStepRef.current = null;
    setActiveAnim(null);
    if (targetStep !== null) {
      setCurrentStep(targetStep);
      if (targetStep >= totalMoves && totalMoves > 0) {
        setIsPlaying(false);
        if (!notifiedCompletionRef.current) {
          notifiedCompletionRef.current = true;
          onSolveCompleted();
        }
      }
    }
  };

  const handleSpeedChange = (nextSpeed: number) => {
    if (!hasProAccess && nextSpeed > FREE_MAX_SPEED) {
      setSpeedMultiplier(FREE_MAX_SPEED);
      onRequestProFeature('speed');
      return;
    }
    setSpeedMultiplier(nextSpeed);
  };

  const handleSelectPattern = (patternId: ProPatternId) => {
    if (!hasProAccess) {
      onRequestProFeature('patterns');
      return;
    }
    onLaunchPattern(patternId);
  };

  const handleStepForward = () => {
    if (!solution || activeAnim || currentStep >= totalMoves) return;
    setIsPlaying(false);
    const move = solution.moves[currentStep];
    animSeqRef.current += 1;
    pendingStepRef.current = currentStep + 1;
    setActiveAnim({ id: animSeqRef.current, move, reversed: false });
  };

  const handleStepBackward = () => {
    if (!solution || activeAnim || currentStep <= 0) return;
    setIsPlaying(false);
    const prevMove = solution.moves[currentStep - 1];
    animSeqRef.current += 1;
    pendingStepRef.current = currentStep - 1;
    setActiveAnim({ id: animSeqRef.current, move: prevMove, reversed: true });
  };

  const handleRestart = () => {
    setIsPlaying(false);
    setActiveAnim(null);
    pendingStepRef.current = null;
    notifiedCompletionRef.current = false;
    setCurrentStep(0);
  };

  const handleJumpToStep = (stepIndex: number) => {
    setIsPlaying(false);
    setActiveAnim(null);
    pendingStepRef.current = null;
    setCurrentStep(stepIndex);
  };

  const handleTogglePlay = () => {
    if (!solution || totalMoves === 0) return;
    if (currentStep >= totalMoves) {
      notifiedCompletionRef.current = false;
      setCurrentStep(0);
      setIsPlaying(true);
      return;
    }
    setIsPlaying((prev) => !prev);
  };

  const requestCameraPreset = (preset: CameraPreset) => {
    setCameraPresetReq((prev) => ({ preset, seq: (prev?.seq ?? 0) + 1 }));
  };

  const effectiveMoveDurationMs = Math.round(
    APP_CONFIG.ANIMATION.BASE_MOVE_DURATION_MS / speedMultiplier
  );

  return (
    <div className="relative w-full h-[calc(100vh-108px)] min-h-[580px] flex flex-col overflow-hidden bg-[#EEF1F6] dark:bg-[#0E131D]">
      {/* Top Minimal Floating Telemetry Readout (Non-blocking, Solid Surface) */}
      <div className="pointer-events-none absolute top-4 left-4 right-4 z-10 flex flex-wrap items-start justify-between gap-3">
        {/* Remaining Moves Primary Counter */}
        <div className="pointer-events-auto bg-white/95 dark:bg-[#131822]/95 border border-slate-200 dark:border-slate-800 rounded-2xl px-4 py-3 shadow-sm">
          <div className="text-[11px] font-medium text-slate-500 dark:text-slate-400">
            {t.player.remainingMoves}
          </div>
          <div className="flex items-baseline gap-2 mt-0.5">
            <span className="font-mono text-2xl sm:text-3xl font-bold tabular-nums text-slate-900 dark:text-white">
              {remainingMoves}
            </span>
            <span className="font-mono text-sm tabular-nums text-slate-400 dark:text-slate-500">
              / {totalMoves}
            </span>
            {solution && remainingMoves === 0 && totalMoves > 0 && (
              <span className="ml-1 text-xs font-semibold text-emerald-600 dark:text-emerald-400">
                {t.player.completed}
              </span>
            )}
          </div>
        </div>

        {/* Camera View Quick Buttons */}
        <div className="pointer-events-auto inline-flex items-center gap-1 p-1 rounded-xl bg-white/95 dark:bg-[#131822]/95 border border-slate-200 dark:border-slate-800 shadow-sm">
          {(['iso', 'front', 'back'] as const).map((preset) => (
            <button
              key={preset}
              type="button"
              onClick={() => requestCameraPreset(preset)}
              className="min-h-[34px] px-3 py-1 rounded-lg text-xs font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              {t.player.views[preset]}
            </button>
          ))}
        </div>
      </div>

      {/* Unobstructed 3D Cube Viewport */}
      <div className="flex-1 w-full relative">
        <Cube3DViewport
          facelets={currentFacelets}
          nextMove={nextMove}
          activeAnimation={activeAnim}
          speedMultiplier={speedMultiplier}
          isDark={isDark}
          cameraPresetRequest={cameraPresetReq}
          onAnimationComplete={handleAnimationComplete}
        />

        {/* Subtle Orbit Hint */}
        {!controlsCollapsed && (
          <div className="pointer-events-none absolute bottom-3 left-1/2 -translate-x-1/2 text-[11px] font-medium text-slate-500 dark:text-slate-400 bg-white/85 dark:bg-[#131822]/85 px-3 py-1 rounded-lg border border-slate-200/70 dark:border-slate-800/80 whitespace-nowrap hidden sm:block">
            {t.player.dragHint}
          </div>
        )}
      </div>

      {/* Collapsible Unified Bottom Control Dock */}
      <div className="relative z-20 flex flex-col items-center px-3 sm:px-6 pb-3 bg-transparent">
        {/* Collapse Toggle Handle */}
        <button
          type="button"
          onClick={() => setControlsCollapsed((c) => !c)}
          className="mb-1.5 px-3.5 py-1 rounded-t-xl rounded-b-lg bg-white dark:bg-[#131822] border border-slate-200 dark:border-slate-800 text-xs font-medium text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white flex items-center gap-1.5 shadow-xs transition-colors cursor-pointer"
        >
          {controlsCollapsed ? (
            <>
              <ChevronUp className="w-3.5 h-3.5" />
              <span>{t.actions.showControls}</span>
            </>
          ) : (
            <>
              <ChevronDown className="w-3.5 h-3.5" />
              <span>{t.actions.hideControls}</span>
            </>
          )}
        </button>

        {!controlsCollapsed && (
          <div className="w-full max-w-[960px] bg-white dark:bg-[#131822] border border-slate-200 dark:border-slate-800 rounded-2xl p-4 shadow-sm space-y-3.5">
            {!solution || totalMoves === 0 ? (
              <div className="flex flex-col sm:flex-row items-center justify-between gap-4 py-1">
                <div className="space-y-1 text-center sm:text-left">
                  <p className="text-sm font-semibold text-slate-900 dark:text-slate-100">
                    {t.player.emptyTitle}
                  </p>
                  <p className="text-xs text-slate-500 dark:text-slate-400 max-w-xl">
                    {t.player.emptyDesc}
                  </p>
                </div>
                <div className="flex items-center gap-2.5 shrink-0">
                  <button
                    type="button"
                    onClick={onLaunchDemo}
                    className="min-h-[44px] px-4 py-2 rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-sm font-semibold flex items-center gap-2 whitespace-nowrap cursor-pointer"
                  >
                    <Shuffle className="w-4 h-4" />
                    <span>{t.actions.demoModeLong}</span>
                  </button>
                  <button
                    type="button"
                    onClick={onGoToScanner}
                    className="min-h-[44px] px-4 py-2 rounded-xl border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 text-sm font-medium whitespace-nowrap cursor-pointer"
                  >
                    {t.nav.scanner}
                  </button>
                </div>
              </div>
            ) : (
              <>
                {/* Row 1: Active Move Instruction + Transport Controls + Speed Slider */}
                <div className="grid grid-cols-1 md:grid-cols-12 gap-4 items-center">
                  {/* Move Instruction & Direction Arrow */}
                  <div className="md:col-span-4 flex items-center gap-3 min-w-0">
                    <div
                      className="w-12 h-12 rounded-xl border border-slate-300/60 dark:border-slate-700 flex flex-col items-center justify-center shrink-0"
                      style={{
                        backgroundColor: displayedMove
                          ? APP_CONFIG.COLORS[displayedMove.face].hex
                          : '#334155',
                      }}
                    >
                      <span
                        dir="ltr"
                        className={`font-mono text-lg font-bold leading-none ${
                          displayedMove &&
                          (displayedMove.face === 'U' || displayedMove.face === 'D')
                            ? 'text-slate-900'
                            : 'text-white'
                        }`}
                      >
                        {displayedMove?.notation ?? '✓'}
                      </span>
                    </div>

                    <div className="min-w-0">
                      <div className="flex items-center gap-1.5 text-[11px] font-medium text-slate-500 dark:text-slate-400">
                        {displayedMove?.direction === 'CCW' ? (
                          <RotateCcw className="w-3.5 h-3.5 text-blue-600 dark:text-blue-400 shrink-0" />
                        ) : (
                          <RotateCw className="w-3.5 h-3.5 text-blue-600 dark:text-blue-400 shrink-0" />
                        )}
                        <span className="truncate">
                          {remainingMoves === 0
                            ? t.player.completed
                            : activeAnim
                              ? t.player.currentMove
                              : t.player.nextUp}
                        </span>
                      </div>
                      <p className="text-xs sm:text-sm font-semibold text-slate-900 dark:text-slate-100 truncate mt-0.5">
                        {remainingMoves === 0
                          ? t.player.completed
                          : displayedMove
                            ? getMoveDescription(displayedMove, lang)
                            : t.player.readyToStart}
                      </p>
                    </div>
                  </div>

                  {/* Playback Transport Buttons (One-Handed Center) */}
                  <div className="md:col-span-4 flex items-center justify-center gap-2">
                    <button
                      type="button"
                      onClick={handleRestart}
                      title={t.actions.restart}
                      aria-label={t.actions.restart}
                      className="min-h-[44px] min-w-[44px] rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-700 dark:text-slate-200 flex items-center justify-center transition-colors cursor-pointer"
                    >
                      <RotateCcw className="w-4 h-4" />
                    </button>
                    <button
                      type="button"
                      disabled={currentStep <= 0 || Boolean(activeAnim)}
                      onClick={handleStepBackward}
                      title={t.actions.prevMove}
                      aria-label={t.actions.prevMove}
                      className="min-h-[44px] min-w-[44px] rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 hover:bg-slate-100 dark:hover:bg-slate-800 disabled:opacity-40 text-slate-700 dark:text-slate-200 flex items-center justify-center transition-colors cursor-pointer disabled:cursor-not-allowed"
                    >
                      <ChevronLeft className="w-5 h-5" />
                    </button>
                    <button
                      type="button"
                      onClick={handleTogglePlay}
                      className="min-h-[46px] px-5 rounded-xl bg-blue-600 hover:bg-blue-700 text-white font-semibold text-sm flex items-center justify-center gap-2 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                    >
                      {isPlaying ? (
                        <>
                          <Pause className="w-4 h-4 fill-current" />
                          <span>{t.actions.pause}</span>
                        </>
                      ) : (
                        <>
                          <Play className="w-4 h-4 fill-current" />
                          <span>{t.actions.play}</span>
                        </>
                      )}
                    </button>
                    <button
                      type="button"
                      disabled={currentStep >= totalMoves || Boolean(activeAnim)}
                      onClick={handleStepForward}
                      title={t.actions.nextMove}
                      aria-label={t.actions.nextMove}
                      className="min-h-[44px] min-w-[44px] rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 hover:bg-slate-100 dark:hover:bg-slate-800 disabled:opacity-40 text-slate-700 dark:text-slate-200 flex items-center justify-center transition-colors cursor-pointer disabled:cursor-not-allowed"
                    >
                      <ChevronRight className="w-5 h-5" />
                    </button>
                  </div>

                  {/* Speed Slider (0.25x to 3.0x, >1.5x Pro / Rewarded) */}
                  <div className="md:col-span-4 space-y-1">
                    <div className="flex items-center justify-between text-xs">
                      <span className="font-medium text-slate-600 dark:text-slate-300 flex items-center gap-1.5">
                        <SlidersHorizontal className="w-3.5 h-3.5 text-slate-400" />
                        <span>{t.player.speedLabel}</span>
                      </span>
                      <span className="font-mono font-semibold tabular-nums text-blue-600 dark:text-blue-400">
                        {speedMultiplier.toFixed(2)}× · {effectiveMoveDurationMs}ms
                      </span>
                    </div>
                    <input
                      type="range"
                      min={APP_CONFIG.ANIMATION.MIN_SPEED}
                      max={APP_CONFIG.ANIMATION.MAX_SPEED}
                      step={APP_CONFIG.ANIMATION.SPEED_STEP}
                      value={speedMultiplier}
                      onChange={(e) => handleSpeedChange(parseFloat(e.target.value))}
                      aria-label={t.player.speedLabel}
                      className="w-full accent-blue-600 cursor-pointer"
                    />
                    <div className="flex items-center justify-between text-[10px] text-slate-400 dark:text-slate-500">
                      <span>0.25× ({t.player.slowHint})</span>
                      {!hasProAccess ? (
                        <button
                          type="button"
                          onClick={() => onRequestProFeature('speed')}
                          className="inline-flex items-center gap-1 text-amber-600 dark:text-amber-400 font-semibold hover:underline cursor-pointer"
                        >
                          <Lock className="w-2.5 h-2.5" />
                          <span>3.0× Pro</span>
                        </button>
                      ) : (
                        <span>3.0× ({t.player.fastHint})</span>
                      )}
                    </div>
                  </div>
                </div>

                {/* Row 2: Special 3D Cube Patterns (Pro / 1-Session Rewarded Unlock) */}
                <div className="pt-2.5 border-t border-slate-100 dark:border-slate-800/80 flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-1.5 text-[11px] font-semibold text-slate-600 dark:text-slate-300">
                    <Crown className="w-3.5 h-3.5 text-amber-500" />
                    <span>{f.patternsSectionTitle}</span>
                    {!hasProAccess && (
                      <span className="text-[10px] font-medium text-amber-600 dark:text-amber-400">
                        · {f.patternsLockedTag}
                      </span>
                    )}
                  </div>
                  <div className="flex flex-wrap items-center gap-1.5">
                    {(
                      [
                        { id: 'checkerboard', label: f.patternCheckerboard },
                        { id: 'cube_in_cube', label: f.patternCubeInCube },
                        { id: 'superflip', label: f.patternSuperflip },
                        { id: 'cross', label: f.patternCross },
                      ] as const
                    ).map((pat) => (
                      <button
                        key={pat.id}
                        type="button"
                        onClick={() => handleSelectPattern(pat.id)}
                        className="min-h-[32px] px-2.5 py-1 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 hover:bg-slate-100 dark:hover:bg-slate-800 text-[11px] font-semibold text-slate-700 dark:text-slate-200 flex items-center gap-1.5 transition-colors cursor-pointer"
                      >
                        {!hasProAccess && <Lock className="w-3 h-3 text-amber-500 shrink-0" />}
                        <span>{pat.label}</span>
                      </button>
                    ))}
                  </div>
                </div>

                {/* Row 3: Horizontal Interactive Timeline (LazyRow equivalent) */}
                <div className="pt-2.5 border-t border-slate-100 dark:border-slate-800/80">
                  <div className="flex items-center justify-between mb-2 text-[11px] text-slate-500 dark:text-slate-400">
                    <span className="font-medium">{t.player.timelineTitle}</span>
                    {solution.scrambleNotation && (
                      <span className="font-mono truncate max-w-[60%] hidden sm:inline">
                        {t.player.scrambleApplied}: {solution.scrambleNotation}
                      </span>
                    )}
                  </div>
                  <div dir="ltr" className="flex items-center gap-1.5 overflow-x-auto pb-1.5 timeline-scroll">
                    <button
                      type="button"
                      onClick={() => handleJumpToStep(0)}
                      className={`min-h-[36px] px-3 rounded-lg font-mono text-xs font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer border ${
                        currentStep === 0
                          ? 'bg-slate-900 dark:bg-white text-white dark:text-slate-900 border-transparent'
                          : 'bg-slate-50 dark:bg-slate-900 text-slate-600 dark:text-slate-300 border-slate-200 dark:border-slate-800 hover:border-slate-300'
                      }`}
                    >
                      0 · Start
                    </button>

                    {solution.moves.map((move, idx) => {
                      const stepNumber = idx + 1;
                      const isDone = stepNumber <= currentStep;
                      const isNext = idx === currentStep;
                      return (
                        <button
                          key={`${move.notation}-${idx}`}
                          ref={isNext ? activeStepBtnRef : undefined}
                          type="button"
                          onClick={() => handleJumpToStep(stepNumber)}
                          className={`min-h-[36px] px-3 rounded-lg font-mono text-xs font-semibold transition-all whitespace-nowrap shrink-0 cursor-pointer border flex items-center gap-1.5 ${
                            isNext
                              ? 'bg-blue-600 text-white border-blue-600 shadow-xs'
                              : isDone
                                ? 'bg-emerald-50 dark:bg-emerald-950/40 text-emerald-700 dark:text-emerald-300 border-emerald-200/80 dark:border-emerald-800/70'
                                : 'bg-white dark:bg-[#0B0E14] text-slate-700 dark:text-slate-300 border-slate-200 dark:border-slate-800 hover:border-slate-300 dark:hover:border-slate-700'
                          }`}
                        >
                          <span className="opacity-60 tabular-nums">{stepNumber}.</span>
                          <span>{move.notation}</span>
                        </button>
                      );
                    })}
                  </div>
                </div>
              </>
            )}
          </div>
        )}
      </div>
    </div>
  );
};
