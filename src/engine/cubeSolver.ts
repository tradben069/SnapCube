import Cube from 'cubejs';
import { APP_CONFIG, FaceCode, SOLVED_CUBE_STRING } from '../config/appConfig';

export type MoveDirection = 'CW' | 'CCW' | 'DOUBLE';

export interface SolutionMove {
  index: number;
  notation: string; // e.g. "R'", "U2", "F"
  face: FaceCode;
  direction: MoveDirection;
  angleDeg: number; // +90, -90, or 180
  descriptionFr: string;
  descriptionEn: string;
}

export interface SolveResult {
  initialState: FaceCode[];
  moves: SolutionMove[];
  statesByStep: FaceCode[][]; // length = moves.length + 1 (step 0 = initial, step N = solved)
  scrambleNotation?: string;
}

let solverInitialized = false;
let solverInitPromise: Promise<void> | null = null;

/**
 * Lazily initialize Kociemba two-phase pruning tables without blocking UI render.
 */
export function ensureSolverReady(): Promise<void> {
  if (solverInitialized) return Promise.resolve();
  if (!solverInitPromise) {
    solverInitPromise = new Promise((resolve) => {
      setTimeout(() => {
        Cube.initSolver();
        solverInitialized = true;
        resolve();
      }, 24);
    });
  }
  return solverInitPromise;
}

export function isSolverReady(): boolean {
  return solverInitialized;
}

const FACE_NAMES: Record<FaceCode, Record<'fr' | 'en' | 'ar' | 'es' | 'de', string>> = {
  U: { fr: 'Blanche (Haut)', en: 'White (Top)', ar: 'الوجه الأبيض (العلوي)', es: 'Blanca (Superior)', de: 'Weiße Seite (Oben)' },
  R: { fr: 'Rouge (Droite)', en: 'Red (Right)', ar: 'الوجه الأحمر (الأيمن)', es: 'Roja (Derecha)', de: 'Rote Seite (Rechts)' },
  F: { fr: 'Verte (Avant)', en: 'Green (Front)', ar: 'الوجه الأخضر (الأمامي)', es: 'Verde (Frontal)', de: 'Grüne Seite (Vorne)' },
  D: { fr: 'Jaune (Bas)', en: 'Yellow (Bottom)', ar: 'الوجه الأصفر (السفلي)', es: 'Amarilla (Inferior)', de: 'Gelbe Seite (Unten)' },
  L: { fr: 'Orange (Gauche)', en: 'Orange (Left)', ar: 'الوجه البرتقالي (الأيسر)', es: 'Naranja (Izquierda)', de: 'Orangene Seite (Links)' },
  B: { fr: 'Bleue (Arrière)', en: 'Blue (Back)', ar: 'الوجه الأزرق (الخلفي)', es: 'Azul (Trasera)', de: 'Blaue Seite (Hinten)' },
};

export function getMoveDescription(
  move: SolutionMove,
  lang: 'fr' | 'en' | 'ar' | 'es' | 'de'
): string {
  const faceName = FACE_NAMES[move.face][lang];
  if (lang === 'fr') {
    const dir =
      move.direction === 'CW'
        ? 'de 90° sens horaire'
        : move.direction === 'CCW'
          ? 'de 90° sens antihoraire'
          : 'd’un demi-tour (180°)';
    return `Tourner la face ${faceName} ${dir}`;
  }
  if (lang === 'ar') {
    const dir =
      move.direction === 'CW'
        ? '90° باتجاه عقارب الساعة'
        : move.direction === 'CCW'
          ? '90° عكس عقارب الساعة'
          : '180° (نصف دورة)';
    return `أدر ${faceName} ${dir}`;
  }
  if (lang === 'es') {
    const dir =
      move.direction === 'CW'
        ? '90° en sentido horario'
        : move.direction === 'CCW'
          ? '90° en sentido antihorario'
          : '180° (media vuelta)';
    return `Girar la cara ${faceName} ${dir}`;
  }
  if (lang === 'de') {
    const dir =
      move.direction === 'CW'
        ? '90° im Uhrzeigersinn'
        : move.direction === 'CCW'
          ? '90° gegen den Uhrzeigersinn'
          : 'um 180°';
    return `${faceName} ${dir} drehen`;
  }
  const dir =
    move.direction === 'CW'
      ? '90° clockwise'
      : move.direction === 'CCW'
        ? '90° counter-clockwise'
        : '180° half-turn';
  return `Rotate ${faceName} face ${dir}`;
}

export function parseMoveNotation(notation: string, index: number): SolutionMove {
  const face = notation[0] as FaceCode;
  const modifier = notation.slice(1);
  let direction: MoveDirection = 'CW';
  let angleDeg = 90;

  if (modifier === "'") {
    direction = 'CCW';
    angleDeg = -90;
  } else if (modifier === '2') {
    direction = 'DOUBLE';
    angleDeg = 180;
  }

  const base: SolutionMove = {
    index,
    notation,
    face,
    direction,
    angleDeg,
    descriptionFr: '',
    descriptionEn: '',
  };
  base.descriptionFr = getMoveDescription(base, 'fr');
  base.descriptionEn = getMoveDescription(base, 'en');
  return base;
}

/**
 * Apply a single Singmaster move to a 54-char facelet array using cubejs's exact permutation table.
 */
export function applyMoveToFacelets(facelets: FaceCode[], notation: string): FaceCode[] {
  const cube = Cube.fromString(facelets.join(''));
  cube.move(notation);
  return cube.asString().split('') as FaceCode[];
}

/**
 * Remap a physical cube with arbitrary center orientation back and forth so
 * cubejs solves in canonical U/R/F/D/L/B space while preserving the user's exact scanned colors.
 */
function buildCenterMaps(facelets: FaceCode[]) {
  const canonicalToPhysical = new Map<FaceCode, FaceCode>();
  const physicalToCanonical = new Map<FaceCode, FaceCode>();

  APP_CONFIG.FACE_ORDER.forEach((faceLetter, idx) => {
    const centerColor = facelets[idx * 9 + 4];
    canonicalToPhysical.set(faceLetter, centerColor);
    physicalToCanonical.set(centerColor, faceLetter);
  });

  return { canonicalToPhysical, physicalToCanonical };
}

/**
 * Solve any mathematically valid 54-facelet Rubik's Cube via Kociemba's two-phase algorithm.
 */
export async function solveCubeFacelets(
  facelets: FaceCode[],
  scrambleNotation?: string
): Promise<SolveResult> {
  await ensureSolverReady();

  const { canonicalToPhysical, physicalToCanonical } = buildCenterMaps(facelets);
  const canonicalStr = facelets.map((c) => physicalToCanonical.get(c) ?? c).join('');

  if (canonicalStr === SOLVED_CUBE_STRING) {
    return {
      initialState: [...facelets],
      moves: [],
      statesByStep: [[...facelets]],
      scrambleNotation,
    };
  }

  const cube = Cube.fromString(canonicalStr);
  const rawSolution = cube.solve().trim();
  const tokens = rawSolution.length > 0 ? rawSolution.split(/\s+/) : [];
  const moves = tokens.map((tok, i) => parseMoveNotation(tok, i));

  // Precompute every intermediate 54-facelet state for instant timeline scrubbing & 3D sync
  const statesByStep: FaceCode[][] = [[...facelets]];
  const simCube = Cube.fromString(canonicalStr);

  for (const m of moves) {
    simCube.move(m.notation);
    const physicalNext = simCube
      .asString()
      .split('')
      .map((c) => canonicalToPhysical.get(c as FaceCode) ?? (c as FaceCode));
    statesByStep.push(physicalNext);
  }

  return {
    initialState: [...facelets],
    moves,
    statesByStep,
    scrambleNotation,
  };
}

/**
 * Generate a clean WCA-style random scramble string (no consecutive same-face or redundant opposite-face repeats).
 */
export function generateRandomScramble(length = APP_CONFIG.ANIMATION.DEMO_SCRAMBLE_LENGTH): {
  facelets: FaceCode[];
  scrambleNotation: string;
} {
  const faces = APP_CONFIG.FACE_ORDER;
  const modifiers = ['', "'", '2'];
  const oppositeAxis: Record<FaceCode, number> = {
    U: 0,
    D: 0,
    R: 1,
    L: 1,
    F: 2,
    B: 2,
  };

  const tokens: string[] = [];
  let prevFace: FaceCode | null = null;
  let prevPrevFace: FaceCode | null = null;

  while (tokens.length < length) {
    const face = faces[Math.floor(Math.random() * faces.length)];
    if (face === prevFace) continue;
    if (
      prevFace &&
      prevPrevFace &&
      oppositeAxis[face] === oppositeAxis[prevFace] &&
      face === prevPrevFace
    ) {
      continue;
    }
    const mod = modifiers[Math.floor(Math.random() * modifiers.length)];
    tokens.push(`${face}${mod}`);
    prevPrevFace = prevFace;
    prevFace = face;
  }

  const scrambleNotation = tokens.join(' ');
  const cube = new Cube();
  cube.move(scrambleNotation);

  return {
    facelets: cube.asString().split('') as FaceCode[],
    scrambleNotation,
  };
}

export type ProPatternId = 'checkerboard' | 'cube_in_cube' | 'superflip' | 'cross';

const PRO_PATTERN_ALGORITHMS: Record<ProPatternId, string> = {
  checkerboard: 'U2 D2 R2 L2 F2 B2',
  cube_in_cube: "F L F U' R U F2 L2 U' L' B D' B' L2 U",
  superflip: "U R2 F B R B2 R U2 L B2 R U' D' R2 F R' L B2 U2 F2",
  cross: "U F B' L2 U2 L2 F' B U2 L2 U",
};

/**
 * Builds a step-by-step animated 3D plan starting from a solved cube into an iconic Rubik's pattern.
 */
export function createSpecialPatternPlan(patternId: ProPatternId): SolveResult {
  const alg = PRO_PATTERN_ALGORITHMS[patternId];
  const tokens = alg.split(/\s+/);
  const moves = tokens.map((tok, i) => parseMoveNotation(tok, i));
  const simCube = new Cube();
  const initialState = simCube.asString().split('') as FaceCode[];
  const statesByStep: FaceCode[][] = [initialState];

  for (const m of moves) {
    simCube.move(m.notation);
    statesByStep.push(simCube.asString().split('') as FaceCode[]);
  }

  return {
    initialState,
    moves,
    statesByStep,
    scrambleNotation: alg,
  };
}

