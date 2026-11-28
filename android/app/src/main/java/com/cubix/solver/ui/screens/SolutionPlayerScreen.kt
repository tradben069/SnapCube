package com.cubix.solver.ui.screens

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
                                text = "$step. ${move.notation}",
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
