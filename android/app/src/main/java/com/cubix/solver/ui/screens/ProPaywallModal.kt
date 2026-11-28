package com.cubix.solver.ui.screens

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
