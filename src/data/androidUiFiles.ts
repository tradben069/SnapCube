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
    summaryFr: 'ViewModel MVVM Freemium Hybride : démarrage sans friction, StateFlow isProUser, Play Billing, AdMob plafonné et 3 modes de capture',
    summaryEn: 'Hybrid Freemium MVVM AndroidViewModel: frictionless language onboarding, reactive isProUser StateFlow, Play Billing, AdMob & 3 capture modes',
    content: `package com.cubix.solver.ui.viewmodel

import android.app.Activity
import android.app.Application
import android.graphics.Bitmap
import androidx.lifecycle.AndroidViewModel
import androidx.lifecycle.viewModelScope
import com.cubix.solver.CubixApplication
import com.cubix.solver.R
import com.cubix.solver.config.AppConfig
import com.cubix.solver.data.billing.ProPurchaseEvent
import com.cubix.solver.domain.model.AppLanguage
import com.cubix.solver.domain.model.AppScreen
import com.cubix.solver.domain.model.BillingErrorKind
import com.cubix.solver.domain.model.CaptureMethod
import com.cubix.solver.domain.model.CornerShotSpec
import com.cubix.solver.domain.model.CubeColor
import com.cubix.solver.domain.model.CubeMove
import com.cubix.solver.domain.model.FaceType
import com.cubix.solver.domain.model.ProFeatureReason
import com.cubix.solver.domain.model.ProPattern
import com.cubix.solver.domain.model.ValidationReport
import com.cubix.solver.domain.solver.CubeSolver
import com.cubix.solver.domain.solver.CubeValidator
import com.cubix.solver.domain.solver.SolutionPlan
import com.cubix.solver.domain.vision.ColorDetector
import com.cubix.solver.domain.vision.CornerShotDetection
import com.cubix.solver.domain.vision.SampledCell
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.Job
import kotlinx.coroutines.delay
import kotlinx.coroutines.flow.MutableStateFlow
import kotlinx.coroutines.flow.StateFlow
import kotlinx.coroutines.flow.asStateFlow
import kotlinx.coroutines.flow.combine
import kotlinx.coroutines.flow.update
import kotlinx.coroutines.launch
import kotlinx.coroutines.withContext

data class CubeUiState(
    val currentScreen: AppScreen = AppScreen.SPLASH,
    val previousMainScreen: AppScreen = AppScreen.SCANNER,
    val hasCompletedLanguageOnboarding: Boolean = false,
    val detectedSystemLanguage: AppLanguage = AppLanguage.EN,
    val isProUser: Boolean = false,
    val isRewardedSessionUnlocked: Boolean = false,
    val formattedProPrice: String? = null,
    val isBillingBusy: Boolean = false,
    val billingError: BillingErrorKind? = null,
    val proStatusMessageRes: Int? = null,
    val showProModal: Boolean = false,
    val proModalReason: ProFeatureReason = ProFeatureReason.GENERAL,
    val isDarkTheme: Boolean = true,
    val language: AppLanguage = AppLanguage.EN,
    val captureMethod: CaptureMethod = CaptureMethod.SINGLE_FACE,
    val activeGuidedIndex: Int = 0,
    val activeShotIndex: Int = 0,
    val facelets: List<CubeColor> = List(AppConfig.TOTAL_FACELETS) {
        AppConfig.STANDARD_CAPTURE_ORDER[it / 9].defaultColor
    },
    val capturedFaces: Set<FaceType> = emptySet(),
    val rawSamplesByFace: Map<FaceType, List<SampledCell>> = emptyMap(),
    val capturedShots: Map<Int, CornerShotDetection> = emptyMap(),
    val faceObservationCounts: Map<FaceType, Int> = emptyMap(),
    val consensusPercent: Int = 100,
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
    val hasProAccess: Boolean get() = isProUser || isRewardedSessionUnlocked
    val activeScanFace: FaceType get() = AppConfig.GUIDED_CAPTURE_ORDER[activeGuidedIndex.coerceIn(0, AppConfig.FACE_COUNT - 1)]
    val activeShot: CornerShotSpec get() = AppConfig.CORNER_SHOTS[activeShotIndex.coerceIn(0, AppConfig.CORNER_SHOT_COUNT - 1)]
    val allFacesCaptured: Boolean get() = capturedFaces.size == AppConfig.FACE_COUNT
    val allShotsCaptured: Boolean get() = capturedShots.size == AppConfig.CORNER_SHOT_COUNT
    val hasRawSamples: Boolean get() = rawSamplesByFace.isNotEmpty() || capturedShots.isNotEmpty()
    val totalMoves: Int get() = solutionPlan?.moves?.size ?: 0
    val remainingMoves: Int get() = (totalMoves - currentStep).coerceAtLeast(0)
    val displayedFacelets: List<CubeColor>
        get() = solutionPlan?.statesByStep?.getOrNull(currentStep) ?: facelets
    val nextMove: CubeMove?
        get() = solutionPlan?.moves?.getOrNull(currentStep)
}

class CubeViewModel(application: Application) : AndroidViewModel(application) {

    private val cubixApp = application as CubixApplication
    private val preferencesRepository = cubixApp.preferencesRepository
    private val proBillingManager = cubixApp.proBillingManager
    private val adMobManager = cubixApp.adMobManager

    private val colorDetector = ColorDetector()
    private val validator = CubeValidator()
    private val solver = CubeSolver()

    /** Global reactive Pro entitlement exposed directly from ProBillingManager */
    val isProUser: StateFlow<Boolean> = proBillingManager.isProUser

    private val _uiState = MutableStateFlow(CubeUiState())
    val uiState: StateFlow<CubeUiState> = _uiState.asStateFlow()

    private var pendingStep: Int? = null
    private var autoPlayJob: Job? = null
    private var pendingProPattern: ProPattern? = null
    private var pendingProSpeed: Float? = null
    private var lastCompletedPlanRef: SolutionPlan? = null

    init {
        observeBillingState()
        bootstrapFrictionlessStartup()
    }

    private fun observeBillingState() {
        viewModelScope.launch {
            combine(
                proBillingManager.isProUser,
                proBillingManager.formattedProPrice,
                proBillingManager.isBusy
            ) { isPro, price, busy ->
                Triple(isPro, price, busy)
            }.collect { (isPro, price, busy) ->
                _uiState.update { state ->
                    state.copy(
                        isProUser = isPro,
                        formattedProPrice = price,
                        isBillingBusy = busy
                    )
                }
            }
        }
    }

    /**
     * Frictionless Startup Flow:
     * - First launch ONLY: show clean LanguageOnboardingScreen (auto-detected OS language, English fallback).
     * - Subsequent launches: enter main SCANNER screen directly with zero login wall.
     */
    private fun bootstrapFrictionlessStartup() {
        viewModelScope.launch {
            val prefs = preferencesRepository.loadInitialPreferences()
            _uiState.update {
                it.copy(
                    hasCompletedLanguageOnboarding = prefs.hasCompletedLanguageOnboarding,
                    detectedSystemLanguage = prefs.detectedSystemLanguage,
                    language = prefs.selectedLanguage,
                    isDarkTheme = prefs.isDarkTheme,
                    isProUser = prefs.isProUser || proBillingManager.isProUser.value,
                    currentScreen = if (prefs.hasCompletedLanguageOnboarding) {
                        AppScreen.SCANNER
                    } else {
                        AppScreen.LANGUAGE_ONBOARDING
                    }
                )
            }
        }
    }

    fun selectLanguage(lang: AppLanguage) {
        _uiState.update { it.copy(language = lang) }
        viewModelScope.launch {
            if (_uiState.value.hasCompletedLanguageOnboarding) {
                preferencesRepository.saveLanguage(lang)
            }
        }
    }

    fun confirmLanguageOnboarding() {
        val chosenLang = _uiState.value.language
        viewModelScope.launch {
            preferencesRepository.completeLanguageOnboarding(chosenLang)
            _uiState.update {
                it.copy(
                    hasCompletedLanguageOnboarding = true,
                    currentScreen = AppScreen.SCANNER
                )
            }
        }
    }

    fun toggleTheme() {
        val nextDark = !_uiState.value.isDarkTheme
        _uiState.update { it.copy(isDarkTheme = nextDark) }
        viewModelScope.launch {
            preferencesRepository.saveDarkTheme(nextDark)
        }
    }

    fun openProModal(reason: ProFeatureReason = ProFeatureReason.GENERAL) {
        _uiState.update {
            it.copy(
                showProModal = true,
                proModalReason = reason,
                billingError = null,
                proStatusMessageRes = null
            )
        }
    }

    fun dismissProModal() {
        pendingProPattern = null
        pendingProSpeed = null
        _uiState.update {
            it.copy(
                showProModal = false,
                billingError = null,
                proStatusMessageRes = null
            )
        }
    }

    fun purchasePro(activity: Activity) {
        _uiState.update { it.copy(billingError = null, proStatusMessageRes = null) }
        proBillingManager.launchProPurchase(activity) { event ->
            handleBillingEvent(event, closeModalOnSuccess = true)
        }
    }

    fun restorePurchases() {
        _uiState.update { it.copy(billingError = null, proStatusMessageRes = null) }
        proBillingManager.restorePurchases { event ->
            handleBillingEvent(event, closeModalOnSuccess = true)
        }
    }

    private fun handleBillingEvent(event: ProPurchaseEvent, closeModalOnSuccess: Boolean) {
        when (event) {
            ProPurchaseEvent.Purchased -> {
                _uiState.update {
                    it.copy(
                        isProUser = true,
                        billingError = null,
                        proStatusMessageRes = R.string.pro_purchase_success,
                        showProModal = if (closeModalOnSuccess) false else it.showProModal
                    )
                }
                applyPendingProAction()
            }
            ProPurchaseEvent.Restored -> {
                _uiState.update {
                    it.copy(
                        isProUser = true,
                        billingError = null,
                        proStatusMessageRes = R.string.pro_restore_success,
                        showProModal = if (closeModalOnSuccess) false else it.showProModal
                    )
                }
                applyPendingProAction()
            }
            ProPurchaseEvent.Cancelled -> {
                _uiState.update { it.copy(billingError = null) }
            }
            is ProPurchaseEvent.Error -> {
                _uiState.update {
                    it.copy(
                        billingError = event.kind,
                        proStatusMessageRes = null
                    )
                }
            }
        }
    }

    fun watchRewardedAdForSession(activity: Activity) {
        _uiState.update { it.copy(billingError = null, proStatusMessageRes = null) }
        adMobManager.showRewardedAd(
            activity = activity,
            onRewardEarned = {
                _uiState.update {
                    it.copy(
                        isRewardedSessionUnlocked = true,
                        showProModal = false,
                        proStatusMessageRes = R.string.pro_session_unlocked
                    )
                }
                applyPendingProAction()
            },
            onUnavailable = {
                _uiState.update {
                    it.copy(proStatusMessageRes = R.string.pro_rewarded_unavailable)
                }
            }
        )
    }

    private fun applyPendingProAction() {
        val pattern = pendingProPattern
        val speed = pendingProSpeed
        pendingProPattern = null
        pendingProSpeed = null
        if (speed != null) {
            _uiState.update {
                it.copy(
                    speedMultiplier = speed.coerceIn(
                        AppConfig.Animation.MIN_SPEED_MULTIPLIER,
                        AppConfig.Animation.MAX_SPEED_MULTIPLIER
                    )
                )
            }
        }
        if (pattern != null) {
            launchSpecialPatternInternal(pattern)
        }
    }

    fun onSolveCompleted(activity: Activity) {
        val currentPlan = _uiState.value.solutionPlan ?: return
        if (currentPlan === lastCompletedPlanRef) return
        lastCompletedPlanRef = currentPlan
        if (!_uiState.value.isProUser) {
            adMobManager.maybeShowInterstitialAfterSolve(activity)
        }
    }

    fun openSettings() {
        stopPlayback()
        _uiState.update {
            val prev = if (it.currentScreen in setOf(AppScreen.SCANNER, AppScreen.VALIDATION, AppScreen.PLAYER)) {
                it.currentScreen
            } else {
                it.previousMainScreen
            }
            it.copy(
                previousMainScreen = prev,
                currentScreen = AppScreen.SETTINGS,
                billingError = null,
                proStatusMessageRes = null
            )
        }
    }

    fun closeSettings() {
        _uiState.update {
            it.copy(
                currentScreen = it.previousMainScreen,
                billingError = null,
                proStatusMessageRes = null
            )
        }
    }

    fun navigateTo(screen: AppScreen) {
        stopPlayback()
        _uiState.update { it.copy(currentScreen = screen) }
    }

    fun selectCaptureMethod(method: CaptureMethod) = _uiState.update {
        it.copy(captureMethod = method)
    }

    fun selectGuidedFace(index: Int) = _uiState.update {
        it.copy(activeGuidedIndex = index.coerceIn(0, AppConfig.FACE_COUNT - 1))
    }

    fun selectShot(index: Int) = _uiState.update {
        it.copy(activeShotIndex = index.coerceIn(0, AppConfig.CORNER_SHOT_COUNT - 1))
    }

    fun processCapturedBitmap(bitmap: Bitmap) {
        viewModelScope.launch {
            val current = _uiState.value
            if (current.captureMethod == CaptureMethod.SINGLE_FACE) {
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

                val nextCaptured = current.capturedFaces + targetFace
                val nextMissing = AppConfig.GUIDED_CAPTURE_ORDER.indexOfFirst { it !in nextCaptured }
                val nextIdx = if (nextMissing != -1) nextMissing else (current.activeGuidedIndex + 1).coerceAtMost(AppConfig.FACE_COUNT - 1)

                _uiState.update { state ->
                    state.copy(
                        facelets = finalFacelets,
                        capturedFaces = nextCaptured,
                        rawSamplesByFace = updatedRaw,
                        isCalibrated = hasAll6 || state.isCalibrated,
                        validation = validator.validate(finalFacelets),
                        activeGuidedIndex = nextIdx
                    )
                }
            } else {
                val shotId = current.activeShotIndex.coerceIn(0, AppConfig.CORNER_SHOT_COUNT - 1)
                val calibratedCenters = colorDetector.extractCalibratedCentersFromShots(current.capturedShots)

                val detection = withContext(Dispatchers.Default) {
                    colorDetector.detectCornerShot(bitmap, shotId, calibratedCenters)
                }

                val updatedShots = current.capturedShots + (shotId to detection)
                val reconstruction = withContext(Dispatchers.Default) {
                    colorDetector.reconstructCubeFromCornerShots(updatedShots, current.facelets, validator)
                }

                val nextMissing = (0 until AppConfig.CORNER_SHOT_COUNT).firstOrNull { it !in updatedShots }
                val nextIdx = nextMissing ?: (shotId + 1).coerceAtMost(AppConfig.CORNER_SHOT_COUNT - 1)

                _uiState.update { state ->
                    state.copy(
                        facelets = reconstruction.facelets,
                        capturedShots = updatedShots,
                        faceObservationCounts = reconstruction.observationCounts,
                        consensusPercent = reconstruction.consensusPercent,
                        isCalibrated = reconstruction.isCalibrated,
                        validation = validator.validate(reconstruction.facelets),
                        activeShotIndex = nextIdx
                    )
                }
            }
        }
    }

    fun recalibrateFromCenters() {
        viewModelScope.launch {
            val state = _uiState.value
            if (state.captureMethod == CaptureMethod.THREE_FACES && state.capturedShots.isNotEmpty()) {
                val reconstruction = withContext(Dispatchers.Default) {
                    colorDetector.reconstructCubeFromCornerShots(state.capturedShots, state.facelets, validator)
                }
                _uiState.update {
                    it.copy(
                        facelets = reconstruction.facelets,
                        faceObservationCounts = reconstruction.observationCounts,
                        consensusPercent = reconstruction.consensusPercent,
                        isCalibrated = reconstruction.isCalibrated,
                        validation = validator.validate(reconstruction.facelets)
                    )
                }
                return@launch
            }
            if (state.rawSamplesByFace.isNotEmpty()) {
                val recalibrated = withContext(Dispatchers.Default) {
                    colorDetector.reclassifyFromCenters(state.rawSamplesByFace, state.facelets)
                }
                _uiState.update {
                    it.copy(
                        facelets = recalibrated,
                        isCalibrated = true,
                        validation = validator.validate(recalibrated)
                    )
                }
                return@launch
            }
            if (state.capturedShots.isNotEmpty()) {
                val reconstruction = withContext(Dispatchers.Default) {
                    colorDetector.reconstructCubeFromCornerShots(state.capturedShots, state.facelets, validator)
                }
                _uiState.update {
                    it.copy(
                        facelets = reconstruction.facelets,
                        faceObservationCounts = reconstruction.observationCounts,
                        consensusPercent = reconstruction.consensusPercent,
                        isCalibrated = reconstruction.isCalibrated,
                        validation = validator.validate(reconstruction.facelets)
                    )
                }
            }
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

    fun applyFacelets(newFacelets: List<CubeColor>) {
        if (newFacelets.size != AppConfig.TOTAL_FACELETS) return
        _uiState.update { state ->
            state.copy(facelets = newFacelets, validation = validator.validate(newFacelets))
        }
    }

    fun launchDemoMode() {
        stopPlayback()
        lastCompletedPlanRef = null
        viewModelScope.launch {
            _uiState.update { it.copy(isSolving = true) }
            val plan = withContext(Dispatchers.Default) { solver.createDemoScramble() }
            _uiState.update {
                it.copy(
                    isSolving = false,
                    facelets = plan.initialState,
                    capturedFaces = emptySet(),
                    rawSamplesByFace = emptyMap(),
                    capturedShots = emptyMap(),
                    faceObservationCounts = emptyMap(),
                    consensusPercent = 100,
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

    fun selectSpecialPattern(pattern: ProPattern) {
        if (!_uiState.value.hasProAccess) {
            pendingProPattern = pattern
            openProModal(ProFeatureReason.SPECIAL_PATTERNS)
            return
        }
        launchSpecialPatternInternal(pattern)
    }

    private fun launchSpecialPatternInternal(pattern: ProPattern) {
        stopPlayback()
        lastCompletedPlanRef = null
        viewModelScope.launch {
            val plan = withContext(Dispatchers.Default) {
                solver.createSpecialPatternPlan(pattern)
            }
            _uiState.update {
                it.copy(
                    facelets = plan.initialState,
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
        lastCompletedPlanRef = null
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
        val clamped = speed.coerceIn(
            AppConfig.Animation.MIN_SPEED_MULTIPLIER,
            AppConfig.Animation.MAX_SPEED_MULTIPLIER
        )
        if (!_uiState.value.hasProAccess && clamped > AppConfig.Monetization.FREE_MAX_SPEED_MULTIPLIER) {
            pendingProSpeed = clamped
            _uiState.update {
                it.copy(speedMultiplier = AppConfig.Monetization.FREE_MAX_SPEED_MULTIPLIER)
            }
            openProModal(ProFeatureReason.FAST_SPEED)
            return
        }
        _uiState.update { it.copy(speedMultiplier = clamped) }
    }

    fun togglePlayPause() {
        val state = _uiState.value
        if (state.totalMoves == 0) return
        if (state.isPlaying) {
            stopPlayback()
        } else {
            if (state.currentStep >= state.totalMoves) {
                lastCompletedPlanRef = null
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
        lastCompletedPlanRef = null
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
    path: 'app/src/main/java/com/cubix/solver/ui/screens/CubeWatermarks.kt',
    category: 'ui',
    language: 'kotlin',
    summaryFr: 'Filigranes 3D isométriques réutilisables (1 face et 3 faces) avec flèches directionnelles de rotation manuelle',
    summaryEn: 'Reusable 3D isometric cube watermarks (single-face & 3-face corner) with directional hand-rotation arrows',
    content: `package com.cubix.solver.ui.screens

import androidx.compose.foundation.Canvas
import androidx.compose.runtime.Composable
import androidx.compose.ui.Modifier
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.Path
import androidx.compose.ui.graphics.StrokeCap
import androidx.compose.ui.graphics.drawscope.Stroke
import com.cubix.solver.config.AppConfig
import com.cubix.solver.domain.model.CornerShotMotion
import com.cubix.solver.domain.model.CornerShotSpec
import com.cubix.solver.domain.model.FaceType
import com.cubix.solver.domain.model.TurnMotion

/**
 * Reusable visual 3D isometric cube watermark showing the active face + top & right neighbor colors,
 * plus an optional bold directional turn arrow showing the exact physical hand rotation.
 */
@Composable
fun IsometricCubeWatermark(
    activeFace: FaceType,
    modifier: Modifier = Modifier,
    alpha: Float = 1f,
    showTurnArrow: Boolean = false
) {
    val neighbors = AppConfig.FACE_NEIGHBORS.getValue(activeFace)
    val frontColor = activeFace.defaultColor.composeColor.copy(alpha = alpha)
    val topColor = neighbors.top.defaultColor.composeColor.copy(alpha = alpha * 0.9f)
    val rightColor = neighbors.right.defaultColor.composeColor.copy(alpha = alpha * 0.78f)
    val turnMotion = activeFace.turnMotion()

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

        if (showTurnArrow) {
            when (turnMotion) {
                TurnMotion.TURN_LEFT -> {
                    val arc = Path().apply {
                        moveTo(w * 0.82f, h * 0.78f)
                        cubicTo(w * 0.65f, h * 0.94f, w * 0.35f, h * 0.94f, w * 0.17f, h * 0.78f)
                    }
                    drawPath(arc, color = Color(0xFF0F172A), style = Stroke(width = 8f, cap = StrokeCap.Round))
                    drawPath(arc, color = Color(0xFF38BDF8), style = Stroke(width = 4.5f, cap = StrokeCap.Round))
                    val head = Path().apply {
                        moveTo(w * 0.11f, h * 0.73f)
                        lineTo(w * 0.25f, h * 0.72f)
                        lineTo(w * 0.19f, h * 0.86f)
                        close()
                    }
                    drawPath(head, color = Color(0xFF38BDF8))
                }
                TurnMotion.RETURN_TILT_DOWN -> {
                    val arc = Path().apply {
                        moveTo(w * 0.52f, h * 0.06f)
                        cubicTo(w * 0.35f, h * 0.14f, w * 0.28f, h * 0.32f, w * 0.32f, h * 0.62f)
                    }
                    drawPath(arc, color = Color(0xFF0F172A), style = Stroke(width = 8f, cap = StrokeCap.Round))
                    drawPath(arc, color = Color(0xFF38BDF8), style = Stroke(width = 4.5f, cap = StrokeCap.Round))
                    val head = Path().apply {
                        moveTo(w * 0.33f, h * 0.71f)
                        lineTo(w * 0.24f, h * 0.57f)
                        lineTo(w * 0.40f, h * 0.58f)
                        close()
                    }
                    drawPath(head, color = Color(0xFF38BDF8))
                }
                TurnMotion.FLIP_UP_180 -> {
                    val arc = Path().apply {
                        moveTo(w * 0.34f, h * 0.92f)
                        cubicTo(w * 0.20f, h * 0.70f, w * 0.20f, h * 0.36f, w * 0.42f, h * 0.14f)
                    }
                    drawPath(arc, color = Color(0xFF0F172A), style = Stroke(width = 8f, cap = StrokeCap.Round))
                    drawPath(arc, color = Color(0xFFFACC15), style = Stroke(width = 4.5f, cap = StrokeCap.Round))
                    val head = Path().apply {
                        moveTo(w * 0.48f, h * 0.08f)
                        lineTo(w * 0.33f, h * 0.12f)
                        lineTo(w * 0.44f, h * 0.23f)
                        close()
                    }
                    drawPath(head, color = Color(0xFFFACC15))
                }
                TurnMotion.START -> Unit
            }
        }
    }
}

/**
 * Isometric 3-face corner watermark for the 5-photo × 3-face capture flow, showing
 * the exact Top, Left & Right face colors plus a directional hand-rotation arrow.
 */
@Composable
fun CornerShotWatermark(
    shot: CornerShotSpec,
    modifier: Modifier = Modifier,
    alpha: Float = 1f,
    showTurnArrow: Boolean = false
) {
    val topColor = shot.topFace.defaultColor.composeColor.copy(alpha = alpha * 0.96f)
    val leftColor = shot.leftFace.defaultColor.composeColor.copy(alpha = alpha * 0.92f)
    val rightColor = shot.rightFace.defaultColor.composeColor.copy(alpha = alpha * 0.85f)

    Canvas(modifier = modifier) {
        val w = size.width
        val h = size.height
        val cx = w * 0.50f
        val cy = h * 0.50f
        val r = minOf(w, h) * 0.40f
        val vULx = -0.8660254f * r
        val vULy = -0.5f * r
        val vURx = 0.8660254f * r
        val vURy = -0.5f * r
        val vDNy = r

        val topPath = Path().apply {
            moveTo(cx + vULx + vURx, cy + vULy + vURy)
            lineTo(cx + vURx, cy + vURy)
            lineTo(cx, cy)
            lineTo(cx + vULx, cy + vULy)
            close()
        }
        drawPath(topPath, color = topColor)
        drawPath(topPath, color = Color(0xFF0F172A).copy(alpha = alpha), style = Stroke(width = 3f))

        val leftPath = Path().apply {
            moveTo(cx + vULx, cy + vULy)
            lineTo(cx, cy)
            lineTo(cx, cy + vDNy)
            lineTo(cx + vULx, cy + vULy + vDNy)
            close()
        }
        drawPath(leftPath, color = leftColor)
        drawPath(leftPath, color = Color(0xFF0F172A).copy(alpha = alpha), style = Stroke(width = 3f))

        val rightPath = Path().apply {
            moveTo(cx, cy)
            lineTo(cx + vURx, cy + vURy)
            lineTo(cx + vURx, cy + vURy + vDNy)
            lineTo(cx, cy + vDNy)
            close()
        }
        drawPath(rightPath, color = rightColor)
        drawPath(rightPath, color = Color(0xFF0F172A).copy(alpha = alpha), style = Stroke(width = 3f))

        if (showTurnArrow) {
            when (shot.motion) {
                CornerShotMotion.TURN_LEFT -> {
                    val arc = Path().apply {
                        moveTo(w * 0.82f, h * 0.80f)
                        cubicTo(w * 0.64f, h * 0.96f, w * 0.36f, h * 0.96f, w * 0.18f, h * 0.80f)
                    }
                    drawPath(arc, color = Color(0xFF0F172A), style = Stroke(width = 7f, cap = StrokeCap.Round))
                    drawPath(arc, color = Color(0xFF38BDF8), style = Stroke(width = 4f, cap = StrokeCap.Round))
                    val head = Path().apply {
                        moveTo(w * 0.12f, h * 0.74f)
                        lineTo(w * 0.25f, h * 0.74f)
                        lineTo(w * 0.19f, h * 0.87f)
                        close()
                    }
                    drawPath(head, color = Color(0xFF38BDF8))
                }
                CornerShotMotion.FLIP_UP_180 -> {
                    val arc = Path().apply {
                        moveTo(w * 0.28f, h * 0.90f)
                        cubicTo(w * 0.12f, h * 0.65f, w * 0.12f, h * 0.34f, w * 0.38f, h * 0.12f)
                    }
                    drawPath(arc, color = Color(0xFF0F172A), style = Stroke(width = 7f, cap = StrokeCap.Round))
                    drawPath(arc, color = Color(0xFFFACC15), style = Stroke(width = 4f, cap = StrokeCap.Round))
                    val head = Path().apply {
                        moveTo(w * 0.45f, h * 0.08f)
                        lineTo(w * 0.30f, h * 0.10f)
                        lineTo(w * 0.40f, h * 0.22f)
                        close()
                    }
                    drawPath(head, color = Color(0xFFFACC15))
                }
                CornerShotMotion.TURN_180 -> {
                    val arc = Path().apply {
                        moveTo(w * 0.84f, h * 0.74f)
                        cubicTo(w * 0.72f, h * 0.96f, w * 0.28f, h * 0.96f, w * 0.16f, h * 0.74f)
                    }
                    drawPath(arc, color = Color(0xFF0F172A), style = Stroke(width = 7f, cap = StrokeCap.Round))
                    drawPath(arc, color = Color(0xFF34D399), style = Stroke(width = 4f, cap = StrokeCap.Round))
                    val head = Path().apply {
                        moveTo(w * 0.11f, h * 0.67f)
                        lineTo(w * 0.24f, h * 0.69f)
                        lineTo(w * 0.17f, h * 0.82f)
                        close()
                    }
                    drawPath(head, color = Color(0xFF34D399))
                }
                CornerShotMotion.START -> Unit
            }
        }
    }
}
`,
  },
  {
    path: 'app/src/main/java/com/cubix/solver/ui/screens/CameraScannerScreen.kt',
    category: 'ui',
    language: 'kotlin',
    summaryFr: 'Écran CameraX 3 méthodes : Photo par face (6×1), Photo 3 faces (5×3) et accès direct Ajustement par couleur',
    summaryEn: 'CameraX 3-way scanner: 1 Face/Photo (6×1), 3 Faces/Photo (5×3), and direct Adjust by Color editor',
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
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.filled.CameraAlt
import androidx.compose.material.icons.filled.Check
import androidx.compose.material.icons.filled.Palette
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
import androidx.compose.ui.graphics.Path
import androidx.compose.ui.graphics.drawscope.Stroke
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.platform.LocalLayoutDirection
import androidx.compose.ui.res.stringResource
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.unit.LayoutDirection
import androidx.compose.ui.unit.dp
import androidx.compose.ui.viewinterop.AndroidView
import androidx.core.content.ContextCompat
import androidx.lifecycle.compose.LocalLifecycleOwner
import com.cubix.solver.R
import com.cubix.solver.config.AppConfig
import com.cubix.solver.domain.model.AppLanguage
import com.cubix.solver.domain.model.CaptureMethod
import com.cubix.solver.domain.model.CubeColor
import com.cubix.solver.domain.vision.ColorDetector
import com.cubix.solver.domain.vision.CornerShotDetection
import com.cubix.solver.domain.vision.IsoFaceRole
import com.cubix.solver.ui.viewmodel.CubeUiState
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.delay
import kotlinx.coroutines.isActive
import kotlinx.coroutines.withContext

@Composable
fun CameraScannerScreen(
    state: CubeUiState,
    onSelectCaptureMethod: (CaptureMethod) -> Unit,
    onSelectFace: (Int) -> Unit,
    onSelectShot: (Int) -> Unit,
    onBitmapCaptured: (android.graphics.Bitmap) -> Unit,
    onLaunchDemo: () -> Unit,
    onProceedToValidation: () -> Unit
) {
    val context = LocalContext.current
    val lifecycleOwner = LocalLifecycleOwner.current
    var previewViewRef by remember { mutableStateOf<PreviewView?>(null) }
    var liveSingleColors by remember { mutableStateOf<List<CubeColor>?>(null) }
    var liveCornerDetection by remember { mutableStateOf<CornerShotDetection?>(null) }
    val liveDetector = remember { ColorDetector() }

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

    // Live CIELAB preview loop adapting to 1-face (9 stickers) or 3-face corner (27 stickers)
    LaunchedEffect(
        hasCameraPermission,
        state.captureMethod,
        state.rawSamplesByFace,
        state.capturedShots,
        state.activeShotIndex
    ) {
        if (!hasCameraPermission) {
            liveSingleColors = null
            liveCornerDetection = null
            return@LaunchedEffect
        }
        val singleCenters = mutableMapOf<CubeColor, AppConfig.LabReference>()
        state.rawSamplesByFace.forEach { (face, samples) ->
            if (samples.size == AppConfig.FACELETS_PER_FACE) {
                singleCenters[face.defaultColor] = samples[AppConfig.CENTER_CELL_INDEX].lab
            }
        }
        val cornerCenters = liveDetector.extractCalibratedCentersFromShots(state.capturedShots)

        while (isActive) {
            val bmp = previewViewRef?.bitmap
            if (bmp != null) {
                if (state.captureMethod == CaptureMethod.SINGLE_FACE) {
                    val detected = withContext(Dispatchers.Default) {
                        liveDetector.detectFaceColors(bmp, singleCenters).colors
                    }
                    liveSingleColors = detected
                } else {
                    val det = withContext(Dispatchers.Default) {
                        liveDetector.detectCornerShot(bmp, state.activeShotIndex, cornerCenters)
                    }
                    liveCornerDetection = det
                }
            }
            delay(AppConfig.Vision.LIVE_ANALYSIS_THROTTLE_MS)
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

    val isSingleMode = state.captureMethod == CaptureMethod.SINGLE_FACE
    val activeFace = state.activeScanFace
    val neighbors = AppConfig.FACE_NEIGHBORS.getValue(activeFace)
    val liveSingleCenter = liveSingleColors?.getOrNull(AppConfig.CENTER_CELL_INDEX)
    val isSingleCenterAligned = liveSingleCenter == activeFace.defaultColor

    val activeShot = state.activeShot
    val topAligned = liveCornerDetection?.topColors?.getOrNull(4) == activeShot.topFace.defaultColor
    val leftAligned = liveCornerDetection?.leftColors?.getOrNull(4) == activeShot.leftFace.defaultColor
    val rightAligned = liveCornerDetection?.rightColors?.getOrNull(4) == activeShot.rightFace.defaultColor

    val labelSingle = when (state.language) {
        AppLanguage.FR -> "1 face (6)"
        AppLanguage.AR -> "وجه (6)"
        AppLanguage.ES -> "1 cara (6)"
        AppLanguage.DE -> "1 Seite (6)"
        AppLanguage.EN -> "1 Face (6)"
    }
    val labelThree = when (state.language) {
        AppLanguage.FR -> "3 faces (5)"
        AppLanguage.AR -> "3 أوجه (5)"
        AppLanguage.ES -> "3 caras (5)"
        AppLanguage.DE -> "3 Seiten (5)"
        AppLanguage.EN -> "3 Faces (5)"
    }
    val labelColors = when (state.language) {
        AppLanguage.FR -> "Couleurs"
        AppLanguage.AR -> "الألوان"
        AppLanguage.ES -> "Colores"
        AppLanguage.DE -> "Farben"
        AppLanguage.EN -> "Colors"
    }

    val captureBtnLabel = if (isSingleMode) {
        stringResource(R.string.capture_face) + " (\${state.activeGuidedIndex + 1}/6)"
    } else {
        when (state.language) {
            AppLanguage.FR -> "Capturer \${activeShot.id + 1}/5"
            AppLanguage.AR -> "التقاط \${activeShot.id + 1}/5"
            AppLanguage.ES -> "Capturar \${activeShot.id + 1}/5"
            AppLanguage.DE -> "Foto \${activeShot.id + 1}/5"
            AppLanguage.EN -> "Capture \${activeShot.id + 1}/5"
        }
    }

    val adjustColorsCta = when (state.language) {
        AppLanguage.FR -> "Ajuster & valider"
        AppLanguage.AR -> "تعديل بالألوان"
        AppLanguage.ES -> "Ajustar colores"
        AppLanguage.DE -> "Farben anpassen"
        AppLanguage.EN -> "Adjust Colors"
    }

    Column(
        modifier = Modifier
            .fillMaxSize()
            .padding(12.dp),
        verticalArrangement = Arrangement.spacedBy(8.dp)
    ) {
        // 3-Way Acquisition Method Selector: (1) Photo per face 6x1 | (2) Photo 3 faces 5x3 | (3) Adjust by Color
        Row(
            modifier = Modifier.fillMaxWidth(),
            horizontalArrangement = Arrangement.spacedBy(6.dp)
        ) {
            FilledTonalButton(
                onClick = { onSelectCaptureMethod(CaptureMethod.SINGLE_FACE) },
                modifier = Modifier.weight(1f).height(38.dp),
                contentPadding = PaddingValues(horizontal = 6.dp, vertical = 2.dp),
                colors = ButtonDefaults.filledTonalButtonColors(
                    containerColor = if (isSingleMode) MaterialTheme.colorScheme.primary
                    else MaterialTheme.colorScheme.surfaceVariant,
                    contentColor = if (isSingleMode) MaterialTheme.colorScheme.onPrimary
                    else MaterialTheme.colorScheme.onSurfaceVariant
                )
            ) {
                Text(labelSingle, style = MaterialTheme.typography.labelMedium, fontWeight = FontWeight.Bold, maxLines = 1)
            }
            FilledTonalButton(
                onClick = { onSelectCaptureMethod(CaptureMethod.THREE_FACES) },
                modifier = Modifier.weight(1f).height(38.dp),
                contentPadding = PaddingValues(horizontal = 6.dp, vertical = 2.dp),
                colors = ButtonDefaults.filledTonalButtonColors(
                    containerColor = if (!isSingleMode) MaterialTheme.colorScheme.primary
                    else MaterialTheme.colorScheme.surfaceVariant,
                    contentColor = if (!isSingleMode) MaterialTheme.colorScheme.onPrimary
                    else MaterialTheme.colorScheme.onSurfaceVariant
                )
            ) {
                Text(labelThree, style = MaterialTheme.typography.labelMedium, fontWeight = FontWeight.Bold, maxLines = 1)
            }
            OutlinedButton(
                onClick = onProceedToValidation,
                modifier = Modifier.weight(0.95f).height(38.dp),
                contentPadding = PaddingValues(horizontal = 6.dp, vertical = 2.dp)
            ) {
                Icon(Icons.Default.Palette, contentDescription = null, modifier = Modifier.size(15.dp))
                Spacer(Modifier.width(4.dp))
                Text(labelColors, style = MaterialTheme.typography.labelMedium, fontWeight = FontWeight.Bold, maxLines = 1)
            }
        }

        // Step Progress Strip (6 faces for SINGLE_FACE OR 5 corner shots for THREE_FACES)
        if (isSingleMode) {
            Row(
                modifier = Modifier.fillMaxWidth(),
                horizontalArrangement = Arrangement.spacedBy(6.dp)
            ) {
                AppConfig.GUIDED_CAPTURE_ORDER.forEachIndexed { idx, face ->
                    val selected = idx == state.activeGuidedIndex
                    val done = face in state.capturedFaces
                    FilledTonalButton(
                        onClick = { onSelectFace(idx) },
                        modifier = Modifier.weight(1f).height(40.dp),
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
        } else {
            Row(
                modifier = Modifier.fillMaxWidth(),
                horizontalArrangement = Arrangement.spacedBy(6.dp)
            ) {
                AppConfig.CORNER_SHOTS.forEachIndexed { idx, shot ->
                    val selected = idx == state.activeShotIndex
                    val done = idx in state.capturedShots
                    FilledTonalButton(
                        onClick = { onSelectShot(idx) },
                        modifier = Modifier.weight(1f).height(42.dp),
                        contentPadding = PaddingValues(horizontal = 4.dp, vertical = 4.dp),
                        colors = ButtonDefaults.filledTonalButtonColors(
                            containerColor = if (selected) MaterialTheme.colorScheme.primary
                            else MaterialTheme.colorScheme.surfaceVariant
                        )
                    ) {
                        Column(
                            horizontalAlignment = Alignment.CenterHorizontally,
                            verticalArrangement = Arrangement.spacedBy(2.dp)
                        ) {
                            Row(horizontalArrangement = Arrangement.spacedBy(2.dp)) {
                                listOf(shot.topFace, shot.leftFace, shot.rightFace).forEach { f ->
                                    Box(
                                        modifier = Modifier
                                            .size(9.dp)
                                            .clip(RoundedCornerShape(2.dp))
                                            .background(f.defaultColor.composeColor)
                                            .border(0.8.dp, Color.Black.copy(alpha = 0.35f), RoundedCornerShape(2.dp))
                                    )
                                }
                            }
                            Row(verticalAlignment = Alignment.CenterVertically) {
                                Text(
                                    text = "\${idx + 1}",
                                    style = MaterialTheme.typography.labelSmall,
                                    fontWeight = FontWeight.Bold,
                                    color = if (selected) MaterialTheme.colorScheme.onPrimary
                                    else MaterialTheme.colorScheme.onSurfaceVariant
                                )
                                if (done) {
                                    Spacer(Modifier.width(2.dp))
                                    Icon(
                                        imageVector = Icons.Default.Check,
                                        contentDescription = null,
                                        tint = if (selected) MaterialTheme.colorScheme.onPrimary else Color(0xFF16A34A),
                                        modifier = Modifier.size(11.dp)
                                    )
                                }
                            }
                        }
                    }
                }
            }
        }

        // CameraX Preview (always LTR so physical Left/Right match cube orientation even in Arabic RTL)
        CompositionLocalProvider(LocalLayoutDirection provides LayoutDirection.Ltr) {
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

                if (isSingleMode) {
                    // Single-Face 3x3 Target Grid + Live 9-Sticker CIELAB Dots + 4-Side Compass
                    Canvas(modifier = Modifier.fillMaxSize()) {
                        val side = minOf(size.width, size.height) * AppConfig.Vision.OVERLAY_GRID_FRACTION
                        val left = (size.width - side) / 2f
                        val top = (size.height - side) / 2f
                        val step = side / AppConfig.GRID_SIZE

                        val centerLeft = left + step + step * 0.16f
                        val centerTop = top + step + step * 0.16f
                        val centerBox = step * 0.68f
                        drawRoundRect(
                            color = activeFace.defaultColor.composeColor.copy(alpha = 0.56f),
                            topLeft = Offset(centerLeft, centerTop),
                            size = Size(centerBox, centerBox),
                            cornerRadius = CornerRadius(12f, 12f)
                        )
                        val ringColor = when {
                            liveSingleCenter == null -> Color.White
                            isSingleCenterAligned -> Color(0xFF34D399)
                            else -> Color(0xFFFBBF24)
                        }
                        drawRoundRect(
                            color = ringColor,
                            topLeft = Offset(centerLeft, centerTop),
                            size = Size(centerBox, centerBox),
                            cornerRadius = CornerRadius(12f, 12f),
                            style = Stroke(width = 5f)
                        )

                        val live = liveSingleColors
                        if (live != null && live.size == AppConfig.FACELETS_PER_FACE) {
                            val dotSize = step * 0.28f
                            for (row in 0 until AppConfig.GRID_SIZE) {
                                for (col in 0 until AppConfig.GRID_SIZE) {
                                    val cellIdx = row * 3 + col
                                    if (cellIdx == AppConfig.CENTER_CELL_INDEX) continue
                                    val dx = left + (col + 0.5f) * step - dotSize / 2f
                                    val dy = top + (row + 0.5f) * step - dotSize / 2f
                                    drawRoundRect(
                                        color = live[cellIdx].composeColor,
                                        topLeft = Offset(dx, dy),
                                        size = Size(dotSize, dotSize),
                                        cornerRadius = CornerRadius(6f, 6f)
                                    )
                                    drawRoundRect(
                                        color = Color.White,
                                        topLeft = Offset(dx, dy),
                                        size = Size(dotSize, dotSize),
                                        cornerRadius = CornerRadius(6f, 6f),
                                        style = Stroke(width = 2.5f)
                                    )
                                }
                            }
                        }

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

                    CompassEdgePill(
                        arrow = "▲",
                        color = neighbors.top.defaultColor,
                        label = neighbors.top.defaultColor.label(state.language),
                        vertical = false,
                        modifier = Modifier.align(Alignment.TopCenter).padding(top = 8.dp)
                    )
                    CompassEdgePill(
                        arrow = "▼",
                        color = neighbors.bottom.defaultColor,
                        label = neighbors.bottom.defaultColor.label(state.language),
                        vertical = false,
                        modifier = Modifier.align(Alignment.BottomCenter).padding(bottom = 8.dp)
                    )
                    CompassEdgePill(
                        arrow = "◀",
                        color = neighbors.left.defaultColor,
                        label = neighbors.left.defaultColor.label(state.language),
                        vertical = true,
                        modifier = Modifier.align(Alignment.CenterStart).padding(start = 6.dp)
                    )
                    CompassEdgePill(
                        arrow = "▶",
                        color = neighbors.right.defaultColor,
                        label = neighbors.right.defaultColor.label(state.language),
                        vertical = true,
                        modifier = Modifier.align(Alignment.CenterEnd).padding(end = 6.dp)
                    )

                    Surface(
                        color = Color(0xCC0B0E14),
                        shape = RoundedCornerShape(14.dp),
                        modifier = Modifier.align(Alignment.TopEnd).padding(8.dp)
                    ) {
                        IsometricCubeWatermark(
                            activeFace = activeFace,
                            alpha = 0.96f,
                            showTurnArrow = true,
                            modifier = Modifier.padding(5.dp).size(50.dp)
                        )
                    }
                } else {
                    // Three-Face Isometric Wireframe + Live 27-Sticker CIELAB Dots
                    Canvas(modifier = Modifier.fillMaxSize()) {
                        val w = size.width
                        val h = size.height
                        val cx = w * 0.5f
                        val cy = h * 0.5f
                        val r = minOf(w, h) * AppConfig.Vision.ISO_HEX_RADIUS_FRACTION
                        val vULx = -0.8660254f * r
                        val vULy = -0.5f * r
                        val vURx = 0.8660254f * r
                        val vURy = -0.5f * r
                        val vDNy = r

                        val topPath = Path().apply {
                            moveTo(cx + vULx + vURx, cy + vULy + vURy)
                            lineTo(cx + vURx, cy + vURy)
                            lineTo(cx, cy)
                            lineTo(cx + vULx, cy + vULy)
                            close()
                        }
                        val leftPath = Path().apply {
                            moveTo(cx + vULx, cy + vULy)
                            lineTo(cx, cy)
                            lineTo(cx, cy + vDNy)
                            lineTo(cx + vULx, cy + vULy + vDNy)
                            close()
                        }
                        val rightPath = Path().apply {
                            moveTo(cx, cy)
                            lineTo(cx + vURx, cy + vURy)
                            lineTo(cx + vURx, cy + vURy + vDNy)
                            lineTo(cx, cy + vDNy)
                            close()
                        }

                        drawPath(topPath, color = activeShot.topFace.defaultColor.composeColor.copy(alpha = 0.14f))
                        drawPath(leftPath, color = activeShot.leftFace.defaultColor.composeColor.copy(alpha = 0.14f))
                        drawPath(rightPath, color = activeShot.rightFace.defaultColor.composeColor.copy(alpha = 0.14f))

                        val gridColor = Color.White.copy(alpha = 0.85f)
                        for (k in 0..3) {
                            val t = k / 3f
                            drawLine(
                                color = gridColor,
                                start = Offset((cx + vULx + vURx) + t * (-vULx), (cy + vULy + vURy) + t * (-vULy)),
                                end = Offset((cx + vULx) + t * (-vULx), (cy + vULy) + t * (-vULy)),
                                strokeWidth = if (k == 0 || k == 3) 4f else 2f
                            )
                            drawLine(
                                color = gridColor,
                                start = Offset((cx + vULx + vURx) + t * (-vURx), (cy + vULy + vURy) + t * (-vURy)),
                                end = Offset((cx + vURx) + t * (-vURx), (cy + vURy) + t * (-vURy)),
                                strokeWidth = if (k == 0 || k == 3) 4f else 2f
                            )
                            drawLine(
                                color = gridColor,
                                start = Offset((cx + vULx) + t * (-vULx), (cy + vULy) + t * (-vULy)),
                                end = Offset((cx + vULx) + t * (-vULx), (cy + vULy) + t * (-vULy) + vDNy),
                                strokeWidth = if (k == 0 || k == 3) 4f else 2f
                            )
                            drawLine(
                                color = gridColor,
                                start = Offset(cx + vULx, cy + vULy + t * vDNy),
                                end = Offset(cx, cy + t * vDNy),
                                strokeWidth = if (k == 0 || k == 3) 4f else 2f
                            )
                            drawLine(
                                color = gridColor,
                                start = Offset(cx + t * vURx, cy + t * vURy),
                                end = Offset(cx + t * vURx, cy + t * vURy + vDNy),
                                strokeWidth = if (k == 0 || k == 3) 4f else 2f
                            )
                            drawLine(
                                color = gridColor,
                                start = Offset(cx, cy + t * vDNy),
                                end = Offset(cx + vURx, cy + vURy + t * vDNy),
                                strokeWidth = if (k == 0 || k == 3) 4f else 2f
                            )
                        }

                        fun drawFaceDots(role: IsoFaceRole, liveColors: List<CubeColor>?, expectedCenter: CubeColor, aligned: Boolean) {
                            val dotRadius = r * 0.085f
                            for (row in 0 until 3) {
                                for (col in 0 until 3) {
                                    val local = row * 3 + col
                                    val pt = liveDetector.getIsometricStickerCenter(role, row, col, w, h)
                                    val center = Offset(pt.x, pt.y)
                                    val isCenter = local == 4
                                    val fill = liveColors?.getOrNull(local)?.composeColor
                                        ?: if (isCenter) expectedCenter.composeColor.copy(alpha = 0.72f) else Color.White.copy(alpha = 0.25f)
                                    drawCircle(
                                        color = fill,
                                        radius = if (isCenter) dotRadius * 1.45f else dotRadius,
                                        center = center
                                    )
                                    val strokeColor = when {
                                        isCenter && liveColors != null && aligned -> Color(0xFF34D399)
                                        isCenter && liveColors != null -> Color(0xFFFBBF24)
                                        else -> Color.White
                                    }
                                    drawCircle(
                                        color = strokeColor,
                                        radius = if (isCenter) dotRadius * 1.45f else dotRadius,
                                        center = center,
                                        style = Stroke(width = if (isCenter) 4.5f else 2.2f)
                                    )
                                }
                            }
                        }

                        drawFaceDots(IsoFaceRole.TOP, liveCornerDetection?.topColors, activeShot.topFace.defaultColor, topAligned)
                        drawFaceDots(IsoFaceRole.LEFT, liveCornerDetection?.leftColors, activeShot.leftFace.defaultColor, leftAligned)
                        drawFaceDots(IsoFaceRole.RIGHT, liveCornerDetection?.rightColors, activeShot.rightFace.defaultColor, rightAligned)
                    }

                    CornerFaceBadge(
                        color = activeShot.topFace.defaultColor,
                        label = activeShot.topFace.defaultColor.label(state.language),
                        aligned = if (liveCornerDetection == null) null else topAligned,
                        modifier = Modifier.align(Alignment.TopCenter).padding(top = 8.dp)
                    )
                    CornerFaceBadge(
                        color = activeShot.leftFace.defaultColor,
                        label = activeShot.leftFace.defaultColor.label(state.language),
                        aligned = if (liveCornerDetection == null) null else leftAligned,
                        modifier = Modifier.align(Alignment.BottomStart).padding(start = 8.dp, bottom = 8.dp)
                    )
                    CornerFaceBadge(
                        color = activeShot.rightFace.defaultColor,
                        label = activeShot.rightFace.defaultColor.label(state.language),
                        aligned = if (liveCornerDetection == null) null else rightAligned,
                        modifier = Modifier.align(Alignment.BottomEnd).padding(end = 8.dp, bottom = 8.dp)
                    )

                    Surface(
                        color = Color(0xCC0B0E14),
                        shape = RoundedCornerShape(14.dp),
                        modifier = Modifier.align(Alignment.TopEnd).padding(8.dp)
                    ) {
                        CornerShotWatermark(
                            shot = activeShot,
                            alpha = 0.96f,
                            showTurnArrow = true,
                            modifier = Modifier.padding(5.dp).size(50.dp)
                        )
                    }
                }
            }
        }

        // 6-Face Multi-View Coverage Strip (shown in 3-face corner mode)
        if (!isSingleMode) {
            Row(
                modifier = Modifier.fillMaxWidth(),
                horizontalArrangement = Arrangement.spacedBy(5.dp),
                verticalAlignment = Alignment.CenterVertically
            ) {
                AppConfig.STANDARD_CAPTURE_ORDER.forEach { face ->
                    val count = state.faceObservationCounts[face] ?: 0
                    Surface(
                        color = if (count > 0) MaterialTheme.colorScheme.secondaryContainer
                        else MaterialTheme.colorScheme.surfaceVariant,
                        shape = RoundedCornerShape(8.dp),
                        modifier = Modifier.weight(1f)
                    ) {
                        Row(
                            modifier = Modifier.padding(horizontal = 4.dp, vertical = 4.dp),
                            horizontalArrangement = Arrangement.Center,
                            verticalAlignment = Alignment.CenterVertically
                        ) {
                            Box(
                                modifier = Modifier
                                    .size(11.dp)
                                    .clip(RoundedCornerShape(3.dp))
                                    .background(face.defaultColor.composeColor)
                                    .border(0.8.dp, Color.Black.copy(alpha = 0.3f), RoundedCornerShape(3.dp))
                            )
                            Spacer(Modifier.width(3.dp))
                            Text(
                                text = "\${count}×",
                                style = MaterialTheme.typography.labelSmall,
                                fontWeight = FontWeight.Bold
                            )
                        }
                    }
                }
            }
        }

        // Coaching Card for active step (adapts cleanly to 1-face or 3-face mode)
        Surface(
            tonalElevation = 2.dp,
            shape = RoundedCornerShape(14.dp),
            modifier = Modifier.fillMaxWidth()
        ) {
            Row(
                modifier = Modifier.padding(horizontal = 12.dp, vertical = 8.dp),
                verticalAlignment = Alignment.CenterVertically,
                horizontalArrangement = Arrangement.spacedBy(10.dp)
            ) {
                if (isSingleMode) {
                    IsometricCubeWatermark(
                        activeFace = activeFace,
                        showTurnArrow = true,
                        modifier = Modifier.size(46.dp)
                    )
                } else {
                    CornerShotWatermark(
                        shot = activeShot,
                        showTurnArrow = true,
                        modifier = Modifier.size(46.dp)
                    )
                }
                Column(
                    modifier = Modifier.weight(1f),
                    verticalArrangement = Arrangement.spacedBy(2.dp)
                ) {
                    Surface(
                        color = MaterialTheme.colorScheme.primary,
                        shape = RoundedCornerShape(6.dp)
                    ) {
                        Text(
                            text = if (isSingleMode) activeFace.turnMotionLabel(state.language)
                            else activeShot.motionLabel(state.language),
                            style = MaterialTheme.typography.labelSmall,
                            fontWeight = FontWeight.Bold,
                            color = MaterialTheme.colorScheme.onPrimary,
                            modifier = Modifier.padding(horizontal = 8.dp, vertical = 2.dp)
                        )
                    }
                    Text(
                        text = if (isSingleMode) activeFace.title(state.language)
                        else activeShot.title(state.language),
                        style = MaterialTheme.typography.labelMedium,
                        fontWeight = FontWeight.Bold
                    )
                    Text(
                        text = if (isSingleMode) activeFace.coachHint(state.language)
                        else activeShot.hint(state.language),
                        style = MaterialTheme.typography.bodySmall,
                        color = MaterialTheme.colorScheme.onSurfaceVariant
                    )
                }
            }
        }

        // Capture, Gallery, Demo & Adjust-by-Color Controls
        Column(verticalArrangement = Arrangement.spacedBy(8.dp)) {
            Row(
                modifier = Modifier.fillMaxWidth(),
                horizontalArrangement = Arrangement.spacedBy(10.dp)
            ) {
                Button(
                    onClick = { previewViewRef?.bitmap?.let(onBitmapCaptured) },
                    modifier = Modifier.weight(1f).height(46.dp)
                ) {
                    Icon(Icons.Default.CameraAlt, contentDescription = null)
                    Spacer(Modifier.width(6.dp))
                    Text(captureBtnLabel, maxLines = 1)
                }
                OutlinedButton(
                    onClick = { galleryLauncher.launch("image/*") },
                    modifier = Modifier.weight(0.68f).height(46.dp)
                ) {
                    Icon(Icons.Default.PhotoLibrary, contentDescription = null)
                    Spacer(Modifier.width(4.dp))
                    Text(stringResource(R.string.import_gallery), maxLines = 1)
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

                val isReady = if (isSingleMode) state.allFacesCaptured else state.allShotsCaptured
                Button(
                    onClick = onProceedToValidation,
                    colors = if (isReady) {
                        ButtonDefaults.buttonColors(containerColor = Color(0xFF16A34A))
                    } else {
                        ButtonDefaults.buttonColors()
                    },
                    modifier = Modifier.weight(1.05f).height(44.dp)
                ) {
                    Icon(Icons.Default.Palette, contentDescription = null, modifier = Modifier.size(16.dp))
                    Spacer(Modifier.width(5.dp))
                    Text(adjustColorsCta, maxLines = 1)
                }
            }
        }
    }
}

@Composable
private fun CompassEdgePill(
    arrow: String,
    color: CubeColor,
    label: String,
    vertical: Boolean,
    modifier: Modifier = Modifier
) {
    Surface(
        color = Color(0xD90B0E14),
        shape = RoundedCornerShape(8.dp),
        modifier = modifier.border(1.dp, Color.White.copy(alpha = 0.25f), RoundedCornerShape(8.dp))
    ) {
        if (vertical) {
            Column(
                modifier = Modifier.padding(horizontal = 6.dp, vertical = 6.dp),
                horizontalAlignment = Alignment.CenterHorizontally,
                verticalArrangement = Arrangement.spacedBy(3.dp)
            ) {
                Text(text = arrow, color = Color.White, style = MaterialTheme.typography.labelSmall, fontWeight = FontWeight.Bold)
                Box(
                    modifier = Modifier
                        .size(13.dp)
                        .clip(RoundedCornerShape(3.dp))
                        .background(color.composeColor)
                        .border(1.dp, Color.White.copy(alpha = 0.7f), RoundedCornerShape(3.dp))
                )
                Text(text = label, color = Color.White, style = MaterialTheme.typography.labelSmall, fontWeight = FontWeight.Bold)
            }
        } else {
            Row(
                modifier = Modifier.padding(horizontal = 9.dp, vertical = 4.dp),
                verticalAlignment = Alignment.CenterVertically,
                horizontalArrangement = Arrangement.spacedBy(5.dp)
            ) {
                Box(
                    modifier = Modifier
                        .size(12.dp)
                        .clip(RoundedCornerShape(3.dp))
                        .background(color.composeColor)
                        .border(1.dp, Color.White.copy(alpha = 0.7f), RoundedCornerShape(3.dp))
                )
                Text(
                    text = "\$arrow \$label",
                    color = Color.White,
                    style = MaterialTheme.typography.labelSmall,
                    fontWeight = FontWeight.Bold
                )
            }
        }
    }
}

@Composable
private fun CornerFaceBadge(
    color: CubeColor,
    label: String,
    aligned: Boolean?,
    modifier: Modifier = Modifier
) {
    val borderColor = when (aligned) {
        true -> Color(0xFF34D399)
        false -> Color(0xFFFBBF24)
        null -> Color.White.copy(alpha = 0.28f)
    }
    Surface(
        color = Color(0xD90B0E14),
        shape = RoundedCornerShape(8.dp),
        modifier = modifier.border(1.2.dp, borderColor, RoundedCornerShape(8.dp))
    ) {
        Row(
            modifier = Modifier.padding(horizontal = 8.dp, vertical = 4.dp),
            verticalAlignment = Alignment.CenterVertically,
            horizontalArrangement = Arrangement.spacedBy(5.dp)
        ) {
            Box(
                modifier = Modifier
                    .size(11.dp)
                    .clip(RoundedCornerShape(3.dp))
                    .background(color.composeColor)
                    .border(1.dp, Color.White.copy(alpha = 0.7f), RoundedCornerShape(3.dp))
            )
            Text(
                text = label,
                color = Color.White,
                style = MaterialTheme.typography.labelSmall,
                fontWeight = FontWeight.Bold
            )
            if (aligned != null) {
                Box(
                    modifier = Modifier
                        .size(7.dp)
                        .clip(CircleShape)
                        .background(if (aligned) Color(0xFF34D399) else Color(0xFFFBBF24))
                )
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
    summaryFr: 'Patron 2D interactif avec bouton Pivoter 90° par face, recalibration 6 centres, diagnostic et assistant d’aide à la correction',
    summaryEn: 'Interactive 2D net with per-face 90° rotate button, 6-center recalibration, diagnostics & interactive repair help assistant',
    content: `package com.cubix.solver.ui.screens

import androidx.compose.foundation.background
import androidx.compose.foundation.border
import androidx.compose.foundation.clickable
import androidx.compose.foundation.layout.*
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.foundation.verticalScroll
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.filled.AutoFixHigh
import androidx.compose.material.icons.filled.CheckCircle
import androidx.compose.material.icons.filled.HelpOutline
import androidx.compose.material.icons.filled.Info
import androidx.compose.material.icons.filled.RotateRight
import androidx.compose.material.icons.filled.SwapHoriz
import androidx.compose.material.icons.filled.Tune
import androidx.compose.material.icons.filled.Visibility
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
import com.cubix.solver.domain.model.AppLanguage
import com.cubix.solver.domain.model.CubeColor
import com.cubix.solver.domain.model.ValidationIssueKind
import com.cubix.solver.domain.solver.CubeValidator
import com.cubix.solver.domain.solver.FaceRotationFix
import com.cubix.solver.domain.solver.OrientationFixMode
import com.cubix.solver.domain.solver.SingleStickerFix
import com.cubix.solver.domain.solver.StickerSwapSuggestion
import com.cubix.solver.ui.viewmodel.CubeUiState

@Composable
fun CubeValidationScreen(
    state: CubeUiState,
    onUpdateFacelet: (Int, CubeColor) -> Unit,
    onApplyFacelets: (List<CubeColor>) -> Unit,
    onRotateFace90: (Int) -> Unit,
    onRecalibrateCenters: () -> Unit,
    onSolve: () -> Unit
) {
    var selectedColor by remember { mutableStateOf(CubeColor.RED) }
    var helpDialogOpen by remember { mutableStateOf(false) }
    var highlightedIndices by remember { mutableStateOf<Set<Int>>(emptySet()) }
    val scrollState = rememberScrollState()
    val validator = remember { CubeValidator() }
    val copy = remember(state.language) { helpCopyFor(state.language) }

    // Compute instant 1-tap auto-repair suggestions right on screen whenever invalid
    val autoRotationFix: FaceRotationFix? = remember(state.facelets, state.validation.isValid) {
        if (!state.validation.isValid) validator.findValidFaceRotations(state.facelets) else null
    }
    val singleStickerFixes: List<SingleStickerFix> = remember(state.facelets, state.validation.isValid) {
        if (!state.validation.isValid) validator.findSingleStickerFixes(state.facelets, 3) else emptyList()
    }
    val swapSuggestions: List<StickerSwapSuggestion> = remember(state.facelets, state.validation.isValid, autoRotationFix) {
        if (!state.validation.isValid && autoRotationFix == null && singleStickerFixes.isEmpty()) {
            validator.findClosestStickerSwapFixes(state.facelets, 3)
        } else {
            emptyList()
        }
    }

    Column(
        modifier = Modifier
            .fillMaxSize()
            .verticalScroll(scrollState)
            .padding(14.dp),
        verticalArrangement = Arrangement.spacedBy(12.dp)
    ) {
        // Action row: Recalibrate from captured centers (6x1 or 5x3) + Interactive Help Guide
        Row(
            modifier = Modifier.fillMaxWidth(),
            horizontalArrangement = Arrangement.spacedBy(8.dp)
        ) {
            if (state.hasRawSamples) {
                OutlinedButton(
                    onClick = {
                        highlightedIndices = emptySet()
                        onRecalibrateCenters()
                    },
                    modifier = Modifier.weight(1f),
                    contentPadding = PaddingValues(horizontal = 10.dp, vertical = 8.dp)
                ) {
                    Icon(Icons.Default.Tune, contentDescription = null, modifier = Modifier.size(16.dp))
                    Spacer(Modifier.width(6.dp))
                    Text(stringResource(R.string.recalibrate_centers), maxLines = 1)
                }
            }
            FilledTonalButton(
                onClick = { helpDialogOpen = true },
                modifier = if (state.hasRawSamples) Modifier.weight(1f) else Modifier.fillMaxWidth(),
                contentPadding = PaddingValues(horizontal = 10.dp, vertical = 8.dp),
                colors = if (!state.validation.isValid) {
                    ButtonDefaults.filledTonalButtonColors(
                        containerColor = MaterialTheme.colorScheme.errorContainer,
                        contentColor = MaterialTheme.colorScheme.onErrorContainer
                    )
                } else {
                    ButtonDefaults.filledTonalButtonColors()
                }
            ) {
                Icon(Icons.Default.HelpOutline, contentDescription = null, modifier = Modifier.size(16.dp))
                Spacer(Modifier.width(6.dp))
                Text(stringResource(R.string.help_button), maxLines = 1)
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
                    FaceCard2D(0, state.facelets, state.validation.faultyIndices, highlightedIndices, {
                        highlightedIndices = emptySet()
                        onRotateFace90(it)
                    }) {
                        highlightedIndices = emptySet()
                        onUpdateFacelet(it, selectedColor)
                    }
                    Spacer(Modifier.width(158.dp))
                }
                Row(horizontalArrangement = Arrangement.spacedBy(6.dp)) {
                    FaceCard2D(4, state.facelets, state.validation.faultyIndices, highlightedIndices, {
                        highlightedIndices = emptySet()
                        onRotateFace90(it)
                    }) {
                        highlightedIndices = emptySet()
                        onUpdateFacelet(it, selectedColor)
                    }
                    FaceCard2D(2, state.facelets, state.validation.faultyIndices, highlightedIndices, {
                        highlightedIndices = emptySet()
                        onRotateFace90(it)
                    }) {
                        highlightedIndices = emptySet()
                        onUpdateFacelet(it, selectedColor)
                    }
                    FaceCard2D(1, state.facelets, state.validation.faultyIndices, highlightedIndices, {
                        highlightedIndices = emptySet()
                        onRotateFace90(it)
                    }) {
                        highlightedIndices = emptySet()
                        onUpdateFacelet(it, selectedColor)
                    }
                    FaceCard2D(5, state.facelets, state.validation.faultyIndices, highlightedIndices, {
                        highlightedIndices = emptySet()
                        onRotateFace90(it)
                    }) {
                        highlightedIndices = emptySet()
                        onUpdateFacelet(it, selectedColor)
                    }
                }
                Row(horizontalArrangement = Arrangement.spacedBy(6.dp)) {
                    Spacer(Modifier.width(76.dp))
                    FaceCard2D(3, state.facelets, state.validation.faultyIndices, highlightedIndices, {
                        highlightedIndices = emptySet()
                        onRotateFace90(it)
                    }) {
                        highlightedIndices = emptySet()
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

                    // Inline 1-tap Auto-Repair banners right above Solve button
                    if (autoRotationFix != null) {
                        val modeHint = when (autoRotationFix.mode) {
                            OrientationFixMode.SWAP_LR -> " (R ↔ L)"
                            OrientationFixMode.MIRROR -> " (Mirror)"
                            OrientationFixMode.ROTATIONS -> ""
                        }
                        Surface(
                            color = MaterialTheme.colorScheme.primaryContainer.copy(alpha = 0.85f),
                            shape = RoundedCornerShape(10.dp),
                            modifier = Modifier.fillMaxWidth()
                        ) {
                            Column(
                                modifier = Modifier.padding(10.dp),
                                verticalArrangement = Arrangement.spacedBy(6.dp)
                            ) {
                                Text(
                                    text = copy.autoRotTitle + modeHint,
                                    style = MaterialTheme.typography.labelMedium,
                                    fontWeight = FontWeight.Bold
                                )
                                Text(text = copy.autoRotDesc, style = MaterialTheme.typography.bodySmall)
                                Button(
                                    onClick = {
                                        highlightedIndices = emptySet()
                                        onApplyFacelets(autoRotationFix.fixedFacelets)
                                    },
                                    modifier = Modifier.fillMaxWidth()
                                ) {
                                    Icon(Icons.Default.AutoFixHigh, contentDescription = null, modifier = Modifier.size(16.dp))
                                    Spacer(Modifier.width(6.dp))
                                    Text(copy.autoRotCta)
                                }
                            }
                        }
                    } else if (singleStickerFixes.isNotEmpty()) {
                        Surface(
                            color = MaterialTheme.colorScheme.primaryContainer.copy(alpha = 0.8f),
                            shape = RoundedCornerShape(10.dp),
                            modifier = Modifier.fillMaxWidth()
                        ) {
                            Column(
                                modifier = Modifier.padding(10.dp),
                                verticalArrangement = Arrangement.spacedBy(6.dp)
                            ) {
                                val fix = singleStickerFixes.first()
                                Text(
                                    text = "\${fix.face.title(state.language)} (\${copy.rowPrefix}\${fix.row} \${copy.colPrefix}\${fix.col}): \${fix.fromColor.label(state.language)} → \${fix.toColor.label(state.language)}",
                                    style = MaterialTheme.typography.labelMedium,
                                    fontWeight = FontWeight.Bold
                                )
                                Row(horizontalArrangement = Arrangement.spacedBy(6.dp)) {
                                    OutlinedButton(
                                        onClick = { highlightedIndices = setOf(fix.index) },
                                        modifier = Modifier.weight(1f)
                                    ) {
                                        Icon(Icons.Default.Visibility, contentDescription = null, modifier = Modifier.size(14.dp))
                                        Spacer(Modifier.width(4.dp))
                                        Text(copy.locateLabel, style = MaterialTheme.typography.labelSmall)
                                    }
                                    Button(
                                        onClick = {
                                            highlightedIndices = emptySet()
                                            onUpdateFacelet(fix.index, fix.toColor)
                                        },
                                        modifier = Modifier.weight(1f)
                                    ) {
                                        Icon(Icons.Default.AutoFixHigh, contentDescription = null, modifier = Modifier.size(14.dp))
                                        Spacer(Modifier.width(4.dp))
                                        Text(copy.swapLabel, style = MaterialTheme.typography.labelSmall)
                                    }
                                }
                            }
                        }
                    } else if (swapSuggestions.isNotEmpty()) {
                        val s = swapSuggestions.first()
                        Surface(
                            color = MaterialTheme.colorScheme.secondaryContainer.copy(alpha = 0.7f),
                            shape = RoundedCornerShape(10.dp),
                            modifier = Modifier.fillMaxWidth()
                        ) {
                            Column(
                                modifier = Modifier.padding(10.dp),
                                verticalArrangement = Arrangement.spacedBy(6.dp)
                            ) {
                                Text(
                                    text = copy.swapsTitle,
                                    style = MaterialTheme.typography.labelMedium,
                                    fontWeight = FontWeight.Bold
                                )
                                Text(
                                    text = "\${s.faceA.title(state.language)} (\${copy.rowPrefix}\${s.rowA} \${copy.colPrefix}\${s.colA}) ↔ \${s.faceB.title(state.language)} (\${copy.rowPrefix}\${s.rowB} \${copy.colPrefix}\${s.colB})",
                                    style = MaterialTheme.typography.bodySmall,
                                    fontWeight = FontWeight.SemiBold
                                )
                                Row(horizontalArrangement = Arrangement.spacedBy(6.dp)) {
                                    OutlinedButton(
                                        onClick = { highlightedIndices = setOf(s.indexA, s.indexB) },
                                        modifier = Modifier.weight(1f)
                                    ) {
                                        Icon(Icons.Default.Visibility, contentDescription = null, modifier = Modifier.size(14.dp))
                                        Spacer(Modifier.width(4.dp))
                                        Text(copy.locateLabel, style = MaterialTheme.typography.labelSmall)
                                    }
                                    Button(
                                        onClick = {
                                            val updated = state.facelets.toMutableList()
                                            val tmp = updated[s.indexA]
                                            updated[s.indexA] = updated[s.indexB]
                                            updated[s.indexB] = tmp
                                            highlightedIndices = emptySet()
                                            onApplyFacelets(updated)
                                        },
                                        modifier = Modifier.weight(1f)
                                    ) {
                                        Icon(Icons.Default.SwapHoriz, contentDescription = null, modifier = Modifier.size(14.dp))
                                        Spacer(Modifier.width(4.dp))
                                        Text(copy.swapLabel, style = MaterialTheme.typography.labelSmall)
                                    }
                                }
                            }
                        }
                    }

                    OutlinedButton(
                        onClick = { helpDialogOpen = true },
                        modifier = Modifier.fillMaxWidth().padding(top = 2.dp)
                    ) {
                        Icon(Icons.Default.HelpOutline, contentDescription = null, modifier = Modifier.size(16.dp))
                        Spacer(Modifier.width(6.dp))
                        Text(stringResource(R.string.help_button))
                    }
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

    if (helpDialogOpen) {
        ValidationHelpDialog(
            state = state,
            autoRotationFix = autoRotationFix,
            swapSuggestions = swapSuggestions,
            onDismiss = { helpDialogOpen = false },
            onApplyAutoRotation = { fixed ->
                highlightedIndices = emptySet()
                onApplyFacelets(fixed)
                helpDialogOpen = false
            },
            onHighlightPair = { idxA, idxB ->
                highlightedIndices = setOf(idxA, idxB)
                helpDialogOpen = false
            },
            onApplySwap = { idxA, idxB ->
                val updated = state.facelets.toMutableList()
                val tmp = updated[idxA]
                updated[idxA] = updated[idxB]
                updated[idxB] = tmp
                highlightedIndices = emptySet()
                onApplyFacelets(updated)
                helpDialogOpen = false
            }
        )
    }
}

private data class HelpCopy(
    val modalTitle: String,
    val allGoodTitle: String,
    val allGoodDesc: String,
    val autoRotTitle: String,
    val autoRotDesc: String,
    val autoRotCta: String,
    val swapsTitle: String,
    val swapsDesc: String,
    val locateLabel: String,
    val swapLabel: String,
    val sameFaceTag: String,
    val rowPrefix: String,
    val colPrefix: String,
    val orientationTitle: String,
    val orientationDesc: String,
    val physicalNote: String
)

private fun helpCopyFor(lang: AppLanguage): HelpCopy = when (lang) {
    AppLanguage.FR -> HelpCopy(
        modalTitle = "Diagnostic & Guide de correction",
        allGoodTitle = "Aucune erreur détectée",
        allGoodDesc = "Votre cube est mathématiquement valide et prêt à être résolu en 3D.",
        autoRotTitle = "Orientation corrigible automatiquement !",
        autoRotDesc = "Vos 54 couleurs sont justes, mais une ou plusieurs faces ont été scannées tournées.",
        autoRotCta = "Corriger l’orientation automatiquement",
        swapsTitle = "Paires de cases à vérifier en priorité",
        swapsDesc = "Vos 9/9 couleurs sont bonnes. Vérifiez ces paires sur votre vrai cube — l’une d’elles rend le cube valide :",
        locateLabel = "Localiser",
        swapLabel = "Échanger",
        sameFaceTag = "Même face",
        rowPrefix = "L",
        colPrefix = "C",
        orientationTitle = "Rappel d’orientation des 6 faces",
        orientationDesc = "Vert, Rouge, Bleu et Orange ont le Blanc en haut. La face Blanche a le Bleu en haut. La face Jaune a le Vert en haut.",
        physicalNote = "Note : si votre vrai cube s’est déjà démonté ou qu’un coin a été tourné à la main, il est impossible à résoudre sans replacer physiquement la pièce."
    )
    AppLanguage.AR -> HelpCopy(
        modalTitle = "دليل التشخيص والتصحيح",
        allGoodTitle = "لا توجد أي أخطاء",
        allGoodDesc = "المكعب صحيح رياضياً وجاهز للحل ثلاثي الأبعاد.",
        autoRotTitle = "تم إيجاد تصحيح تلقائي للاتجاه!",
        autoRotDesc = "الألوان الـ 54 صحيحة، ولكن تم مسح وجه واحد أو أكثر بشكل مدوّر.",
        autoRotCta = "تصحيح الاتجاه تلقائياً",
        swapsTitle = "أزواج المربعات المقترح فحصها أولاً",
        swapsDesc = "جميع الألوان مكتملة 9/9. قارن هذه الأزواج مع مكعبك الحقيقي — تبديل أحدها يصلح المكعب فوراً:",
        locateLabel = "تحديد",
        swapLabel = "تبديل",
        sameFaceTag = "نفس الوجه",
        rowPrefix = "ص",
        colPrefix = "ع",
        orientationTitle = "تذكير اتجاه الأوجه الستة",
        orientationDesc = "الأخضر والأحمر والأزرق والبرتقالي يكون الأبيض بالأعلى. الوجه الأبيض يكون الأزرق بالأعلى. الوجه الأصفر يكون الأخضر بالأعلى.",
        physicalNote = "ملاحظة: إذا تفكّك مكعبك الحقيقي سابقاً أو التفت زاوية باليد، فلا يمكن حله رياضياً إلا بإعادة القطعة لمكانها."
    )
    AppLanguage.ES -> HelpCopy(
        modalTitle = "Diagnóstico y guía de corrección",
        allGoodTitle = "Sin errores detectados",
        allGoodDesc = "Tu cubo es matemáticamente válido y está listo para resolverse en 3D.",
        autoRotTitle = "¡Corrección de orientación encontrada!",
        autoRotDesc = "Tus 54 colores son correctos, pero una o más caras se escanearon giradas.",
        autoRotCta = "Corregir orientación automáticamente",
        swapsTitle = "Pares de casillas a revisar primero",
        swapsDesc = "Todos los colores están en 9/9. Comprueba estos pares en tu cubo real — uno de ellos lo hace válido:",
        locateLabel = "Ubicar",
        swapLabel = "Intercambiar",
        sameFaceTag = "Misma cara",
        rowPrefix = "F",
        colPrefix = "C",
        orientationTitle = "Guía de orientación de las 6 caras",
        orientationDesc = "Verde, Rojo, Azul y Naranja tienen Blanco arriba. Blanca tiene Azul arriba. Amarilla tiene Verde arriba.",
        physicalNote = "Nota: si tu cubo real se desmontó alguna vez o una esquina se giró a mano, es imposible resolverlo sin reensamblar la pieza."
    )
    AppLanguage.DE -> HelpCopy(
        modalTitle = "Diagnose & Korrekturhilfe",
        allGoodTitle = "Keine Fehler gefunden",
        allGoodDesc = "Dein Würfel ist mathematisch gültig und bereit für die 3D-Lösung.",
        autoRotTitle = "Automatische Drehung gefunden!",
        autoRotDesc = "Alle 54 Farben stimmen, aber eine oder mehrere Seiten wurden verdreht gescannt.",
        autoRotCta = "Ausrichtung automatisch korrigieren",
        swapsTitle = "Verdächtige Felderpaare zuerst prüfen",
        swapsDesc = "Alle Farben sind 9/9. Prüfe diese Paare an deinem echten Würfel — ein Tausch macht ihn lösbar:",
        locateLabel = "Zeigen",
        swapLabel = "Tauschen",
        sameFaceTag = "Gleiche Seite",
        rowPrefix = "Z",
        colPrefix = "S",
        orientationTitle = "Ausrichtung der 6 Seiten",
        orientationDesc = "Grün, Rot, Blau und Orange haben Weiß oben. Weiß hat Blau oben. Gelb hat Grün oben.",
        physicalNote = "Hinweis: Wurde dein echter Würfel jemals zerlegt oder eine Ecke von Hand verdreht, muss das Teil physisch zurückgesetzt werden."
    )
    AppLanguage.EN -> HelpCopy(
        modalTitle = "Diagnostic & Repair Guide",
        allGoodTitle = "No errors detected",
        allGoodDesc = "Your cube is mathematically valid and ready to solve in 3D.",
        autoRotTitle = "Automatic orientation fix found!",
        autoRotDesc = "All 54 sticker colors are right, but one or more faces were scanned rotated.",
        autoRotCta = "Auto-fix face orientation",
        swapsTitle = "Suspect sticker pairs to check first",
        swapsDesc = "All colors are 9/9. Check these exact pairs on your physical cube — fixing one makes it valid:",
        locateLabel = "Locate",
        swapLabel = "Swap",
        sameFaceTag = "Same face",
        rowPrefix = "R",
        colPrefix = "C",
        orientationTitle = "6-face orientation reference",
        orientationDesc = "Green, Red, Blue & Orange keep White on top. White face keeps Blue on top. Yellow face keeps Green on top.",
        physicalNote = "Note: if your physical cube was ever disassembled or a corner was twisted by hand, it cannot be solved until the piece is fixed physically."
    )
}

private fun issueGuideFor(kind: ValidationIssueKind, lang: AppLanguage): Triple<String, String, String> = when (lang) {
    AppLanguage.FR -> when (kind) {
        ValidationIssueKind.COLOR_COUNTS -> Triple(
            "Nombre de couleurs déséquilibré",
            "La caméra a confondu deux couleurs proches (souvent Rouge ↔ Orange ou Blanc ↔ Jaune).",
            "Touchez la couleur manquante (-1) dans la palette puis corrigez une case d’une couleur en trop (+1)."
        )
        ValidationIssueKind.DUPLICATE_CENTERS -> Triple(
            "Deux faces ont le même centre",
            "Chaque face possède un centre fixe unique.",
            "Corrigez les centres entourés en rouge pour avoir les 6 couleurs différentes."
        )
        ValidationIssueKind.INVALID_CORNER -> Triple(
            "Coin impossible ou en double",
            "Un coin réunit 3 couleurs incompatibles (ex. Blanc+Jaune) ou apparaît deux fois.",
            "Vérifiez les cases entourées en rouge sur votre vrai cube ou essayez le bouton 90°."
        )
        ValidationIssueKind.CORNER_TWIST -> Triple(
            "Un coin est pivoté sur lui-même",
            "Toutes les pièces existent mais l’orientation des 8 coins est impossible.",
            "Vérifiez les coins Blanc/Jaune sur votre vrai cube ou testez une paire suggérée ci-dessus."
        )
        ValidationIssueKind.INVALID_EDGE -> Triple(
            "Arête impossible ou en double",
            "Une arête associe deux couleurs opposées (ex. Vert+Bleu) ou existe en double.",
            "Vérifiez les cases entourées en rouge sur votre cube réel."
        )
        ValidationIssueKind.EDGE_FLIP -> Triple(
            "Une arête est retournée",
            "Deux stickers d’une arête ont été lus à l’envers.",
            "Vérifiez les 12 arêtes (milieux des bords) contre votre vrai cube."
        )
        ValidationIssueKind.PERMUTATION_PARITY -> Triple(
            "2 pièces semblent échangées (parité globale)",
            "Vos 9/9 couleurs, 8 coins et 12 arêtes existent tous, mais 2 pièces sont permutées.",
            "Comparez les paires suggérées ci-dessus avec votre vrai cube (Ligne/Colonne) et vérifiez l’orientation Blanc/Jaune."
        )
    }
    AppLanguage.AR -> when (kind) {
        ValidationIssueKind.COLOR_COUNTS -> Triple(
            "عدد الألوان غير متوازن",
            "التبست الكاميرا بين لونين متقاربين (غالباً أحمر ↔ برتقالي أو أبيض ↔ أصفر).",
            "اختر اللون الناقص (-1) من اللوحة ثم اضغط على مربع خاطئ من اللون الزائد (+1)."
        )
        ValidationIssueKind.DUPLICATE_CENTERS -> Triple(
            "وجهان لهما نفس لون المركز",
            "لكل وجه مركز فريد ثابت.",
            "صحّح المراكز المحددة بالأحمر لتصبح الألوان الستة مختلفة."
        )
        ValidationIssueKind.INVALID_CORNER -> Triple(
            "زاوية مستحيلة أو مكررة",
            "تجمع الزاوية ألواناً متقابلة أو تظهر مرتين، غالباً بسبب وجه مدوّر 90°.",
            "افحص المربعات المحددة بالأحمر على مكعبك الحقيقي أو جرّب زر 90°."
        )
        ValidationIssueKind.CORNER_TWIST -> Triple(
            "إحدى الزوايا ملتوية",
            "كل القطع موجودة لكن اتجاه الزوايا مستحيل رياضياً.",
            "تحقق من الزوايا على مكعبك الحقيقي أو جرّب الأزواج المقترحة أعلاه."
        )
        ValidationIssueKind.INVALID_EDGE -> Triple(
            "حافة مستحيلة أو مكررة",
            "حافة تحمل لونين متقابلين أو مكررة مرتين.",
            "افحص المربعات المحددة بالأحمر على مكعبك الحقيقي."
        )
        ValidationIssueKind.EDGE_FLIP -> Triple(
            "حافة مقلوبة",
            "تمت قراءة ملصقي حافة بشكل معكوس.",
            "راجع الحواف الـ 12 (منتصف الأضلاع) مقارنة بمكعبك الحقيقي."
        )
        ValidationIssueKind.PERMUTATION_PARITY -> Triple(
            "قطعتان متبادلتان (تكافؤ عام)",
            "الألوان الـ 9/9 والزوايا والحواف كلها موجودة، لكن هناك تبديل بين قطعتين.",
            "قارن الأزواج المقترحة أعلاه مع مكعبك الحقيقي وتأكد من اتجاه الأبيض والأصفر."
        )
    }
    AppLanguage.ES -> when (kind) {
        ValidationIssueKind.COLOR_COUNTS -> Triple(
            "Cantidad de colores desigual",
            "La cámara confundió dos tonos cercanos (Rojo ↔ Naranja o Blanco ↔ Amarillo).",
            "Elige el color faltante (-1) en la paleta y toca una casilla errónea del color sobrante (+1)."
        )
        ValidationIssueKind.DUPLICATE_CENTERS -> Triple(
            "Dos caras comparten centro",
            "Cada centro debe tener un color único.",
            "Corrige los centros marcados en rojo para tener los 6 colores distintos."
        )
        ValidationIssueKind.INVALID_CORNER -> Triple(
            "Esquina imposible o duplicada",
            "Una esquina mezcla colores opuestos o se repite; suele ocurrir si una cara se escaneó girada.",
            "Revisa las casillas en rojo en tu cubo real o pulsa 90° en esa cara."
        )
        ValidationIssueKind.CORNER_TWIST -> Triple(
            "Una esquina está girada",
            "Todas las piezas existen pero la orientación total de esquinas es imposible.",
            "Comprueba tus esquinas físicas o revisa los pares sugeridos arriba."
        )
        ValidationIssueKind.INVALID_EDGE -> Triple(
            "Arista imposible o duplicada",
            "Una arista tiene colores opuestos o aparece dos veces.",
            "Revisa las casillas en rojo comparándolas con tu cubo real."
        )
        ValidationIssueKind.EDGE_FLIP -> Triple(
            "Una arista está volteada",
            "Dos colores de una arista se leyeron invertidos.",
            "Revisa las 12 aristas (centros de bordes) frente a tu cubo físico."
        )
        ValidationIssueKind.PERMUTATION_PARITY -> Triple(
            "2 piezas parecen intercambiadas",
            "Los 9/9 colores, 8 esquinas y 12 aristas existen, pero dos piezas están permutadas.",
            "Compara los pares sugeridos arriba con tu cubo real y verifica la orientación de Blanca y Amarilla."
        )
    }
    AppLanguage.DE -> when (kind) {
        ValidationIssueKind.COLOR_COUNTS -> Triple(
            "Ungleiche Farbzahl",
            "Die Kamera hat ähnliche Farben verwechselt (oft Rot ↔ Orange oder Weiß ↔ Gelb).",
            "Wähle die fehlende Farbe (-1) und tippe auf ein falsches Feld der überzähligen Farbe (+1)."
        )
        ValidationIssueKind.DUPLICATE_CENTERS -> Triple(
            "Zwei Seiten haben dasselbe Zentrum",
            "Jede der 6 Mitten muss eindeutig sein.",
            "Korrigiere die rot markierten Mittelfelder."
        )
        ValidationIssueKind.INVALID_CORNER -> Triple(
            "Unmögliche oder doppelte Ecke",
            "Eine Ecke enthält gegenüberliegende Farben oder existiert doppelt (oft durch eine gedrehte Seite).",
            "Prüfe die rot markierten Felder oder tippe auf 90°."
        )
        ValidationIssueKind.CORNER_TWIST -> Triple(
            "Eine Ecke ist verdreht",
            "Alle Steine existieren, aber die Eck-Orientierung ist mathematisch unmöglich.",
            "Prüfe die Ecken an deinem echten Würfel oder die Vorschläge oben."
        )
        ValidationIssueKind.INVALID_EDGE -> Triple(
            "Unmögliche oder doppelte Kante",
            "Eine Kante enthält gegenüberliegende Farben oder ist doppelt vorhanden.",
            "Prüfe die rot markierten Felder an deinem Würfel."
        )
        ValidationIssueKind.EDGE_FLIP -> Triple(
            "Eine Kante ist umgedreht",
            "Zwei Farben einer Kante wurden vertauscht erkannt.",
            "Prüfe die 12 Kanten (Randmitten) an deinem echten Würfel."
        )
        ValidationIssueKind.PERMUTATION_PARITY -> Triple(
            "2 Steine scheinen vertauscht",
            "Alle 9/9 Farben, 8 Ecken und 12 Kanten sind da, aber zwei Steine sind vertauscht.",
            "Vergleiche die vorgeschlagenen Paare oben direkt mit deinem echten Würfel."
        )
    }
    AppLanguage.EN -> when (kind) {
        ValidationIssueKind.COLOR_COUNTS -> Triple(
            "Unbalanced color counts",
            "The camera likely confused two similar colors (often Red ↔ Orange or White ↔ Yellow).",
            "Pick the missing color (-1) from the palette and tap a misread sticker of an excess color (+1)."
        )
        ValidationIssueKind.DUPLICATE_CENTERS -> Triple(
            "Two faces share the same center",
            "Every center sticker on a Rubik’s Cube is unique.",
            "Fix the red-outlined center stickers so all 6 centers have distinct colors."
        )
        ValidationIssueKind.INVALID_CORNER -> Triple(
            "Impossible or duplicate corner",
            "A corner mixes opposite colors or appears twice — often because a face was scanned rotated 90°.",
            "Check the red-outlined stickers on your real cube or tap 90° on that face."
        )
        ValidationIssueKind.CORNER_TWIST -> Triple(
            "A corner is twisted in place",
            "All pieces exist, but total corner orientation is impossible.",
            "Check White/Yellow corners on your real cube or try the suggested pairs above."
        )
        ValidationIssueKind.INVALID_EDGE -> Triple(
            "Impossible or duplicate edge",
            "An edge combines opposite colors or appears twice.",
            "Inspect the red-outlined stickers against your physical cube."
        )
        ValidationIssueKind.EDGE_FLIP -> Triple(
            "An edge is flipped",
            "Two stickers on an edge were read swapped.",
            "Check the 12 edges (middle of each border) against your physical cube."
        )
        ValidationIssueKind.PERMUTATION_PARITY -> Triple(
            "2 pieces appear swapped (parity)",
            "All 9/9 colors, 8 corners, and 12 edges exist, yet two pieces are swapped.",
            "Compare the suggested pairs above directly with your real cube (Row/Col) and check White/Yellow face orientation."
        )
    }
}

@Composable
private fun ValidationHelpDialog(
    state: CubeUiState,
    autoRotationFix: FaceRotationFix?,
    swapSuggestions: List<StickerSwapSuggestion>,
    onDismiss: () -> Unit,
    onApplyAutoRotation: (List<CubeColor>) -> Unit,
    onHighlightPair: (Int, Int) -> Unit,
    onApplySwap: (Int, Int) -> Unit
) {
    val copy = remember(state.language) { helpCopyFor(state.language) }
    val uniqueKinds = remember(state.validation.issues) {
        state.validation.issues.map { it.kind }.distinct()
    }

    AlertDialog(
        onDismissRequest = onDismiss,
        confirmButton = {
            TextButton(onClick = onDismiss) {
                Text(stringResource(R.string.help_close))
            }
        },
        title = {
            Row(verticalAlignment = Alignment.CenterVertically) {
                Icon(
                    imageVector = Icons.Default.HelpOutline,
                    contentDescription = null,
                    tint = MaterialTheme.colorScheme.primary
                )
                Spacer(Modifier.width(8.dp))
                Text(copy.modalTitle, style = MaterialTheme.typography.titleMedium, fontWeight = FontWeight.Bold)
            }
        },
        text = {
            Column(
                modifier = Modifier
                    .fillMaxWidth()
                    .verticalScroll(rememberScrollState()),
                verticalArrangement = Arrangement.spacedBy(10.dp)
            ) {
                if (state.validation.isValid) {
                    Surface(
                        color = Color(0xFF16A34A).copy(alpha = 0.14f),
                        shape = RoundedCornerShape(12.dp),
                        modifier = Modifier.fillMaxWidth()
                    ) {
                        Row(
                            modifier = Modifier.padding(10.dp),
                            verticalAlignment = Alignment.CenterVertically
                        ) {
                            Icon(Icons.Default.CheckCircle, contentDescription = null, tint = Color(0xFF16A34A))
                            Spacer(Modifier.width(8.dp))
                            Column {
                                Text(copy.allGoodTitle, fontWeight = FontWeight.Bold, style = MaterialTheme.typography.bodyMedium)
                                Text(copy.allGoodDesc, style = MaterialTheme.typography.bodySmall)
                            }
                        }
                    }
                } else {
                    // 1. Automatic 1-tap orientation fix if detected
                    if (autoRotationFix != null) {
                        Surface(
                            color = MaterialTheme.colorScheme.primaryContainer.copy(alpha = 0.7f),
                            shape = RoundedCornerShape(12.dp),
                            modifier = Modifier.fillMaxWidth()
                        ) {
                            Column(
                                modifier = Modifier.padding(10.dp),
                                verticalArrangement = Arrangement.spacedBy(6.dp)
                            ) {
                                Text(copy.autoRotTitle, fontWeight = FontWeight.Bold, style = MaterialTheme.typography.bodyMedium)
                                Text(copy.autoRotDesc, style = MaterialTheme.typography.bodySmall)
                                Button(
                                    onClick = { onApplyAutoRotation(autoRotationFix.fixedFacelets) },
                                    modifier = Modifier.fillMaxWidth()
                                ) {
                                    Icon(Icons.Default.AutoFixHigh, contentDescription = null, modifier = Modifier.size(16.dp))
                                    Spacer(Modifier.width(6.dp))
                                    Text(copy.autoRotCta)
                                }
                            }
                        }
                    }

                    // 2. Plain-language explanation of active errors
                    uniqueKinds.forEach { kind ->
                        val (title, why, how) = issueGuideFor(kind, state.language)
                        Surface(
                            color = MaterialTheme.colorScheme.errorContainer.copy(alpha = 0.35f),
                            shape = RoundedCornerShape(12.dp),
                            modifier = Modifier.fillMaxWidth()
                        ) {
                            Column(
                                modifier = Modifier.padding(10.dp),
                                verticalArrangement = Arrangement.spacedBy(4.dp)
                            ) {
                                Text(
                                    text = title,
                                    fontWeight = FontWeight.Bold,
                                    style = MaterialTheme.typography.bodyMedium,
                                    color = MaterialTheme.colorScheme.error
                                )
                                Text(text = why, style = MaterialTheme.typography.bodySmall)
                                Text(
                                    text = "→ \$how",
                                    style = MaterialTheme.typography.bodySmall,
                                    fontWeight = FontWeight.SemiBold
                                )
                            }
                        }
                    }

                    // 3. Ranked 2-sticker swap suggestions
                    if (swapSuggestions.isNotEmpty()) {
                        Surface(
                            color = MaterialTheme.colorScheme.secondaryContainer.copy(alpha = 0.55f),
                            shape = RoundedCornerShape(12.dp),
                            modifier = Modifier.fillMaxWidth()
                        ) {
                            Column(
                                modifier = Modifier.padding(10.dp),
                                verticalArrangement = Arrangement.spacedBy(8.dp)
                            ) {
                                Text(copy.swapsTitle, fontWeight = FontWeight.Bold, style = MaterialTheme.typography.bodyMedium)
                                Text(copy.swapsDesc, style = MaterialTheme.typography.bodySmall)

                                swapSuggestions.forEach { s ->
                                    Surface(
                                        color = MaterialTheme.colorScheme.surface,
                                        shape = RoundedCornerShape(10.dp),
                                        modifier = Modifier.fillMaxWidth()
                                    ) {
                                        Column(
                                            modifier = Modifier.padding(8.dp),
                                            verticalArrangement = Arrangement.spacedBy(6.dp)
                                        ) {
                                            Row(
                                                verticalAlignment = Alignment.CenterVertically,
                                                horizontalArrangement = Arrangement.spacedBy(6.dp)
                                            ) {
                                                Box(
                                                    modifier = Modifier
                                                        .size(14.dp)
                                                        .clip(RoundedCornerShape(3.dp))
                                                        .background(s.colorA.composeColor)
                                                        .border(1.dp, Color.Black.copy(alpha = 0.3f), RoundedCornerShape(3.dp))
                                                )
                                                Text(
                                                    text = "\${s.faceA.title(state.language)} (\${copy.rowPrefix}\${s.rowA} \${copy.colPrefix}\${s.colA})",
                                                    style = MaterialTheme.typography.labelSmall,
                                                    fontWeight = FontWeight.SemiBold
                                                )
                                            }
                                            Row(
                                                verticalAlignment = Alignment.CenterVertically,
                                                horizontalArrangement = Arrangement.spacedBy(6.dp)
                                            ) {
                                                Box(
                                                    modifier = Modifier
                                                        .size(14.dp)
                                                        .clip(RoundedCornerShape(3.dp))
                                                        .background(s.colorB.composeColor)
                                                        .border(1.dp, Color.Black.copy(alpha = 0.3f), RoundedCornerShape(3.dp))
                                                )
                                                Text(
                                                    text = "\${s.faceB.title(state.language)} (\${copy.rowPrefix}\${s.rowB} \${copy.colPrefix}\${s.colB})",
                                                    style = MaterialTheme.typography.labelSmall,
                                                    fontWeight = FontWeight.SemiBold
                                                )
                                            }
                                            Row(
                                                modifier = Modifier.fillMaxWidth(),
                                                horizontalArrangement = Arrangement.spacedBy(6.dp)
                                            ) {
                                                OutlinedButton(
                                                    onClick = { onHighlightPair(s.indexA, s.indexB) },
                                                    modifier = Modifier.weight(1f),
                                                    contentPadding = PaddingValues(horizontal = 6.dp, vertical = 4.dp)
                                                ) {
                                                    Icon(Icons.Default.Visibility, contentDescription = null, modifier = Modifier.size(14.dp))
                                                    Spacer(Modifier.width(4.dp))
                                                    Text(copy.locateLabel, style = MaterialTheme.typography.labelSmall)
                                                }
                                                Button(
                                                    onClick = { onApplySwap(s.indexA, s.indexB) },
                                                    modifier = Modifier.weight(1f),
                                                    contentPadding = PaddingValues(horizontal = 6.dp, vertical = 4.dp)
                                                ) {
                                                    Icon(Icons.Default.SwapHoriz, contentDescription = null, modifier = Modifier.size(14.dp))
                                                    Spacer(Modifier.width(4.dp))
                                                    Text(copy.swapLabel, style = MaterialTheme.typography.labelSmall)
                                                }
                                            }
                                        }
                                    }
                                }
                            }
                        }
                    }
                }

                // 4. 6-Face orientation reminder + physical cube note
                Surface(
                    color = MaterialTheme.colorScheme.surfaceVariant.copy(alpha = 0.65f),
                    shape = RoundedCornerShape(12.dp),
                    modifier = Modifier.fillMaxWidth()
                ) {
                    Column(
                        modifier = Modifier.padding(10.dp),
                        verticalArrangement = Arrangement.spacedBy(4.dp)
                    ) {
                        Row(verticalAlignment = Alignment.CenterVertically) {
                            Icon(Icons.Default.Info, contentDescription = null, modifier = Modifier.size(16.dp))
                            Spacer(Modifier.width(6.dp))
                            Text(copy.orientationTitle, fontWeight = FontWeight.Bold, style = MaterialTheme.typography.labelMedium)
                        }
                        Text(copy.orientationDesc, style = MaterialTheme.typography.bodySmall)
                        Text(
                            text = copy.physicalNote,
                            style = MaterialTheme.typography.labelSmall,
                            color = MaterialTheme.colorScheme.onSurfaceVariant
                        )
                    }
                }
            }
        }
    )
}

@Composable
private fun FaceCard2D(
    faceIndex: Int,
    facelets: List<CubeColor>,
    faultyIndices: Set<Int>,
    highlightedIndices: Set<Int>,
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
                        val isHighlighted = globalIndex in highlightedIndices
                        Box(
                            modifier = Modifier
                                .weight(1f)
                                .fillMaxHeight()
                                .clip(RoundedCornerShape(3.dp))
                                .background(facelets[globalIndex].composeColor)
                                .then(
                                    when {
                                        isHighlighted -> Modifier.border(
                                            2.5.dp,
                                            Color(0xFF06B6D4),
                                            RoundedCornerShape(3.dp)
                                        )
                                        isFaulty -> Modifier.border(
                                            2.dp,
                                            Color(0xFFEF4444),
                                            RoundedCornerShape(3.dp)
                                        )
                                        else -> Modifier
                                    }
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
    summaryFr: 'Vue 3D OpenGL ES + motifs spéciaux Pro, vitesse ultra-rapide Pro, contrôles 5 langues et déclenchement interstitiel post-résolution',
    summaryEn: '3D OpenGL ES viewport with Pro special patterns, Pro ultra-fast speed gate, 5-language controls & post-solve completion callback',
    content: `package com.cubix.solver.ui.screens

import androidx.compose.foundation.layout.*
import androidx.compose.foundation.lazy.LazyRow
import androidx.compose.foundation.lazy.items
import androidx.compose.foundation.lazy.itemsIndexed
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.filled.*
import androidx.compose.material3.*
import androidx.compose.runtime.Composable
import androidx.compose.runtime.CompositionLocalProvider
import androidx.compose.runtime.LaunchedEffect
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
import com.cubix.solver.domain.model.ProPattern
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
    onAnimationFinished: () -> Unit,
    onSelectPattern: (ProPattern) -> Unit,
    onSolveCompleted: () -> Unit
) {
    LaunchedEffect(state.currentStep, state.totalMoves, state.solutionPlan) {
        if (state.totalMoves > 0 && state.currentStep >= state.totalMoves) {
            onSolveCompleted()
        }
    }

    Column(
        modifier = Modifier
            .fillMaxSize()
            .padding(horizontal = 16.dp, vertical = 8.dp),
        verticalArrangement = Arrangement.spacedBy(8.dp)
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
                modifier = Modifier.padding(12.dp),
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
                        style = MaterialTheme.typography.titleMedium,
                        fontWeight = FontWeight.Bold,
                        fontFamily = FontFamily.Monospace
                    )
                    Spacer(Modifier.height(2.dp))
                    Text(
                        text = state.nextMove?.description(state.language)
                            ?: stringResource(R.string.cube_solved),
                        style = MaterialTheme.typography.bodySmall,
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
            FilledTonalIconButton(onClick = onRestart, modifier = Modifier.size(46.dp)) {
                Icon(Icons.Default.Replay, contentDescription = stringResource(R.string.restart))
            }
            FilledTonalIconButton(
                onClick = onPrev,
                enabled = state.currentStep > 0 && state.activeAnimation == null,
                modifier = Modifier.size(46.dp)
            ) {
                Icon(Icons.Default.SkipPrevious, contentDescription = stringResource(R.string.previous_move))
            }
            Button(
                onClick = onTogglePlay,
                modifier = Modifier.weight(1f).height(46.dp)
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
                modifier = Modifier.size(46.dp)
            ) {
                Icon(Icons.Default.SkipNext, contentDescription = stringResource(R.string.next_move))
            }
        }

        // Speed Slider with Pro > 1.5x indicator
        Column {
            Row(
                modifier = Modifier.fillMaxWidth(),
                horizontalArrangement = Arrangement.SpaceBetween,
                verticalAlignment = Alignment.CenterVertically
            ) {
                Text(
                    text = stringResource(R.string.speed_label, state.speedMultiplier),
                    style = MaterialTheme.typography.labelMedium,
                    fontFamily = FontFamily.Monospace
                )
                if (!state.hasProAccess) {
                    Text(
                        text = stringResource(R.string.speed_pro_locked),
                        style = MaterialTheme.typography.labelSmall,
                        color = MaterialTheme.colorScheme.primary
                    )
                }
            }
            Slider(
                value = state.speedMultiplier,
                onValueChange = onSpeedChange,
                valueRange = AppConfig.Animation.MIN_SPEED_MULTIPLIER..AppConfig.Animation.MAX_SPEED_MULTIPLIER,
                steps = 10
            )
        }

        // Pro Special 3D Patterns Row
        Row(
            modifier = Modifier.fillMaxWidth(),
            verticalAlignment = Alignment.CenterVertically,
            horizontalArrangement = Arrangement.spacedBy(8.dp)
        ) {
            Text(
                text = stringResource(R.string.pro_patterns_title),
                style = MaterialTheme.typography.labelMedium,
                fontWeight = FontWeight.SemiBold,
                color = MaterialTheme.colorScheme.onSurfaceVariant
            )
            LazyRow(
                horizontalArrangement = Arrangement.spacedBy(6.dp),
                modifier = Modifier.weight(1f)
            ) {
                items(ProPattern.entries) { pattern ->
                    val labelRes = when (pattern) {
                        ProPattern.CHECKERBOARD -> R.string.pattern_checkerboard
                        ProPattern.CUBE_IN_CUBE -> R.string.pattern_cube_in_cube
                        ProPattern.SUPERFLIP -> R.string.pattern_superflip
                        ProPattern.CROSS -> R.string.pattern_cross
                    }
                    AssistChip(
                        onClick = { onSelectPattern(pattern) },
                        label = { Text(stringResource(labelRes), style = MaterialTheme.typography.labelSmall) },
                        leadingIcon = if (!state.hasProAccess) {
                            {
                                Icon(
                                    imageVector = Icons.Default.Lock,
                                    contentDescription = null,
                                    modifier = Modifier.size(14.dp)
                                )
                            }
                        } else null
                    )
                }
            }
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
    summaryFr: 'Point d’entrée Compose Freemium Hybride : Onboarding Langue 1er lancement -> App principale, bouton Passer Pro, Bannière AdMob conditionnelle et Modal Pro',
    summaryEn: 'Hybrid Freemium Compose entrypoint: first-launch Language Onboarding -> direct main solver, TopAppBar Go Pro button, gated AdaptiveBannerAdView & ProPaywallModal',
    content: `package com.cubix.solver

import android.app.Activity
import android.os.Bundle
import androidx.activity.compose.setContent
import androidx.appcompat.app.AppCompatActivity
import androidx.appcompat.app.AppCompatDelegate
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.PaddingValues
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.layout.width
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.filled.CameraAlt
import androidx.compose.material.icons.filled.DarkMode
import androidx.compose.material.icons.filled.GridView
import androidx.compose.material.icons.filled.LightMode
import androidx.compose.material.icons.filled.Settings
import androidx.compose.material.icons.filled.ViewInAr
import androidx.compose.material.icons.filled.WorkspacePremium
import androidx.compose.material3.*
import androidx.compose.runtime.*
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.platform.LocalLayoutDirection
import androidx.compose.ui.res.stringResource
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.unit.LayoutDirection
import androidx.compose.ui.unit.dp
import androidx.core.os.LocaleListCompat
import androidx.lifecycle.compose.collectAsStateWithLifecycle
import androidx.lifecycle.viewmodel.compose.viewModel
import com.cubix.solver.domain.model.AppLanguage
import com.cubix.solver.domain.model.AppScreen
import com.cubix.solver.domain.model.ProFeatureReason
import com.cubix.solver.ui.components.AdaptiveBannerAdView
import com.cubix.solver.ui.screens.CameraScannerScreen
import com.cubix.solver.ui.screens.CubeValidationScreen
import com.cubix.solver.ui.screens.LanguageOnboardingScreen
import com.cubix.solver.ui.screens.ProPaywallModal
import com.cubix.solver.ui.screens.SettingsScreen
import com.cubix.solver.ui.screens.SolutionPlayerScreen
import com.cubix.solver.ui.theme.CubixTheme
import com.cubix.solver.ui.viewmodel.CubeViewModel

class MainActivity : AppCompatActivity() {

    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)

        setContent {
            val viewModel: CubeViewModel = viewModel()
            val state by viewModel.uiState.collectAsStateWithLifecycle()

            fun applyAppLocale(lang: AppLanguage) {
                val currentTags = AppCompatDelegate.getApplicationLocales().toLanguageTags()
                if (!currentTags.equals(lang.tag, ignoreCase = true)) {
                    AppCompatDelegate.setApplicationLocales(LocaleListCompat.forLanguageTags(lang.tag))
                }
            }

            LaunchedEffect(state.language, state.currentScreen) {
                if (state.currentScreen != AppScreen.SPLASH) {
                    applyAppLocale(state.language)
                }
            }

            fun onSelectLanguage(lang: AppLanguage) {
                viewModel.selectLanguage(lang)
                applyAppLocale(lang)
            }

            val direction = if (state.language.isRtl) LayoutDirection.Rtl else LayoutDirection.Ltr

            CompositionLocalProvider(LocalLayoutDirection provides direction) {
                CubixTheme(darkTheme = state.isDarkTheme) {
                    when (state.currentScreen) {
                        AppScreen.SPLASH -> {
                            Surface(
                                modifier = Modifier.fillMaxSize(),
                                color = MaterialTheme.colorScheme.background
                            ) {
                                Box(
                                    modifier = Modifier.fillMaxSize(),
                                    contentAlignment = Alignment.Center
                                ) {
                                    CircularProgressIndicator()
                                }
                            }
                        }

                        AppScreen.LANGUAGE_ONBOARDING -> {
                            LanguageOnboardingScreen(
                                selectedLanguage = state.language,
                                detectedLanguage = state.detectedSystemLanguage,
                                isDarkTheme = state.isDarkTheme,
                                onSelectLanguage = ::onSelectLanguage,
                                onToggleTheme = viewModel::toggleTheme,
                                onConfirmLanguage = {
                                    applyAppLocale(state.language)
                                    viewModel.confirmLanguageOnboarding()
                                }
                            )
                        }

                        AppScreen.SETTINGS -> {
                            SettingsScreen(
                                isProUser = state.isProUser,
                                isRewardedSessionUnlocked = state.isRewardedSessionUnlocked,
                                formattedProPrice = state.formattedProPrice,
                                isBillingBusy = state.isBillingBusy,
                                billingError = state.billingError,
                                statusMessageRes = state.proStatusMessageRes,
                                language = state.language,
                                isDarkTheme = state.isDarkTheme,
                                onBack = viewModel::closeSettings,
                                onOpenProModal = { viewModel.openProModal(ProFeatureReason.GENERAL) },
                                onRestorePurchases = viewModel::restorePurchases,
                                onSelectLanguage = ::onSelectLanguage,
                                onToggleTheme = viewModel::toggleTheme
                            )
                        }

                        AppScreen.SCANNER,
                        AppScreen.VALIDATION,
                        AppScreen.PLAYER -> {
                            CubixRootScaffold(
                                activity = this@MainActivity,
                                viewModel = viewModel,
                                onToggleTheme = viewModel::toggleTheme,
                                onOpenSettings = viewModel::openSettings
                            )
                        }
                    }

                    // Non-blocking On-Demand "Pro Version" modal
                    if (state.showProModal && !state.isProUser) {
                        ProPaywallModal(
                            reason = state.proModalReason,
                            formattedPrice = state.formattedProPrice,
                            isBusy = state.isBillingBusy,
                            isRewardedSessionUnlocked = state.isRewardedSessionUnlocked,
                            billingError = state.billingError,
                            statusMessageRes = state.proStatusMessageRes,
                            onDismiss = viewModel::dismissProModal,
                            onPurchasePro = viewModel::purchasePro,
                            onWatchRewardedAd = viewModel::watchRewardedAdForSession,
                            onRestorePurchases = viewModel::restorePurchases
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
    activity: Activity,
    viewModel: CubeViewModel,
    onToggleTheme: () -> Unit,
    onOpenSettings: () -> Unit
) {
    val state by viewModel.uiState.collectAsStateWithLifecycle()

    Scaffold(
        topBar = {
            TopAppBar(
                title = { Text(stringResource(R.string.app_name)) },
                actions = {
                    if (state.isProUser) {
                        Surface(
                            color = Color(0xFFF59E0B).copy(alpha = 0.18f),
                            shape = RoundedCornerShape(10.dp),
                            modifier = Modifier.padding(end = 4.dp)
                        ) {
                            Row(
                                modifier = Modifier.padding(horizontal = 8.dp, vertical = 4.dp),
                                verticalAlignment = Alignment.CenterVertically,
                                horizontalArrangement = Arrangement.spacedBy(4.dp)
                            ) {
                                Icon(
                                    imageVector = Icons.Default.WorkspacePremium,
                                    contentDescription = null,
                                    tint = Color(0xFFF59E0B),
                                    modifier = Modifier.size(16.dp)
                                )
                                Text(
                                    text = stringResource(R.string.pro_active_badge),
                                    style = MaterialTheme.typography.labelMedium,
                                    fontWeight = FontWeight.Bold,
                                    color = Color(0xFFF59E0B)
                                )
                            }
                        }
                    } else {
                        FilledTonalButton(
                            onClick = { viewModel.openProModal(ProFeatureReason.GENERAL) },
                            shape = RoundedCornerShape(10.dp),
                            contentPadding = PaddingValues(horizontal = 10.dp, vertical = 0.dp),
                            colors = ButtonDefaults.filledTonalButtonColors(
                                containerColor = Color(0xFFF59E0B).copy(alpha = 0.18f),
                                contentColor = Color(0xFFF59E0B)
                            ),
                            modifier = Modifier.padding(end = 4.dp)
                        ) {
                            Icon(
                                imageVector = Icons.Default.WorkspacePremium,
                                contentDescription = null,
                                modifier = Modifier.size(16.dp)
                            )
                            Spacer(Modifier.width(4.dp))
                            Text(
                                text = stringResource(R.string.go_pro_button),
                                style = MaterialTheme.typography.labelMedium,
                                fontWeight = FontWeight.Bold
                            )
                        }
                    }

                    IconButton(onClick = onToggleTheme) {
                        Icon(
                            imageVector = if (state.isDarkTheme) Icons.Default.LightMode
                            else Icons.Default.DarkMode,
                            contentDescription = stringResource(R.string.settings_theme)
                        )
                    }
                    IconButton(onClick = onOpenSettings) {
                        Icon(
                            imageVector = Icons.Default.Settings,
                            contentDescription = stringResource(R.string.settings_title)
                        )
                    }
                }
            )
        },
        bottomBar = {
            Column {
                // Anchored Adaptive Banner strictly gated on !isProUser — never overlaps 3D cube or buttons
                if (!state.isProUser) {
                    AdaptiveBannerAdView()
                }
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
                    onSelectCaptureMethod = viewModel::selectCaptureMethod,
                    onSelectFace = viewModel::selectGuidedFace,
                    onSelectShot = viewModel::selectShot,
                    onBitmapCaptured = viewModel::processCapturedBitmap,
                    onLaunchDemo = viewModel::launchDemoMode,
                    onProceedToValidation = { viewModel.navigateTo(AppScreen.VALIDATION) }
                )
                AppScreen.VALIDATION -> CubeValidationScreen(
                    state = state,
                    onUpdateFacelet = viewModel::updateFacelet,
                    onApplyFacelets = viewModel::applyFacelets,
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
                    onAnimationFinished = viewModel::onMoveAnimationCompleted,
                    onSelectPattern = viewModel::selectSpecialPattern,
                    onSolveCompleted = { viewModel.onSolveCompleted(activity) }
                )
                AppScreen.SPLASH,
                AppScreen.LANGUAGE_ONBOARDING,
                AppScreen.SETTINGS -> Unit
            }
        }
    }
}
`,
  },
];
