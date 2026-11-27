package com.cubix.solver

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
