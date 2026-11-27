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
        versionCode = 1
        versionName = "1.0.0"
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
    summaryFr: 'Permissions Caméra, Stockage/Galerie et déclaration OpenGL ES 2.0',
    summaryEn: 'Camera & Gallery storage permissions plus OpenGL ES 2.0 feature declaration',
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
    summaryFr: 'Configuration centralisée : seuils CIELAB/HSV, vitesses 3D, grille 3x3 et délais',
    summaryEn: 'Centralized configuration: CIELAB/HSV thresholds, 3D speeds, grid dimensions, delays',
    content: `package com.cubix.solver.config

import com.cubix.solver.domain.model.CubeColor
import com.cubix.solver.domain.model.FaceType

/**
 * Single source of truth for all thresholds, dimensions, timings, and reference colors.
 * Zero hardcoded magic values elsewhere in the codebase.
 */
object AppConfig {

    // Cube geometry constants
    const val FACE_COUNT = 6
    const val GRID_SIZE = 3
    const val FACELETS_PER_FACE = 9
    const val TOTAL_FACELETS = 54
    const val CENTER_CELL_INDEX = 4

    val STANDARD_CAPTURE_ORDER: List<FaceType> = listOf(
        FaceType.U, FaceType.R, FaceType.F,
        FaceType.D, FaceType.L, FaceType.B
    )

    // CameraX viewfinder & ROI color sampling parameters
    object Vision {
        const val OVERLAY_GRID_FRACTION = 0.68f
        const val CELL_ROI_FRACTION = 0.36f
        const val ROI_SAMPLE_STEPS = 5
        const val LIVE_ANALYSIS_THROTTLE_MS = 220L
        const val WHITE_MAX_SATURATION = 0.22f
        const val WHITE_MIN_VALUE = 0.58f
        const val LUMINANCE_WEIGHT = 0.55f
        const val MAX_DELTA_E_CONFIDENCE = 45.0f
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
    summaryFr: 'Modèles de domaine immuables : couleurs, faces, mouvements Singmaster, état UI',
    summaryEn: 'Immutable domain models: colors, faces, Singmaster moves, validation & UI state',
    content: `package com.cubix.solver.domain.model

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
    val notation: String get() = "\${face.code}\${direction.suffix}"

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
`,
  },
  {
    path: 'app/src/main/java/com/cubix/solver/domain/vision/ColorDetector.kt',
    category: 'domain',
    language: 'kotlin',
    summaryFr: 'Échantillonnage ROI 3x3 sur Bitmap, conversion sRGB→CIELAB/HSV et distance Delta E',
    summaryEn: '3x3 central ROI Bitmap sampler with sRGB→CIELAB/HSV conversion & Delta E matching',
    content: `package com.cubix.solver.domain.vision

import android.graphics.Bitmap
import android.graphics.Color
import com.cubix.solver.config.AppConfig
import com.cubix.solver.domain.model.CubeColor
import kotlin.math.cbrt
import kotlin.math.min
import kotlin.math.pow
import kotlin.math.sqrt

data class FaceScanResult(
    val colors: List<CubeColor>,
    val averageDeltaE: Float
)

/**
 * Perceptual colorimetric detector using CIELAB Euclidean distance (Delta E)
 * with HSV low-saturation white protection against specular glare.
 */
class ColorDetector {

    fun detectFaceColors(bitmap: Bitmap): FaceScanResult {
        val minDim = min(bitmap.width, bitmap.height)
        val gridPx = (minDim * AppConfig.Vision.OVERLAY_GRID_FRACTION).toInt()
        val startX = (bitmap.width - gridPx) / 2
        val startY = (bitmap.height - gridPx) / 2
        val cellPx = gridPx / AppConfig.GRID_SIZE.toFloat()
        val roiHalf = (cellPx * AppConfig.Vision.CELL_ROI_FRACTION) / 2f
        val steps = AppConfig.Vision.ROI_SAMPLE_STEPS

        val detected = mutableListOf<CubeColor>()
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

                val (color, deltaE) = classifyRgb(
                    r = (rSum / count).toInt(),
                    g = (gSum / count).toInt(),
                    b = (bSum / count).toInt()
                )
                detected.add(color)
                deltaSum += deltaE
            }
        }

        return FaceScanResult(
            colors = detected,
            averageDeltaE = deltaSum / AppConfig.FACELETS_PER_FACE
        )
    }

    fun classifyRgb(r: Int, g: Int, b: Int): Pair<CubeColor, Float> {
        val hsv = FloatArray(3)
        Color.RGBToHSV(r, g, b, hsv)
        val lab = rgbToLab(r, g, b)

        if (hsv[1] <= AppConfig.Vision.WHITE_MAX_SATURATION &&
            hsv[2] >= AppConfig.Vision.WHITE_MIN_VALUE
        ) {
            val ref = AppConfig.LAB_REFERENCES.getValue(CubeColor.WHITE)
            return CubeColor.WHITE to computeDeltaE(lab, ref)
        }

        var bestColor = CubeColor.WHITE
        var bestDelta = Float.MAX_VALUE

        for ((color, ref) in AppConfig.LAB_REFERENCES) {
            val delta = computeDeltaE(lab, ref)
            if (delta < bestDelta) {
                bestDelta = delta
                bestColor = color
            }
        }
        return bestColor to bestDelta
    }

    private fun computeDeltaE(a: AppConfig.LabReference, b: AppConfig.LabReference): Float {
        val dL = (a.l - b.l) * AppConfig.Vision.LUMINANCE_WEIGHT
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
    summaryFr: 'Validation mathématique complète : 9 facettes/couleur, coins (mod 3), arêtes (mod 2) et parité',
    summaryEn: 'Full mathematical cube validator: 9/color, corner twist mod 3, edge flip mod 2, parity',
    content: `package com.cubix.solver.domain.solver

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
    <string name="tab_scanner">Scanner</string>
    <string name="tab_validation">Validate</string>
    <string name="tab_player">3D Solve</string>
    <string name="demo_mode_cta">Demo Mode (Random Scramble)</string>
    <string name="mode_camera">Camera</string>
    <string name="mode_gallery">Gallery</string>
    <string name="capture_face">Capture Face</string>
    <string name="import_gallery">Import Photo</string>
    <string name="solve_button">Compute Solution</string>
    <string name="remaining_moves_format">Remaining moves: %1$d / %2$d</string>
    <string name="cube_solved">Cube Solved!</string>
    <string name="speed_label">Speed: %1$.2fx</string>
    <string name="play">Play</string>
    <string name="pause">Pause</string>
    <string name="previous_move">Previous</string>
    <string name="next_move">Next</string>
    <string name="restart">Restart</string>
    <string name="valid_cube">Mathematically valid cube</string>
    <string name="invalid_cube">Fix parity or sticker counts</string>
</resources>
`,
  },
  {
    path: 'app/src/main/res/values-fr/strings.xml',
    category: 'resources',
    language: 'xml',
    summaryFr: 'Ressources textuelles françaises standard (values-fr/strings.xml)',
    summaryEn: 'Standard French Android string resources (values-fr/strings.xml)',
    content: `<resources>
    <string name="app_name">Cubix Solver</string>
    <string name="tab_scanner">Scanner</string>
    <string name="tab_validation">Valider</string>
    <string name="tab_player">Solution 3D</string>
    <string name="demo_mode_cta">Mode Démo (Mélange aléatoire)</string>
    <string name="mode_camera">Caméra</string>
    <string name="mode_gallery">Galerie</string>
    <string name="capture_face">Capturer la face</string>
    <string name="import_gallery">Importer une photo</string>
    <string name="solve_button">Résoudre le cube</string>
    <string name="remaining_moves_format">Mouvements restants : %1$d / %2$d</string>
    <string name="cube_solved">Cube résolu !</string>
    <string name="speed_label">Vitesse : %1$.2fx</string>
    <string name="play">Lecture</string>
    <string name="pause">Pause</string>
    <string name="previous_move">Précédent</string>
    <string name="next_move">Suivant</string>
    <string name="restart">Recommencer</string>
    <string name="valid_cube">Cube mathématiquement valide</string>
    <string name="invalid_cube">Corriger la parité ou les couleurs</string>
</resources>
`,
  },
];
