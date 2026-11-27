package com.cubix.solver.ui.screens

import androidx.compose.foundation.background
import androidx.compose.foundation.border
import androidx.compose.foundation.clickable
import androidx.compose.foundation.layout.*
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.foundation.verticalScroll
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.filled.AutoFixHigh
import androidx.compose.material.icons.filled.CheckCircle
import androidx.compose.material.icons.filled.HelpOutline
import androidx.compose.material.icons.filled.Info
import androidx.compose.material.icons.filled.RotateRight
import androidx.compose.material.icons.filled.SwapHoriz
import androidx.compose.material.icons.filled.Tune
import androidx.compose.material.icons.filled.Visibility
import androidx.compose.material3.*
import androidx.compose.runtime.*
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.platform.LocalLayoutDirection
import androidx.compose.ui.res.stringResource
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.unit.LayoutDirection
import androidx.compose.ui.unit.dp
import com.cubix.solver.R
import com.cubix.solver.domain.model.AppLanguage
import com.cubix.solver.domain.model.CubeColor
import com.cubix.solver.domain.model.ValidationIssueKind
import com.cubix.solver.domain.solver.CubeValidator
import com.cubix.solver.domain.solver.FaceRotationFix
import com.cubix.solver.domain.solver.OrientationFixMode
import com.cubix.solver.domain.solver.SingleStickerFix
import com.cubix.solver.domain.solver.StickerSwapSuggestion
import com.cubix.solver.ui.viewmodel.CubeUiState

@Composable
fun CubeValidationScreen(
    state: CubeUiState,
    onUpdateFacelet: (Int, CubeColor) -> Unit,
    onApplyFacelets: (List<CubeColor>) -> Unit,
    onRotateFace90: (Int) -> Unit,
    onRecalibrateCenters: () -> Unit,
    onSolve: () -> Unit
) {
    var selectedColor by remember { mutableStateOf(CubeColor.RED) }
    var helpDialogOpen by remember { mutableStateOf(false) }
    var highlightedIndices by remember { mutableStateOf<Set<Int>>(emptySet()) }
    val scrollState = rememberScrollState()
    val validator = remember { CubeValidator() }
    val copy = remember(state.language) { helpCopyFor(state.language) }

    // Compute instant 1-tap auto-repair suggestions right on screen whenever invalid
    val autoRotationFix: FaceRotationFix? = remember(state.facelets, state.validation.isValid) {
        if (!state.validation.isValid) validator.findValidFaceRotations(state.facelets) else null
    }
    val singleStickerFixes: List<SingleStickerFix> = remember(state.facelets, state.validation.isValid) {
        if (!state.validation.isValid) validator.findSingleStickerFixes(state.facelets, 3) else emptyList()
    }
    val swapSuggestions: List<StickerSwapSuggestion> = remember(state.facelets, state.validation.isValid, autoRotationFix) {
        if (!state.validation.isValid && autoRotationFix == null && singleStickerFixes.isEmpty()) {
            validator.findClosestStickerSwapFixes(state.facelets, 3)
        } else {
            emptyList()
        }
    }

    Column(
        modifier = Modifier
            .fillMaxSize()
            .verticalScroll(scrollState)
            .padding(14.dp),
        verticalArrangement = Arrangement.spacedBy(12.dp)
    ) {
        // Action row: Recalibrate from 5-shot centers + Interactive Help Guide
        Row(
            modifier = Modifier.fillMaxWidth(),
            horizontalArrangement = Arrangement.spacedBy(8.dp)
        ) {
            if (state.capturedShots.isNotEmpty()) {
                OutlinedButton(
                    onClick = {
                        highlightedIndices = emptySet()
                        onRecalibrateCenters()
                    },
                    modifier = Modifier.weight(1f),
                    contentPadding = PaddingValues(horizontal = 10.dp, vertical = 8.dp)
                ) {
                    Icon(Icons.Default.Tune, contentDescription = null, modifier = Modifier.size(16.dp))
                    Spacer(Modifier.width(6.dp))
                    Text(stringResource(R.string.recalibrate_centers), maxLines = 1)
                }
            }
            FilledTonalButton(
                onClick = { helpDialogOpen = true },
                modifier = if (state.capturedShots.isNotEmpty()) Modifier.weight(1f) else Modifier.fillMaxWidth(),
                contentPadding = PaddingValues(horizontal = 10.dp, vertical = 8.dp),
                colors = if (!state.validation.isValid) {
                    ButtonDefaults.filledTonalButtonColors(
                        containerColor = MaterialTheme.colorScheme.errorContainer,
                        contentColor = MaterialTheme.colorScheme.onErrorContainer
                    )
                } else {
                    ButtonDefaults.filledTonalButtonColors()
                }
            ) {
                Icon(Icons.Default.HelpOutline, contentDescription = null, modifier = Modifier.size(16.dp))
                Spacer(Modifier.width(6.dp))
                Text(stringResource(R.string.help_button), maxLines = 1)
            }
        }

        // Physical 2D Unfolded Net stays LTR so Left/Front/Right/Back stay true even in Arabic RTL
        CompositionLocalProvider(LocalLayoutDirection provides LayoutDirection.Ltr) {
            Column(
                modifier = Modifier.fillMaxWidth(),
                horizontalAlignment = Alignment.CenterHorizontally,
                verticalArrangement = Arrangement.spacedBy(6.dp)
            ) {
                Row(horizontalArrangement = Arrangement.spacedBy(6.dp)) {
                    Spacer(Modifier.width(76.dp))
                    FaceCard2D(0, state.facelets, state.validation.faultyIndices, highlightedIndices, {
                        highlightedIndices = emptySet()
                        onRotateFace90(it)
                    }) {
                        highlightedIndices = emptySet()
                        onUpdateFacelet(it, selectedColor)
                    }
                    Spacer(Modifier.width(158.dp))
                }
                Row(horizontalArrangement = Arrangement.spacedBy(6.dp)) {
                    FaceCard2D(4, state.facelets, state.validation.faultyIndices, highlightedIndices, {
                        highlightedIndices = emptySet()
                        onRotateFace90(it)
                    }) {
                        highlightedIndices = emptySet()
                        onUpdateFacelet(it, selectedColor)
                    }
                    FaceCard2D(2, state.facelets, state.validation.faultyIndices, highlightedIndices, {
                        highlightedIndices = emptySet()
                        onRotateFace90(it)
                    }) {
                        highlightedIndices = emptySet()
                        onUpdateFacelet(it, selectedColor)
                    }
                    FaceCard2D(1, state.facelets, state.validation.faultyIndices, highlightedIndices, {
                        highlightedIndices = emptySet()
                        onRotateFace90(it)
                    }) {
                        highlightedIndices = emptySet()
                        onUpdateFacelet(it, selectedColor)
                    }
                    FaceCard2D(5, state.facelets, state.validation.faultyIndices, highlightedIndices, {
                        highlightedIndices = emptySet()
                        onRotateFace90(it)
                    }) {
                        highlightedIndices = emptySet()
                        onUpdateFacelet(it, selectedColor)
                    }
                }
                Row(horizontalArrangement = Arrangement.spacedBy(6.dp)) {
                    Spacer(Modifier.width(76.dp))
                    FaceCard2D(3, state.facelets, state.validation.faultyIndices, highlightedIndices, {
                        highlightedIndices = emptySet()
                        onRotateFace90(it)
                    }) {
                        highlightedIndices = emptySet()
                        onUpdateFacelet(it, selectedColor)
                    }
                    Spacer(Modifier.width(158.dp))
                }
            }
        }

        // Color Palette Picker
        Row(
            modifier = Modifier.fillMaxWidth(),
            horizontalArrangement = Arrangement.spacedBy(6.dp)
        ) {
            CubeColor.entries.forEach { color ->
                val count = state.validation.colorCounts[color] ?: 0
                val isSelected = selectedColor == color
                Column(
                    modifier = Modifier
                        .weight(1f)
                        .clip(RoundedCornerShape(12.dp))
                        .border(
                            width = if (isSelected) 2.5.dp else 1.dp,
                            color = if (isSelected) MaterialTheme.colorScheme.primary
                            else MaterialTheme.colorScheme.outlineVariant,
                            shape = RoundedCornerShape(12.dp)
                        )
                        .clickable { selectedColor = color }
                        .padding(vertical = 8.dp),
                    horizontalAlignment = Alignment.CenterHorizontally
                ) {
                    Box(
                        modifier = Modifier
                            .size(22.dp)
                            .clip(RoundedCornerShape(5.dp))
                            .background(color.composeColor)
                            .border(1.dp, Color.Black.copy(alpha = 0.25f), RoundedCornerShape(5.dp))
                    )
                    Spacer(Modifier.height(4.dp))
                    Text(
                        text = "$count/9",
                        style = MaterialTheme.typography.labelSmall,
                        fontWeight = FontWeight.SemiBold,
                        color = if (count == 9) MaterialTheme.colorScheme.onSurface
                        else MaterialTheme.colorScheme.error
                    )
                }
            }
        }

        // Exact Pinpoint Diagnostics Box
        if (state.validation.isValid) {
            Text(
                text = stringResource(R.string.valid_cube),
                style = MaterialTheme.typography.bodyMedium,
                fontWeight = FontWeight.SemiBold,
                color = Color(0xFF16A34A)
            )
        } else {
            Surface(
                color = MaterialTheme.colorScheme.errorContainer.copy(alpha = 0.45f),
                shape = RoundedCornerShape(14.dp),
                modifier = Modifier.fillMaxWidth()
            ) {
                Column(
                    modifier = Modifier.padding(12.dp),
                    verticalArrangement = Arrangement.spacedBy(6.dp)
                ) {
                    Text(
                        text = stringResource(R.string.invalid_cube),
                        style = MaterialTheme.typography.labelLarge,
                        fontWeight = FontWeight.Bold,
                        color = MaterialTheme.colorScheme.error
                    )

                    if (state.validation.colorDeltas.isNotEmpty()) {
                        val deltaLine = state.validation.colorDeltas.entries.joinToString(" · ") { (c, d) ->
                            val sign = if (d > 0) "+$d" else "$d"
                            "${c.label(state.language)}: $sign"
                        }
                        Text(
                            text = deltaLine,
                            style = MaterialTheme.typography.bodySmall,
                            fontWeight = FontWeight.SemiBold,
                            color = MaterialTheme.colorScheme.onSurface
                        )
                    }

                    state.validation.issues
                        .filter { it.kind != ValidationIssueKind.COLOR_COUNTS }
                        .take(5)
                        .forEach { issue ->
                            val msgRes = when (issue.kind) {
                                ValidationIssueKind.DUPLICATE_CENTERS -> R.string.err_duplicate_center
                                ValidationIssueKind.INVALID_CORNER -> R.string.err_invalid_corner
                                ValidationIssueKind.CORNER_TWIST -> R.string.err_corner_twist
                                ValidationIssueKind.INVALID_EDGE -> R.string.err_invalid_edge
                                ValidationIssueKind.EDGE_FLIP -> R.string.err_edge_flip
                                ValidationIssueKind.PERMUTATION_PARITY -> R.string.err_perm_parity
                                ValidationIssueKind.COLOR_COUNTS -> R.string.invalid_cube
                            }
                            Text(
                                text = "• " + stringResource(msgRes),
                                style = MaterialTheme.typography.bodySmall,
                                color = MaterialTheme.colorScheme.onErrorContainer
                            )
                        }

                    Text(
                        text = stringResource(R.string.rotate_tip),
                        style = MaterialTheme.typography.labelSmall,
                        color = MaterialTheme.colorScheme.onSurfaceVariant
                    )

                    // Inline 1-tap Auto-Repair banners right above Solve button
                    if (autoRotationFix != null) {
                        val modeHint = when (autoRotationFix.mode) {
                            OrientationFixMode.SWAP_LR -> " (R ↔ L)"
                            OrientationFixMode.MIRROR -> " (Mirror)"
                            OrientationFixMode.ROTATIONS -> ""
                        }
                        Surface(
                            color = MaterialTheme.colorScheme.primaryContainer.copy(alpha = 0.85f),
                            shape = RoundedCornerShape(10.dp),
                            modifier = Modifier.fillMaxWidth()
                        ) {
                            Column(
                                modifier = Modifier.padding(10.dp),
                                verticalArrangement = Arrangement.spacedBy(6.dp)
                            ) {
                                Text(
                                    text = copy.autoRotTitle + modeHint,
                                    style = MaterialTheme.typography.labelMedium,
                                    fontWeight = FontWeight.Bold
                                )
                                Text(text = copy.autoRotDesc, style = MaterialTheme.typography.bodySmall)
                                Button(
                                    onClick = {
                                        highlightedIndices = emptySet()
                                        onApplyFacelets(autoRotationFix.fixedFacelets)
                                    },
                                    modifier = Modifier.fillMaxWidth()
                                ) {
                                    Icon(Icons.Default.AutoFixHigh, contentDescription = null, modifier = Modifier.size(16.dp))
                                    Spacer(Modifier.width(6.dp))
                                    Text(copy.autoRotCta)
                                }
                            }
                        }
                    } else if (singleStickerFixes.isNotEmpty()) {
                        Surface(
                            color = MaterialTheme.colorScheme.primaryContainer.copy(alpha = 0.8f),
                            shape = RoundedCornerShape(10.dp),
                            modifier = Modifier.fillMaxWidth()
                        ) {
                            Column(
                                modifier = Modifier.padding(10.dp),
                                verticalArrangement = Arrangement.spacedBy(6.dp)
                            ) {
                                val fix = singleStickerFixes.first()
                                Text(
                                    text = "${fix.face.title(state.language)} (${copy.rowPrefix}${fix.row} ${copy.colPrefix}${fix.col}): ${fix.fromColor.label(state.language)} → ${fix.toColor.label(state.language)}",
                                    style = MaterialTheme.typography.labelMedium,
                                    fontWeight = FontWeight.Bold
                                )
                                Row(horizontalArrangement = Arrangement.spacedBy(6.dp)) {
                                    OutlinedButton(
                                        onClick = { highlightedIndices = setOf(fix.index) },
                                        modifier = Modifier.weight(1f)
                                    ) {
                                        Icon(Icons.Default.Visibility, contentDescription = null, modifier = Modifier.size(14.dp))
                                        Spacer(Modifier.width(4.dp))
                                        Text(copy.locateLabel, style = MaterialTheme.typography.labelSmall)
                                    }
                                    Button(
                                        onClick = {
                                            highlightedIndices = emptySet()
                                            onUpdateFacelet(fix.index, fix.toColor)
                                        },
                                        modifier = Modifier.weight(1f)
                                    ) {
                                        Icon(Icons.Default.AutoFixHigh, contentDescription = null, modifier = Modifier.size(14.dp))
                                        Spacer(Modifier.width(4.dp))
                                        Text(copy.swapLabel, style = MaterialTheme.typography.labelSmall)
                                    }
                                }
                            }
                        }
                    } else if (swapSuggestions.isNotEmpty()) {
                        val s = swapSuggestions.first()
                        Surface(
                            color = MaterialTheme.colorScheme.secondaryContainer.copy(alpha = 0.7f),
                            shape = RoundedCornerShape(10.dp),
                            modifier = Modifier.fillMaxWidth()
                        ) {
                            Column(
                                modifier = Modifier.padding(10.dp),
                                verticalArrangement = Arrangement.spacedBy(6.dp)
                            ) {
                                Text(
                                    text = copy.swapsTitle,
                                    style = MaterialTheme.typography.labelMedium,
                                    fontWeight = FontWeight.Bold
                                )
                                Text(
                                    text = "${s.faceA.title(state.language)} (${copy.rowPrefix}${s.rowA} ${copy.colPrefix}${s.colA}) ↔ ${s.faceB.title(state.language)} (${copy.rowPrefix}${s.rowB} ${copy.colPrefix}${s.colB})",
                                    style = MaterialTheme.typography.bodySmall,
                                    fontWeight = FontWeight.SemiBold
                                )
                                Row(horizontalArrangement = Arrangement.spacedBy(6.dp)) {
                                    OutlinedButton(
                                        onClick = { highlightedIndices = setOf(s.indexA, s.indexB) },
                                        modifier = Modifier.weight(1f)
                                    ) {
                                        Icon(Icons.Default.Visibility, contentDescription = null, modifier = Modifier.size(14.dp))
                                        Spacer(Modifier.width(4.dp))
                                        Text(copy.locateLabel, style = MaterialTheme.typography.labelSmall)
                                    }
                                    Button(
                                        onClick = {
                                            val updated = state.facelets.toMutableList()
                                            val tmp = updated[s.indexA]
                                            updated[s.indexA] = updated[s.indexB]
                                            updated[s.indexB] = tmp
                                            highlightedIndices = emptySet()
                                            onApplyFacelets(updated)
                                        },
                                        modifier = Modifier.weight(1f)
                                    ) {
                                        Icon(Icons.Default.SwapHoriz, contentDescription = null, modifier = Modifier.size(14.dp))
                                        Spacer(Modifier.width(4.dp))
                                        Text(copy.swapLabel, style = MaterialTheme.typography.labelSmall)
                                    }
                                }
                            }
                        }
                    }

                    OutlinedButton(
                        onClick = { helpDialogOpen = true },
                        modifier = Modifier.fillMaxWidth().padding(top = 2.dp)
                    ) {
                        Icon(Icons.Default.HelpOutline, contentDescription = null, modifier = Modifier.size(16.dp))
                        Spacer(Modifier.width(6.dp))
                        Text(stringResource(R.string.help_button))
                    }
                }
            }
        }

        Button(
            onClick = onSolve,
            enabled = state.validation.isValid && !state.validation.isSolved && !state.isSolving,
            modifier = Modifier.fillMaxWidth().height(50.dp)
        ) {
            Text(stringResource(R.string.solve_button))
        }
    }

    if (helpDialogOpen) {
        ValidationHelpDialog(
            state = state,
            autoRotationFix = autoRotationFix,
            swapSuggestions = swapSuggestions,
            onDismiss = { helpDialogOpen = false },
            onApplyAutoRotation = { fixed ->
                highlightedIndices = emptySet()
                onApplyFacelets(fixed)
                helpDialogOpen = false
            },
            onHighlightPair = { idxA, idxB ->
                highlightedIndices = setOf(idxA, idxB)
                helpDialogOpen = false
            },
            onApplySwap = { idxA, idxB ->
                val updated = state.facelets.toMutableList()
                val tmp = updated[idxA]
                updated[idxA] = updated[idxB]
                updated[idxB] = tmp
                highlightedIndices = emptySet()
                onApplyFacelets(updated)
                helpDialogOpen = false
            }
        )
    }
}

private data class HelpCopy(
    val modalTitle: String,
    val allGoodTitle: String,
    val allGoodDesc: String,
    val autoRotTitle: String,
    val autoRotDesc: String,
    val autoRotCta: String,
    val swapsTitle: String,
    val swapsDesc: String,
    val locateLabel: String,
    val swapLabel: String,
    val sameFaceTag: String,
    val rowPrefix: String,
    val colPrefix: String,
    val orientationTitle: String,
    val orientationDesc: String,
    val physicalNote: String
)

private fun helpCopyFor(lang: AppLanguage): HelpCopy = when (lang) {
    AppLanguage.FR -> HelpCopy(
        modalTitle = "Diagnostic & Guide de correction",
        allGoodTitle = "Aucune erreur détectée",
        allGoodDesc = "Votre cube est mathématiquement valide et prêt à être résolu en 3D.",
        autoRotTitle = "Orientation corrigible automatiquement !",
        autoRotDesc = "Vos 54 couleurs sont justes, mais une ou plusieurs faces ont été scannées tournées.",
        autoRotCta = "Corriger l’orientation automatiquement",
        swapsTitle = "Paires de cases à vérifier en priorité",
        swapsDesc = "Vos 9/9 couleurs sont bonnes. Vérifiez ces paires sur votre vrai cube — l’une d’elles rend le cube valide :",
        locateLabel = "Localiser",
        swapLabel = "Échanger",
        sameFaceTag = "Même face",
        rowPrefix = "L",
        colPrefix = "C",
        orientationTitle = "Rappel d’orientation des 6 faces",
        orientationDesc = "Vert, Rouge, Bleu et Orange ont le Blanc en haut. La face Blanche a le Bleu en haut. La face Jaune a le Vert en haut.",
        physicalNote = "Note : si votre vrai cube s’est déjà démonté ou qu’un coin a été tourné à la main, il est impossible à résoudre sans replacer physiquement la pièce."
    )
    AppLanguage.AR -> HelpCopy(
        modalTitle = "دليل التشخيص والتصحيح",
        allGoodTitle = "لا توجد أي أخطاء",
        allGoodDesc = "المكعب صحيح رياضياً وجاهز للحل ثلاثي الأبعاد.",
        autoRotTitle = "تم إيجاد تصحيح تلقائي للاتجاه!",
        autoRotDesc = "الألوان الـ 54 صحيحة، ولكن تم مسح وجه واحد أو أكثر بشكل مدوّر.",
        autoRotCta = "تصحيح الاتجاه تلقائياً",
        swapsTitle = "أزواج المربعات المقترح فحصها أولاً",
        swapsDesc = "جميع الألوان مكتملة 9/9. قارن هذه الأزواج مع مكعبك الحقيقي — تبديل أحدها يصلح المكعب فوراً:",
        locateLabel = "تحديد",
        swapLabel = "تبديل",
        sameFaceTag = "نفس الوجه",
        rowPrefix = "ص",
        colPrefix = "ع",
        orientationTitle = "تذكير اتجاه الأوجه الستة",
        orientationDesc = "الأخضر والأحمر والأزرق والبرتقالي يكون الأبيض بالأعلى. الوجه الأبيض يكون الأزرق بالأعلى. الوجه الأصفر يكون الأخضر بالأعلى.",
        physicalNote = "ملاحظة: إذا تفكّك مكعبك الحقيقي سابقاً أو التفت زاوية باليد، فلا يمكن حله رياضياً إلا بإعادة القطعة لمكانها."
    )
    AppLanguage.ES -> HelpCopy(
        modalTitle = "Diagnóstico y guía de corrección",
        allGoodTitle = "Sin errores detectados",
        allGoodDesc = "Tu cubo es matemáticamente válido y está listo para resolverse en 3D.",
        autoRotTitle = "¡Corrección de orientación encontrada!",
        autoRotDesc = "Tus 54 colores son correctos, pero una o más caras se escanearon giradas.",
        autoRotCta = "Corregir orientación automáticamente",
        swapsTitle = "Pares de casillas a revisar primero",
        swapsDesc = "Todos los colores están en 9/9. Comprueba estos pares en tu cubo real — uno de ellos lo hace válido:",
        locateLabel = "Ubicar",
        swapLabel = "Intercambiar",
        sameFaceTag = "Misma cara",
        rowPrefix = "F",
        colPrefix = "C",
        orientationTitle = "Guía de orientación de las 6 caras",
        orientationDesc = "Verde, Rojo, Azul y Naranja tienen Blanco arriba. Blanca tiene Azul arriba. Amarilla tiene Verde arriba.",
        physicalNote = "Nota: si tu cubo real se desmontó alguna vez o una esquina se giró a mano, es imposible resolverlo sin reensamblar la pieza."
    )
    AppLanguage.DE -> HelpCopy(
        modalTitle = "Diagnose & Korrekturhilfe",
        allGoodTitle = "Keine Fehler gefunden",
        allGoodDesc = "Dein Würfel ist mathematisch gültig und bereit für die 3D-Lösung.",
        autoRotTitle = "Automatische Drehung gefunden!",
        autoRotDesc = "Alle 54 Farben stimmen, aber eine oder mehrere Seiten wurden verdreht gescannt.",
        autoRotCta = "Ausrichtung automatisch korrigieren",
        swapsTitle = "Verdächtige Felderpaare zuerst prüfen",
        swapsDesc = "Alle Farben sind 9/9. Prüfe diese Paare an deinem echten Würfel — ein Tausch macht ihn lösbar:",
        locateLabel = "Zeigen",
        swapLabel = "Tauschen",
        sameFaceTag = "Gleiche Seite",
        rowPrefix = "Z",
        colPrefix = "S",
        orientationTitle = "Ausrichtung der 6 Seiten",
        orientationDesc = "Grün, Rot, Blau und Orange haben Weiß oben. Weiß hat Blau oben. Gelb hat Grün oben.",
        physicalNote = "Hinweis: Wurde dein echter Würfel jemals zerlegt oder eine Ecke von Hand verdreht, muss das Teil physisch zurückgesetzt werden."
    )
    AppLanguage.EN -> HelpCopy(
        modalTitle = "Diagnostic & Repair Guide",
        allGoodTitle = "No errors detected",
        allGoodDesc = "Your cube is mathematically valid and ready to solve in 3D.",
        autoRotTitle = "Automatic orientation fix found!",
        autoRotDesc = "All 54 sticker colors are right, but one or more faces were scanned rotated.",
        autoRotCta = "Auto-fix face orientation",
        swapsTitle = "Suspect sticker pairs to check first",
        swapsDesc = "All colors are 9/9. Check these exact pairs on your physical cube — fixing one makes it valid:",
        locateLabel = "Locate",
        swapLabel = "Swap",
        sameFaceTag = "Same face",
        rowPrefix = "R",
        colPrefix = "C",
        orientationTitle = "6-face orientation reference",
        orientationDesc = "Green, Red, Blue & Orange keep White on top. White face keeps Blue on top. Yellow face keeps Green on top.",
        physicalNote = "Note: if your physical cube was ever disassembled or a corner was twisted by hand, it cannot be solved until the piece is fixed physically."
    )
}

private fun issueGuideFor(kind: ValidationIssueKind, lang: AppLanguage): Triple<String, String, String> = when (lang) {
    AppLanguage.FR -> when (kind) {
        ValidationIssueKind.COLOR_COUNTS -> Triple(
            "Nombre de couleurs déséquilibré",
            "La caméra a confondu deux couleurs proches (souvent Rouge ↔ Orange ou Blanc ↔ Jaune).",
            "Touchez la couleur manquante (-1) dans la palette puis corrigez une case d’une couleur en trop (+1)."
        )
        ValidationIssueKind.DUPLICATE_CENTERS -> Triple(
            "Deux faces ont le même centre",
            "Chaque face possède un centre fixe unique.",
            "Corrigez les centres entourés en rouge pour avoir les 6 couleurs différentes."
        )
        ValidationIssueKind.INVALID_CORNER -> Triple(
            "Coin impossible ou en double",
            "Un coin réunit 3 couleurs incompatibles (ex. Blanc+Jaune) ou apparaît deux fois.",
            "Vérifiez les cases entourées en rouge sur votre vrai cube ou essayez le bouton 90°."
        )
        ValidationIssueKind.CORNER_TWIST -> Triple(
            "Un coin est pivoté sur lui-même",
            "Toutes les pièces existent mais l’orientation des 8 coins est impossible.",
            "Vérifiez les coins Blanc/Jaune sur votre vrai cube ou testez une paire suggérée ci-dessus."
        )
        ValidationIssueKind.INVALID_EDGE -> Triple(
            "Arête impossible ou en double",
            "Une arête associe deux couleurs opposées (ex. Vert+Bleu) ou existe en double.",
            "Vérifiez les cases entourées en rouge sur votre cube réel."
        )
        ValidationIssueKind.EDGE_FLIP -> Triple(
            "Une arête est retournée",
            "Deux stickers d’une arête ont été lus à l’envers.",
            "Vérifiez les 12 arêtes (milieux des bords) contre votre vrai cube."
        )
        ValidationIssueKind.PERMUTATION_PARITY -> Triple(
            "2 pièces semblent échangées (parité globale)",
            "Vos 9/9 couleurs, 8 coins et 12 arêtes existent tous, mais 2 pièces sont permutées.",
            "Comparez les paires suggérées ci-dessus avec votre vrai cube (Ligne/Colonne) et vérifiez l’orientation Blanc/Jaune."
        )
    }
    AppLanguage.AR -> when (kind) {
        ValidationIssueKind.COLOR_COUNTS -> Triple(
            "عدد الألوان غير متوازن",
            "التبست الكاميرا بين لونين متقاربين (غالباً أحمر ↔ برتقالي أو أبيض ↔ أصفر).",
            "اختر اللون الناقص (-1) من اللوحة ثم اضغط على مربع خاطئ من اللون الزائد (+1)."
        )
        ValidationIssueKind.DUPLICATE_CENTERS -> Triple(
            "وجهان لهما نفس لون المركز",
            "لكل وجه مركز فريد ثابت.",
            "صحّح المراكز المحددة بالأحمر لتصبح الألوان الستة مختلفة."
        )
        ValidationIssueKind.INVALID_CORNER -> Triple(
            "زاوية مستحيلة أو مكررة",
            "تجمع الزاوية ألواناً متقابلة أو تظهر مرتين، غالباً بسبب وجه مدوّر 90°.",
            "افحص المربعات المحددة بالأحمر على مكعبك الحقيقي أو جرّب زر 90°."
        )
        ValidationIssueKind.CORNER_TWIST -> Triple(
            "إحدى الزوايا ملتوية",
            "كل القطع موجودة لكن اتجاه الزوايا مستحيل رياضياً.",
            "تحقق من الزوايا على مكعبك الحقيقي أو جرّب الأزواج المقترحة أعلاه."
        )
        ValidationIssueKind.INVALID_EDGE -> Triple(
            "حافة مستحيلة أو مكررة",
            "حافة تحمل لونين متقابلين أو مكررة مرتين.",
            "افحص المربعات المحددة بالأحمر على مكعبك الحقيقي."
        )
        ValidationIssueKind.EDGE_FLIP -> Triple(
            "حافة مقلوبة",
            "تمت قراءة ملصقي حافة بشكل معكوس.",
            "راجع الحواف الـ 12 (منتصف الأضلاع) مقارنة بمكعبك الحقيقي."
        )
        ValidationIssueKind.PERMUTATION_PARITY -> Triple(
            "قطعتان متبادلتان (تكافؤ عام)",
            "الألوان الـ 9/9 والزوايا والحواف كلها موجودة، لكن هناك تبديل بين قطعتين.",
            "قارن الأزواج المقترحة أعلاه مع مكعبك الحقيقي وتأكد من اتجاه الأبيض والأصفر."
        )
    }
    AppLanguage.ES -> when (kind) {
        ValidationIssueKind.COLOR_COUNTS -> Triple(
            "Cantidad de colores desigual",
            "La cámara confundió dos tonos cercanos (Rojo ↔ Naranja o Blanco ↔ Amarillo).",
            "Elige el color faltante (-1) en la paleta y toca una casilla errónea del color sobrante (+1)."
        )
        ValidationIssueKind.DUPLICATE_CENTERS -> Triple(
            "Dos caras comparten centro",
            "Cada centro debe tener un color único.",
            "Corrige los centros marcados en rojo para tener los 6 colores distintos."
        )
        ValidationIssueKind.INVALID_CORNER -> Triple(
            "Esquina imposible o duplicada",
            "Una esquina mezcla colores opuestos o se repite; suele ocurrir si una cara se escaneó girada.",
            "Revisa las casillas en rojo en tu cubo real o pulsa 90° en esa cara."
        )
        ValidationIssueKind.CORNER_TWIST -> Triple(
            "Una esquina está girada",
            "Todas las piezas existen pero la orientación total de esquinas es imposible.",
            "Comprueba tus esquinas físicas o revisa los pares sugeridos arriba."
        )
        ValidationIssueKind.INVALID_EDGE -> Triple(
            "Arista imposible o duplicada",
            "Una arista tiene colores opuestos o aparece dos veces.",
            "Revisa las casillas en rojo comparándolas con tu cubo real."
        )
        ValidationIssueKind.EDGE_FLIP -> Triple(
            "Una arista está volteada",
            "Dos colores de una arista se leyeron invertidos.",
            "Revisa las 12 aristas (centros de bordes) frente a tu cubo físico."
        )
        ValidationIssueKind.PERMUTATION_PARITY -> Triple(
            "2 piezas parecen intercambiadas",
            "Los 9/9 colores, 8 esquinas y 12 aristas existen, pero dos piezas están permutadas.",
            "Compara los pares sugeridos arriba con tu cubo real y verifica la orientación de Blanca y Amarilla."
        )
    }
    AppLanguage.DE -> when (kind) {
        ValidationIssueKind.COLOR_COUNTS -> Triple(
            "Ungleiche Farbzahl",
            "Die Kamera hat ähnliche Farben verwechselt (oft Rot ↔ Orange oder Weiß ↔ Gelb).",
            "Wähle die fehlende Farbe (-1) und tippe auf ein falsches Feld der überzähligen Farbe (+1)."
        )
        ValidationIssueKind.DUPLICATE_CENTERS -> Triple(
            "Zwei Seiten haben dasselbe Zentrum",
            "Jede der 6 Mitten muss eindeutig sein.",
            "Korrigiere die rot markierten Mittelfelder."
        )
        ValidationIssueKind.INVALID_CORNER -> Triple(
            "Unmögliche oder doppelte Ecke",
            "Eine Ecke enthält gegenüberliegende Farben oder existiert doppelt (oft durch eine gedrehte Seite).",
            "Prüfe die rot markierten Felder oder tippe auf 90°."
        )
        ValidationIssueKind.CORNER_TWIST -> Triple(
            "Eine Ecke ist verdreht",
            "Alle Steine existieren, aber die Eck-Orientierung ist mathematisch unmöglich.",
            "Prüfe die Ecken an deinem echten Würfel oder die Vorschläge oben."
        )
        ValidationIssueKind.INVALID_EDGE -> Triple(
            "Unmögliche oder doppelte Kante",
            "Eine Kante enthält gegenüberliegende Farben oder ist doppelt vorhanden.",
            "Prüfe die rot markierten Felder an deinem Würfel."
        )
        ValidationIssueKind.EDGE_FLIP -> Triple(
            "Eine Kante ist umgedreht",
            "Zwei Farben einer Kante wurden vertauscht erkannt.",
            "Prüfe die 12 Kanten (Randmitten) an deinem echten Würfel."
        )
        ValidationIssueKind.PERMUTATION_PARITY -> Triple(
            "2 Steine scheinen vertauscht",
            "Alle 9/9 Farben, 8 Ecken und 12 Kanten sind da, aber zwei Steine sind vertauscht.",
            "Vergleiche die vorgeschlagenen Paare oben direkt mit deinem echten Würfel."
        )
    }
    AppLanguage.EN -> when (kind) {
        ValidationIssueKind.COLOR_COUNTS -> Triple(
            "Unbalanced color counts",
            "The camera likely confused two similar colors (often Red ↔ Orange or White ↔ Yellow).",
            "Pick the missing color (-1) from the palette and tap a misread sticker of an excess color (+1)."
        )
        ValidationIssueKind.DUPLICATE_CENTERS -> Triple(
            "Two faces share the same center",
            "Every center sticker on a Rubik’s Cube is unique.",
            "Fix the red-outlined center stickers so all 6 centers have distinct colors."
        )
        ValidationIssueKind.INVALID_CORNER -> Triple(
            "Impossible or duplicate corner",
            "A corner mixes opposite colors or appears twice — often because a face was scanned rotated 90°.",
            "Check the red-outlined stickers on your real cube or tap 90° on that face."
        )
        ValidationIssueKind.CORNER_TWIST -> Triple(
            "A corner is twisted in place",
            "All pieces exist, but total corner orientation is impossible.",
            "Check White/Yellow corners on your real cube or try the suggested pairs above."
        )
        ValidationIssueKind.INVALID_EDGE -> Triple(
            "Impossible or duplicate edge",
            "An edge combines opposite colors or appears twice.",
            "Inspect the red-outlined stickers against your physical cube."
        )
        ValidationIssueKind.EDGE_FLIP -> Triple(
            "An edge is flipped",
            "Two stickers on an edge were read swapped.",
            "Check the 12 edges (middle of each border) against your physical cube."
        )
        ValidationIssueKind.PERMUTATION_PARITY -> Triple(
            "2 pieces appear swapped (parity)",
            "All 9/9 colors, 8 corners, and 12 edges exist, yet two pieces are swapped.",
            "Compare the suggested pairs above directly with your real cube (Row/Col) and check White/Yellow face orientation."
        )
    }
}

@Composable
private fun ValidationHelpDialog(
    state: CubeUiState,
    autoRotationFix: FaceRotationFix?,
    swapSuggestions: List<StickerSwapSuggestion>,
    onDismiss: () -> Unit,
    onApplyAutoRotation: (List<CubeColor>) -> Unit,
    onHighlightPair: (Int, Int) -> Unit,
    onApplySwap: (Int, Int) -> Unit
) {
    val copy = remember(state.language) { helpCopyFor(state.language) }
    val uniqueKinds = remember(state.validation.issues) {
        state.validation.issues.map { it.kind }.distinct()
    }

    AlertDialog(
        onDismissRequest = onDismiss,
        confirmButton = {
            TextButton(onClick = onDismiss) {
                Text(stringResource(R.string.help_close))
            }
        },
        title = {
            Row(verticalAlignment = Alignment.CenterVertically) {
                Icon(
                    imageVector = Icons.Default.HelpOutline,
                    contentDescription = null,
                    tint = MaterialTheme.colorScheme.primary
                )
                Spacer(Modifier.width(8.dp))
                Text(copy.modalTitle, style = MaterialTheme.typography.titleMedium, fontWeight = FontWeight.Bold)
            }
        },
        text = {
            Column(
                modifier = Modifier
                    .fillMaxWidth()
                    .verticalScroll(rememberScrollState()),
                verticalArrangement = Arrangement.spacedBy(10.dp)
            ) {
                if (state.validation.isValid) {
                    Surface(
                        color = Color(0xFF16A34A).copy(alpha = 0.14f),
                        shape = RoundedCornerShape(12.dp),
                        modifier = Modifier.fillMaxWidth()
                    ) {
                        Row(
                            modifier = Modifier.padding(10.dp),
                            verticalAlignment = Alignment.CenterVertically
                        ) {
                            Icon(Icons.Default.CheckCircle, contentDescription = null, tint = Color(0xFF16A34A))
                            Spacer(Modifier.width(8.dp))
                            Column {
                                Text(copy.allGoodTitle, fontWeight = FontWeight.Bold, style = MaterialTheme.typography.bodyMedium)
                                Text(copy.allGoodDesc, style = MaterialTheme.typography.bodySmall)
                            }
                        }
                    }
                } else {
                    // 1. Automatic 1-tap orientation fix if detected
                    if (autoRotationFix != null) {
                        Surface(
                            color = MaterialTheme.colorScheme.primaryContainer.copy(alpha = 0.7f),
                            shape = RoundedCornerShape(12.dp),
                            modifier = Modifier.fillMaxWidth()
                        ) {
                            Column(
                                modifier = Modifier.padding(10.dp),
                                verticalArrangement = Arrangement.spacedBy(6.dp)
                            ) {
                                Text(copy.autoRotTitle, fontWeight = FontWeight.Bold, style = MaterialTheme.typography.bodyMedium)
                                Text(copy.autoRotDesc, style = MaterialTheme.typography.bodySmall)
                                Button(
                                    onClick = { onApplyAutoRotation(autoRotationFix.fixedFacelets) },
                                    modifier = Modifier.fillMaxWidth()
                                ) {
                                    Icon(Icons.Default.AutoFixHigh, contentDescription = null, modifier = Modifier.size(16.dp))
                                    Spacer(Modifier.width(6.dp))
                                    Text(copy.autoRotCta)
                                }
                            }
                        }
                    }

                    // 2. Plain-language explanation of active errors
                    uniqueKinds.forEach { kind ->
                        val (title, why, how) = issueGuideFor(kind, state.language)
                        Surface(
                            color = MaterialTheme.colorScheme.errorContainer.copy(alpha = 0.35f),
                            shape = RoundedCornerShape(12.dp),
                            modifier = Modifier.fillMaxWidth()
                        ) {
                            Column(
                                modifier = Modifier.padding(10.dp),
                                verticalArrangement = Arrangement.spacedBy(4.dp)
                            ) {
                                Text(
                                    text = title,
                                    fontWeight = FontWeight.Bold,
                                    style = MaterialTheme.typography.bodyMedium,
                                    color = MaterialTheme.colorScheme.error
                                )
                                Text(text = why, style = MaterialTheme.typography.bodySmall)
                                Text(
                                    text = "→ $how",
                                    style = MaterialTheme.typography.bodySmall,
                                    fontWeight = FontWeight.SemiBold
                                )
                            }
                        }
                    }

                    // 3. Ranked 2-sticker swap suggestions
                    if (swapSuggestions.isNotEmpty()) {
                        Surface(
                            color = MaterialTheme.colorScheme.secondaryContainer.copy(alpha = 0.55f),
                            shape = RoundedCornerShape(12.dp),
                            modifier = Modifier.fillMaxWidth()
                        ) {
                            Column(
                                modifier = Modifier.padding(10.dp),
                                verticalArrangement = Arrangement.spacedBy(8.dp)
                            ) {
                                Text(copy.swapsTitle, fontWeight = FontWeight.Bold, style = MaterialTheme.typography.bodyMedium)
                                Text(copy.swapsDesc, style = MaterialTheme.typography.bodySmall)

                                swapSuggestions.forEach { s ->
                                    Surface(
                                        color = MaterialTheme.colorScheme.surface,
                                        shape = RoundedCornerShape(10.dp),
                                        modifier = Modifier.fillMaxWidth()
                                    ) {
                                        Column(
                                            modifier = Modifier.padding(8.dp),
                                            verticalArrangement = Arrangement.spacedBy(6.dp)
                                        ) {
                                            Row(
                                                verticalAlignment = Alignment.CenterVertically,
                                                horizontalArrangement = Arrangement.spacedBy(6.dp)
                                            ) {
                                                Box(
                                                    modifier = Modifier
                                                        .size(14.dp)
                                                        .clip(RoundedCornerShape(3.dp))
                                                        .background(s.colorA.composeColor)
                                                        .border(1.dp, Color.Black.copy(alpha = 0.3f), RoundedCornerShape(3.dp))
                                                )
                                                Text(
                                                    text = "${s.faceA.title(state.language)} (${copy.rowPrefix}${s.rowA} ${copy.colPrefix}${s.colA})",
                                                    style = MaterialTheme.typography.labelSmall,
                                                    fontWeight = FontWeight.SemiBold
                                                )
                                            }
                                            Row(
                                                verticalAlignment = Alignment.CenterVertically,
                                                horizontalArrangement = Arrangement.spacedBy(6.dp)
                                            ) {
                                                Box(
                                                    modifier = Modifier
                                                        .size(14.dp)
                                                        .clip(RoundedCornerShape(3.dp))
                                                        .background(s.colorB.composeColor)
                                                        .border(1.dp, Color.Black.copy(alpha = 0.3f), RoundedCornerShape(3.dp))
                                                )
                                                Text(
                                                    text = "${s.faceB.title(state.language)} (${copy.rowPrefix}${s.rowB} ${copy.colPrefix}${s.colB})",
                                                    style = MaterialTheme.typography.labelSmall,
                                                    fontWeight = FontWeight.SemiBold
                                                )
                                            }
                                            Row(
                                                modifier = Modifier.fillMaxWidth(),
                                                horizontalArrangement = Arrangement.spacedBy(6.dp)
                                            ) {
                                                OutlinedButton(
                                                    onClick = { onHighlightPair(s.indexA, s.indexB) },
                                                    modifier = Modifier.weight(1f),
                                                    contentPadding = PaddingValues(horizontal = 6.dp, vertical = 4.dp)
                                                ) {
                                                    Icon(Icons.Default.Visibility, contentDescription = null, modifier = Modifier.size(14.dp))
                                                    Spacer(Modifier.width(4.dp))
                                                    Text(copy.locateLabel, style = MaterialTheme.typography.labelSmall)
                                                }
                                                Button(
                                                    onClick = { onApplySwap(s.indexA, s.indexB) },
                                                    modifier = Modifier.weight(1f),
                                                    contentPadding = PaddingValues(horizontal = 6.dp, vertical = 4.dp)
                                                ) {
                                                    Icon(Icons.Default.SwapHoriz, contentDescription = null, modifier = Modifier.size(14.dp))
                                                    Spacer(Modifier.width(4.dp))
                                                    Text(copy.swapLabel, style = MaterialTheme.typography.labelSmall)
                                                }
                                            }
                                        }
                                    }
                                }
                            }
                        }
                    }
                }

                // 4. 6-Face orientation reminder + physical cube note
                Surface(
                    color = MaterialTheme.colorScheme.surfaceVariant.copy(alpha = 0.65f),
                    shape = RoundedCornerShape(12.dp),
                    modifier = Modifier.fillMaxWidth()
                ) {
                    Column(
                        modifier = Modifier.padding(10.dp),
                        verticalArrangement = Arrangement.spacedBy(4.dp)
                    ) {
                        Row(verticalAlignment = Alignment.CenterVertically) {
                            Icon(Icons.Default.Info, contentDescription = null, modifier = Modifier.size(16.dp))
                            Spacer(Modifier.width(6.dp))
                            Text(copy.orientationTitle, fontWeight = FontWeight.Bold, style = MaterialTheme.typography.labelMedium)
                        }
                        Text(copy.orientationDesc, style = MaterialTheme.typography.bodySmall)
                        Text(
                            text = copy.physicalNote,
                            style = MaterialTheme.typography.labelSmall,
                            color = MaterialTheme.colorScheme.onSurfaceVariant
                        )
                    }
                }
            }
        }
    )
}

@Composable
private fun FaceCard2D(
    faceIndex: Int,
    facelets: List<CubeColor>,
    faultyIndices: Set<Int>,
    highlightedIndices: Set<Int>,
    onRotateFace90: (Int) -> Unit,
    onStickerClick: (Int) -> Unit
) {
    Column(
        horizontalAlignment = Alignment.CenterHorizontally,
        verticalArrangement = Arrangement.spacedBy(2.dp)
    ) {
        Row(
            modifier = Modifier
                .width(76.dp)
                .clip(RoundedCornerShape(6.dp))
                .clickable { onRotateFace90(faceIndex) }
                .padding(horizontal = 4.dp, vertical = 1.dp),
            horizontalArrangement = Arrangement.Center,
            verticalAlignment = Alignment.CenterVertically
        ) {
            Icon(
                imageVector = Icons.Default.RotateRight,
                contentDescription = "Rotate 90",
                modifier = Modifier.size(12.dp),
                tint = MaterialTheme.colorScheme.primary
            )
            Spacer(Modifier.width(2.dp))
            Text(
                text = "90°",
                style = MaterialTheme.typography.labelSmall,
                color = MaterialTheme.colorScheme.primary
            )
        }

        Column(
            modifier = Modifier
                .size(76.dp)
                .clip(RoundedCornerShape(8.dp))
                .background(Color(0xFF0F172A))
                .padding(3.dp),
            verticalArrangement = Arrangement.spacedBy(2.dp)
        ) {
            for (row in 0 until 3) {
                Row(
                    modifier = Modifier.weight(1f),
                    horizontalArrangement = Arrangement.spacedBy(2.dp)
                ) {
                    for (col in 0 until 3) {
                        val globalIndex = faceIndex * 9 + row * 3 + col
                        val isFaulty = globalIndex in faultyIndices
                        val isHighlighted = globalIndex in highlightedIndices
                        Box(
                            modifier = Modifier
                                .weight(1f)
                                .fillMaxHeight()
                                .clip(RoundedCornerShape(3.dp))
                                .background(facelets[globalIndex].composeColor)
                                .then(
                                    when {
                                        isHighlighted -> Modifier.border(
                                            2.5.dp,
                                            Color(0xFF06B6D4),
                                            RoundedCornerShape(3.dp)
                                        )
                                        isFaulty -> Modifier.border(
                                            2.dp,
                                            Color(0xFFEF4444),
                                            RoundedCornerShape(3.dp)
                                        )
                                        else -> Modifier
                                    }
                                )
                                .clickable { onStickerClick(globalIndex) }
                        )
                    }
                }
            }
        }
    }
}
