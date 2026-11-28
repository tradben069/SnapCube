package com.cubix.solver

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
