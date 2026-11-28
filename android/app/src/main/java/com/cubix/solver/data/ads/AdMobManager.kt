package com.cubix.solver.data.ads

import android.app.Activity
import android.content.Context
import com.cubix.solver.BuildConfig
import com.cubix.solver.config.AppConfig
import com.cubix.solver.data.preferences.PreferencesRepository
import com.google.android.gms.ads.AdError
import com.google.android.gms.ads.AdRequest
import com.google.android.gms.ads.FullScreenContentCallback
import com.google.android.gms.ads.LoadAdError
import com.google.android.gms.ads.MobileAds
import com.google.android.gms.ads.interstitial.InterstitialAd
import com.google.android.gms.ads.interstitial.InterstitialAdLoadCallback
import com.google.android.gms.ads.rewarded.RewardedAd
import com.google.android.gms.ads.rewarded.RewardedAdLoadCallback
import kotlinx.coroutines.CoroutineScope
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.SupervisorJob
import kotlinx.coroutines.launch
import kotlinx.coroutines.withContext

/**
 * Centralized Google AdMob controller (play-services-ads 23.6.0).
 *
 * Strict Hybrid Freemium Guarantees:
 * 1. If isProUser == true: MobileAds.initialize() is NEVER called, cached ads are purged,
 *    and ZERO ad network requests are emitted.
 * 2. Interstitial ads are preloaded in the background and shown ONLY after completing a full
 *    cube solve, capped to at most once every 3 completed solves OR once every 3 minutes.
 *    Never displayed during camera scanning.
 * 3. Rewarded ads allow free users to unlock Pro features temporarily for the current session.
 */
class AdMobManager(
    context: Context,
    private val preferencesRepository: PreferencesRepository
) {
    private val appContext = context.applicationContext
    private val scope = CoroutineScope(SupervisorJob() + Dispatchers.Main.immediate)

    @Volatile
    private var isProUser: Boolean = false

    @Volatile
    private var isSdkInitialized: Boolean = false

    private var isInitializingSdk: Boolean = false
    private var isLoadingInterstitial: Boolean = false
    private var isLoadingRewarded: Boolean = false

    private var interstitialAd: InterstitialAd? = null
    private var rewardedAd: RewardedAd? = null

    fun syncProStatus(isPro: Boolean) {
        isProUser = isPro
        if (isPro) {
            // Pro user: purge any in-memory ads immediately and never initialize AdMob
            interstitialAd = null
            rewardedAd = null
            return
        }
        ensureInitializedAndPreload()
    }

    private fun ensureInitializedAndPreload() {
        if (isProUser) return
        if (isSdkInitialized) {
            preloadInterstitial()
            preloadRewarded()
            return
        }
        if (isInitializingSdk) return
        isInitializingSdk = true

        scope.launch {
            withContext(Dispatchers.IO) {
                MobileAds.initialize(appContext)
            }
            isInitializingSdk = false
            isSdkInitialized = true
            if (!isProUser) {
                preloadInterstitial()
                preloadRewarded()
            }
        }
    }

    private fun preloadInterstitial() {
        if (isProUser || !isSdkInitialized || interstitialAd != null || isLoadingInterstitial) return
        val adUnitId = BuildConfig.ADMOB_INTERSTITIAL_ID
        if (adUnitId.isBlank()) return

        isLoadingInterstitial = true
        val request = AdRequest.Builder().build()
        InterstitialAd.load(
            appContext,
            adUnitId,
            request,
            object : InterstitialAdLoadCallback() {
                override fun onAdLoaded(ad: InterstitialAd) {
                    isLoadingInterstitial = false
                    if (!isProUser) {
                        interstitialAd = ad
                    }
                }

                override fun onAdFailedToLoad(error: LoadAdError) {
                    isLoadingInterstitial = false
                    interstitialAd = null
                }
            }
        )
    }

    private fun preloadRewarded() {
        if (isProUser || !isSdkInitialized || rewardedAd != null || isLoadingRewarded) return
        val adUnitId = BuildConfig.ADMOB_REWARDED_ID
        if (adUnitId.isBlank()) return

        isLoadingRewarded = true
        val request = AdRequest.Builder().build()
        RewardedAd.load(
            appContext,
            adUnitId,
            request,
            object : RewardedAdLoadCallback() {
                override fun onAdLoaded(ad: RewardedAd) {
                    isLoadingRewarded = false
                    if (!isProUser) {
                        rewardedAd = ad
                    }
                }

                override fun onAdFailedToLoad(error: LoadAdError) {
                    isLoadingRewarded = false
                    rewardedAd = null
                }
            }
        )
    }

    /**
     * Called strictly AFTER a full cube solve has finished.
     * Enforces frequency cap: max 1 interstitial every 3 completed solves OR every 3 minutes.
     */
    fun maybeShowInterstitialAfterSolve(activity: Activity) {
        if (isProUser || activity.isFinishing || activity.isDestroyed) return
        scope.launch {
            val capState = preferencesRepository.recordCompletedSolveAndReadAdCap()
            val now = System.currentTimeMillis()
            val enoughSolves = capState.solvesSinceLastAd >= AppConfig.Monetization.INTERSTITIAL_MIN_SOLVES
            val enoughTime = capState.lastInterstitialTimestampMs > 0L &&
                (now - capState.lastInterstitialTimestampMs) >= AppConfig.Monetization.INTERSTITIAL_MIN_INTERVAL_MS

            if (!enoughSolves && !enoughTime) {
                preloadInterstitial()
                return@launch
            }

            val ad = interstitialAd
            if (ad == null) {
                preloadInterstitial()
                return@launch
            }

            interstitialAd = null
            preferencesRepository.markInterstitialShown(now)
            ad.fullScreenContentCallback = object : FullScreenContentCallback() {
                override fun onAdDismissedFullScreenContent() {
                    preloadInterstitial()
                }

                override fun onAdFailedToShowFullScreenContent(adError: AdError) {
                    preloadInterstitial()
                }
            }
            ad.show(activity)
        }
    }

    /**
     * Displays a Rewarded video ad allowing a free user to unlock Pro features for 1 session.
     */
    fun showRewardedAd(
        activity: Activity,
        onRewardEarned: () -> Unit,
        onUnavailable: () -> Unit
    ) {
        if (isProUser) {
            onRewardEarned()
            return
        }
        if (activity.isFinishing || activity.isDestroyed) {
            onUnavailable()
            return
        }

        val ad = rewardedAd
        if (ad == null) {
            ensureInitializedAndPreload()
            onUnavailable()
            return
        }

        rewardedAd = null
        ad.fullScreenContentCallback = object : FullScreenContentCallback() {
            override fun onAdDismissedFullScreenContent() {
                preloadRewarded()
            }

            override fun onAdFailedToShowFullScreenContent(adError: AdError) {
                preloadRewarded()
            }
        }
        ad.show(activity) {
            onRewardEarned()
        }
    }
}
