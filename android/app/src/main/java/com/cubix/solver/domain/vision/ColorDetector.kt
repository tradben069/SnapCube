package com.cubix.solver.domain.vision

import android.graphics.Bitmap
import android.graphics.Color
import com.cubix.solver.config.AppConfig
import com.cubix.solver.domain.model.CubeColor
import com.cubix.solver.domain.model.FaceType
import com.cubix.solver.domain.solver.CubeValidator
import kotlin.math.PI
import kotlin.math.abs
import kotlin.math.atan2
import kotlin.math.cbrt
import kotlin.math.ceil
import kotlin.math.floor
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

enum class IsoFaceRole { TOP, LEFT, RIGHT }

data class IsoPoint(val x: Float, val y: Float)

data class CornerShotDetection(
    val shotId: Int,
    val topColors: List<CubeColor>,
    val leftColors: List<CubeColor>,
    val rightColors: List<CubeColor>,
    val topSamples: List<SampledCell>,
    val leftSamples: List<SampledCell>,
    val rightSamples: List<SampledCell>,
    val averageDeltaE: Float
)

data class CubeReconstructionResult(
    val facelets: List<CubeColor>,
    val observationCounts: Map<FaceType, Int>,
    val consensusPercent: Int,
    val isCalibrated: Boolean
)

private data class PixelSample(val r: Int, val g: Int, val b: Int, val lum: Float)

private data class StickerObservation(
    val r: Int,
    val g: Int,
    val b: Int,
    val lab: AppConfig.LabReference
)

/**
 * Perceptual colorimetric detector with:
 * - 5-photo x 3-face isometric corner sampler (27 stickers/photo, 135 total readings -> 54 stickers)
 * - Multi-view fusion with automatic glare outlier rejection (closest CIELAB pair)
 * - Automatic white-point chromatic adaptation from all 6 calibrated centers
 * - Multi-shade CIELAB + Hue prototype bank covering all nuances of Blue
 */
class ColorDetector {

    /**
     * Exact single-source isometric sticker center inside a viewport of (width, height),
     * matching the Compose Canvas 3-face wireframe pixel-for-pixel.
     */
    fun getIsometricStickerCenter(
        role: IsoFaceRole,
        row: Int,
        col: Int,
        width: Float,
        height: Float
    ): IsoPoint {
        val cx = width * 0.5f
        val cy = height * 0.5f
        val r = min(width, height) * AppConfig.Vision.ISO_HEX_RADIUS_FRACTION
        val vULx = -0.8660254f * r
        val vULy = -0.5f * r
        val vURx = 0.8660254f * r
        val vURy = -0.5f * r
        val vDNy = r

        val u = (col + 0.5f) / 3f
        val v = (row + 0.5f) / 3f

        return when (role) {
            IsoFaceRole.TOP -> IsoPoint(
                x = (cx + vULx + vURx) + u * (-vULx) + v * (-vURx),
                y = (cy + vULy + vURy) + u * (-vULy) + v * (-vURy)
            )
            IsoFaceRole.LEFT -> IsoPoint(
                x = (cx + vULx) + u * (-vULx),
                y = (cy + vULy) + u * (-vULy) + v * vDNy
            )
            IsoFaceRole.RIGHT -> IsoPoint(
                x = cx + u * vURx,
                y = cy + u * vURy + v * vDNy
            )
        }
    }

    private fun samplePatchAt(
        bitmap: Bitmap,
        centerX: Float,
        centerY: Float,
        roiHalf: Float,
        steps: Int,
        calibratedCenters: Map<CubeColor, AppConfig.LabReference>
    ): SampledCell {
        val patch = ArrayList<PixelSample>(steps * steps)
        val denom = (steps - 1).coerceAtLeast(1).toFloat()
        for (sy in 0 until steps) {
            for (sx in 0 until steps) {
                val px = (centerX - roiHalf + (sx / denom) * roiHalf * 2f)
                    .toInt().coerceIn(0, bitmap.width - 1)
                val py = (centerY - roiHalf + (sy / denom) * roiHalf * 2f)
                    .toInt().coerceIn(0, bitmap.height - 1)
                val pixel = bitmap.getPixel(px, py)
                val r = Color.red(pixel)
                val g = Color.green(pixel)
                val b = Color.blue(pixel)
                val lum = 0.299f * r + 0.587f * g + 0.114f * b
                patch.add(PixelSample(r, g, b, lum))
            }
        }

        patch.sortBy { it.lum }
        val startIdx = floor(patch.size * 0.20).toInt()
        val endIdx = ceil(patch.size * 0.75).toInt().coerceAtLeast(startIdx + 1)
        var rSum = 0
        var gSum = 0
        var bSum = 0
        val kept = endIdx - startIdx
        for (k in startIdx until endIdx) {
            val p = patch[k]
            rSum += p.r
            gSum += p.g
            bSum += p.b
        }
        return classifyRgb(rSum / kept, gSum / kept, bSum / kept, calibratedCenters)
    }

    /**
     * Sample all 27 stickers (Top 9 + Left 9 + Right 9) from an isometric 3-face corner photo.
     */
    fun detectCornerShot(
        bitmap: Bitmap,
        shotId: Int,
        calibratedCenters: Map<CubeColor, AppConfig.LabReference> = emptyMap()
    ): CornerShotDetection {
        val w = bitmap.width.toFloat()
        val h = bitmap.height.toFloat()
        val roiHalf = min(w, h) * AppConfig.Vision.ISO_ROI_RADIUS_FRACTION * 0.5f
        val steps = AppConfig.Vision.ISO_SAMPLE_STEPS

        fun sampleRole(role: IsoFaceRole): Pair<List<CubeColor>, List<SampledCell>> {
            val colors = ArrayList<CubeColor>(9)
            val samples = ArrayList<SampledCell>(9)
            for (row in 0 until 3) {
                for (col in 0 until 3) {
                    val pt = getIsometricStickerCenter(role, row, col, w, h)
                    val s = samplePatchAt(bitmap, pt.x, pt.y, roiHalf, steps, calibratedCenters)
                    colors.add(s.color)
                    samples.add(s)
                }
            }
            return colors to samples
        }

        val (topColors, topSamples) = sampleRole(IsoFaceRole.TOP)
        val (leftColors, leftSamples) = sampleRole(IsoFaceRole.LEFT)
        val (rightColors, rightSamples) = sampleRole(IsoFaceRole.RIGHT)

        var deltaSum = 0f
        topSamples.forEach { deltaSum += it.deltaE }
        leftSamples.forEach { deltaSum += it.deltaE }
        rightSamples.forEach { deltaSum += it.deltaE }

        return CornerShotDetection(
            shotId = shotId,
            topColors = topColors,
            leftColors = leftColors,
            rightColors = rightColors,
            topSamples = topSamples,
            leftSamples = leftSamples,
            rightSamples = rightSamples,
            averageDeltaE = deltaSum / 27f
        )
    }

    /**
     * Reconstruct the full 54-sticker cube from 1..5 corner shots:
     * 1. Maps every observed sticker to its exact canonical Kociemba slot (0..53).
     * 2. Fuses 2-3 views per sticker, automatically discarding glare outliers via closest CIELAB pair.
     * 3. Calibrates all 6 centers from the fused center observations.
     * 4. Re-classifies all 54 stickers against the calibrated centers & runs a 1-sticker
     *    runner-up CIELAB tie-breaker if a single borderline sticker breaks mathematical validity.
     */
    fun reconstructCubeFromCornerShots(
        shots: Map<Int, CornerShotDetection>,
        fallbackFacelets: List<CubeColor>,
        validator: CubeValidator = CubeValidator()
    ): CubeReconstructionResult {
        val observations = Array(AppConfig.TOTAL_FACELETS) { mutableListOf<StickerObservation>() }
        val faceCounts = mutableMapOf<FaceType, Int>()
        AppConfig.STANDARD_CAPTURE_ORDER.forEach { faceCounts[it] = 0 }

        shots.forEach { (shotId, det) ->
            val spec = AppConfig.CORNER_SHOTS.getOrNull(shotId) ?: return@forEach

            fun addFace(face: FaceType, indexMap: IntArray, samples: List<SampledCell>) {
                val faceIdx = AppConfig.STANDARD_CAPTURE_ORDER.indexOf(face)
                if (faceIdx < 0 || samples.size != 9) return
                faceCounts[face] = (faceCounts[face] ?: 0) + 1
                for (local in 0 until 9) {
                    val globalIdx = faceIdx * 9 + indexMap[local]
                    val s = samples[local]
                    observations[globalIdx].add(StickerObservation(s.r, s.g, s.b, s.lab))
                }
            }

            addFace(spec.topFace, spec.topMap, det.topSamples)
            addFace(spec.leftFace, spec.leftMap, det.leftSamples)
            addFace(spec.rightFace, spec.rightMap, det.rightSamples)
        }

        // Fuse observations per sticker (glare-outlier rejection when >= 3 readings)
        fun fuseObservations(list: List<StickerObservation>): StickerObservation? {
            if (list.isEmpty()) return null
            if (list.size == 1) return list[0]
            if (list.size == 2) {
                val a = list[0]; val b = list[1]
                val r = (a.r + b.r) / 2; val g = (a.g + b.g) / 2; val bl = (a.b + b.b) / 2
                return StickerObservation(r, g, bl, rgbToLab(r, g, bl))
            }
            // Pick the closest pair in CIELAB space so a single glare-corrupted reading is discarded
            var bestI = 0; var bestJ = 1; var bestDist = Float.MAX_VALUE
            for (i in list.indices) {
                for (j in i + 1 until list.size) {
                    val d = computeDeltaE(list[i].lab, list[j].lab, 0.55f)
                    if (d < bestDist) {
                        bestDist = d; bestI = i; bestJ = j
                    }
                }
            }
            val a = list[bestI]; val b = list[bestJ]
            val r = (a.r + b.r) / 2; val g = (a.g + b.g) / 2; val bl = (a.b + b.b) / 2
            return StickerObservation(r, g, bl, rgbToLab(r, g, bl))
        }

        val fused = Array<StickerObservation?>(AppConfig.TOTAL_FACELETS) { i ->
            fuseObservations(observations[i])
        }

        // Build calibrated center references from fused center stickers
        val calibratedCenters = mutableMapOf<CubeColor, AppConfig.LabReference>()
        AppConfig.STANDARD_CAPTURE_ORDER.forEachIndexed { faceIdx, face ->
            val centerObs = fused[faceIdx * 9 + AppConfig.CENTER_CELL_INDEX]
            if (centerObs != null) {
                calibratedCenters[face.defaultColor] = centerObs.lab
            }
        }

        // Classify every observed sticker and track multi-view consensus
        val reconstructed = fallbackFacelets.toMutableList()
        var multiViewTotal = 0
        var multiViewAgreed = 0

        for (i in 0 until AppConfig.TOTAL_FACELETS) {
            val faceIdx = i / 9
            val localIdx = i % 9
            if (localIdx == AppConfig.CENTER_CELL_INDEX) {
                reconstructed[i] = AppConfig.STANDARD_CAPTURE_ORDER[faceIdx].defaultColor
                continue
            }
            val obs = fused[i] ?: continue
            val classified = classifyRgb(obs.r, obs.g, obs.b, calibratedCenters).color
            reconstructed[i] = classified

            val rawList = observations[i]
            if (rawList.size >= 2) {
                multiViewTotal++
                val votes = rawList.count { o ->
                    classifyRgb(o.r, o.g, o.b, calibratedCenters).color == classified
                }
                if (votes >= (rawList.size + 1) / 2) {
                    multiViewAgreed++
                }
            }
        }

        // Low-margin runner-up tie-breaker: if all 6 faces were observed and the cube has a single
        // count imbalance (+1/-1), test single-sticker fixes automatically using CIELAB runner-up
        val allFacesSeen = AppConfig.STANDARD_CAPTURE_ORDER.all { (faceCounts[it] ?: 0) > 0 }
        if (allFacesSeen && !validator.validate(reconstructed).isValid) {
            val singleFixes = validator.findSingleStickerFixes(reconstructed, 4)
            if (singleFixes.isNotEmpty()) {
                var bestFixIdx = -1
                var bestFixColor: CubeColor? = null
                var bestMargin = Float.MAX_VALUE
                for (fix in singleFixes) {
                    val obs = fused[fix.index] ?: continue
                    val targetLab = calibratedCenters[fix.toColor] ?: AppConfig.LAB_REFERENCES.getValue(fix.toColor)
                    val curLab = calibratedCenters[fix.fromColor] ?: AppConfig.LAB_REFERENCES.getValue(fix.fromColor)
                    val margin = computeDeltaE(obs.lab, targetLab, 0.44f) - computeDeltaE(obs.lab, curLab, 0.44f)
                    if (margin < bestMargin && margin < 22f) {
                        bestMargin = margin
                        bestFixIdx = fix.index
                        bestFixColor = fix.toColor
                    }
                }
                if (bestFixIdx != -1 && bestFixColor != null) {
                    reconstructed[bestFixIdx] = bestFixColor
                }
            }
        }

        val consensus = if (multiViewTotal > 0) {
            ((multiViewAgreed * 100f) / multiViewTotal).toInt().coerceIn(0, 100)
        } else {
            100
        }

        return CubeReconstructionResult(
            facelets = reconstructed,
            observationCounts = faceCounts,
            consensusPercent = consensus,
            isCalibrated = calibratedCenters.size == AppConfig.FACE_COUNT
        )
    }

    /**
     * Extract calibrated center CIELAB references from any captured corner shots so live
     * preview adapts to the user's lighting immediately.
     */
    fun extractCalibratedCentersFromShots(
        shots: Map<Int, CornerShotDetection>
    ): Map<CubeColor, AppConfig.LabReference> {
        val centers = mutableMapOf<CubeColor, AppConfig.LabReference>()
        shots.forEach { (shotId, det) ->
            val spec = AppConfig.CORNER_SHOTS.getOrNull(shotId) ?: return@forEach
            if (det.topSamples.size == 9) centers[spec.topFace.defaultColor] = det.topSamples[4].lab
            if (det.leftSamples.size == 9) centers[spec.leftFace.defaultColor] = det.leftSamples[4].lab
            if (det.rightSamples.size == 9) centers[spec.rightFace.defaultColor] = det.rightSamples[4].lab
        }
        return centers
    }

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

                val patch = ArrayList<PixelSample>(steps * steps)
                for (sy in 0 until steps) {
                    for (sx in 0 until steps) {
                        val px = (centerX - roiHalf + (sx.toFloat() / (steps - 1)) * roiHalf * 2f)
                            .toInt().coerceIn(0, bitmap.width - 1)
                        val py = (centerY - roiHalf + (sy.toFloat() / (steps - 1)) * roiHalf * 2f)
                            .toInt().coerceIn(0, bitmap.height - 1)
                        val pixel = bitmap.getPixel(px, py)
                        val r = Color.red(pixel)
                        val g = Color.green(pixel)
                        val b = Color.blue(pixel)
                        val lum = 0.299f * r + 0.587f * g + 0.114f * b
                        patch.add(PixelSample(r, g, b, lum))
                    }
                }

                // Discard darkest 20% (cube borders/shadows) and brightest 25% (white specular glare)
                patch.sortBy { it.lum }
                val startIdx = floor(patch.size * 0.20).toInt()
                val endIdx = ceil(patch.size * 0.75).toInt().coerceAtLeast(startIdx + 1)
                var rSum = 0
                var gSum = 0
                var bSum = 0
                val kept = endIdx - startIdx
                for (k in startIdx until endIdx) {
                    val p = patch[k]
                    rSum += p.r
                    gSum += p.g
                    bSum += p.b
                }

                val r = rSum / kept
                val g = gSum / kept
                val b = bSum / kept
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
        val rawLab = rgbToLab(r, g, b)

        // Chromatic white-balance shift from captured White center
        val whiteCenter = calibratedCenters[CubeColor.WHITE]
        val shiftA = if (whiteCenter != null) whiteCenter.a.coerceIn(-18f, 18f) * 0.72f else 0f
        val shiftB = if (whiteCenter != null) whiteCenter.b.coerceIn(-18f, 24f) * 0.72f else 0f
        val adaptedLab = AppConfig.LabReference(rawLab.l, rawLab.a - shiftA, rawLab.b - shiftB)

        val hasFullCalibration = calibratedCenters.size == AppConfig.FACE_COUNT
        val blueCandidate = isBlueNuance(r, g, b, hsv[0], hsv[1], hsv[2], adaptedLab)

        // Guarded White shortcut: never hijack sky, pale, or warm-lit blue stickers as White
        if (!hasFullCalibration && !blueCandidate &&
            hsv[1] <= AppConfig.Vision.WHITE_MAX_SATURATION &&
            hsv[2] >= AppConfig.Vision.WHITE_MIN_VALUE &&
            adaptedLab.b > -7.5f &&
            abs(adaptedLab.a) < 12f
        ) {
            val refU = if (whiteCenter != null) {
                AppConfig.LabReference(whiteCenter.l, whiteCenter.a - shiftA, whiteCenter.b - shiftB)
            } else {
                AppConfig.LAB_REFERENCES.getValue(CubeColor.WHITE)
            }
            return SampledCell(
                color = CubeColor.WHITE,
                deltaE = computeDeltaE(adaptedLab, refU, 0.40f),
                r = r, g = g, b = b, lab = rawLab
            )
        }

        val sampleChroma = labChroma(adaptedLab)
        val sampleHue = labHueAngle(adaptedLab)

        var bestColor = CubeColor.WHITE
        var bestScore = Float.MAX_VALUE

        for (color in CubeColor.entries) {
            var bestForColor = Float.MAX_VALUE

            val cal = calibratedCenters[color]
            if (cal != null) {
                val calAdapted = AppConfig.LabReference(cal.l, cal.a - shiftA, cal.b - shiftB)
                var d = computeDeltaE(adaptedLab, calAdapted, AppConfig.Vision.CALIBRATED_LUMINANCE_WEIGHT)
                val refChroma = labChroma(calAdapted)
                if (sampleChroma > 14f && refChroma > 14f) {
                    d += angularDiff(sampleHue, labHueAngle(calAdapted)) * 0.28f
                }
                if (color == CubeColor.WHITE && sampleChroma > 18f && hsv[1] > 0.24f) {
                    d += sampleChroma * 0.70f
                }
                bestForColor = d
            }

            val prototypes = AppConfig.COLOR_PROTOTYPES.getValue(color)
            val protoPenalty = if (hasFullCalibration) {
                if (color == CubeColor.BLUE) 5.5f else 11.0f
            } else {
                0f
            }
            val lumWeight = if (color == CubeColor.BLUE) 0.36f else 0.45f

            for (proto in prototypes) {
                var d = computeDeltaE(adaptedLab, proto, lumWeight) + protoPenalty
                val protoChroma = labChroma(proto)
                if (sampleChroma > 14f && protoChroma > 14f) {
                    d += angularDiff(sampleHue, labHueAngle(proto)) * 0.22f
                }
                if (d < bestForColor) {
                    bestForColor = d
                }
            }

            // Blue-nuance perceptual reinforcement: protects navy, cobalt, sky, cyan-blue & warm-lit blue
            if (blueCandidate) {
                if (color == CubeColor.BLUE) {
                    bestForColor -= 11.0f
                } else if (color == CubeColor.WHITE || color == CubeColor.GREEN) {
                    bestForColor += 8.5f
                }
            }

            if (bestForColor < bestScore) {
                bestScore = bestForColor
                bestColor = color
            }
        }

        return SampledCell(bestColor, bestScore.coerceAtLeast(0f), r, g, b, rawLab)
    }

    private fun isBlueNuance(
        r: Int,
        g: Int,
        b: Int,
        h: Float,
        s: Float,
        v: Float,
        adaptedLab: AppConfig.LabReference
    ): Boolean {
        val chroma = labChroma(adaptedLab)
        val blueDominatesRed = b > r + 10
        val blueDominatesOrMatchesGreen = b >= g - 12

        if (h in 190f..264f && s >= 0.16f && v >= 0.11f &&
            adaptedLab.b <= -10.0f && blueDominatesRed && blueDominatesOrMatchesGreen
        ) {
            return true
        }

        if (h in 176f..195f && s >= 0.24f &&
            adaptedLab.b <= -14.5f && b >= g * 0.94f && blueDominatesRed &&
            abs(adaptedLab.b) >= abs(adaptedLab.a) * 0.65f
        ) {
            return true
        }

        if (v in 0.08f..0.42f && adaptedLab.b <= -11.5f &&
            chroma >= 12f && b > r + 8 && b > g + 4
        ) {
            return true
        }

        return false
    }

    /**
     * Reclassify all 54 stickers against the user's own 6 captured center stickers
     * with automatic white-point chromatic adaptation.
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

    private fun labChroma(lab: AppConfig.LabReference): Float =
        sqrt(lab.a * lab.a + lab.b * lab.b)

    private fun labHueAngle(lab: AppConfig.LabReference): Float {
        var deg = (atan2(lab.b.toDouble(), lab.a.toDouble()) * 180.0 / PI).toFloat()
        if (deg < 0f) deg += 360f
        return deg
    }

    private fun angularDiff(a: Float, b: Float): Float {
        val d = abs(a - b) % 360f
        return if (d > 180f) 360f - d else d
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
