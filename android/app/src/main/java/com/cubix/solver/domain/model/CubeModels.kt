package com.cubix.solver.domain.model

import androidx.compose.ui.graphics.Color

enum class FaceType(val code: Char, val defaultColor: CubeColor) {
    U('U', CubeColor.WHITE),
    R('R', CubeColor.RED),
    F('F', CubeColor.GREEN),
    D('D', CubeColor.YELLOW),
    L('L', CubeColor.ORANGE),
    B('B', CubeColor.BLUE)
}

enum class CubeColor(val faceCode: Char, val composeColor: Color) {
    WHITE('U', Color(0xFFF8FAFC)),
    RED('R', Color(0xFFDC2626)),
    GREEN('F', Color(0xFF16A34A)),
    YELLOW('D', Color(0xFFFACC15)),
    ORANGE('L', Color(0xFFF97316)),
    BLUE('B', Color(0xFF2563EB));

    companion object {
        fun fromChar(c: Char): CubeColor = entries.firstOrNull { it.faceCode == c } ?: WHITE
    }
}

enum class TurnDirection(val suffix: String, val degrees: Float) {
    CW("", 90f),
    CCW("'", -90f),
    DOUBLE("2", 180f)
}

data class CubeMove(
    val face: FaceType,
    val direction: TurnDirection
) {
    val notation: String get() = "${face.code}${direction.suffix}"

    fun inverse(): CubeMove = when (direction) {
        TurnDirection.CW -> CubeMove(face, TurnDirection.CCW)
        TurnDirection.CCW -> CubeMove(face, TurnDirection.CW)
        TurnDirection.DOUBLE -> this
    }

    fun description(isFrench: Boolean): String {
        val faceName = if (isFrench) {
            when (face) {
                FaceType.U -> "Haut (U)"
                FaceType.R -> "Droite (R)"
                FaceType.F -> "Avant (F)"
                FaceType.D -> "Bas (D)"
                FaceType.L -> "Gauche (L)"
                FaceType.B -> "Arrière (B)"
            }
        } else {
            when (face) {
                FaceType.U -> "Up (U)"
                FaceType.R -> "Right (R)"
                FaceType.F -> "Front (F)"
                FaceType.D -> "Down (D)"
                FaceType.L -> "Left (L)"
                FaceType.B -> "Back (B)"
            }
        }
        val turnDesc = if (isFrench) {
            when (direction) {
                TurnDirection.CW -> "de 90° sens horaire"
                TurnDirection.CCW -> "de 90° sens antihoraire"
                TurnDirection.DOUBLE -> "de 180° (demi-tour)"
            }
        } else {
            when (direction) {
                TurnDirection.CW -> "90° clockwise"
                TurnDirection.CCW -> "90° counter-clockwise"
                TurnDirection.DOUBLE -> "180° half-turn"
            }
        }
        return if (isFrench) "Tourner la face $faceName $turnDesc"
        else "Rotate $faceName face $turnDesc"
    }
}

data class ValidationReport(
    val isValid: Boolean,
    val isSolved: Boolean,
    val countsValid: Boolean,
    val centersValid: Boolean,
    val cornerOrientationValid: Boolean,
    val edgeOrientationValid: Boolean,
    val permutationParityValid: Boolean,
    val colorCounts: Map<CubeColor, Int>,
    val canonicalStateString: String?
)

enum class AppScreen {
    SCANNER,
    VALIDATION,
    PLAYER
}
