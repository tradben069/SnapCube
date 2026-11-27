export type FaceCode = 'U' | 'R' | 'F' | 'D' | 'L' | 'B';

export interface FaceNeighbors {
  top: FaceCode;
  bottom: FaceCode;
  left: FaceCode;
  right: FaceCode;
}

export interface ColorReference {
  code: FaceCode;
  hex: string;
  rgb: readonly [number, number, number];
  /** Reference CIELAB (D65) calibrated for daylight / indoor lighting */
  lab: readonly [number, number, number];
  /** Reference HSV [hue 0..360, sat 0..1, val 0..1] */
  hsv: readonly [number, number, number];
  /** Exact physical neighbor center colors around this face when oriented properly */
  neighbors: FaceNeighbors;
}

export type CornerShotMotion = 'start' | 'turn_left' | 'flip_up_180' | 'turn_180';

export interface CornerShotConfig {
  index: number;
  id: number;
  topFace: FaceCode;
  leftFace: FaceCode;
  rightFace: FaceCode;
  /** Maps isometric 3x3 cell index (0..8) -> canonical Kociemba 0..8 index on topFace */
  topMap: readonly number[];
  /** Maps isometric 3x3 cell index (0..8) -> canonical Kociemba 0..8 index on leftFace */
  leftMap: readonly number[];
  /** Maps isometric 3x3 cell index (0..8) -> canonical Kociemba 0..8 index on rightFace */
  rightMap: readonly number[];
  motion: CornerShotMotion;
}

/**
 * Centralized configuration object (mirrors Android AppConfig.kt with zero magic values).
 */
export const APP_CONFIG = {
  /** Standard WCA / Kociemba 54-char storage sequence */
  FACE_ORDER: ['U', 'R', 'F', 'D', 'L', 'B'] as readonly FaceCode[],
  /** Natural ergonomic physical scan sequence (4 sides horizontally, then Top, then Bottom) */
  GUIDED_SCAN_ORDER: ['F', 'R', 'B', 'L', 'U', 'D'] as readonly FaceCode[],
  /**
   * 5 isometric 3-face corner photos covering all 6 faces with 2x-3x redundancy
   * (U:3x, R:3x, B:3x, F:2x, D:2x, L:2x) and 100% locked relative orientation.
   */
  CORNER_SHOTS: [
    {
      index: 0,
      id: 1,
      topFace: 'U',
      leftFace: 'F',
      rightFace: 'R',
      topMap: [0, 1, 2, 3, 4, 5, 6, 7, 8],
      leftMap: [0, 1, 2, 3, 4, 5, 6, 7, 8],
      rightMap: [0, 1, 2, 3, 4, 5, 6, 7, 8],
      motion: 'start',
    },
    {
      index: 1,
      id: 2,
      topFace: 'U',
      leftFace: 'R',
      rightFace: 'B',
      topMap: [6, 3, 0, 7, 4, 1, 8, 5, 2],
      leftMap: [0, 1, 2, 3, 4, 5, 6, 7, 8],
      rightMap: [0, 1, 2, 3, 4, 5, 6, 7, 8],
      motion: 'turn_left',
    },
    {
      index: 2,
      id: 3,
      topFace: 'U',
      leftFace: 'B',
      rightFace: 'L',
      topMap: [8, 7, 6, 5, 4, 3, 2, 1, 0],
      leftMap: [0, 1, 2, 3, 4, 5, 6, 7, 8],
      rightMap: [0, 1, 2, 3, 4, 5, 6, 7, 8],
      motion: 'turn_left',
    },
    {
      index: 3,
      id: 4,
      topFace: 'D',
      leftFace: 'F',
      rightFace: 'L',
      topMap: [8, 7, 6, 5, 4, 3, 2, 1, 0],
      leftMap: [8, 7, 6, 5, 4, 3, 2, 1, 0],
      rightMap: [8, 7, 6, 5, 4, 3, 2, 1, 0],
      motion: 'flip_up_180',
    },
    {
      index: 4,
      id: 5,
      topFace: 'D',
      leftFace: 'B',
      rightFace: 'R',
      topMap: [0, 1, 2, 3, 4, 5, 6, 7, 8],
      leftMap: [8, 7, 6, 5, 4, 3, 2, 1, 0],
      rightMap: [8, 7, 6, 5, 4, 3, 2, 1, 0],
      motion: 'turn_180',
    },
  ] as readonly CornerShotConfig[],
  CORNER_SHOT_COUNT: 5,
  FACE_COUNT: 6,
  GRID_SIZE: 3,
  FACELETS_PER_FACE: 9,
  TOTAL_FACELETS: 54,
  CENTER_INDEX_IN_FACE: 4,

  /** CameraX / WebRTC viewfinder & ROI sampling parameters */
  CAPTURE: {
    GRID_OVERLAY_FRACTION: 0.66,
    ISO_HEX_RADIUS_FRACTION: 0.40,
    CELL_ROI_FRACTION: 0.36,
    ISO_ROI_RADIUS_FRACTION: 0.055,
    SAMPLE_GRID_STEPS: 7,
    LIVE_PREVIEW_INTERVAL_MS: 220,
    MAX_DELTA_E_WARNING: 46,
    LOW_SATURATION_WHITE_THRESHOLD: 0.19,
    HIGH_VALUE_WHITE_THRESHOLD: 0.56,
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

  /** Physical hand-turn motion for each guided scan step */
  TURN_DIRECTION_TYPE: {
    F: 'start',
    R: 'turn_left',
    B: 'turn_left',
    L: 'turn_left',
    U: 'return_tilt_down',
    D: 'flip_up_180',
  } as Record<FaceCode, 'start' | 'turn_left' | 'return_tilt_down' | 'flip_up_180'>,

  /**
   * Multi-shade CIELAB (D65) prototype bank per face color.
   * Blue ('B') includes 8 calibrated shades: royal, deep navy, cobalt, sky/stickerless,
   * cerulean/cyan-blue, warm-lit muted blue, indigo, and pale glare-washed blue.
   */
  COLOR_PROTOTYPES: {
    U: [
      [98.2, -0.3, -1.1],   // Pure white
      [86.5, 1.4, 7.2],     // Warm indoor off-white
      [73.0, -0.8, -3.2],   // Shadowed cool white
    ],
    R: [
      [48.5, 67.8, 49.4],   // Classic Rubik's red
      [33.0, 54.5, 34.5],   // Deep crimson / shadowed red
      [54.2, 65.8, 30.5],   // Bright pinkish red
    ],
    F: [
      [58.7, -55.4, 38.6],  // Classic green
      [39.0, -42.5, 25.0],  // Dark forest green
      [73.5, -61.0, 51.5],  // Bright stickerless lime green
      [52.5, -47.5, 12.5],  // Cool emerald green
    ],
    D: [
      [83.6, 4.1, 82.9],    // Classic yellow
      [91.0, -8.8, 85.5],   // Bright lemon yellow
      [71.5, 8.8, 68.0],    // Warm shadowed yellow
    ],
    L: [
      [64.8, 45.2, 67.3],   // Classic orange
      [71.5, 48.0, 74.0],   // Bright fluorescent orange
      [57.0, 37.5, 57.5],   // Deep warm orange
    ],
    B: [
      [45.9, 22.8, -73.6],  // Royal / classic blue
      [20.5, 16.2, -46.8],  // Deep navy / dark blue
      [37.4, 24.1, -67.8],  // Cobalt / medium blue
      [72.0, -16.5, -39.5], // Sky / light stickerless blue
      [53.2, -13.8, -44.2], // Cerulean / ocean cyan-blue
      [43.0, -2.5, -31.8],  // Muted / warm-lit indoor blue
      [29.5, 34.0, -61.5],  // Indigo / violet-blue
      [71.5, -4.2, -33.6],  // Pale / glare-washed light blue
    ],
  } as Record<FaceCode, readonly (readonly [number, number, number])[]>,

  /** Standard Western Rubik's Cube reference colors (White top, Green front) */
  COLORS: {
    U: {
      code: 'U',
      hex: '#F8FAFC',
      rgb: [248, 250, 252],
      lab: [98.2, -0.3, -1.1],
      hsv: [210, 0.02, 0.99],
      neighbors: { top: 'B', bottom: 'F', left: 'L', right: 'R' },
    },
    R: {
      code: 'R',
      hex: '#DC2626',
      rgb: [220, 38, 38],
      lab: [48.5, 67.8, 49.4],
      hsv: [0, 0.83, 0.86],
      neighbors: { top: 'U', bottom: 'D', left: 'F', right: 'B' },
    },
    F: {
      code: 'F',
      hex: '#16A34A',
      rgb: [22, 163, 74],
      lab: [58.7, -55.4, 38.6],
      hsv: [142, 0.86, 0.64],
      neighbors: { top: 'U', bottom: 'D', left: 'L', right: 'R' },
    },
    D: {
      code: 'D',
      hex: '#FACC15',
      rgb: [250, 204, 21],
      lab: [83.6, 4.1, 82.9],
      hsv: [48, 0.92, 0.98],
      neighbors: { top: 'F', bottom: 'B', left: 'L', right: 'R' },
    },
    L: {
      code: 'L',
      hex: '#F97316',
      rgb: [249, 115, 22],
      lab: [64.8, 45.2, 67.3],
      hsv: [25, 0.91, 0.98],
      neighbors: { top: 'U', bottom: 'D', left: 'B', right: 'F' },
    },
    B: {
      code: 'B',
      hex: '#2563EB',
      rgb: [37, 99, 235],
      lab: [45.9, 22.8, -73.6],
      hsv: [221, 0.84, 0.92],
      neighbors: { top: 'U', bottom: 'D', left: 'R', right: 'L' },
    },
  } as Record<FaceCode, ColorReference>,
} as const;

export const SOLVED_CUBE_STRING =
  'UUUUUUUUURRRRRRRRRFFFFFFFFFDDDDDDDDDLLLLLLLLLBBBBBBBBB';
