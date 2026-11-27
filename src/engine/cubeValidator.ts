import { APP_CONFIG, FaceCode } from '../config/appConfig';

export interface ColorCountDelta {
  code: FaceCode;
  count: number;
  diff: number; // +N too many, -N missing
}

export interface ValidationIssue {
  kind:
    | 'color_counts'
    | 'duplicate_centers'
    | 'invalid_corner'
    | 'corner_twist'
    | 'invalid_edge'
    | 'edge_flip'
    | 'permutation_parity';
  indices: number[];
  colors?: FaceCode[];
  slotLabel?: string;
}

export interface CubeValidationResult {
  isValid: boolean;
  isSolved: boolean;
  countsOk: boolean;
  centersOk: boolean;
  cornersOk: boolean;
  edgesOk: boolean;
  parityOk: boolean;
  colorCounts: Record<FaceCode, number>;
  colorDeltas: ColorCountDelta[];
  faultyIndices: number[];
  issues: ValidationIssue[];
  normalizedState: string | null;
}

const CORNER_FACELETS: readonly [number, number, number][] = [
  [8, 9, 20],
  [6, 18, 38],
  [0, 36, 47],
  [2, 45, 11],
  [29, 26, 15],
  [27, 44, 24],
  [33, 53, 42],
  [35, 17, 51],
];

const CORNER_SLOT_LABELS = [
  'U-R-F',
  'U-F-L',
  'U-L-B',
  'U-B-R',
  'D-F-R',
  'D-L-F',
  'D-B-L',
  'D-R-B',
] as const;

const CORNER_COLORS: readonly [FaceCode, FaceCode, FaceCode][] = [
  ['U', 'R', 'F'],
  ['U', 'F', 'L'],
  ['U', 'L', 'B'],
  ['U', 'B', 'R'],
  ['D', 'F', 'R'],
  ['D', 'L', 'F'],
  ['D', 'B', 'L'],
  ['D', 'R', 'B'],
];

const EDGE_FACELETS: readonly [number, number][] = [
  [5, 10],
  [7, 19],
  [3, 37],
  [1, 46],
  [32, 16],
  [28, 25],
  [30, 43],
  [34, 52],
  [23, 12],
  [21, 41],
  [50, 39],
  [48, 14],
];

const EDGE_SLOT_LABELS = [
  'U-R',
  'U-F',
  'U-L',
  'U-B',
  'D-R',
  'D-F',
  'D-L',
  'D-B',
  'F-R',
  'F-L',
  'B-L',
  'B-R',
] as const;

const EDGE_COLORS: readonly [FaceCode, FaceCode][] = [
  ['U', 'R'],
  ['U', 'F'],
  ['U', 'L'],
  ['U', 'B'],
  ['D', 'R'],
  ['D', 'F'],
  ['D', 'L'],
  ['D', 'B'],
  ['F', 'R'],
  ['F', 'L'],
  ['B', 'L'],
  ['B', 'R'],
];

function computePermutationParity(perm: number[]): number {
  let inversions = 0;
  for (let i = 0; i < perm.length; i++) {
    for (let j = i + 1; j < perm.length; j++) {
      if (perm[i] > perm[j]) inversions++;
    }
  }
  return inversions % 2;
}

/**
 * Rotate a single 3x3 face 90° clockwise in place (useful if user scanned a face rotated).
 */
export function rotateSingleFaceCW(facelets: FaceCode[], faceIdx: number): FaceCode[] {
  const next = [...facelets];
  const base = faceIdx * 9;
  const map = [6, 3, 0, 7, 4, 1, 8, 5, 2];
  for (let i = 0; i < 9; i++) {
    next[base + i] = facelets[base + map[i]];
  }
  return next;
}

/**
 * Full mathematical Rubik's Cube integrity validator with pinpoint diagnostics
 * highlighting the exact faulty stickers, color imbalances, and parity violations.
 */
export function validateCubeState(facelets: FaceCode[]): CubeValidationResult {
  const colorCounts: Record<FaceCode, number> = {
    U: 0,
    R: 0,
    F: 0,
    D: 0,
    L: 0,
    B: 0,
  };

  for (const c of facelets) {
    if (c in colorCounts) colorCounts[c]++;
  }

  const colorDeltas: ColorCountDelta[] = APP_CONFIG.FACE_ORDER.map((code) => ({
    code,
    count: colorCounts[code],
    diff: colorCounts[code] - APP_CONFIG.FACELETS_PER_FACE,
  })).filter((d) => d.diff !== 0);

  const countsOk =
    facelets.length === APP_CONFIG.TOTAL_FACELETS && colorDeltas.length === 0;

  const centerIndices = APP_CONFIG.FACE_ORDER.map(
    (_, faceIdx) => faceIdx * 9 + APP_CONFIG.CENTER_INDEX_IN_FACE
  );
  const centerColors = centerIndices.map((idx) => facelets[idx]);
  const centersOk = new Set(centerColors).size === APP_CONFIG.FACE_COUNT;

  const issues: ValidationIssue[] = [];
  const faultySet = new Set<number>();

  if (!countsOk) {
    issues.push({
      kind: 'color_counts',
      indices: [],
      colors: colorDeltas.map((d) => d.code),
    });
  }

  if (!centersOk) {
    // Highlight duplicate center stickers
    const seen = new Map<FaceCode, number[]>();
    centerIndices.forEach((idx) => {
      const col = facelets[idx];
      const list = seen.get(col) ?? [];
      list.push(idx);
      seen.set(col, list);
    });
    const dupIdx: number[] = [];
    seen.forEach((list) => {
      if (list.length > 1) list.forEach((i) => { dupIdx.push(i); faultySet.add(i); });
    });
    issues.push({ kind: 'duplicate_centers', indices: dupIdx });
  }

  if (!countsOk || !centersOk) {
    return {
      isValid: false,
      isSolved: false,
      countsOk,
      centersOk,
      cornersOk: false,
      edgesOk: false,
      parityOk: false,
      colorCounts,
      colorDeltas,
      faultyIndices: Array.from(faultySet),
      issues,
      normalizedState: null,
    };
  }

  const colorToCanonical = new Map<FaceCode, FaceCode>();
  APP_CONFIG.FACE_ORDER.forEach((faceLetter, idx) => {
    colorToCanonical.set(centerColors[idx], faceLetter);
  });

  const canonical = facelets.map((c) => colorToCanonical.get(c)!);
  const normalizedState = canonical.join('');
  const isSolved = APP_CONFIG.FACE_ORDER.every((face, faceIdx) =>
    canonical.slice(faceIdx * 9, faceIdx * 9 + 9).every((c) => c === face)
  );

  // Validate 8 corners & corner twist parity (mod 3)
  const cornerPerm: number[] = [];
  const seenCorners = new Map<number, number>();
  let cornerTwistSum = 0;
  let allCornersExist = true;

  for (let i = 0; i < 8; i++) {
    const [i0, i1, i2] = CORNER_FACELETS[i];
    const cols: [FaceCode, FaceCode, FaceCode] = [canonical[i0], canonical[i1], canonical[i2]];

    let ori = -1;
    for (let o = 0; o < 3; o++) {
      if (cols[o] === 'U' || cols[o] === 'D') {
        ori = o;
        break;
      }
    }

    let foundCorner = -1;
    if (ori !== -1) {
      const col0 = cols[ori];
      const col1 = cols[(ori + 1) % 3];
      const col2 = cols[(ori + 2) % 3];
      for (let c = 0; c < 8; c++) {
        const ref = CORNER_COLORS[c];
        if (ref[0] === col0 && ref[1] === col1 && ref[2] === col2) {
          foundCorner = c;
          break;
        }
      }
    }

    if (foundCorner === -1 || seenCorners.has(foundCorner)) {
      allCornersExist = false;
      [i0, i1, i2].forEach((idx) => faultySet.add(idx));
      issues.push({
        kind: 'invalid_corner',
        indices: [i0, i1, i2],
        colors: [facelets[i0], facelets[i1], facelets[i2]],
        slotLabel: CORNER_SLOT_LABELS[i],
      });
    } else {
      seenCorners.set(foundCorner, i);
      cornerPerm.push(foundCorner);
      cornerTwistSum += ori;
    }
  }

  const cornersOk = allCornersExist && cornerTwistSum % 3 === 0;
  if (allCornersExist && cornerTwistSum % 3 !== 0) {
    issues.push({ kind: 'corner_twist', indices: [] });
  }

  // Validate 12 edges & edge flip parity (mod 2)
  const edgePerm: number[] = [];
  const seenEdges = new Map<number, number>();
  let edgeFlipSum = 0;
  let allEdgesExist = true;

  for (let i = 0; i < 12; i++) {
    const [i0, i1] = EDGE_FACELETS[i];
    const c0 = canonical[i0];
    const c1 = canonical[i1];

    let foundEdge = -1;
    let flip = 0;
    for (let e = 0; e < 12; e++) {
      const [r0, r1] = EDGE_COLORS[e];
      if (c0 === r0 && c1 === r1) {
        foundEdge = e;
        flip = 0;
        break;
      }
      if (c0 === r1 && c1 === r0) {
        foundEdge = e;
        flip = 1;
        break;
      }
    }

    if (foundEdge === -1 || seenEdges.has(foundEdge)) {
      allEdgesExist = false;
      [i0, i1].forEach((idx) => faultySet.add(idx));
      issues.push({
        kind: 'invalid_edge',
        indices: [i0, i1],
        colors: [facelets[i0], facelets[i1]],
        slotLabel: EDGE_SLOT_LABELS[i],
      });
    } else {
      seenEdges.set(foundEdge, i);
      edgePerm.push(foundEdge);
      edgeFlipSum += flip;
    }
  }

  const edgesOk = allEdgesExist && edgeFlipSum % 2 === 0;
  if (allEdgesExist && edgeFlipSum % 2 !== 0) {
    issues.push({ kind: 'edge_flip', indices: [] });
  }

  const parityOk =
    allCornersExist &&
    allEdgesExist &&
    computePermutationParity(cornerPerm) === computePermutationParity(edgePerm);

  if (allCornersExist && allEdgesExist && !parityOk) {
    issues.push({ kind: 'permutation_parity', indices: [] });
  }

  return {
    isValid: countsOk && centersOk && cornersOk && edgesOk && parityOk,
    isSolved,
    countsOk,
    centersOk,
    cornersOk,
    edgesOk,
    parityOk,
    colorCounts,
    colorDeltas,
    faultyIndices: Array.from(faultySet),
    issues,
    normalizedState,
  };
}
