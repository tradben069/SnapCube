import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import type { User } from 'firebase/auth';
import {
  Box,
  Camera,
  Code2,
  Globe,
  Grid3X3,
  Loader2,
  LogIn,
  LogOut,
  Moon,
  Shuffle,
  Sun,
  UserRound,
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
  ensureSolverReady,
  generateRandomScramble,
  solveCubeFacelets,
  SolveResult,
} from './engine/cubeSolver';
import { rotateSingleFaceCW, validateCubeState } from './engine/cubeValidator';
import {
  isRtlLanguage,
  Language,
  SUPPORTED_LANGUAGES,
  TRANSLATIONS,
} from './i18n/translations';
import {
  ensureUserProfile,
  recordUserSolve,
  SavedSolveDoc,
  signInWithGoogle,
  signOutUser,
  subscribeAuth,
  subscribeRecentSolves,
  updateUserPreference,
  UserProfileDoc,
} from './services/firebase';
import { LoginScreen } from './components/LoginScreen';
import { CameraScannerScreen } from './components/CameraScannerScreen';
import { CubeValidationScreen } from './components/CubeValidationScreen';
import { SolutionPlayerScreen } from './components/SolutionPlayerScreen';
import { AndroidProjectScreen } from './components/AndroidProjectScreen';

type ActiveTab = 'scanner' | 'validation' | 'player' | 'android';

const INITIAL_SOLVED_FACELETS = SOLVED_CUBE_STRING.split('') as FaceCode[];

export default function App() {
  const [authReady, setAuthReady] = useState(false);
  const [user, setUser] = useState<User | null>(null);
  const [guestMode, setGuestMode] = useState(false);
  const [userProfile, setUserProfile] = useState<UserProfileDoc | null>(null);
  const [recentSolves, setRecentSolves] = useState<SavedSolveDoc[]>([]);

  const [activeTab, setActiveTab] = useState<ActiveTab>('scanner');
  const [lang, setLang] = useState<Language>('fr');
  const [isDark, setIsDark] = useState<boolean>(true);

  const [captureMethod, setCaptureMethod] = useState<'single_face' | 'three_faces'>('single_face');
  const [facelets, setFacelets] = useState<FaceCode[]>(INITIAL_SOLVED_FACELETS);
  const [capturedFaces, setCapturedFaces] = useState<FaceCode[]>([]);
  const [rawSamplesByFace, setRawSamplesByFace] = useState<Partial<Record<FaceCode, DetectedCell[]>>>({});
  const [cornerShots, setCornerShots] = useState<Partial<Record<number, CornerShotDetection>>>({});
  const [isCalibrated, setIsCalibrated] = useState(false);
  const [solution, setSolution] = useState<SolveResult | null>(null);
  const [isSolving, setIsSolving] = useState(false);

  const simulatedCubeRef = useRef<FaceCode[] | null>(null);
  const langRef = useRef(lang);
  const isDarkRef = useRef(isDark);
  langRef.current = lang;
  isDarkRef.current = isDark;

  const t = TRANSLATIONS[lang];

  // Sync Tailwind v4 dark class & HTML lang + dir (full Arabic RTL support)
  useEffect(() => {
    document.documentElement.classList.toggle('dark', isDark);
  }, [isDark]);

  useEffect(() => {
    document.documentElement.lang = lang;
    document.documentElement.dir = isRtlLanguage(lang) ? 'rtl' : 'ltr';
  }, [lang]);

  // Subscribe to Firebase Authentication state
  useEffect(() => {
    const unsub = subscribeAuth((firebaseUser) => {
      setUser(firebaseUser);
      setAuthReady(true);
    });
    return () => unsub();
  }, []);

  // Load/create user profile & recent solves when signed in
  useEffect(() => {
    if (!user) {
      setUserProfile(null);
      setRecentSolves([]);
      return;
    }

    let unsubSolves: (() => void) | null = null;
    let cancelled = false;

    void (async () => {
      try {
        const profile = await ensureUserProfile(
          user,
          langRef.current,
          isDarkRef.current ? 'dark' : 'light'
        );
        if (!cancelled && profile) {
          setUserProfile(profile);
          setLang(profile.language);
          setIsDark(profile.theme === 'dark');
          unsubSolves = subscribeRecentSolves(user, (items) => {
            if (!cancelled) setRecentSolves(items);
          });
        }
      } catch {
        // Error already logged cleanly by handleFirestoreError
      }
    })();

    return () => {
      cancelled = true;
      if (unsubSolves) unsubSolves();
    };
  }, [user]);

  // Pre-warm Kociemba solver tables asynchronously
  useEffect(() => {
    const id = window.setTimeout(() => {
      ensureSolverReady();
    }, 350);
    return () => window.clearTimeout(id);
  }, []);

  const validation = useMemo(() => validateCubeState(facelets), [facelets]);

  const handleSelectLang = useCallback(
    (nextLang: Language) => {
      setLang(nextLang);
      if (user) {
        void updateUserPreference(user, { language: nextLang }).catch(() => {});
      }
    },
    [user]
  );

  const handleToggleTheme = useCallback(() => {
    setIsDark((prev) => {
      const next = !prev;
      if (user) {
        void updateUserPreference(user, { theme: next ? 'dark' : 'light' }).catch(() => {});
      }
      return next;
    });
  }, [user]);

  const handleGoogleSignIn = useCallback(async () => {
    await signInWithGoogle();
    setGuestMode(false);
  }, []);

  const handleSignOut = useCallback(async () => {
    await signOutUser();
    setGuestMode(false);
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

      const hasAll6 = APP_CONFIG.FACE_ORDER.every((f) => Boolean(updatedRaw[f]));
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

  const persistSolveIfSignedIn = useCallback(
    (result: SolveResult) => {
      if (!user || result.moves.length === 0) return;
      const initialStr = result.initialState.join('');
      const movesStr = result.moves.map((m) => m.notation).join(' ');
      const count = userProfile?.solvesCount ?? recentSolves.length;
      void recordUserSolve(user, initialStr, movesStr, result.moves.length, count)
        .then(() => {
          setUserProfile((p) => (p ? { ...p, solvesCount: p.solvesCount + 1 } : p));
        })
        .catch(() => {});
    },
    [user, userProfile?.solvesCount, recentSolves.length]
  );

  const handleSolveCurrent = useCallback(async () => {
    if (!validation.isValid || validation.isSolved) return;
    setIsSolving(true);
    try {
      const result = await solveCubeFacelets(facelets);
      setSolution(result);
      setActiveTab('player');
      persistSolveIfSignedIn(result);
    } finally {
      setIsSolving(false);
    }
  }, [facelets, validation.isValid, validation.isSolved, persistSolveIfSignedIn]);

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
      persistSolveIfSignedIn(result);
    } finally {
      setIsSolving(false);
    }
  }, [persistSolveIfSignedIn]);

  // Brief loading state while Firebase Auth initializes
  if (!authReady) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-[#F7F8FA] dark:bg-[#0B0E14] text-slate-500 dark:text-slate-400">
        <Loader2 className="w-6 h-6 animate-spin text-blue-600" />
      </div>
    );
  }

  // Dedicated Login Screen on arrival until signed in or Guest selected
  if (!user && !guestMode) {
    return (
      <LoginScreen
        lang={lang}
        isDark={isDark}
        onSelectLang={handleSelectLang}
        onToggleTheme={handleToggleTheme}
        onGoogleSignIn={handleGoogleSignIn}
        onContinueGuest={() => setGuestMode(true)}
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

  const accountDisplayName =
    userProfile?.displayName ||
    user?.displayName ||
    user?.email?.split('@')[0] ||
    t.auth.guestBadge;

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

          {/* Zone 3: Single Primary Action CTA */}
          <button
            type="button"
            disabled={isSolving}
            onClick={handleLaunchDemoMode}
            className="min-h-[38px] px-4 py-2 rounded-xl bg-blue-600 hover:bg-blue-700 disabled:opacity-60 text-white text-xs font-semibold flex items-center gap-2 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            {isSolving ? (
              <Loader2 className="w-3.5 h-3.5 animate-spin" />
            ) : (
              <Shuffle className="w-3.5 h-3.5" />
            )}
            <span>{t.actions.demoMode}</span>
          </button>
        </div>
      </header>

      {/* Compact Workspace Utility Bar (Account + 5 Languages with Arabic RTL + Light/Dark Theme) */}
      <div className="min-h-[52px] py-1.5 bg-[#F7F8FA] dark:bg-[#0B0E14] border-b border-slate-200/80 dark:border-slate-800/80">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 flex flex-wrap items-center justify-between gap-2.5">
          {/* Account & Saved Solves Summary */}
          <div className="flex items-center gap-2 text-xs text-slate-600 dark:text-slate-300 min-w-0">
            <UserRound className="w-3.5 h-3.5 text-blue-600 dark:text-blue-400 shrink-0" />
            <span className="font-semibold truncate max-w-[140px] sm:max-w-[200px]">
              {accountDisplayName}
            </span>
            {user && (
              <>
                <span aria-hidden="true" className="text-slate-400">·</span>
                <span className="text-slate-500 dark:text-slate-400 tabular-nums hidden sm:inline">
                  {t.auth.savedSolves}: {userProfile?.solvesCount ?? recentSolves.length}
                </span>
              </>
            )}
            {user ? (
              <button
                type="button"
                onClick={handleSignOut}
                className="ms-1 px-2 py-1 rounded-lg border border-slate-200 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-800 text-[11px] font-medium text-slate-600 dark:text-slate-300 flex items-center gap-1 whitespace-nowrap shrink-0 cursor-pointer"
              >
                <LogOut className="w-3 h-3" />
                <span>{t.auth.signOut}</span>
              </button>
            ) : (
              <button
                type="button"
                onClick={() => setGuestMode(false)}
                className="ms-1 px-2.5 py-1 rounded-lg border border-blue-200 dark:border-blue-800 bg-blue-50 dark:bg-blue-950/40 hover:bg-blue-100 dark:hover:bg-blue-900/50 text-[11px] font-semibold text-blue-700 dark:text-blue-300 flex items-center gap-1 whitespace-nowrap shrink-0 cursor-pointer"
              >
                <LogIn className="w-3 h-3" />
                <span>{t.auth.switchAccount}</span>
              </button>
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
              className="min-h-[32px] px-2.5 py-1 rounded-lg bg-white dark:bg-[#131822] border border-slate-200 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-800 text-slate-700 dark:text-slate-200 text-xs font-medium flex items-center gap-1.5 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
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
            solution={solution}
            fallbackFacelets={facelets}
            onLaunchDemo={handleLaunchDemoMode}
            onGoToScanner={() => setActiveTab('scanner')}
          />
        )}

        {activeTab === 'android' && <AndroidProjectScreen lang={lang} />}
      </main>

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
    </div>
  );
}
