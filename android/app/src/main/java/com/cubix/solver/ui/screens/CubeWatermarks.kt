package com.cubix.solver.ui.screens

import androidx.compose.foundation.Canvas
import androidx.compose.runtime.Composable
import androidx.compose.ui.Modifier
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.Path
import androidx.compose.ui.graphics.StrokeCap
import androidx.compose.ui.graphics.drawscope.Stroke
import com.cubix.solver.config.AppConfig
import com.cubix.solver.domain.model.CornerShotMotion
import com.cubix.solver.domain.model.CornerShotSpec
import com.cubix.solver.domain.model.FaceType
import com.cubix.solver.domain.model.TurnMotion

/**
 * Reusable visual 3D isometric cube watermark showing the active face + top & right neighbor colors,
 * plus an optional bold directional turn arrow showing the exact physical hand rotation.
 */
@Composable
fun IsometricCubeWatermark(
    activeFace: FaceType,
    modifier: Modifier = Modifier,
    alpha: Float = 1f,
    showTurnArrow: Boolean = false
) {
    val neighbors = AppConfig.FACE_NEIGHBORS.getValue(activeFace)
    val frontColor = activeFace.defaultColor.composeColor.copy(alpha = alpha)
    val topColor = neighbors.top.defaultColor.composeColor.copy(alpha = alpha * 0.9f)
    val rightColor = neighbors.right.defaultColor.composeColor.copy(alpha = alpha * 0.78f)
    val turnMotion = activeFace.turnMotion()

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

        if (showTurnArrow) {
            when (turnMotion) {
                TurnMotion.TURN_LEFT -> {
                    val arc = Path().apply {
                        moveTo(w * 0.82f, h * 0.78f)
                        cubicTo(w * 0.65f, h * 0.94f, w * 0.35f, h * 0.94f, w * 0.17f, h * 0.78f)
                    }
                    drawPath(arc, color = Color(0xFF0F172A), style = Stroke(width = 8f, cap = StrokeCap.Round))
                    drawPath(arc, color = Color(0xFF38BDF8), style = Stroke(width = 4.5f, cap = StrokeCap.Round))
                    val head = Path().apply {
                        moveTo(w * 0.11f, h * 0.73f)
                        lineTo(w * 0.25f, h * 0.72f)
                        lineTo(w * 0.19f, h * 0.86f)
                        close()
                    }
                    drawPath(head, color = Color(0xFF38BDF8))
                }
                TurnMotion.RETURN_TILT_DOWN -> {
                    val arc = Path().apply {
                        moveTo(w * 0.52f, h * 0.06f)
                        cubicTo(w * 0.35f, h * 0.14f, w * 0.28f, h * 0.32f, w * 0.32f, h * 0.62f)
                    }
                    drawPath(arc, color = Color(0xFF0F172A), style = Stroke(width = 8f, cap = StrokeCap.Round))
                    drawPath(arc, color = Color(0xFF38BDF8), style = Stroke(width = 4.5f, cap = StrokeCap.Round))
                    val head = Path().apply {
                        moveTo(w * 0.33f, h * 0.71f)
                        lineTo(w * 0.24f, h * 0.57f)
                        lineTo(w * 0.40f, h * 0.58f)
                        close()
                    }
                    drawPath(head, color = Color(0xFF38BDF8))
                }
                TurnMotion.FLIP_UP_180 -> {
                    val arc = Path().apply {
                        moveTo(w * 0.34f, h * 0.92f)
                        cubicTo(w * 0.20f, h * 0.70f, w * 0.20f, h * 0.36f, w * 0.42f, h * 0.14f)
                    }
                    drawPath(arc, color = Color(0xFF0F172A), style = Stroke(width = 8f, cap = StrokeCap.Round))
                    drawPath(arc, color = Color(0xFFFACC15), style = Stroke(width = 4.5f, cap = StrokeCap.Round))
                    val head = Path().apply {
                        moveTo(w * 0.48f, h * 0.08f)
                        lineTo(w * 0.33f, h * 0.12f)
                        lineTo(w * 0.44f, h * 0.23f)
                        close()
                    }
                    drawPath(head, color = Color(0xFFFACC15))
                }
                TurnMotion.START -> Unit
            }
        }
    }
}

/**
 * Isometric 3-face corner watermark for the 5-photo × 3-face capture flow, showing
 * the exact Top, Left & Right face colors plus a directional hand-rotation arrow.
 */
@Composable
fun CornerShotWatermark(
    shot: CornerShotSpec,
    modifier: Modifier = Modifier,
    alpha: Float = 1f,
    showTurnArrow: Boolean = false
) {
    val topColor = shot.topFace.defaultColor.composeColor.copy(alpha = alpha * 0.96f)
    val leftColor = shot.leftFace.defaultColor.composeColor.copy(alpha = alpha * 0.92f)
    val rightColor = shot.rightFace.defaultColor.composeColor.copy(alpha = alpha * 0.85f)

    Canvas(modifier = modifier) {
        val w = size.width
        val h = size.height
        val cx = w * 0.50f
        val cy = h * 0.50f
        val r = minOf(w, h) * 0.40f
        val vULx = -0.8660254f * r
        val vULy = -0.5f * r
        val vURx = 0.8660254f * r
        val vURy = -0.5f * r
        val vDNy = r

        val topPath = Path().apply {
            moveTo(cx + vULx + vURx, cy + vULy + vURy)
            lineTo(cx + vURx, cy + vURy)
            lineTo(cx, cy)
            lineTo(cx + vULx, cy + vULy)
            close()
        }
        drawPath(topPath, color = topColor)
        drawPath(topPath, color = Color(0xFF0F172A).copy(alpha = alpha), style = Stroke(width = 3f))

        val leftPath = Path().apply {
            moveTo(cx + vULx, cy + vULy)
            lineTo(cx, cy)
            lineTo(cx, cy + vDNy)
            lineTo(cx + vULx, cy + vULy + vDNy)
            close()
        }
        drawPath(leftPath, color = leftColor)
        drawPath(leftPath, color = Color(0xFF0F172A).copy(alpha = alpha), style = Stroke(width = 3f))

        val rightPath = Path().apply {
            moveTo(cx, cy)
            lineTo(cx + vURx, cy + vURy)
            lineTo(cx + vURx, cy + vURy + vDNy)
            lineTo(cx, cy + vDNy)
            close()
        }
        drawPath(rightPath, color = rightColor)
        drawPath(rightPath, color = Color(0xFF0F172A).copy(alpha = alpha), style = Stroke(width = 3f))

        if (showTurnArrow) {
            when (shot.motion) {
                CornerShotMotion.TURN_LEFT -> {
                    val arc = Path().apply {
                        moveTo(w * 0.82f, h * 0.80f)
                        cubicTo(w * 0.64f, h * 0.96f, w * 0.36f, h * 0.96f, w * 0.18f, h * 0.80f)
                    }
                    drawPath(arc, color = Color(0xFF0F172A), style = Stroke(width = 7f, cap = StrokeCap.Round))
                    drawPath(arc, color = Color(0xFF38BDF8), style = Stroke(width = 4f, cap = StrokeCap.Round))
                    val head = Path().apply {
                        moveTo(w * 0.12f, h * 0.74f)
                        lineTo(w * 0.25f, h * 0.74f)
                        lineTo(w * 0.19f, h * 0.87f)
                        close()
                    }
                    drawPath(head, color = Color(0xFF38BDF8))
                }
                CornerShotMotion.FLIP_UP_180 -> {
                    val arc = Path().apply {
                        moveTo(w * 0.28f, h * 0.90f)
                        cubicTo(w * 0.12f, h * 0.65f, w * 0.12f, h * 0.34f, w * 0.38f, h * 0.12f)
                    }
                    drawPath(arc, color = Color(0xFF0F172A), style = Stroke(width = 7f, cap = StrokeCap.Round))
                    drawPath(arc, color = Color(0xFFFACC15), style = Stroke(width = 4f, cap = StrokeCap.Round))
                    val head = Path().apply {
                        moveTo(w * 0.45f, h * 0.08f)
                        lineTo(w * 0.30f, h * 0.10f)
                        lineTo(w * 0.40f, h * 0.22f)
                        close()
                    }
                    drawPath(head, color = Color(0xFFFACC15))
                }
                CornerShotMotion.TURN_180 -> {
                    val arc = Path().apply {
                        moveTo(w * 0.84f, h * 0.74f)
                        cubicTo(w * 0.72f, h * 0.96f, w * 0.28f, h * 0.96f, w * 0.16f, h * 0.74f)
                    }
                    drawPath(arc, color = Color(0xFF0F172A), style = Stroke(width = 7f, cap = StrokeCap.Round))
                    drawPath(arc, color = Color(0xFF34D399), style = Stroke(width = 4f, cap = StrokeCap.Round))
                    val head = Path().apply {
                        moveTo(w * 0.11f, h * 0.67f)
                        lineTo(w * 0.24f, h * 0.69f)
                        lineTo(w * 0.17f, h * 0.82f)
                        close()
                    }
                    drawPath(head, color = Color(0xFF34D399))
                }
                CornerShotMotion.START -> Unit
            }
        }
    }
}
