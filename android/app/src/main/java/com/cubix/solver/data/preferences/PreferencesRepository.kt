package com.cubix.solver.data.preferences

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
