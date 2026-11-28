import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  Box,
  Camera,
  Check,
  Code2,
  Crown,
  Globe,
  Grid3X3,
  Loader2,
  Moon,
  Settings,
  Shuffle,
  Sun,
} from 'lucide-react';
import {
  APP_CONFIG,
  FaceCode,
  SOLVED_CUBE_STRING,
} from './config/appConfig';
import {
  classifyRgbColor,
  CornerShotDetection,
  DetectedCell,
  LabColor,
  reclassifyCubeFromCapturedCenters,
  reconstructCubeFromCornerShots,
} from './engine/colorDetector';
import {
  createSpecialPatternPlan,
  ensureSolverReady,
  generateRandomScramble,
  ProPatternId,
  solveCubeFacelets,
  SolveResult,
} from './engine/cubeSolver';
import { rotateSingleFaceCW, validateCubeState } from './engine/cubeValidator';
import {
  detectSystemLanguage,
  isRtlLanguage,
  Language,
  SUPPORTED_LANGUAGES,
  TRANSLATIONS,
} from './i18n/translations';
import { LanguageOnboardingScreen } from './components/LanguageOnboardingScreen';
import { ProFeatureReason, ProUpgradeModal } from './components/ProUpgradeModal';
import {
  AdaptiveBannerSlot,
  InterstitialAdModal,
  RewardedAdModal,
} from './components/AdMobPreviewLayer';
import { SettingsModal } from './components/SettingsModal';
import { CameraScannerScreen } from './components/CameraScannerScreen';
import { CubeValidationScreen } from './components/CubeValidationScreen';
import { SolutionPlayerScreen } from './components/SolutionPlayerScreen';
import { AndroidProjectScreen } from './components/AndroidProjectScreen';

type ActiveTab = 'scanner' | 'validation' | 'player' | 'android';

const LANG_ONBOARDED_KEY = 'cubix_lang_onboarded_v1';
const SAVED_LANG_KEY = 'cubix_lang_v1';
const PRO_LIFETIME_KEY = 'cubix_pro_version_lifetime_v1';
const INTERSTITIAL_MIN_SOLVES = 3;
const INTERSTITIAL_MIN_INTERVAL_MS = 180_000; // 3 minutes

function readStoredOnboarding(): { completed: boolean; initialLang: Language; detectedLang: Language } {
  const detectedLang = detectSystemLanguage();
  try {
    const completed = window.localStorage.getItem(LANG_ONBOARDED_KEY) === 'true';
    const saved = window.localStorage.getItem(SAVED_LANG_KEY) as Language | null;
    const validSaved =
      saved && SUPPORTED_LANGUAGES.some((l) => l.code === saved) ? saved : null;
    return {
      completed,
      initialLang: completed && validSaved ? validSaved : detectedLang,
      detectedLang,
    };
  } catch {
    return { completed: false, initialLang: detectedLang, detectedLang };
  }
}

function readStoredProStatus(): boolean {
  try {
    return window.localStorage.getItem(PRO_LIFETIME_KEY) === 'true';
  } catch {
    return false;
  }
}

const INITIAL_SOLVED_FACELETS = SOLVED_CUBE_STRING.split('') as FaceCode[];

export default function App() {
  const bootPrefs = useMemo(() => readStoredOnboarding(), []);

  // 1. Frictionless startup: Language selection on first launch ONLY -> direct access to main app
  const [languageOnboarded, setLanguageOnboarded] = useState<boolean>(bootPrefs.completed);
  const [lang, setLang] = useState<Language>(bootPrefs.initialLang);
  const [isDark, setIsDark] = useState<boolean>(true);

  // 2. Reactive Pro entitlement (synced with Play Store on Android, persisted locally on Web)
  const [isProUser, setIsProUser] = useState<boolean>(() => readStoredProStatus());
  const [sessionRewardUnlocked, setSessionRewardUnlocked] = useState<boolean>(false);

  // 3. Non-blocking on-demand Pro modal & AdMob preview overlays (strictly gated on !isProUser)
  const [proModalState, setProModalState] = useState<{
    open: boolean;
    reason: ProFeatureReason;
  }>({ open: false, reason: 'general' });
  const [showInterstitial, setShowInterstitial] = useState(false);
  const [showRewardedAd, setShowRewardedAd] = useState(false);
  const [rewardToast, setRewardToast] = useState<string | null>(null);
  const [settingsOpen, setSettingsOpen] = useState(false);

  // Frequency cap trackers for Interstitial Ad (max 1 every 3 completed solves OR 3 minutes)
  const completedSolvesCountRef = useRef(0);
  const lastInterstitialAtRef = useRef(0);

  const [activeTab, setActiveTab] = useState<ActiveTab>('scanner');
  const [captureMethod, setCaptureMethod] = useState<'single_face' | 'three_faces'>('single_face');
  const [facelets, setFacelets] = useState<FaceCode[]>(INITIAL_SOLVED_FACELETS);
  const [capturedFaces, setCapturedFaces] = useState<FaceCode[]>([]);
  const [rawSamplesByFace, setRawSamplesByFace] = useState<Partial<Record<FaceCode, DetectedCell[]>>>({});
  const [cornerShots, setCornerShots] = useState<Partial<Record<number, CornerShotDetection>>>({});
  const [isCalibrated, setIsCalibrated] = useState(false);
  const [solution, setSolution] = useState<SolveResult | null>(null);
  const [isSolving, setIsSolving] = useState(false);

  const simulatedCubeRef = useRef<FaceCode[] | null>(null);

  const t = TRANSLATIONS[lang];
  const f = t.freemium;

  // Sync Tailwind v4 dark class & HTML lang + dir (full Arabic RTL support)
  useEffect(() => {
    document.documentElement.classList.toggle('dark', isDark);
  }, [isDark]);

  useEffect(() => {
    document.documentElement.lang = lang;
    document.documentElement.dir = isRtlLanguage(lang) ? 'rtl' : 'ltr';
  }, [lang]);

  // Pre-warm Kociemba solver tables asynchronously
  useEffect(() => {
    const id = window.setTimeout(() => {
      ensureSolverReady();
    }, 350);
    return () => window.clearTimeout(id);
  }, []);

  const validation = useMemo(() => validateCubeState(facelets), [facelets]);

  const handleSelectLang = useCallback((nextLang: Language) => {
    setLang(nextLang);
    try {
      window.localStorage.setItem(SAVED_LANG_KEY, nextLang);
    } catch {
      // Ignore storage errors in private mode
    }
  }, []);

  const handleConfirmLanguageOnboarding = useCallback(() => {
    try {
      window.localStorage.setItem(LANG_ONBOARDED_KEY, 'true');
      window.localStorage.setItem(SAVED_LANG_KEY, lang);
    } catch {
      // Ignore storage errors
    }
    setLanguageOnboarded(true);
  }, [lang]);

  const handleResetLanguageOnboarding = useCallback(() => {
    try {
      window.localStorage.removeItem(LANG_ONBOARDED_KEY);
    } catch {
      // Ignore storage errors
    }
    setLanguageOnboarded(false);
  }, []);

  const handleToggleTheme = useCallback(() => {
    setIsDark((prev) => !prev);
  }, []);

  const openProModal = useCallback((reason: ProFeatureReason = 'general') => {
    setProModalState({ open: true, reason });
  }, []);

  const handlePurchasePro = useCallback(async () => {
    try {
      window.localStorage.setItem(PRO_LIFETIME_KEY, 'true');
    } catch {
      // Ignore storage errors
    }
    setIsProUser(true);
    setShowInterstitial(false);
    setShowRewardedAd(false);
  }, []);

  const handleRestorePurchases = useCallback(async (): Promise<boolean> => {
    const restored = readStoredProStatus();
    if (restored) {
      setIsProUser(true);
      setShowInterstitial(false);
      return true;
    }
    return false;
  }, []);

  const handleEarnedRewardedAd = useCallback(() => {
    setShowRewardedAd(false);
    setSessionRewardUnlocked(true);
    setRewardToast(TRANSLATIONS[lang].freemium.rewardedActiveToast);
    window.setTimeout(() => setRewardToast(null), 4000);
  }, [lang]);

  /**
   * Interstitial Ad strictly gated on !isProUser, ONLY after a complete solve finishes,
   * and capped to max 1 every 3 completed solves or 3 minutes. Never shown during scan.
   */
  const handleSolveCompleted = useCallback(() => {
    if (isProUser) return;
    completedSolvesCountRef.current += 1;
    const now = Date.now();
    const enoughSolves = completedSolvesCountRef.current >= INTERSTITIAL_MIN_SOLVES;
    const enoughTime =
      lastInterstitialAtRef.current === 0
        ? enoughSolves
        : now - lastInterstitialAtRef.current >= INTERSTITIAL_MIN_INTERVAL_MS;

    if (enoughSolves || enoughTime) {
      completedSolvesCountRef.current = 0;
      lastInterstitialAtRef.current = now;
      setShowInterstitial(true);
    }
  }, [isProUser]);

  const handleSelectSpecialPattern = useCallback((patternId: ProPatternId) => {
    const plan = createSpecialPatternPlan(patternId);
    setFacelets(plan.initialState);
    setSolution(plan);
    setActiveTab('player');
  }, []);

  const reconstructionMeta = useMemo(
    () => reconstructCubeFromCornerShots(cornerShots, INITIAL_SOLVED_FACELETS),
    [cornerShots]
  );

  const singleFaceCalibratedCenters = useMemo(() => {
    const centers: Partial<Record<FaceCode, LabColor>> = {};
    for (const face of APP_CONFIG.FACE_ORDER) {
      const cells = rawSamplesByFace[face];
      if (cells && cells[APP_CONFIG.CENTER_INDEX_IN_FACE]) {
        centers[face] = cells[APP_CONFIG.CENTER_INDEX_IN_FACE].lab;
      }
    }
    return centers;
  }, [rawSamplesByFace]);

  const handleFaceCaptured = useCallback(
    (face: FaceCode, colors: FaceCode[], samples?: DetectedCell[]) => {
      const storageIdx = APP_CONFIG.FACE_ORDER.indexOf(face);
      if (storageIdx === -1) return;

      const updatedRaw: Partial<Record<FaceCode, DetectedCell[]>> = samples
        ? { ...rawSamplesByFace, [face]: samples }
        : rawSamplesByFace;
      if (samples) {
        setRawSamplesByFace(updatedRaw);
      }

      const nextFacelets = [...facelets];
      for (let i = 0; i < 9; i++) {
        nextFacelets[storageIdx * 9 + i] =
          i === APP_CONFIG.CENTER_INDEX_IN_FACE ? face : colors[i];
      }

      const hasAll6 = APP_CONFIG.FACE_ORDER.every((fCode) => Boolean(updatedRaw[fCode]));
      if (hasAll6) {
        setFacelets(reclassifyCubeFromCapturedCenters(updatedRaw, nextFacelets));
        setIsCalibrated(true);
      } else {
        setFacelets(nextFacelets);
      }

      setCapturedFaces((prev) => (prev.includes(face) ? prev : [...prev, face]));
    },
    [facelets, rawSamplesByFace]
  );

  const handleSimulateSingleFace = useCallback(
    (face: FaceCode) => {
      if (!simulatedCubeRef.current) {
        simulatedCubeRef.current = generateRandomScramble().facelets;
      }
      const simCube = simulatedCubeRef.current;
      const storageIdx = APP_CONFIG.FACE_ORDER.indexOf(face);
      const slice = simCube.slice(storageIdx * 9, storageIdx * 9 + 9);
      const syntheticSamples = slice.map((code) => {
        const [r, g, b] = APP_CONFIG.COLORS[code].rgb;
        return classifyRgbColor(r, g, b);
      });
      handleFaceCaptured(face, slice, syntheticSamples);
    },
    [handleFaceCaptured]
  );

  const handleCornerShotCaptured = useCallback(
    (shotIndex: number, detection: CornerShotDetection) => {
      const updatedShots = { ...cornerShots, [shotIndex]: detection };
      setCornerShots(updatedShots);
      const recon = reconstructCubeFromCornerShots(updatedShots, facelets, validateCubeState);
      setFacelets(recon.facelets);
      const hasAll5 = APP_CONFIG.CORNER_SHOTS.every((s) => Boolean(updatedShots[s.index]));
      if (hasAll5) {
        setIsCalibrated(true);
      }
    },
    [cornerShots, facelets]
  );

  const handleRecalibrateCenters = useCallback(() => {
    if (captureMethod === 'three_faces' && Object.keys(cornerShots).length > 0) {
      const recon = reconstructCubeFromCornerShots(cornerShots, facelets, validateCubeState);
      setFacelets(recon.facelets);
      setIsCalibrated(true);
      return;
    }
    if (Object.keys(rawSamplesByFace).length > 0) {
      setFacelets(reclassifyCubeFromCapturedCenters(rawSamplesByFace, facelets));
      setIsCalibrated(true);
      return;
    }
    if (Object.keys(cornerShots).length > 0) {
      const recon = reconstructCubeFromCornerShots(cornerShots, facelets, validateCubeState);
      setFacelets(recon.facelets);
      setIsCalibrated(true);
    }
  }, [captureMethod, cornerShots, rawSamplesByFace, facelets]);

  const handleRotateFace = useCallback((faceIdx: number) => {
    setFacelets((prev) => rotateSingleFaceCW(prev, faceIdx));
  }, []);

  const handleSimulateCornerShot = useCallback(
    (shotIndex: number) => {
      if (!simulatedCubeRef.current) {
        simulatedCubeRef.current = generateRandomScramble().facelets;
      }
      const simCube = simulatedCubeRef.current;
      const cfg = APP_CONFIG.CORNER_SHOTS[shotIndex];
      if (!cfg) return;

      const sampleFace = (face: FaceCode, map: readonly number[]) => {
        const fi = APP_CONFIG.FACE_ORDER.indexOf(face);
        return map.map((canonicalLocal) => {
          const code = simCube[fi * 9 + canonicalLocal];
          const [r, g, b] = APP_CONFIG.COLORS[code].rgb;
          return classifyRgbColor(r, g, b);
        });
      };

      const syntheticShot: CornerShotDetection = {
        shotIndex,
        top: sampleFace(cfg.topFace, cfg.topMap),
        left: sampleFace(cfg.leftFace, cfg.leftMap),
        right: sampleFace(cfg.rightFace, cfg.rightMap),
        averageDeltaE: 0,
      };
      handleCornerShotCaptured(shotIndex, syntheticShot);
    },
    [handleCornerShotCaptured]
  );

  const handleUpdateFacelet = useCallback((index: number, color: FaceCode) => {
    setFacelets((prev) => {
      const next = [...prev];
      next[index] = color;
      return next;
    });
  }, []);

  const handleApplyFacelets = useCallback((nextFacelets: FaceCode[]) => {
    setFacelets([...nextFacelets]);
  }, []);

  const handleResetSolved = useCallback(() => {
    simulatedCubeRef.current = null;
    setCapturedFaces([]);
    setRawSamplesByFace({});
    setCornerShots({});
    setIsCalibrated(false);
    setFacelets([...INITIAL_SOLVED_FACELETS]);
    setSolution(null);
  }, []);

  const handleRandomScramble = useCallback(() => {
    const { facelets: scrambled } = generateRandomScramble();
    simulatedCubeRef.current = scrambled;
    setCapturedFaces([]);
    setRawSamplesByFace({});
    setCornerShots({});
    setIsCalibrated(false);
    setFacelets(scrambled);
    setSolution(null);
  }, []);

  const handleSolveCurrent = useCallback(async () => {
    if (!validation.isValid || validation.isSolved) return;
    setIsSolving(true);
    try {
      const result = await solveCubeFacelets(facelets);
      setSolution(result);
      setActiveTab('player');
    } finally {
      setIsSolving(false);
    }
  }, [facelets, validation.isValid, validation.isSolved]);

  const handleLaunchDemoMode = useCallback(async () => {
    setIsSolving(true);
    try {
      const { facelets: scrambled, scrambleNotation } = generateRandomScramble();
      simulatedCubeRef.current = scrambled;
      setCapturedFaces([]);
      setRawSamplesByFace({});
      setCornerShots({});
      setIsCalibrated(false);
      setFacelets(scrambled);
      const result = await solveCubeFacelets(scrambled, scrambleNotation);
      setSolution(result);
      setActiveTab('player');
    } finally {
      setIsSolving(false);
    }
  }, []);

  // First-launch Language Onboarding ONLY (zero login wall, direct redirect to Scanner/3D)
  if (!languageOnboarded) {
    return (
      <LanguageOnboardingScreen
        selectedLang={lang}
        detectedLang={bootPrefs.detectedLang}
        isDark={isDark}
        onSelectLang={handleSelectLang}
        onToggleTheme={handleToggleTheme}
        onConfirm={handleConfirmLanguageOnboarding}
      />
    );
  }

  const hasRawSamples =
    Object.keys(cornerShots).length > 0 || Object.keys(rawSamplesByFace).length > 0;

  const navItems: { id: ActiveTab; label: string; icon: typeof Camera }[] = [
    { id: 'scanner', label: t.nav.scanner, icon: Camera },
    { id: 'validation', label: t.nav.validation, icon: Grid3X3 },
    { id: 'player', label: t.nav.solver3d, icon: Box },
    { id: 'android', label: t.nav.android, icon: Code2 },
  ];

  return (
    <div className="min-h-screen flex flex-col bg-[#F7F8FA] dark:bg-[#0B0E14] text-[#0F172A] dark:text-[#F1F5F9] transition-colors">
      {/* Strict 3-Zone Top Navigation Bar */}
      <header className="sticky top-0 z-30 h-14 bg-white dark:bg-[#111620] border-b border-slate-200 dark:border-slate-800">
        <div className="max-w-7xl mx-auto h-full px-4 sm:px-6 lg:px-8 flex items-center justify-between gap-6">
          {/* Zone 1: Single-line Brand Wordmark */}
          <button
            type="button"
            onClick={() => setActiveTab('scanner')}
            className="font-display text-lg font-bold tracking-tight text-slate-900 dark:text-white whitespace-nowrap shrink-0 cursor-pointer"
          >
            {t.brand}
          </button>

          {/* Zone 2: 4 Concise Single-Line Navigation Links */}
          <nav className="hidden md:flex items-center gap-7 text-sm font-medium">
            {navItems.map((item) => {
              const active = activeTab === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => setActiveTab(item.id)}
                  className={`py-1 transition-colors whitespace-nowrap shrink-0 cursor-pointer border-b-2 ${
                    active
                      ? 'text-blue-600 dark:text-blue-400 border-blue-600 dark:border-blue-400 font-semibold'
                      : 'text-slate-600 dark:text-slate-400 border-transparent hover:text-slate-900 dark:hover:text-slate-100'
                  }`}
                >
                  {item.label}
                </button>
              );
            })}
          </nav>

          {/* Zone 3: Visible "Go Pro" Crown CTA (or Pro Active status) */}
          {!isProUser ? (
            <button
              type="button"
              onClick={() => openProModal('general')}
              className="min-h-[38px] px-4 py-2 rounded-xl bg-amber-500 hover:bg-amber-600 text-slate-950 text-xs font-bold flex items-center gap-1.5 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              <Crown className="w-3.5 h-3.5" />
              <span>{f.goProButton}</span>
            </button>
          ) : (
            <button
              type="button"
              onClick={() => openProModal('general')}
              className="min-h-[38px] px-3.5 py-2 rounded-xl bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 text-xs font-semibold flex items-center gap-1.5 whitespace-nowrap shrink-0 cursor-pointer"
            >
              <Crown className="w-3.5 h-3.5 text-amber-500" />
              <span>{f.proActiveBadge}</span>
            </button>
          )}
        </div>
      </header>

      {/* Compact Workspace Utility Bar (Demo Scramble, Settings + Restore, 5 Languages, Theme) */}
      <div className="min-h-[50px] py-1.5 bg-[#F7F8FA] dark:bg-[#0B0E14] border-b border-slate-200/80 dark:border-slate-800/80">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 flex flex-wrap items-center justify-between gap-2.5">
          <div className="flex items-center gap-2 text-xs min-w-0">
            <button
              type="button"
              disabled={isSolving}
              onClick={handleLaunchDemoMode}
              className="min-h-[34px] px-3 py-1 rounded-lg bg-blue-600 hover:bg-blue-700 disabled:opacity-60 text-white text-xs font-semibold flex items-center gap-1.5 whitespace-nowrap shrink-0 cursor-pointer"
            >
              {isSolving ? (
                <Loader2 className="w-3.5 h-3.5 animate-spin" />
              ) : (
                <Shuffle className="w-3.5 h-3.5" />
              )}
              <span>{t.actions.demoMode}</span>
            </button>

            <button
              type="button"
              onClick={() => setSettingsOpen(true)}
              className="min-h-[34px] px-2.5 py-1 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-[#131822] hover:bg-slate-50 dark:hover:bg-slate-800 text-xs font-semibold text-slate-700 dark:text-slate-200 flex items-center gap-1.5 whitespace-nowrap shrink-0 cursor-pointer"
            >
              <Settings className="w-3.5 h-3.5" />
              <span>{t.settings.title}</span>
            </button>

            {!isProUser && sessionRewardUnlocked && (
              <span className="hidden sm:inline-flex items-center gap-1 text-[11px] font-medium text-emerald-600 dark:text-emerald-400">
                <Check className="w-3.5 h-3.5" />
                <span>{f.sessionUnlockedLabel}</span>
              </span>
            )}
          </div>

          {/* 5-Language Switcher + Theme Toggle */}
          <div className="flex items-center gap-2 shrink-0 overflow-x-auto">
            <div className="inline-flex items-center p-0.5 rounded-lg bg-slate-200/70 dark:bg-slate-800/90 border border-slate-200 dark:border-slate-700">
              <Globe className="w-3.5 h-3.5 text-slate-500 dark:text-slate-400 mx-1.5 shrink-0 hidden sm:block" />
              {SUPPORTED_LANGUAGES.map((item) => (
                <button
                  key={item.code}
                  type="button"
                  onClick={() => handleSelectLang(item.code)}
                  className={`px-2 py-1 rounded-md text-[11px] font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                    lang === item.code
                      ? 'bg-white dark:bg-[#131822] text-slate-900 dark:text-white shadow-xs'
                      : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
                  }`}
                >
                  {item.nativeName}
                </button>
              ))}
            </div>

            <button
              type="button"
              onClick={handleToggleTheme}
              aria-label={isDark ? t.actions.themeLight : t.actions.themeDark}
              className="min-h-[34px] px-2.5 py-1 rounded-lg bg-white dark:bg-[#131822] border border-slate-200 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-800 text-slate-700 dark:text-slate-200 text-xs font-medium flex items-center gap-1.5 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              {isDark ? (
                <>
                  <Sun className="w-3.5 h-3.5 text-amber-400" />
                  <span className="hidden sm:inline">{t.actions.themeLight}</span>
                </>
              ) : (
                <>
                  <Moon className="w-3.5 h-3.5 text-slate-600" />
                  <span className="hidden sm:inline">{t.actions.themeDark}</span>
                </>
              )}
            </button>
          </div>
        </div>
      </div>

      {/* Temporary Rewarded Ad Session Toast */}
      {rewardToast && (
        <div className="bg-emerald-600 text-white text-xs font-semibold text-center py-2 px-4">
          {rewardToast}
        </div>
      )}

      {/* Main Content Stage */}
      <main className="flex-1 pb-20 md:pb-0">
        {activeTab === 'scanner' && (
          <CameraScannerScreen
            lang={lang}
            captureMethod={captureMethod}
            onChangeCaptureMethod={setCaptureMethod}
            facelets={facelets}
            capturedFaces={capturedFaces}
            singleFaceCalibratedCenters={singleFaceCalibratedCenters}
            onFaceCaptured={handleFaceCaptured}
            onSimulateSingleFace={handleSimulateSingleFace}
            cornerShots={cornerShots}
            faceObservationCounts={reconstructionMeta.faceObservationCounts}
            cornerCalibratedCenters={reconstructionMeta.calibratedCenters}
            consensusRate={reconstructionMeta.consensusRate}
            isCalibrated={isCalibrated}
            onCornerShotCaptured={handleCornerShotCaptured}
            onSimulateCornerShot={handleSimulateCornerShot}
            onLaunchDemo={handleLaunchDemoMode}
            onProceedToColorEditor={() => {
              if (captureMethod === 'three_faces' && Object.keys(cornerShots).length > 0) {
                const recon = reconstructCubeFromCornerShots(cornerShots, facelets, validateCubeState);
                setFacelets(recon.facelets);
              }
              setActiveTab('validation');
            }}
          />
        )}

        {activeTab === 'validation' && (
          <CubeValidationScreen
            lang={lang}
            facelets={facelets}
            validation={validation}
            isSolving={isSolving}
            hasRawSamples={hasRawSamples}
            onUpdateFacelet={handleUpdateFacelet}
            onApplyFacelets={handleApplyFacelets}
            onRotateFace={handleRotateFace}
            onRecalibrateCenters={handleRecalibrateCenters}
            onResetSolved={handleResetSolved}
            onScramble={handleRandomScramble}
            onSolve={handleSolveCurrent}
          />
        )}

        {activeTab === 'player' && (
          <SolutionPlayerScreen
            lang={lang}
            isDark={isDark}
            isProUser={isProUser}
            sessionRewardUnlocked={sessionRewardUnlocked}
            solution={solution}
            fallbackFacelets={facelets}
            onLaunchDemo={handleLaunchDemoMode}
            onGoToScanner={() => setActiveTab('scanner')}
            onLaunchPattern={handleSelectSpecialPattern}
            onRequestProFeature={(reason) => openProModal(reason)}
            onSolveCompleted={handleSolveCompleted}
          />
        )}

        {activeTab === 'android' && <AndroidProjectScreen lang={lang} />}
      </main>

      {/* Anchored AdMob Adaptive Banner (renders NOTHING when isProUser === true; never overlaps 3D cube or controls) */}
      <div className="mb-16 md:mb-0">
        <AdaptiveBannerSlot
          lang={lang}
          isProUser={isProUser}
          onOpenProModal={() => openProModal('general')}
        />
      </div>

      {/* Mobile One-Handed Bottom Tab Navigation */}
      <nav className="md:hidden fixed bottom-0 left-0 right-0 z-30 h-16 bg-white dark:bg-[#111620] border-t border-slate-200 dark:border-slate-800 grid grid-cols-4 items-center">
        {navItems.map((item) => {
          const Icon = item.icon;
          const active = activeTab === item.id;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => setActiveTab(item.id)}
              className={`h-full flex flex-col items-center justify-center gap-1 transition-colors cursor-pointer ${
                active
                  ? 'text-blue-600 dark:text-blue-400 font-semibold'
                  : 'text-slate-500 dark:text-slate-400'
              }`}
            >
              <Icon className="w-5 h-5" />
              <span className="text-[10px] leading-none whitespace-nowrap">{item.label}</span>
            </button>
          );
        })}
      </nav>

      {/* Non-blocking On-Demand "Version Pro" Modal */}
      {proModalState.open && (
        <ProUpgradeModal
          lang={lang}
          isProUser={isProUser}
          sessionRewardUnlocked={sessionRewardUnlocked}
          reason={proModalState.reason}
          onPurchasePro={handlePurchasePro}
          onRestorePurchases={handleRestorePurchases}
          onWatchRewardedAd={() => setShowRewardedAd(true)}
          onClose={() => setProModalState((s) => ({ ...s, open: false }))}
        />
      )}

      {/* Frequency-Capped Post-Solve Interstitial Ad Preview (only when !isProUser) */}
      {showInterstitial && !isProUser && (
        <InterstitialAdModal
          lang={lang}
          onDismiss={() => setShowInterstitial(false)}
          onOpenProModal={() => openProModal('general')}
        />
      )}

      {/* Rewarded Video Ad Preview (1-session Pro unlock) */}
      {showRewardedAd && !isProUser && (
        <RewardedAdModal
          lang={lang}
          onEarnedReward={handleEarnedRewardedAd}
          onCancel={() => setShowRewardedAd(false)}
        />
      )}

      {/* Settings Modal with Restore Purchases */}
      {settingsOpen && (
        <SettingsModal
          lang={lang}
          isDark={isDark}
          isProUser={isProUser}
          sessionRewardUnlocked={sessionRewardUnlocked}
          onSelectLang={handleSelectLang}
          onToggleTheme={handleToggleTheme}
          onOpenProModal={() => openProModal('general')}
          onRestorePurchases={handleRestorePurchases}
          onResetLanguageOnboarding={handleResetLanguageOnboarding}
          onClose={() => setSettingsOpen(false)}
        />
      )}
    </div>
  );
}
