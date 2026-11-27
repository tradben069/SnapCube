package com.cubix.solver.domain.vision

import android.graphics.Bitmap
import android.graphics.Color
import com.cubix.solver.config.AppConfig
import com.cubix.solver.domain.model.CubeColor
import com.cubix.solver.domain.model.FaceType
import kotlin.math.cbrt
import kotlin.math.min
import kotlin.math.pow
import kotlin.math.sqrt

data class SampledCell(
    val color: CubeColor,
    val deltaE: Float,
    val r: Int,
    val g: Int,
    val b: Int,
    val lab: AppConfig.LabReference
)

data class FaceScanResult(
    val colors: List<CubeColor>,
    val samples: List<SampledCell>,
    val averageDeltaE: Float
)

/**
 * Perceptual colorimetric detector using CIELAB Delta E with adaptive 6-center calibration
 * so real-world indoor lighting & white-balance shifts do not cause false color errors.
 */
class ColorDetector {

    fun detectFaceColors(
        bitmap: Bitmap,
        calibratedCenters: Map<CubeColor, AppConfig.LabReference> = emptyMap()
    ): FaceScanResult {
        val minDim = min(bitmap.width, bitmap.height)
        val gridPx = (minDim * AppConfig.Vision.OVERLAY_GRID_FRACTION).toInt()
        val startX = (bitmap.width - gridPx) / 2
        val startY = (bitmap.height - gridPx) / 2
        val cellPx = gridPx / AppConfig.GRID_SIZE.toFloat()
        val roiHalf = (cellPx * AppConfig.Vision.CELL_ROI_FRACTION) / 2f
        val steps = AppConfig.Vision.ROI_SAMPLE_STEPS

        val detected = mutableListOf<CubeColor>()
        val samples = mutableListOf<SampledCell>()
        var deltaSum = 0f

        for (row in 0 until AppConfig.GRID_SIZE) {
            for (col in 0 until AppConfig.GRID_SIZE) {
                val centerX = startX + (col + 0.5f) * cellPx
                val centerY = startY + (row + 0.5f) * cellPx

                var rSum = 0L
                var gSum = 0L
                var bSum = 0L
                var count = 0

                for (sy in 0 until steps) {
                    for (sx in 0 until steps) {
                        val px = (centerX - roiHalf + (sx.toFloat() / (steps - 1)) * roiHalf * 2f)
                            .toInt().coerceIn(0, bitmap.width - 1)
                        val py = (centerY - roiHalf + (sy.toFloat() / (steps - 1)) * roiHalf * 2f)
                            .toInt().coerceIn(0, bitmap.height - 1)
                        val pixel = bitmap.getPixel(px, py)
                        rSum += Color.red(pixel)
                        gSum += Color.green(pixel)
                        bSum += Color.blue(pixel)
                        count++
                    }
                }

                val r = (rSum / count).toInt()
                val g = (gSum / count).toInt()
                val b = (bSum / count).toInt()
                val sample = classifyRgb(r, g, b, calibratedCenters)
                detected.add(sample.color)
                samples.add(sample)
                deltaSum += sample.deltaE
            }
        }

        return FaceScanResult(
            colors = detected,
            samples = samples,
            averageDeltaE = deltaSum / AppConfig.FACELETS_PER_FACE
        )
    }

    fun classifyRgb(
        r: Int,
        g: Int,
        b: Int,
        calibratedCenters: Map<CubeColor, AppConfig.LabReference> = emptyMap()
    ): SampledCell {
        val hsv = FloatArray(3)
        Color.RGBToHSV(r, g, b, hsv)
        val lab = rgbToLab(r, g, b)
        val hasFullCalibration = calibratedCenters.size == AppConfig.FACE_COUNT

        if (!hasFullCalibration &&
            hsv[1] <= AppConfig.Vision.WHITE_MAX_SATURATION &&
            hsv[2] >= AppConfig.Vision.WHITE_MIN_VALUE
        ) {
            val ref = calibratedCenters[CubeColor.WHITE]
                ?: AppConfig.LAB_REFERENCES.getValue(CubeColor.WHITE)
            return SampledCell(
                color = CubeColor.WHITE,
                deltaE = computeDeltaE(lab, ref, AppConfig.Vision.LUMINANCE_WEIGHT),
                r = r, g = g, b = b, lab = lab
            )
        }

        val weight = if (hasFullCalibration) {
            AppConfig.Vision.CALIBRATED_LUMINANCE_WEIGHT
        } else {
            AppConfig.Vision.LUMINANCE_WEIGHT
        }

        var bestColor = CubeColor.WHITE
        var bestDelta = Float.MAX_VALUE

        for (color in CubeColor.entries) {
            val ref = calibratedCenters[color] ?: AppConfig.LAB_REFERENCES.getValue(color)
            val delta = computeDeltaE(lab, ref, weight)
            if (delta < bestDelta) {
                bestDelta = delta
                bestColor = color
            }
        }
        return SampledCell(bestColor, bestDelta, r, g, b, lab)
    }

    /**
     * Reclassify all 54 stickers against the user's own 6 captured center stickers
     * to adapt completely to real-world ambient lighting.
     */
    fun reclassifyFromCenters(
        rawSamplesByFace: Map<FaceType, List<SampledCell>>,
        currentFacelets: List<CubeColor>
    ): List<CubeColor> {
        val centers = mutableMapOf<CubeColor, AppConfig.LabReference>()
        for (face in AppConfig.STANDARD_CAPTURE_ORDER) {
            val samples = rawSamplesByFace[face]
            if (samples != null && samples.size == AppConfig.FACELETS_PER_FACE) {
                centers[face.defaultColor] = samples[AppConfig.CENTER_CELL_INDEX].lab
            }
        }
        if (centers.isEmpty()) return currentFacelets

        val next = currentFacelets.toMutableList()
        AppConfig.STANDARD_CAPTURE_ORDER.forEachIndexed { faceIdx, face ->
            val samples = rawSamplesByFace[face] ?: return@forEachIndexed
            if (samples.size != AppConfig.FACELETS_PER_FACE) return@forEachIndexed
            for (i in 0 until AppConfig.FACELETS_PER_FACE) {
                next[faceIdx * 9 + i] = if (i == AppConfig.CENTER_CELL_INDEX) {
                    face.defaultColor
                } else {
                    val s = samples[i]
                    classifyRgb(s.r, s.g, s.b, centers).color
                }
            }
        }
        return next
    }

    private fun computeDeltaE(
        a: AppConfig.LabReference,
        b: AppConfig.LabReference,
        lumWeight: Float
    ): Float {
        val dL = (a.l - b.l) * lumWeight
        val dA = a.a - b.a
        val dB = a.b - b.b
        return sqrt(dL * dL + dA * dA + dB * dB)
    }

    private fun rgbToLab(r: Int, g: Int, b: Int): AppConfig.LabReference {
        fun linearize(channel: Int): Double {
            val c = channel / 255.0
            return if (c > 0.04045) ((c + 0.055) / 1.055).pow(2.4) else c / 12.92
        }

        val rl = linearize(r)
        val gl = linearize(g)
        val bl = linearize(b)

        val x = (rl * 0.4124564 + gl * 0.3575761 + bl * 0.1804375) / 0.95047
        val y = (rl * 0.2126729 + gl * 0.7151522 + bl * 0.0721750) / 1.00000
        val z = (rl * 0.0193339 + gl * 0.1191920 + bl * 0.9503041) / 1.08883

        fun f(t: Double): Double = if (t > 0.008856) cbrt(t) else 7.787 * t + 16.0 / 116.0

        val fx = f(x)
        val fy = f(y)
        val fz = f(z)

        return AppConfig.LabReference(
            l = (116.0 * fy - 16.0).toFloat(),
            a = (500.0 * (fx - fy)).toFloat(),
            b = (200.0 * (fy - fz)).toFloat()
        )
    }
}
