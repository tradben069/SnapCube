package com.cubix.solver.domain.solver

import com.cubix.solver.config.AppConfig
import com.cubix.solver.domain.model.CubeColor
import com.cubix.solver.domain.model.ValidationReport

/**
 * Verifies full group-theoretic solvability of a 54-facelet Rubik's Cube configuration.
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

    fun validate(facelets: List<CubeColor>): ValidationReport {
        val counts = CubeColor.entries.associateWith { color ->
            facelets.count { it == color }
        }
        val countsValid = facelets.size == AppConfig.TOTAL_FACELETS &&
            counts.values.all { it == AppConfig.FACELETS_PER_FACE }

        val centerColors = AppConfig.STANDARD_CAPTURE_ORDER.indices.map { idx ->
            facelets[idx * AppConfig.FACELETS_PER_FACE + AppConfig.CENTER_CELL_INDEX]
        }
        val centersValid = centerColors.toSet().size == AppConfig.FACE_COUNT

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
        val cornerPerm = IntArray(8)
        val seenCorners = BooleanArray(8)
        var twistSum = 0
        var cornersOk = true

        for (i in 0 until 8) {
            val cols = charArrayOf(
                canonical[cornerFacelets[i][0]],
                canonical[cornerFacelets[i][1]],
                canonical[cornerFacelets[i][2]]
            )
            val ori = cols.indexOfFirst { it == 'U' || it == 'D' }
            if (ori == -1) {
                cornersOk = false
                break
            }
            val c0 = cols[ori]
            val c1 = cols[(ori + 1) % 3]
            val c2 = cols[(ori + 2) % 3]
            val found = cornerRefs.indexOfFirst { it[0] == c0 && it[1] == c1 && it[2] == c2 }
            if (found == -1 || seenCorners[found]) {
                cornersOk = false
                break
            }
            seenCorners[found] = true
            cornerPerm[i] = found
            twistSum += ori
        }
        val cornerOrientationValid = cornersOk && (twistSum % 3 == 0)

        // 2. Validate 12 edges & edge flip parity (sum mod 2 == 0)
        val edgePerm = IntArray(12)
        val seenEdges = BooleanArray(12)
        var flipSum = 0
        var edgesOk = true

        for (i in 0 until 12) {
            val c0 = canonical[edgeFacelets[i][0]]
            val c1 = canonical[edgeFacelets[i][1]]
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
                edgesOk = false
                break
            }
            seenEdges[found] = true
            edgePerm[i] = found
            flipSum += flip
        }
        val edgeOrientationValid = edgesOk && (flipSum % 2 == 0)

        // 3. Validate permutation parity (corner parity == edge parity)
        val permutationParityValid = cornersOk && edgesOk &&
            parity(cornerPerm) == parity(edgePerm)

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
            canonicalStateString = canonicalString
        )
    }

    private fun parity(perm: IntArray): Int {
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
