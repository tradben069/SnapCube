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

const FACE_NAMES: Record<FaceCode, { fr: string; en: string }> = {
  U: { fr: 'Haut (U)', en: 'Up (U)' },
  R: { fr: 'Droite (R)', en: 'Right (R)' },
  F: { fr: 'Avant (F)', en: 'Front (F)' },
  D: { fr: 'Bas (D)', en: 'Down (D)' },
  L: { fr: 'Gauche (L)', en: 'Left (L)' },
  B: { fr: 'Arrière (B)', en: 'Back (B)' },
};

export function parseMoveNotation(notation: string, index: number): SolutionMove {
  const face = notation[0] as FaceCode;
  const modifier = notation.slice(1);
  let direction: MoveDirection = 'CW';
  let angleDeg = 90;
  let dirFr = 'de 90° sens horaire';
  let dirEn = '90° clockwise';

  if (modifier === "'") {
    direction = 'CCW';
    angleDeg = -90;
    dirFr = 'de 90° sens antihoraire';
    dirEn = '90° counter-clockwise';
  } else if (modifier === '2') {
    direction = 'DOUBLE';
    angleDeg = 180;
    dirFr = 'd’un demi-tour (180°)';
    dirEn = '180° half-turn';
  }

  return {
    index,
    notation,
    face,
    direction,
    angleDeg,
    descriptionFr: `Tourner la face ${FACE_NAMES[face].fr} ${dirFr}`,
    descriptionEn: `Rotate ${FACE_NAMES[face].en} face ${dirEn}`,
  };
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
