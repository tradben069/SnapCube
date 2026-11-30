import java.util.Properties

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
    return value.replace("\\", "\\\\").replace("\"", "\\\"")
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
            "\"${resolveBuildConfig("PRIVACY_POLICY_URL", "https://cubixstudio.app/privacy")}\""
        )
        buildConfigField(
            "String",
            "TERMS_OF_SERVICE_URL",
            "\"${resolveBuildConfig("TERMS_OF_SERVICE_URL", "https://cubixstudio.app/terms")}\""
        )
    }

    buildTypes {
        debug {
            // Strictly official Google AdMob test IDs in debug builds
            manifestPlaceholders["ADMOB_APP_ID"] = testAdMobAppId
            buildConfigField("String", "ADMOB_BANNER_ID", "\"$testAdMobBannerId\"")
            buildConfigField("String", "ADMOB_INTERSTITIAL_ID", "\"$testAdMobInterstitialId\"")
            buildConfigField("String", "ADMOB_REWARDED_ID", "\"$testAdMobRewardedId\"")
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
                "\"${resolveBuildConfig("ADMOB_BANNER_ID")}\""
            )
            buildConfigField(
                "String",
                "ADMOB_INTERSTITIAL_ID",
                "\"${resolveBuildConfig("ADMOB_INTERSTITIAL_ID")}\""
            )
            buildConfigField(
                "String",
                "ADMOB_REWARDED_ID",
                "\"${resolveBuildConfig("ADMOB_REWARDED_ID")}\""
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
    implementation("androidx.camera:camera-core:$cameraxVersion")
    implementation("androidx.camera:camera-camera2:$cameraxVersion")
    implementation("androidx.camera:camera-lifecycle:$cameraxVersion")
    implementation("androidx.camera:camera-view:$cameraxVersion")
    // Provides ListenableFuture for ProcessCameraProvider (avoids empty listenablefuture:9999.0 stub conflict)
    implementation("com.google.guava:guava:33.3.1-android")

    // Kotlin Coroutines
    implementation("org.jetbrains.kotlinx:kotlinx-coroutines-android:1.9.0")
    implementation("org.jetbrains.kotlinx:kotlinx-coroutines-core:1.9.0")

    debugImplementation("androidx.compose.ui:ui-tooling")
}
