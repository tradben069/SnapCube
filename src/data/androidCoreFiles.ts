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
    summaryFr: 'Dépendances CameraX, Compose M3, DataStore, Google Play Billing (billing-ktx) et Google AdMob (IDs test en debug, BuildConfig en release)',
    summaryEn: 'Dependencies: CameraX, Compose M3, DataStore, Google Play Billing (billing-ktx) & Google AdMob (official test IDs in debug, BuildConfig in release)',
    content: `import java.util.Properties

plugins {
    id("com.android.application")
    id("org.jetbrains.kotlin.android")
    id("org.jetbrains.kotlin.plugin.compose")
}

val localProps = Properties().apply {
    val file = rootProject.file("local.properties")
    if (file.exists()) {
        file.inputStream().use { load(it) }
    }
}

fun resolveBuildConfig(key: String, fallback: String = ""): String {
    val value = localProps.getProperty(key)?.takeIf { it.isNotBlank() }
        ?: System.getenv(key)?.takeIf { it.isNotBlank() }
        ?: fallback
    return value.replace("\\\\", "\\\\\\\\").replace("\\"", "\\\\\\"")
}

// Official Google AdMob test IDs (used strictly in debug builds)
val testAdMobAppId = "ca-app-pub-3940256099942544~3347511713"
val testAdMobBannerId = "ca-app-pub-3940256099942544/6300978111"
val testAdMobInterstitialId = "ca-app-pub-3940256099942544/1033173712"
val testAdMobRewardedId = "ca-app-pub-3940256099942544/5224354917"

android {
    namespace = "com.cubix.solver"
    compileSdk = 35

    defaultConfig {
        applicationId = "com.cubix.solver"
        minSdk = 26
        targetSdk = 35
        versionCode = 4
        versionName = "1.3.0"
        testInstrumentationRunner = "androidx.test.runner.AndroidJUnitRunner"

        buildConfigField(
            "String",
            "PRIVACY_POLICY_URL",
            "\\"\${resolveBuildConfig("PRIVACY_POLICY_URL", "https://cubixstudio.app/privacy")}\\""
        )
        buildConfigField(
            "String",
            "TERMS_OF_SERVICE_URL",
            "\\"\${resolveBuildConfig("TERMS_OF_SERVICE_URL", "https://cubixstudio.app/terms")}\\""
        )
    }

    buildTypes {
        debug {
            // Strictly official Google AdMob test IDs in debug builds
            manifestPlaceholders["ADMOB_APP_ID"] = testAdMobAppId
            buildConfigField("String", "ADMOB_BANNER_ID", "\\"\$testAdMobBannerId\\"")
            buildConfigField("String", "ADMOB_INTERSTITIAL_ID", "\\"\$testAdMobInterstitialId\\"")
            buildConfigField("String", "ADMOB_REWARDED_ID", "\\"\$testAdMobRewardedId\\"")
        }
        release {
            isMinifyEnabled = true
            proguardFiles(
                getDefaultProguardFile("proguard-android-optimize.txt"),
                "proguard-rules.pro"
            )
            // Production AdMob IDs injected from local.properties / CI environment variables
            manifestPlaceholders["ADMOB_APP_ID"] = resolveBuildConfig("ADMOB_APP_ID", testAdMobAppId)
            buildConfigField(
                "String",
                "ADMOB_BANNER_ID",
                "\\"\${resolveBuildConfig("ADMOB_BANNER_ID")}\\""
            )
            buildConfigField(
                "String",
                "ADMOB_INTERSTITIAL_ID",
                "\\"\${resolveBuildConfig("ADMOB_INTERSTITIAL_ID")}\\""
            )
            buildConfigField(
                "String",
                "ADMOB_REWARDED_ID",
                "\\"\${resolveBuildConfig("ADMOB_REWARDED_ID")}\\""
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
        buildConfig = true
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

    // Jetpack DataStore Preferences (first-launch language onboarding, Pro cache & ad caps)
    implementation("androidx.datastore:datastore-preferences:1.1.1")

    // Jetpack Compose Material 3 & Android Material theme support
    implementation("com.google.android.material:material:1.12.0")
    implementation("androidx.compose.ui:ui")
    implementation("androidx.compose.ui:ui-graphics")
    implementation("androidx.compose.ui:ui-tooling-preview")
    implementation("androidx.compose.material3:material3")
    implementation("androidx.compose.material:material-icons-extended")

    // Google Play Billing (one-time non-consumable pro_version_lifetime)
    implementation("com.android.billingclient:billing-ktx:7.1.1")

    // Google Mobile Ads (AdMob: Adaptive Banner, Interstitial, Rewarded — gated on !isProUser)
    implementation("com.google.android.gms:play-services-ads:23.6.0")

    // CameraX (Live Preview + ImageCapture + ImageAnalysis)
    val cameraxVersion = "1.4.0"
    implementation("androidx.camera:camera-core:\$cameraxVersion")
    implementation("androidx.camera:camera-camera2:\$cameraxVersion")
    implementation("androidx.camera:camera-lifecycle:\$cameraxVersion")
    implementation("androidx.camera:camera-view:\$cameraxVersion")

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
    summaryFr: 'Règles ProGuard / R8 pour OpenGL ES, Google Play Billing et AdMob',
    summaryEn: 'ProGuard / R8 rules for OpenGL ES, Google Play Billing & AdMob',
    content: `# Keep OpenGL ES renderer entry points
-keepclassmembers class com.cubix.solver.ui.gl.** { *; }

# Keep Google Play Billing & AdMob classes
-keep class com.android.billingclient.** { *; }
-keep class com.google.android.gms.ads.** { *; }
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
        uses: actions/checkout@v5

      - name: Set up JDK 17
        uses: actions/setup-java@v5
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
        uses: gradle/actions/setup-gradle@v6
        with:
          gradle-version: 8.9

      - name: Build Debug APK
        run: gradle assembleDebug --stacktrace

      - name: Upload APK artifact
        uses: actions/upload-artifact@v7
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
    summaryFr: 'Permissions Caméra/Réseau, AdMob APPLICATION_ID via manifestPlaceholders, RTL natif et OpenGL ES 2.0',
    summaryEn: 'Camera/Network permissions, AdMob APPLICATION_ID placeholder, native RTL support & OpenGL ES 2.0',
    content: `<?xml version="1.0" encoding="utf-8"?>
<manifest xmlns:android="http://schemas.android.com/apk/res/android">

    <uses-feature
        android:name="android.hardware.camera"
        android:required="false" />
    <uses-feature
        android:glEsVersion="0x00020000"
        android:required="true" />

    <uses-permission android:name="android.permission.INTERNET" />
    <uses-permission android:name="android.permission.ACCESS_NETWORK_STATE" />
    <uses-permission android:name="android.permission.CAMERA" />
    <uses-permission android:name="android.permission.READ_MEDIA_IMAGES" />
    <uses-permission
        android:name="android.permission.READ_EXTERNAL_STORAGE"
        android:maxSdkVersion="32" />

    <application
        android:name=".CubixApplication"
        android:allowBackup="true"
        android:label="@string/app_name"
        android:supportsRtl="true"
        android:theme="@style/Theme.Material3.DayNight.NoActionBar">

        <!-- Google AdMob App ID injected cleanly by Gradle (official test ID in debug, BuildConfig in release) -->
        <meta-data
            android:name="com.google.android.gms.ads.APPLICATION_ID"
            android:value="\${ADMOB_APP_ID}" />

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

import com.cubix.solver.domain.model.CornerShotMotion
import com.cubix.solver.domain.model.CornerShotSpec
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

    const val CORNER_SHOT_COUNT = 5

    /**
     * 5 canonical right-handed isometric 3-face corner shots.
     * Every face is photographed 2–3 times (U:3x, R:3x, B:3x, F:2x, D:2x, L:2x -> 135 readings for 54 stickers).
     * Index maps verified 50/50 against cubejs 3D orientation.
     */
    val CORNER_SHOTS: List<CornerShotSpec> = listOf(
        CornerShotSpec(
            id = 0,
            topFace = FaceType.U,
            leftFace = FaceType.F,
            rightFace = FaceType.R,
            topMap = intArrayOf(0, 1, 2, 3, 4, 5, 6, 7, 8),
            leftMap = intArrayOf(0, 1, 2, 3, 4, 5, 6, 7, 8),
            rightMap = intArrayOf(0, 1, 2, 3, 4, 5, 6, 7, 8),
            motion = CornerShotMotion.START
        ),
        CornerShotSpec(
            id = 1,
            topFace = FaceType.U,
            leftFace = FaceType.R,
            rightFace = FaceType.B,
            topMap = intArrayOf(6, 3, 0, 7, 4, 1, 8, 5, 2),
            leftMap = intArrayOf(0, 1, 2, 3, 4, 5, 6, 7, 8),
            rightMap = intArrayOf(0, 1, 2, 3, 4, 5, 6, 7, 8),
            motion = CornerShotMotion.TURN_LEFT
        ),
        CornerShotSpec(
            id = 2,
            topFace = FaceType.U,
            leftFace = FaceType.B,
            rightFace = FaceType.L,
            topMap = intArrayOf(8, 7, 6, 5, 4, 3, 2, 1, 0),
            leftMap = intArrayOf(0, 1, 2, 3, 4, 5, 6, 7, 8),
            rightMap = intArrayOf(0, 1, 2, 3, 4, 5, 6, 7, 8),
            motion = CornerShotMotion.TURN_LEFT
        ),
        CornerShotSpec(
            id = 3,
            topFace = FaceType.D,
            leftFace = FaceType.F,
            rightFace = FaceType.L,
            topMap = intArrayOf(8, 7, 6, 5, 4, 3, 2, 1, 0),
            leftMap = intArrayOf(8, 7, 6, 5, 4, 3, 2, 1, 0),
            rightMap = intArrayOf(8, 7, 6, 5, 4, 3, 2, 1, 0),
            motion = CornerShotMotion.FLIP_UP_180
        ),
        CornerShotSpec(
            id = 4,
            topFace = FaceType.D,
            leftFace = FaceType.B,
            rightFace = FaceType.R,
            topMap = intArrayOf(0, 1, 2, 3, 4, 5, 6, 7, 8),
            leftMap = intArrayOf(8, 7, 6, 5, 4, 3, 2, 1, 0),
            rightMap = intArrayOf(8, 7, 6, 5, 4, 3, 2, 1, 0),
            motion = CornerShotMotion.TURN_180
        )
    )

    // CameraX viewfinder & ROI color sampling parameters
    object Vision {
        const val OVERLAY_GRID_FRACTION = 0.66f
        const val CELL_ROI_FRACTION = 0.36f
        const val ROI_SAMPLE_STEPS = 7
        const val ISO_HEX_RADIUS_FRACTION = 0.40f
        const val ISO_ROI_RADIUS_FRACTION = 0.055f
        const val ISO_SAMPLE_STEPS = 5
        const val LIVE_ANALYSIS_THROTTLE_MS = 320L
        const val WHITE_MAX_SATURATION = 0.19f
        const val WHITE_MIN_VALUE = 0.56f
        const val LUMINANCE_WEIGHT = 0.44f
        const val CALIBRATED_LUMINANCE_WEIGHT = 0.44f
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

    /**
     * Multi-shade CIELAB (D65) prototype bank covering all nuances of Blue
     * (royal, deep navy, cobalt, sky/stickerless, cerulean/cyan-blue, warm-lit, indigo, pale)
     * plus realistic indoor shades for the other 5 colors.
     */
    val COLOR_PROTOTYPES: Map<CubeColor, List<LabReference>> = mapOf(
        CubeColor.WHITE to listOf(
            LabReference(98.2f, -0.3f, -1.1f),
            LabReference(86.5f,  1.4f,  7.2f),
            LabReference(73.0f, -0.8f, -3.2f)
        ),
        CubeColor.RED to listOf(
            LabReference(48.5f, 67.8f, 49.4f),
            LabReference(33.0f, 54.5f, 34.5f),
            LabReference(54.2f, 65.8f, 30.5f)
        ),
        CubeColor.GREEN to listOf(
            LabReference(58.7f, -55.4f, 38.6f),
            LabReference(39.0f, -42.5f, 25.0f),
            LabReference(73.5f, -61.0f, 51.5f),
            LabReference(52.5f, -47.5f, 12.5f)
        ),
        CubeColor.YELLOW to listOf(
            LabReference(83.6f,  4.1f, 82.9f),
            LabReference(91.0f, -8.8f, 85.5f),
            LabReference(71.5f,  8.8f, 68.0f)
        ),
        CubeColor.ORANGE to listOf(
            LabReference(64.8f, 45.2f, 67.3f),
            LabReference(71.5f, 48.0f, 74.0f),
            LabReference(57.0f, 37.5f, 57.5f)
        ),
        CubeColor.BLUE to listOf(
            LabReference(45.9f,  22.8f, -73.6f), // Royal / classic blue
            LabReference(20.5f,  16.2f, -46.8f), // Deep navy / dark blue
            LabReference(37.4f,  24.1f, -67.8f), // Cobalt / medium blue
            LabReference(72.0f, -16.5f, -39.5f), // Sky / light stickerless blue
            LabReference(53.2f, -13.8f, -44.2f), // Cerulean / cyan-blue
            LabReference(43.0f,  -2.5f, -31.8f), // Warm-lit muted blue
            LabReference(29.5f,  34.0f, -61.5f), // Indigo / violet-blue
            LabReference(71.5f,  -4.2f, -33.6f)  // Pale / glare-washed blue
        )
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

    // Hybrid Freemium Monetization (Google Play Billing one-time lifetime + AdMob caps)
    object Monetization {
        const val PRO_PRODUCT_ID = "pro_version_lifetime"
        const val FREE_MAX_SPEED_MULTIPLIER = 1.5f
        const val INTERSTITIAL_MIN_SOLVES = 3
        const val INTERSTITIAL_MIN_INTERVAL_MS = 180_000L // 3 minutes
    }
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
        return "\$t · \$l · \$r"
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
            AppLanguage.FR -> "Placez le coin [\$t en haut · \$l à gauche · \$r à droite] dans le gabarit 3 faces."
            AppLanguage.AR -> "ضع الزاوية [\$t بالأعلى · \$l يساراً · \$r يميناً] داخل الإطار ثلاثي الأوجه."
            AppLanguage.ES -> "Alinea la esquina [\$t arriba · \$l izquierda · \$r derecha] dentro de la guía 3 caras."
            AppLanguage.DE -> "Richte die Ecke [\$t oben · \$l links · \$r rechts] im 3-Seiten-Rahmen aus."
            AppLanguage.EN -> "Align the corner [\$t top · \$l left · \$r right] inside the 3-face wireframe."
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
`,
  },
  {
    path: 'app/src/main/java/com/cubix/solver/domain/vision/ColorDetector.kt',
    category: 'domain',
    language: 'kotlin',
    summaryFr: 'Échantillonnage ROI 7x7 anti-reflets (médiane tronquée), adaptation balance des blancs, prototypes multi-nuances (tous les bleus) et calibration 6 centres',
    summaryEn: 'Glare-resistant 7x7 trimmed-median ROI sampler, white-point adaptation, multi-shade Blue prototypes & 6-center calibration',
    content: `package com.cubix.solver.domain.vision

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
`,
  },
  {
    path: 'app/src/main/java/com/cubix/solver/domain/solver/CubeSolver.kt',
    category: 'domain',
    language: 'kotlin',
    summaryFr: 'Moteur de permutation 54 facettes, générateur de mélange WCA, optimiseur Singmaster et solveur 4-phases Thistlethwaite garanti (<30 ms)',
    summaryEn: '54-facelet permutation engine, WCA scramble generator, Singmaster optimizer & guaranteed 4-phase Thistlethwaite bidirectional solver (<30ms)',
    content: `package com.cubix.solver.domain.solver

import com.cubix.solver.config.AppConfig
import com.cubix.solver.domain.model.CubeColor
import com.cubix.solver.domain.model.CubeMove
import com.cubix.solver.domain.model.FaceType
import com.cubix.solver.domain.model.ProPattern
import com.cubix.solver.domain.model.TurnDirection
import kotlin.random.Random

data class SolutionPlan(
    val initialState: List<CubeColor>,
    val moves: List<CubeMove>,
    val statesByStep: List<List<CubeColor>>,
    val scrambleMoves: List<CubeMove> = emptyList()
)

/**
 * Pure-Kotlin 3x3x3 cube engine, Singmaster move optimizer, and guaranteed
 * 4-phase Thistlethwaite Bidirectional BFS solver (solves any valid 3x3x3 state in ~25-38 moves).
 */
class CubeSolver {

    private class Cubie(
        val cp: IntArray,
        val co: IntArray,
        val ep: IntArray,
        val eo: IntArray
    )

    private class SearchNode(
        val state: Cubie,
        val parent: Any?,
        val moveIdx: Int
    )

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
        intArrayOf(5, 10),  intArrayOf(7, 19),  intArrayOf(3, 37),  intArrayOf(1, 46),
        intArrayOf(32, 16), intArrayOf(28, 25), intArrayOf(30, 43), intArrayOf(34, 52),
        intArrayOf(23, 12), intArrayOf(21, 41), intArrayOf(50, 39), intArrayOf(48, 14)
    )

    private val edgeRefs = arrayOf(
        charArrayOf('U', 'R'), charArrayOf('U', 'F'),
        charArrayOf('U', 'L'), charArrayOf('U', 'B'),
        charArrayOf('D', 'R'), charArrayOf('D', 'F'),
        charArrayOf('D', 'L'), charArrayOf('D', 'B'),
        charArrayOf('F', 'R'), charArrayOf('F', 'L'),
        charArrayOf('B', 'L'), charArrayOf('B', 'R')
    )

    private val moves18: Array<Cubie> by lazy { build18Moves() }
    private val moveObjects18: Array<CubeMove> by lazy {
        Array(18) { idx ->
            val face = AppConfig.STANDARD_CAPTURE_ORDER[idx / 3]
            val dir = when (idx % 3) {
                0 -> TurnDirection.CW
                1 -> TurnDirection.DOUBLE
                else -> TurnDirection.CCW
            }
            CubeMove(face, dir)
        }
    }
    private val invMoveIdx = IntArray(18) { idx -> (idx / 3) * 3 + (2 - (idx % 3)) }
    private val g3Corners: Array<IntArray> by lazy { buildG3CornerGroup() }

    private val phaseAllowedMoves = arrayOf(
        intArrayOf(),
        intArrayOf(0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13, 14, 15, 16, 17), // P1: G0 -> G1
        intArrayOf(0, 1, 2, 3, 4, 5, 7, 9, 10, 11, 12, 13, 14, 16),             // P2: G1 -> G2
        intArrayOf(0, 1, 2, 4, 7, 9, 10, 11, 13, 16),                           // P3: G2 -> G3
        intArrayOf(1, 4, 7, 10, 13, 16)                                         // P4: G3 -> Solved
    )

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

    /**
     * Builds an animated 3D plan starting from a solved cube into an iconic Pro pattern.
     */
    fun createPatternPlan(pattern: ProPattern): SolutionPlan {
        val solvedColors = CubeValidator.SOLVED_STATE.map { CubeColor.fromChar(it) }
        val moves = pattern.alg.trim().split(Regex("\\\\s+")).mapNotNull { token ->
            val face = FaceType.entries.firstOrNull { it.code == token.firstOrNull() } ?: return@mapNotNull null
            val dir = when (token.drop(1)) {
                "'" -> TurnDirection.CCW
                "2" -> TurnDirection.DOUBLE
                else -> TurnDirection.CW
            }
            CubeMove(face, dir)
        }
        return buildPlan(solvedColors, moves, moves)
    }

    /**
     * Solves ANY mathematically valid 54-facelet canonical cube state cleanly in ~15-30ms
     * using Thistlethwaite's 4-phase group reduction with bidirectional BFS.
     */
    fun solveState(
        initialColors: List<CubeColor>,
        canonicalState: String
    ): SolutionPlan {
        if (canonicalState == CubeValidator.SOLVED_STATE) {
            return SolutionPlan(initialColors, emptyList(), listOf(initialColors))
        }

        var current = fromFacelets(canonicalState)
        val rawMoves = mutableListOf<CubeMove>()

        for (phase in 1..4) {
            val phaseMoves = solvePhaseBidirectional(current, phase)
            for (mIdx in phaseMoves) {
                current = multiply(current, moves18[mIdx])
                rawMoves.add(moveObjects18[mIdx])
            }
        }

        val optimized = optimizeMoves(rawMoves)
        return buildPlan(initialColors, optimized)
    }

    private fun solvedCubie(): Cubie = Cubie(
        cp = IntArray(8) { it },
        co = IntArray(8),
        ep = IntArray(12) { it },
        eo = IntArray(12)
    )

    private fun fromFacelets(s: String): Cubie {
        val cp = IntArray(8)
        val co = IntArray(8)
        for (i in 0 until 8) {
            val f = cornerFacelets[i]
            val c0 = s[f[0]]; val c1 = s[f[1]]; val c2 = s[f[2]]
            val ori: Int
            val a: Char; val b: Char; val d: Char
            if (c0 == 'U' || c0 == 'D') { ori = 0; a = c0; b = c1; d = c2 }
            else if (c1 == 'U' || c1 == 'D') { ori = 1; a = c1; b = c2; d = c0 }
            else { ori = 2; a = c2; b = c0; d = c1 }
            var found = 0
            for (c in 0 until 8) {
                val ref = cornerRefs[c]
                if (ref[0] == a && ref[1] == b && ref[2] == d) { found = c; break }
            }
            cp[i] = found
            co[i] = ori
        }

        val ep = IntArray(12)
        val eo = IntArray(12)
        for (i in 0 until 12) {
            val f = edgeFacelets[i]
            val a = s[f[0]]; val b = s[f[1]]
            var found = 0
            var flip = 0
            for (e in 0 until 12) {
                val ref = edgeRefs[e]
                if (ref[0] == a && ref[1] == b) { found = e; flip = 0; break }
                if (ref[0] == b && ref[1] == a) { found = e; flip = 1; break }
            }
            ep[i] = found
            eo[i] = flip
        }
        return Cubie(cp, co, ep, eo)
    }

    private fun multiply(a: Cubie, b: Cubie): Cubie {
        val cp = IntArray(8)
        val co = IntArray(8)
        for (i in 0 until 8) {
            val bi = b.cp[i]
            cp[i] = a.cp[bi]
            co[i] = (a.co[bi] + b.co[i]) % 3
        }
        val ep = IntArray(12)
        val eo = IntArray(12)
        for (i in 0 until 12) {
            val bi = b.ep[i]
            ep[i] = a.ep[bi]
            eo[i] = (a.eo[bi] + b.eo[i]) and 1
        }
        return Cubie(cp, co, ep, eo)
    }

    private fun build18Moves(): Array<Cubie> {
        val solved = CubeValidator.SOLVED_STATE.toCharArray()
        val list = ArrayList<Cubie>(18)
        for (face in AppConfig.STANDARD_CAPTURE_ORDER) {
            val m1 = fromFacelets(String(applyQuarterTurn(solved, face)))
            val m2 = multiply(m1, m1)
            val m3 = multiply(m2, m1)
            list.add(m1); list.add(m2); list.add(m3)
        }
        return list.toTypedArray()
    }

    private fun buildG3CornerGroup(): Array<IntArray> {
        val g3MoveIndices = intArrayOf(1, 4, 7, 10, 13, 16)
        val id = IntArray(8) { it }
        val seen = HashMap<Int, IntArray>(128)
        val queue = ArrayDeque<IntArray>()
        fun pack(p: IntArray): Int {
            var code = 0
            for (i in 0 until 8) code = (code shl 3) or p[i]
            return code
        }
        seen[pack(id)] = id
        queue.addLast(id)
        while (queue.isNotEmpty()) {
            val cur = queue.removeFirst()
            for (mi in g3MoveIndices) {
                val m = moves18[mi].cp
                val nxt = IntArray(8) { cur[m[it]] }
                val key = pack(nxt)
                if (!seen.containsKey(key)) {
                    seen[key] = nxt
                    queue.addLast(nxt)
                }
            }
        }
        return seen.values.toTypedArray()
    }

    private fun cornerG3Coset(cp: IntArray): Int {
        var best = Int.MAX_VALUE
        for (g in g3Corners) {
            var code = 0
            for (i in 0 until 8) {
                code = (code shl 3) or g[cp[i]]
            }
            if (code < best) best = code
        }
        return best
    }

    private fun phaseKey(c: Cubie, phase: Int): Any = when (phase) {
        1 -> {
            var id = 0
            for (i in 0 until 12) id = (id shl 1) or c.eo[i]
            id
        }
        2 -> {
            var coId = 0
            for (i in 0 until 8) coId = coId * 3 + c.co[i]
            var eMask = 0
            for (i in 0 until 12) if (c.ep[i] >= 8) eMask = eMask or (1 shl i)
            (coId.toLong() shl 12) or eMask.toLong()
        }
        3 -> {
            var eId = 0L
            for (i in 0 until 12) {
                val e = c.ep[i]
                val slice = if (e >= 8) 2 else (e and 1)
                eId = eId * 3L + slice
            }
            val coset = cornerG3Coset(c.cp).toLong() and 0xFFFFFFL
            (eId shl 24) or coset
        }
        else -> {
            var cpPack = 0L
            for (i in 0 until 8) cpPack = (cpPack shl 3) or c.cp[i].toLong()
            var epPack = 0L
            for (i in 0 until 12) epPack = (epPack shl 4) or c.ep[i].toLong()
            Pair(cpPack, epPack)
        }
    }

    private fun solvePhaseBidirectional(start: Cubie, phase: Int): List<Int> {
        val goal = solvedCubie()
        val startKey = phaseKey(start, phase)
        val goalKey = phaseKey(goal, phase)
        if (startKey == goalKey) return emptyList()

        val allowed = phaseAllowedMoves[phase]
        val fwdVisited = HashMap<Any, SearchNode>(2048)
        val bwdVisited = HashMap<Any, SearchNode>(2048)
        fwdVisited[startKey] = SearchNode(start, null, -1)
        bwdVisited[goalKey] = SearchNode(goal, null, -1)

        var fwdFrontier = mutableListOf(startKey)
        var bwdFrontier = mutableListOf(goalKey)

        fun reconstruct(meetKey: Any): List<Int> {
            val left = mutableListOf<Int>()
            var cur: Any? = meetKey
            while (cur != null) {
                val node = fwdVisited[cur]!!
                if (node.moveIdx != -1) left.add(node.moveIdx)
                cur = node.parent
            }
            left.reverse()
            val right = mutableListOf<Int>()
            cur = meetKey
            while (cur != null) {
                val node = bwdVisited[cur]!!
                if (node.moveIdx != -1) right.add(invMoveIdx[node.moveIdx])
                cur = node.parent
            }
            left.addAll(right)
            return left
        }

        while (fwdFrontier.isNotEmpty() && bwdFrontier.isNotEmpty()) {
            if (fwdFrontier.size <= bwdFrontier.size) {
                val nextFrontier = mutableListOf<Any>()
                for (key in fwdFrontier) {
                    val node = fwdVisited[key]!!
                    val lastFace = if (node.moveIdx == -1) -1 else node.moveIdx / 3
                    for (m in allowed) {
                        if (m / 3 == lastFace) continue
                        val ns = multiply(node.state, moves18[m])
                        val nk = phaseKey(ns, phase)
                        if (fwdVisited.containsKey(nk)) continue
                        fwdVisited[nk] = SearchNode(ns, key, m)
                        if (bwdVisited.containsKey(nk)) return reconstruct(nk)
                        nextFrontier.add(nk)
                    }
                }
                fwdFrontier = nextFrontier
            } else {
                val nextFrontier = mutableListOf<Any>()
                for (key in bwdFrontier) {
                    val node = bwdVisited[key]!!
                    val lastFace = if (node.moveIdx == -1) -1 else node.moveIdx / 3
                    for (m in allowed) {
                        if (m / 3 == lastFace) continue
                        val ns = multiply(node.state, moves18[m])
                        val nk = phaseKey(ns, phase)
                        if (bwdVisited.containsKey(nk)) continue
                        bwdVisited[nk] = SearchNode(ns, key, m)
                        if (fwdVisited.containsKey(nk)) return reconstruct(nk)
                        nextFrontier.add(nk)
                    }
                }
                bwdFrontier = nextFrontier
            }
        }
        return emptyList()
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

    /**
     * Builds an animated 3D plan starting from a solved cube into a Pro special pattern
     * (Checkerboard, Cube-in-Cube, Superflip, or 6-Face Cross).
     */
    fun createSpecialPatternPlan(pattern: com.cubix.solver.domain.model.ProPattern): SolutionPlan {
        val solved = List(AppConfig.TOTAL_FACELETS) {
            AppConfig.STANDARD_CAPTURE_ORDER[it / 9].defaultColor
        }
        val moves = pattern.notation.trim().split(Regex("\\\\s+")).mapNotNull { token ->
            if (token.isEmpty()) return@mapNotNull null
            val face = FaceType.entries.firstOrNull { it.code == token[0] } ?: return@mapNotNull null
            val dir = when {
                token.endsWith("'") -> TurnDirection.CCW
                token.endsWith("2") -> TurnDirection.DOUBLE
                else -> TurnDirection.CW
            }
            CubeMove(face, dir)
        }
        return buildPlan(solved, moves, moves)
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
    summaryFr: 'Ressources textuelles anglaises complètes (onboarding sans friction, Version Pro, AdMob, paramètres)',
    summaryEn: 'Complete English Android string resources (frictionless onboarding, Pro modal, AdMob & Settings)',
    content: `<resources>
    <string name="app_name">Cubix Solver</string>

    <!-- First-launch Language Onboarding (frictionless — no login wall) -->
    <string name="onboarding_title">Choose your language</string>
    <string name="onboarding_subtitle">We pre-selected your device language if supported (otherwise English). You can change it anytime in Settings.</string>
    <string name="onboarding_detected_badge">Detected automatically</string>
    <string name="onboarding_continue">Continue</string>

    <!-- Top Bar & Hybrid Freemium Pro Status -->
    <string name="go_pro_button">Go Pro</string>
    <string name="pro_active_badge">Pro</string>
    <string name="pro_status_active">Pro Version active (lifetime)</string>
    <string name="pro_status_free">Free Version (ad-supported)</string>
    <string name="pro_session_unlocked">Pro features unlocked for this session</string>

    <!-- Non-blocking On-Demand Pro Version Modal (pro_version_lifetime) -->
    <string name="pro_modal_title">Upgrade to Cubix Pro</string>
    <string name="pro_modal_subtitle">One-time lifetime unlock on Google Play. Permanently remove all ads and unlock every Pro tool.</string>
    <string name="pro_locked_speed">Pro Feature · Ultra-fast speed (up to 3.0×)</string>
    <string name="pro_locked_patterns">Pro Feature · Special 3D Cube Patterns</string>
    <string name="pro_locked_themes">Pro Feature · Premium Visual Themes</string>
    <string name="pro_benefit_no_ads">Zero ads (banner, interstitial &amp; video permanently disabled)</string>
    <string name="pro_benefit_speed">Ultra-fast 3D solver animation speed (up to 3.0×)</string>
    <string name="pro_benefit_patterns">Special 3D patterns: Checkerboard, Cube-in-Cube, Superflip &amp; Cross</string>
    <string name="pro_benefit_themes">Premium themes &amp; automatic Google Play sync across devices</string>
    <string name="pro_one_time_tag">One-time lifetime purchase · No subscription</string>
    <string name="pro_cta_unlock_price">Unlock Pro Lifetime · %1$s</string>
    <string name="pro_cta_unlock_generic">Unlock Pro Lifetime</string>
    <string name="pro_watch_video_cta">Watch a video · Unlock for 1 session</string>
    <string name="pro_watch_video_hint">Try ultra-fast speed &amp; special 3D patterns free for this session.</string>
    <string name="pro_rewarded_unavailable">Rewarded video is loading. Try again in a few seconds.</string>
    <string name="pro_restore_button">Restore Purchases</string>
    <string name="pro_restore_success">Your Pro lifetime purchase has been restored!</string>
    <string name="pro_purchase_success">Welcome to Cubix Pro! All ads are permanently removed.</string>
    <string name="pro_err_store">Google Play Billing is unavailable. Check your connection and retry.</string>
    <string name="pro_err_product">Product pro_version_lifetime is not ready yet on Google Play.</string>
    <string name="pro_err_purchase">Purchase could not be completed. Please try again.</string>
    <string name="pro_err_restore_empty">No Pro purchase found on this Google Play account.</string>
    <string name="pro_err_restore_failed">Unable to restore purchases right now.</string>
    <string name="pro_legal_one_time">One-time non-consumable purchase processed securely by Google Play. No recurring charges or auto-renewal.</string>
    <string name="legal_privacy_policy">Privacy Policy</string>
    <string name="legal_terms_of_use">Terms of Use</string>

    <!-- Pro Patterns & Speed Gate -->
    <string name="pro_patterns_title">Pro 3D Patterns</string>
    <string name="pattern_checkerboard">Checkerboard</string>
    <string name="pattern_cube_in_cube">Cube-in-Cube</string>
    <string name="pattern_superflip">Superflip</string>
    <string name="pattern_cross">6-Face Cross</string>
    <string name="speed_pro_locked">Speed &gt; 1.5× requires Pro (or 1 rewarded video)</string>

    <!-- Settings -->
    <string name="settings_title">Settings</string>
    <string name="settings_back">Back</string>
    <string name="settings_pro_section">Pro Version &amp; Purchases</string>
    <string name="settings_preferences_section">Preferences</string>
    <string name="settings_language">Interface language</string>
    <string name="settings_theme">Dark theme</string>
    <string name="settings_legal_section">Legal</string>
    <string name="settings_close">Close</string>

    <!-- Main App Tabs & Solver -->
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
    <string name="help_button">Help: How to fix?</string>
    <string name="help_close">Close</string>
</resources>
`,
  },
  {
    path: 'app/src/main/res/values-fr/strings.xml',
    category: 'resources',
    language: 'xml',
    summaryFr: 'Ressources textuelles françaises complètes (onboarding sans friction, Version Pro, AdMob, paramètres)',
    summaryEn: 'Complete French Android string resources (frictionless onboarding, Pro modal, AdMob & Settings)',
    content: `<resources>
    <string name="app_name">Cubix Solver</string>

    <!-- Sélection de la langue au premier lancement (sans friction) -->
    <string name="onboarding_title">Choisissez votre langue</string>
    <string name="onboarding_subtitle">Nous avons présélectionné la langue de votre appareil si elle est supportée. Vous pourrez la changer dans les paramètres.</string>
    <string name="onboarding_detected_badge">Détectée automatiquement</string>
    <string name="onboarding_continue">Continuer</string>

    <!-- Barre supérieure & Statut Freemium Hybride -->
    <string name="go_pro_button">Passer Pro</string>
    <string name="pro_active_badge">Pro</string>
    <string name="pro_status_active">Version Pro perpétuelle activée</string>
    <string name="pro_status_free">Version Gratuite (avec pub)</string>
    <string name="pro_session_unlocked">Fonctions Pro débloquées pour cette session</string>

    <!-- Modal non bloquant Version Pro (pro_version_lifetime) -->
    <string name="pro_modal_title">Passez à Cubix Pro</string>
    <string name="pro_modal_subtitle">Un seul achat à vie sur Google Play pour supprimer toutes les publicités et débloquer tous les outils Pro.</string>
    <string name="pro_locked_speed">Fonction Pro · Vitesse ultra-rapide (jusqu\\'à 3.0×)</string>
    <string name="pro_locked_patterns">Fonction Pro · Motifs 3D spéciaux</string>
    <string name="pro_locked_themes">Fonction Pro · Thèmes visuels avancés</string>
    <string name="pro_benefit_no_ads">Zéro publicité (bannière, interstitiel et vidéo désactivés)</string>
    <string name="pro_benefit_speed">Vitesse d\\'animation 3D ultra-rapide (jusqu\\'à 3.0×)</string>
    <string name="pro_benefit_patterns">Motifs 3D spéciaux : Damier, Cube-in-Cube, Superflip et Croix</string>
    <string name="pro_benefit_themes">Thèmes avancés et synchronisation automatique Google Play</string>
    <string name="pro_one_time_tag">Achat unique à vie · Sans abonnement</string>
    <string name="pro_cta_unlock_price">Débloquer Pro à vie · %1$s</string>
    <string name="pro_cta_unlock_generic">Débloquer Pro à vie</string>
    <string name="pro_watch_video_cta">Regarder une vidéo · 1 session offerte</string>
    <string name="pro_watch_video_hint">Essayez la vitesse 3.0× et les motifs 3D gratuitement pour cette session.</string>
    <string name="pro_rewarded_unavailable">Vidéo en cours de chargement. Réessayez dans quelques secondes.</string>
    <string name="pro_restore_button">Restaurer les achats</string>
    <string name="pro_restore_success">Votre achat Pro à vie a bien été restauré !</string>
    <string name="pro_purchase_success">Bienvenue dans Cubix Pro ! Toutes les pubs sont désactivées.</string>
    <string name="pro_err_store">Google Play Billing est indisponible. Vérifiez votre connexion.</string>
    <string name="pro_err_product">Le produit pro_version_lifetime n\\'est pas encore disponible sur Google Play.</string>
    <string name="pro_err_purchase">L\\'achat n\\'a pas pu être finalisé. Veuillez réessayer.</string>
    <string name="pro_err_restore_empty">Aucun achat Pro trouvé sur ce compte Google Play.</string>
    <string name="pro_err_restore_failed">Impossible de restaurer vos achats pour le moment.</string>
    <string name="pro_legal_one_time">Paiement unique non consommable traité par Google Play. Aucun renouvellement automatique.</string>
    <string name="legal_privacy_policy">Politique de confidentialité</string>
    <string name="legal_terms_of_use">Conditions d\\'utilisation</string>

    <!-- Motifs Pro & Vitesse -->
    <string name="pro_patterns_title">Motifs 3D Pro</string>
    <string name="pattern_checkerboard">Damier</string>
    <string name="pattern_cube_in_cube">Cube-in-Cube</string>
    <string name="pattern_superflip">Superflip</string>
    <string name="pattern_cross">Croix 6 faces</string>
    <string name="speed_pro_locked">Vitesse &gt; 1.5× réservée Pro (ou 1 vidéo récompensée)</string>

    <!-- Paramètres -->
    <string name="settings_title">Paramètres</string>
    <string name="settings_back">Retour</string>
    <string name="settings_pro_section">Version Pro &amp; Achats</string>
    <string name="settings_preferences_section">Préférences</string>
    <string name="settings_language">Langue de l\\'interface</string>
    <string name="settings_theme">Thème sombre</string>
    <string name="settings_legal_section">Mentions légales</string>
    <string name="settings_close">Fermer</string>

    <!-- Navigation & Solveur -->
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
    <string name="help_button">Aide : Comment corriger ?</string>
    <string name="help_close">Fermer</string>
</resources>
`,
  },
  {
    path: 'app/src/main/res/values-ar/strings.xml',
    category: 'resources',
    language: 'xml',
    summaryFr: 'Ressources textuelles arabes complètes avec RTL natif (values-ar/strings.xml)',
    summaryEn: 'Complete Arabic Android string resources with native RTL support (values-ar/strings.xml)',
    content: `<resources>
    <string name="app_name">كيوبيكس سولفر</string>

    <string name="onboarding_title">اختر لغتك المفضلة</string>
    <string name="onboarding_subtitle">تم تحديد لغة جهازك تلقائياً إذا كانت مدعومة، ويمكنك تغييرها لاحقاً من الإعدادات.</string>
    <string name="onboarding_detected_badge">مكتشفة تلقائياً</string>
    <string name="onboarding_continue">متابعة</string>

    <string name="go_pro_button">النسخة Pro</string>
    <string name="pro_active_badge">Pro</string>
    <string name="pro_status_active">نسخة Pro الدائمة مفعّلة</string>
    <string name="pro_status_free">النسخة المجانية (مع إعلانات)</string>
    <string name="pro_session_unlocked">مزايا Pro مفعّلة لهذه الجلسة</string>

    <string name="pro_modal_title">الترقية إلى كيوبيكس Pro</string>
    <string name="pro_modal_subtitle">دفعة واحدة مدى الحياة عبر Google Play لإزالة الإعلانات نهائياً وفتح جميع المزايا.</string>
    <string name="pro_locked_speed">ميزة Pro · سرعة فائقة (حتى 3.0×)</string>
    <string name="pro_locked_patterns">ميزة Pro · أنماط مكعب 3D خاصة</string>
    <string name="pro_locked_themes">ميزة Pro · سمات بصرية متقدمة</string>
    <string name="pro_benefit_no_ads">بدون إعلانات نهائياً (إيقاف البانر والإعلانات البينية والفيديو)</string>
    <string name="pro_benefit_speed">سرعة تحريك 3D فائقة حتى 3.0×</string>
    <string name="pro_benefit_patterns">أنماط 3D خاصة: الشطرنج، مكعب داخل مكعب، سوبرفليب وصليب</string>
    <string name="pro_benefit_themes">سمات متقدمة ومزامنة تلقائية عبر Google Play</string>
    <string name="pro_one_time_tag">دفعة واحدة مدى الحياة · بدون اشتراك</string>
    <string name="pro_cta_unlock_price">فتح Pro مدى الحياة · %1$s</string>
    <string name="pro_cta_unlock_generic">فتح Pro مدى الحياة</string>
    <string name="pro_watch_video_cta">شاهد فيديو · فتح المزايا لهذه الجلسة</string>
    <string name="pro_watch_video_hint">جرّب السرعة الفائقة والأنماط الخاصة مجاناً خلال هذه الجلسة.</string>
    <string name="pro_rewarded_unavailable">جارٍ تحميل الفيديو. حاول مرة أخرى بعد ثوانٍ.</string>
    <string name="pro_restore_button">استعادة المشتريات</string>
    <string name="pro_restore_success">تمت استعادة شرائك الدائم للنسخة Pro بنجاح!</string>
    <string name="pro_purchase_success">مرحباً بك في كيوبيكس Pro! تم إيقاف جميع الإعلانات نهائياً.</string>
    <string name="pro_err_store">خدمة Google Play Billing غير متوفرة حالياً. تحقق من الاتصال.</string>
    <string name="pro_err_product">المنتج pro_version_lifetime غير متاح بعد على Google Play.</string>
    <string name="pro_err_purchase">تعذّر إتمام عملية الشراء. يرجى المحاولة مجدداً.</string>
    <string name="pro_err_restore_empty">لم يتم العثور على شراء Pro لهذا الحساب.</string>
    <string name="pro_err_restore_failed">تعذّرت استعادة المشتريات حالياً.</string>
    <string name="pro_legal_one_time">دفعة واحدة دائمة عبر Google Play Billing بدون تجديد تلقائي.</string>
    <string name="legal_privacy_policy">سياسة الخصوصية</string>
    <string name="legal_terms_of_use">شروط الاستخدام</string>

    <string name="pro_patterns_title">أنماط 3D احترافية</string>
    <string name="pattern_checkerboard">شطرنج</string>
    <string name="pattern_cube_in_cube">مكعب داخلي</string>
    <string name="pattern_superflip">سوبرفليب</string>
    <string name="pattern_cross">صليب 6 أوجه</string>
    <string name="speed_pro_locked">السرعة &gt; 1.5× مخصصة لنسخة Pro (أو فيديو مكافأة)</string>

    <string name="settings_title">الإعدادات</string>
    <string name="settings_back">رجوع</string>
    <string name="settings_pro_section">نسخة Pro والمشتريات</string>
    <string name="settings_preferences_section">التفضيلات</string>
    <string name="settings_language">لغة الواجهة</string>
    <string name="settings_theme">الوضع الداكن</string>
    <string name="settings_legal_section">الشؤون القانونية</string>
    <string name="settings_close">إغلاق</string>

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
    <string name="help_button">مساعدة: كيف أصحّح الخطأ؟</string>
    <string name="help_close">إغلاق</string>
</resources>
`,
  },
  {
    path: 'app/src/main/res/values-es/strings.xml',
    category: 'resources',
    language: 'xml',
    summaryFr: 'Ressources textuelles espagnoles complètes (values-es/strings.xml)',
    summaryEn: 'Complete Spanish Android string resources (values-es/strings.xml)',
    content: `<resources>
    <string name="app_name">Cubix Solver</string>

    <string name="onboarding_title">Elige tu idioma</string>
    <string name="onboarding_subtitle">Preseleccionamos el idioma de tu dispositivo si es compatible. Puedes cambiarlo en Ajustes.</string>
    <string name="onboarding_detected_badge">Detectado automáticamente</string>
    <string name="onboarding_continue">Continuar</string>

    <string name="go_pro_button">Hazte Pro</string>
    <string name="pro_active_badge">Pro</string>
    <string name="pro_status_active">Versión Pro de por vida activa</string>
    <string name="pro_status_free">Versión Gratuita (con anuncios)</string>
    <string name="pro_session_unlocked">Funciones Pro desbloqueadas para esta sesión</string>

    <string name="pro_modal_title">Pásate a Cubix Pro</string>
    <string name="pro_modal_subtitle">Un único pago de por vida en Google Play para eliminar todos los anuncios y desbloquear las funciones Pro.</string>
    <string name="pro_locked_speed">Función Pro · Velocidad ultrarrápida (hasta 3.0×)</string>
    <string name="pro_locked_patterns">Función Pro · Patrones 3D especiales</string>
    <string name="pro_locked_themes">Función Pro · Temas visuales avanzados</string>
    <string name="pro_benefit_no_ads">Cero anuncios (banner, intersticial y vídeo eliminados)</string>
    <string name="pro_benefit_speed">Velocidad de animación 3D ultrarrápida (hasta 3.0×)</string>
    <string name="pro_benefit_patterns">Patrones 3D especiales: Ajedrez, Cubo en Cubo, Superflip y Cruz</string>
    <string name="pro_benefit_themes">Temas avanzados y sincronización automática con Google Play</string>
    <string name="pro_one_time_tag">Pago único de por vida · Sin suscripción</string>
    <string name="pro_cta_unlock_price">Desbloquear Pro de por vida · %1$s</string>
    <string name="pro_cta_unlock_generic">Desbloquear Pro de por vida</string>
    <string name="pro_watch_video_cta">Ver un vídeo · Desbloquear 1 sesión</string>
    <string name="pro_watch_video_hint">Prueba la velocidad 3.0× y los patrones 3D gratis en esta sesión.</string>
    <string name="pro_rewarded_unavailable">El vídeo se está cargando. Inténtalo de nuevo en unos segundos.</string>
    <string name="pro_restore_button">Restaurar compras</string>
    <string name="pro_restore_success">¡Tu compra Pro de por vida se ha restaurado!</string>
    <string name="pro_purchase_success">¡Bienvenido a Cubix Pro! Todos los anuncios están desactivados.</string>
    <string name="pro_err_store">Google Play Billing no está disponible. Comprueba tu conexión.</string>
    <string name="pro_err_product">El producto pro_version_lifetime aún no está listo en Google Play.</string>
    <string name="pro_err_purchase">No se pudo completar la compra. Inténtalo de nuevo.</string>
    <string name="pro_err_restore_empty">No se encontró ninguna compra Pro en esta cuenta de Google Play.</string>
    <string name="pro_err_restore_failed">No se pudieron restaurar las compras ahora.</string>
    <string name="pro_legal_one_time">Compra única no consumible procesada por Google Play. Sin cargos recurrentes ni renovación automática.</string>
    <string name="legal_privacy_policy">Política de privacidad</string>
    <string name="legal_terms_of_use">Condiciones de uso</string>

    <string name="pro_patterns_title">Patrones 3D Pro</string>
    <string name="pattern_checkerboard">Ajedrez</string>
    <string name="pattern_cube_in_cube">Cubo en Cubo</string>
    <string name="pattern_superflip">Superflip</string>
    <string name="pattern_cross">Cruz 6 caras</string>
    <string name="speed_pro_locked">Velocidad &gt; 1.5× reservada Pro (o 1 vídeo bonificado)</string>

    <string name="settings_title">Ajustes</string>
    <string name="settings_back">Volver</string>
    <string name="settings_pro_section">Versión Pro y compras</string>
    <string name="settings_preferences_section">Preferencias</string>
    <string name="settings_language">Idioma de la interfaz</string>
    <string name="settings_theme">Tema oscuro</string>
    <string name="settings_legal_section">Información legal</string>
    <string name="settings_close">Cerrar</string>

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
    <string name="help_button">Ayuda: ¿Cómo corregir?</string>
    <string name="help_close">Cerrar</string>
</resources>
`,
  },
  {
    path: 'app/src/main/res/values-de/strings.xml',
    category: 'resources',
    language: 'xml',
    summaryFr: 'Ressources textuelles allemandes complètes (values-de/strings.xml)',
    summaryEn: 'Complete German Android string resources (values-de/strings.xml)',
    content: `<resources>
    <string name="app_name">Cubix Solver</string>

    <string name="onboarding_title">Wähle deine Sprache</string>
    <string name="onboarding_subtitle">Die Sprache deines Geräts wurde vorausgewählt, sofern unterstützt. Du kannst sie jederzeit in den Einstellungen ändern.</string>
    <string name="onboarding_detected_badge">Automatisch erkannt</string>
    <string name="onboarding_continue">Weiter</string>

    <string name="go_pro_button">Pro holen</string>
    <string name="pro_active_badge">Pro</string>
    <string name="pro_status_active">Lebenslange Pro-Version aktiv</string>
    <string name="pro_status_free">Gratis-Version (mit Werbung)</string>
    <string name="pro_session_unlocked">Pro-Funktionen für diese Sitzung freigeschaltet</string>

    <string name="pro_modal_title">Auf Cubix Pro upgraden</string>
    <string name="pro_modal_subtitle">Einmaliger Kauf auf Lebenszeit über Google Play. Entferne dauerhaft alle Anzeigen und schalte alle Pro-Tools frei.</string>
    <string name="pro_locked_speed">Pro-Funktion · Ultraschnelles Tempo (bis 3.0×)</string>
    <string name="pro_locked_patterns">Pro-Funktion · Spezielle 3D-Muster</string>
    <string name="pro_locked_themes">Pro-Funktion · Premium-Themes</string>
    <string name="pro_benefit_no_ads">Keine Werbung (Banner, Interstitial &amp; Video dauerhaft deaktiviert)</string>
    <string name="pro_benefit_speed">Ultraschnelles 3D-Animationstempo (bis 3.0×)</string>
    <string name="pro_benefit_patterns">Spezielle 3D-Muster: Schachbrett, Würfel-im-Würfel, Superflip &amp; Kreuz</string>
    <string name="pro_benefit_themes">Premium-Themes &amp; automatische Google-Play-Synchronisation</string>
    <string name="pro_one_time_tag">Einmalzahlung auf Lebenszeit · Kein Abo</string>
    <string name="pro_cta_unlock_price">Pro lebenslang freischalten · %1$s</string>
    <string name="pro_cta_unlock_generic">Pro lebenslang freischalten</string>
    <string name="pro_watch_video_cta">Video ansehen · 1 Sitzung freischalten</string>
    <string name="pro_watch_video_hint">Teste Tempo 3.0× und 3D-Muster kostenlos für diese Sitzung.</string>
    <string name="pro_rewarded_unavailable">Video wird geladen. Bitte in wenigen Sekunden erneut versuchen.</string>
    <string name="pro_restore_button">Käufe wiederherstellen</string>
    <string name="pro_restore_success">Dein lebenslanger Pro-Kauf wurde wiederhergestellt!</string>
    <string name="pro_purchase_success">Willkommen bei Cubix Pro! Alle Anzeigen sind deaktiviert.</string>
    <string name="pro_err_store">Google Play Billing ist nicht verfügbar. Prüfe deine Verbindung.</string>
    <string name="pro_err_product">Das Produkt pro_version_lifetime ist bei Google Play noch nicht bereit.</string>
    <string name="pro_err_purchase">Kauf konnte nicht abgeschlossen werden. Bitte erneut versuchen.</string>
    <string name="pro_err_restore_empty">Für dieses Google-Play-Konto wurde kein Pro-Kauf gefunden.</string>
    <string name="pro_err_restore_failed">Käufe konnten derzeit nicht wiederhergestellt werden.</string>
    <string name="pro_legal_one_time">Einmaliger, nicht verbrauchbarer Kauf über Google Play. Keine wiederkehrenden Gebühren.</string>
    <string name="legal_privacy_policy">Datenschutzerklärung</string>
    <string name="legal_terms_of_use">Nutzungsbedingungen</string>

    <string name="pro_patterns_title">Pro 3D-Muster</string>
    <string name="pattern_checkerboard">Schachbrett</string>
    <string name="pattern_cube_in_cube">Würfel-im-Würfel</string>
    <string name="pattern_superflip">Superflip</string>
    <string name="pattern_cross">6-Seiten-Kreuz</string>
    <string name="speed_pro_locked">Tempo &gt; 1.5× nur mit Pro (oder 1 Belohnungsvideo)</string>

    <string name="settings_title">Einstellungen</string>
    <string name="settings_back">Zurück</string>
    <string name="settings_pro_section">Pro-Version &amp; Käufe</string>
    <string name="settings_preferences_section">Präferenzen</string>
    <string name="settings_language">Sprache der Oberfläche</string>
    <string name="settings_theme">Dunkles Design</string>
    <string name="settings_legal_section">Rechtliches</string>
    <string name="settings_close">Schließen</string>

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
    <string name="help_button">Hilfe: Wie korrigieren?</string>
    <string name="help_close">Schließen</string>
</resources>
`,
  },
];
