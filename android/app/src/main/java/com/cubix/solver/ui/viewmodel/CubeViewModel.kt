package com.cubix.solver.ui.viewmodel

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
