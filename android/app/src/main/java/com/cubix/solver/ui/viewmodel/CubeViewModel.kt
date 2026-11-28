package com.cubix.solver.ui.viewmodel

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
