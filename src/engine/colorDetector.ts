import { APP_CONFIG, FaceCode } from '../config/appConfig';

export interface LabColor {
  L: number;
  a: number;
  b: number;
}

export interface HsvColor {
  h: number;
  s: number;
  v: number;
}

export interface DetectedCell {
  code: FaceCode;
  deltaE: number;
  sampledRgb: [number, number, number];
  lab: LabColor;
}

export interface FaceDetectionResult {
  cells: FaceCode[];
  details: DetectedCell[];
  averageDeltaE: number;
}

/**
 * Convert sRGB (0..255) to CIELAB (D65 illuminant) for perceptually uniform Delta E matching.
 */
export function rgbToLab(r: number, g: number, b: number): LabColor {
  const sr = r / 255;
  const sg = g / 255;
  const sb = b / 255;

  const linR = sr > 0.04045 ? Math.pow((sr + 0.055) / 1.055, 2.4) : sr / 12.92;
  const linG = sg > 0.04045 ? Math.pow((sg + 0.055) / 1.055, 2.4) : sg / 12.92;
  const linB = sb > 0.04045 ? Math.pow((sb + 0.055) / 1.055, 2.4) : sb / 12.92;

  const x = (linR * 0.4124564 + linG * 0.3575761 + linB * 0.1804375) / 0.95047;
  const y = (linR * 0.2126729 + linG * 0.7151522 + linB * 0.0721750) / 1.0;
  const z = (linR * 0.0193339 + linG * 0.1191920 + linB * 0.9503041) / 1.08883;

  const f = (t: number) => (t > 0.008856 ? Math.cbrt(t) : 7.787 * t + 16 / 116);

  const fx = f(x);
  const fy = f(y);
  const fz = f(z);

  return {
    L: 116 * fy - 16,
    a: 500 * (fx - fy),
    b: 200 * (fy - fz),
  };
}

export function rgbToHsv(r: number, g: number, b: number): HsvColor {
  const rn = r / 255;
  const gn = g / 255;
  const bn = b / 255;
  const max = Math.max(rn, gn, bn);
  const min = Math.min(rn, gn, bn);
  const d = max - min;

  let h = 0;
  if (d > 1e-6) {
    if (max === rn) {
      h = 60 * (((gn - bn) / d) % 6);
    } else if (max === gn) {
      h = 60 * ((bn - rn) / d + 2);
    } else {
      h = 60 * ((rn - gn) / d + 4);
    }
  }
  if (h < 0) h += 360;

  return {
    h,
    s: max === 0 ? 0 : d / max,
    v: max,
  };
}

function deltaEWeighted(a: LabColor, b: LabColor, lumWeight = 0.44): number {
  const dL = (a.L - b.L) * lumWeight;
  const da = a.a - b.a;
  const db = a.b - b.b;
  return Math.sqrt(dL * dL + da * da + db * db);
}

function labHueAngle(lab: LabColor): number {
  let deg = (Math.atan2(lab.b, lab.a) * 180) / Math.PI;
  if (deg < 0) deg += 360;
  return deg;
}

function angularDiff(a: number, b: number): number {
  const d = Math.abs(a - b) % 360;
  return d > 180 ? 360 - d : d;
}

function labChroma(lab: LabColor): number {
  return Math.sqrt(lab.a * lab.a + lab.b * lab.b);
}

/**
 * Compute ambient white-balance chromatic shift from the captured White ('U') center.
 * Removes warm yellow indoor lamp cast or cool LED tint so blue & white stay cleanly separated.
 */
function getWhiteBalanceShift(
  calibratedCenters?: Partial<Record<FaceCode, LabColor>>
): { shiftA: number; shiftB: number } {
  const whiteCenter = calibratedCenters?.U;
  if (!whiteCenter) return { shiftA: 0, shiftB: 0 };
  const shiftA = Math.max(-18, Math.min(18, whiteCenter.a)) * 0.72;
  const shiftB = Math.max(-18, Math.min(24, whiteCenter.b)) * 0.72;
  return { shiftA, shiftB };
}

function applyWhiteBalance(lab: LabColor, shift: { shiftA: number; shiftB: number }): LabColor {
  return {
    L: lab.L,
    a: lab.a - shift.shiftA,
    b: lab.b - shift.shiftB,
  };
}

/**
 * Determine whether a sampled sticker belongs to any real-world shade of Blue:
 * deep navy, midnight, cobalt, royal, sky/light stickerless blue, cerulean/cyan-blue,
 * indigo, or muted/warm-lit blue.
 */
function isBlueNuance(
  r: number,
  g: number,
  b: number,
  hsv: HsvColor,
  adaptedLab: LabColor
): boolean {
  const chroma = labChroma(adaptedLab);
  // Blue-dominant channel check under real camera white balance
  const blueDominatesRed = b > r + 10;
  const blueDominatesOrMatchesGreen = b >= g - 12;

  // Classic, navy, cobalt, indigo, sky, and pale blue hue range (190°..264°)
  if (
    hsv.h >= 190 &&
    hsv.h <= 264 &&
    hsv.s >= 0.16 &&
    hsv.v >= 0.11 &&
    adaptedLab.b <= -10.0 &&
    blueDominatesRed &&
    blueDominatesOrMatchesGreen
  ) {
    return true;
  }

  // Cyan-blue / turquoise-blue boundary (176°..195°): distinguish from Green using b* vs a*
  if (
    hsv.h >= 176 &&
    hsv.h < 195 &&
    hsv.s >= 0.24 &&
    adaptedLab.b <= -14.5 &&
    b >= g * 0.94 &&
    blueDominatesRed &&
    Math.abs(adaptedLab.b) >= Math.abs(adaptedLab.a) * 0.65
  ) {
    return true;
  }

  // Deep dark navy blue in heavy shadow (low V, low chroma, strongly negative b*)
  if (
    hsv.v >= 0.08 &&
    hsv.v <= 0.42 &&
    adaptedLab.b <= -11.5 &&
    chroma >= 12 &&
    b > r + 8 &&
    b > g + 4
  ) {
    return true;
  }

  return false;
}

/**
 * Classify a sampled RGB color against calibrated user centers (when available)
 * and multi-shade CIELAB prototypes (with comprehensive multi-nuance Blue support).
 */
export function classifyRgbColor(
  r: number,
  g: number,
  b: number,
  calibratedCenters?: Partial<Record<FaceCode, LabColor>>
): DetectedCell {
  const hsv = rgbToHsv(r, g, b);
  const rawLab = rgbToLab(r, g, b);
  const wbShift = getWhiteBalanceShift(calibratedCenters);
  const adaptedLab = applyWhiteBalance(rawLab, wbShift);

  const hasFullCalibration =
    Boolean(calibratedCenters) &&
    APP_CONFIG.FACE_ORDER.every((code) => Boolean(calibratedCenters?.[code]));

  const blueCandidate = isBlueNuance(r, g, b, hsv, adaptedLab);

  // Guarded White shortcut: NEVER hijack pale, sky, or warm-lit blue stickers as White
  if (!hasFullCalibration && !blueCandidate) {
    if (
      hsv.s <= APP_CONFIG.CAPTURE.LOW_SATURATION_WHITE_THRESHOLD &&
      hsv.v >= APP_CONFIG.CAPTURE.HIGH_VALUE_WHITE_THRESHOLD &&
      adaptedLab.b > -7.5 &&
      Math.abs(adaptedLab.a) < 12
    ) {
      const refU = calibratedCenters?.U
        ? applyWhiteBalance(calibratedCenters.U, wbShift)
        : {
            L: APP_CONFIG.COLORS.U.lab[0],
            a: APP_CONFIG.COLORS.U.lab[1],
            b: APP_CONFIG.COLORS.U.lab[2],
          };
      return {
        code: 'U',
        deltaE: deltaEWeighted(adaptedLab, refU, 0.4),
        sampledRgb: [Math.round(r), Math.round(g), Math.round(b)],
        lab: rawLab,
      };
    }
  }

  let bestCode: FaceCode = 'U';
  let minScore = Number.POSITIVE_INFINITY;
  const sampleChroma = labChroma(adaptedLab);
  const sampleHue = labHueAngle(adaptedLab);

  for (const code of APP_CONFIG.FACE_ORDER) {
    let bestDistForCode = Number.POSITIVE_INFINITY;

    const calibrated = calibratedCenters?.[code];
    if (calibrated) {
      const calAdapted = applyWhiteBalance(calibrated, wbShift);
      // Lower lightness weight (0.42) keeps shadowed navy blue & bright lit blue matched to user's Blue center
      let d = deltaEWeighted(adaptedLab, calAdapted, hasFullCalibration ? 0.44 : 0.42);
      const refChroma = labChroma(calAdapted);

      // Hue-angle coupling for saturated chromatic stickers separates Blue vs Green & Red vs Orange
      if (sampleChroma > 14 && refChroma > 14) {
        const hDiff = angularDiff(sampleHue, labHueAngle(calAdapted));
        d += hDiff * 0.28;
      }

      // Strongly penalize mapping an unmistakably chromatic sticker onto White
      if (code === 'U' && sampleChroma > 18 && hsv.s > 0.24) {
        d += sampleChroma * 0.7;
      }

      bestDistForCode = d;
    }

    // Also evaluate the multi-shade prototype bank (vital before full calibration and for wide blue shades)
    const prototypes = APP_CONFIG.COLOR_PROTOTYPES[code];
    for (const [pL, pa, pb] of prototypes) {
      const proto: LabColor = { L: pL, a: pa, b: pb };
      // Weight prototypes strongly before full calibration, and as a safety anchor for wide blue lighting shifts
      const protoPenalty = hasFullCalibration ? (code === 'B' ? 5.5 : 11.0) : 0;
      let d = deltaEWeighted(adaptedLab, proto, code === 'B' ? 0.36 : 0.45) + protoPenalty;
      const protoChroma = labChroma(proto);
      if (sampleChroma > 14 && protoChroma > 14) {
        d += angularDiff(sampleHue, labHueAngle(proto)) * 0.22;
      }
      if (d < bestDistForCode) {
        bestDistForCode = d;
      }
    }

    // Blue-nuance perceptual reinforcement: protect sky, navy, cobalt, cyan-blue & warm-lit blue
    if (blueCandidate) {
      if (code === 'B') {
        bestDistForCode -= 11.0;
      } else if (code === 'U' || code === 'F') {
        bestDistForCode += 8.5;
      }
    }

    if (bestDistForCode < minScore) {
      minScore = bestDistForCode;
      bestCode = code;
    }
  }

  return {
    code: bestCode,
    deltaE: Math.max(0, minScore),
    sampledRgb: [Math.round(r), Math.round(g), Math.round(b)],
    lab: rawLab,
  };
}

/**
 * Reclassify all 54 captured stickers using the user's own 6 captured center stickers
 * as the ambient-lighting reference palette (with automatic white-point chromatic adaptation).
 */
export function reclassifyCubeFromCapturedCenters(
  rawSamplesByFace: Partial<Record<FaceCode, DetectedCell[]>>,
  currentFacelets: FaceCode[]
): FaceCode[] {
  const centers: Partial<Record<FaceCode, LabColor>> = {};
  for (const face of APP_CONFIG.FACE_ORDER) {
    const faceSamples = rawSamplesByFace[face];
    if (faceSamples && faceSamples[APP_CONFIG.CENTER_INDEX_IN_FACE]) {
      centers[face] = faceSamples[APP_CONFIG.CENTER_INDEX_IN_FACE].lab;
    }
  }

  const next = [...currentFacelets];
  APP_CONFIG.FACE_ORDER.forEach((face, faceIdx) => {
    const samples = rawSamplesByFace[face];
    if (!samples || samples.length !== APP_CONFIG.FACELETS_PER_FACE) return;
    for (let i = 0; i < APP_CONFIG.FACELETS_PER_FACE; i++) {
      if (i === APP_CONFIG.CENTER_INDEX_IN_FACE) {
        next[faceIdx * 9 + i] = face;
      } else {
        const [r, g, b] = samples[i].sampledRgb;
        next[faceIdx * 9 + i] = classifyRgbColor(r, g, b, centers).code;
      }
    }
  });
  return next;
}

/**
 * Extract the 9 facelet colors from the central 3x3 grid overlay of a video frame or uploaded image.
 * Uses glare-resistant trimmed-median ROI sampling (discards darkest 20% shadows & brightest 25% glare).
 */
export function detectFaceFromImageSource(
  source: HTMLVideoElement | HTMLImageElement | HTMLCanvasElement,
  workCanvas: HTMLCanvasElement,
  gridFraction: number = APP_CONFIG.CAPTURE.GRID_OVERLAY_FRACTION,
  calibratedCenters?: Partial<Record<FaceCode, LabColor>>
): FaceDetectionResult | null {
  const srcWidth =
    source instanceof HTMLVideoElement
      ? source.videoWidth
      : source instanceof HTMLImageElement
        ? source.naturalWidth
        : source.width;
  const srcHeight =
    source instanceof HTMLVideoElement
      ? source.videoHeight
      : source instanceof HTMLImageElement
        ? source.naturalHeight
        : source.height;

  if (!srcWidth || !srcHeight) return null;

  const targetSize = 360;
  workCanvas.width = targetSize;
  workCanvas.height = targetSize;
  const ctx = workCanvas.getContext('2d', { willReadFrequently: true });
  if (!ctx) return null;

  const minDim = Math.min(srcWidth, srcHeight);
  const cropSize = minDim * gridFraction;
  const cropX = (srcWidth - cropSize) / 2;
  const cropY = (srcHeight - cropSize) / 2;

  ctx.drawImage(source, cropX, cropY, cropSize, cropSize, 0, 0, targetSize, targetSize);

  const imageData = ctx.getImageData(0, 0, targetSize, targetSize).data;
  const cellSize = targetSize / APP_CONFIG.GRID_SIZE;
  const roiHalf = (cellSize * APP_CONFIG.CAPTURE.CELL_ROI_FRACTION) / 2;
  const steps = APP_CONFIG.CAPTURE.SAMPLE_GRID_STEPS;

  const details: DetectedCell[] = [];
  const cells: FaceCode[] = [];
  let deltaSum = 0;

  for (let row = 0; row < APP_CONFIG.GRID_SIZE; row++) {
    for (let col = 0; col < APP_CONFIG.GRID_SIZE; col++) {
      const cx = (col + 0.5) * cellSize;
      const cy = (row + 0.5) * cellSize;

      const patch: Array<{ r: number; g: number; b: number; lum: number }> = [];

      for (let sy = 0; sy < steps; sy++) {
        for (let sx = 0; sx < steps; sx++) {
          const px = Math.floor(cx - roiHalf + (sx / (steps - 1)) * roiHalf * 2);
          const py = Math.floor(cy - roiHalf + (sy / (steps - 1)) * roiHalf * 2);
          const clampedX = Math.max(0, Math.min(targetSize - 1, px));
          const clampedY = Math.max(0, Math.min(targetSize - 1, py));
          const idx = (clampedY * targetSize + clampedX) * 4;
          const r = imageData[idx];
          const g = imageData[idx + 1];
          const b = imageData[idx + 2];
          patch.push({ r, g, b, lum: 0.299 * r + 0.587 * g + 0.114 * b });
        }
      }

      // Discard darkest 20% (cube borders/shadows) and brightest 25% (specular white glare)
      patch.sort((p1, p2) => p1.lum - p2.lum);
      const start = Math.floor(patch.length * 0.2);
      const end = Math.max(start + 1, Math.ceil(patch.length * 0.75));
      let rSum = 0;
      let gSum = 0;
      let bSum = 0;
      const kept = end - start;
      for (let k = start; k < end; k++) {
        rSum += patch[k].r;
        gSum += patch[k].g;
        bSum += patch[k].b;
      }

      const detected = classifyRgbColor(
        rSum / kept,
        gSum / kept,
        bSum / kept,
        calibratedCenters
      );
      details.push(detected);
      cells.push(detected.code);
      deltaSum += detected.deltaE;
    }
  }

  return {
    cells,
    details,
    averageDeltaE: deltaSum / APP_CONFIG.FACELETS_PER_FACE,
  };
}

export type IsoFaceRole = 'top' | 'left' | 'right';

export interface CornerShotDetection {
  shotIndex: number;
  top: DetectedCell[];   // 9 cells in isometric row-major order (r=0..2, c=0..2)
  left: DetectedCell[];  // 9 cells in isometric row-major order
  right: DetectedCell[]; // 9 cells in isometric row-major order
  averageDeltaE: number;
}

export interface CubeReconstructionResult {
  facelets: FaceCode[];
  coveredStickers: number;
  faceObservationCounts: Record<FaceCode, number>;
  calibratedCenters: Partial<Record<FaceCode, LabColor>>;
  consensusRate: number;
  autoResolvedCount: number;
}

const COS30 = 0.8660254037844386;
const SIN30 = 0.5;

/**
 * Single source of truth for isometric 3-face cube geometry (shared between SVG viewfinder overlay
 * and pixel ROI sampler). `cx, cy` is the central shared corner vertex O; `radius` is face edge length.
 */
export function getIsometricStickerCenter(
  role: IsoFaceRole,
  row: number,
  col: number,
  cx: number,
  cy: number,
  radius: number
): { x: number; y: number } {
  const u = (col + 0.5) / 3;
  const v = (row + 0.5) / 3;
  const vULx = -COS30 * radius;
  const vULy = -SIN30 * radius;
  const vURx = COS30 * radius;
  const vURy = -SIN30 * radius;
  const vDNy = radius;

  if (role === 'top') {
    // Origin at top tip O + vUL + vUR; +u moves along -vUL (toward right tip), +v moves along -vUR (toward left tip)
    const ox = cx + vULx + vURx;
    const oy = cy + vULy + vURy;
    return {
      x: ox + u * -vULx + v * -vURx,
      y: oy + u * -vULy + v * -vURy,
    };
  }
  if (role === 'left') {
    // Origin at left tip O + vUL; +u moves along -vUL (toward O), +v moves straight down
    const ox = cx + vULx;
    const oy = cy + vULy;
    return {
      x: ox + u * -vULx,
      y: oy + u * -vULy + v * vDNy,
    };
  }
  // role === 'right': Origin at O; +u moves along +vUR (toward right tip), +v moves straight down
  return {
    x: cx + u * vURx,
    y: cy + u * vURy + v * vDNy,
  };
}

/**
 * Sample a glare-resistant 5x5 trimmed-median patch centered at (px, py) on square canvas data.
 */
function sampleTrimmedPatchRgb(
  imageData: Uint8ClampedArray,
  size: number,
  px: number,
  py: number,
  halfPatch: number
): [number, number, number] {
  const steps = 5;
  const patch: Array<{ r: number; g: number; b: number; lum: number }> = [];
  for (let sy = 0; sy < steps; sy++) {
    for (let sx = 0; sx < steps; sx++) {
      const x = Math.max(0, Math.min(size - 1, Math.round(px - halfPatch + (sx / (steps - 1)) * halfPatch * 2)));
      const y = Math.max(0, Math.min(size - 1, Math.round(py - halfPatch + (sy / (steps - 1)) * halfPatch * 2)));
      const idx = (y * size + x) * 4;
      const r = imageData[idx];
      const g = imageData[idx + 1];
      const b = imageData[idx + 2];
      patch.push({ r, g, b, lum: 0.299 * r + 0.587 * g + 0.114 * b });
    }
  }
  patch.sort((a, b) => a.lum - b.lum);
  const start = Math.floor(patch.length * 0.2);
  const end = Math.max(start + 1, Math.ceil(patch.length * 0.75));
  let rSum = 0;
  let gSum = 0;
  let bSum = 0;
  const kept = end - start;
  for (let k = start; k < end; k++) {
    rSum += patch[k].r;
    gSum += patch[k].g;
    bSum += patch[k].b;
  }
  return [rSum / kept, gSum / kept, bSum / kept];
}

/**
 * Sample all 27 stickers (3 visible faces x 9 cells) from an isometric corner camera frame or image.
 */
export function detectCornerShotFromImageSource(
  source: HTMLVideoElement | HTMLImageElement | HTMLCanvasElement,
  workCanvas: HTMLCanvasElement,
  shotIndex: number,
  calibratedCenters?: Partial<Record<FaceCode, LabColor>>
): CornerShotDetection | null {
  const srcWidth =
    source instanceof HTMLVideoElement
      ? source.videoWidth
      : source instanceof HTMLImageElement
        ? source.naturalWidth
        : source.width;
  const srcHeight =
    source instanceof HTMLVideoElement
      ? source.videoHeight
      : source instanceof HTMLImageElement
        ? source.naturalHeight
        : source.height;

  if (!srcWidth || !srcHeight) return null;

  const targetSize = 360;
  workCanvas.width = targetSize;
  workCanvas.height = targetSize;
  const ctx = workCanvas.getContext('2d', { willReadFrequently: true });
  if (!ctx) return null;

  // Center-crop square frame matching aspect-square camera viewfinder
  const minDim = Math.min(srcWidth, srcHeight);
  const cropX = (srcWidth - minDim) / 2;
  const cropY = (srcHeight - minDim) / 2;
  ctx.drawImage(source, cropX, cropY, minDim, minDim, 0, 0, targetSize, targetSize);

  const imageData = ctx.getImageData(0, 0, targetSize, targetSize).data;
  const cx = targetSize / 2;
  const cy = targetSize / 2;
  const radius = targetSize * APP_CONFIG.CAPTURE.ISO_HEX_RADIUS_FRACTION;
  const halfPatch = Math.max(3, Math.round(targetSize * APP_CONFIG.CAPTURE.ISO_ROI_RADIUS_FRACTION * 0.55));

  const sampleRole = (role: IsoFaceRole): DetectedCell[] => {
    const out: DetectedCell[] = [];
    for (let r = 0; r < 3; r++) {
      for (let c = 0; c < 3; c++) {
        const pt = getIsometricStickerCenter(role, r, c, cx, cy, radius);
        const [rr, gg, bb] = sampleTrimmedPatchRgb(imageData, targetSize, pt.x, pt.y, halfPatch);
        out.push(classifyRgbColor(rr, gg, bb, calibratedCenters));
      }
    }
    return out;
  };

  const top = sampleRole('top');
  const left = sampleRole('left');
  const right = sampleRole('right');
  const all = [...top, ...left, ...right];
  const avgDelta = all.reduce((acc, item) => acc + item.deltaE, 0) / all.length;

  return {
    shotIndex,
    top,
    left,
    right,
    averageDeltaE: avgDelta,
  };
}

/**
 * Fuse 1..3 RGB/CIELAB observations of the same physical sticker, discarding specular glare outliers.
 */
function fuseStickerRgbObservations(samples: DetectedCell[]): [number, number, number] {
  if (samples.length === 1) return samples[0].sampledRgb;
  if (samples.length === 2) {
    // Prefer the less glare-washed reading when one observation is overly bright & desaturated
    const c0 = labChroma(samples[0].lab);
    const c1 = labChroma(samples[1].lab);
    if (samples[0].lab.L > 90 && c0 < 12 && c1 > 22) return samples[1].sampledRgb;
    if (samples[1].lab.L > 90 && c1 < 12 && c0 > 22) return samples[0].sampledRgb;
    return [
      Math.round((samples[0].sampledRgb[0] + samples[1].sampledRgb[0]) / 2),
      Math.round((samples[0].sampledRgb[1] + samples[1].sampledRgb[1]) / 2),
      Math.round((samples[0].sampledRgb[2] + samples[1].sampledRgb[2]) / 2),
    ];
  }
  // 3+ observations: pick the closest pair in CIELAB (automatic median outlier rejection!)
  let bestI = 0;
  let bestJ = 1;
  let bestDist = Number.POSITIVE_INFINITY;
  for (let i = 0; i < samples.length; i++) {
    for (let j = i + 1; j < samples.length; j++) {
      const d = deltaEWeighted(samples[i].lab, samples[j].lab, 0.5);
      if (d < bestDist) {
        bestDist = d;
        bestI = i;
        bestJ = j;
      }
    }
  }
  return [
    Math.round((samples[bestI].sampledRgb[0] + samples[bestJ].sampledRgb[0]) / 2),
    Math.round((samples[bestI].sampledRgb[1] + samples[bestJ].sampledRgb[1]) / 2),
    Math.round((samples[bestI].sampledRgb[2] + samples[bestJ].sampledRgb[2]) / 2),
  ];
}

/**
 * Return the top-2 color candidates + confidence margin for a fused RGB sticker.
 */
function classifyTopTwo(
  r: number,
  g: number,
  b: number,
  calibratedCenters?: Partial<Record<FaceCode, LabColor>>
): { primary: FaceCode; runnerUp: FaceCode; margin: number } {
  const primaryCell = classifyRgbColor(r, g, b, calibratedCenters);
  const hsv = rgbToHsv(r, g, b);
  const rawLab = rgbToLab(r, g, b);
  const wbShift = getWhiteBalanceShift(calibratedCenters);
  const adaptedLab = applyWhiteBalance(rawLab, wbShift);
  const sampleChroma = labChroma(adaptedLab);
  const sampleHue = labHueAngle(adaptedLab);

  let runnerUp: FaceCode = primaryCell.code;
  let secondBest = Number.POSITIVE_INFINITY;
  let primaryScore = primaryCell.deltaE;

  for (const code of APP_CONFIG.FACE_ORDER) {
    if (code === primaryCell.code) continue;
    let bestD = Number.POSITIVE_INFINITY;
    const cal = calibratedCenters?.[code];
    if (cal) {
      const calAdapted = applyWhiteBalance(cal, wbShift);
      let d = deltaEWeighted(adaptedLab, calAdapted, 0.44);
      const refChroma = labChroma(calAdapted);
      if (sampleChroma > 14 && refChroma > 14) {
        d += angularDiff(sampleHue, labHueAngle(calAdapted)) * 0.28;
      }
      if (code === 'U' && sampleChroma > 18 && hsv.s > 0.24) {
        d += sampleChroma * 0.7;
      }
      bestD = d;
    } else {
      for (const [pL, pa, pb] of APP_CONFIG.COLOR_PROTOTYPES[code]) {
        const d = deltaEWeighted(adaptedLab, { L: pL, a: pa, b: pb }, 0.44);
        if (d < bestD) bestD = d;
      }
    }
    if (bestD < secondBest) {
      secondBest = bestD;
      runnerUp = code;
    }
  }

  return {
    primary: primaryCell.code,
    runnerUp,
    margin: Math.max(0, secondBest - primaryScore),
  };
}

/**
 * Reconstruct the full 54-sticker cube from 1..5 captured 3-face isometric corner photos.
 * Combines 2x-3x redundant observations per sticker, builds an ambient-calibrated 6-center
 * palette, and resolves uncertain glare/border stickers using multi-view consensus.
 */
export function reconstructCubeFromCornerShots(
  shotsByIndex: Partial<Record<number, CornerShotDetection>>,
  fallbackFacelets: FaceCode[],
  validateFn?: (facelets: FaceCode[]) => { isValid: boolean }
): CubeReconstructionResult {
  const buckets: DetectedCell[][] = Array.from({ length: APP_CONFIG.TOTAL_FACELETS }, () => []);
  const faceObservationCounts: Record<FaceCode, number> = {
    U: 0,
    R: 0,
    F: 0,
    D: 0,
    L: 0,
    B: 0,
  };

  for (const shotCfg of APP_CONFIG.CORNER_SHOTS) {
    const det = shotsByIndex[shotCfg.index];
    if (!det) continue;

    const depositFace = (face: FaceCode, map: readonly number[], cells: DetectedCell[]) => {
      const faceIdx = APP_CONFIG.FACE_ORDER.indexOf(face);
      if (faceIdx === -1 || cells.length !== 9) return;
      faceObservationCounts[face]++;
      for (let i = 0; i < 9; i++) {
        const canonicalLocalIdx = map[i];
        buckets[faceIdx * 9 + canonicalLocalIdx].push(cells[i]);
      }
    };

    depositFace(shotCfg.topFace, shotCfg.topMap, det.top);
    depositFace(shotCfg.leftFace, shotCfg.leftMap, det.left);
    depositFace(shotCfg.rightFace, shotCfg.rightMap, det.right);
  }

  // Step 1: Build glare-rejected calibrated CIELAB centers from all 2x-3x center readings
  const calibratedCenters: Partial<Record<FaceCode, LabColor>> = {};
  APP_CONFIG.FACE_ORDER.forEach((face, faceIdx) => {
    const centerSamples = buckets[faceIdx * 9 + APP_CONFIG.CENTER_INDEX_IN_FACE];
    if (centerSamples.length > 0) {
      const [r, g, b] = fuseStickerRgbObservations(centerSamples);
      calibratedCenters[face] = rgbToLab(r, g, b);
    }
  });

  // Step 2: Classify every covered sticker from its fused multi-view RGB + record runner-up
  const next = [...fallbackFacelets];
  let coveredStickers = 0;
  let multiViewTotal = 0;
  let multiViewAgreed = 0;
  const uncertainCandidates: Array<{ idx: number; runnerUp: FaceCode; margin: number }> = [];

  for (let globalIdx = 0; globalIdx < APP_CONFIG.TOTAL_FACELETS; globalIdx++) {
    const samples = buckets[globalIdx];
    if (samples.length === 0) continue;
    coveredStickers++;

    const faceIdx = Math.floor(globalIdx / 9);
    const localIdx = globalIdx % 9;
    if (localIdx === APP_CONFIG.CENTER_INDEX_IN_FACE) {
      next[globalIdx] = APP_CONFIG.FACE_ORDER[faceIdx];
      continue;
    }

    // Measure raw agreement across multiple camera angles
    if (samples.length >= 2) {
      multiViewTotal++;
      const perViewCodes = samples.map((s) =>
        classifyRgbColor(s.sampledRgb[0], s.sampledRgb[1], s.sampledRgb[2], calibratedCenters).code
      );
      if (perViewCodes.every((c) => c === perViewCodes[0])) {
        multiViewAgreed++;
      }
    }

    const [fr, fg, fb] = fuseStickerRgbObservations(samples);
    const ranked = classifyTopTwo(fr, fg, fb, calibratedCenters);
    next[globalIdx] = ranked.primary;

    if (ranked.runnerUp !== ranked.primary && ranked.margin < 16) {
      uncertainCandidates.push({
        idx: globalIdx,
        runnerUp: ranked.runnerUp,
        margin: ranked.margin,
      });
    }
  }

  // Step 3: Consensus tie-breaker — if all 54 stickers are covered and 1 uncertain sticker prevents validity,
  // test switching the lowest-margin sticker to its CIELAB runner-up to recover an exact valid cube!
  let autoResolvedCount = 0;
  if (coveredStickers === APP_CONFIG.TOTAL_FACELETS && validateFn && !validateFn(next).isValid) {
    uncertainCandidates.sort((a, b) => a.margin - b.margin);
    for (const cand of uncertainCandidates.slice(0, 12)) {
      const orig = next[cand.idx];
      next[cand.idx] = cand.runnerUp;
      if (validateFn(next).isValid) {
        autoResolvedCount = 1;
        break;
      }
      next[cand.idx] = orig;
    }
  }

  const consensusRate =
    multiViewTotal > 0 ? Math.round((multiViewAgreed / multiViewTotal) * 100) : 100;

  return {
    facelets: next,
    coveredStickers,
    faceObservationCounts,
    calibratedCenters,
    consensusRate,
    autoResolvedCount,
  };
}

