import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  Box,
  Camera,
  Code2,
  Grid3X3,
  Loader2,
  Moon,
  Shuffle,
  Sun,
} from 'lucide-react';
import {
  APP_CONFIG,
  FaceCode,
  SOLVED_CUBE_STRING,
} from './config/appConfig';
import {
  ensureSolverReady,
  generateRandomScramble,
  solveCubeFacelets,
  SolveResult,
} from './engine/cubeSolver';
import { validateCubeState } from './engine/cubeValidator';
import { Language, TRANSLATIONS } from './i18n/translations';
import { CameraScannerScreen } from './components/CameraScannerScreen';
import { CubeValidationScreen } from './components/CubeValidationScreen';
import { SolutionPlayerScreen } from './components/SolutionPlayerScreen';
import { AndroidProjectScreen } from './components/AndroidProjectScreen';

type ActiveTab = 'scanner' | 'validation' | 'player' | 'android';

const INITIAL_SOLVED_FACELETS = SOLVED_CUBE_STRING.split('') as FaceCode[];

export default function App() {
  const [activeTab, setActiveTab] = useState<ActiveTab>('scanner');
  const [lang, setLang] = useState<Language>('fr');
  const [isDark, setIsDark] = useState<boolean>(true);

  const [facelets, setFacelets] = useState<FaceCode[]>(INITIAL_SOLVED_FACELETS);
  const [capturedFaces, setCapturedFaces] = useState<Record<FaceCode, boolean>>({
    U: false,
    R: false,
    F: false,
    D: false,
    L: false,
    B: false,
  });
  const [solution, setSolution] = useState<SolveResult | null>(null);
  const [isSolving, setIsSolving] = useState(false);

  // Reference valid scramble used when simulating faces one-by-one in Scanner
  const simulatedCubeRef = useRef<FaceCode[] | null>(null);

  const t = TRANSLATIONS[lang];

  // Sync Tailwind v4 dark class & HTML lang attribute
  useEffect(() => {
    document.documentElement.classList.toggle('dark', isDark);
  }, [isDark]);

  useEffect(() => {
    document.documentElement.lang = lang;
  }, [lang]);

  // Pre-warm Kociemba solver tables asynchronously after initial mount
  useEffect(() => {
    const id = window.setTimeout(() => {
      ensureSolverReady();
    }, 350);
    return () => window.clearTimeout(id);
  }, []);

  const validation = useMemo(() => validateCubeState(facelets), [facelets]);

  const handleFaceCaptured = useCallback((face: FaceCode, cells: FaceCode[]) => {
    const faceIdx = APP_CONFIG.FACE_ORDER.indexOf(face);
    if (faceIdx === -1) return;
    setFacelets((prev) => {
      const next = [...prev];
      for (let i = 0; i < APP_CONFIG.FACELETS_PER_FACE; i++) {
        next[faceIdx * 9 + i] = cells[i];
      }
      return next;
    });
    setCapturedFaces((prev) => ({ ...prev, [face]: true }));
  }, []);

  const handleSimulateFace = useCallback(
    (face: FaceCode) => {
      if (!simulatedCubeRef.current) {
        simulatedCubeRef.current = generateRandomScramble().facelets;
      }
      const faceIdx = APP_CONFIG.FACE_ORDER.indexOf(face);
      if (faceIdx === -1) return;
      const cells = simulatedCubeRef.current.slice(faceIdx * 9, faceIdx * 9 + 9);
      handleFaceCaptured(face, cells);
    },
    [handleFaceCaptured]
  );

  const handleUpdateFacelet = useCallback((index: number, color: FaceCode) => {
    setFacelets((prev) => {
      const next = [...prev];
      next[index] = color;
      return next;
    });
  }, []);

  const handleResetSolved = useCallback(() => {
    simulatedCubeRef.current = null;
    setFacelets([...INITIAL_SOLVED_FACELETS]);
    setSolution(null);
  }, []);

  const handleRandomScramble = useCallback(() => {
    const { facelets: scrambled } = generateRandomScramble();
    simulatedCubeRef.current = scrambled;
    setFacelets(scrambled);
    setCapturedFaces({ U: true, R: true, F: true, D: true, L: true, B: true });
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
      setFacelets(scrambled);
      setCapturedFaces({ U: true, R: true, F: true, D: true, L: true, B: true });
      const result = await solveCubeFacelets(scrambled, scrambleNotation);
      setSolution(result);
      setActiveTab('player');
    } finally {
      setIsSolving(false);
    }
  }, []);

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
        <div className="max-w-7xl mx-auto h-full px-4 sm:px-6 lg:px-8 flex items-center justify-between gap-8">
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

      {/* Compact Workspace Utility Bar (Language FR/EN & Theme Light/Dark) */}
      <div className="h-[52px] bg-[#F7F8FA] dark:bg-[#0B0E14] border-b border-slate-200/80 dark:border-slate-800/80">
        <div className="max-w-7xl mx-auto h-full px-4 sm:px-6 lg:px-8 flex items-center justify-between gap-4">
          <div className="flex items-center gap-2 text-xs text-slate-500 dark:text-slate-400 truncate">
            <span className="font-medium text-slate-700 dark:text-slate-300">
              Rubik’s Cube 3×3×3
            </span>
            <span aria-hidden="true">·</span>
            <span className="hidden sm:inline">CIELAB / Kociemba / WebGL 3D</span>
          </div>

          <div className="flex items-center gap-2.5 shrink-0">
            {/* Bilingual Toggle (FR / EN) */}
            <div className="inline-flex p-0.5 rounded-lg bg-slate-200/70 dark:bg-slate-800/90 border border-slate-200 dark:border-slate-700">
              <button
                type="button"
                onClick={() => setLang('fr')}
                className={`px-2.5 py-1 rounded-md text-xs font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                  lang === 'fr'
                    ? 'bg-white dark:bg-[#131822] text-slate-900 dark:text-white shadow-xs'
                    : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
                }`}
              >
                FR
              </button>
              <button
                type="button"
                onClick={() => setLang('en')}
                className={`px-2.5 py-1 rounded-md text-xs font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                  lang === 'en'
                    ? 'bg-white dark:bg-[#131822] text-slate-900 dark:text-white shadow-xs'
                    : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
                }`}
              >
                EN
              </button>
            </div>

            {/* Dynamic Light / Dark Theme Toggle */}
            <button
              type="button"
              onClick={() => setIsDark((d) => !d)}
              aria-label={isDark ? t.actions.themeLight : t.actions.themeDark}
              className="min-h-[32px] px-3 py-1 rounded-lg bg-white dark:bg-[#131822] border border-slate-200 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-800 text-slate-700 dark:text-slate-200 text-xs font-medium flex items-center gap-1.5 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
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
          </div>
        </div>
      </div>

      {/* Main Content Stage */}
      <main className="flex-1 pb-20 md:pb-0">
        {activeTab === 'scanner' && (
          <CameraScannerScreen
            lang={lang}
            facelets={facelets}
            capturedFaces={capturedFaces}
            onFaceCaptured={handleFaceCaptured}
            onLaunchDemo={handleLaunchDemoMode}
            onGoToValidation={() => setActiveTab('validation')}
            onSimulateFace={handleSimulateFace}
          />
        )}

        {activeTab === 'validation' && (
          <CubeValidationScreen
            lang={lang}
            facelets={facelets}
            validation={validation}
            isSolving={isSolving}
            onUpdateFacelet={handleUpdateFacelet}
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
