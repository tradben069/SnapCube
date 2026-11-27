export type FaceCode = 'U' | 'R' | 'F' | 'D' | 'L' | 'B';

export interface ColorReference {
  code: FaceCode;
  hex: string;
  rgb: readonly [number, number, number];
  /** Reference CIELAB (D65) calibrated for daylight / indoor lighting */
  lab: readonly [number, number, number];
  /** Reference HSV [hue 0..360, sat 0..1, val 0..1] */
  hsv: readonly [number, number, number];
  labelFr: string;
  labelEn: string;
  faceNameFr: string;
  faceNameEn: string;
  scanHintFr: string;
  scanHintEn: string;
}

/**
 * Centralized configuration object (mirrors Android AppConfig.kt with zero magic values).
 */
export const APP_CONFIG = {
  /** Standard WCA / Kociemba 6-face capture sequence */
  FACE_ORDER: ['U', 'R', 'F', 'D', 'L', 'B'] as readonly FaceCode[],
  FACE_COUNT: 6,
  GRID_SIZE: 3,
  FACELETS_PER_FACE: 9,
  TOTAL_FACELETS: 54,
  CENTER_INDEX_IN_FACE: 4,

  /** CameraX / WebRTC viewfinder & ROI sampling parameters */
  CAPTURE: {
    GRID_OVERLAY_FRACTION: 0.68,
    CELL_ROI_FRACTION: 0.36,
    SAMPLE_GRID_STEPS: 5,
    LIVE_PREVIEW_INTERVAL_MS: 220,
    MAX_DELTA_E_WARNING: 46,
    LOW_SATURATION_WHITE_THRESHOLD: 0.22,
    HIGH_VALUE_WHITE_THRESHOLD: 0.58,
  },

  /** Animation & solver playback parameters */
  ANIMATION: {
    BASE_MOVE_DURATION_MS: 620,
    DOUBLE_MOVE_DURATION_FACTOR: 1.35,
    PAUSE_BETWEEN_MOVES_MS: 140,
    MIN_SPEED: 0.25,
    MAX_SPEED: 3.0,
    DEFAULT_SPEED: 1.0,
    SPEED_STEP: 0.25,
    DEMO_SCRAMBLE_LENGTH: 20,
  },

  /** 3D Renderer geometry & camera constants */
  RENDERER_3D: {
    CUBIE_SIZE: 0.94,
    CUBIE_SPACING: 1.0,
    STICKER_SIZE: 0.80,
    STICKER_DEPTH: 0.03,
    STICKER_OFFSET: 0.472,
    CORNER_BEVEL: 0.08,
    CAMERA_FOV: 38,
    CAMERA_DEFAULT_POS: [5.2, 4.3, 5.8] as readonly [number, number, number],
    CAMERA_MIN_DISTANCE: 4.2,
    CAMERA_MAX_DISTANCE: 13.5,
    CORE_COLOR_HEX: '#151821',
  },

  /** Standard Western Rubik's Cube reference colors (White top, Green front) */
  COLORS: {
    U: {
      code: 'U',
      hex: '#F8FAFC',
      rgb: [248, 250, 252],
      lab: [98.2, -0.3, -1.1],
      hsv: [210, 0.02, 0.99],
      labelFr: 'Blanc',
      labelEn: 'White',
      faceNameFr: 'Haut (U)',
      faceNameEn: 'Up (U)',
      scanHintFr: 'Centre Blanc vers la caméra · Vert en bas',
      scanHintEn: 'White center facing camera · Green at bottom',
    },
    R: {
      code: 'R',
      hex: '#DC2626',
      rgb: [220, 38, 38],
      lab: [48.5, 67.8, 49.4],
      hsv: [0, 0.83, 0.86],
      labelFr: 'Rouge',
      labelEn: 'Red',
      faceNameFr: 'Droite (R)',
      faceNameEn: 'Right (R)',
      scanHintFr: 'Centre Rouge vers la caméra · Blanc en haut',
      scanHintEn: 'Red center facing camera · White on top',
    },
    F: {
      code: 'F',
      hex: '#16A34A',
      rgb: [22, 163, 74],
      lab: [58.7, -55.4, 38.6],
      hsv: [142, 0.86, 0.64],
      labelFr: 'Vert',
      labelEn: 'Green',
      faceNameFr: 'Avant (F)',
      faceNameEn: 'Front (F)',
      scanHintFr: 'Centre Vert vers la caméra · Blanc en haut',
      scanHintEn: 'Green center facing camera · White on top',
    },
    D: {
      code: 'D',
      hex: '#FACC15',
      rgb: [250, 204, 21],
      lab: [83.6, 4.1, 82.9],
      hsv: [48, 0.92, 0.98],
      labelFr: 'Jaune',
      labelEn: 'Yellow',
      faceNameFr: 'Bas (D)',
      faceNameEn: 'Down (D)',
      scanHintFr: 'Centre Jaune vers la caméra · Vert en haut',
      scanHintEn: 'Yellow center facing camera · Green on top',
    },
    L: {
      code: 'L',
      hex: '#F97316',
      rgb: [249, 115, 22],
      lab: [64.8, 45.2, 67.3],
      hsv: [25, 0.91, 0.98],
      labelFr: 'Orange',
      labelEn: 'Orange',
      faceNameFr: 'Gauche (L)',
      faceNameEn: 'Left (L)',
      scanHintFr: 'Centre Orange vers la caméra · Blanc en haut',
      scanHintEn: 'Orange center facing camera · White on top',
    },
    B: {
      code: 'B',
      hex: '#2563EB',
      rgb: [37, 99, 235],
      lab: [45.9, 22.8, -73.6],
      hsv: [221, 0.84, 0.92],
      labelFr: 'Bleu',
      labelEn: 'Blue',
      faceNameFr: 'Arrière (B)',
      faceNameEn: 'Back (B)',
      scanHintFr: 'Centre Bleu vers la caméra · Blanc en haut',
      scanHintEn: 'Blue center facing camera · White on top',
    },
  } as Record<FaceCode, ColorReference>,
} as const;

export const SOLVED_CUBE_STRING =
  'UUUUUUUUURRRRRRRRRFFFFFFFFFDDDDDDDDDLLLLLLLLLBBBBBBBBB';
