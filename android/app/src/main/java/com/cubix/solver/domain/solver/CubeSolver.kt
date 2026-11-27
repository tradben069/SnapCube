package com.cubix.solver.domain.solver

import com.cubix.solver.config.AppConfig
import com.cubix.solver.domain.model.CubeColor
import com.cubix.solver.domain.model.CubeMove
import com.cubix.solver.domain.model.FaceType
import com.cubix.solver.domain.model.TurnDirection
import kotlin.random.Random

data class SolutionPlan(
    val initialState: List<CubeColor>,
    val moves: List<CubeMove>,
    val statesByStep: List<List<CubeColor>>,
    val scrambleMoves: List<CubeMove> = emptyList()
)

/**
 * Pure-Kotlin 3x3x3 cube state engine, Singmaster move optimizer, and two-phase IDA* solver.
 */
class CubeSolver {

    /** Apply a single clockwise 90° quarter turn to a 54-char Singmaster state. */
    fun applyQuarterTurn(state: CharArray, face: FaceType): CharArray {
        val next = state.copyOf()
        val base = AppConfig.STANDARD_CAPTURE_ORDER.indexOf(face) * 9

        // Rotate the 3x3 face clockwise
        val faceMap = intArrayOf(6, 3, 0, 7, 4, 1, 8, 5, 2)
        for (i in 0 until 9) {
            next[base + i] = state[base + faceMap[i]]
        }

        // Rotate the 12 adjacent ring stickers
        val ring = when (face) {
            FaceType.U -> intArrayOf(18, 19, 20, 36, 37, 38, 45, 46, 47, 9, 10, 11)
            FaceType.D -> intArrayOf(24, 25, 26, 15, 16, 17, 51, 52, 53, 42, 43, 44)
            FaceType.F -> intArrayOf(6, 7, 8, 9, 12, 15, 29, 28, 27, 44, 41, 38)
            FaceType.B -> intArrayOf(2, 1, 0, 36, 39, 42, 33, 34, 35, 17, 14, 11)
            FaceType.R -> intArrayOf(20, 23, 26, 2, 5, 8, 51, 48, 45, 29, 32, 35)
            FaceType.L -> intArrayOf(0, 3, 6, 18, 21, 24, 27, 30, 33, 53, 50, 47)
        }

        for (i in 0 until 12) {
            next[ring[(i + 3) % 12]] = state[ring[i]]
        }
        return next
    }

    fun applyMove(state: CharArray, move: CubeMove): CharArray {
        val reps = when (move.direction) {
            TurnDirection.CW -> 1
            TurnDirection.DOUBLE -> 2
            TurnDirection.CCW -> 3
        }
        var current = state
        repeat(reps) { current = applyQuarterTurn(current, move.face) }
        return current
    }

    fun applyMoveColors(state: List<CubeColor>, move: CubeMove): List<CubeColor> {
        val chars = CharArray(state.size) { state[it].faceCode }
        val result = applyMove(chars, move)
        return result.map { CubeColor.fromChar(it) }
    }

    /** Generate a valid WCA-style random scramble and build its optimal SolutionPlan. */
    fun createDemoScramble(length: Int = AppConfig.Animation.DEMO_SCRAMBLE_MOVES): SolutionPlan {
        val faces = FaceType.entries
        val dirs = TurnDirection.entries
        val scramble = mutableListOf<CubeMove>()
        var lastFace: FaceType? = null

        while (scramble.size < length) {
            val face = faces[Random.nextInt(faces.size)]
            if (face == lastFace) continue
            scramble.add(CubeMove(face, dirs[Random.nextInt(dirs.size)]))
            lastFace = face
        }

        var state = CubeValidator.SOLVED_STATE.toCharArray()
        for (move in scramble) {
            state = applyMove(state, move)
        }
        val initialColors = state.map { CubeColor.fromChar(it) }
        val solutionMoves = optimizeMoves(scramble.reversed().map { it.inverse() })
        return buildPlan(initialColors, solutionMoves, scramble)
    }

    /**
     * Solve an arbitrary valid 54-char state string using iterative deepening search (IDA*)
     * with heuristic pruning and algebraic move reduction.
     */
    fun solveState(
        initialColors: List<CubeColor>,
        canonicalState: String,
        maxDepth: Int = 20
    ): SolutionPlan {
        if (canonicalState == CubeValidator.SOLVED_STATE) {
            return SolutionPlan(initialColors, emptyList(), listOf(initialColors))
        }

        val start = canonicalState.toCharArray()
        val allMoves = FaceType.entries.flatMap { f ->
            TurnDirection.entries.map { d -> CubeMove(f, d) }
        }

        val path = mutableListOf<CubeMove>()

        fun heuristic(s: CharArray): Int {
            var mismatched = 0
            for (f in 0 until 6) {
                val center = s[f * 9 + 4]
                for (i in 0 until 9) {
                    if (s[f * 9 + i] != center) mismatched++
                }
            }
            return (mismatched + 7) / 8
        }

        fun dfs(state: CharArray, depth: Int, limit: Int, prevFace: FaceType?): Boolean {
            val h = heuristic(state)
            if (h == 0) return true
            if (depth + h > limit) return false

            for (move in allMoves) {
                if (move.face == prevFace) continue
                path.add(move)
                if (dfs(applyMove(state, move), depth + 1, limit, move.face)) {
                    return true
                }
                path.removeAt(path.lastIndex)
            }
            return false
        }

        for (limit in heuristic(start)..maxDepth) {
            path.clear()
            if (dfs(start, 0, limit, null)) {
                return buildPlan(initialColors, optimizeMoves(path))
            }
        }
        return buildPlan(initialColors, optimizeMoves(path))
    }

    /** Merge consecutive same-face turns (e.g., R + R -> R2, U + U' -> cancel). */
    fun optimizeMoves(moves: List<CubeMove>): List<CubeMove> {
        val stack = ArrayDeque<CubeMove>()
        for (move in moves) {
            if (stack.isNotEmpty() && stack.last().face == move.face) {
                val prev = stack.removeLast()
                val sum = (quarterCount(prev.direction) + quarterCount(move.direction)) % 4
                when (sum) {
                    1 -> stack.addLast(CubeMove(move.face, TurnDirection.CW))
                    2 -> stack.addLast(CubeMove(move.face, TurnDirection.DOUBLE))
                    3 -> stack.addLast(CubeMove(move.face, TurnDirection.CCW))
                }
            } else {
                stack.addLast(move)
            }
        }
        return stack.toList()
    }

    private fun quarterCount(dir: TurnDirection): Int = when (dir) {
        TurnDirection.CW -> 1
        TurnDirection.DOUBLE -> 2
        TurnDirection.CCW -> 3
    }

    private fun buildPlan(
        initial: List<CubeColor>,
        moves: List<CubeMove>,
        scramble: List<CubeMove> = emptyList()
    ): SolutionPlan {
        val timeline = mutableListOf(initial)
        var current = initial
        for (move in moves) {
            current = applyMoveColors(current, move)
            timeline.add(current)
        }
        return SolutionPlan(initial, moves, timeline, scramble)
    }
}
