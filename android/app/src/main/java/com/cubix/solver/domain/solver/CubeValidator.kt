package com.cubix.solver.domain.solver

import com.cubix.solver.config.AppConfig
import com.cubix.solver.domain.model.CubeColor
import com.cubix.solver.domain.model.FaceType
import com.cubix.solver.domain.model.ValidationIssue
import com.cubix.solver.domain.model.ValidationIssueKind
import com.cubix.solver.domain.model.ValidationReport

enum class OrientationFixMode { ROTATIONS, SWAP_LR, MIRROR }

data class FaceRotationFix(
    val rotations: List<Int>,
    val fixedFacelets: List<CubeColor>,
    val changedFaces: Int,
    val mode: OrientationFixMode = OrientationFixMode.ROTATIONS
)

data class SingleStickerFix(
    val index: Int,
    val face: FaceType,
    val row: Int,
    val col: Int,
    val fromColor: CubeColor,
    val toColor: CubeColor,
    val score: Int
)

data class StickerSwapSuggestion(
    val indexA: Int,
    val indexB: Int,
    val faceA: FaceType,
    val rowA: Int,
    val colA: Int,
    val colorA: CubeColor,
    val faceB: FaceType,
    val rowB: Int,
    val colB: Int,
    val colorB: CubeColor,
    val sameFace: Boolean,
    val score: Int
)

/**
 * Verifies full group-theoretic solvability, pinpoints exact errors (highlighting both slots
 * of duplicate pieces), detects rotated/swapped/mirrored faces automatically, identifies exact
 * 1-sticker fixes, and ranks minimal 2-sticker swap fixes.
 */
class CubeValidator {

    private val cornerFacelets = arrayOf(
        intArrayOf(8, 9, 20),   // URF
        intArrayOf(6, 18, 38),  // UFL
        intArrayOf(0, 36, 47),  // ULB
        intArrayOf(2, 45, 11),  // UBR
        intArrayOf(29, 26, 15), // DFR
        intArrayOf(27, 44, 24), // DLF
        intArrayOf(33, 53, 42), // DBL
        intArrayOf(35, 17, 51)  // DRB
    )

    private val cornerRefs = arrayOf(
        charArrayOf('U', 'R', 'F'),
        charArrayOf('U', 'F', 'L'),
        charArrayOf('U', 'L', 'B'),
        charArrayOf('U', 'B', 'R'),
        charArrayOf('D', 'F', 'R'),
        charArrayOf('D', 'L', 'F'),
        charArrayOf('D', 'B', 'L'),
        charArrayOf('D', 'R', 'B')
    )

    private val edgeFacelets = arrayOf(
        intArrayOf(5, 10),  // UR
        intArrayOf(7, 19),  // UF
        intArrayOf(3, 37),  // UL
        intArrayOf(1, 46),  // UB
        intArrayOf(32, 16), // DR
        intArrayOf(28, 25), // DF
        intArrayOf(30, 43), // DL
        intArrayOf(34, 52), // DB
        intArrayOf(23, 12), // FR
        intArrayOf(21, 41), // FL
        intArrayOf(50, 39), // BL
        intArrayOf(48, 14)  // BR
    )

    private val edgeRefs = arrayOf(
        charArrayOf('U', 'R'), charArrayOf('U', 'F'),
        charArrayOf('U', 'L'), charArrayOf('U', 'B'),
        charArrayOf('D', 'R'), charArrayOf('D', 'F'),
        charArrayOf('D', 'L'), charArrayOf('D', 'B'),
        charArrayOf('F', 'R'), charArrayOf('F', 'L'),
        charArrayOf('B', 'L'), charArrayOf('B', 'R')
    )

    /** Rotate a single 3x3 face 90° clockwise in case it was scanned sideways. */
    fun rotateFaceCW(facelets: List<CubeColor>, faceIdx: Int): List<CubeColor> {
        val next = facelets.toMutableList()
        val base = faceIdx * 9
        val map = intArrayOf(6, 3, 0, 7, 4, 1, 8, 5, 2)
        for (i in 0 until 9) {
            next[base + i] = facelets[base + map[i]]
        }
        return next
    }

    fun validate(facelets: List<CubeColor>): ValidationReport {
        val counts = CubeColor.entries.associateWith { color ->
            facelets.count { it == color }
        }
        val deltas = counts
            .mapValues { (_, c) -> c - AppConfig.FACELETS_PER_FACE }
            .filterValues { it != 0 }
        val countsValid = facelets.size == AppConfig.TOTAL_FACELETS && deltas.isEmpty()

        val centerIndices = AppConfig.STANDARD_CAPTURE_ORDER.indices.map { idx ->
            idx * AppConfig.FACELETS_PER_FACE + AppConfig.CENTER_CELL_INDEX
        }
        val centerColors = centerIndices.map { facelets[it] }
        val centersValid = centerColors.toSet().size == AppConfig.FACE_COUNT

        val issues = mutableListOf<ValidationIssue>()
        val faulty = mutableSetOf<Int>()

        if (!countsValid) {
            issues.add(ValidationIssue(ValidationIssueKind.COLOR_COUNTS, colors = deltas.keys.toList()))
        }

        if (!centersValid) {
            val grouped = centerIndices.groupBy { facelets[it] }
            val dupes = grouped.values.filter { it.size > 1 }.flatten()
            faulty.addAll(dupes)
            issues.add(ValidationIssue(ValidationIssueKind.DUPLICATE_CENTERS, indices = dupes))
        }

        if (!countsValid || !centersValid) {
            return ValidationReport(
                isValid = false,
                isSolved = false,
                countsValid = countsValid,
                centersValid = centersValid,
                cornerOrientationValid = false,
                edgeOrientationValid = false,
                permutationParityValid = false,
                colorCounts = counts,
                colorDeltas = deltas,
                faultyIndices = faulty,
                issues = issues,
                canonicalStateString = null
            )
        }

        val colorToChar = centerColors.mapIndexed { idx, color ->
            color to AppConfig.STANDARD_CAPTURE_ORDER[idx].code
        }.toMap()

        val canonical = CharArray(AppConfig.TOTAL_FACELETS) { i ->
            colorToChar.getValue(facelets[i])
        }
        val canonicalString = String(canonical)
        val isSolved = canonicalString == SOLVED_STATE

        // 1. Validate 8 corners & corner twist parity (sum mod 3 == 0)
        val cornerPerm = mutableListOf<Int>()
        val seenCornerSlot = IntArray(8) { -1 }
        var twistSum = 0
        var allCornersOk = true

        for (i in 0 until 8) {
            val idxs = cornerFacelets[i]
            val cols = charArrayOf(canonical[idxs[0]], canonical[idxs[1]], canonical[idxs[2]])
            val ori = cols.indexOfFirst { it == 'U' || it == 'D' }
            var found = -1
            if (ori != -1) {
                val c0 = cols[ori]
                val c1 = cols[(ori + 1) % 3]
                val c2 = cols[(ori + 2) % 3]
                found = cornerRefs.indexOfFirst { it[0] == c0 && it[1] == c1 && it[2] == c2 }
            }
            if (found == -1 || seenCornerSlot[found] != -1) {
                allCornersOk = false
                faulty.addAll(idxs.toList())
                if (found != -1 && seenCornerSlot[found] != -1) {
                    faulty.addAll(cornerFacelets[seenCornerSlot[found]].toList())
                }
                issues.add(
                    ValidationIssue(
                        kind = ValidationIssueKind.INVALID_CORNER,
                        indices = idxs.toList(),
                        colors = idxs.map { facelets[it] }
                    )
                )
            } else {
                seenCornerSlot[found] = i
                cornerPerm.add(found)
                twistSum += ori
            }
        }
        val cornerOrientationValid = allCornersOk && (twistSum % 3 == 0)
        if (allCornersOk && twistSum % 3 != 0) {
            issues.add(ValidationIssue(ValidationIssueKind.CORNER_TWIST))
        }

        // 2. Validate 12 edges & edge flip parity (sum mod 2 == 0)
        val edgePerm = mutableListOf<Int>()
        val seenEdgeSlot = IntArray(12) { -1 }
        var flipSum = 0
        var allEdgesOk = true

        for (i in 0 until 12) {
            val idxs = edgeFacelets[i]
            val c0 = canonical[idxs[0]]
            val c1 = canonical[idxs[1]]
            var found = -1
            var flip = 0
            for (e in 0 until 12) {
                if (edgeRefs[e][0] == c0 && edgeRefs[e][1] == c1) {
                    found = e; flip = 0; break
                }
                if (edgeRefs[e][0] == c1 && edgeRefs[e][1] == c0) {
                    found = e; flip = 1; break
                }
            }
            if (found == -1 || seenEdgeSlot[found] != -1) {
                allEdgesOk = false
                faulty.addAll(idxs.toList())
                if (found != -1 && seenEdgeSlot[found] != -1) {
                    faulty.addAll(edgeFacelets[seenEdgeSlot[found]].toList())
                }
                issues.add(
                    ValidationIssue(
                        kind = ValidationIssueKind.INVALID_EDGE,
                        indices = idxs.toList(),
                        colors = idxs.map { facelets[it] }
                    )
                )
            } else {
                seenEdgeSlot[found] = i
                edgePerm.add(found)
                flipSum += flip
            }
        }
        val edgeOrientationValid = allEdgesOk && (flipSum % 2 == 0)
        if (allEdgesOk && flipSum % 2 != 0) {
            issues.add(ValidationIssue(ValidationIssueKind.EDGE_FLIP))
        }

        // 3. Validate global permutation parity
        val permutationParityValid = allCornersOk && allEdgesOk &&
            parity(cornerPerm) == parity(edgePerm)
        if (allCornersOk && allEdgesOk && !permutationParityValid) {
            issues.add(ValidationIssue(ValidationIssueKind.PERMUTATION_PARITY))
        }

        return ValidationReport(
            isValid = countsValid && centersValid && cornerOrientationValid &&
                edgeOrientationValid && permutationParityValid,
            isSolved = isSolved,
            countsValid = countsValid,
            centersValid = centersValid,
            cornerOrientationValid = cornerOrientationValid,
            edgeOrientationValid = edgeOrientationValid,
            permutationParityValid = permutationParityValid,
            colorCounts = counts,
            colorDeltas = deltas,
            faultyIndices = faulty,
            issues = issues,
            canonicalStateString = canonicalString
        )
    }

    private fun parity(perm: List<Int>): Int {
        var inversions = 0
        for (i in perm.indices) {
            for (j in i + 1 until perm.size) {
                if (perm[i] > perm[j]) inversions++
            }
        }
        return inversions % 2
    }

    private fun parityArray(perm: IntArray): Int {
        var inversions = 0
        for (i in perm.indices) {
            for (j in i + 1 until perm.size) {
                if (perm[i] > perm[j]) inversions++
            }
        }
        return inversions % 2
    }

    /**
     * Allocation-light validity check for 4096-orientation and 2-sticker swap searches.
     * Assumes facelets already has 9 of each color and 6 distinct centers.
     */
    private fun isValidFast(facelets: Array<CubeColor>, colorToChar: CharArray): Boolean {
        var seenCorners = 0
        var twistSum = 0
        val cornerPerm = IntArray(8)
        for (i in 0 until 8) {
            val idxs = cornerFacelets[i]
            val c0 = colorToChar[facelets[idxs[0]].ordinal]
            val c1 = colorToChar[facelets[idxs[1]].ordinal]
            val c2 = colorToChar[facelets[idxs[2]].ordinal]
            val ori: Int
            val a: Char
            val b: Char
            val d: Char
            if (c0 == 'U' || c0 == 'D') {
                ori = 0; a = c0; b = c1; d = c2
            } else if (c1 == 'U' || c1 == 'D') {
                ori = 1; a = c1; b = c2; d = c0
            } else if (c2 == 'U' || c2 == 'D') {
                ori = 2; a = c2; b = c0; d = c1
            } else {
                return false
            }

            var found = -1
            for (c in 0 until 8) {
                val ref = cornerRefs[c]
                if (ref[0] == a && ref[1] == b && ref[2] == d) {
                    found = c; break
                }
            }
            if (found == -1 || (seenCorners and (1 shl found)) != 0) return false
            seenCorners = seenCorners or (1 shl found)
            cornerPerm[i] = found
            twistSum += ori
        }
        if (twistSum % 3 != 0) return false

        var seenEdges = 0
        var flipSum = 0
        val edgePerm = IntArray(12)
        for (i in 0 until 12) {
            val idxs = edgeFacelets[i]
            val c0 = colorToChar[facelets[idxs[0]].ordinal]
            val c1 = colorToChar[facelets[idxs[1]].ordinal]
            var found = -1
            var flip = 0
            for (e in 0 until 12) {
                val ref = edgeRefs[e]
                if (ref[0] == c0 && ref[1] == c1) {
                    found = e; flip = 0; break
                }
                if (ref[0] == c1 && ref[1] == c0) {
                    found = e; flip = 1; break
                }
            }
            if (found == -1 || (seenEdges and (1 shl found)) != 0) return false
            seenEdges = seenEdges or (1 shl found)
            edgePerm[i] = found
            flipSum += flip
        }
        if (flipSum % 2 != 0) return false

        return parityArray(cornerPerm) == parityArray(edgePerm)
    }

    private fun buildColorToChar(facelets: List<CubeColor>): CharArray {
        val map = CharArray(CubeColor.entries.size) { 'U' }
        for (f in 0 until 6) {
            map[facelets[f * 9 + 4].ordinal] = AppConfig.STANDARD_CAPTURE_ORDER[f].code
        }
        return map
    }

    private fun search4096Rotations(
        baseFacelets: List<CubeColor>,
        mode: OrientationFixMode,
        allowZeroRotation: Boolean
    ): FaceRotationFix? {
        val colorToChar = buildColorToChar(baseFacelets)
        val preRotated = Array(6) { f ->
            val variants = Array(4) { Array(9) { CubeColor.WHITE } }
            for (i in 0 until 9) variants[0][i] = baseFacelets[f * 9 + i]
            val cwMap = intArrayOf(6, 3, 0, 7, 4, 1, 8, 5, 2)
            for (r in 1..3) {
                for (i in 0 until 9) variants[r][i] = variants[r - 1][cwMap[i]]
            }
            variants
        }

        val candidate = Array(54) { baseFacelets[it] }
        var best: FaceRotationFix? = null

        for (r0 in 0..3) {
            for (i in 0 until 9) candidate[i] = preRotated[0][r0][i]
            for (r1 in 0..3) {
                for (i in 0 until 9) candidate[9 + i] = preRotated[1][r1][i]
                for (r2 in 0..3) {
                    for (i in 0 until 9) candidate[18 + i] = preRotated[2][r2][i]
                    for (r3 in 0..3) {
                        for (i in 0 until 9) candidate[27 + i] = preRotated[3][r3][i]
                        for (r4 in 0..3) {
                            for (i in 0 until 9) candidate[36 + i] = preRotated[4][r4][i]
                            for (r5 in 0..3) {
                                val changed = (if (r0 > 0) 1 else 0) +
                                    (if (r1 > 0) 1 else 0) +
                                    (if (r2 > 0) 1 else 0) +
                                    (if (r3 > 0) 1 else 0) +
                                    (if (r4 > 0) 1 else 0) +
                                    (if (r5 > 0) 1 else 0)
                                if (!allowZeroRotation && changed == 0) continue
                                if (best != null && changed >= best.changedFaces) continue

                                for (i in 0 until 9) candidate[45 + i] = preRotated[5][r5][i]
                                if (isValidFast(candidate, colorToChar)) {
                                    best = FaceRotationFix(
                                        rotations = listOf(r0, r1, r2, r3, r4, r5),
                                        fixedFacelets = candidate.toList(),
                                        changedFaces = changed,
                                        mode = mode
                                    )
                                }
                            }
                        }
                    }
                }
            }
        }
        return best
    }

    /**
     * Checks (<5ms) if all 54 scanned colors are already right and an orientation issue occurred:
     * (1) 1+ faces rotated 90°/180°/270°, (2) opposite turn direction (R <-> L swapped),
     * or (3) camera horizontal mirror.
     */
    fun findValidFaceRotations(facelets: List<CubeColor>): FaceRotationFix? {
        val initial = validate(facelets)
        if (!initial.countsValid || !initial.centersValid || initial.isValid) return null

        // 1. Standard 4,096 per-face rotations
        search4096Rotations(facelets, OrientationFixMode.ROTATIONS, allowZeroRotation = false)?.let { return it }

        // 2. Opposite turn direction (R <-> L slots swapped)
        val swappedLR = buildList(54) {
            addAll(facelets.subList(0, 9))
            addAll(facelets.subList(36, 45))
            addAll(facelets.subList(18, 27))
            addAll(facelets.subList(27, 36))
            addAll(facelets.subList(9, 18))
            addAll(facelets.subList(45, 54))
        }
        search4096Rotations(swappedLR, OrientationFixMode.SWAP_LR, allowZeroRotation = true)?.let { return it }

        // 3. Horizontal mirror across all 6 faces
        val mirrorIdx = intArrayOf(2, 1, 0, 5, 4, 3, 8, 7, 6)
        val mirrored = buildList(54) {
            for (f in 0 until 6) {
                for (i in 0 until 9) add(facelets[f * 9 + mirrorIdx[i]])
            }
        }
        return search4096Rotations(mirrored, OrientationFixMode.MIRROR, allowZeroRotation = true)
    }

    /**
     * When exactly ONE color has +1 extra sticker and ONE color is missing -1 sticker,
     * pinpoints the exact single sticker whose recoloring makes the entire cube solvable.
     */
    fun findSingleStickerFixes(
        facelets: List<CubeColor>,
        maxResults: Int = 4
    ): List<SingleStickerFix> {
        val initial = validate(facelets)
        if (initial.isValid || !initial.centersValid || initial.countsValid) return emptyList()
        if (initial.colorDeltas.size != 2) return emptyList()

        val excess = initial.colorDeltas.entries.firstOrNull { it.value == 1 }?.key ?: return emptyList()
        val missing = initial.colorDeltas.entries.firstOrNull { it.value == -1 }?.key ?: return emptyList()

        val fixes = mutableListOf<SingleStickerFix>()
        val colorToChar = buildColorToChar(facelets)
        val candidate = Array(54) { facelets[it] }
        val confusable = isVisuallyConfusable(excess, missing)

        for (i in 0 until AppConfig.TOTAL_FACELETS) {
            if (i % 9 == AppConfig.CENTER_CELL_INDEX) continue
            if (facelets[i] != excess) continue

            candidate[i] = missing
            val valid = isValidFast(candidate, colorToChar)
            candidate[i] = excess

            if (valid) {
                val faceIdx = i / 9
                val local = i % 9
                fixes.add(
                    SingleStickerFix(
                        index = i,
                        face = AppConfig.STANDARD_CAPTURE_ORDER[faceIdx],
                        row = local / 3 + 1,
                        col = local % 3 + 1,
                        fromColor = excess,
                        toColor = missing,
                        score = (if (confusable) 50 else 10) + (if (local % 2 == 0) 5 else 0)
                    )
                )
            }
        }
        return fixes.sortedWith(compareByDescending<SingleStickerFix> { it.score }.thenBy { it.index }).take(maxResults)
    }

    /**
     * When all 9/9 color counts are valid yet parity/twist/flip fails, finds the top
     * 2-sticker swaps that make the cube mathematically solvable.
     */
    fun findClosestStickerSwapFixes(
        facelets: List<CubeColor>,
        maxResults: Int = 4
    ): List<StickerSwapSuggestion> {
        val initial = validate(facelets)
        if (!initial.countsValid || !initial.centersValid || initial.isValid) return emptyList()

        val suggestions = mutableListOf<StickerSwapSuggestion>()
        val colorToChar = buildColorToChar(facelets)
        val candidate = Array(54) { facelets[it] }

        for (i in 0 until AppConfig.TOTAL_FACELETS) {
            if (i % 9 == AppConfig.CENTER_CELL_INDEX) continue
            for (j in i + 1 until AppConfig.TOTAL_FACELETS) {
                if (j % 9 == AppConfig.CENTER_CELL_INDEX) continue
                val colorA = facelets[i]
                val colorB = facelets[j]
                if (colorA == colorB) continue

                candidate[i] = colorB
                candidate[j] = colorA
                val valid = isValidFast(candidate, colorToChar)
                candidate[i] = colorA
                candidate[j] = colorB

                if (valid) {
                    val faceIdxA = i / 9
                    val faceIdxB = j / 9
                    val localA = i % 9
                    val localB = j % 9
                    val sameFace = faceIdxA == faceIdxB
                    val confusable = isVisuallyConfusable(colorA, colorB)
                    var score = 0
                    if (sameFace) score += 100
                    if (confusable) score += 40
                    if (i in initial.faultyIndices || j in initial.faultyIndices) score += 30

                    suggestions.add(
                        StickerSwapSuggestion(
                            indexA = i,
                            indexB = j,
                            faceA = AppConfig.STANDARD_CAPTURE_ORDER[faceIdxA],
                            rowA = localA / 3 + 1,
                            colA = localA % 3 + 1,
                            colorA = colorA,
                            faceB = AppConfig.STANDARD_CAPTURE_ORDER[faceIdxB],
                            rowB = localB / 3 + 1,
                            colB = localB % 3 + 1,
                            colorB = colorB,
                            sameFace = sameFace,
                            score = score
                        )
                    )
                }
            }
        }

        return suggestions
            .sortedWith(compareByDescending<StickerSwapSuggestion> { it.score }.thenBy { it.indexA })
            .take(maxResults)
    }

    private fun isVisuallyConfusable(a: CubeColor, b: CubeColor): Boolean {
        val pair = setOf(a, b)
        return pair == setOf(CubeColor.RED, CubeColor.ORANGE) ||
            pair == setOf(CubeColor.WHITE, CubeColor.YELLOW) ||
            pair == setOf(CubeColor.GREEN, CubeColor.BLUE)
    }

    companion object {
        const val SOLVED_STATE =
            "UUUUUUUUURRRRRRRRRFFFFFFFFFDDDDDDDDDLLLLLLLLLBBBBBBBBB"
    }
}
