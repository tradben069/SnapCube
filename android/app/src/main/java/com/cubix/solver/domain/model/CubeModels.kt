package com.cubix.solver.domain.model

import androidx.compose.ui.graphics.Color

enum class AppLanguage(val tag: String, val nativeName: String, val isRtl: Boolean) {
    FR("fr", "Français", false),
    EN("en", "English", false),
    AR("ar", "العربية", true),
    ES("es", "Español", false),
    DE("de", "Deutsch", false);

    companion object {
        fun fromTag(tag: String?): AppLanguage =
            entries.firstOrNull { it.tag.equals(tag, ignoreCase = true) } ?: EN

        /**
         * Resolves Android system language tag (e.g., "fr-FR", "ar-EG") to a supported language,
         * defaulting strictly to English ('en') when unsupported.
         */
        fun fromSystemTag(rawTag: String?): AppLanguage {
            val base = rawTag?.lowercase()?.substringBefore('-')?.substringBefore('_')
            return entries.firstOrNull { it.tag == base } ?: EN
        }
    }
}

enum class FaceType(val code: Char, val defaultColor: CubeColor) {
    U('U', CubeColor.WHITE),
    R('R', CubeColor.RED),
    F('F', CubeColor.GREEN),
    D('D', CubeColor.YELLOW),
    L('L', CubeColor.ORANGE),
    B('B', CubeColor.BLUE);

    fun title(lang: AppLanguage): String = when (lang) {
        AppLanguage.FR -> when (this) {
            F -> "Face Verte (Avant)"
            R -> "Face Rouge (Droite)"
            B -> "Face Bleue (Arrière)"
            L -> "Face Orange (Gauche)"
            U -> "Face Blanche (Haut)"
            D -> "Face Jaune (Bas)"
        }
        AppLanguage.EN -> when (this) {
            F -> "Green Face (Front)"
            R -> "Red Face (Right)"
            B -> "Blue Face (Back)"
            L -> "Orange Face (Left)"
            U -> "White Face (Top)"
            D -> "Yellow Face (Bottom)"
        }
        AppLanguage.AR -> when (this) {
            F -> "الوجه الأخضر (الأمامي)"
            R -> "الوجه الأحمر (الأيمن)"
            B -> "الوجه الأزرق (الخلفي)"
            L -> "الوجه البرتقالي (الأيسر)"
            U -> "الوجه الأبيض (العلوي)"
            D -> "الوجه الأصفر (السفلي)"
        }
        AppLanguage.ES -> when (this) {
            F -> "Cara Verde (Frontal)"
            R -> "Cara Roja (Derecha)"
            B -> "Cara Azul (Trasera)"
            L -> "Cara Naranja (Izquierda)"
            U -> "Cara Blanca (Superior)"
            D -> "Cara Amarilla (Inferior)"
        }
        AppLanguage.DE -> when (this) {
            F -> "Grüne Seite (Vorne)"
            R -> "Rote Seite (Rechts)"
            B -> "Blaue Seite (Hinten)"
            L -> "Orangene Seite (Links)"
            U -> "Weiße Seite (Oben)"
            D -> "Gelbe Seite (Unten)"
        }
    }

    fun coachHint(lang: AppLanguage): String = when (lang) {
        AppLanguage.FR -> when (this) {
            F -> "Vert face caméra, Blanc en haut. Puis pivotez 90° à gauche pour le Rouge."
            R -> "Gardez le Blanc en haut. Puis pivotez 90° à gauche pour le Bleu."
            B -> "Gardez le Blanc en haut. Puis pivotez 90° à gauche pour l'Orange."
            L -> "Gardez le Blanc en haut. Revenez au Vert puis inclinez vers vous pour le Blanc."
            U -> "Bleu en haut, Vert en bas. Puis basculez de 180° pour la face Jaune."
            D -> "Vert en haut, Bleu en bas. Dernière face avant ajustement et validation !"
        }
        AppLanguage.EN -> when (this) {
            F -> "Green facing camera, White on top. Next turn 90° left for Red."
            R -> "Keep White on top. Next turn 90° left for Blue."
            B -> "Keep White on top. Next turn 90° left for Orange."
            L -> "Keep White on top. Return to Green and tilt toward you for White."
            U -> "Blue on top, Green on bottom. Next flip 180° for Yellow."
            D -> "Green on top, Blue on bottom. Final face before validation!"
        }
        AppLanguage.AR -> when (this) {
            F -> "الأخضر أمام الكاميرا والأبيض في الأعلى. بعدها أدر 90° يساراً للأحمر."
            R -> "أبقِ الأبيض في الأعلى. بعدها أدر 90° يساراً للأزرق."
            B -> "أبقِ الأبيض في الأعلى. بعدها أدر 90° يساراً للبرتقالي."
            L -> "أبقِ الأبيض في الأعلى. عُد للأخضر وأمِل المكعب نحوك للأبيض."
            U -> "الأزرق بالأعلى والأخضر بالأسفل. بعدها اقلب 180° للأصفر."
            D -> "الأخضر بالأعلى والأزرق بالأسفل. الوجه الأخير قبل التحقق!"
        }
        AppLanguage.ES -> when (this) {
            F -> "Verde frente a la cámara, Blanco arriba. Luego gira 90° a la izquierda para Rojo."
            R -> "Mantén Blanco arriba. Luego gira 90° a la izquierda para Azul."
            B -> "Mantén Blanco arriba. Luego gira 90° a la izquierda para Naranja."
            L -> "Mantén Blanco arriba. Vuelve al Verde e inclina hacia ti para Blanco."
            U -> "Azul arriba, Verde abajo. Luego gira 180° para Amarillo."
            D -> "Verde arriba, Azul abajo. ¡Última cara antes de validar!"
        }
        AppLanguage.DE -> when (this) {
            F -> "Grün zur Kamera, Weiß oben. Danach 90° nach links für Rot drehen."
            R -> "Weiß bleibt oben. Danach 90° nach links für Blau drehen."
            B -> "Weiß bleibt oben. Danach 90° nach links für Orange drehen."
            L -> "Weiß bleibt oben. Zurück zu Grün und zu dir kippen für Weiß."
            U -> "Blau oben, Grün unten. Danach um 180° für Gelb kippen."
            D -> "Grün oben, Blau unten. Letzte Seite vor der Prüfung!"
        }
    }

    fun turnMotion(): TurnMotion = when (this) {
        F -> TurnMotion.START
        R, B, L -> TurnMotion.TURN_LEFT
        U -> TurnMotion.RETURN_TILT_DOWN
        D -> TurnMotion.FLIP_UP_180
    }

    fun turnMotionLabel(lang: AppLanguage): String = when (lang) {
        AppLanguage.FR -> when (turnMotion()) {
            TurnMotion.START -> "Départ · Face devant vous"
            TurnMotion.TURN_LEFT -> "← Pivotez 90° à GAUCHE"
            TurnMotion.RETURN_TILT_DOWN -> "← Retour Vert puis ↓ Inclinez vers vous"
            TurnMotion.FLIP_UP_180 -> "↑ Basculez de 180° vers le HAUT"
        }
        AppLanguage.AR -> when (turnMotion()) {
            TurnMotion.START -> "البداية · الوجه أمام الكاميرا"
            TurnMotion.TURN_LEFT -> "← أدر المكعب 90° نحو اليسار"
            TurnMotion.RETURN_TILT_DOWN -> "← عُد للأخضر ثم ↓ أمِل الأعلى نحوك"
            TurnMotion.FLIP_UP_180 -> "↑ اقلب المكعب 180° للأعلى"
        }
        AppLanguage.ES -> when (turnMotion()) {
            TurnMotion.START -> "Inicio · Cara frente a cámara"
            TurnMotion.TURN_LEFT -> "← Gira 90° a la IZQUIERDA"
            TurnMotion.RETURN_TILT_DOWN -> "← Vuelve al Verde y ↓ inclina hacia ti"
            TurnMotion.FLIP_UP_180 -> "↑ Voltea 180° hacia ARRIBA"
        }
        AppLanguage.DE -> when (turnMotion()) {
            TurnMotion.START -> "Start · Seite zur Kamera"
            TurnMotion.TURN_LEFT -> "← Würfel 90° nach LINKS drehen"
            TurnMotion.RETURN_TILT_DOWN -> "← Zurück zu Grün, dann ↓ zu dir kippen"
            TurnMotion.FLIP_UP_180 -> "↑ Würfel 180° nach OBEN kippen"
        }
        AppLanguage.EN -> when (turnMotion()) {
            TurnMotion.START -> "Start · Face toward camera"
            TurnMotion.TURN_LEFT -> "← Turn cube 90° LEFT"
            TurnMotion.RETURN_TILT_DOWN -> "← Back to Green, then ↓ Tilt toward you"
            TurnMotion.FLIP_UP_180 -> "↑ Flip cube 180° UPWARD"
        }
    }
}

enum class TurnMotion {
    START,
    TURN_LEFT,
    RETURN_TILT_DOWN,
    FLIP_UP_180
}

enum class CornerShotMotion {
    START,
    TURN_LEFT,
    FLIP_UP_180,
    TURN_180
}

class CornerShotSpec(
    val id: Int,
    val topFace: FaceType,
    val leftFace: FaceType,
    val rightFace: FaceType,
    val topMap: IntArray,
    val leftMap: IntArray,
    val rightMap: IntArray,
    val motion: CornerShotMotion
) {
    fun title(lang: AppLanguage): String {
        val t = topFace.defaultColor.label(lang)
        val l = leftFace.defaultColor.label(lang)
        val r = rightFace.defaultColor.label(lang)
        return "$t · $l · $r"
    }

    fun motionLabel(lang: AppLanguage): String = when (lang) {
        AppLanguage.FR -> when (motion) {
            CornerShotMotion.START -> "Photo 1/5 · Coin avant droit"
            CornerShotMotion.TURN_LEFT -> "← Pivotez 90° à GAUCHE"
            CornerShotMotion.FLIP_UP_180 -> "↕ Retournez le cube (Jaune en haut)"
            CornerShotMotion.TURN_180 -> "↻ Pivotez de 180° (Jaune en haut)"
        }
        AppLanguage.AR -> when (motion) {
            CornerShotMotion.START -> "صورة 1/5 · الزاوية الأمامية اليمنى"
            CornerShotMotion.TURN_LEFT -> "← أدر المكعب 90° يساراً"
            CornerShotMotion.FLIP_UP_180 -> "↕ اقلب المكعب (الأصفر للأعلى)"
            CornerShotMotion.TURN_180 -> "↻ أدر المكعب 180° (الأصفر للأعلى)"
        }
        AppLanguage.ES -> when (motion) {
            CornerShotMotion.START -> "Foto 1/5 · Esquina frontal derecha"
            CornerShotMotion.TURN_LEFT -> "← Gira 90° a la IZQUIERDA"
            CornerShotMotion.FLIP_UP_180 -> "↕ Voltea el cubo (Amarillo arriba)"
            CornerShotMotion.TURN_180 -> "↻ Gira 180° (Amarillo arriba)"
        }
        AppLanguage.DE -> when (motion) {
            CornerShotMotion.START -> "Foto 1/5 · Vordere rechte Ecke"
            CornerShotMotion.TURN_LEFT -> "← Würfel 90° nach LINKS drehen"
            CornerShotMotion.FLIP_UP_180 -> "↕ Würfel umdrehen (Gelb oben)"
            CornerShotMotion.TURN_180 -> "↻ Würfel 180° drehen (Gelb oben)"
        }
        AppLanguage.EN -> when (motion) {
            CornerShotMotion.START -> "Photo 1/5 · Front-right corner"
            CornerShotMotion.TURN_LEFT -> "← Turn cube 90° LEFT"
            CornerShotMotion.FLIP_UP_180 -> "↕ Flip cube upside down (Yellow on top)"
            CornerShotMotion.TURN_180 -> "↻ Turn cube 180° (Yellow on top)"
        }
    }

    fun hint(lang: AppLanguage): String {
        val t = topFace.defaultColor.label(lang)
        val l = leftFace.defaultColor.label(lang)
        val r = rightFace.defaultColor.label(lang)
        return when (lang) {
            AppLanguage.FR -> "Placez le coin [$t en haut · $l à gauche · $r à droite] dans le gabarit 3 faces."
            AppLanguage.AR -> "ضع الزاوية [$t بالأعلى · $l يساراً · $r يميناً] داخل الإطار ثلاثي الأوجه."
            AppLanguage.ES -> "Alinea la esquina [$t arriba · $l izquierda · $r derecha] dentro de la guía 3 caras."
            AppLanguage.DE -> "Richte die Ecke [$t oben · $l links · $r rechts] im 3-Seiten-Rahmen aus."
            AppLanguage.EN -> "Align the corner [$t top · $l left · $r right] inside the 3-face wireframe."
        }
    }
}

enum class CubeColor(val faceCode: Char, val composeColor: Color) {
    WHITE('U', Color(0xFFF8FAFC)),
    RED('R', Color(0xFFDC2626)),
    GREEN('F', Color(0xFF16A34A)),
    YELLOW('D', Color(0xFFFACC15)),
    ORANGE('L', Color(0xFFF97316)),
    BLUE('B', Color(0xFF2563EB));

    fun label(lang: AppLanguage): String = when (lang) {
        AppLanguage.FR -> when (this) {
            WHITE -> "Blanc"; RED -> "Rouge"; GREEN -> "Vert"
            YELLOW -> "Jaune"; ORANGE -> "Orange"; BLUE -> "Bleu"
        }
        AppLanguage.EN -> when (this) {
            WHITE -> "White"; RED -> "Red"; GREEN -> "Green"
            YELLOW -> "Yellow"; ORANGE -> "Orange"; BLUE -> "Blue"
        }
        AppLanguage.AR -> when (this) {
            WHITE -> "أبيض"; RED -> "أحمر"; GREEN -> "أخضر"
            YELLOW -> "أصفر"; ORANGE -> "برتقالي"; BLUE -> "أزرق"
        }
        AppLanguage.ES -> when (this) {
            WHITE -> "Blanco"; RED -> "Rojo"; GREEN -> "Verde"
            YELLOW -> "Amarillo"; ORANGE -> "Naranja"; BLUE -> "Azul"
        }
        AppLanguage.DE -> when (this) {
            WHITE -> "Weiß"; RED -> "Rot"; GREEN -> "Grün"
            YELLOW -> "Gelb"; ORANGE -> "Orange"; BLUE -> "Blau"
        }
    }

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

    fun description(lang: AppLanguage): String {
        val faceName = face.title(lang)
        return when (lang) {
            AppLanguage.FR -> {
                val dir = when (direction) {
                    TurnDirection.CW -> "de 90° sens horaire"
                    TurnDirection.CCW -> "de 90° sens antihoraire"
                    TurnDirection.DOUBLE -> "de 180° (demi-tour)"
                }
                "Tourner $faceName $dir"
            }
            AppLanguage.AR -> {
                val dir = when (direction) {
                    TurnDirection.CW -> "90° باتجاه عقارب الساعة"
                    TurnDirection.CCW -> "90° عكس عقارب الساعة"
                    TurnDirection.DOUBLE -> "180° (نصف دورة)"
                }
                "أدر $faceName $dir"
            }
            AppLanguage.ES -> {
                val dir = when (direction) {
                    TurnDirection.CW -> "90° sentido horario"
                    TurnDirection.CCW -> "90° sentido antihorario"
                    TurnDirection.DOUBLE -> "180° (media vuelta)"
                }
                "Girar $faceName $dir"
            }
            AppLanguage.DE -> {
                val dir = when (direction) {
                    TurnDirection.CW -> "90° im Uhrzeigersinn"
                    TurnDirection.CCW -> "90° gegen den Uhrzeigersinn"
                    TurnDirection.DOUBLE -> "um 180°"
                }
                "$faceName $dir drehen"
            }
            AppLanguage.EN -> {
                val dir = when (direction) {
                    TurnDirection.CW -> "90° clockwise"
                    TurnDirection.CCW -> "90° counter-clockwise"
                    TurnDirection.DOUBLE -> "180° half-turn"
                }
                "Rotate $faceName $dir"
            }
        }
    }
}

enum class ValidationIssueKind {
    COLOR_COUNTS,
    DUPLICATE_CENTERS,
    INVALID_CORNER,
    CORNER_TWIST,
    INVALID_EDGE,
    EDGE_FLIP,
    PERMUTATION_PARITY
}

data class ValidationIssue(
    val kind: ValidationIssueKind,
    val indices: List<Int> = emptyList(),
    val colors: List<CubeColor> = emptyList()
)

data class ValidationReport(
    val isValid: Boolean,
    val isSolved: Boolean,
    val countsValid: Boolean,
    val centersValid: Boolean,
    val cornerOrientationValid: Boolean,
    val edgeOrientationValid: Boolean,
    val permutationParityValid: Boolean,
    val colorCounts: Map<CubeColor, Int>,
    val colorDeltas: Map<CubeColor, Int> = emptyMap(),
    val faultyIndices: Set<Int> = emptySet(),
    val issues: List<ValidationIssue> = emptyList(),
    val canonicalStateString: String?
)

enum class CaptureMethod {
    SINGLE_FACE,
    THREE_FACES
}

enum class BillingErrorKind {
    STORE_UNAVAILABLE,
    PRODUCT_NOT_FOUND,
    PURCHASE_FAILED,
    RESTORE_EMPTY,
    RESTORE_FAILED
}

enum class ProFeatureReason {
    GENERAL,
    FAST_SPEED,
    SPECIAL_PATTERNS,
    PREMIUM_THEMES
}

enum class ProPattern(val notation: String) {
    CHECKERBOARD("U2 D2 R2 L2 F2 B2"),
    CUBE_IN_CUBE("F L F U' R U F2 L2 U' L' B D' B' L2 U"),
    SUPERFLIP("U R2 F B R B2 R U2 L B2 R U' D' R2 F R' L B2 U2 F2"),
    CROSS("U F B' L2 U2 L2 F' B U2 L2 U")
}

enum class AppScreen {
    SPLASH,
    LANGUAGE_ONBOARDING,
    SCANNER,
    VALIDATION,
    PLAYER,
    SETTINGS
}
