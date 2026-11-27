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
      if (foundCorner !== -1 && seenCorners.has(foundCorner)) {
        const prevSlot = seenCorners.get(foundCorner)!;
        CORNER_FACELETS[prevSlot].forEach((idx) => faultySet.add(idx));
      }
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
      if (foundEdge !== -1 && seenEdges.has(foundEdge)) {
        const prevSlot = seenEdges.get(foundEdge)!;
        EDGE_FACELETS[prevSlot].forEach((idx) => faultySet.add(idx));
      }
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

export type OrientationFixMode = 'rotations' | 'swap_lr' | 'mirror';

export interface FaceRotationFix {
  rotationsByFace: number[]; // quarter turns CW (0..3) for U, R, F, D, L, B
  rotatedFacelets: FaceCode[];
  totalFacesRotated: number;
  mode: OrientationFixMode;
}

export interface SingleStickerFix {
  idx: number;
  face: FaceCode;
  row: number; // 1..3
  col: number; // 1..3
  fromColor: FaceCode;
  toColor: FaceCode;
  score: number;
}

export interface StickerSwapSuggestion {
  idxA: number;
  idxB: number;
  faceA: FaceCode;
  rowA: number; // 1..3
  colA: number; // 1..3
  faceB: FaceCode;
  rowB: number; // 1..3
  colB: number; // 1..3
  colorA: FaceCode;
  colorB: FaceCode;
  sameFace: boolean;
  score: number;
}

function mirrorSingleFaceH(slice: FaceCode[]): FaceCode[] {
  return [
    slice[2], slice[1], slice[0],
    slice[5], slice[4], slice[3],
    slice[8], slice[7], slice[6],
  ];
}

/**
 * Allocation-light mathematical validity check used inside 4096-orientation search loops.
 * Assumes `facelets` already has 9 of each color and 6 unique centers.
 */
function isMathematicallyValidFast(
  facelets: FaceCode[],
  colorToCanonical: Record<FaceCode, FaceCode>
): boolean {
  let seenCornerMask = 0;
  let twistSum = 0;
  const cornerPerm = [0, 0, 0, 0, 0, 0, 0, 0];

  for (let i = 0; i < 8; i++) {
    const f = CORNER_FACELETS[i];
    const c0 = colorToCanonical[facelets[f[0]]];
    const c1 = colorToCanonical[facelets[f[1]]];
    const c2 = colorToCanonical[facelets[f[2]]];
    let ori = -1;
    let a: FaceCode = c0;
    let b: FaceCode = c1;
    let d: FaceCode = c2;
    if (c0 === 'U' || c0 === 'D') {
      ori = 0;
    } else if (c1 === 'U' || c1 === 'D') {
      ori = 1;
      a = c1; b = c2; d = c0;
    } else if (c2 === 'U' || c2 === 'D') {
      ori = 2;
      a = c2; b = c0; d = c1;
    } else {
      return false;
    }

    let found = -1;
    for (let c = 0; c < 8; c++) {
      const ref = CORNER_COLORS[c];
      if (ref[0] === a && ref[1] === b && ref[2] === d) {
        found = c;
        break;
      }
    }
    if (found === -1 || (seenCornerMask & (1 << found)) !== 0) return false;
    seenCornerMask |= 1 << found;
    cornerPerm[i] = found;
    twistSum += ori;
  }
  if (twistSum % 3 !== 0) return false;

  let seenEdgeMask = 0;
  let flipSum = 0;
  const edgePerm = [0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0];
  for (let i = 0; i < 12; i++) {
    const f = EDGE_FACELETS[i];
    const c0 = colorToCanonical[facelets[f[0]]];
    const c1 = colorToCanonical[facelets[f[1]]];
    let found = -1;
    let flip = 0;
    for (let e = 0; e < 12; e++) {
      const ref = EDGE_COLORS[e];
      if (ref[0] === c0 && ref[1] === c1) {
        found = e; flip = 0; break;
      }
      if (ref[0] === c1 && ref[1] === c0) {
        found = e; flip = 1; break;
      }
    }
    if (found === -1 || (seenEdgeMask & (1 << found)) !== 0) return false;
    seenEdgeMask |= 1 << found;
    edgePerm[i] = found;
    flipSum += flip;
  }
  if (flipSum % 2 !== 0) return false;

  return computePermutationParity(cornerPerm) === computePermutationParity(edgePerm);
}

function search4096Rotations(
  baseFacelets: FaceCode[],
  mode: OrientationFixMode,
  allowZeroRotation: boolean
): FaceRotationFix | null {
  const colorToCanonical = {} as Record<FaceCode, FaceCode>;
  for (let f = 0; f < 6; f++) {
    colorToCanonical[baseFacelets[f * 9 + 4]] = APP_CONFIG.FACE_ORDER[f];
  }

  const faceVariants: FaceCode[][][] = APP_CONFIG.FACE_ORDER.map((_, faceIdx) => {
    const baseSlice = baseFacelets.slice(faceIdx * 9, faceIdx * 9 + 9);
    const variants: FaceCode[][] = [baseSlice];
    const map = [6, 3, 0, 7, 4, 1, 8, 5, 2];
    for (let r = 1; r < 4; r++) {
      const prev = variants[r - 1];
      variants.push(map.map((srcIdx) => prev[srcIdx]));
    }
    return variants;
  });

  const buf: FaceCode[] = new Array(54);
  let best: FaceRotationFix | null = null;

  for (let r0 = 0; r0 < 4; r0++) {
    for (let i = 0; i < 9; i++) buf[i] = faceVariants[0][r0][i];
    for (let r1 = 0; r1 < 4; r1++) {
      for (let i = 0; i < 9; i++) buf[9 + i] = faceVariants[1][r1][i];
      for (let r2 = 0; r2 < 4; r2++) {
        for (let i = 0; i < 9; i++) buf[18 + i] = faceVariants[2][r2][i];
        for (let r3 = 0; r3 < 4; r3++) {
          for (let i = 0; i < 9; i++) buf[27 + i] = faceVariants[3][r3][i];
          for (let r4 = 0; r4 < 4; r4++) {
            for (let i = 0; i < 9; i++) buf[36 + i] = faceVariants[4][r4][i];
            for (let r5 = 0; r5 < 4; r5++) {
              const rotatedCount =
                (r0 > 0 ? 1 : 0) +
                (r1 > 0 ? 1 : 0) +
                (r2 > 0 ? 1 : 0) +
                (r3 > 0 ? 1 : 0) +
                (r4 > 0 ? 1 : 0) +
                (r5 > 0 ? 1 : 0);
              if (!allowZeroRotation && rotatedCount === 0) continue;
              if (best && rotatedCount >= best.totalFacesRotated) continue;

              for (let i = 0; i < 9; i++) buf[45 + i] = faceVariants[5][r5][i];
              if (isMathematicallyValidFast(buf, colorToCanonical)) {
                best = {
                  rotationsByFace: [r0, r1, r2, r3, r4, r5],
                  rotatedFacelets: [...buf],
                  totalFacesRotated: rotatedCount,
                  mode,
                };
              }
            }
          }
        }
      }
    }
  }

  return best;
}

/**
 * Search (<5ms) if the user's 54 scanned colors are already 100% accurate and only an orientation
 * issue occurred: (1) 1+ faces rotated 90°/180°/270°, (2) user turned 90° right instead of left (R↔L),
 * or (3) camera feed was horizontally mirrored.
 */
export function findValidFaceRotations(facelets: FaceCode[]): FaceRotationFix | null {
  const initial = validateCubeState(facelets);
  if (initial.isValid || !initial.countsOk || !initial.centersOk) return null;

  // 1. In-place 90°/180°/270° face rotations (4,096 combinations)
  const rotFix = search4096Rotations(facelets, 'rotations', false);
  if (rotFix) return rotFix;

  // 2. Opposite horizontal turn direction (R <-> L face slots swapped) + 4,096 rotations
  const swappedLR: FaceCode[] = [
    ...facelets.slice(0, 9),   // U
    ...facelets.slice(36, 45), // L into R slot
    ...facelets.slice(18, 27), // F
    ...facelets.slice(27, 36), // D
    ...facelets.slice(9, 18),  // R into L slot
    ...facelets.slice(45, 54), // B
  ];
  const swapLRFix = search4096Rotations(swappedLR, 'swap_lr', true);
  if (swapLRFix) return swapLRFix;

  // 3. Horizontally mirrored faces (selfie/webcam mirror) + 4,096 rotations
  const mirrored: FaceCode[] = [];
  for (let f = 0; f < 6; f++) {
    mirrored.push(...mirrorSingleFaceH(facelets.slice(f * 9, f * 9 + 9)));
  }
  const mirrorFix = search4096Rotations(mirrored, 'mirror', true);
  if (mirrorFix) return mirrorFix;

  return null;
}

function isConfusableColorPair(a: FaceCode, b: FaceCode): boolean {
  const pair = [a, b].sort().join('');
  return pair === 'LR' || pair === 'DU' || pair === 'BF';
}

/**
 * When exactly ONE color has +1 extra sticker and ONE color is missing -1 sticker
 * (the #1 real-world camera misread), pinpoint the EXACT single sticker whose recoloring
 * makes the entire cube 100% mathematically valid.
 */
export function findSingleStickerFixes(
  facelets: FaceCode[],
  maxResults = 4
): SingleStickerFix[] {
  const initial = validateCubeState(facelets);
  if (initial.isValid || !initial.centersOk || initial.countsOk) return [];
  if (initial.colorDeltas.length !== 2) return [];

  const excess = initial.colorDeltas.find((d) => d.diff === 1);
  const missing = initial.colorDeltas.find((d) => d.diff === -1);
  if (!excess || !missing) return [];

  const fixes: SingleStickerFix[] = [];
  const confusable = isConfusableColorPair(excess.code, missing.code);

  for (let i = 0; i < 54; i++) {
    if (i % 9 === 4) continue;
    if (facelets[i] !== excess.code) continue;

    const copy = [...facelets];
    copy[i] = missing.code;
    if (validateCubeState(copy).isValid) {
      const faceIdx = Math.floor(i / 9);
      const cell = i % 9;
      fixes.push({
        idx: i,
        face: APP_CONFIG.FACE_ORDER[faceIdx],
        row: Math.floor(cell / 3) + 1,
        col: (cell % 3) + 1,
        fromColor: excess.code,
        toColor: missing.code,
        score: (confusable ? 50 : 10) + (cell % 2 === 0 ? 5 : 0),
      });
    }
  }

  fixes.sort((a, b) => b.score - a.score || a.idx - b.idx);
  return fixes.slice(0, maxResults);
}

/**
 * When all 6 colors have 9/9 stickers yet parity/corners/edges fail, find the most likely
 * 2-sticker swap repairs (prioritizing swaps on the same face and visually close colors).
 */
export function findClosestStickerSwapFixes(
  facelets: FaceCode[],
  maxResults = 4
): StickerSwapSuggestion[] {
  const initial = validateCubeState(facelets);
  if (initial.isValid || !initial.countsOk || !initial.centersOk) return [];

  const suggestions: StickerSwapSuggestion[] = [];
  const faultySet = new Set(initial.faultyIndices);

  const colorToCanonical = {} as Record<FaceCode, FaceCode>;
  for (let f = 0; f < 6; f++) {
    colorToCanonical[facelets[f * 9 + 4]] = APP_CONFIG.FACE_ORDER[f];
  }

  const copy = [...facelets];
  for (let i = 0; i < 54; i++) {
    if (i % 9 === 4) continue;
    for (let j = i + 1; j < 54; j++) {
      if (j % 9 === 4) continue;
      const colI = facelets[i];
      const colJ = facelets[j];
      if (colI === colJ) continue;

      copy[i] = colJ;
      copy[j] = colI;
      const valid = isMathematicallyValidFast(copy, colorToCanonical);
      copy[i] = colI;
      copy[j] = colJ;

      if (valid) {
        const faceIdxA = Math.floor(i / 9);
        const faceIdxB = Math.floor(j / 9);
        const cellA = i % 9;
        const cellB = j % 9;
        const sameFace = faceIdxA === faceIdxB;
        const confusable = isConfusableColorPair(colI, colJ);
        const touchesFaulty = (faultySet.has(i) ? 1 : 0) + (faultySet.has(j) ? 1 : 0);

        const score =
          (sameFace ? 100 : 0) +
          (confusable ? 40 : 0) +
          touchesFaulty * 30;

        suggestions.push({
          idxA: i,
          idxB: j,
          faceA: APP_CONFIG.FACE_ORDER[faceIdxA],
          rowA: Math.floor(cellA / 3) + 1,
          colA: (cellA % 3) + 1,
          faceB: APP_CONFIG.FACE_ORDER[faceIdxB],
          rowB: Math.floor(cellB / 3) + 1,
          colB: (cellB % 3) + 1,
          colorA: colI,
          colorB: colJ,
          sameFace,
          score,
        });
      }
    }
  }

  suggestions.sort((a, b) => b.score - a.score);
  return suggestions.slice(0, maxResults);
}


