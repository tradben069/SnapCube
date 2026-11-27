package com.cubix.solver.domain.solver

import com.cubix.solver.config.AppConfig
import com.cubix.solver.domain.model.CubeColor
import com.cubix.solver.domain.model.ValidationIssue
import com.cubix.solver.domain.model.ValidationIssueKind
import com.cubix.solver.domain.model.ValidationReport

/**
 * Verifies full group-theoretic solvability and pinpoints the exact stickers
 * or parity rules that need correction.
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
        val seenCorners = BooleanArray(8)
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
            if (found == -1 || seenCorners[found]) {
                allCornersOk = false
                faulty.addAll(idxs.toList())
                issues.add(
                    ValidationIssue(
                        kind = ValidationIssueKind.INVALID_CORNER,
                        indices = idxs.toList(),
                        colors = idxs.map { facelets[it] }
                    )
                )
            } else {
                seenCorners[found] = true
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
        val seenEdges = BooleanArray(12)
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
            if (found == -1 || seenEdges[found]) {
                allEdgesOk = false
                faulty.addAll(idxs.toList())
                issues.add(
                    ValidationIssue(
                        kind = ValidationIssueKind.INVALID_EDGE,
                        indices = idxs.toList(),
                        colors = idxs.map { facelets[it] }
                    )
                )
            } else {
                seenEdges[found] = true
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

    companion object {
        const val SOLVED_STATE =
            "UUUUUUUUURRRRRRRRRFFFFFFFFFDDDDDDDDDLLLLLLLLLBBBBBBBBB"
    }
}
