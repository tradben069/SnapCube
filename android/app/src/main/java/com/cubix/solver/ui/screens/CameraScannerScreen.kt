package com.cubix.solver.ui.screens

import android.Manifest
import android.content.pm.PackageManager
import android.graphics.ImageDecoder
import android.net.Uri
import android.os.Build
import android.provider.MediaStore
import androidx.activity.compose.rememberLauncherForActivityResult
import androidx.activity.result.contract.ActivityResultContracts
import androidx.camera.core.CameraSelector
import androidx.camera.core.ImageCapture
import androidx.camera.core.Preview
import androidx.camera.lifecycle.ProcessCameraProvider
import androidx.camera.view.PreviewView
import androidx.compose.foundation.Canvas
import androidx.compose.foundation.background
import androidx.compose.foundation.border
import androidx.compose.foundation.layout.*
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.filled.CameraAlt
import androidx.compose.material.icons.filled.Check
import androidx.compose.material.icons.filled.PhotoLibrary
import androidx.compose.material.icons.filled.Shuffle
import androidx.compose.material3.*
import androidx.compose.runtime.*
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.geometry.Offset
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.Path
import androidx.compose.ui.graphics.drawscope.Stroke
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.platform.LocalLayoutDirection
import androidx.compose.ui.res.stringResource
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.unit.LayoutDirection
import androidx.compose.ui.unit.dp
import androidx.compose.ui.viewinterop.AndroidView
import androidx.core.content.ContextCompat
import androidx.lifecycle.compose.LocalLifecycleOwner
import com.cubix.solver.R
import com.cubix.solver.config.AppConfig
import com.cubix.solver.domain.model.AppLanguage
import com.cubix.solver.domain.model.CubeColor
import com.cubix.solver.domain.vision.ColorDetector
import com.cubix.solver.domain.vision.CornerShotDetection
import com.cubix.solver.domain.vision.IsoFaceRole
import com.cubix.solver.ui.viewmodel.CubeUiState
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.delay
import kotlinx.coroutines.isActive
import kotlinx.coroutines.withContext

@Composable
fun CameraScannerScreen(
    state: CubeUiState,
    onSelectShot: (Int) -> Unit,
    onBitmapCaptured: (android.graphics.Bitmap) -> Unit,
    onLaunchDemo: () -> Unit,
    onProceedToValidation: () -> Unit
) {
    val context = LocalContext.current
    val lifecycleOwner = LocalLifecycleOwner.current
    var previewViewRef by remember { mutableStateOf<PreviewView?>(null) }
    var liveDetection by remember { mutableStateOf<CornerShotDetection?>(null) }
    val liveDetector = remember { ColorDetector() }

    var hasCameraPermission by remember {
        mutableStateOf(
            ContextCompat.checkSelfPermission(context, Manifest.permission.CAMERA) ==
                PackageManager.PERMISSION_GRANTED
        )
    }

    val permissionLauncher = rememberLauncherForActivityResult(
        contract = ActivityResultContracts.RequestPermission()
    ) { granted ->
        hasCameraPermission = granted
    }

    LaunchedEffect(Unit) {
        if (!hasCameraPermission) {
            permissionLauncher.launch(Manifest.permission.CAMERA)
        }
    }

    // Live 27-sticker isometric 3-face CIELAB preview loop
    LaunchedEffect(hasCameraPermission, state.capturedShots, state.activeShotIndex) {
        if (!hasCameraPermission) {
            liveDetection = null
            return@LaunchedEffect
        }
        val calibratedCenters = liveDetector.extractCalibratedCentersFromShots(state.capturedShots)
        while (isActive) {
            val bmp = previewViewRef?.bitmap
            if (bmp != null) {
                val det = withContext(Dispatchers.Default) {
                    liveDetector.detectCornerShot(bmp, state.activeShotIndex, calibratedCenters)
                }
                liveDetection = det
            }
            delay(AppConfig.Vision.LIVE_ANALYSIS_THROTTLE_MS)
        }
    }

    val galleryLauncher = rememberLauncherForActivityResult(
        contract = ActivityResultContracts.GetContent()
    ) { uri: Uri? ->
        uri ?: return@rememberLauncherForActivityResult
        val bitmap = if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.P) {
            ImageDecoder.decodeBitmap(ImageDecoder.createSource(context.contentResolver, uri))
                .copy(android.graphics.Bitmap.Config.ARGB_8888, false)
        } else {
            @Suppress("DEPRECATION")
            MediaStore.Images.Media.getBitmap(context.contentResolver, uri)
        }
        onBitmapCaptured(bitmap)
    }

    val activeShot = state.activeShot
    val topAligned = liveDetection?.topColors?.getOrNull(4) == activeShot.topFace.defaultColor
    val leftAligned = liveDetection?.leftColors?.getOrNull(4) == activeShot.leftFace.defaultColor
    val rightAligned = liveDetection?.rightColors?.getOrNull(4) == activeShot.rightFace.defaultColor

    val captureBtnLabel = when (state.language) {
        AppLanguage.FR -> "Capturer photo ${activeShot.id + 1}/5"
        AppLanguage.AR -> "التقاط الصورة ${activeShot.id + 1}/5"
        AppLanguage.ES -> "Capturar foto ${activeShot.id + 1}/5"
        AppLanguage.DE -> "Foto ${activeShot.id + 1}/5 aufnehmen"
        AppLanguage.EN -> "Capture photo ${activeShot.id + 1}/5"
    }

    val reconstructLabel = when (state.language) {
        AppLanguage.FR -> "Reconstruire & vérifier"
        AppLanguage.AR -> "إعادة بناء المكعب والتحقق"
        AppLanguage.ES -> "Reconstruir y validar"
        AppLanguage.DE -> "Würfel rekonstruieren"
        AppLanguage.EN -> "Reconstruct & Verify"
    }

    Column(
        modifier = Modifier
            .fillMaxSize()
            .padding(14.dp),
        verticalArrangement = Arrangement.spacedBy(8.dp)
    ) {
        // 5-photo × 3-face progress selector
        Row(
            modifier = Modifier.fillMaxWidth(),
            horizontalArrangement = Arrangement.spacedBy(6.dp)
        ) {
            AppConfig.CORNER_SHOTS.forEachIndexed { idx, shot ->
                val selected = idx == state.activeShotIndex
                val done = idx in state.capturedShots
                FilledTonalButton(
                    onClick = { onSelectShot(idx) },
                    modifier = Modifier.weight(1f).height(44.dp),
                    contentPadding = PaddingValues(horizontal = 4.dp, vertical = 4.dp),
                    colors = ButtonDefaults.filledTonalButtonColors(
                        containerColor = if (selected) MaterialTheme.colorScheme.primary
                        else MaterialTheme.colorScheme.surfaceVariant
                    )
                ) {
                    Column(
                        horizontalAlignment = Alignment.CenterHorizontally,
                        verticalArrangement = Arrangement.spacedBy(2.dp)
                    ) {
                        Row(horizontalArrangement = Arrangement.spacedBy(2.dp)) {
                            listOf(shot.topFace, shot.leftFace, shot.rightFace).forEach { f ->
                                Box(
                                    modifier = Modifier
                                        .size(10.dp)
                                        .clip(RoundedCornerShape(2.dp))
                                        .background(f.defaultColor.composeColor)
                                        .border(0.8.dp, Color.Black.copy(alpha = 0.35f), RoundedCornerShape(2.dp))
                                )
                            }
                        }
                        Row(verticalAlignment = Alignment.CenterVertically) {
                            Text(
                                text = "${idx + 1}",
                                style = MaterialTheme.typography.labelSmall,
                                fontWeight = FontWeight.Bold,
                                color = if (selected) MaterialTheme.colorScheme.onPrimary
                                else MaterialTheme.colorScheme.onSurfaceVariant
                            )
                            if (done) {
                                Spacer(Modifier.width(2.dp))
                                Icon(
                                    imageVector = Icons.Default.Check,
                                    contentDescription = null,
                                    tint = if (selected) MaterialTheme.colorScheme.onPrimary else Color(0xFF16A34A),
                                    modifier = Modifier.size(11.dp)
                                )
                            }
                        }
                    }
                }
            }
        }

        // CameraX Preview with Exact 3-Face Isometric Wireframe + Live 27-Sticker Readout
        CompositionLocalProvider(LocalLayoutDirection provides LayoutDirection.Ltr) {
            Box(
                modifier = Modifier
                    .fillMaxWidth()
                    .weight(1f)
                    .clip(RoundedCornerShape(20.dp))
                    .background(Color(0xFF090D16))
            ) {
                if (hasCameraPermission) {
                    AndroidView(
                        modifier = Modifier.fillMaxSize(),
                        factory = { ctx ->
                            PreviewView(ctx).also { previewView ->
                                previewViewRef = previewView
                                val future = ProcessCameraProvider.getInstance(ctx)
                                future.addListener({
                                    val provider = future.get()
                                    val preview = Preview.Builder().build().apply {
                                        surfaceProvider = previewView.surfaceProvider
                                    }
                                    val capture = ImageCapture.Builder().build()
                                    provider.unbindAll()
                                    provider.bindToLifecycle(
                                        lifecycleOwner,
                                        CameraSelector.DEFAULT_BACK_CAMERA,
                                        preview,
                                        capture
                                    )
                                }, ContextCompat.getMainExecutor(ctx))
                            }
                        }
                    )
                } else {
                    Box(
                        modifier = Modifier.fillMaxSize(),
                        contentAlignment = Alignment.Center
                    ) {
                        OutlinedButton(onClick = { permissionLauncher.launch(Manifest.permission.CAMERA) }) {
                            Icon(Icons.Default.CameraAlt, contentDescription = null)
                            Spacer(Modifier.width(8.dp))
                            Text(stringResource(R.string.mode_camera))
                        }
                    }
                }

                // Exact 3-face isometric wireframe + 3x3 grids + 27 live color dots
                Canvas(modifier = Modifier.fillMaxSize()) {
                    val w = size.width
                    val h = size.height
                    val cx = w * 0.5f
                    val cy = h * 0.5f
                    val r = minOf(w, h) * AppConfig.Vision.ISO_HEX_RADIUS_FRACTION
                    val vULx = -0.8660254f * r
                    val vULy = -0.5f * r
                    val vURx = 0.8660254f * r
                    val vURy = -0.5f * r
                    val vDNy = r

                    // Soft tinted face outlines
                    val topPath = Path().apply {
                        moveTo(cx + vULx + vURx, cy + vULy + vURy)
                        lineTo(cx + vURx, cy + vURy)
                        lineTo(cx, cy)
                        lineTo(cx + vULx, cy + vULy)
                        close()
                    }
                    val leftPath = Path().apply {
                        moveTo(cx + vULx, cy + vULy)
                        lineTo(cx, cy)
                        lineTo(cx, cy + vDNy)
                        lineTo(cx + vULx, cy + vULy + vDNy)
                        close()
                    }
                    val rightPath = Path().apply {
                        moveTo(cx, cy)
                        lineTo(cx + vURx, cy + vURy)
                        lineTo(cx + vURx, cy + vURy + vDNy)
                        lineTo(cx, cy + vDNy)
                        close()
                    }

                    drawPath(topPath, color = activeShot.topFace.defaultColor.composeColor.copy(alpha = 0.14f))
                    drawPath(leftPath, color = activeShot.leftFace.defaultColor.composeColor.copy(alpha = 0.14f))
                    drawPath(rightPath, color = activeShot.rightFace.defaultColor.composeColor.copy(alpha = 0.14f))

                    // 3x3 internal grid lines on all 3 faces
                    val gridColor = Color.White.copy(alpha = 0.85f)
                    for (k in 0..3) {
                        val t = k / 3f
                        // Top face grid
                        drawLine(
                            color = gridColor,
                            start = Offset((cx + vULx + vURx) + t * (-vULx), (cy + vULy + vURy) + t * (-vULy)),
                            end = Offset((cx + vULx) + t * (-vULx), (cy + vULy) + t * (-vULy)),
                            strokeWidth = if (k == 0 || k == 3) 4f else 2f
                        )
                        drawLine(
                            color = gridColor,
                            start = Offset((cx + vULx + vURx) + t * (-vURx), (cy + vULy + vURy) + t * (-vURy)),
                            end = Offset((cx + vURx) + t * (-vURx), (cy + vURy) + t * (-vURy)),
                            strokeWidth = if (k == 0 || k == 3) 4f else 2f
                        )
                        // Left face grid
                        drawLine(
                            color = gridColor,
                            start = Offset((cx + vULx) + t * (-vULx), (cy + vULy) + t * (-vULy)),
                            end = Offset((cx + vULx) + t * (-vULx), (cy + vULy) + t * (-vULy) + vDNy),
                            strokeWidth = if (k == 0 || k == 3) 4f else 2f
                        )
                        drawLine(
                            color = gridColor,
                            start = Offset(cx + vULx, cy + vULy + t * vDNy),
                            end = Offset(cx, cy + t * vDNy),
                            strokeWidth = if (k == 0 || k == 3) 4f else 2f
                        )
                        // Right face grid
                        drawLine(
                            color = gridColor,
                            start = Offset(cx + t * vURx, cy + t * vURy),
                            end = Offset(cx + t * vURx, cy + t * vURy + vDNy),
                            strokeWidth = if (k == 0 || k == 3) 4f else 2f
                        )
                        drawLine(
                            color = gridColor,
                            start = Offset(cx, cy + t * vDNy),
                            end = Offset(cx + vURx, cy + vURy + t * vDNy),
                            strokeWidth = if (k == 0 || k == 3) 4f else 2f
                        )
                    }

                    // Draw 27 live detected sticker dots + 3 center target rings
                    fun drawFaceDots(role: IsoFaceRole, liveColors: List<CubeColor>?, expectedCenter: CubeColor, aligned: Boolean) {
                        val dotRadius = r * 0.085f
                        for (row in 0 until 3) {
                            for (col in 0 until 3) {
                                val local = row * 3 + col
                                val pt = liveDetector.getIsometricStickerCenter(role, row, col, w, h)
                                val center = Offset(pt.x, pt.y)
                                val isCenter = local == 4
                                val fill = liveColors?.getOrNull(local)?.composeColor
                                    ?: if (isCenter) expectedCenter.composeColor.copy(alpha = 0.72f) else Color.White.copy(alpha = 0.25f)
                                drawCircle(
                                    color = fill,
                                    radius = if (isCenter) dotRadius * 1.45f else dotRadius,
                                    center = center
                                )
                                val strokeColor = when {
                                    isCenter && liveColors != null && aligned -> Color(0xFF34D399)
                                    isCenter && liveColors != null -> Color(0xFFFBBF24)
                                    else -> Color.White
                                }
                                drawCircle(
                                    color = strokeColor,
                                    radius = if (isCenter) dotRadius * 1.45f else dotRadius,
                                    center = center,
                                    style = Stroke(width = if (isCenter) 4.5f else 2.2f)
                                )
                            }
                        }
                    }

                    drawFaceDots(IsoFaceRole.TOP, liveDetection?.topColors, activeShot.topFace.defaultColor, topAligned)
                    drawFaceDots(IsoFaceRole.LEFT, liveDetection?.leftColors, activeShot.leftFace.defaultColor, leftAligned)
                    drawFaceDots(IsoFaceRole.RIGHT, liveDetection?.rightColors, activeShot.rightFace.defaultColor, rightAligned)
                }

                // 3 Corner Center Alignment Badges (Top, Left, Right)
                CornerFaceBadge(
                    color = activeShot.topFace.defaultColor,
                    label = activeShot.topFace.defaultColor.label(state.language),
                    aligned = if (liveDetection == null) null else topAligned,
                    modifier = Modifier.align(Alignment.TopCenter).padding(top = 8.dp)
                )
                CornerFaceBadge(
                    color = activeShot.leftFace.defaultColor,
                    label = activeShot.leftFace.defaultColor.label(state.language),
                    aligned = if (liveDetection == null) null else leftAligned,
                    modifier = Modifier.align(Alignment.BottomStart).padding(start = 8.dp, bottom = 8.dp)
                )
                CornerFaceBadge(
                    color = activeShot.rightFace.defaultColor,
                    label = activeShot.rightFace.defaultColor.label(state.language),
                    aligned = if (liveDetection == null) null else rightAligned,
                    modifier = Modifier.align(Alignment.BottomEnd).padding(end = 8.dp, bottom = 8.dp)
                )

                // Isometric 3-face watermark with directional turn arrow
                Surface(
                    color = Color(0xCC0B0E14),
                    shape = RoundedCornerShape(14.dp),
                    modifier = Modifier.align(Alignment.TopEnd).padding(8.dp)
                ) {
                    CornerShotWatermark(
                        shot = activeShot,
                        alpha = 0.96f,
                        showTurnArrow = true,
                        modifier = Modifier.padding(5.dp).size(50.dp)
                    )
                }
            }
        }

        // 6-Face multi-view coverage tracker (U:3x, R:3x, B:3x, F:2x, D:2x, L:2x)
        Row(
            modifier = Modifier.fillMaxWidth(),
            horizontalArrangement = Arrangement.spacedBy(5.dp),
            verticalAlignment = Alignment.CenterVertically
        ) {
            AppConfig.STANDARD_CAPTURE_ORDER.forEach { face ->
                val count = state.faceObservationCounts[face] ?: 0
                Surface(
                    color = if (count > 0) MaterialTheme.colorScheme.secondaryContainer
                    else MaterialTheme.colorScheme.surfaceVariant,
                    shape = RoundedCornerShape(8.dp),
                    modifier = Modifier.weight(1f)
                ) {
                    Row(
                        modifier = Modifier.padding(horizontal = 4.dp, vertical = 4.dp),
                        horizontalArrangement = Arrangement.Center,
                        verticalAlignment = Alignment.CenterVertically
                    ) {
                        Box(
                            modifier = Modifier
                                .size(11.dp)
                                .clip(RoundedCornerShape(3.dp))
                                .background(face.defaultColor.composeColor)
                                .border(0.8.dp, Color.Black.copy(alpha = 0.3f), RoundedCornerShape(3.dp))
                        )
                        Spacer(Modifier.width(3.dp))
                        Text(
                            text = "${count}×",
                            style = MaterialTheme.typography.labelSmall,
                            fontWeight = FontWeight.Bold
                        )
                    }
                }
            }
        }

        // Coaching Card for active corner shot
        Surface(
            tonalElevation = 2.dp,
            shape = RoundedCornerShape(14.dp),
            modifier = Modifier.fillMaxWidth()
        ) {
            Row(
                modifier = Modifier.padding(horizontal = 12.dp, vertical = 8.dp),
                verticalAlignment = Alignment.CenterVertically,
                horizontalArrangement = Arrangement.spacedBy(10.dp)
            ) {
                CornerShotWatermark(
                    shot = activeShot,
                    showTurnArrow = true,
                    modifier = Modifier.size(46.dp)
                )
                Column(
                    modifier = Modifier.weight(1f),
                    verticalArrangement = Arrangement.spacedBy(2.dp)
                ) {
                    Surface(
                        color = MaterialTheme.colorScheme.primary,
                        shape = RoundedCornerShape(6.dp)
                    ) {
                        Text(
                            text = activeShot.motionLabel(state.language),
                            style = MaterialTheme.typography.labelSmall,
                            fontWeight = FontWeight.Bold,
                            color = MaterialTheme.colorScheme.onPrimary,
                            modifier = Modifier.padding(horizontal = 8.dp, vertical = 2.dp)
                        )
                    }
                    Text(
                        text = activeShot.title(state.language),
                        style = MaterialTheme.typography.labelMedium,
                        fontWeight = FontWeight.Bold
                    )
                    Text(
                        text = activeShot.hint(state.language),
                        style = MaterialTheme.typography.bodySmall,
                        color = MaterialTheme.colorScheme.onSurfaceVariant
                    )
                }
            }
        }

        // Capture, Gallery, Demo & Reconstruct Controls
        Column(verticalArrangement = Arrangement.spacedBy(8.dp)) {
            Row(
                modifier = Modifier.fillMaxWidth(),
                horizontalArrangement = Arrangement.spacedBy(10.dp)
            ) {
                Button(
                    onClick = { previewViewRef?.bitmap?.let(onBitmapCaptured) },
                    modifier = Modifier.weight(1f).height(46.dp)
                ) {
                    Icon(Icons.Default.CameraAlt, contentDescription = null)
                    Spacer(Modifier.width(6.dp))
                    Text(captureBtnLabel, maxLines = 1)
                }
                OutlinedButton(
                    onClick = { galleryLauncher.launch("image/*") },
                    modifier = Modifier.weight(0.68f).height(46.dp)
                ) {
                    Icon(Icons.Default.PhotoLibrary, contentDescription = null)
                    Spacer(Modifier.width(4.dp))
                    Text(stringResource(R.string.import_gallery), maxLines = 1)
                }
            }

            Row(
                modifier = Modifier.fillMaxWidth(),
                horizontalArrangement = Arrangement.spacedBy(10.dp)
            ) {
                FilledTonalButton(
                    onClick = onLaunchDemo,
                    modifier = Modifier.weight(1f).height(44.dp)
                ) {
                    Icon(Icons.Default.Shuffle, contentDescription = null)
                    Spacer(Modifier.width(6.dp))
                    Text(stringResource(R.string.demo_mode_cta), maxLines = 1)
                }

                if (state.capturedShots.isNotEmpty()) {
                    Button(
                        onClick = onProceedToValidation,
                        colors = if (state.allShotsCaptured) {
                            ButtonDefaults.buttonColors(containerColor = Color(0xFF16A34A))
                        } else {
                            ButtonDefaults.buttonColors()
                        },
                        modifier = Modifier.weight(1.1f).height(44.dp)
                    ) {
                        Text(reconstructLabel, maxLines = 1)
                    }
                }
            }
        }
    }
}

@Composable
private fun CornerFaceBadge(
    color: CubeColor,
    label: String,
    aligned: Boolean?,
    modifier: Modifier = Modifier
) {
    val borderColor = when (aligned) {
        true -> Color(0xFF34D399)
        false -> Color(0xFFFBBF24)
        null -> Color.White.copy(alpha = 0.28f)
    }
    Surface(
        color = Color(0xD90B0E14),
        shape = RoundedCornerShape(8.dp),
        modifier = modifier.border(1.2.dp, borderColor, RoundedCornerShape(8.dp))
    ) {
        Row(
            modifier = Modifier.padding(horizontal = 8.dp, vertical = 4.dp),
            verticalAlignment = Alignment.CenterVertically,
            horizontalArrangement = Arrangement.spacedBy(5.dp)
        ) {
            Box(
                modifier = Modifier
                    .size(11.dp)
                    .clip(RoundedCornerShape(3.dp))
                    .background(color.composeColor)
                    .border(1.dp, Color.White.copy(alpha = 0.7f), RoundedCornerShape(3.dp))
            )
            Text(
                text = label,
                color = Color.White,
                style = MaterialTheme.typography.labelSmall,
                fontWeight = FontWeight.Bold
            )
            if (aligned != null) {
                Box(
                    modifier = Modifier
                        .size(7.dp)
                        .clip(CircleShape)
                        .background(if (aligned) Color(0xFF34D399) else Color(0xFFFBBF24))
                )
            }
        }
    }
}
