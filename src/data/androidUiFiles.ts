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

        // Advance active slice animation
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

        // Draw 6 dark core faces + colored exterior stickers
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
    summaryFr: 'ViewModel MVVM (StateFlow) gérant scan 6 faces, validation, Mode Démo, vitesse et lecture pas-à-pas',
    summaryEn: 'Clean MVVM ViewModel with StateFlow for scanning, validation, Demo Mode, speed & playback',
    content: `package com.cubix.solver.ui.viewmodel

import android.graphics.Bitmap
import androidx.lifecycle.ViewModel
import androidx.lifecycle.viewModelScope
import com.cubix.solver.config.AppConfig
import com.cubix.solver.domain.model.AppScreen
import com.cubix.solver.domain.model.CubeColor
import com.cubix.solver.domain.model.CubeMove
import com.cubix.solver.domain.model.FaceType
import com.cubix.solver.domain.model.ValidationReport
import com.cubix.solver.domain.solver.CubeSolver
import com.cubix.solver.domain.solver.CubeValidator
import com.cubix.solver.domain.solver.SolutionPlan
import com.cubix.solver.domain.vision.ColorDetector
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
    val currentScreen: AppScreen = AppScreen.SCANNER,
    val isDarkTheme: Boolean = true,
    val isFrench: Boolean = true,
    val activeScanFaceIndex: Int = 0,
    val facelets: List<CubeColor> = List(AppConfig.TOTAL_FACELETS) {
        AppConfig.STANDARD_CAPTURE_ORDER[it / 9].defaultColor
    },
    val capturedFaces: Set<FaceType> = emptySet(),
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

    fun navigateTo(screen: AppScreen) {
        stopPlayback()
        _uiState.update { it.copy(currentScreen = screen) }
    }

    fun toggleTheme() = _uiState.update { it.copy(isDarkTheme = !it.isDarkTheme) }

    fun toggleLanguage() = _uiState.update { it.copy(isFrench = !it.isFrench) }

    fun selectScanFace(index: Int) = _uiState.update {
        it.copy(activeScanFaceIndex = index.coerceIn(0, AppConfig.FACE_COUNT - 1))
    }

    fun processCapturedBitmap(bitmap: Bitmap) {
        viewModelScope.launch {
            val result = withContext(Dispatchers.Default) {
                colorDetector.detectFaceColors(bitmap)
            }
            val faceIdx = _uiState.value.activeScanFaceIndex
            val faceType = AppConfig.STANDARD_CAPTURE_ORDER[faceIdx]
            val updated = _uiState.value.facelets.toMutableList()
            result.colors.forEachIndexed { cellIdx, color ->
                updated[faceIdx * 9 + cellIdx] =
                    if (cellIdx == AppConfig.CENTER_CELL_INDEX) faceType.defaultColor else color
            }
            _uiState.update { state ->
                val nextCaptured = state.capturedFaces + faceType
                state.copy(
                    facelets = updated,
                    capturedFaces = nextCaptured,
                    validation = validator.validate(updated),
                    activeScanFaceIndex = (faceIdx + 1).coerceAtMost(AppConfig.FACE_COUNT - 1)
                )
            }
        }
    }

    fun updateFacelet(globalIndex: Int, newColor: CubeColor) {
        _uiState.update { state ->
            val updated = state.facelets.toMutableList()
            updated[globalIndex] = newColor
            state.copy(facelets = updated, validation = validator.validate(updated))
        }
    }

    /** Instant Demo Mode: generates a valid 20-move scramble & launches 3D player. */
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
    path: 'app/src/main/java/com/cubix/solver/ui/screens/CameraScannerScreen.kt',
    category: 'ui',
    language: 'kotlin',
    summaryFr: 'Écran CameraX avec grille 3x3 superposée, import Galerie (GetContent) et bouton Mode Démo',
    summaryEn: 'CameraX 3x3 viewfinder screen, GetContent gallery importer, and Demo Mode button',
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
import androidx.compose.foundation.layout.*
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.filled.CameraAlt
import androidx.compose.material.icons.filled.PhotoLibrary
import androidx.compose.material.icons.filled.Shuffle
import androidx.compose.material3.*
import androidx.compose.runtime.*
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.geometry.Offset
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.res.stringResource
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

    // Gallery image picker using ActivityResultContracts.GetContent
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

    Column(
        modifier = Modifier
            .fillMaxSize()
            .padding(16.dp),
        verticalArrangement = Arrangement.SpaceBetween
    ) {
        // 6-face progress bar
        Row(
            modifier = Modifier.fillMaxWidth(),
            horizontalArrangement = Arrangement.spacedBy(6.dp)
        ) {
            AppConfig.STANDARD_CAPTURE_ORDER.forEachIndexed { idx, face ->
                val selected = idx == state.activeScanFaceIndex
                val done = face in state.capturedFaces
                FilledTonalButton(
                    onClick = { onSelectFace(idx) },
                    modifier = Modifier.weight(1f),
                    contentPadding = PaddingValues(vertical = 8.dp),
                    colors = ButtonDefaults.filledTonalButtonColors(
                        containerColor = when {
                            selected -> MaterialTheme.colorScheme.primary
                            done -> MaterialTheme.colorScheme.secondaryContainer
                            else -> MaterialTheme.colorScheme.surfaceVariant
                        },
                        contentColor = if (selected) Color.White else MaterialTheme.colorScheme.onSurface
                    )
                ) {
                    Text(text = face.code.toString())
                }
            }
        }

        // CameraX Preview with 3x3 calibration grid overlay
        Box(
            modifier = Modifier
                .fillMaxWidth()
                .weight(1f)
                .padding(vertical = 12.dp)
                .clip(RoundedCornerShape(20.dp))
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

            // 3x3 Viewfinder Overlay Grid driven by AppConfig.Vision.OVERLAY_GRID_FRACTION
            Canvas(modifier = Modifier.fillMaxSize()) {
                val side = minOf(size.width, size.height) * AppConfig.Vision.OVERLAY_GRID_FRACTION
                val left = (size.width - side) / 2f
                val top = (size.height - side) / 2f
                val step = side / AppConfig.GRID_SIZE

                for (i in 0..AppConfig.GRID_SIZE) {
                    drawLine(
                        color = Color.White.copy(alpha = 0.9f),
                        start = Offset(left + i * step, top),
                        end = Offset(left + i * step, top + side),
                        strokeWidth = 4f
                    )
                    drawLine(
                        color = Color.White.copy(alpha = 0.9f),
                        start = Offset(left, top + i * step),
                        end = Offset(left + side, top + i * step),
                        strokeWidth = 4f
                    )
                }
            }
        }

        // One-handed thumb-zone primary controls
        Column(verticalArrangement = Arrangement.spacedBy(10.dp)) {
            Row(
                modifier = Modifier.fillMaxWidth(),
                horizontalArrangement = Arrangement.spacedBy(10.dp)
            ) {
                Button(
                    onClick = { previewViewRef?.bitmap?.let(onBitmapCaptured) },
                    modifier = Modifier.weight(1f).height(50.dp)
                ) {
                    Icon(Icons.Default.CameraAlt, contentDescription = null)
                    Spacer(Modifier.width(8.dp))
                    Text(stringResource(R.string.capture_face))
                }
                OutlinedButton(
                    onClick = { galleryLauncher.launch("image/*") },
                    modifier = Modifier.weight(1f).height(50.dp)
                ) {
                    Icon(Icons.Default.PhotoLibrary, contentDescription = null)
                    Spacer(Modifier.width(8.dp))
                    Text(stringResource(R.string.import_gallery))
                }
            }

            // Deliverable #6: Instant Demo Mode button on home screen
            FilledTonalButton(
                onClick = onLaunchDemo,
                modifier = Modifier.fillMaxWidth().height(48.dp)
            ) {
                Icon(Icons.Default.Shuffle, contentDescription = null)
                Spacer(Modifier.width(8.dp))
                Text(stringResource(R.string.demo_mode_cta))
            }

            if (state.capturedFaces.size == AppConfig.FACE_COUNT) {
                Button(
                    onClick = onProceedToValidation,
                    modifier = Modifier.fillMaxWidth().height(48.dp)
                ) {
                    Text(stringResource(R.string.tab_validation))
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
    summaryFr: 'Patron 2D déplié interactif des 54 facettes, palette de correction et vérification de parité',
    summaryEn: 'Interactive 54-sticker 2D unfolded net, tap-to-edit palette & parity checks',
    content: `package com.cubix.solver.ui.screens

import androidx.compose.foundation.background
import androidx.compose.foundation.border
import androidx.compose.foundation.clickable
import androidx.compose.foundation.layout.*
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material3.*
import androidx.compose.runtime.*
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.res.stringResource
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.unit.dp
import com.cubix.solver.R
import com.cubix.solver.domain.model.CubeColor
import com.cubix.solver.ui.viewmodel.CubeUiState

@Composable
fun CubeValidationScreen(
    state: CubeUiState,
    onUpdateFacelet: (Int, CubeColor) -> Unit,
    onSolve: () -> Unit
) {
    var selectedColor by remember { mutableStateOf(CubeColor.RED) }

    Column(
        modifier = Modifier
            .fillMaxSize()
            .padding(16.dp),
        verticalArrangement = Arrangement.SpaceBetween
    ) {
        // 2D Unfolded Cross Net (U top; L F R B middle; D bottom)
        Column(
            modifier = Modifier.fillMaxWidth().weight(1f),
            verticalArrangement = Arrangement.Center,
            horizontalAlignment = Alignment.CenterHorizontally
        ) {
            Row(horizontalArrangement = Arrangement.spacedBy(6.dp)) {
                Spacer(Modifier.size(76.dp))
                FaceGrid2D(0, state.facelets) { onUpdateFacelet(it, selectedColor) }
                Spacer(Modifier.size(158.dp))
            }
            Spacer(Modifier.height(6.dp))
            Row(horizontalArrangement = Arrangement.spacedBy(6.dp)) {
                FaceGrid2D(4, state.facelets) { onUpdateFacelet(it, selectedColor) } // L
                FaceGrid2D(2, state.facelets) { onUpdateFacelet(it, selectedColor) } // F
                FaceGrid2D(1, state.facelets) { onUpdateFacelet(it, selectedColor) } // R
                FaceGrid2D(5, state.facelets) { onUpdateFacelet(it, selectedColor) } // B
            }
            Spacer(Modifier.height(6.dp))
            Row(horizontalArrangement = Arrangement.spacedBy(6.dp)) {
                Spacer(Modifier.size(76.dp))
                FaceGrid2D(3, state.facelets) { onUpdateFacelet(it, selectedColor) } // D
                Spacer(Modifier.size(158.dp))
            }
        }

        // Thumb-zone Color Picker Palette + Integrity Status + Solve CTA
        Column(verticalArrangement = Arrangement.spacedBy(12.dp)) {
            Row(
                modifier = Modifier.fillMaxWidth(),
                horizontalArrangement = Arrangement.spacedBy(8.dp)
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
                                .size(24.dp)
                                .clip(RoundedCornerShape(6.dp))
                                .background(color.composeColor)
                                .border(1.dp, Color.Black.copy(alpha = 0.25f), RoundedCornerShape(6.dp))
                        )
                        Spacer(Modifier.height(4.dp))
                        Text(
                            text = "$count/9",
                            style = MaterialTheme.typography.labelSmall,
                            fontWeight = FontWeight.SemiBold,
                            color = if (count == 9) MaterialTheme.colorScheme.onSurface
                            else MaterialTheme.colorScheme.error
                        )
                    }
                }
            }

            Text(
                text = if (state.validation.isValid) stringResource(R.string.valid_cube)
                else stringResource(R.string.invalid_cube),
                style = MaterialTheme.typography.bodyMedium,
                fontWeight = FontWeight.SemiBold,
                color = if (state.validation.isValid) Color(0xFF16A34A)
                else MaterialTheme.colorScheme.error
            )

            Button(
                onClick = onSolve,
                enabled = state.validation.isValid && !state.validation.isSolved && !state.isSolving,
                modifier = Modifier.fillMaxWidth().height(52.dp)
            ) {
                Text(stringResource(R.string.solve_button))
            }
        }
    }
}

@Composable
private fun FaceGrid2D(
    faceIndex: Int,
    facelets: List<CubeColor>,
    onStickerClick: (Int) -> Unit
) {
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
                    Box(
                        modifier = Modifier
                            .weight(1f)
                            .fillMaxHeight()
                            .clip(RoundedCornerShape(3.dp))
                            .background(facelets[globalIndex].composeColor)
                            .clickable { onStickerClick(globalIndex) }
                    )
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
    summaryFr: 'Vue 3D OpenGL ES + compteur grand format de mouvements restants, contrôles, Slider 0.25x-3.0x et LazyRow',
    summaryEn: '3D OpenGL ES viewport, large remaining moves counter, transport controls, 0.25x-3.0x Slider & LazyRow timeline',
    content: `package com.cubix.solver.ui.screens

import androidx.compose.foundation.layout.*
import androidx.compose.foundation.lazy.LazyRow
import androidx.compose.foundation.lazy.itemsIndexed
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.filled.*
import androidx.compose.material3.*
import androidx.compose.runtime.Composable
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.res.stringResource
import androidx.compose.ui.text.font.FontFamily
import androidx.compose.ui.text.font.FontWeight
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
        // 3D Interactive OpenGL ES Cube Viewport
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

        // Large Remaining Moves Counter + Active Directional Turn Indicator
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
                        text = state.nextMove?.description(state.isFrench)
                            ?: stringResource(R.string.cube_solved),
                        style = MaterialTheme.typography.bodyMedium,
                        color = MaterialTheme.colorScheme.onSurfaceVariant
                    )
                }

                state.nextMove?.let { move ->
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

        // Transport Controls: Restart, Prev, Play/Pause, Next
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

        // Real-Time Variable Speed Slider (0.25x to 3.0x)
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

        // Horizontal Interactive Move Timeline (LazyRow)
        val moves = state.solutionPlan?.moves.orEmpty()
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
                            text = "$step. \${move.notation}",
                            fontFamily = FontFamily.Monospace,
                            fontWeight = if (isNext || isDone) FontWeight.Bold else FontWeight.Normal
                        )
                    }
                )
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
    summaryFr: 'Point d’entrée Jetpack Compose : écran fixe ergonomique une main, bascule FR/EN et Dark/Light',
    summaryEn: 'Jetpack Compose entry activity with fixed one-handed scaffold, FR/EN & Dark/Light toggles',
    content: `package com.cubix.solver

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
import androidx.compose.runtime.Composable
import androidx.compose.runtime.getValue
import androidx.compose.ui.Modifier
import androidx.compose.ui.res.stringResource
import androidx.core.os.LocaleListCompat
import androidx.lifecycle.compose.collectAsStateWithLifecycle
import androidx.lifecycle.viewmodel.compose.viewModel
import com.cubix.solver.domain.model.AppScreen
import com.cubix.solver.ui.screens.CameraScannerScreen
import com.cubix.solver.ui.screens.CubeValidationScreen
import com.cubix.solver.ui.screens.SolutionPlayerScreen
import com.cubix.solver.ui.theme.CubixTheme
import com.cubix.solver.ui.viewmodel.CubeViewModel

class MainActivity : AppCompatActivity() {

    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)
        setContent {
            val viewModel: CubeViewModel = viewModel()
            val state by viewModel.uiState.collectAsStateWithLifecycle()

            CubixTheme(darkTheme = state.isDarkTheme) {
                CubixRootScaffold(
                    viewModel = viewModel,
                    onLocaleToggle = { isFr ->
                        val tag = if (isFr) "fr" else "en"
                        AppCompatDelegate.setApplicationLocales(LocaleListCompat.forLanguageTags(tag))
                    }
                )
            }
        }
    }
}

@OptIn(ExperimentalMaterial3Api::class)
@Composable
private fun CubixRootScaffold(
    viewModel: CubeViewModel,
    onLocaleToggle: (Boolean) -> Unit
) {
    val state by viewModel.uiState.collectAsStateWithLifecycle()

    Scaffold(
        topBar = {
            TopAppBar(
                title = { Text(stringResource(R.string.app_name)) },
                actions = {
                    TextButton(onClick = {
                        viewModel.toggleLanguage()
                        onLocaleToggle(!state.isFrench)
                    }) {
                        Text(if (state.isFrench) "EN" else "FR")
                    }
                    IconButton(onClick = viewModel::toggleTheme) {
                        Icon(
                            imageVector = if (state.isDarkTheme) Icons.Default.LightMode
                            else Icons.Default.DarkMode,
                            contentDescription = null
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
                    onSelectFace = viewModel::selectScanFace,
                    onBitmapCaptured = viewModel::processCapturedBitmap,
                    onLaunchDemo = viewModel::launchDemoMode,
                    onProceedToValidation = { viewModel.navigateTo(AppScreen.VALIDATION) }
                )
                AppScreen.VALIDATION -> CubeValidationScreen(
                    state = state,
                    onUpdateFacelet = viewModel::updateFacelet,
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
            }
        }
    }
}
`,
  },
];
