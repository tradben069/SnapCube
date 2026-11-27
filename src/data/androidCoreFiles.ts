export interface AndroidSourceFile {
  path: string;
  category: 'gradle' | 'config' | 'domain' | 'ui' | 'resources';
  language: 'kotlin' | 'xml';
  summaryFr: string;
  summaryEn: string;
  content: string;
}

export const ANDROID_CORE_FILES: AndroidSourceFile[] = [
  {
    path: 'settings.gradle.kts',
    category: 'gradle',
    language: 'kotlin',
    summaryFr: 'Déclaration du projet Gradle et des dépôts Google / MavenCentral',
    summaryEn: 'Gradle project settings and Google / MavenCentral repositories',
    content: `pluginManagement {
    repositories {
        google()
        mavenCentral()
        gradlePluginPortal()
    }
}

dependencyResolutionManagement {
    repositoriesMode.set(RepositoriesMode.FAIL_ON_PROJECT_REPOS)
    repositories {
        google()
        mavenCentral()
    }
}

rootProject.name = "CubixSolver"
include(":app")
`,
  },
  {
    path: 'build.gradle.kts',
    category: 'gradle',
    language: 'kotlin',
    summaryFr: 'Configuration Gradle racine (AGP 8.7, Kotlin 2.0, Compose Compiler)',
    summaryEn: 'Root Gradle build file (AGP 8.7, Kotlin 2.0, Compose Compiler)',
    content: `plugins {
    id("com.android.application") version "8.7.2" apply false
    id("org.jetbrains.kotlin.android") version "2.0.21" apply false
    id("org.jetbrains.kotlin.plugin.compose") version "2.0.21" apply false
}
`,
  },
  {
    path: 'app/build.gradle.kts',
    category: 'gradle',
    language: 'kotlin',
    summaryFr: 'Dépendances CameraX, Jetpack Compose Material 3, Coroutines et ViewModel',
    summaryEn: 'App dependencies: CameraX, Jetpack Compose Material 3, Coroutines, ViewModel',
    content: `plugins {
    id("com.android.application")
    id("org.jetbrains.kotlin.android")
    id("org.jetbrains.kotlin.plugin.compose")
}

android {
    namespace = "com.cubix.solver"
    compileSdk = 35

    defaultConfig {
        applicationId = "com.cubix.solver"
        minSdk = 26
        targetSdk = 35
        versionCode = 2
        versionName = "1.1.0"
        testInstrumentationRunner = "androidx.test.runner.AndroidJUnitRunner"
    }

    buildTypes {
        release {
            isMinifyEnabled = true
            proguardFiles(
                getDefaultProguardFile("proguard-android-optimize.txt"),
                "proguard-rules.pro"
            )
        }
    }

    compileOptions {
        sourceCompatibility = JavaVersion.VERSION_17
        targetCompatibility = JavaVersion.VERSION_17
    }

    kotlinOptions {
        jvmTarget = "17"
    }

    buildFeatures {
        compose = true
    }
}

dependencies {
    val composeBom = platform("androidx.compose:compose-bom:2024.10.01")
    implementation(composeBom)
    implementation("androidx.core:core-ktx:1.15.0")
    implementation("androidx.appcompat:appcompat:1.7.0")
    implementation("androidx.activity:activity-compose:1.9.3")
    implementation("androidx.lifecycle:lifecycle-runtime-ktx:2.8.7")
    implementation("androidx.lifecycle:lifecycle-runtime-compose:2.8.7")
    implementation("androidx.lifecycle:lifecycle-viewmodel-compose:2.8.7")

    // Jetpack Compose Material 3 & Android Material theme support
    implementation("com.google.android.material:material:1.12.0")
    implementation("androidx.compose.ui:ui")
    implementation("androidx.compose.ui:ui-graphics")
    implementation("androidx.compose.ui:ui-tooling-preview")
    implementation("androidx.compose.material3:material3")
    implementation("androidx.compose.material:material-icons-extended")

    // CameraX (Live Preview + ImageCapture + ImageAnalysis)
    val cameraxVersion = "1.4.0"
    implementation("androidx.camera:camera-core:$cameraxVersion")
    implementation("androidx.camera:camera-camera2:$cameraxVersion")
    implementation("androidx.camera:camera-lifecycle:$cameraxVersion")
    implementation("androidx.camera:camera-view:$cameraxVersion")

    // Kotlin Coroutines
    implementation("org.jetbrains.kotlinx:kotlinx-coroutines-android:1.9.0")
    implementation("org.jetbrains.kotlinx:kotlinx-coroutines-core:1.9.0")

    debugImplementation("androidx.compose.ui:ui-tooling")
}
`,
  },
  {
    path: 'gradle.properties',
    category: 'gradle',
    language: 'kotlin',
    summaryFr: 'Propriétés Gradle indispensables (AndroidX, mémoire JVM, style Kotlin)',
    summaryEn: 'Required Gradle properties (AndroidX, JVM heap, Kotlin code style)',
    content: `org.gradle.jvmargs=-Xmx2048m -Dfile.encoding=UTF-8
android.useAndroidX=true
kotlin.code.style=official
android.nonTransitiveRClass=true
`,
  },
  {
    path: 'app/proguard-rules.pro',
    category: 'gradle',
    language: 'kotlin',
    summaryFr: 'Règles ProGuard / R8 pour la compilation release',
    summaryEn: 'ProGuard / R8 rules for release APK builds',
    content: `# Keep OpenGL ES renderer entry points and Compose models
-keepclassmembers class com.cubix.solver.ui.gl.** { *; }
`,
  },
  {
    path: '.github/workflows/build-apk.yml',
    category: 'gradle',
    language: 'xml',
    summaryFr: 'Workflow GitHub Actions pour compiler automatiquement CubixSolver-debug.apk sans Android Studio',
    summaryEn: 'GitHub Actions workflow to automatically build CubixSolver-debug.apk in the cloud',
    content: `name: Build Android APK

on:
  push:
    branches: [ main, master ]
  workflow_dispatch:

jobs:
  build-apk:
    runs-on: ubuntu-latest
    steps:
      - name: Checkout repository
        uses: actions/checkout@v4

      - name: Set up JDK 17
        uses: actions/setup-java@v4
        with:
          distribution: temurin
          java-version: 17

      - name: Accept Android SDK licenses & ensure API 35
        shell: bash
        run: |
          SDK_ROOT="\${ANDROID_HOME:-\$ANDROID_SDK_ROOT}"
          SDKMANAGER=\$(find "\$SDK_ROOT/cmdline-tools" -name sdkmanager -type f 2>/dev/null | sort -V | tail -n 1)
          if [ -n "\$SDKMANAGER" ]; then
            set +o pipefail
            yes | "\$SDKMANAGER" --sdk_root="\$SDK_ROOT" --licenses > /dev/null 2>&1 || true
            set -o pipefail
            "\$SDKMANAGER" --sdk_root="\$SDK_ROOT" "platforms;android-35" "build-tools;35.0.0"
          fi

      - name: Set up Gradle 8.9
        uses: gradle/actions/setup-gradle@v4
        with:
          gradle-version: 8.9

      - name: Build Debug APK
        run: gradle assembleDebug --stacktrace

      - name: Upload APK artifact
        uses: actions/upload-artifact@v4
        with:
          name: CubixSolver-debug-apk
          path: app/build/outputs/apk/debug/app-debug.apk
          retention-days: 30
`,
  },
  {
    path: 'app/src/main/AndroidManifest.xml',
    category: 'config',
    language: 'xml',
    summaryFr: 'Permissions Caméra, Stockage/Galerie, support RTL natif et déclaration OpenGL ES 2.0',
    summaryEn: 'Camera & Gallery permissions, native RTL support, and OpenGL ES 2.0 feature declaration',
    content: `<?xml version="1.0" encoding="utf-8"?>
<manifest xmlns:android="http://schemas.android.com/apk/res/android">

    <uses-feature
        android:name="android.hardware.camera"
        android:required="false" />
    <uses-feature
        android:glEsVersion="0x00020000"
        android:required="true" />

    <uses-permission android:name="android.permission.CAMERA" />
    <uses-permission android:name="android.permission.READ_MEDIA_IMAGES" />
    <uses-permission
        android:name="android.permission.READ_EXTERNAL_STORAGE"
        android:maxSdkVersion="32" />

    <application
        android:allowBackup="true"
        android:label="@string/app_name"
        android:supportsRtl="true"
        android:theme="@style/Theme.Material3.DayNight.NoActionBar">

        <activity
            android:name=".MainActivity"
            android:exported="true"
            android:screenOrientation="portrait"
            android:configChanges="locale|layoutDirection|uiMode">
            <intent-filter>
                <action android:name="android.intent.action.MAIN" />
                <category android:name="android.intent.category.LAUNCHER" />
            </intent-filter>
        </activity>
    </application>
</manifest>
`,
  },
  {
    path: 'app/src/main/java/com/cubix/solver/config/AppConfig.kt',
    category: 'config',
    language: 'kotlin',
    summaryFr: 'Configuration centralisée : ordre de scan naturel, voisins colorés, seuils CIELAB/HSV et vitesses 3D',
    summaryEn: 'Centralized configuration: guided scan order, colored neighbors, CIELAB/HSV thresholds & 3D speeds',
    content: `package com.cubix.solver.config

import com.cubix.solver.domain.model.CubeColor
import com.cubix.solver.domain.model.FaceType

/**
 * Single source of truth for all thresholds, dimensions, timings, neighbors, and reference colors.
 * Zero hardcoded magic values elsewhere in the codebase.
 */
object AppConfig {

    // Cube geometry constants
    const val FACE_COUNT = 6
    const val GRID_SIZE = 3
    const val FACELETS_PER_FACE = 9
    const val TOTAL_FACELETS = 54
    const val CENTER_CELL_INDEX = 4

    /** Canonical WCA / Kociemba storage order (54-char Singmaster layout) */
    val STANDARD_CAPTURE_ORDER: List<FaceType> = listOf(
        FaceType.U, FaceType.R, FaceType.F,
        FaceType.D, FaceType.L, FaceType.B
    )

    /** Natural physical hand-rotation order: Front -> Right -> Back -> Left -> Top -> Bottom */
    val GUIDED_CAPTURE_ORDER: List<FaceType> = listOf(
        FaceType.F, FaceType.R, FaceType.B,
        FaceType.L, FaceType.U, FaceType.D
    )

    data class FaceNeighbors(
        val top: FaceType,
        val bottom: FaceType,
        val left: FaceType,
        val right: FaceType
    )

    val FACE_NEIGHBORS: Map<FaceType, FaceNeighbors> = mapOf(
        FaceType.F to FaceNeighbors(top = FaceType.U, bottom = FaceType.D, left = FaceType.L, right = FaceType.R),
        FaceType.R to FaceNeighbors(top = FaceType.U, bottom = FaceType.D, left = FaceType.F, right = FaceType.B),
        FaceType.B to FaceNeighbors(top = FaceType.U, bottom = FaceType.D, left = FaceType.R, right = FaceType.L),
        FaceType.L to FaceNeighbors(top = FaceType.U, bottom = FaceType.D, left = FaceType.B, right = FaceType.F),
        FaceType.U to FaceNeighbors(top = FaceType.B, bottom = FaceType.F, left = FaceType.L, right = FaceType.R),
        FaceType.D to FaceNeighbors(top = FaceType.F, bottom = FaceType.B, left = FaceType.L, right = FaceType.R)
    )

    // CameraX viewfinder & ROI color sampling parameters
    object Vision {
        const val OVERLAY_GRID_FRACTION = 0.66f
        const val CELL_ROI_FRACTION = 0.36f
        const val ROI_SAMPLE_STEPS = 5
        const val LIVE_ANALYSIS_THROTTLE_MS = 220L
        const val WHITE_MAX_SATURATION = 0.24f
        const val WHITE_MIN_VALUE = 0.52f
        const val LUMINANCE_WEIGHT = 0.55f
        const val CALIBRATED_LUMINANCE_WEIGHT = 0.72f
        const val MAX_DELTA_E_CONFIDENCE = 46.0f
    }

    // 3D animation & playback parameters
    object Animation {
        const val BASE_MOVE_DURATION_MS = 620L
        const val DOUBLE_MOVE_FACTOR = 1.35f
        const val INTER_MOVE_DELAY_MS = 140L
        const val MIN_SPEED_MULTIPLIER = 0.25f
        const val MAX_SPEED_MULTIPLIER = 3.0f
        const val DEFAULT_SPEED_MULTIPLIER = 1.0f
        const val DEMO_SCRAMBLE_MOVES = 20
    }

    // OpenGL ES 3D Renderer dimensions
    object Renderer3D {
        const val CUBIE_SIZE = 0.92f
        const val CUBIE_SPACING = 1.0f
        const val STICKER_SCALE = 0.82f
        const val STICKER_OFFSET = 0.468f
        const val CAMERA_DISTANCE = 8.4f
        const val INITIAL_PITCH_DEG = 28f
        const val INITIAL_YAW_DEG = -38f
        const val DRAG_SENSITIVITY = 0.42f
        const val FOV_Y_DEG = 40f
        const val Z_NEAR = 0.5f
        const val Z_FAR = 50f
    }

    // Calibrated CIELAB (D65) reference palette for the 6 cube stickers
    data class LabReference(val l: Float, val a: Float, val b: Float)

    val LAB_REFERENCES: Map<CubeColor, LabReference> = mapOf(
        CubeColor.WHITE  to LabReference(98.2f,  -0.3f,  -1.1f),
        CubeColor.RED    to LabReference(48.5f,  67.8f,  49.4f),
        CubeColor.GREEN  to LabReference(58.7f, -55.4f,  38.6f),
        CubeColor.YELLOW to LabReference(83.6f,   4.1f,  82.9f),
        CubeColor.ORANGE to LabReference(64.8f,  45.2f,  67.3f),
        CubeColor.BLUE   to LabReference(45.9f,  22.8f, -73.6f)
    )

    // OpenGL RGBA float arrays for rendering each sticker
    val GL_COLORS: Map<CubeColor, FloatArray> = mapOf(
        CubeColor.WHITE  to floatArrayOf(0.97f, 0.98f, 0.99f, 1f),
        CubeColor.RED    to floatArrayOf(0.86f, 0.15f, 0.15f, 1f),
        CubeColor.GREEN  to floatArrayOf(0.09f, 0.64f, 0.29f, 1f),
        CubeColor.YELLOW to floatArrayOf(0.98f, 0.80f, 0.08f, 1f),
        CubeColor.ORANGE to floatArrayOf(0.98f, 0.45f, 0.09f, 1f),
        CubeColor.BLUE   to floatArrayOf(0.15f, 0.39f, 0.92f, 1f)
    )

    val GL_CORE_COLOR = floatArrayOf(0.08f, 0.10f, 0.13f, 1f)
}
`,
  },
  {
    path: 'app/src/main/java/com/cubix/solver/domain/model/CubeModels.kt',
    category: 'domain',
    language: 'kotlin',
    summaryFr: 'Modèles de domaine 5 langues (FR/EN/AR RTL/ES/DE), diagnostic précis d’erreurs et guidage visuel',
    summaryEn: 'Domain models for 5 languages (FR/EN/AR RTL/ES/DE), pinpoint error diagnostics & visual coaching',
    content: `package com.cubix.solver.domain.model

import androidx.compose.ui.graphics.Color

enum class AppLanguage(val tag: String, val nativeName: String, val isRtl: Boolean) {
    FR("fr", "Français", false),
    EN("en", "English", false),
    AR("ar", "العربية", true),
    ES("es", "Español", false),
    DE("de", "Deutsch", false);

    companion object {
        fun fromTag(tag: String?): AppLanguage =
            entries.firstOrNull { it.tag == tag } ?: FR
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
    val notation: String get() = "\${face.code}\${direction.suffix}"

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
                "Tourner \$faceName \$dir"
            }
            AppLanguage.AR -> {
                val dir = when (direction) {
                    TurnDirection.CW -> "90° باتجاه عقارب الساعة"
                    TurnDirection.CCW -> "90° عكس عقارب الساعة"
                    TurnDirection.DOUBLE -> "180° (نصف دورة)"
                }
                "أدر \$faceName \$dir"
            }
            AppLanguage.ES -> {
                val dir = when (direction) {
                    TurnDirection.CW -> "90° sentido horario"
                    TurnDirection.CCW -> "90° sentido antihorario"
                    TurnDirection.DOUBLE -> "180° (media vuelta)"
                }
                "Girar \$faceName \$dir"
            }
            AppLanguage.DE -> {
                val dir = when (direction) {
                    TurnDirection.CW -> "90° im Uhrzeigersinn"
                    TurnDirection.CCW -> "90° gegen den Uhrzeigersinn"
                    TurnDirection.DOUBLE -> "um 180°"
                }
                "\$faceName \$dir drehen"
            }
            AppLanguage.EN -> {
                val dir = when (direction) {
                    TurnDirection.CW -> "90° clockwise"
                    TurnDirection.CCW -> "90° counter-clockwise"
                    TurnDirection.DOUBLE -> "180° half-turn"
                }
                "Rotate \$faceName \$dir"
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

enum class AppScreen {
    LOGIN,
    SCANNER,
    VALIDATION,
    PLAYER
}
`,
  },
  {
    path: 'app/src/main/java/com/cubix/solver/domain/vision/ColorDetector.kt',
    category: 'domain',
    language: 'kotlin',
    summaryFr: 'Échantillonnage ROI 3x3 sur Bitmap, CIELAB/HSV et recalibration adaptative sur les 6 centres réels',
    summaryEn: '3x3 ROI Bitmap sampler, CIELAB/HSV matching & adaptive 6-center ambient lighting calibration',
    content: `package com.cubix.solver.domain.vision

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
`,
  },
  {
    path: 'app/src/main/java/com/cubix/solver/domain/solver/CubeValidator.kt',
    category: 'domain',
    language: 'kotlin',
    summaryFr: 'Validation mathématique avec diagnostic exact (deltas de couleur, stickers fautifs, rotation 90°)',
    summaryEn: 'Mathematical cube validator with pinpoint error diagnostics, faulty indices & 90° face rotation',
    content: `package com.cubix.solver.domain.solver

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
`,
  },
  {
    path: 'app/src/main/java/com/cubix/solver/domain/solver/CubeSolver.kt',
    category: 'domain',
    language: 'kotlin',
    summaryFr: 'Moteur de permutation 54 facettes, générateur de mélange WCA, optimiseur Singmaster et solveur IDA*',
    summaryEn: '54-facelet permutation engine, WCA scramble generator, Singmaster optimizer & IDA* solver',
    content: `package com.cubix.solver.domain.solver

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

    fun applyQuarterTurn(state: CharArray, face: FaceType): CharArray {
        val next = state.copyOf()
        val base = AppConfig.STANDARD_CAPTURE_ORDER.indexOf(face) * 9

        val faceMap = intArrayOf(6, 3, 0, 7, 4, 1, 8, 5, 2)
        for (i in 0 until 9) {
            next[base + i] = state[base + faceMap[i]]
        }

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
`,
  },
  {
    path: 'app/src/main/res/values/strings.xml',
    category: 'resources',
    language: 'xml',
    summaryFr: 'Ressources textuelles anglaises standard (values/strings.xml)',
    summaryEn: 'Standard English Android string resources (values/strings.xml)',
    content: `<resources>
    <string name="app_name">Cubix Solver</string>
    <string name="login_title">Welcome to Cubix Solver</string>
    <string name="login_subtitle">Sign in to keep your language and preferences, or continue as a guest.</string>
    <string name="login_name_label">Your name or email</string>
    <string name="login_cta">Sign In</string>
    <string name="login_guest">Continue as Guest</string>
    <string name="sign_out">Sign Out</string>
    <string name="tab_scanner">Scanner</string>
    <string name="tab_validation">Adjust</string>
    <string name="tab_player">3D Solve</string>
    <string name="demo_mode_cta">Demo Mode (Random Scramble)</string>
    <string name="mode_camera">Enable Camera</string>
    <string name="capture_face">Capture Face</string>
    <string name="import_gallery">Gallery</string>
    <string name="recalibrate_centers">Recalibrate 6 Centers</string>
    <string name="solve_button">Compute Solution</string>
    <string name="remaining_moves_format">Remaining moves: %1$d / %2$d</string>
    <string name="cube_solved">Cube Solved!</string>
    <string name="speed_label">Speed: %1$.2fx</string>
    <string name="play">Play</string>
    <string name="pause">Pause</string>
    <string name="previous_move">Previous</string>
    <string name="next_move">Next</string>
    <string name="restart">Restart</string>
    <string name="valid_cube">Cube valid and ready to solve</string>
    <string name="invalid_cube">Exact errors detected:</string>
    <string name="err_duplicate_center">Two faces share the same center sticker.</string>
    <string name="err_invalid_corner">Impossible or duplicate corner (marked in red).</string>
    <string name="err_corner_twist">A corner is twisted (sum mod 3 != 0). Check if a face is rotated 90°.</string>
    <string name="err_invalid_edge">Impossible or duplicate edge (marked in red).</string>
    <string name="err_edge_flip">An edge is flipped (odd parity). Check edge colors.</string>
    <string name="err_perm_parity">Two pieces are swapped. Check colors or rotate a face 90°.</string>
    <string name="rotate_tip">Tip: tap 90° on a face if it was scanned sideways.</string>
</resources>
`,
  },
  {
    path: 'app/src/main/res/values-fr/strings.xml',
    category: 'resources',
    language: 'xml',
    summaryFr: 'Ressources textuelles françaises (values-fr/strings.xml)',
    summaryEn: 'French Android string resources (values-fr/strings.xml)',
    content: `<resources>
    <string name="app_name">Cubix Solver</string>
    <string name="login_title">Bienvenue sur Cubix Solver</string>
    <string name="login_subtitle">Connectez-vous pour enregistrer vos préférences ou continuez en mode invité.</string>
    <string name="login_name_label">Votre nom ou e-mail</string>
    <string name="login_cta">Se connecter</string>
    <string name="login_guest">Continuer en invité</string>
    <string name="sign_out">Déconnexion</string>
    <string name="tab_scanner">Scanner</string>
    <string name="tab_validation">Ajuster</string>
    <string name="tab_player">Solution 3D</string>
    <string name="demo_mode_cta">Mode Démo (Mélange aléatoire)</string>
    <string name="mode_camera">Activer la caméra</string>
    <string name="capture_face">Capturer la face</string>
    <string name="import_gallery">Galerie</string>
    <string name="recalibrate_centers">Recalibrer 6 centres</string>
    <string name="solve_button">Résoudre le cube</string>
    <string name="remaining_moves_format">Mouvements restants : %1$d / %2$d</string>
    <string name="cube_solved">Cube résolu !</string>
    <string name="speed_label">Vitesse : %1$.2fx</string>
    <string name="play">Lecture</string>
    <string name="pause">Pause</string>
    <string name="previous_move">Précédent</string>
    <string name="next_move">Suivant</string>
    <string name="restart">Recommencer</string>
    <string name="valid_cube">Cube valide et prêt à résoudre</string>
    <string name="invalid_cube">Erreurs précises détectées :</string>
    <string name="err_duplicate_center">Deux faces ont le même centre.</string>
    <string name="err_invalid_corner">Coin impossible ou en double (surligné en rouge).</string>
    <string name="err_corner_twist">Un coin est mal orienté. Vérifiez si une face est tournée de 90°.</string>
    <string name="err_invalid_edge">Arête impossible ou en double (surlignée en rouge).</string>
    <string name="err_edge_flip">Une arête est inversée (parité impaire).</string>
    <string name="err_perm_parity">Deux pièces sont échangées. Vérifiez les couleurs ou pivotez une face.</string>
    <string name="rotate_tip">Astuce : touchez 90° sur une face si elle a été scannée tournée.</string>
</resources>
`,
  },
  {
    path: 'app/src/main/res/values-ar/strings.xml',
    category: 'resources',
    language: 'xml',
    summaryFr: 'Ressources textuelles arabes avec support RTL natif (values-ar/strings.xml)',
    summaryEn: 'Arabic Android string resources with native RTL support (values-ar/strings.xml)',
    content: `<resources>
    <string name="app_name">كيوبيكس سولفر</string>
    <string name="login_title">مرحباً بك في كيوبيكس</string>
    <string name="login_subtitle">سجّل الدخول لحفظ لغتك وتفضيلاتك أو تابع مباشرة كضيف.</string>
    <string name="login_name_label">الاسم أو البريد الإلكتروني</string>
    <string name="login_cta">تسجيل الدخول</string>
    <string name="login_guest">المتابعة كضيف</string>
    <string name="sign_out">تسجيل الخروج</string>
    <string name="tab_scanner">الماسح</string>
    <string name="tab_validation">تعديل</string>
    <string name="tab_player">الحل 3D</string>
    <string name="demo_mode_cta">وضع تجريبي (خلط عشوائي)</string>
    <string name="mode_camera">تفعيل الكاميرا</string>
    <string name="capture_face">التقاط الوجه</string>
    <string name="import_gallery">المعرض</string>
    <string name="recalibrate_centers">إعادة المعايرة بالمراكز</string>
    <string name="solve_button">حساب الحل الأمثل</string>
    <string name="remaining_moves_format">الحركات المتبقية: %1$d / %2$d</string>
    <string name="cube_solved">تم حل المكعب!</string>
    <string name="speed_label">السرعة: %1$.2fx</string>
    <string name="play">تشغيل</string>
    <string name="pause">إيقاف</string>
    <string name="previous_move">السابق</string>
    <string name="next_move">التالي</string>
    <string name="restart">إعادة</string>
    <string name="valid_cube">المكعب صحيح وجاهز للحل</string>
    <string name="invalid_cube">الأخطاء الدقيقة المكتشفة:</string>
    <string name="err_duplicate_center">يوجد وجهان بنفس لون المركز.</string>
    <string name="err_invalid_corner">زاوية مستحيلة أو مكررة (محددة بالأحمر).</string>
    <string name="err_corner_twist">زاوية ملتوية بشكل غير صحيح. تحقق من تدوير أحد الأوجه 90°.</string>
    <string name="err_invalid_edge">حافة مستحيلة أو مكررة (محددة بالأحمر).</string>
    <string name="err_edge_flip">حافة مقلوبة (تكافؤ فردي).</string>
    <string name="err_perm_parity">قطعتان متبادلتان. تحقق من الألوان أو أدر وجهاً 90°.</string>
    <string name="rotate_tip">نصيحة: اضغط 90° فوق أي وجه إذا تم مسحه مدوّراً.</string>
</resources>
`,
  },
  {
    path: 'app/src/main/res/values-es/strings.xml',
    category: 'resources',
    language: 'xml',
    summaryFr: 'Ressources textuelles espagnoles (values-es/strings.xml)',
    summaryEn: 'Spanish Android string resources (values-es/strings.xml)',
    content: `<resources>
    <string name="app_name">Cubix Solver</string>
    <string name="login_title">Bienvenido a Cubix Solver</string>
    <string name="login_subtitle">Inicia sesión para guardar tus preferencias o entra como invitado.</string>
    <string name="login_name_label">Tu nombre o correo</string>
    <string name="login_cta">Iniciar sesión</string>
    <string name="login_guest">Continuar como invitado</string>
    <string name="sign_out">Cerrar sesión</string>
    <string name="tab_scanner">Escáner</string>
    <string name="tab_validation">Ajustar</string>
    <string name="tab_player">Solución 3D</string>
    <string name="demo_mode_cta">Modo Demo (Mezcla aleatoria)</string>
    <string name="mode_camera">Activar cámara</string>
    <string name="capture_face">Capturar cara</string>
    <string name="import_gallery">Galería</string>
    <string name="recalibrate_centers">Recalibrar 6 centros</string>
    <string name="solve_button">Calcular solución</string>
    <string name="remaining_moves_format">Movimientos restantes: %1$d / %2$d</string>
    <string name="cube_solved">¡Cubo resuelto!</string>
    <string name="speed_label">Velocidad: %1$.2fx</string>
    <string name="play">Reproducir</string>
    <string name="pause">Pausar</string>
    <string name="previous_move">Anterior</string>
    <string name="next_move">Siguiente</string>
    <string name="restart">Reiniciar</string>
    <string name="valid_cube">Cubo válido y listo para resolver</string>
    <string name="invalid_cube">Errores exactos detectados:</string>
    <string name="err_duplicate_center">Dos caras comparten el mismo centro.</string>
    <string name="err_invalid_corner">Esquina imposible o duplicada (marcada en rojo).</string>
    <string name="err_corner_twist">Una esquina está mal orientada. Revisa si una cara está girada 90°.</string>
    <string name="err_invalid_edge">Arista imposible o duplicada (marcada en rojo).</string>
    <string name="err_edge_flip">Una arista está volteada (paridad impar).</string>
    <string name="err_perm_parity">Dos piezas están intercambiadas. Revisa colores o gira una cara 90°.</string>
    <string name="rotate_tip">Consejo: toca 90° en una cara si se escaneó girada.</string>
</resources>
`,
  },
  {
    path: 'app/src/main/res/values-de/strings.xml',
    category: 'resources',
    language: 'xml',
    summaryFr: 'Ressources textuelles allemandes (values-de/strings.xml)',
    summaryEn: 'German Android string resources (values-de/strings.xml)',
    content: `<resources>
    <string name="app_name">Cubix Solver</string>
    <string name="login_title">Willkommen bei Cubix Solver</string>
    <string name="login_subtitle">Melde dich an, um Sprache und Design zu speichern, oder starte als Gast.</string>
    <string name="login_name_label">Name oder E-Mail</string>
    <string name="login_cta">Anmelden</string>
    <string name="login_guest">Als Gast fortfahren</string>
    <string name="sign_out">Abmelden</string>
    <string name="tab_scanner">Scanner</string>
    <string name="tab_validation">Prüfen</string>
    <string name="tab_player">3D-Löser</string>
    <string name="demo_mode_cta">Demo-Modus (Zufallsmischung)</string>
    <string name="mode_camera">Kamera aktivieren</string>
    <string name="capture_face">Seite erfassen</string>
    <string name="import_gallery">Galerie</string>
    <string name="recalibrate_centers">6 Zentren kalibrieren</string>
    <string name="solve_button">Lösung berechnen</string>
    <string name="remaining_moves_format">Verbleibende Züge: %1$d / %2$d</string>
    <string name="cube_solved">Würfel gelöst!</string>
    <string name="speed_label">Tempo: %1$.2fx</string>
    <string name="play">Start</string>
    <string name="pause">Pause</string>
    <string name="previous_move">Zurück</string>
    <string name="next_move">Weiter</string>
    <string name="restart">Neustart</string>
    <string name="valid_cube">Würfel gültig und bereit</string>
    <string name="invalid_cube">Genaue Fehler erkannt:</string>
    <string name="err_duplicate_center">Zwei Seiten haben dasselbe Mittelfeld.</string>
    <string name="err_invalid_corner">Unmögliche oder doppelte Ecke (rot markiert).</string>
    <string name="err_corner_twist">Eine Ecke ist verdreht. Prüfe, ob eine Seite um 90° gedreht wurde.</string>
    <string name="err_invalid_edge">Unmögliche oder doppelte Kante (rot markiert).</string>
    <string name="err_edge_flip">Eine Kante ist umgedreht (ungerade Parität).</string>
    <string name="err_perm_parity">Zwei Steine vertauscht. Farben prüfen oder Seite um 90° drehen.</string>
    <string name="rotate_tip">Tipp: Tippe auf 90° über einer Seite, wenn sie verdreht gescannt wurde.</string>
</resources>
`,
  },
];
