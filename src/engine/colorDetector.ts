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

function deltaEWeighted(a: LabColor, b: LabColor, lumWeight = 0.55): number {
  const dL = (a.L - b.L) * lumWeight;
  const da = a.a - b.a;
  const db = a.b - b.b;
  return Math.sqrt(dL * dL + da * da + db * db);
}

/**
 * Classify a sampled RGB color against calibrated user centers (when available)
 * or fallback reference CIELAB palette.
 */
export function classifyRgbColor(
  r: number,
  g: number,
  b: number,
  calibratedCenters?: Partial<Record<FaceCode, LabColor>>
): DetectedCell {
  const hsv = rgbToHsv(r, g, b);
  const lab = rgbToLab(r, g, b);

  // If all 6 user centers are calibrated under real ambient lighting, match directly against them
  const hasFullCalibration =
    calibratedCenters &&
    APP_CONFIG.FACE_ORDER.every((code) => Boolean(calibratedCenters[code]));

  if (!hasFullCalibration) {
    // Low-saturation bright stickers under indoor glare resolve cleanly to White (U)
    if (
      hsv.s <= APP_CONFIG.CAPTURE.LOW_SATURATION_WHITE_THRESHOLD &&
      hsv.v >= APP_CONFIG.CAPTURE.HIGH_VALUE_WHITE_THRESHOLD
    ) {
      const refU = calibratedCenters?.U ?? {
        L: APP_CONFIG.COLORS.U.lab[0],
        a: APP_CONFIG.COLORS.U.lab[1],
        b: APP_CONFIG.COLORS.U.lab[2],
      };
      return {
        code: 'U',
        deltaE: deltaEWeighted(lab, refU, 0.45),
        sampledRgb: [Math.round(r), Math.round(g), Math.round(b)],
        lab,
      };
    }
  }

  let bestCode: FaceCode = 'U';
  let minDeltaE = Number.POSITIVE_INFINITY;

  for (const code of APP_CONFIG.FACE_ORDER) {
    const refLab: LabColor = calibratedCenters?.[code] ?? {
      L: APP_CONFIG.COLORS[code].lab[0],
      a: APP_CONFIG.COLORS[code].lab[1],
      b: APP_CONFIG.COLORS[code].lab[2],
    };
    const weight = hasFullCalibration ? 0.72 : 0.55;
    const d = deltaEWeighted(lab, refLab, weight);
    if (d < minDeltaE) {
      minDeltaE = d;
      bestCode = code;
    }
  }

  return {
    code: bestCode,
    deltaE: minDeltaE,
    sampledRgb: [Math.round(r), Math.round(g), Math.round(b)],
    lab,
  };
}

/**
 * Reclassify all 54 captured stickers using the user's own 6 captured center stickers
 * as the ambient-lighting reference palette (eliminates room light / white balance bias).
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

      let rSum = 0;
      let gSum = 0;
      let bSum = 0;
      let count = 0;

      for (let sy = 0; sy < steps; sy++) {
        for (let sx = 0; sx < steps; sx++) {
          const px = Math.floor(cx - roiHalf + (sx / (steps - 1)) * roiHalf * 2);
          const py = Math.floor(cy - roiHalf + (sy / (steps - 1)) * roiHalf * 2);
          const clampedX = Math.max(0, Math.min(targetSize - 1, px));
          const clampedY = Math.max(0, Math.min(targetSize - 1, py));
          const idx = (clampedY * targetSize + clampedX) * 4;
          rSum += imageData[idx];
          gSum += imageData[idx + 1];
          bSum += imageData[idx + 2];
          count++;
        }
      }

      const detected = classifyRgbColor(
        rSum / count,
        gSum / count,
        bSum / count,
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
