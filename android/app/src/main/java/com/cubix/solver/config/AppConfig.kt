package com.cubix.solver.config

import com.cubix.solver.domain.model.CubeColor
import com.cubix.solver.domain.model.FaceType

/**
 * Single source of truth for all thresholds, dimensions, timings, and reference colors.
 * Zero hardcoded magic values elsewhere in the codebase.
 */
object AppConfig {

    // Cube geometry constants
    const val FACE_COUNT = 6
    const val GRID_SIZE = 3
    const val FACELETS_PER_FACE = 9
    const val TOTAL_FACELETS = 54
    const val CENTER_CELL_INDEX = 4

    val STANDARD_CAPTURE_ORDER: List<FaceType> = listOf(
        FaceType.U, FaceType.R, FaceType.F,
        FaceType.D, FaceType.L, FaceType.B
    )

    // CameraX viewfinder & ROI color sampling parameters
    object Vision {
        const val OVERLAY_GRID_FRACTION = 0.68f
        const val CELL_ROI_FRACTION = 0.36f
        const val ROI_SAMPLE_STEPS = 5
        const val LIVE_ANALYSIS_THROTTLE_MS = 220L
        const val WHITE_MAX_SATURATION = 0.22f
        const val WHITE_MIN_VALUE = 0.58f
        const val LUMINANCE_WEIGHT = 0.55f
        const val MAX_DELTA_E_CONFIDENCE = 45.0f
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
}
