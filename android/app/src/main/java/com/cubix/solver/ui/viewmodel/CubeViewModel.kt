package com.cubix.solver.ui.viewmodel

import android.graphics.Bitmap
import androidx.lifecycle.ViewModel
import androidx.lifecycle.viewModelScope
import com.cubix.solver.config.AppConfig
import com.cubix.solver.domain.model.AppLanguage
import com.cubix.solver.domain.model.AppScreen
import com.cubix.solver.domain.model.CaptureMethod
import com.cubix.solver.domain.model.CornerShotSpec
import com.cubix.solver.domain.model.CubeColor
import com.cubix.solver.domain.model.CubeMove
import com.cubix.solver.domain.model.FaceType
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
