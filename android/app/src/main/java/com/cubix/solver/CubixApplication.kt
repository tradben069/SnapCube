package com.cubix.solver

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
