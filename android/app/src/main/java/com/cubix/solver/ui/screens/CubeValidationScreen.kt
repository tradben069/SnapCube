package com.cubix.solver.ui.screens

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
