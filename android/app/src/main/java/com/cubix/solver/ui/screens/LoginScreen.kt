package com.cubix.solver.ui.screens

import androidx.compose.foundation.Canvas
import androidx.compose.foundation.layout.*
import androidx.compose.foundation.lazy.LazyRow
import androidx.compose.foundation.lazy.items
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.filled.DarkMode
import androidx.compose.material.icons.filled.LightMode
import androidx.compose.material.icons.filled.Login
import androidx.compose.material.icons.filled.PersonOutline
import androidx.compose.material3.*
import androidx.compose.runtime.*
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.Path
import androidx.compose.ui.graphics.drawscope.Stroke
import androidx.compose.ui.res.stringResource
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.style.TextAlign
import androidx.compose.ui.unit.dp
import com.cubix.solver.R
import com.cubix.solver.config.AppConfig
import com.cubix.solver.domain.model.AppLanguage
import com.cubix.solver.domain.model.FaceType

@Composable
fun LoginScreen(
    language: AppLanguage,
    isDarkTheme: Boolean,
    onSelectLanguage: (AppLanguage) -> Unit,
    onToggleTheme: () -> Unit,
    onSignIn: (String) -> Unit,
    onContinueGuest: () -> Unit
) {
    var nameInput by remember { mutableStateOf("") }

    Surface(
        modifier = Modifier.fillMaxSize(),
        color = MaterialTheme.colorScheme.background
    ) {
        Column(
            modifier = Modifier
                .fillMaxSize()
                .padding(20.dp),
            verticalArrangement = Arrangement.SpaceBetween
        ) {
            // Top bar: 5 languages + Theme toggle
            Row(
                modifier = Modifier.fillMaxWidth(),
                verticalAlignment = Alignment.CenterVertically,
                horizontalArrangement = Arrangement.SpaceBetween
            ) {
                LazyRow(
                    modifier = Modifier.weight(1f),
                    horizontalArrangement = Arrangement.spacedBy(6.dp)
                ) {
                    items(AppLanguage.entries) { item ->
                        FilterChip(
                            selected = item == language,
                            onClick = { onSelectLanguage(item) },
                            label = { Text(item.nativeName) }
                        )
                    }
                }
                IconButton(onClick = onToggleTheme) {
                    Icon(
                        imageVector = if (isDarkTheme) Icons.Default.LightMode else Icons.Default.DarkMode,
                        contentDescription = null
                    )
                }
            }

            // Center Login Card
            Card(
                shape = RoundedCornerShape(24.dp),
                colors = CardDefaults.cardColors(containerColor = MaterialTheme.colorScheme.surface),
                modifier = Modifier.fillMaxWidth()
            ) {
                Column(
                    modifier = Modifier
                        .fillMaxWidth()
                        .padding(24.dp),
                    horizontalAlignment = Alignment.CenterHorizontally,
                    verticalArrangement = Arrangement.spacedBy(14.dp)
                ) {
                    IsometricCubeWatermark(
                        activeFace = FaceType.F,
                        modifier = Modifier.size(88.dp)
                    )

                    Text(
                        text = stringResource(R.string.login_title),
                        style = MaterialTheme.typography.headlineSmall,
                        fontWeight = FontWeight.Bold,
                        textAlign = TextAlign.Center
                    )

                    Text(
                        text = stringResource(R.string.login_subtitle),
                        style = MaterialTheme.typography.bodyMedium,
                        color = MaterialTheme.colorScheme.onSurfaceVariant,
                        textAlign = TextAlign.Center
                    )

                    OutlinedTextField(
                        value = nameInput,
                        onValueChange = { nameInput = it },
                        label = { Text(stringResource(R.string.login_name_label)) },
                        singleLine = true,
                        shape = RoundedCornerShape(14.dp),
                        modifier = Modifier.fillMaxWidth()
                    )

                    Button(
                        onClick = { onSignIn(nameInput) },
                        shape = RoundedCornerShape(14.dp),
                        modifier = Modifier.fillMaxWidth().height(50.dp)
                    ) {
                        Icon(Icons.Default.Login, contentDescription = null)
                        Spacer(Modifier.width(8.dp))
                        Text(stringResource(R.string.login_cta))
                    }

                    OutlinedButton(
                        onClick = onContinueGuest,
                        shape = RoundedCornerShape(14.dp),
                        modifier = Modifier.fillMaxWidth().height(50.dp)
                    ) {
                        Icon(Icons.Default.PersonOutline, contentDescription = null)
                        Spacer(Modifier.width(8.dp))
                        Text(stringResource(R.string.login_guest))
                    }
                }
            }

            Text(
                text = "3×3×3 CIELAB · OpenGL ES 2.0 · FR / EN / عربي / ES / DE",
                style = MaterialTheme.typography.labelSmall,
                color = MaterialTheme.colorScheme.onSurfaceVariant,
                textAlign = TextAlign.Center,
                modifier = Modifier.fillMaxWidth()
            )
        }
    }
}

/**
 * Reusable visual 3D isometric cube watermark showing the active face + top & right neighbor colors.
 */
@Composable
fun IsometricCubeWatermark(
    activeFace: FaceType,
    modifier: Modifier = Modifier,
    alpha: Float = 1f
) {
    val neighbors = AppConfig.FACE_NEIGHBORS.getValue(activeFace)
    val frontColor = activeFace.defaultColor.composeColor.copy(alpha = alpha)
    val topColor = neighbors.top.defaultColor.composeColor.copy(alpha = alpha * 0.9f)
    val rightColor = neighbors.right.defaultColor.composeColor.copy(alpha = alpha * 0.78f)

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
    }
}
