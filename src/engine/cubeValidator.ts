import { APP_CONFIG, FaceCode } from '../config/appConfig';

export interface CubeValidationResult {
  isValid: boolean;
  isSolved: boolean;
  countsOk: boolean;
  centersOk: boolean;
  cornersOk: boolean;
  edgesOk: boolean;
  parityOk: boolean;
  colorCounts: Record<FaceCode, number>;
  normalizedState: string | null;
  errorKeys: string[];
}

// Clockwise corner facelet indices: [U/D sticker, CW sticker, CCW sticker]
const CORNER_FACELETS: readonly [number, number, number][] = [
  [8, 9, 20],   // URF
  [6, 18, 38],  // UFL
  [0, 36, 47],  // ULB
  [2, 45, 11],  // UBR
  [29, 26, 15], // DFR
  [27, 44, 24], // DLF
  [33, 53, 42], // DBL
  [35, 17, 51], // DRB
];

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

// Edge facelet indices: [primary sticker, secondary sticker]
const EDGE_FACELETS: readonly [number, number][] = [
  [5, 10],  // UR
  [7, 19],  // UF
  [3, 37],  // UL
  [1, 46],  // UB
  [32, 16], // DR
  [28, 25], // DF
  [30, 43], // DL
  [34, 52], // DB
  [23, 12], // FR
  [21, 41], // FL
  [50, 39], // BL
  [48, 14], // BR
];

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
 * Full mathematical Rubik's Cube integrity validator:
 * 1. Exact 54 facelets with 9 stickers per color
 * 2. 6 distinct center stickers (maps physical scanned colors to canonical U/R/F/D/L/B)
 * 3. All 8 unique corner cubies present & corner orientation sum === 0 (mod 3)
 * 4. All 12 unique edge cubies present & edge orientation sum === 0 (mod 2)
 * 5. Corner permutation parity === Edge permutation parity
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
    if (c in colorCounts) {
      colorCounts[c]++;
    }
  }

  const countsOk =
    facelets.length === APP_CONFIG.TOTAL_FACELETS &&
    APP_CONFIG.FACE_ORDER.every((code) => colorCounts[code] === APP_CONFIG.FACELETS_PER_FACE);

  // Extract the 6 center stickers at indices 4, 13, 22, 31, 40, 49
  const centerColors = APP_CONFIG.FACE_ORDER.map(
    (_, faceIdx) => facelets[faceIdx * APP_CONFIG.FACELETS_PER_FACE + APP_CONFIG.CENTER_INDEX_IN_FACE]
  );
  const uniqueCenters = new Set(centerColors);
  const centersOk = uniqueCenters.size === APP_CONFIG.FACE_COUNT;

  const errorKeys: string[] = [];
  if (!countsOk) errorKeys.push('counts');
  if (!centersOk) errorKeys.push('centers');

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
      normalizedState: null,
      errorKeys,
    };
  }

  // Remap physical sticker color codes to canonical face letters based on the 6 centers
  const colorToCanonical = new Map<FaceCode, FaceCode>();
  APP_CONFIG.FACE_ORDER.forEach((faceLetter, idx) => {
    colorToCanonical.set(centerColors[idx], faceLetter);
  });

  const canonical = facelets.map((c) => colorToCanonical.get(c)!);
  const normalizedState = canonical.join('');
  const isSolved = APP_CONFIG.FACE_ORDER.every((face, faceIdx) =>
    canonical
      .slice(faceIdx * 9, faceIdx * 9 + 9)
      .every((c) => c === face)
  );

  // Validate 8 corners & corner twist parity (mod 3)
  const cornerPerm: number[] = [];
  const seenCorners = new Set<number>();
  let cornerTwistSum = 0;
  let allCornersExist = true;

  for (let i = 0; i < 8; i++) {
    const [i0, i1, i2] = CORNER_FACELETS[i];
    const cols: [FaceCode, FaceCode, FaceCode] = [canonical[i0], canonical[i1], canonical[i2]];

    // Find orientation index where U or D sits
    let ori = -1;
    for (let o = 0; o < 3; o++) {
      if (cols[o] === 'U' || cols[o] === 'D') {
        ori = o;
        break;
      }
    }

    if (ori === -1) {
      allCornersExist = false;
      break;
    }

    const col0 = cols[ori];
    const col1 = cols[(ori + 1) % 3];
    const col2 = cols[(ori + 2) % 3];

    let foundCorner = -1;
    for (let c = 0; c < 8; c++) {
      const ref = CORNER_COLORS[c];
      if (ref[0] === col0 && ref[1] === col1 && ref[2] === col2) {
        foundCorner = c;
        break;
      }
    }

    if (foundCorner === -1 || seenCorners.has(foundCorner)) {
      allCornersExist = false;
      break;
    }

    seenCorners.add(foundCorner);
    cornerPerm.push(foundCorner);
    cornerTwistSum += ori;
  }

  const cornersOk = allCornersExist && cornerTwistSum % 3 === 0;
  if (!cornersOk) errorKeys.push('corners');

  // Validate 12 edges & edge flip parity (mod 2)
  const edgePerm: number[] = [];
  const seenEdges = new Set<number>();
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
      break;
    }

    seenEdges.add(foundEdge);
    edgePerm.push(foundEdge);
    edgeFlipSum += flip;
  }

  const edgesOk = allEdgesExist && edgeFlipSum % 2 === 0;
  if (!edgesOk) errorKeys.push('edges');

  // Validate global permutation parity
  const parityOk =
    allCornersExist &&
    allEdgesExist &&
    computePermutationParity(cornerPerm) === computePermutationParity(edgePerm);

  if (!parityOk) errorKeys.push('parity');

  return {
    isValid: countsOk && centersOk && cornersOk && edgesOk && parityOk,
    isSolved,
    countsOk,
    centersOk,
    cornersOk,
    edgesOk,
    parityOk,
    colorCounts,
    normalizedState,
    errorKeys,
  };
}
