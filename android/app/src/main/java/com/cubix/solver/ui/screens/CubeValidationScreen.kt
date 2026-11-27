package com.cubix.solver.ui.screens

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
                        text = "$count/9",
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
                            val sign = if (d > 0) "+$d" else "$d"
                            "${c.label(state.language)}: $sign"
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
