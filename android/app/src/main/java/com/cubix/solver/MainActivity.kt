package com.cubix.solver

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
                    onAnimationFinished = viewModel::onMoveAnimationCompleted
                )
                AppScreen.LOGIN -> Unit
            }
        }
    }
}
