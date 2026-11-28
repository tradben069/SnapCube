package com.cubix.solver.config

import com.cubix.solver.domain.model.CornerShotMotion
import com.cubix.solver.domain.model.CornerShotSpec
import com.cubix.solver.domain.model.CubeColor
import com.cubix.solver.domain.model.FaceType

/**
 * Single source of truth for all thresholds, dimensions, timings, neighbors, and reference colors.
 * Zero hardcoded magic values elsewhere in the codebase.
 */
object AppConfig {

    // Cube geometry constants
    const val FACE_COUNT = 6
    const val GRID_SIZE = 3
    const val FACELETS_PER_FACE = 9
    const val TOTAL_FACELETS = 54
    const val CENTER_CELL_INDEX = 4

    /** Canonical WCA / Kociemba storage order (54-char Singmaster layout) */
    val STANDARD_CAPTURE_ORDER: List<FaceType> = listOf(
        FaceType.U, FaceType.R, FaceType.F,
        FaceType.D, FaceType.L, FaceType.B
    )

    /** Natural physical hand-rotation order: Front -> Right -> Back -> Left -> Top -> Bottom */
    val GUIDED_CAPTURE_ORDER: List<FaceType> = listOf(
        FaceType.F, FaceType.R, FaceType.B,
        FaceType.L, FaceType.U, FaceType.D
    )

    data class FaceNeighbors(
        val top: FaceType,
        val bottom: FaceType,
        val left: FaceType,
        val right: FaceType
    )

    val FACE_NEIGHBORS: Map<FaceType, FaceNeighbors> = mapOf(
        FaceType.F to FaceNeighbors(top = FaceType.U, bottom = FaceType.D, left = FaceType.L, right = FaceType.R),
        FaceType.R to FaceNeighbors(top = FaceType.U, bottom = FaceType.D, left = FaceType.F, right = FaceType.B),
        FaceType.B to FaceNeighbors(top = FaceType.U, bottom = FaceType.D, left = FaceType.R, right = FaceType.L),
        FaceType.L to FaceNeighbors(top = FaceType.U, bottom = FaceType.D, left = FaceType.B, right = FaceType.F),
        FaceType.U to FaceNeighbors(top = FaceType.B, bottom = FaceType.F, left = FaceType.L, right = FaceType.R),
        FaceType.D to FaceNeighbors(top = FaceType.F, bottom = FaceType.B, left = FaceType.L, right = FaceType.R)
    )

    const val CORNER_SHOT_COUNT = 5

    /**
     * 5 canonical right-handed isometric 3-face corner shots.
     * Every face is photographed 2–3 times (U:3x, R:3x, B:3x, F:2x, D:2x, L:2x -> 135 readings for 54 stickers).
     * Index maps verified 50/50 against cubejs 3D orientation.
     */
    val CORNER_SHOTS: List<CornerShotSpec> = listOf(
        CornerShotSpec(
            id = 0,
            topFace = FaceType.U,
            leftFace = FaceType.F,
            rightFace = FaceType.R,
            topMap = intArrayOf(0, 1, 2, 3, 4, 5, 6, 7, 8),
            leftMap = intArrayOf(0, 1, 2, 3, 4, 5, 6, 7, 8),
            rightMap = intArrayOf(0, 1, 2, 3, 4, 5, 6, 7, 8),
            motion = CornerShotMotion.START
        ),
        CornerShotSpec(
            id = 1,
            topFace = FaceType.U,
            leftFace = FaceType.R,
            rightFace = FaceType.B,
            topMap = intArrayOf(6, 3, 0, 7, 4, 1, 8, 5, 2),
            leftMap = intArrayOf(0, 1, 2, 3, 4, 5, 6, 7, 8),
            rightMap = intArrayOf(0, 1, 2, 3, 4, 5, 6, 7, 8),
            motion = CornerShotMotion.TURN_LEFT
        ),
        CornerShotSpec(
            id = 2,
            topFace = FaceType.U,
            leftFace = FaceType.B,
            rightFace = FaceType.L,
            topMap = intArrayOf(8, 7, 6, 5, 4, 3, 2, 1, 0),
            leftMap = intArrayOf(0, 1, 2, 3, 4, 5, 6, 7, 8),
            rightMap = intArrayOf(0, 1, 2, 3, 4, 5, 6, 7, 8),
            motion = CornerShotMotion.TURN_LEFT
        ),
        CornerShotSpec(
            id = 3,
            topFace = FaceType.D,
            leftFace = FaceType.F,
            rightFace = FaceType.L,
            topMap = intArrayOf(8, 7, 6, 5, 4, 3, 2, 1, 0),
            leftMap = intArrayOf(8, 7, 6, 5, 4, 3, 2, 1, 0),
            rightMap = intArrayOf(8, 7, 6, 5, 4, 3, 2, 1, 0),
            motion = CornerShotMotion.FLIP_UP_180
        ),
        CornerShotSpec(
            id = 4,
            topFace = FaceType.D,
            leftFace = FaceType.B,
            rightFace = FaceType.R,
            topMap = intArrayOf(0, 1, 2, 3, 4, 5, 6, 7, 8),
            leftMap = intArrayOf(8, 7, 6, 5, 4, 3, 2, 1, 0),
            rightMap = intArrayOf(8, 7, 6, 5, 4, 3, 2, 1, 0),
            motion = CornerShotMotion.TURN_180
        )
    )

    // CameraX viewfinder & ROI color sampling parameters
    object Vision {
        const val OVERLAY_GRID_FRACTION = 0.66f
        const val CELL_ROI_FRACTION = 0.36f
        const val ROI_SAMPLE_STEPS = 7
        const val ISO_HEX_RADIUS_FRACTION = 0.40f
        const val ISO_ROI_RADIUS_FRACTION = 0.055f
        const val ISO_SAMPLE_STEPS = 5
        const val LIVE_ANALYSIS_THROTTLE_MS = 320L
        const val WHITE_MAX_SATURATION = 0.19f
        const val WHITE_MIN_VALUE = 0.56f
        const val LUMINANCE_WEIGHT = 0.44f
        const val CALIBRATED_LUMINANCE_WEIGHT = 0.44f
        const val MAX_DELTA_E_CONFIDENCE = 46.0f
    }

    // 3D animation & playback parameters
    object Animation {
        const val BASE_MOVE_DURATION_MS = 620L
        const val DOUBLE_MOVE_FACTOR = 1.35f
        const val INTER_MOVE_DELAY_MS = 140L
        const val MIN_SPEED_MULTIPLIER = 0.25f
        const val MAX_SPEED_MULTIPLIER = 3.0f
        const val DEFAULT_SPEED_MULTIPLIER = 1.0f
        const val DEMO_SCRAMBLE_MOVES = 20
    }

    // OpenGL ES 3D Renderer dimensions
    object Renderer3D {
        const val CUBIE_SIZE = 0.92f
        const val CUBIE_SPACING = 1.0f
        const val STICKER_SCALE = 0.82f
        const val STICKER_OFFSET = 0.468f
        const val CAMERA_DISTANCE = 8.4f
        const val INITIAL_PITCH_DEG = 28f
        const val INITIAL_YAW_DEG = -38f
        const val DRAG_SENSITIVITY = 0.42f
        const val FOV_Y_DEG = 40f
        const val Z_NEAR = 0.5f
        const val Z_FAR = 50f
    }

    // Calibrated CIELAB (D65) reference palette for the 6 cube stickers
    data class LabReference(val l: Float, val a: Float, val b: Float)

    val LAB_REFERENCES: Map<CubeColor, LabReference> = mapOf(
        CubeColor.WHITE  to LabReference(98.2f,  -0.3f,  -1.1f),
        CubeColor.RED    to LabReference(48.5f,  67.8f,  49.4f),
        CubeColor.GREEN  to LabReference(58.7f, -55.4f,  38.6f),
        CubeColor.YELLOW to LabReference(83.6f,   4.1f,  82.9f),
        CubeColor.ORANGE to LabReference(64.8f,  45.2f,  67.3f),
        CubeColor.BLUE   to LabReference(45.9f,  22.8f, -73.6f)
    )

    /**
     * Multi-shade CIELAB (D65) prototype bank covering all nuances of Blue
     * (royal, deep navy, cobalt, sky/stickerless, cerulean/cyan-blue, warm-lit, indigo, pale)
     * plus realistic indoor shades for the other 5 colors.
     */
    val COLOR_PROTOTYPES: Map<CubeColor, List<LabReference>> = mapOf(
        CubeColor.WHITE to listOf(
            LabReference(98.2f, -0.3f, -1.1f),
            LabReference(86.5f,  1.4f,  7.2f),
            LabReference(73.0f, -0.8f, -3.2f)
        ),
        CubeColor.RED to listOf(
            LabReference(48.5f, 67.8f, 49.4f),
            LabReference(33.0f, 54.5f, 34.5f),
            LabReference(54.2f, 65.8f, 30.5f)
        ),
        CubeColor.GREEN to listOf(
            LabReference(58.7f, -55.4f, 38.6f),
            LabReference(39.0f, -42.5f, 25.0f),
            LabReference(73.5f, -61.0f, 51.5f),
            LabReference(52.5f, -47.5f, 12.5f)
        ),
        CubeColor.YELLOW to listOf(
            LabReference(83.6f,  4.1f, 82.9f),
            LabReference(91.0f, -8.8f, 85.5f),
            LabReference(71.5f,  8.8f, 68.0f)
        ),
        CubeColor.ORANGE to listOf(
            LabReference(64.8f, 45.2f, 67.3f),
            LabReference(71.5f, 48.0f, 74.0f),
            LabReference(57.0f, 37.5f, 57.5f)
        ),
        CubeColor.BLUE to listOf(
            LabReference(45.9f,  22.8f, -73.6f), // Royal / classic blue
            LabReference(20.5f,  16.2f, -46.8f), // Deep navy / dark blue
            LabReference(37.4f,  24.1f, -67.8f), // Cobalt / medium blue
            LabReference(72.0f, -16.5f, -39.5f), // Sky / light stickerless blue
            LabReference(53.2f, -13.8f, -44.2f), // Cerulean / cyan-blue
            LabReference(43.0f,  -2.5f, -31.8f), // Warm-lit muted blue
            LabReference(29.5f,  34.0f, -61.5f), // Indigo / violet-blue
            LabReference(71.5f,  -4.2f, -33.6f)  // Pale / glare-washed blue
        )
    )

    // OpenGL RGBA float arrays for rendering each sticker
    val GL_COLORS: Map<CubeColor, FloatArray> = mapOf(
        CubeColor.WHITE  to floatArrayOf(0.97f, 0.98f, 0.99f, 1f),
        CubeColor.RED    to floatArrayOf(0.86f, 0.15f, 0.15f, 1f),
        CubeColor.GREEN  to floatArrayOf(0.09f, 0.64f, 0.29f, 1f),
        CubeColor.YELLOW to floatArrayOf(0.98f, 0.80f, 0.08f, 1f),
        CubeColor.ORANGE to floatArrayOf(0.98f, 0.45f, 0.09f, 1f),
        CubeColor.BLUE   to floatArrayOf(0.15f, 0.39f, 0.92f, 1f)
    )

    val GL_CORE_COLOR = floatArrayOf(0.08f, 0.10f, 0.13f, 1f)

    // Hybrid Freemium Monetization (Google Play Billing one-time lifetime + AdMob caps)
    object Monetization {
        const val PRO_PRODUCT_ID = "pro_version_lifetime"
        const val FREE_MAX_SPEED_MULTIPLIER = 1.5f
        const val INTERSTITIAL_MIN_SOLVES = 3
        const val INTERSTITIAL_MIN_INTERVAL_MS = 180_000L // 3 minutes
    }
}
