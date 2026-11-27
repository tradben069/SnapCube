import { AndroidSourceFile } from './androidCoreFiles';

export const ANDROID_UI_FILES: AndroidSourceFile[] = [
  {
    path: 'app/src/main/java/com/cubix/solver/ui/gl/Cube3DRenderer.kt',
    category: 'ui',
    language: 'kotlin',
    summaryFr: 'Rendu OpenGL ES 2.0 natif des 27 cubies, rotation tactile libre et animation fluide de tranches + AndroidView Compose',
    summaryEn: 'Native OpenGL ES 2.0 27-cubie renderer with drag rotation, smooth slice turns & Compose AndroidView',
    content: `package com.cubix.solver.ui.gl

import android.content.Context
import android.opengl.GLES20
import android.opengl.GLSurfaceView
import android.opengl.Matrix
import android.view.MotionEvent
import androidx.compose.runtime.Composable
import androidx.compose.ui.Modifier
import androidx.compose.ui.viewinterop.AndroidView
import com.cubix.solver.config.AppConfig
import com.cubix.solver.domain.model.CubeColor
import com.cubix.solver.domain.model.CubeMove
import com.cubix.solver.domain.model.FaceType
import com.cubix.solver.domain.model.TurnDirection
import java.nio.ByteBuffer
import java.nio.ByteOrder
import java.nio.FloatBuffer
import javax.microedition.khronos.egl.EGLConfig
import javax.microedition.khronos.opengles.GL10
import kotlin.math.pow

/**
 * OpenGL ES 2.0 Renderer modeling all 27 cubies with scanned sticker colors,
 * free touch rotation, and smooth cubic-eased ±90° / 180° slice turns.
 */
class Cube3DRenderer : GLSurfaceView.Renderer {

    @Volatile var facelets: List<CubeColor> = List(AppConfig.TOTAL_FACELETS) {
        AppConfig.STANDARD_CAPTURE_ORDER[it / 9].defaultColor
    }
    @Volatile var pitchDeg: Float = AppConfig.Renderer3D.INITIAL_PITCH_DEG
    @Volatile var yawDeg: Float = AppConfig.Renderer3D.INITIAL_YAW_DEG
    @Volatile var isDarkTheme: Boolean = true
    @Volatile var speedMultiplier: Float = AppConfig.Animation.DEFAULT_SPEED_MULTIPLIER

    private var activeMove: CubeMove? = null
    private var activeReversed: Boolean = false
    private var animStartTimeMs: Long = 0L
    private var animDurationMs: Long = AppConfig.Animation.BASE_MOVE_DURATION_MS
    var onMoveAnimationEnd: (() -> Unit)? = null

    private var program = 0
    private var posHandle = 0
    private var mvpHandle = 0
    private var colorHandle = 0

    private val projMatrix = FloatArray(16)
    private val viewMatrix = FloatArray(16)
    private val vpMatrix = FloatArray(16)
    private val modelMatrix = FloatArray(16)
    private val mvpMatrix = FloatArray(16)

    private lateinit var quadBuffer: FloatBuffer

    fun triggerMoveAnimation(move: CubeMove, reversed: Boolean = false) {
        activeMove = move
        activeReversed = reversed
        val base = if (move.direction == TurnDirection.DOUBLE) {
            (AppConfig.Animation.BASE_MOVE_DURATION_MS * AppConfig.Animation.DOUBLE_MOVE_FACTOR).toLong()
        } else {
            AppConfig.Animation.BASE_MOVE_DURATION_MS
        }
        animDurationMs = (base / speedMultiplier.coerceAtLeast(AppConfig.Animation.MIN_SPEED_MULTIPLIER)).toLong()
        animStartTimeMs = System.currentTimeMillis()
    }

    override fun onSurfaceCreated(gl: GL10?, config: EGLConfig?) {
        GLES20.glEnable(GLES20.GL_DEPTH_TEST)
        program = createProgram(VERTEX_SHADER, FRAGMENT_SHADER)
        posHandle = GLES20.glGetAttribLocation(program, "aPosition")
        mvpHandle = GLES20.glGetUniformLocation(program, "uMvpMatrix")
        colorHandle = GLES20.glGetUniformLocation(program, "uColor")

        val quad = floatArrayOf(
            -0.5f,  0.5f, 0f,
            -0.5f, -0.5f, 0f,
             0.5f, -0.5f, 0f,
            -0.5f,  0.5f, 0f,
             0.5f, -0.5f, 0f,
             0.5f,  0.5f, 0f
        )
        quadBuffer = ByteBuffer.allocateDirect(quad.size * 4)
            .order(ByteOrder.nativeOrder())
            .asFloatBuffer()
            .put(quad).apply { position(0) }
    }

    override fun onSurfaceChanged(gl: GL10?, width: Int, height: Int) {
        GLES20.glViewport(0, 0, width, height)
        val aspect = width.toFloat() / height.coerceAtLeast(1)
        Matrix.perspectiveM(
            projMatrix, 0,
            AppConfig.Renderer3D.FOV_Y_DEG, aspect,
            AppConfig.Renderer3D.Z_NEAR, AppConfig.Renderer3D.Z_FAR
        )
        Matrix.setLookAtM(
            viewMatrix, 0,
            0f, 0f, AppConfig.Renderer3D.CAMERA_DISTANCE,
            0f, 0f, 0f,
            0f, 1f, 0f
        )
        Matrix.multiplyMM(vpMatrix, 0, projMatrix, 0, viewMatrix, 0)
    }

    override fun onDrawFrame(gl: GL10?) {
        if (isDarkTheme) {
            GLES20.glClearColor(0.055f, 0.075f, 0.114f, 1f)
        } else {
            GLES20.glClearColor(0.933f, 0.945f, 0.965f, 1f)
        }
        GLES20.glClear(GLES20.GL_COLOR_BUFFER_BIT or GLES20.GL_DEPTH_BUFFER_BIT)
        GLES20.glUseProgram(program)

        var sliceAngle = 0f
        val anim = activeMove
        if (anim != null) {
            val rawT = ((System.currentTimeMillis() - animStartTimeMs).toFloat() / animDurationMs).coerceIn(0f, 1f)
            val eased = if (rawT < 0.5f) 4f * rawT * rawT * rawT else 1f - (-2f * rawT + 2f).pow(3) / 2f
            sliceAngle = computeSliceTargetAngle(anim, activeReversed) * eased
            if (rawT >= 1f) {
                activeMove = null
                onMoveAnimationEnd?.invoke()
            }
        }

        val currentFacelets = facelets
        for (gx in -1..1) {
            for (gy in -1..1) {
                for (gz in -1..1) {
                    drawCubie(gx, gy, gz, currentFacelets, anim, sliceAngle)
                }
            }
        }
    }

    private fun drawCubie(
        gx: Int, gy: Int, gz: Int,
        state: List<CubeColor>,
        anim: CubeMove?,
        sliceAngle: Float
    ) {
        Matrix.setIdentityM(modelMatrix, 0)
        Matrix.rotateM(modelMatrix, 0, pitchDeg, 1f, 0f, 0f)
        Matrix.rotateM(modelMatrix, 0, yawDeg, 0f, 1f, 0f)

        if (anim != null && isInSlice(anim.face, gx, gy, gz)) {
            when (anim.face) {
                FaceType.U, FaceType.D -> Matrix.rotateM(modelMatrix, 0, sliceAngle, 0f, 1f, 0f)
                FaceType.R, FaceType.L -> Matrix.rotateM(modelMatrix, 0, sliceAngle, 1f, 0f, 0f)
                FaceType.F, FaceType.B -> Matrix.rotateM(modelMatrix, 0, sliceAngle, 0f, 0f, 1f)
            }
        }

        Matrix.translateM(
            modelMatrix, 0,
            gx * AppConfig.Renderer3D.CUBIE_SPACING,
            gy * AppConfig.Renderer3D.CUBIE_SPACING,
            gz * AppConfig.Renderer3D.CUBIE_SPACING
        )

        val coreHalf = AppConfig.Renderer3D.CUBIE_SIZE / 2f
        val stickerOff = AppConfig.Renderer3D.STICKER_OFFSET
        val stickerScale = AppConfig.Renderer3D.STICKER_SCALE

        drawFaceQuad(0f, coreHalf, 0f, -90f, 1f, 0f, 0f, AppConfig.Renderer3D.CUBIE_SIZE, AppConfig.GL_CORE_COLOR)
        drawFaceQuad(0f, -coreHalf, 0f, 90f, 1f, 0f, 0f, AppConfig.Renderer3D.CUBIE_SIZE, AppConfig.GL_CORE_COLOR)
        drawFaceQuad(0f, 0f, coreHalf, 0f, 0f, 1f, 0f, AppConfig.Renderer3D.CUBIE_SIZE, AppConfig.GL_CORE_COLOR)
        drawFaceQuad(0f, 0f, -coreHalf, 180f, 0f, 1f, 0f, AppConfig.Renderer3D.CUBIE_SIZE, AppConfig.GL_CORE_COLOR)
        drawFaceQuad(coreHalf, 0f, 0f, 90f, 0f, 1f, 0f, AppConfig.Renderer3D.CUBIE_SIZE, AppConfig.GL_CORE_COLOR)
        drawFaceQuad(-coreHalf, 0f, 0f, -90f, 0f, 1f, 0f, AppConfig.Renderer3D.CUBIE_SIZE, AppConfig.GL_CORE_COLOR)

        if (gy == 1)  drawFaceQuad(0f, stickerOff, 0f, -90f, 1f, 0f, 0f, stickerScale, AppConfig.GL_COLORS.getValue(state[(gz + 1) * 3 + (gx + 1)]))
        if (gy == -1) drawFaceQuad(0f, -stickerOff, 0f, 90f, 1f, 0f, 0f, stickerScale, AppConfig.GL_COLORS.getValue(state[27 + (1 - gz) * 3 + (gx + 1)]))
        if (gz == 1)  drawFaceQuad(0f, 0f, stickerOff, 0f, 0f, 1f, 0f, stickerScale, AppConfig.GL_COLORS.getValue(state[18 + (1 - gy) * 3 + (gx + 1)]))
        if (gz == -1) drawFaceQuad(0f, 0f, -stickerOff, 180f, 0f, 1f, 0f, stickerScale, AppConfig.GL_COLORS.getValue(state[45 + (1 - gy) * 3 + (1 - gx)]))
        if (gx == 1)  drawFaceQuad(stickerOff, 0f, 0f, 90f, 0f, 1f, 0f, stickerScale, AppConfig.GL_COLORS.getValue(state[9 + (1 - gy) * 3 + (1 - gz)]))
        if (gx == -1) drawFaceQuad(-stickerOff, 0f, 0f, -90f, 0f, 1f, 0f, stickerScale, AppConfig.GL_COLORS.getValue(state[36 + (1 - gy) * 3 + (gz + 1)]))
    }

    private fun drawFaceQuad(
        tx: Float, ty: Float, tz: Float,
        angle: Float, rx: Float, ry: Float, rz: Float,
        scale: Float, color: FloatArray
    ) {
        val local = modelMatrix.copyOf()
        Matrix.translateM(local, 0, tx, ty, tz)
        if (angle != 0f) Matrix.rotateM(local, 0, angle, rx, ry, rz)
        Matrix.scaleM(local, 0, scale, scale, 1f)
        Matrix.multiplyMM(mvpMatrix, 0, vpMatrix, 0, local, 0)

        GLES20.glUniformMatrix4fv(mvpHandle, 1, false, mvpMatrix, 0)
        GLES20.glUniform4fv(colorHandle, 1, color, 0)
        GLES20.glEnableVertexAttribArray(posHandle)
        GLES20.glVertexAttribPointer(posHandle, 3, GLES20.GL_FLOAT, false, 12, quadBuffer)
        GLES20.glDrawArrays(GLES20.GL_TRIANGLES, 0, 6)
    }

    private fun isInSlice(face: FaceType, gx: Int, gy: Int, gz: Int): Boolean = when (face) {
        FaceType.U -> gy == 1
        FaceType.D -> gy == -1
        FaceType.R -> gx == 1
        FaceType.L -> gx == -1
        FaceType.F -> gz == 1
        FaceType.B -> gz == -1
    }

    private fun computeSliceTargetAngle(move: CubeMove, reversed: Boolean): Float {
        val sign = when (move.face) {
            FaceType.U, FaceType.R, FaceType.F -> -1f
            FaceType.D, FaceType.L, FaceType.B -> 1f
        }
        val mult = when (move.direction) {
            TurnDirection.CW -> 1f
            TurnDirection.CCW -> -1f
            TurnDirection.DOUBLE -> 2f
        }
        return sign * mult * 90f * if (reversed) -1f else 1f
    }

    private fun createProgram(vertexSrc: String, fragmentSrc: String): Int {
        fun compile(type: Int, src: String): Int {
            val shader = GLES20.glCreateShader(type)
            GLES20.glShaderSource(shader, src)
            GLES20.glCompileShader(shader)
            return shader
        }
        val program = GLES20.glCreateProgram()
        GLES20.glAttachShader(program, compile(GLES20.GL_VERTEX_SHADER, vertexSrc))
        GLES20.glAttachShader(program, compile(GLES20.GL_FRAGMENT_SHADER, fragmentSrc))
        GLES20.glLinkProgram(program)
        return program
    }

    companion object {
        private const val VERTEX_SHADER = """
            uniform mat4 uMvpMatrix;
            attribute vec4 aPosition;
            void main() { gl_Position = uMvpMatrix * aPosition; }
        """
        private const val FRAGMENT_SHADER = """
            precision mediump float;
            uniform vec4 uColor;
            void main() { gl_FragColor = uColor; }
        """
    }
}

class InteractiveCubeGLView(context: Context) : GLSurfaceView(context) {
    val cubeRenderer = Cube3DRenderer()
    private var prevX = 0f
    private var prevY = 0f

    init {
        setEGLContextClientVersion(2)
        setRenderer(cubeRenderer)
        renderMode = RENDERMODE_CONTINUOUSLY
    }

    override fun onTouchEvent(event: MotionEvent): Boolean {
        when (event.action) {
            MotionEvent.ACTION_DOWN -> {
                prevX = event.x; prevY = event.y
            }
            MotionEvent.ACTION_MOVE -> {
                val dx = event.x - prevX
                val dy = event.y - prevY
                cubeRenderer.yawDeg += dx * AppConfig.Renderer3D.DRAG_SENSITIVITY
                cubeRenderer.pitchDeg = (cubeRenderer.pitchDeg + dy * AppConfig.Renderer3D.DRAG_SENSITIVITY)
                    .coerceIn(-85f, 85f)
                prevX = event.x; prevY = event.y
            }
        }
        return true
    }
}

@Composable
fun Cube3DView(
    facelets: List<CubeColor>,
    activeAnimation: Pair<CubeMove, Boolean>?,
    speedMultiplier: Float,
    isDarkTheme: Boolean,
    onAnimationFinished: () -> Unit,
    modifier: Modifier = Modifier
) {
    AndroidView(
        modifier = modifier,
        factory = { context ->
            InteractiveCubeGLView(context).apply {
                cubeRenderer.onMoveAnimationEnd = { post { onAnimationFinished() } }
            }
        },
        update = { glView ->
            glView.cubeRenderer.facelets = facelets
            glView.cubeRenderer.isDarkTheme = isDarkTheme
            glView.cubeRenderer.speedMultiplier = speedMultiplier
            activeAnimation?.let { (move, reversed) ->
                glView.cubeRenderer.triggerMoveAnimation(move, reversed)
            }
        }
    )
}
`,
  },
  {
    path: 'app/src/main/java/com/cubix/solver/ui/viewmodel/CubeViewModel.kt',
    category: 'ui',
    language: 'kotlin',
    summaryFr: 'ViewModel MVVM (StateFlow) : authentification, 5 langues + RTL, calibration 6 centres et rotation de face',
    summaryEn: 'Clean MVVM ViewModel: login state, 5 languages + RTL, 6-center adaptive calibration & face rotation',
    content: `package com.cubix.solver.ui.viewmodel

import android.graphics.Bitmap
import androidx.lifecycle.ViewModel
import androidx.lifecycle.viewModelScope
import com.cubix.solver.config.AppConfig
import com.cubix.solver.domain.model.AppLanguage
import com.cubix.solver.domain.model.AppScreen
import com.cubix.solver.domain.model.CubeColor
import com.cubix.solver.domain.model.CubeMove
import com.cubix.solver.domain.model.FaceType
import com.cubix.solver.domain.model.ValidationReport
import com.cubix.solver.domain.solver.CubeSolver
import com.cubix.solver.domain.solver.CubeValidator
import com.cubix.solver.domain.solver.SolutionPlan
import com.cubix.solver.domain.vision.ColorDetector
import com.cubix.solver.domain.vision.SampledCell
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.Job
import kotlinx.coroutines.delay
import kotlinx.coroutines.flow.MutableStateFlow
import kotlinx.coroutines.flow.StateFlow
import kotlinx.coroutines.flow.asStateFlow
import kotlinx.coroutines.flow.update
import kotlinx.coroutines.launch
import kotlinx.coroutines.withContext

data class CubeUiState(
    val currentScreen: AppScreen = AppScreen.LOGIN,
    val isAuthenticated: Boolean = false,
    val isGuest: Boolean = false,
    val accountName: String = "",
    val isDarkTheme: Boolean = true,
    val language: AppLanguage = AppLanguage.FR,
    val activeGuidedIndex: Int = 0,
    val facelets: List<CubeColor> = List(AppConfig.TOTAL_FACELETS) {
        AppConfig.STANDARD_CAPTURE_ORDER[it / 9].defaultColor
    },
    val capturedFaces: Set<FaceType> = emptySet(),
    val rawSamplesByFace: Map<FaceType, List<SampledCell>> = emptyMap(),
    val isCalibrated: Boolean = false,
    val validation: ValidationReport = CubeValidator().validate(
        List(AppConfig.TOTAL_FACELETS) { AppConfig.STANDARD_CAPTURE_ORDER[it / 9].defaultColor }
    ),
    val isSolving: Boolean = false,
    val solutionPlan: SolutionPlan? = null,
    val currentStep: Int = 0,
    val isPlaying: Boolean = false,
    val speedMultiplier: Float = AppConfig.Animation.DEFAULT_SPEED_MULTIPLIER,
    val activeAnimation: Pair<CubeMove, Boolean>? = null
) {
    val activeScanFace: FaceType get() = AppConfig.GUIDED_CAPTURE_ORDER[activeGuidedIndex]
    val totalMoves: Int get() = solutionPlan?.moves?.size ?: 0
    val remainingMoves: Int get() = (totalMoves - currentStep).coerceAtLeast(0)
    val displayedFacelets: List<CubeColor>
        get() = solutionPlan?.statesByStep?.getOrNull(currentStep) ?: facelets
    val nextMove: CubeMove?
        get() = solutionPlan?.moves?.getOrNull(currentStep)
}

class CubeViewModel(
    private val colorDetector: ColorDetector = ColorDetector(),
    private val validator: CubeValidator = CubeValidator(),
    private val solver: CubeSolver = CubeSolver()
) : ViewModel() {

    private val _uiState = MutableStateFlow(CubeUiState())
    val uiState: StateFlow<CubeUiState> = _uiState.asStateFlow()

    private var pendingStep: Int? = null
    private var autoPlayJob: Job? = null

    fun restorePreferences(name: String, isGuest: Boolean, language: AppLanguage, isDark: Boolean) {
        val loggedIn = name.isNotBlank()
        _uiState.update {
            it.copy(
                accountName = name,
                isAuthenticated = loggedIn,
                isGuest = !loggedIn && isGuest,
                language = language,
                isDarkTheme = isDark,
                currentScreen = if (loggedIn || isGuest) AppScreen.SCANNER else AppScreen.LOGIN
            )
        }
    }

    fun signInLocal(name: String) {
        val clean = name.trim().ifEmpty { "Cubix" }
        _uiState.update {
            it.copy(
                accountName = clean,
                isAuthenticated = true,
                isGuest = false,
                currentScreen = AppScreen.SCANNER
            )
        }
    }

    fun continueAsGuest() {
        _uiState.update {
            it.copy(
                accountName = "",
                isAuthenticated = false,
                isGuest = true,
                currentScreen = AppScreen.SCANNER
            )
        }
    }

    fun signOut() {
        stopPlayback()
        _uiState.update {
            it.copy(
                accountName = "",
                isAuthenticated = false,
                isGuest = false,
                currentScreen = AppScreen.LOGIN
            )
        }
    }

    fun navigateTo(screen: AppScreen) {
        stopPlayback()
        _uiState.update { it.copy(currentScreen = screen) }
    }

    fun toggleTheme() = _uiState.update { it.copy(isDarkTheme = !it.isDarkTheme) }

    fun selectLanguage(lang: AppLanguage) = _uiState.update { it.copy(language = lang) }

    fun selectGuidedFace(index: Int) = _uiState.update {
        it.copy(activeGuidedIndex = index.coerceIn(0, AppConfig.FACE_COUNT - 1))
    }

    fun processCapturedBitmap(bitmap: Bitmap) {
        viewModelScope.launch {
            val current = _uiState.value
            val targetFace = current.activeScanFace
            val storageFaceIdx = AppConfig.STANDARD_CAPTURE_ORDER.indexOf(targetFace)

            val calibratedCenters = mutableMapOf<CubeColor, AppConfig.LabReference>()
            current.rawSamplesByFace.forEach { (face, samples) ->
                if (samples.size == AppConfig.FACELETS_PER_FACE) {
                    calibratedCenters[face.defaultColor] = samples[AppConfig.CENTER_CELL_INDEX].lab
                }
            }

            val result = withContext(Dispatchers.Default) {
                colorDetector.detectFaceColors(bitmap, calibratedCenters)
            }

            val updatedRaw = current.rawSamplesByFace + (targetFace to result.samples)
            val updatedList = current.facelets.toMutableList()
            result.colors.forEachIndexed { cellIdx, color ->
                updatedList[storageFaceIdx * 9 + cellIdx] =
                    if (cellIdx == AppConfig.CENTER_CELL_INDEX) targetFace.defaultColor else color
            }

            val hasAll6 = updatedRaw.size == AppConfig.FACE_COUNT
            val finalFacelets = if (hasAll6) {
                colorDetector.reclassifyFromCenters(updatedRaw, updatedList)
            } else {
                updatedList
            }

            _uiState.update { state ->
                val nextCaptured = state.capturedFaces + targetFace
                val nextIdx = (state.activeGuidedIndex + 1).coerceAtMost(AppConfig.FACE_COUNT - 1)
                state.copy(
                    facelets = finalFacelets,
                    capturedFaces = nextCaptured,
                    rawSamplesByFace = updatedRaw,
                    isCalibrated = hasAll6 || state.isCalibrated,
                    validation = validator.validate(finalFacelets),
                    activeGuidedIndex = nextIdx
                )
            }
        }
    }

    fun recalibrateFromCenters() {
        _uiState.update { state ->
            if (state.rawSamplesByFace.isEmpty()) return@update state
            val recalibrated = colorDetector.reclassifyFromCenters(state.rawSamplesByFace, state.facelets)
            state.copy(
                facelets = recalibrated,
                isCalibrated = true,
                validation = validator.validate(recalibrated)
            )
        }
    }

    fun rotateFace90(faceIdx: Int) {
        _uiState.update { state ->
            val rotated = validator.rotateFaceCW(state.facelets, faceIdx)
            state.copy(facelets = rotated, validation = validator.validate(rotated))
        }
    }

    fun updateFacelet(globalIndex: Int, newColor: CubeColor) {
        _uiState.update { state ->
            val updated = state.facelets.toMutableList()
            updated[globalIndex] = newColor
            state.copy(facelets = updated, validation = validator.validate(updated))
        }
    }

    fun launchDemoMode() {
        stopPlayback()
        viewModelScope.launch {
            _uiState.update { it.copy(isSolving = true) }
            val plan = withContext(Dispatchers.Default) { solver.createDemoScramble() }
            _uiState.update {
                it.copy(
                    isSolving = false,
                    facelets = plan.initialState,
                    capturedFaces = AppConfig.STANDARD_CAPTURE_ORDER.toSet(),
                    rawSamplesByFace = emptyMap(),
                    isCalibrated = false,
                    validation = validator.validate(plan.initialState),
                    solutionPlan = plan,
                    currentStep = 0,
                    isPlaying = false,
                    activeAnimation = null,
                    currentScreen = AppScreen.PLAYER
                )
            }
        }
    }

    fun solveValidatedCube() {
        val report = _uiState.value.validation
        val canonical = report.canonicalStateString ?: return
        if (!report.isValid || report.isSolved) return

        stopPlayback()
        viewModelScope.launch {
            _uiState.update { it.copy(isSolving = true) }
            val plan = withContext(Dispatchers.Default) {
                solver.solveState(_uiState.value.facelets, canonical)
            }
            _uiState.update {
                it.copy(
                    isSolving = false,
                    solutionPlan = plan,
                    currentStep = 0,
                    isPlaying = false,
                    activeAnimation = null,
                    currentScreen = AppScreen.PLAYER
                )
            }
        }
    }

    fun setSpeedMultiplier(speed: Float) {
        _uiState.update {
            it.copy(
                speedMultiplier = speed.coerceIn(
                    AppConfig.Animation.MIN_SPEED_MULTIPLIER,
                    AppConfig.Animation.MAX_SPEED_MULTIPLIER
                )
            )
        }
    }

    fun togglePlayPause() {
        val state = _uiState.value
        if (state.totalMoves == 0) return
        if (state.isPlaying) {
            stopPlayback()
        } else {
            if (state.currentStep >= state.totalMoves) {
                _uiState.update { it.copy(currentStep = 0) }
            }
            _uiState.update { it.copy(isPlaying = true) }
            scheduleNextAutoMove()
        }
    }

    fun stepForward() {
        val state = _uiState.value
        if (state.activeAnimation != null || state.currentStep >= state.totalMoves) return
        stopPlayback()
        val move = state.solutionPlan?.moves?.get(state.currentStep) ?: return
        pendingStep = state.currentStep + 1
        _uiState.update { it.copy(activeAnimation = move to false) }
    }

    fun stepBackward() {
        val state = _uiState.value
        if (state.activeAnimation != null || state.currentStep <= 0) return
        stopPlayback()
        val move = state.solutionPlan?.moves?.get(state.currentStep - 1) ?: return
        pendingStep = state.currentStep - 1
        _uiState.update { it.copy(activeAnimation = move to true) }
    }

    fun restartSolution() {
        stopPlayback()
        pendingStep = null
        _uiState.update { it.copy(currentStep = 0, activeAnimation = null) }
    }

    fun jumpToStep(step: Int) {
        stopPlayback()
        pendingStep = null
        _uiState.update {
            it.copy(currentStep = step.coerceIn(0, it.totalMoves), activeAnimation = null)
        }
    }

    fun onMoveAnimationCompleted() {
        val target = pendingStep
        pendingStep = null
        _uiState.update { state ->
            val newStep = target ?: state.currentStep
            val finished = newStep >= state.totalMoves
            state.copy(
                currentStep = newStep,
                activeAnimation = null,
                isPlaying = if (finished) false else state.isPlaying
            )
        }
        if (_uiState.value.isPlaying) {
            scheduleNextAutoMove()
        }
    }

    private fun scheduleNextAutoMove() {
        autoPlayJob?.cancel()
        autoPlayJob = viewModelScope.launch {
            val state = _uiState.value
            val pause = (AppConfig.Animation.INTER_MOVE_DELAY_MS / state.speedMultiplier).toLong()
            delay(pause.coerceAtLeast(40L))
            val latest = _uiState.value
            if (!latest.isPlaying || latest.currentStep >= latest.totalMoves) return@launch
            val move = latest.solutionPlan?.moves?.get(latest.currentStep) ?: return@launch
            pendingStep = latest.currentStep + 1
            _uiState.update { it.copy(activeAnimation = move to false) }
        }
    }

    private fun stopPlayback() {
        autoPlayJob?.cancel()
        autoPlayJob = null
        _uiState.update { it.copy(isPlaying = false) }
    }
}
`,
  },
  {
    path: 'app/src/main/java/com/cubix/solver/ui/screens/LoginScreen.kt',
    category: 'ui',
    language: 'kotlin',
    summaryFr: 'Écran de connexion Material 3 avec sélection des 5 langues (FR/EN/AR RTL/ES/DE), thème et mode invité',
    summaryEn: 'Material 3 Login screen with 5-language picker (FR/EN/AR RTL/ES/DE), theme toggle & Guest mode',
    content: `package com.cubix.solver.ui.screens

import androidx.compose.foundation.Canvas
import androidx.compose.foundation.layout.*
import androidx.compose.foundation.lazy.LazyRow
import androidx.compose.foundation.lazy.items
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.filled.DarkMode
import androidx.compose.material.icons.filled.LightMode
import androidx.compose.material.icons.filled.Login
import androidx.compose.material.icons.filled.PersonOutline
import androidx.compose.material3.*
import androidx.compose.runtime.*
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.Path
import androidx.compose.ui.graphics.drawscope.Stroke
import androidx.compose.ui.res.stringResource
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.style.TextAlign
import androidx.compose.ui.unit.dp
import com.cubix.solver.R
import com.cubix.solver.config.AppConfig
import com.cubix.solver.domain.model.AppLanguage
import com.cubix.solver.domain.model.FaceType

@Composable
fun LoginScreen(
    language: AppLanguage,
    isDarkTheme: Boolean,
    onSelectLanguage: (AppLanguage) -> Unit,
    onToggleTheme: () -> Unit,
    onSignIn: (String) -> Unit,
    onContinueGuest: () -> Unit
) {
    var nameInput by remember { mutableStateOf("") }

    Surface(
        modifier = Modifier.fillMaxSize(),
        color = MaterialTheme.colorScheme.background
    ) {
        Column(
            modifier = Modifier
                .fillMaxSize()
                .padding(20.dp),
            verticalArrangement = Arrangement.SpaceBetween
        ) {
            // Top bar: 5 languages + Theme toggle
            Row(
                modifier = Modifier.fillMaxWidth(),
                verticalAlignment = Alignment.CenterVertically,
                horizontalArrangement = Arrangement.SpaceBetween
            ) {
                LazyRow(
                    modifier = Modifier.weight(1f),
                    horizontalArrangement = Arrangement.spacedBy(6.dp)
                ) {
                    items(AppLanguage.entries) { item ->
                        FilterChip(
                            selected = item == language,
                            onClick = { onSelectLanguage(item) },
                            label = { Text(item.nativeName) }
                        )
                    }
                }
                IconButton(onClick = onToggleTheme) {
                    Icon(
                        imageVector = if (isDarkTheme) Icons.Default.LightMode else Icons.Default.DarkMode,
                        contentDescription = null
                    )
                }
            }

            // Center Login Card
            Card(
                shape = RoundedCornerShape(24.dp),
                colors = CardDefaults.cardColors(containerColor = MaterialTheme.colorScheme.surface),
                modifier = Modifier.fillMaxWidth()
            ) {
                Column(
                    modifier = Modifier
                        .fillMaxWidth()
                        .padding(24.dp),
                    horizontalAlignment = Alignment.CenterHorizontally,
                    verticalArrangement = Arrangement.spacedBy(14.dp)
                ) {
                    IsometricCubeWatermark(
                        activeFace = FaceType.F,
                        modifier = Modifier.size(88.dp)
                    )

                    Text(
                        text = stringResource(R.string.login_title),
                        style = MaterialTheme.typography.headlineSmall,
                        fontWeight = FontWeight.Bold,
                        textAlign = TextAlign.Center
                    )

                    Text(
                        text = stringResource(R.string.login_subtitle),
                        style = MaterialTheme.typography.bodyMedium,
                        color = MaterialTheme.colorScheme.onSurfaceVariant,
                        textAlign = TextAlign.Center
                    )

                    OutlinedTextField(
                        value = nameInput,
                        onValueChange = { nameInput = it },
                        label = { Text(stringResource(R.string.login_name_label)) },
                        singleLine = true,
                        shape = RoundedCornerShape(14.dp),
                        modifier = Modifier.fillMaxWidth()
                    )

                    Button(
                        onClick = { onSignIn(nameInput) },
                        shape = RoundedCornerShape(14.dp),
                        modifier = Modifier.fillMaxWidth().height(50.dp)
                    ) {
                        Icon(Icons.Default.Login, contentDescription = null)
                        Spacer(Modifier.width(8.dp))
                        Text(stringResource(R.string.login_cta))
                    }

                    OutlinedButton(
                        onClick = onContinueGuest,
                        shape = RoundedCornerShape(14.dp),
                        modifier = Modifier.fillMaxWidth().height(50.dp)
                    ) {
                        Icon(Icons.Default.PersonOutline, contentDescription = null)
                        Spacer(Modifier.width(8.dp))
                        Text(stringResource(R.string.login_guest))
                    }
                }
            }

            Text(
                text = "3×3×3 CIELAB · OpenGL ES 2.0 · FR / EN / عربي / ES / DE",
                style = MaterialTheme.typography.labelSmall,
                color = MaterialTheme.colorScheme.onSurfaceVariant,
                textAlign = TextAlign.Center,
                modifier = Modifier.fillMaxWidth()
            )
        }
    }
}

/**
 * Reusable visual 3D isometric cube watermark showing the active face + top & right neighbor colors.
 */
@Composable
fun IsometricCubeWatermark(
    activeFace: FaceType,
    modifier: Modifier = Modifier,
    alpha: Float = 1f
) {
    val neighbors = AppConfig.FACE_NEIGHBORS.getValue(activeFace)
    val frontColor = activeFace.defaultColor.composeColor.copy(alpha = alpha)
    val topColor = neighbors.top.defaultColor.composeColor.copy(alpha = alpha * 0.9f)
    val rightColor = neighbors.right.defaultColor.composeColor.copy(alpha = alpha * 0.78f)

    Canvas(modifier = modifier) {
        val w = size.width
        val h = size.height

        val topPath = Path().apply {
            moveTo(w * 0.18f, h * 0.30f)
            lineTo(w * 0.52f, h * 0.13f)
            lineTo(w * 0.86f, h * 0.30f)
            lineTo(w * 0.52f, h * 0.47f)
            close()
        }
        drawPath(topPath, color = topColor)
        drawPath(topPath, color = Color(0xFF0F172A).copy(alpha = alpha), style = Stroke(width = 3f))

        val frontPath = Path().apply {
            moveTo(w * 0.18f, h * 0.30f)
            lineTo(w * 0.52f, h * 0.47f)
            lineTo(w * 0.52f, h * 0.86f)
            lineTo(w * 0.18f, h * 0.69f)
            close()
        }
        drawPath(frontPath, color = frontColor)
        drawPath(frontPath, color = Color.White.copy(alpha = alpha), style = Stroke(width = 4f))

        val rightPath = Path().apply {
            moveTo(w * 0.52f, h * 0.47f)
            lineTo(w * 0.86f, h * 0.30f)
            lineTo(w * 0.86f, h * 0.69f)
            lineTo(w * 0.52f, h * 0.86f)
            close()
        }
        drawPath(rightPath, color = rightColor)
        drawPath(rightPath, color = Color(0xFF0F172A).copy(alpha = alpha), style = Stroke(width = 3f))
    }
}
`,
  },
  {
    path: 'app/src/main/java/com/cubix/solver/ui/screens/CameraScannerScreen.kt',
    category: 'ui',
    language: 'kotlin',
    summaryFr: 'Écran CameraX avec filigrane 3D du cube, 4 bordures voisines colorées, guidage de rotation et import Galerie',
    summaryEn: 'CameraX screen with visual 3D cube watermark, 4 colored neighbor edge strips, turn coaching & Gallery',
    content: `package com.cubix.solver.ui.screens

import android.Manifest
import android.content.pm.PackageManager
import android.graphics.ImageDecoder
import android.net.Uri
import android.os.Build
import android.provider.MediaStore
import androidx.activity.compose.rememberLauncherForActivityResult
import androidx.activity.result.contract.ActivityResultContracts
import androidx.camera.core.CameraSelector
import androidx.camera.core.ImageCapture
import androidx.camera.core.Preview
import androidx.camera.lifecycle.ProcessCameraProvider
import androidx.camera.view.PreviewView
import androidx.compose.foundation.Canvas
import androidx.compose.foundation.background
import androidx.compose.foundation.border
import androidx.compose.foundation.layout.*
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.filled.CameraAlt
import androidx.compose.material.icons.filled.Check
import androidx.compose.material.icons.filled.PhotoLibrary
import androidx.compose.material.icons.filled.Shuffle
import androidx.compose.material3.*
import androidx.compose.runtime.*
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.geometry.CornerRadius
import androidx.compose.ui.geometry.Offset
import androidx.compose.ui.geometry.Size
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.res.stringResource
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.unit.dp
import androidx.compose.ui.viewinterop.AndroidView
import androidx.core.content.ContextCompat
import androidx.lifecycle.compose.LocalLifecycleOwner
import com.cubix.solver.R
import com.cubix.solver.config.AppConfig
import com.cubix.solver.ui.viewmodel.CubeUiState

@Composable
fun CameraScannerScreen(
    state: CubeUiState,
    onSelectFace: (Int) -> Unit,
    onBitmapCaptured: (android.graphics.Bitmap) -> Unit,
    onLaunchDemo: () -> Unit,
    onProceedToValidation: () -> Unit
) {
    val context = LocalContext.current
    val lifecycleOwner = LocalLifecycleOwner.current
    var previewViewRef by remember { mutableStateOf<PreviewView?>(null) }
    var hasCameraPermission by remember {
        mutableStateOf(
            ContextCompat.checkSelfPermission(context, Manifest.permission.CAMERA) ==
                PackageManager.PERMISSION_GRANTED
        )
    }

    val permissionLauncher = rememberLauncherForActivityResult(
        contract = ActivityResultContracts.RequestPermission()
    ) { granted ->
        hasCameraPermission = granted
    }

    LaunchedEffect(Unit) {
        if (!hasCameraPermission) {
            permissionLauncher.launch(Manifest.permission.CAMERA)
        }
    }

    val galleryLauncher = rememberLauncherForActivityResult(
        contract = ActivityResultContracts.GetContent()
    ) { uri: Uri? ->
        uri ?: return@rememberLauncherForActivityResult
        val bitmap = if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.P) {
            ImageDecoder.decodeBitmap(ImageDecoder.createSource(context.contentResolver, uri))
                .copy(android.graphics.Bitmap.Config.ARGB_8888, false)
        } else {
            @Suppress("DEPRECATION")
            MediaStore.Images.Media.getBitmap(context.contentResolver, uri)
        }
        onBitmapCaptured(bitmap)
    }

    val activeFace = state.activeScanFace
    val neighbors = AppConfig.FACE_NEIGHBORS.getValue(activeFace)

    Column(
        modifier = Modifier
            .fillMaxSize()
            .padding(14.dp),
        verticalArrangement = Arrangement.spacedBy(10.dp)
    ) {
        // Visual 6-face color progress bar (zero cryptic U/R/L codes)
        Row(
            modifier = Modifier.fillMaxWidth(),
            horizontalArrangement = Arrangement.spacedBy(6.dp)
        ) {
            AppConfig.GUIDED_CAPTURE_ORDER.forEachIndexed { idx, face ->
                val selected = idx == state.activeGuidedIndex
                val done = face in state.capturedFaces
                FilledTonalButton(
                    onClick = { onSelectFace(idx) },
                    modifier = Modifier.weight(1f).height(42.dp),
                    contentPadding = PaddingValues(horizontal = 4.dp, vertical = 4.dp),
                    colors = ButtonDefaults.filledTonalButtonColors(
                        containerColor = if (selected) MaterialTheme.colorScheme.primary
                        else MaterialTheme.colorScheme.surfaceVariant
                    )
                ) {
                    Box(
                        modifier = Modifier
                            .size(18.dp)
                            .clip(RoundedCornerShape(4.dp))
                            .background(face.defaultColor.composeColor)
                            .border(1.dp, Color.Black.copy(alpha = 0.35f), RoundedCornerShape(4.dp)),
                        contentAlignment = Alignment.Center
                    ) {
                        if (done) {
                            Icon(
                                imageVector = Icons.Default.Check,
                                contentDescription = null,
                                tint = if (face.defaultColor.faceCode == 'U' || face.defaultColor.faceCode == 'D')
                                    Color.Black else Color.White,
                                modifier = Modifier.size(12.dp)
                            )
                        }
                    }
                }
            }
        }

        // CameraX Preview with Visual Cube Watermark + 4 Neighbor Edge Bars + 3x3 Grid
        Box(
            modifier = Modifier
                .fillMaxWidth()
                .weight(1f)
                .clip(RoundedCornerShape(20.dp))
                .background(Color(0xFF090D16))
        ) {
            if (hasCameraPermission) {
                AndroidView(
                    modifier = Modifier.fillMaxSize(),
                    factory = { ctx ->
                        PreviewView(ctx).also { previewView ->
                            previewViewRef = previewView
                            val future = ProcessCameraProvider.getInstance(ctx)
                            future.addListener({
                                val provider = future.get()
                                val preview = Preview.Builder().build().apply {
                                    surfaceProvider = previewView.surfaceProvider
                                }
                                val capture = ImageCapture.Builder().build()
                                provider.unbindAll()
                                provider.bindToLifecycle(
                                    lifecycleOwner,
                                    CameraSelector.DEFAULT_BACK_CAMERA,
                                    preview,
                                    capture
                                )
                            }, ContextCompat.getMainExecutor(ctx))
                        }
                    }
                )
            } else {
                Box(
                    modifier = Modifier.fillMaxSize(),
                    contentAlignment = Alignment.Center
                ) {
                    OutlinedButton(onClick = { permissionLauncher.launch(Manifest.permission.CAMERA) }) {
                        Icon(Icons.Default.CameraAlt, contentDescription = null)
                        Spacer(Modifier.width(8.dp))
                        Text(stringResource(R.string.mode_camera))
                    }
                }
            }

            // 3x3 Grid + 4 Colored Neighbor Edge Strips + Translucent Center Target
            Canvas(modifier = Modifier.fillMaxSize()) {
                val side = minOf(size.width, size.height) * AppConfig.Vision.OVERLAY_GRID_FRACTION
                val left = (size.width - side) / 2f
                val top = (size.height - side) / 2f
                val step = side / AppConfig.GRID_SIZE

                // 4 neighbor color guide bars around the grid
                val barThickness = 14f
                val barGap = 18f
                drawRoundRect(
                    color = neighbors.top.defaultColor.composeColor,
                    topLeft = Offset(left + side * 0.2f, (top - barGap - barThickness).coerceAtLeast(8f)),
                    size = Size(side * 0.6f, barThickness),
                    cornerRadius = CornerRadius(8f, 8f)
                )
                drawRoundRect(
                    color = neighbors.bottom.defaultColor.composeColor,
                    topLeft = Offset(left + side * 0.2f, top + side + barGap),
                    size = Size(side * 0.6f, barThickness),
                    cornerRadius = CornerRadius(8f, 8f)
                )
                drawRoundRect(
                    color = neighbors.left.defaultColor.composeColor,
                    topLeft = Offset((left - barGap - barThickness).coerceAtLeast(8f), top + side * 0.2f),
                    size = Size(barThickness, side * 0.6f),
                    cornerRadius = CornerRadius(8f, 8f)
                )
                drawRoundRect(
                    color = neighbors.right.defaultColor.composeColor,
                    topLeft = Offset(left + side + barGap, top + side * 0.2f),
                    size = Size(barThickness, side * 0.6f),
                    cornerRadius = CornerRadius(8f, 8f)
                )

                // Translucent center square watermark matching target face color
                drawRoundRect(
                    color = activeFace.defaultColor.composeColor.copy(alpha = 0.52f),
                    topLeft = Offset(left + step + step * 0.15f, top + step + step * 0.15f),
                    size = Size(step * 0.7f, step * 0.7f),
                    cornerRadius = CornerRadius(12f, 12f)
                )

                for (i in 0..AppConfig.GRID_SIZE) {
                    drawLine(
                        color = Color.White.copy(alpha = 0.92f),
                        start = Offset(left + i * step, top),
                        end = Offset(left + i * step, top + side),
                        strokeWidth = 4f
                    )
                    drawLine(
                        color = Color.White.copy(alpha = 0.92f),
                        start = Offset(left, top + i * step),
                        end = Offset(left + side, top + i * step),
                        strokeWidth = 4f
                    )
                }
            }

            // Visual Isometric 3D Cube Watermark in top-end corner
            Surface(
                color = Color(0xAA0B0E14),
                shape = RoundedCornerShape(14.dp),
                modifier = Modifier
                    .align(Alignment.TopEnd)
                    .padding(10.dp)
            ) {
                IsometricCubeWatermark(
                    activeFace = activeFace,
                    alpha = 0.92f,
                    modifier = Modifier.padding(6.dp).size(54.dp)
                )
            }
        }

        // Physical Hand-Rotation Coaching Card
        Surface(
            tonalElevation = 2.dp,
            shape = RoundedCornerShape(14.dp),
            modifier = Modifier.fillMaxWidth()
        ) {
            Row(
                modifier = Modifier.padding(horizontal = 12.dp, vertical = 10.dp),
                verticalAlignment = Alignment.CenterVertically,
                horizontalArrangement = Arrangement.spacedBy(10.dp)
            ) {
                IsometricCubeWatermark(activeFace = activeFace, modifier = Modifier.size(44.dp))
                Column(modifier = Modifier.weight(1f)) {
                    Text(
                        text = activeFace.title(state.language),
                        style = MaterialTheme.typography.labelLarge,
                        fontWeight = FontWeight.Bold
                    )
                    Text(
                        text = activeFace.coachHint(state.language),
                        style = MaterialTheme.typography.bodySmall,
                        color = MaterialTheme.colorScheme.onSurfaceVariant
                    )
                }
            }
        }

        // Thumb-zone Capture, Gallery & Demo Controls
        Column(verticalArrangement = Arrangement.spacedBy(8.dp)) {
            Row(
                modifier = Modifier.fillMaxWidth(),
                horizontalArrangement = Arrangement.spacedBy(10.dp)
            ) {
                Button(
                    onClick = { previewViewRef?.bitmap?.let(onBitmapCaptured) },
                    modifier = Modifier.weight(1f).height(48.dp)
                ) {
                    Icon(Icons.Default.CameraAlt, contentDescription = null)
                    Spacer(Modifier.width(6.dp))
                    Text(stringResource(R.string.capture_face))
                }
                OutlinedButton(
                    onClick = { galleryLauncher.launch("image/*") },
                    modifier = Modifier.weight(0.75f).height(48.dp)
                ) {
                    Icon(Icons.Default.PhotoLibrary, contentDescription = null)
                    Spacer(Modifier.width(6.dp))
                    Text(stringResource(R.string.import_gallery))
                }
            }

            Row(
                modifier = Modifier.fillMaxWidth(),
                horizontalArrangement = Arrangement.spacedBy(10.dp)
            ) {
                FilledTonalButton(
                    onClick = onLaunchDemo,
                    modifier = Modifier.weight(1f).height(44.dp)
                ) {
                    Icon(Icons.Default.Shuffle, contentDescription = null)
                    Spacer(Modifier.width(6.dp))
                    Text(stringResource(R.string.demo_mode_cta), maxLines = 1)
                }

                if (state.capturedFaces.size == AppConfig.FACE_COUNT) {
                    Button(
                        onClick = onProceedToValidation,
                        modifier = Modifier.height(44.dp)
                    ) {
                        Text(stringResource(R.string.tab_validation))
                    }
                }
            }
        }
    }
}
`,
  },
  {
    path: 'app/src/main/java/com/cubix/solver/ui/screens/CubeValidationScreen.kt',
    category: 'ui',
    language: 'kotlin',
    summaryFr: 'Patron 2D interactif avec bouton Pivoter 90° par face, recalibration 6 centres et liste précise des erreurs',
    summaryEn: 'Interactive 2D net with per-face 90° rotate button, 6-center recalibration & exact error diagnostics',
    content: `package com.cubix.solver.ui.screens

import androidx.compose.foundation.background
import androidx.compose.foundation.border
import androidx.compose.foundation.clickable
import androidx.compose.foundation.layout.*
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.foundation.verticalScroll
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.filled.RotateRight
import androidx.compose.material.icons.filled.Tune
import androidx.compose.material3.*
import androidx.compose.runtime.*
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.platform.LocalLayoutDirection
import androidx.compose.ui.res.stringResource
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.unit.LayoutDirection
import androidx.compose.ui.unit.dp
import com.cubix.solver.R
import com.cubix.solver.domain.model.CubeColor
import com.cubix.solver.domain.model.ValidationIssueKind
import com.cubix.solver.ui.viewmodel.CubeUiState

@Composable
fun CubeValidationScreen(
    state: CubeUiState,
    onUpdateFacelet: (Int, CubeColor) -> Unit,
    onRotateFace90: (Int) -> Unit,
    onRecalibrateCenters: () -> Unit,
    onSolve: () -> Unit
) {
    var selectedColor by remember { mutableStateOf(CubeColor.RED) }
    val scrollState = rememberScrollState()

    Column(
        modifier = Modifier
            .fillMaxSize()
            .verticalScroll(scrollState)
            .padding(14.dp),
        verticalArrangement = Arrangement.spacedBy(12.dp)
    ) {
        if (state.rawSamplesByFace.isNotEmpty()) {
            OutlinedButton(
                onClick = onRecalibrateCenters,
                modifier = Modifier.fillMaxWidth()
            ) {
                Icon(Icons.Default.Tune, contentDescription = null)
                Spacer(Modifier.width(8.dp))
                Text(stringResource(R.string.recalibrate_centers))
            }
        }

        // Physical 2D Unfolded Net stays LTR so Left/Front/Right/Back stay true even in Arabic RTL
        CompositionLocalProvider(LocalLayoutDirection provides LayoutDirection.Ltr) {
            Column(
                modifier = Modifier.fillMaxWidth(),
                horizontalAlignment = Alignment.CenterHorizontally,
                verticalArrangement = Arrangement.spacedBy(6.dp)
            ) {
                Row(horizontalArrangement = Arrangement.spacedBy(6.dp)) {
                    Spacer(Modifier.width(76.dp))
                    FaceCard2D(0, state.facelets, state.validation.faultyIndices, onRotateFace90) {
                        onUpdateFacelet(it, selectedColor)
                    }
                    Spacer(Modifier.width(158.dp))
                }
                Row(horizontalArrangement = Arrangement.spacedBy(6.dp)) {
                    FaceCard2D(4, state.facelets, state.validation.faultyIndices, onRotateFace90) {
                        onUpdateFacelet(it, selectedColor)
                    }
                    FaceCard2D(2, state.facelets, state.validation.faultyIndices, onRotateFace90) {
                        onUpdateFacelet(it, selectedColor)
                    }
                    FaceCard2D(1, state.facelets, state.validation.faultyIndices, onRotateFace90) {
                        onUpdateFacelet(it, selectedColor)
                    }
                    FaceCard2D(5, state.facelets, state.validation.faultyIndices, onRotateFace90) {
                        onUpdateFacelet(it, selectedColor)
                    }
                }
                Row(horizontalArrangement = Arrangement.spacedBy(6.dp)) {
                    Spacer(Modifier.width(76.dp))
                    FaceCard2D(3, state.facelets, state.validation.faultyIndices, onRotateFace90) {
                        onUpdateFacelet(it, selectedColor)
                    }
                    Spacer(Modifier.width(158.dp))
                }
            }
        }

        // Color Palette Picker
        Row(
            modifier = Modifier.fillMaxWidth(),
            horizontalArrangement = Arrangement.spacedBy(6.dp)
        ) {
            CubeColor.entries.forEach { color ->
                val count = state.validation.colorCounts[color] ?: 0
                val isSelected = selectedColor == color
                Column(
                    modifier = Modifier
                        .weight(1f)
                        .clip(RoundedCornerShape(12.dp))
                        .border(
                            width = if (isSelected) 2.5.dp else 1.dp,
                            color = if (isSelected) MaterialTheme.colorScheme.primary
                            else MaterialTheme.colorScheme.outlineVariant,
                            shape = RoundedCornerShape(12.dp)
                        )
                        .clickable { selectedColor = color }
                        .padding(vertical = 8.dp),
                    horizontalAlignment = Alignment.CenterHorizontally
                ) {
                    Box(
                        modifier = Modifier
                            .size(22.dp)
                            .clip(RoundedCornerShape(5.dp))
                            .background(color.composeColor)
                            .border(1.dp, Color.Black.copy(alpha = 0.25f), RoundedCornerShape(5.dp))
                    )
                    Spacer(Modifier.height(4.dp))
                    Text(
                        text = "\$count/9",
                        style = MaterialTheme.typography.labelSmall,
                        fontWeight = FontWeight.SemiBold,
                        color = if (count == 9) MaterialTheme.colorScheme.onSurface
                        else MaterialTheme.colorScheme.error
                    )
                }
            }
        }

        // Exact Pinpoint Diagnostics Box
        if (state.validation.isValid) {
            Text(
                text = stringResource(R.string.valid_cube),
                style = MaterialTheme.typography.bodyMedium,
                fontWeight = FontWeight.SemiBold,
                color = Color(0xFF16A34A)
            )
        } else {
            Surface(
                color = MaterialTheme.colorScheme.errorContainer.copy(alpha = 0.45f),
                shape = RoundedCornerShape(14.dp),
                modifier = Modifier.fillMaxWidth()
            ) {
                Column(
                    modifier = Modifier.padding(12.dp),
                    verticalArrangement = Arrangement.spacedBy(6.dp)
                ) {
                    Text(
                        text = stringResource(R.string.invalid_cube),
                        style = MaterialTheme.typography.labelLarge,
                        fontWeight = FontWeight.Bold,
                        color = MaterialTheme.colorScheme.error
                    )

                    // Exact per-color count deltas (+N / -N)
                    if (state.validation.colorDeltas.isNotEmpty()) {
                        val deltaLine = state.validation.colorDeltas.entries.joinToString(" · ") { (c, d) ->
                            val sign = if (d > 0) "+\$d" else "\$d"
                            "\${c.label(state.language)}: \$sign"
                        }
                        Text(
                            text = deltaLine,
                            style = MaterialTheme.typography.bodySmall,
                            fontWeight = FontWeight.SemiBold,
                            color = MaterialTheme.colorScheme.onSurface
                        )
                    }

                    state.validation.issues
                        .filter { it.kind != ValidationIssueKind.COLOR_COUNTS }
                        .take(5)
                        .forEach { issue ->
                            val msgRes = when (issue.kind) {
                                ValidationIssueKind.DUPLICATE_CENTERS -> R.string.err_duplicate_center
                                ValidationIssueKind.INVALID_CORNER -> R.string.err_invalid_corner
                                ValidationIssueKind.CORNER_TWIST -> R.string.err_corner_twist
                                ValidationIssueKind.INVALID_EDGE -> R.string.err_invalid_edge
                                ValidationIssueKind.EDGE_FLIP -> R.string.err_edge_flip
                                ValidationIssueKind.PERMUTATION_PARITY -> R.string.err_perm_parity
                                ValidationIssueKind.COLOR_COUNTS -> R.string.invalid_cube
                            }
                            Text(
                                text = "• " + stringResource(msgRes),
                                style = MaterialTheme.typography.bodySmall,
                                color = MaterialTheme.colorScheme.onErrorContainer
                            )
                        }

                    Text(
                        text = stringResource(R.string.rotate_tip),
                        style = MaterialTheme.typography.labelSmall,
                        color = MaterialTheme.colorScheme.onSurfaceVariant
                    )
                }
            }
        }

        Button(
            onClick = onSolve,
            enabled = state.validation.isValid && !state.validation.isSolved && !state.isSolving,
            modifier = Modifier.fillMaxWidth().height(50.dp)
        ) {
            Text(stringResource(R.string.solve_button))
        }
    }
}

@Composable
private fun FaceCard2D(
    faceIndex: Int,
    facelets: List<CubeColor>,
    faultyIndices: Set<Int>,
    onRotateFace90: (Int) -> Unit,
    onStickerClick: (Int) -> Unit
) {
    Column(
        horizontalAlignment = Alignment.CenterHorizontally,
        verticalArrangement = Arrangement.spacedBy(2.dp)
    ) {
        Row(
            modifier = Modifier
                .width(76.dp)
                .clip(RoundedCornerShape(6.dp))
                .clickable { onRotateFace90(faceIndex) }
                .padding(horizontal = 4.dp, vertical = 1.dp),
            horizontalArrangement = Arrangement.Center,
            verticalAlignment = Alignment.CenterVertically
        ) {
            Icon(
                imageVector = Icons.Default.RotateRight,
                contentDescription = "Rotate 90",
                modifier = Modifier.size(12.dp),
                tint = MaterialTheme.colorScheme.primary
            )
            Spacer(Modifier.width(2.dp))
            Text(
                text = "90°",
                style = MaterialTheme.typography.labelSmall,
                color = MaterialTheme.colorScheme.primary
            )
        }

        Column(
            modifier = Modifier
                .size(76.dp)
                .clip(RoundedCornerShape(8.dp))
                .background(Color(0xFF0F172A))
                .padding(3.dp),
            verticalArrangement = Arrangement.spacedBy(2.dp)
        ) {
            for (row in 0 until 3) {
                Row(
                    modifier = Modifier.weight(1f),
                    horizontalArrangement = Arrangement.spacedBy(2.dp)
                ) {
                    for (col in 0 until 3) {
                        val globalIndex = faceIndex * 9 + row * 3 + col
                        val isFaulty = globalIndex in faultyIndices
                        Box(
                            modifier = Modifier
                                .weight(1f)
                                .fillMaxHeight()
                                .clip(RoundedCornerShape(3.dp))
                                .background(facelets[globalIndex].composeColor)
                                .then(
                                    if (isFaulty) Modifier.border(
                                        2.dp,
                                        Color(0xFFEF4444),
                                        RoundedCornerShape(3.dp)
                                    ) else Modifier
                                )
                                .clickable { onStickerClick(globalIndex) }
                        )
                    }
                }
            }
        }
    }
}
`,
  },
  {
    path: 'app/src/main/java/com/cubix/solver/ui/screens/SolutionPlayerScreen.kt',
    category: 'ui',
    language: 'kotlin',
    summaryFr: 'Vue 3D OpenGL ES + compteur grand format de mouvements restants, contrôles 5 langues et LazyRow',
    summaryEn: '3D OpenGL ES viewport, remaining moves counter, 5-language step instructions & LazyRow timeline',
    content: `package com.cubix.solver.ui.screens

import androidx.compose.foundation.layout.*
import androidx.compose.foundation.lazy.LazyRow
import androidx.compose.foundation.lazy.itemsIndexed
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.filled.*
import androidx.compose.material3.*
import androidx.compose.runtime.Composable
import androidx.compose.runtime.CompositionLocalProvider
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.platform.LocalLayoutDirection
import androidx.compose.ui.res.stringResource
import androidx.compose.ui.text.font.FontFamily
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.unit.LayoutDirection
import androidx.compose.ui.unit.dp
import com.cubix.solver.R
import com.cubix.solver.config.AppConfig
import com.cubix.solver.domain.model.TurnDirection
import com.cubix.solver.ui.gl.Cube3DView
import com.cubix.solver.ui.viewmodel.CubeUiState

@Composable
fun SolutionPlayerScreen(
    state: CubeUiState,
    onTogglePlay: () -> Unit,
    onPrev: () -> Unit,
    onNext: () -> Unit,
    onRestart: () -> Unit,
    onSpeedChange: (Float) -> Unit,
    onJumpToStep: (Int) -> Unit,
    onAnimationFinished: () -> Unit
) {
    Column(
        modifier = Modifier
            .fillMaxSize()
            .padding(horizontal = 16.dp, vertical = 10.dp),
        verticalArrangement = Arrangement.spacedBy(10.dp)
    ) {
        Box(
            modifier = Modifier
                .fillMaxWidth()
                .weight(1f)
                .clip(RoundedCornerShape(20.dp))
        ) {
            Cube3DView(
                facelets = state.displayedFacelets,
                activeAnimation = state.activeAnimation,
                speedMultiplier = state.speedMultiplier,
                isDarkTheme = state.isDarkTheme,
                onAnimationFinished = onAnimationFinished,
                modifier = Modifier.fillMaxSize()
            )
        }

        Surface(
            tonalElevation = 2.dp,
            shape = RoundedCornerShape(16.dp),
            modifier = Modifier.fillMaxWidth()
        ) {
            Row(
                modifier = Modifier.padding(14.dp),
                verticalAlignment = Alignment.CenterVertically,
                horizontalArrangement = Arrangement.SpaceBetween
            ) {
                Column(modifier = Modifier.weight(1f)) {
                    Text(
                        text = stringResource(
                            R.string.remaining_moves_format,
                            state.remainingMoves,
                            state.totalMoves
                        ),
                        style = MaterialTheme.typography.titleLarge,
                        fontWeight = FontWeight.Bold,
                        fontFamily = FontFamily.Monospace
                    )
                    Spacer(Modifier.height(2.dp))
                    Text(
                        text = state.nextMove?.description(state.language)
                            ?: stringResource(R.string.cube_solved),
                        style = MaterialTheme.typography.bodyMedium,
                        color = MaterialTheme.colorScheme.onSurfaceVariant
                    )
                }

                state.nextMove?.let { move ->
                    CompositionLocalProvider(LocalLayoutDirection provides LayoutDirection.Ltr) {
                        Row(verticalAlignment = Alignment.CenterVertically) {
                            Icon(
                                imageVector = if (move.direction == TurnDirection.CCW)
                                    Icons.Default.RotateLeft else Icons.Default.RotateRight,
                                contentDescription = null,
                                tint = MaterialTheme.colorScheme.primary
                            )
                            Spacer(Modifier.width(4.dp))
                            Text(
                                text = move.notation,
                                style = MaterialTheme.typography.headlineSmall,
                                fontFamily = FontFamily.Monospace,
                                fontWeight = FontWeight.Bold
                            )
                        }
                    }
                }
            }
        }

        Row(
            modifier = Modifier.fillMaxWidth(),
            horizontalArrangement = Arrangement.spacedBy(8.dp),
            verticalAlignment = Alignment.CenterVertically
        ) {
            FilledTonalIconButton(onClick = onRestart, modifier = Modifier.size(48.dp)) {
                Icon(Icons.Default.Replay, contentDescription = stringResource(R.string.restart))
            }
            FilledTonalIconButton(
                onClick = onPrev,
                enabled = state.currentStep > 0 && state.activeAnimation == null,
                modifier = Modifier.size(48.dp)
            ) {
                Icon(Icons.Default.SkipPrevious, contentDescription = stringResource(R.string.previous_move))
            }
            Button(
                onClick = onTogglePlay,
                modifier = Modifier.weight(1f).height(48.dp)
            ) {
                Icon(
                    imageVector = if (state.isPlaying) Icons.Default.Pause else Icons.Default.PlayArrow,
                    contentDescription = null
                )
                Spacer(Modifier.width(6.dp))
                Text(stringResource(if (state.isPlaying) R.string.pause else R.string.play))
            }
            FilledTonalIconButton(
                onClick = onNext,
                enabled = state.currentStep < state.totalMoves && state.activeAnimation == null,
                modifier = Modifier.size(48.dp)
            ) {
                Icon(Icons.Default.SkipNext, contentDescription = stringResource(R.string.next_move))
            }
        }

        Column {
            Text(
                text = stringResource(R.string.speed_label, state.speedMultiplier),
                style = MaterialTheme.typography.labelMedium,
                fontFamily = FontFamily.Monospace
            )
            Slider(
                value = state.speedMultiplier,
                onValueChange = onSpeedChange,
                valueRange = AppConfig.Animation.MIN_SPEED_MULTIPLIER..AppConfig.Animation.MAX_SPEED_MULTIPLIER,
                steps = 10
            )
        }

        val moves = state.solutionPlan?.moves.orEmpty()
        CompositionLocalProvider(LocalLayoutDirection provides LayoutDirection.Ltr) {
            LazyRow(
                horizontalArrangement = Arrangement.spacedBy(6.dp),
                modifier = Modifier.fillMaxWidth()
            ) {
                itemsIndexed(moves) { idx, move ->
                    val step = idx + 1
                    val isNext = idx == state.currentStep
                    val isDone = step <= state.currentStep
                    FilterChip(
                        selected = isNext,
                        onClick = { onJumpToStep(step) },
                        label = {
                            Text(
                                text = "\$step. \${move.notation}",
                                fontFamily = FontFamily.Monospace,
                                fontWeight = if (isNext || isDone) FontWeight.Bold else FontWeight.Normal
                            )
                        }
                    )
                }
            }
        }
    }
}
`,
  },
  {
    path: 'app/src/main/java/com/cubix/solver/ui/theme/Theme.kt',
    category: 'ui',
    language: 'kotlin',
    summaryFr: 'Thème Material 3 Clair et Sombre avec bascule dynamique',
    summaryEn: 'Material 3 Light and Dark theme system with dynamic runtime toggle',
    content: `package com.cubix.solver.ui.theme

import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.darkColorScheme
import androidx.compose.material3.lightColorScheme
import androidx.compose.runtime.Composable
import androidx.compose.ui.graphics.Color

private val DarkColors = darkColorScheme(
    primary = Color(0xFF3B82F6),
    onPrimary = Color.White,
    background = Color(0xFF0B0E14),
    surface = Color(0xFF131822),
    surfaceVariant = Color(0xFF1E2534),
    onBackground = Color(0xFFF1F5F9),
    onSurface = Color(0xFFF1F5F9)
)

private val LightColors = lightColorScheme(
    primary = Color(0xFF2563EB),
    onPrimary = Color.White,
    background = Color(0xFFF7F8FA),
    surface = Color.White,
    surfaceVariant = Color(0xFFEFF2F7),
    onBackground = Color(0xFF0F172A),
    onSurface = Color(0xFF0F172A)
)

@Composable
fun CubixTheme(
    darkTheme: Boolean,
    content: @Composable () -> Unit
) {
    MaterialTheme(
        colorScheme = if (darkTheme) DarkColors else LightColors,
        content = content
    )
}
`,
  },
  {
    path: 'app/src/main/java/com/cubix/solver/MainActivity.kt',
    category: 'ui',
    language: 'kotlin',
    summaryFr: 'Point d’entrée Compose : persistance login/langue/thème, 5 langues + RTL natif arabe et navigation',
    summaryEn: 'Jetpack Compose entry activity: persisted login/lang/theme, 5 languages with native Arabic RTL & nav',
    content: `package com.cubix.solver

import android.content.Context
import android.os.Bundle
import androidx.activity.compose.setContent
import androidx.appcompat.app.AppCompatActivity
import androidx.appcompat.app.AppCompatDelegate
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.padding
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.filled.*
import androidx.compose.material3.*
import androidx.compose.runtime.*
import androidx.compose.ui.Modifier
import androidx.compose.ui.platform.LocalLayoutDirection
import androidx.compose.ui.res.stringResource
import androidx.compose.ui.unit.LayoutDirection
import androidx.core.os.LocaleListCompat
import androidx.lifecycle.compose.collectAsStateWithLifecycle
import androidx.lifecycle.viewmodel.compose.viewModel
import com.cubix.solver.domain.model.AppLanguage
import com.cubix.solver.domain.model.AppScreen
import com.cubix.solver.ui.screens.CameraScannerScreen
import com.cubix.solver.ui.screens.CubeValidationScreen
import com.cubix.solver.ui.screens.LoginScreen
import com.cubix.solver.ui.screens.SolutionPlayerScreen
import com.cubix.solver.ui.theme.CubixTheme
import com.cubix.solver.ui.viewmodel.CubeViewModel

class MainActivity : AppCompatActivity() {

    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)
        val prefs = getSharedPreferences("cubix_prefs", Context.MODE_PRIVATE)

        setContent {
            val viewModel: CubeViewModel = viewModel()
            val state by viewModel.uiState.collectAsStateWithLifecycle()

            LaunchedEffect(Unit) {
                val savedName = prefs.getString("account_name", "") ?: ""
                val savedGuest = prefs.getBoolean("is_guest", false)
                val savedLang = AppLanguage.fromTag(prefs.getString("lang_tag", "fr"))
                val savedDark = prefs.getBoolean("is_dark", true)
                viewModel.restorePreferences(savedName, savedGuest, savedLang, savedDark)
            }

            fun applyLanguage(lang: AppLanguage) {
                viewModel.selectLanguage(lang)
                prefs.edit().putString("lang_tag", lang.tag).apply()
                AppCompatDelegate.setApplicationLocales(LocaleListCompat.forLanguageTags(lang.tag))
            }

            fun applyThemeToggle() {
                val nextDark = !state.isDarkTheme
                viewModel.toggleTheme()
                prefs.edit().putBoolean("is_dark", nextDark).apply()
            }

            val direction = if (state.language.isRtl) LayoutDirection.Rtl else LayoutDirection.Ltr

            CompositionLocalProvider(LocalLayoutDirection provides direction) {
                CubixTheme(darkTheme = state.isDarkTheme) {
                    if (state.currentScreen == AppScreen.LOGIN) {
                        LoginScreen(
                            language = state.language,
                            isDarkTheme = state.isDarkTheme,
                            onSelectLanguage = ::applyLanguage,
                            onToggleTheme = ::applyThemeToggle,
                            onSignIn = { name ->
                                val clean = name.trim().ifEmpty { "Cubix" }
                                prefs.edit()
                                    .putString("account_name", clean)
                                    .putBoolean("is_guest", false)
                                    .apply()
                                viewModel.signInLocal(clean)
                            },
                            onContinueGuest = {
                                prefs.edit()
                                    .putString("account_name", "")
                                    .putBoolean("is_guest", true)
                                    .apply()
                                viewModel.continueAsGuest()
                            }
                        )
                    } else {
                        CubixRootScaffold(
                            viewModel = viewModel,
                            onSelectLanguage = ::applyLanguage,
                            onToggleTheme = ::applyThemeToggle,
                            onSignOut = {
                                prefs.edit()
                                    .putString("account_name", "")
                                    .putBoolean("is_guest", false)
                                    .apply()
                                viewModel.signOut()
                            }
                        )
                    }
                }
            }
        }
    }
}

@OptIn(ExperimentalMaterial3Api::class)
@Composable
private fun CubixRootScaffold(
    viewModel: CubeViewModel,
    onSelectLanguage: (AppLanguage) -> Unit,
    onToggleTheme: () -> Unit,
    onSignOut: () -> Unit
) {
    val state by viewModel.uiState.collectAsStateWithLifecycle()
    var langMenuExpanded by remember { mutableStateOf(false) }

    Scaffold(
        topBar = {
            TopAppBar(
                title = { Text(stringResource(R.string.app_name)) },
                actions = {
                    Box {
                        TextButton(onClick = { langMenuExpanded = true }) {
                            Text(state.language.nativeName)
                        }
                        DropdownMenu(
                            expanded = langMenuExpanded,
                            onDismissRequest = { langMenuExpanded = false }
                        ) {
                            AppLanguage.entries.forEach { lang ->
                                DropdownMenuItem(
                                    text = { Text(lang.nativeName) },
                                    onClick = {
                                        langMenuExpanded = false
                                        onSelectLanguage(lang)
                                    }
                                )
                            }
                        }
                    }
                    IconButton(onClick = onToggleTheme) {
                        Icon(
                            imageVector = if (state.isDarkTheme) Icons.Default.LightMode
                            else Icons.Default.DarkMode,
                            contentDescription = null
                        )
                    }
                    IconButton(onClick = onSignOut) {
                        Icon(
                            imageVector = Icons.Default.Logout,
                            contentDescription = stringResource(R.string.sign_out)
                        )
                    }
                }
            )
        },
        bottomBar = {
            NavigationBar {
                NavigationBarItem(
                    selected = state.currentScreen == AppScreen.SCANNER,
                    onClick = { viewModel.navigateTo(AppScreen.SCANNER) },
                    icon = { Icon(Icons.Default.CameraAlt, contentDescription = null) },
                    label = { Text(stringResource(R.string.tab_scanner)) }
                )
                NavigationBarItem(
                    selected = state.currentScreen == AppScreen.VALIDATION,
                    onClick = { viewModel.navigateTo(AppScreen.VALIDATION) },
                    icon = { Icon(Icons.Default.GridView, contentDescription = null) },
                    label = { Text(stringResource(R.string.tab_validation)) }
                )
                NavigationBarItem(
                    selected = state.currentScreen == AppScreen.PLAYER,
                    onClick = { viewModel.navigateTo(AppScreen.PLAYER) },
                    icon = { Icon(Icons.Default.ViewInAr, contentDescription = null) },
                    label = { Text(stringResource(R.string.tab_player)) }
                )
            }
        }
    ) { innerPadding ->
        Box(
            modifier = Modifier
                .fillMaxSize()
                .padding(innerPadding)
        ) {
            when (state.currentScreen) {
                AppScreen.SCANNER -> CameraScannerScreen(
                    state = state,
                    onSelectFace = viewModel::selectGuidedFace,
                    onBitmapCaptured = viewModel::processCapturedBitmap,
                    onLaunchDemo = viewModel::launchDemoMode,
                    onProceedToValidation = { viewModel.navigateTo(AppScreen.VALIDATION) }
                )
                AppScreen.VALIDATION -> CubeValidationScreen(
                    state = state,
                    onUpdateFacelet = viewModel::updateFacelet,
                    onRotateFace90 = viewModel::rotateFace90,
                    onRecalibrateCenters = viewModel::recalibrateFromCenters,
                    onSolve = viewModel::solveValidatedCube
                )
                AppScreen.PLAYER -> SolutionPlayerScreen(
                    state = state,
                    onTogglePlay = viewModel::togglePlayPause,
                    onPrev = viewModel::stepBackward,
                    onNext = viewModel::stepForward,
                    onRestart = viewModel::restartSolution,
                    onSpeedChange = viewModel::setSpeedMultiplier,
                    onJumpToStep = viewModel::jumpToStep,
                    onAnimationFinished = viewModel::onMoveAnimationCompleted
                )
                AppScreen.LOGIN -> Unit
            }
        }
    }
}
`,
  },
];
