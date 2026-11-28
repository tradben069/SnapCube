package com.cubix.solver.data.billing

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
