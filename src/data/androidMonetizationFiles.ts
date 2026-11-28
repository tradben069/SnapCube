import { AndroidSourceFile } from './androidCoreFiles';

export const ANDROID_MONETIZATION_FILES: AndroidSourceFile[] = [
  {
    path: 'app/src/main/java/com/cubix/solver/CubixApplication.kt',
    category: 'config',
    language: 'kotlin',
    summaryFr: 'Application Android Freemium Hybride : initialise Play Billing et conditionne strictement AdMob à !isProUser',
    summaryEn: 'Hybrid Freemium Application class: initializes Google Play Billing and strictly gates AdMob initialization on !isProUser',
    content: `package com.cubix.solver

import android.app.Application
import com.cubix.solver.data.ads.AdMobManager
import com.cubix.solver.data.billing.ProBillingManager
import com.cubix.solver.data.preferences.PreferencesRepository
import kotlinx.coroutines.CoroutineScope
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.SupervisorJob
import kotlinx.coroutines.flow.collectLatest
import kotlinx.coroutines.launch

/**
 * Application entrypoint for Hybrid Freemium architecture:
 * - Instantiates PreferencesRepository, ProBillingManager, and AdMobManager.
 * - Syncs one-time Google Play purchase (pro_version_lifetime) automatically at startup.
 * - Strictly guarantees ZERO AdMob SDK initialization or ad network requests when isProUser == true.
 */
class CubixApplication : Application() {

    private val appScope = CoroutineScope(SupervisorJob() + Dispatchers.Main.immediate)

    lateinit var preferencesRepository: PreferencesRepository
        private set

    lateinit var proBillingManager: ProBillingManager
        private set

    lateinit var adMobManager: AdMobManager
        private set

    override fun onCreate() {
        super.onCreate()

        preferencesRepository = PreferencesRepository(this)
        proBillingManager = ProBillingManager(this, preferencesRepository)
        adMobManager = AdMobManager(this, preferencesRepository)

        // Start Play Billing sync immediately (loads local Pro cache first, then queries Google Play)
        proBillingManager.start()

        // Observe reactive Pro status: initialize/preload AdMob ONLY when isProUser == false
        appScope.launch {
            proBillingManager.isProUser.collectLatest { isPro ->
                adMobManager.syncProStatus(isPro)
            }
        }
    }
}
`,
  },
  {
    path: 'app/src/main/java/com/cubix/solver/data/preferences/PreferencesRepository.kt',
    category: 'config',
    language: 'kotlin',
    summaryFr: 'Jetpack DataStore : sélection de langue au premier lancement, thème, cache local isProUser et plafond interstitiel',
    summaryEn: 'Jetpack DataStore Preferences: first-launch language onboarding, theme, local isProUser cache & interstitial frequency cap',
    content: `package com.cubix.solver.data.preferences

import android.content.Context
import android.content.res.Resources
import androidx.datastore.core.DataStore
import androidx.datastore.preferences.core.Preferences
import androidx.datastore.preferences.core.booleanPreferencesKey
import androidx.datastore.preferences.core.edit
import androidx.datastore.preferences.core.intPreferencesKey
import androidx.datastore.preferences.core.longPreferencesKey
import androidx.datastore.preferences.core.stringPreferencesKey
import androidx.datastore.preferences.preferencesDataStore
import com.cubix.solver.domain.model.AppLanguage
import kotlinx.coroutines.flow.Flow
import kotlinx.coroutines.flow.first
import kotlinx.coroutines.flow.map

private val Context.cubixDataStore: DataStore<Preferences> by preferencesDataStore(
    name = "cubix_solver_preferences"
)

data class AppPreferencesState(
    val hasCompletedLanguageOnboarding: Boolean,
    val selectedLanguage: AppLanguage,
    val detectedSystemLanguage: AppLanguage,
    val isDarkTheme: Boolean,
    val isProUser: Boolean
)

data class AdCapState(
    val solvesSinceLastAd: Int,
    val lastInterstitialTimestampMs: Long
)

/**
 * Persists frictionless startup state, locale, theme, cached Pro entitlement,
 * and interstitial frequency-capping counters using Jetpack DataStore.
 */
class PreferencesRepository(private val context: Context) {

    private object Keys {
        val HAS_COMPLETED_LANGUAGE_ONBOARDING = booleanPreferencesKey("has_completed_language_onboarding")
        val SELECTED_LANGUAGE_TAG = stringPreferencesKey("selected_language_tag")
        val IS_DARK_THEME = booleanPreferencesKey("is_dark_theme")
        val IS_PRO_USER = booleanPreferencesKey("is_pro_user")
        val SOLVES_SINCE_LAST_AD = intPreferencesKey("solves_since_last_ad")
        val LAST_INTERSTITIAL_TIMESTAMP_MS = longPreferencesKey("last_interstitial_timestamp_ms")
    }

    val isProUserFlow: Flow<Boolean> = context.cubixDataStore.data.map { prefs ->
        prefs[Keys.IS_PRO_USER] ?: false
    }

    /**
     * Detects Android system locale: returns matching AppLanguage if supported,
     * otherwise falls back strictly to English ('en').
     */
    fun detectSystemLanguage(): AppLanguage {
        val locales = Resources.getSystem().configuration.locales
        for (i in 0 until locales.size()) {
            val tag = locales[i]?.toLanguageTag()
            val base = tag?.lowercase()?.substringBefore('-')?.substringBefore('_')
            val matched = AppLanguage.entries.firstOrNull { it.tag == base }
            if (matched != null) return matched
        }
        return AppLanguage.EN
    }

    suspend fun loadInitialPreferences(): AppPreferencesState {
        val prefs = context.cubixDataStore.data.first()
        val detected = detectSystemLanguage()
        val completed = prefs[Keys.HAS_COMPLETED_LANGUAGE_ONBOARDING] ?: false
        val savedTag = prefs[Keys.SELECTED_LANGUAGE_TAG]
        val activeLanguage = if (completed && !savedTag.isNullOrBlank()) {
            AppLanguage.fromTag(savedTag)
        } else {
            detected
        }
        return AppPreferencesState(
            hasCompletedLanguageOnboarding = completed,
            selectedLanguage = activeLanguage,
            detectedSystemLanguage = detected,
            isDarkTheme = prefs[Keys.IS_DARK_THEME] ?: true,
            isProUser = prefs[Keys.IS_PRO_USER] ?: false
        )
    }

    suspend fun completeLanguageOnboarding(language: AppLanguage) {
        context.cubixDataStore.edit { prefs ->
            prefs[Keys.HAS_COMPLETED_LANGUAGE_ONBOARDING] = true
            prefs[Keys.SELECTED_LANGUAGE_TAG] = language.tag
        }
    }

    suspend fun saveLanguage(language: AppLanguage) {
        context.cubixDataStore.edit { prefs ->
            prefs[Keys.SELECTED_LANGUAGE_TAG] = language.tag
        }
    }

    suspend fun saveDarkTheme(isDark: Boolean) {
        context.cubixDataStore.edit { prefs ->
            prefs[Keys.IS_DARK_THEME] = isDark
        }
    }

    suspend fun setProUserCached(isPro: Boolean) {
        context.cubixDataStore.edit { prefs ->
            prefs[Keys.IS_PRO_USER] = isPro
        }
    }

    suspend fun recordCompletedSolveAndReadAdCap(): AdCapState {
        var solves = 0
        var lastTs = 0L
        context.cubixDataStore.edit { prefs ->
            solves = (prefs[Keys.SOLVES_SINCE_LAST_AD] ?: 0) + 1
            lastTs = prefs[Keys.LAST_INTERSTITIAL_TIMESTAMP_MS] ?: 0L
            prefs[Keys.SOLVES_SINCE_LAST_AD] = solves
        }
        return AdCapState(solvesSinceLastAd = solves, lastInterstitialTimestampMs = lastTs)
    }

    suspend fun markInterstitialShown(timestampMs: Long) {
        context.cubixDataStore.edit { prefs ->
            prefs[Keys.SOLVES_SINCE_LAST_AD] = 0
            prefs[Keys.LAST_INTERSTITIAL_TIMESTAMP_MS] = timestampMs
        }
    }
}
`,
  },
  {
    path: 'app/src/main/java/com/cubix/solver/data/billing/ProBillingManager.kt',
    category: 'config',
    language: 'kotlin',
    summaryFr: 'Google Play Billing (billing-ktx 7.1.1) : achat unique pro_version_lifetime, StateFlow isProUser, synchronisation auto et restauration',
    summaryEn: 'Google Play Billing (billing-ktx 7.1.1): one-time pro_version_lifetime purchase, reactive StateFlow isProUser, startup auto-sync & restore',
    content: `package com.cubix.solver.data.billing

import android.app.Activity
import android.content.Context
import com.android.billingclient.api.AcknowledgePurchaseParams
import com.android.billingclient.api.BillingClient
import com.android.billingclient.api.BillingClientStateListener
import com.android.billingclient.api.BillingFlowParams
import com.android.billingclient.api.BillingResult
import com.android.billingclient.api.PendingPurchasesParams
import com.android.billingclient.api.ProductDetails
import com.android.billingclient.api.Purchase
import com.android.billingclient.api.PurchasesUpdatedListener
import com.android.billingclient.api.QueryProductDetailsParams
import com.android.billingclient.api.QueryPurchasesParams
import com.android.billingclient.api.acknowledgePurchase
import com.android.billingclient.api.queryProductDetails
import com.android.billingclient.api.queryPurchasesAsync
import com.cubix.solver.config.AppConfig
import com.cubix.solver.data.preferences.PreferencesRepository
import com.cubix.solver.domain.model.BillingErrorKind
import kotlinx.coroutines.CoroutineScope
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.SupervisorJob
import kotlinx.coroutines.flow.MutableStateFlow
import kotlinx.coroutines.flow.StateFlow
import kotlinx.coroutines.flow.asStateFlow
import kotlinx.coroutines.flow.first
import kotlinx.coroutines.launch

sealed interface ProPurchaseEvent {
    data object Purchased : ProPurchaseEvent
    data object Restored : ProPurchaseEvent
    data object Cancelled : ProPurchaseEvent
    data class Error(val kind: BillingErrorKind) : ProPurchaseEvent
}

/**
 * Manages the single non-consumable lifetime product ("pro_version_lifetime")
 * via Android Google Play Billing Library (billing-ktx 7.1.1).
 *
 * - Exposes global reactive StateFlow<Boolean> isProUser persisted locally in DataStore.
 * - Automatically synchronizes with Google Play at startup (queryPurchasesAsync) so users
 *   keep their Pro status across reinstalls or new devices.
 * - Dynamically resolves localized currency price from ProductDetails (zero hardcoded prices).
 */
class ProBillingManager(
    context: Context,
    private val preferencesRepository: PreferencesRepository
) : PurchasesUpdatedListener {

    private val appContext = context.applicationContext
    private val scope = CoroutineScope(SupervisorJob() + Dispatchers.Main.immediate)

    private val _isProUser = MutableStateFlow(false)
    val isProUser: StateFlow<Boolean> = _isProUser.asStateFlow()

    private val _formattedProPrice = MutableStateFlow<String?>(null)
    val formattedProPrice: StateFlow<String?> = _formattedProPrice.asStateFlow()

    private val _isBusy = MutableStateFlow(false)
    val isBusy: StateFlow<Boolean> = _isBusy.asStateFlow()

    private var cachedProductDetails: ProductDetails? = null
    private var pendingPurchaseCallback: ((ProPurchaseEvent) -> Unit)? = null

    private val billingClient: BillingClient = BillingClient.newBuilder(appContext)
        .setListener(this)
        .enablePendingPurchases(
            PendingPurchasesParams.newBuilder()
                .enableOneTimeProducts()
                .build()
        )
        .build()

    fun start() {
        scope.launch {
            val cachedPro = preferencesRepository.isProUserFlow.first()
            _isProUser.value = cachedPro
            connectAndSync()
        }
    }

    private fun connectAndSync(onReady: (() -> Unit)? = null) {
        if (billingClient.isReady) {
            scope.launch {
                queryProProductDetails()
                syncOwnedPurchasesInternal(notifyRestore = false)
                onReady?.invoke()
            }
            return
        }

        billingClient.startConnection(object : BillingClientStateListener {
            override fun onBillingSetupFinished(result: BillingResult) {
                if (result.responseCode == BillingClient.BillingResponseCode.OK) {
                    scope.launch {
                        queryProProductDetails()
                        syncOwnedPurchasesInternal(notifyRestore = false)
                        onReady?.invoke()
                    }
                } else {
                    onReady?.invoke()
                }
            }

            override fun onBillingServiceDisconnected() {
                // Next user action or startup check will reconnect cleanly.
            }
        })
    }

    private suspend fun queryProProductDetails(): ProductDetails? {
        if (!billingClient.isReady) return null
        val product = QueryProductDetailsParams.Product.newBuilder()
            .setProductId(AppConfig.Monetization.PRO_PRODUCT_ID)
            .setProductType(BillingClient.ProductType.INAPP)
            .build()
        val params = QueryProductDetailsParams.newBuilder()
            .setProductList(listOf(product))
            .build()

        val result = billingClient.queryProductDetails(params)
        if (result.billingResult.responseCode == BillingClient.BillingResponseCode.OK) {
            val details = result.productDetailsList?.firstOrNull {
                it.productId == AppConfig.Monetization.PRO_PRODUCT_ID
            }
            if (details != null) {
                cachedProductDetails = details
                _formattedProPrice.value = details.oneTimePurchaseOfferDetails?.formattedPrice
            }
            return details
        }
        return cachedProductDetails
    }

    /**
     * Queries Google Play for active one-time purchases (ProductType.INAPP) and acknowledges
     * any unacknowledged Pro entitlement. Keeps DataStore and StateFlow<Boolean> in sync.
     */
    private suspend fun syncOwnedPurchasesInternal(notifyRestore: Boolean): ProPurchaseEvent? {
        if (!billingClient.isReady) {
            return if (notifyRestore) ProPurchaseEvent.Error(BillingErrorKind.STORE_UNAVAILABLE) else null
        }

        val params = QueryPurchasesParams.newBuilder()
            .setProductType(BillingClient.ProductType.INAPP)
            .build()
        val purchasesResult = billingClient.queryPurchasesAsync(params)
        if (purchasesResult.billingResult.responseCode != BillingClient.BillingResponseCode.OK) {
            return if (notifyRestore) ProPurchaseEvent.Error(BillingErrorKind.RESTORE_FAILED) else null
        }

        val ownedPro = purchasesResult.purchasesList.firstOrNull { purchase ->
            purchase.products.contains(AppConfig.Monetization.PRO_PRODUCT_ID) &&
                purchase.purchaseState == Purchase.PurchaseState.PURCHASED
        }

        if (ownedPro != null) {
            acknowledgeIfNeeded(ownedPro)
            updateProStatus(true)
            return if (notifyRestore) ProPurchaseEvent.Restored else null
        }

        // Play Store explicitly returned OK with no active Pro ownership
        updateProStatus(false)
        return if (notifyRestore) ProPurchaseEvent.Error(BillingErrorKind.RESTORE_EMPTY) else null
    }

    private suspend fun acknowledgeIfNeeded(purchase: Purchase) {
        if (purchase.isAcknowledged) return
        val ackParams = AcknowledgePurchaseParams.newBuilder()
            .setPurchaseToken(purchase.purchaseToken)
            .build()
        billingClient.acknowledgePurchase(ackParams)
    }

    private suspend fun updateProStatus(isPro: Boolean) {
        _isProUser.value = isPro
        preferencesRepository.setProUserCached(isPro)
    }

    fun launchProPurchase(activity: Activity, onOutcome: (ProPurchaseEvent) -> Unit) {
        if (_isBusy.value) return
        _isBusy.value = true
        pendingPurchaseCallback = onOutcome

        connectAndSync {
            scope.launch {
                if (!billingClient.isReady) {
                    finishPurchaseFlow(ProPurchaseEvent.Error(BillingErrorKind.STORE_UNAVAILABLE))
                    return@launch
                }

                if (_isProUser.value) {
                    finishPurchaseFlow(ProPurchaseEvent.Restored)
                    return@launch
                }

                val details = cachedProductDetails ?: queryProProductDetails()
                if (details == null) {
                    finishPurchaseFlow(ProPurchaseEvent.Error(BillingErrorKind.PRODUCT_NOT_FOUND))
                    return@launch
                }

                val productParams = BillingFlowParams.ProductDetailsParams.newBuilder()
                    .setProductDetails(details)
                    .build()

                val flowParams = BillingFlowParams.newBuilder()
                    .setProductDetailsParamsList(listOf(productParams))
                    .build()

                val launchResult = billingClient.launchBillingFlow(activity, flowParams)
                if (launchResult.responseCode != BillingClient.BillingResponseCode.OK) {
                    if (launchResult.responseCode == BillingClient.BillingResponseCode.ITEM_ALREADY_OWNED) {
                        syncOwnedPurchasesInternal(notifyRestore = true)
                        finishPurchaseFlow(ProPurchaseEvent.Restored)
                    } else if (launchResult.responseCode == BillingClient.BillingResponseCode.USER_CANCELED) {
                        finishPurchaseFlow(ProPurchaseEvent.Cancelled)
                    } else {
                        finishPurchaseFlow(ProPurchaseEvent.Error(BillingErrorKind.PURCHASE_FAILED))
                    }
                }
            }
        }
    }

    fun restorePurchases(onOutcome: (ProPurchaseEvent) -> Unit) {
        if (_isBusy.value) return
        _isBusy.value = true
        connectAndSync {
            scope.launch {
                val event = syncOwnedPurchasesInternal(notifyRestore = true)
                    ?: ProPurchaseEvent.Error(BillingErrorKind.RESTORE_FAILED)
                _isBusy.value = false
                onOutcome(event)
            }
        }
    }

    override fun onPurchasesUpdated(result: BillingResult, purchases: MutableList<Purchase>?) {
        when (result.responseCode) {
            BillingClient.BillingResponseCode.OK -> {
                val matching = purchases?.firstOrNull {
                    it.products.contains(AppConfig.Monetization.PRO_PRODUCT_ID)
                }
                if (matching != null && matching.purchaseState == Purchase.PurchaseState.PURCHASED) {
                    scope.launch {
                        acknowledgeIfNeeded(matching)
                        updateProStatus(true)
                        finishPurchaseFlow(ProPurchaseEvent.Purchased)
                    }
                } else {
                    finishPurchaseFlow(ProPurchaseEvent.Error(BillingErrorKind.PURCHASE_FAILED))
                }
            }
            BillingClient.BillingResponseCode.USER_CANCELED -> {
                finishPurchaseFlow(ProPurchaseEvent.Cancelled)
            }
            BillingClient.BillingResponseCode.ITEM_ALREADY_OWNED -> {
                scope.launch {
                    syncOwnedPurchasesInternal(notifyRestore = true)
                    finishPurchaseFlow(ProPurchaseEvent.Restored)
                }
            }
            else -> {
                finishPurchaseFlow(ProPurchaseEvent.Error(BillingErrorKind.PURCHASE_FAILED))
            }
        }
    }

    private fun finishPurchaseFlow(event: ProPurchaseEvent) {
        _isBusy.value = false
        val callback = pendingPurchaseCallback
        pendingPurchaseCallback = null
        callback?.invoke(event)
    }
}
`,
  },
  {
    path: 'app/src/main/java/com/cubix/solver/data/ads/AdMobManager.kt',
    category: 'config',
    language: 'kotlin',
    summaryFr: 'Google AdMob conditionné à !isProUser : zéro init en mode Pro, Interstitiel plafonné (3 résolutions / 3 min) et Rewarded',
    summaryEn: 'Google AdMob strictly gated on !isProUser: zero init/requests for Pro, frequency-capped post-solve Interstitial & Rewarded video',
    content: `package com.cubix.solver.data.ads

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
`,
  },
  {
    path: 'app/src/main/java/com/cubix/solver/ui/components/AdaptiveBannerAdView.kt',
    category: 'ui',
    language: 'kotlin',
    summaryFr: 'Bannière adaptative ancrée AdMob (AdSize.getCurrentOrientationAnchoredAdaptiveBannerAdSize) en bas de l’écran sans jamais masquer le cube 3D',
    summaryEn: 'Anchored Adaptive Banner AdView composable pinned cleanly in Scaffold bottomBar without overlapping the 3D cube or controls',
    content: `package com.cubix.solver.ui.components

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
`,
  },
  {
    path: 'app/src/main/java/com/cubix/solver/ui/screens/LanguageOnboardingScreen.kt',
    category: 'ui',
    language: 'kotlin',
    summaryFr: 'Écran d’accueil premier lancement uniquement : sélection de langue auto-détectée (Anglais par défaut) puis accès direct au scanner 3D',
    summaryEn: 'First-launch-only frictionless language onboarding: auto-detects OS locale (defaults to English), then enters main 3D solver directly',
    content: `package com.cubix.solver.ui.screens

import androidx.compose.foundation.BorderStroke
import androidx.compose.foundation.clickable
import androidx.compose.foundation.layout.*
import androidx.compose.foundation.lazy.LazyColumn
import androidx.compose.foundation.lazy.items
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.automirrored.filled.ArrowForward
import androidx.compose.material.icons.filled.CheckCircle
import androidx.compose.material.icons.filled.DarkMode
import androidx.compose.material.icons.filled.LightMode
import androidx.compose.material3.*
import androidx.compose.runtime.Composable
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.res.stringResource
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.style.TextAlign
import androidx.compose.ui.unit.dp
import com.cubix.solver.R
import com.cubix.solver.domain.model.AppLanguage
import com.cubix.solver.domain.model.FaceType

@Composable
fun LanguageOnboardingScreen(
    selectedLanguage: AppLanguage,
    detectedLanguage: AppLanguage,
    isDarkTheme: Boolean,
    onSelectLanguage: (AppLanguage) -> Unit,
    onToggleTheme: () -> Unit,
    onConfirmLanguage: () -> Unit
) {
    Surface(
        modifier = Modifier.fillMaxSize(),
        color = MaterialTheme.colorScheme.background
    ) {
        Column(
            modifier = Modifier
                .fillMaxSize()
                .statusBarsPadding()
                .navigationBarsPadding()
                .padding(20.dp),
            verticalArrangement = Arrangement.SpaceBetween
        ) {
            Row(
                modifier = Modifier.fillMaxWidth(),
                horizontalArrangement = Arrangement.SpaceBetween,
                verticalAlignment = Alignment.CenterVertically
            ) {
                Text(
                    text = stringResource(R.string.app_name),
                    style = MaterialTheme.typography.titleMedium,
                    fontWeight = FontWeight.Bold
                )
                IconButton(onClick = onToggleTheme) {
                    Icon(
                        imageVector = if (isDarkTheme) Icons.Default.LightMode else Icons.Default.DarkMode,
                        contentDescription = stringResource(R.string.settings_theme)
                    )
                }
            }

            Column(
                modifier = Modifier
                    .fillMaxWidth()
                    .weight(1f),
                horizontalAlignment = Alignment.CenterHorizontally,
                verticalArrangement = Arrangement.Center
            ) {
                IsometricCubeWatermark(
                    activeFace = FaceType.F,
                    modifier = Modifier.size(84.dp)
                )

                Spacer(Modifier.height(16.dp))

                Text(
                    text = stringResource(R.string.onboarding_title),
                    style = MaterialTheme.typography.headlineSmall,
                    fontWeight = FontWeight.Bold,
                    textAlign = TextAlign.Center
                )

                Spacer(Modifier.height(6.dp))

                Text(
                    text = stringResource(R.string.onboarding_subtitle),
                    style = MaterialTheme.typography.bodyMedium,
                    color = MaterialTheme.colorScheme.onSurfaceVariant,
                    textAlign = TextAlign.Center
                )

                Spacer(Modifier.height(20.dp))

                LazyColumn(
                    modifier = Modifier.fillMaxWidth(),
                    verticalArrangement = Arrangement.spacedBy(10.dp)
                ) {
                    items(AppLanguage.entries) { lang ->
                        val isSelected = lang == selectedLanguage
                        val isDetected = lang == detectedLanguage
                        Card(
                            shape = RoundedCornerShape(16.dp),
                            border = BorderStroke(
                                width = if (isSelected) 2.dp else 1.dp,
                                color = if (isSelected) MaterialTheme.colorScheme.primary
                                else MaterialTheme.colorScheme.outlineVariant
                            ),
                            colors = CardDefaults.cardColors(
                                containerColor = if (isSelected) {
                                    MaterialTheme.colorScheme.primaryContainer.copy(alpha = 0.28f)
                                } else {
                                    MaterialTheme.colorScheme.surface
                                }
                            ),
                            modifier = Modifier
                                .fillMaxWidth()
                                .clickable { onSelectLanguage(lang) }
                        ) {
                            Row(
                                modifier = Modifier
                                    .fillMaxWidth()
                                    .padding(horizontal = 16.dp, vertical = 14.dp),
                                horizontalArrangement = Arrangement.SpaceBetween,
                                verticalAlignment = Alignment.CenterVertically
                            ) {
                                Column {
                                    Text(
                                        text = lang.nativeName,
                                        style = MaterialTheme.typography.titleMedium,
                                        fontWeight = FontWeight.SemiBold
                                    )
                                    if (isDetected) {
                                        Spacer(Modifier.height(2.dp))
                                        Text(
                                            text = stringResource(R.string.onboarding_detected_badge),
                                            style = MaterialTheme.typography.labelSmall,
                                            color = MaterialTheme.colorScheme.primary
                                        )
                                    }
                                }
                                if (isSelected) {
                                    Icon(
                                        imageVector = Icons.Default.CheckCircle,
                                        contentDescription = null,
                                        tint = MaterialTheme.colorScheme.primary
                                    )
                                }
                            }
                        }
                    }
                }
            }

            Button(
                onClick = onConfirmLanguage,
                shape = RoundedCornerShape(14.dp),
                modifier = Modifier
                    .fillMaxWidth()
                    .height(54.dp)
            ) {
                Text(
                    text = stringResource(R.string.onboarding_continue),
                    style = MaterialTheme.typography.titleMedium,
                    fontWeight = FontWeight.SemiBold
                )
                Spacer(Modifier.width(8.dp))
                Icon(
                    imageVector = Icons.AutoMirrored.Filled.ArrowForward,
                    contentDescription = null
                )
            }
        }
    }
}
`,
  },
  {
    path: 'app/src/main/java/com/cubix/solver/ui/screens/ProPaywallModal.kt',
    category: 'ui',
    language: 'kotlin',
    summaryFr: 'Modal "Version Pro" non bloquant à la demande : achat unique perpétuel (pro_version_lifetime), vidéo récompensée 1 session, restauration et liens légaux',
    summaryEn: 'Non-blocking on-demand "Pro Version" modal: one-time lifetime purchase (pro_version_lifetime), 1-session rewarded video unlock, restore & legal links',
    content: `package com.cubix.solver.ui.screens

import android.app.Activity
import android.content.Context
import android.content.ContextWrapper
import android.content.Intent
import android.net.Uri
import androidx.compose.foundation.layout.*
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.foundation.verticalScroll
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.filled.Block
import androidx.compose.material.icons.filled.Bolt
import androidx.compose.material.icons.filled.Close
import androidx.compose.material.icons.filled.GridView
import androidx.compose.material.icons.filled.Palette
import androidx.compose.material.icons.filled.PlayCircle
import androidx.compose.material.icons.filled.Restore
import androidx.compose.material.icons.filled.WorkspacePremium
import androidx.compose.material3.*
import androidx.compose.runtime.Composable
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.vector.ImageVector
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.res.stringResource
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.style.TextAlign
import androidx.compose.ui.unit.dp
import com.cubix.solver.BuildConfig
import com.cubix.solver.R
import com.cubix.solver.domain.model.BillingErrorKind
import com.cubix.solver.domain.model.ProFeatureReason

@OptIn(ExperimentalMaterial3Api::class)
@Composable
fun ProPaywallModal(
    reason: ProFeatureReason,
    formattedPrice: String?,
    isBusy: Boolean,
    isRewardedSessionUnlocked: Boolean,
    billingError: BillingErrorKind?,
    statusMessageRes: Int?,
    onDismiss: () -> Unit,
    onPurchasePro: (Activity) -> Unit,
    onWatchRewardedAd: (Activity) -> Unit,
    onRestorePurchases: () -> Unit
) {
    val context = LocalContext.current
    val activity = context.findActivity()

    ModalBottomSheet(
        onDismissRequest = onDismiss,
        shape = RoundedCornerShape(topStart = 28.dp, topEnd = 28.dp)
    ) {
        Column(
            modifier = Modifier
                .fillMaxWidth()
                .verticalScroll(rememberScrollState())
                .padding(horizontal = 20.dp)
                .padding(bottom = 28.dp),
            verticalArrangement = Arrangement.spacedBy(14.dp)
        ) {
            Row(
                modifier = Modifier.fillMaxWidth(),
                horizontalArrangement = Arrangement.SpaceBetween,
                verticalAlignment = Alignment.CenterVertically
            ) {
                Row(
                    verticalAlignment = Alignment.CenterVertically,
                    horizontalArrangement = Arrangement.spacedBy(10.dp)
                ) {
                    Surface(
                        color = Color(0xFFF59E0B).copy(alpha = 0.16f),
                        shape = RoundedCornerShape(12.dp)
                    ) {
                        Icon(
                            imageVector = Icons.Default.WorkspacePremium,
                            contentDescription = null,
                            tint = Color(0xFFF59E0B),
                            modifier = Modifier.padding(10.dp)
                        )
                    }
                    Column {
                        Text(
                            text = stringResource(R.string.pro_modal_title),
                            style = MaterialTheme.typography.titleLarge,
                            fontWeight = FontWeight.Bold
                        )
                        Text(
                            text = stringResource(R.string.pro_one_time_tag),
                            style = MaterialTheme.typography.labelMedium,
                            color = MaterialTheme.colorScheme.primary
                        )
                    }
                }
                IconButton(onClick = onDismiss) {
                    Icon(
                        imageVector = Icons.Default.Close,
                        contentDescription = stringResource(R.string.settings_close)
                    )
                }
            }

            if (reason != ProFeatureReason.GENERAL) {
                val reasonRes = when (reason) {
                    ProFeatureReason.FAST_SPEED -> R.string.pro_locked_speed
                    ProFeatureReason.SPECIAL_PATTERNS -> R.string.pro_locked_patterns
                    ProFeatureReason.PREMIUM_THEMES -> R.string.pro_locked_themes
                    ProFeatureReason.GENERAL -> R.string.pro_modal_title
                }
                Surface(
                    color = MaterialTheme.colorScheme.secondaryContainer,
                    shape = RoundedCornerShape(12.dp),
                    modifier = Modifier.fillMaxWidth()
                ) {
                    Text(
                        text = stringResource(reasonRes),
                        style = MaterialTheme.typography.labelLarge,
                        fontWeight = FontWeight.SemiBold,
                        color = MaterialTheme.colorScheme.onSecondaryContainer,
                        modifier = Modifier.padding(horizontal = 14.dp, vertical = 10.dp)
                    )
                }
            }

            Text(
                text = stringResource(R.string.pro_modal_subtitle),
                style = MaterialTheme.typography.bodyMedium,
                color = MaterialTheme.colorScheme.onSurfaceVariant
            )

            Card(
                shape = RoundedCornerShape(18.dp),
                colors = CardDefaults.cardColors(containerColor = MaterialTheme.colorScheme.surfaceVariant.copy(alpha = 0.55f)),
                modifier = Modifier.fillMaxWidth()
            ) {
                Column(
                    modifier = Modifier.padding(16.dp),
                    verticalArrangement = Arrangement.spacedBy(12.dp)
                ) {
                    ProBenefitRow(Icons.Default.Block, stringResource(R.string.pro_benefit_no_ads))
                    ProBenefitRow(Icons.Default.Bolt, stringResource(R.string.pro_benefit_speed))
                    ProBenefitRow(Icons.Default.GridView, stringResource(R.string.pro_benefit_patterns))
                    ProBenefitRow(Icons.Default.Palette, stringResource(R.string.pro_benefit_themes))
                }
            }

            if (billingError != null) {
                val errorRes = when (billingError) {
                    BillingErrorKind.STORE_UNAVAILABLE -> R.string.pro_err_store
                    BillingErrorKind.PRODUCT_NOT_FOUND -> R.string.pro_err_product
                    BillingErrorKind.PURCHASE_FAILED -> R.string.pro_err_purchase
                    BillingErrorKind.RESTORE_EMPTY -> R.string.pro_err_restore_empty
                    BillingErrorKind.RESTORE_FAILED -> R.string.pro_err_restore_failed
                }
                Surface(
                    color = MaterialTheme.colorScheme.errorContainer,
                    shape = RoundedCornerShape(12.dp),
                    modifier = Modifier.fillMaxWidth()
                ) {
                    Text(
                        text = stringResource(errorRes),
                        style = MaterialTheme.typography.bodySmall,
                        color = MaterialTheme.colorScheme.onErrorContainer,
                        modifier = Modifier.padding(12.dp)
                    )
                }
            }

            if (statusMessageRes != null) {
                Surface(
                    color = MaterialTheme.colorScheme.primaryContainer,
                    shape = RoundedCornerShape(12.dp),
                    modifier = Modifier.fillMaxWidth()
                ) {
                    Text(
                        text = stringResource(statusMessageRes),
                        style = MaterialTheme.typography.bodySmall,
                        color = MaterialTheme.colorScheme.onPrimaryContainer,
                        modifier = Modifier.padding(12.dp)
                    )
                }
            }

            // Primary CTA: One-time lifetime Play Store purchase (dynamic localized price)
            Button(
                onClick = { activity?.let(onPurchasePro) },
                enabled = !isBusy && activity != null,
                shape = RoundedCornerShape(14.dp),
                modifier = Modifier
                    .fillMaxWidth()
                    .height(54.dp)
            ) {
                if (isBusy) {
                    CircularProgressIndicator(
                        modifier = Modifier.size(18.dp),
                        strokeWidth = 2.dp,
                        color = MaterialTheme.colorScheme.onPrimary
                    )
                } else {
                    Icon(Icons.Default.WorkspacePremium, contentDescription = null)
                    Spacer(Modifier.width(8.dp))
                    Text(
                        text = if (!formattedPrice.isNullOrBlank()) {
                            stringResource(R.string.pro_cta_unlock_price, formattedPrice)
                        } else {
                            stringResource(R.string.pro_cta_unlock_generic)
                        },
                        style = MaterialTheme.typography.titleMedium,
                        fontWeight = FontWeight.Bold
                    )
                }
            }

            // Optional Rewarded Ad CTA: unlock Pro features temporarily for 1 session
            if (!isRewardedSessionUnlocked) {
                OutlinedButton(
                    onClick = { activity?.let(onWatchRewardedAd) },
                    enabled = !isBusy && activity != null,
                    shape = RoundedCornerShape(14.dp),
                    modifier = Modifier
                        .fillMaxWidth()
                        .height(50.dp)
                ) {
                    Icon(Icons.Default.PlayCircle, contentDescription = null)
                    Spacer(Modifier.width(8.dp))
                    Text(
                        text = stringResource(R.string.pro_watch_video_cta),
                        fontWeight = FontWeight.SemiBold
                    )
                }
                Text(
                    text = stringResource(R.string.pro_watch_video_hint),
                    style = MaterialTheme.typography.bodySmall,
                    color = MaterialTheme.colorScheme.onSurfaceVariant,
                    textAlign = TextAlign.Center,
                    modifier = Modifier.fillMaxWidth()
                )
            }

            TextButton(
                onClick = onRestorePurchases,
                enabled = !isBusy,
                modifier = Modifier.align(Alignment.CenterHorizontally)
            ) {
                Icon(Icons.Default.Restore, contentDescription = null, modifier = Modifier.size(18.dp))
                Spacer(Modifier.width(6.dp))
                Text(stringResource(R.string.pro_restore_button))
            }

            Text(
                text = stringResource(R.string.pro_legal_one_time),
                style = MaterialTheme.typography.bodySmall,
                color = MaterialTheme.colorScheme.onSurfaceVariant,
                textAlign = TextAlign.Center,
                modifier = Modifier.fillMaxWidth()
            )

            Row(
                modifier = Modifier.fillMaxWidth(),
                horizontalArrangement = Arrangement.SpaceEvenly
            ) {
                TextButton(onClick = { openSafeHttpsUrl(context, BuildConfig.PRIVACY_POLICY_URL) }) {
                    Text(
                        text = stringResource(R.string.legal_privacy_policy),
                        style = MaterialTheme.typography.labelMedium
                    )
                }
                TextButton(onClick = { openSafeHttpsUrl(context, BuildConfig.TERMS_OF_SERVICE_URL) }) {
                    Text(
                        text = stringResource(R.string.legal_terms_of_use),
                        style = MaterialTheme.typography.labelMedium
                    )
                }
            }
        }
    }
}

@Composable
private fun ProBenefitRow(icon: ImageVector, label: String) {
    Row(
        verticalAlignment = Alignment.CenterVertically,
        horizontalArrangement = Arrangement.spacedBy(12.dp)
    ) {
        Icon(
            imageVector = icon,
            contentDescription = null,
            tint = MaterialTheme.colorScheme.primary,
            modifier = Modifier.size(20.dp)
        )
        Text(
            text = label,
            style = MaterialTheme.typography.bodyMedium
        )
    }
}

internal fun openSafeHttpsUrl(context: Context, url: String) {
    val parsed = runCatching { Uri.parse(url) }.getOrNull() ?: return
    if (parsed.scheme?.lowercase() != "https") return
    runCatching {
        context.startActivity(Intent(Intent.ACTION_VIEW, parsed))
    }
}

internal fun Context.findActivity(): Activity? {
    var current: Context? = this
    while (current is ContextWrapper) {
        if (current is Activity) return current
        current = current.baseContext
    }
    return null
}
`,
  },
  {
    path: 'app/src/main/java/com/cubix/solver/ui/screens/SettingsScreen.kt',
    category: 'ui',
    language: 'kotlin',
    summaryFr: 'Paramètres Freemium : statut Version Pro, bouton Passer Pro, Restaurer les achats, 5 langues, thème sombre et mentions légales',
    summaryEn: 'Hybrid Freemium Settings: Pro Version status, Go Pro CTA, Restore Purchases, 5-language selector, Dark Theme & Legal links',
    content: `package com.cubix.solver.ui.screens

import androidx.compose.foundation.layout.*
import androidx.compose.foundation.lazy.LazyRow
import androidx.compose.foundation.lazy.items
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.foundation.verticalScroll
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.automirrored.filled.ArrowBack
import androidx.compose.material.icons.filled.Restore
import androidx.compose.material.icons.filled.WorkspacePremium
import androidx.compose.material3.*
import androidx.compose.runtime.Composable
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.res.stringResource
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.unit.dp
import com.cubix.solver.BuildConfig
import com.cubix.solver.R
import com.cubix.solver.domain.model.AppLanguage
import com.cubix.solver.domain.model.BillingErrorKind

@OptIn(ExperimentalMaterial3Api::class)
@Composable
fun SettingsScreen(
    isProUser: Boolean,
    isRewardedSessionUnlocked: Boolean,
    formattedProPrice: String?,
    isBillingBusy: Boolean,
    billingError: BillingErrorKind?,
    statusMessageRes: Int?,
    language: AppLanguage,
    isDarkTheme: Boolean,
    onBack: () -> Unit,
    onOpenProModal: () -> Unit,
    onRestorePurchases: () -> Unit,
    onSelectLanguage: (AppLanguage) -> Unit,
    onToggleTheme: () -> Unit
) {
    val context = LocalContext.current

    Scaffold(
        topBar = {
            TopAppBar(
                title = { Text(stringResource(R.string.settings_title)) },
                navigationIcon = {
                    IconButton(onClick = onBack) {
                        Icon(
                            imageVector = Icons.AutoMirrored.Filled.ArrowBack,
                            contentDescription = stringResource(R.string.settings_back)
                        )
                    }
                }
            )
        }
    ) { innerPadding ->
        Column(
            modifier = Modifier
                .fillMaxSize()
                .padding(innerPadding)
                .verticalScroll(rememberScrollState())
                .padding(16.dp),
            verticalArrangement = Arrangement.spacedBy(16.dp)
        ) {
            // Pro Status & Google Play Billing Restore Section
            Text(
                text = stringResource(R.string.settings_pro_section),
                style = MaterialTheme.typography.titleSmall,
                color = MaterialTheme.colorScheme.primary,
                fontWeight = FontWeight.Bold
            )

            Card(
                shape = RoundedCornerShape(18.dp),
                modifier = Modifier.fillMaxWidth()
            ) {
                Column(
                    modifier = Modifier.padding(16.dp),
                    verticalArrangement = Arrangement.spacedBy(12.dp)
                ) {
                    Row(
                        verticalAlignment = Alignment.CenterVertically,
                        horizontalArrangement = Arrangement.spacedBy(12.dp)
                    ) {
                        Surface(
                            color = if (isProUser) {
                                Color(0xFFF59E0B).copy(alpha = 0.18f)
                            } else {
                                MaterialTheme.colorScheme.surfaceVariant
                            },
                            shape = RoundedCornerShape(12.dp)
                        ) {
                            Icon(
                                imageVector = Icons.Default.WorkspacePremium,
                                contentDescription = null,
                                tint = if (isProUser) Color(0xFFF59E0B) else MaterialTheme.colorScheme.onSurfaceVariant,
                                modifier = Modifier.padding(10.dp)
                            )
                        }
                        Column(modifier = Modifier.weight(1f)) {
                            Text(
                                text = stringResource(
                                    if (isProUser) R.string.pro_status_active else R.string.pro_status_free
                                ),
                                style = MaterialTheme.typography.titleMedium,
                                fontWeight = FontWeight.Bold
                            )
                            if (!isProUser && isRewardedSessionUnlocked) {
                                Text(
                                    text = stringResource(R.string.pro_session_unlocked),
                                    style = MaterialTheme.typography.labelMedium,
                                    color = MaterialTheme.colorScheme.primary
                                )
                            }
                        }
                    }

                    if (!isProUser) {
                        Button(
                            onClick = onOpenProModal,
                            shape = RoundedCornerShape(12.dp),
                            modifier = Modifier.fillMaxWidth()
                        ) {
                            Icon(Icons.Default.WorkspacePremium, contentDescription = null)
                            Spacer(Modifier.width(8.dp))
                            Text(
                                text = if (!formattedProPrice.isNullOrBlank()) {
                                    stringResource(R.string.pro_cta_unlock_price, formattedProPrice)
                                } else {
                                    stringResource(R.string.go_pro_button)
                                },
                                fontWeight = FontWeight.SemiBold
                            )
                        }
                    }

                    OutlinedButton(
                        onClick = onRestorePurchases,
                        enabled = !isBillingBusy,
                        shape = RoundedCornerShape(12.dp),
                        modifier = Modifier.fillMaxWidth()
                    ) {
                        if (isBillingBusy) {
                            CircularProgressIndicator(
                                modifier = Modifier.size(16.dp),
                                strokeWidth = 2.dp
                            )
                            Spacer(Modifier.width(8.dp))
                        } else {
                            Icon(Icons.Default.Restore, contentDescription = null)
                            Spacer(Modifier.width(8.dp))
                        }
                        Text(stringResource(R.string.pro_restore_button))
                    }

                    if (billingError != null) {
                        val errorRes = when (billingError) {
                            BillingErrorKind.STORE_UNAVAILABLE -> R.string.pro_err_store
                            BillingErrorKind.PRODUCT_NOT_FOUND -> R.string.pro_err_product
                            BillingErrorKind.PURCHASE_FAILED -> R.string.pro_err_purchase
                            BillingErrorKind.RESTORE_EMPTY -> R.string.pro_err_restore_empty
                            BillingErrorKind.RESTORE_FAILED -> R.string.pro_err_restore_failed
                        }
                        Surface(
                            color = MaterialTheme.colorScheme.errorContainer,
                            shape = RoundedCornerShape(10.dp),
                            modifier = Modifier.fillMaxWidth()
                        ) {
                            Text(
                                text = stringResource(errorRes),
                                style = MaterialTheme.typography.bodySmall,
                                color = MaterialTheme.colorScheme.onErrorContainer,
                                modifier = Modifier.padding(10.dp)
                            )
                        }
                    }

                    if (statusMessageRes != null) {
                        Surface(
                            color = MaterialTheme.colorScheme.primaryContainer,
                            shape = RoundedCornerShape(10.dp),
                            modifier = Modifier.fillMaxWidth()
                        ) {
                            Text(
                                text = stringResource(statusMessageRes),
                                style = MaterialTheme.typography.bodySmall,
                                color = MaterialTheme.colorScheme.onPrimaryContainer,
                                modifier = Modifier.padding(10.dp)
                            )
                        }
                    }
                }
            }

            // Preferences Section
            Text(
                text = stringResource(R.string.settings_preferences_section),
                style = MaterialTheme.typography.titleSmall,
                color = MaterialTheme.colorScheme.primary,
                fontWeight = FontWeight.Bold
            )

            Card(
                shape = RoundedCornerShape(18.dp),
                modifier = Modifier.fillMaxWidth()
            ) {
                Column(
                    modifier = Modifier.padding(16.dp),
                    verticalArrangement = Arrangement.spacedBy(14.dp)
                ) {
                    Text(
                        text = stringResource(R.string.settings_language),
                        style = MaterialTheme.typography.labelLarge
                    )
                    LazyRow(horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                        items(AppLanguage.entries) { item ->
                            FilterChip(
                                selected = item == language,
                                onClick = { onSelectLanguage(item) },
                                label = { Text(item.nativeName) }
                            )
                        }
                    }

                    HorizontalDivider()

                    Row(
                        modifier = Modifier.fillMaxWidth(),
                        horizontalArrangement = Arrangement.SpaceBetween,
                        verticalAlignment = Alignment.CenterVertically
                    ) {
                        Text(
                            text = stringResource(R.string.settings_theme),
                            style = MaterialTheme.typography.bodyLarge
                        )
                        Switch(
                            checked = isDarkTheme,
                            onCheckedChange = { onToggleTheme() }
                        )
                    }
                }
            }

            // Legal Section
            Text(
                text = stringResource(R.string.settings_legal_section),
                style = MaterialTheme.typography.titleSmall,
                color = MaterialTheme.colorScheme.primary,
                fontWeight = FontWeight.Bold
            )

            Card(
                shape = RoundedCornerShape(18.dp),
                modifier = Modifier.fillMaxWidth()
            ) {
                Column(modifier = Modifier.padding(horizontal = 8.dp, vertical = 4.dp)) {
                    TextButton(
                        onClick = { openSafeHttpsUrl(context, BuildConfig.PRIVACY_POLICY_URL) },
                        modifier = Modifier.fillMaxWidth()
                    ) {
                        Text(
                            text = stringResource(R.string.legal_privacy_policy),
                            modifier = Modifier.fillMaxWidth()
                        )
                    }
                    TextButton(
                        onClick = { openSafeHttpsUrl(context, BuildConfig.TERMS_OF_SERVICE_URL) },
                        modifier = Modifier.fillMaxWidth()
                    ) {
                        Text(
                            text = stringResource(R.string.legal_terms_of_use),
                            modifier = Modifier.fillMaxWidth()
                        )
                    }
                }
            }
        }
    }
}
`,
  },
];
