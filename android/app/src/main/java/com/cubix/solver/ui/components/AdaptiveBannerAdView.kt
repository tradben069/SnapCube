package com.cubix.solver.ui.components

import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.runtime.Composable
import androidx.compose.runtime.DisposableEffect
import androidx.compose.runtime.remember
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.platform.LocalConfiguration
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.viewinterop.AndroidView
import com.cubix.solver.BuildConfig
import com.google.android.gms.ads.AdRequest
import com.google.android.gms.ads.AdSize
import com.google.android.gms.ads.AdView

/**
 * Anchored Adaptive Banner AdView for non-Pro users.
 * Must NEVER be composed when isProUser == true.
 * Uses AdSize.getCurrentOrientationAnchoredAdaptiveBannerAdSize and destroys cleanly on disposal.
 */
@Composable
fun AdaptiveBannerAdView(
    modifier: Modifier = Modifier
) {
    val adUnitId = BuildConfig.ADMOB_BANNER_ID
    if (adUnitId.isBlank()) return

    val context = LocalContext.current
    val screenWidthDp = LocalConfiguration.current.screenWidthDp.coerceAtLeast(320)

    val adView = remember(adUnitId, screenWidthDp) {
        AdView(context).apply {
            this.adUnitId = adUnitId
            val adaptiveSize = AdSize.getCurrentOrientationAnchoredAdaptiveBannerAdSize(
                context,
                screenWidthDp
            )
            setAdSize(adaptiveSize)
            loadAd(AdRequest.Builder().build())
        }
    }

    DisposableEffect(adView) {
        onDispose {
            adView.destroy()
        }
    }

    Box(
        modifier = modifier.fillMaxWidth(),
        contentAlignment = Alignment.Center
    ) {
        AndroidView(
            factory = { adView },
            modifier = Modifier.fillMaxWidth()
        )
    }
}
