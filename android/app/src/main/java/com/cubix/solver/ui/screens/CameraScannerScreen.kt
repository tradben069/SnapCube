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
import androidx.compose.material.icons.filled.Palette
import androidx.compose.material.icons.filled.PhotoLibrary
import androidx.compose.material.icons.filled.Shuffle
import androidx.compose.material3.*
import androidx.compose.runtime.*
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.geometry.CornerRadius
import androidx.compose.ui.geometry.Offset
import androidx.compose.ui.geometry.Size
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
import com.cubix.solver.domain.model.CaptureMethod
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
    onSelectCaptureMethod: (CaptureMethod) -> Unit,
    onSelectFace: (Int) -> Unit,
    onSelectShot: (Int) -> Unit,
    onBitmapCaptured: (android.graphics.Bitmap) -> Unit,
    onLaunchDemo: () -> Unit,
    onProceedToValidation: () -> Unit
) {
    val context = LocalContext.current
    val lifecycleOwner = LocalLifecycleOwner.current
    var previewViewRef by remember { mutableStateOf<PreviewView?>(null) }
    var liveSingleColors by remember { mutableStateOf<List<CubeColor>?>(null) }
    var liveCornerDetection by remember { mutableStateOf<CornerShotDetection?>(null) }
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

    // Live CIELAB preview loop adapting to 1-face (9 stickers) or 3-face corner (27 stickers)
    LaunchedEffect(
        hasCameraPermission,
        state.captureMethod,
        state.rawSamplesByFace,
        state.capturedShots,
        state.activeShotIndex
    ) {
        if (!hasCameraPermission) {
            liveSingleColors = null
            liveCornerDetection = null
            return@LaunchedEffect
        }
        val singleCenters = mutableMapOf<CubeColor, AppConfig.LabReference>()
        state.rawSamplesByFace.forEach { (face, samples) ->
            if (samples.size == AppConfig.FACELETS_PER_FACE) {
                singleCenters[face.defaultColor] = samples[AppConfig.CENTER_CELL_INDEX].lab
            }
        }
        val cornerCenters = liveDetector.extractCalibratedCentersFromShots(state.capturedShots)

        while (isActive) {
            val bmp = previewViewRef?.bitmap
            if (bmp != null) {
                if (state.captureMethod == CaptureMethod.SINGLE_FACE) {
                    val detected = withContext(Dispatchers.Default) {
                        liveDetector.detectFaceColors(bmp, singleCenters).colors
                    }
                    liveSingleColors = detected
                } else {
                    val det = withContext(Dispatchers.Default) {
                        liveDetector.detectCornerShot(bmp, state.activeShotIndex, cornerCenters)
                    }
                    liveCornerDetection = det
                }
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

    val isSingleMode = state.captureMethod == CaptureMethod.SINGLE_FACE
    val activeFace = state.activeScanFace
    val neighbors = AppConfig.FACE_NEIGHBORS.getValue(activeFace)
    val liveSingleCenter = liveSingleColors?.getOrNull(AppConfig.CENTER_CELL_INDEX)
    val isSingleCenterAligned = liveSingleCenter == activeFace.defaultColor

    val activeShot = state.activeShot
    val topAligned = liveCornerDetection?.topColors?.getOrNull(4) == activeShot.topFace.defaultColor
    val leftAligned = liveCornerDetection?.leftColors?.getOrNull(4) == activeShot.leftFace.defaultColor
    val rightAligned = liveCornerDetection?.rightColors?.getOrNull(4) == activeShot.rightFace.defaultColor

    val labelSingle = when (state.language) {
        AppLanguage.FR -> "1 face (6)"
        AppLanguage.AR -> "وجه (6)"
        AppLanguage.ES -> "1 cara (6)"
        AppLanguage.DE -> "1 Seite (6)"
        AppLanguage.EN -> "1 Face (6)"
    }
    val labelThree = when (state.language) {
        AppLanguage.FR -> "3 faces (5)"
        AppLanguage.AR -> "3 أوجه (5)"
        AppLanguage.ES -> "3 caras (5)"
        AppLanguage.DE -> "3 Seiten (5)"
        AppLanguage.EN -> "3 Faces (5)"
    }
    val labelColors = when (state.language) {
        AppLanguage.FR -> "Couleurs"
        AppLanguage.AR -> "الألوان"
        AppLanguage.ES -> "Colores"
        AppLanguage.DE -> "Farben"
        AppLanguage.EN -> "Colors"
    }

    val captureBtnLabel = if (isSingleMode) {
        stringResource(R.string.capture_face) + " (${state.activeGuidedIndex + 1}/6)"
    } else {
        when (state.language) {
            AppLanguage.FR -> "Capturer ${activeShot.id + 1}/5"
            AppLanguage.AR -> "التقاط ${activeShot.id + 1}/5"
            AppLanguage.ES -> "Capturar ${activeShot.id + 1}/5"
            AppLanguage.DE -> "Foto ${activeShot.id + 1}/5"
            AppLanguage.EN -> "Capture ${activeShot.id + 1}/5"
        }
    }

    val adjustColorsCta = when (state.language) {
        AppLanguage.FR -> "Ajuster & valider"
        AppLanguage.AR -> "تعديل بالألوان"
        AppLanguage.ES -> "Ajustar colores"
        AppLanguage.DE -> "Farben anpassen"
        AppLanguage.EN -> "Adjust Colors"
    }

    Column(
        modifier = Modifier
            .fillMaxSize()
            .padding(12.dp),
        verticalArrangement = Arrangement.spacedBy(8.dp)
    ) {
        // 3-Way Acquisition Method Selector: (1) Photo per face 6x1 | (2) Photo 3 faces 5x3 | (3) Adjust by Color
        Row(
            modifier = Modifier.fillMaxWidth(),
            horizontalArrangement = Arrangement.spacedBy(6.dp)
        ) {
            FilledTonalButton(
                onClick = { onSelectCaptureMethod(CaptureMethod.SINGLE_FACE) },
                modifier = Modifier.weight(1f).height(38.dp),
                contentPadding = PaddingValues(horizontal = 6.dp, vertical = 2.dp),
                colors = ButtonDefaults.filledTonalButtonColors(
                    containerColor = if (isSingleMode) MaterialTheme.colorScheme.primary
                    else MaterialTheme.colorScheme.surfaceVariant,
                    contentColor = if (isSingleMode) MaterialTheme.colorScheme.onPrimary
                    else MaterialTheme.colorScheme.onSurfaceVariant
                )
            ) {
                Text(labelSingle, style = MaterialTheme.typography.labelMedium, fontWeight = FontWeight.Bold, maxLines = 1)
            }
            FilledTonalButton(
                onClick = { onSelectCaptureMethod(CaptureMethod.THREE_FACES) },
                modifier = Modifier.weight(1f).height(38.dp),
                contentPadding = PaddingValues(horizontal = 6.dp, vertical = 2.dp),
                colors = ButtonDefaults.filledTonalButtonColors(
                    containerColor = if (!isSingleMode) MaterialTheme.colorScheme.primary
                    else MaterialTheme.colorScheme.surfaceVariant,
                    contentColor = if (!isSingleMode) MaterialTheme.colorScheme.onPrimary
                    else MaterialTheme.colorScheme.onSurfaceVariant
                )
            ) {
                Text(labelThree, style = MaterialTheme.typography.labelMedium, fontWeight = FontWeight.Bold, maxLines = 1)
            }
            OutlinedButton(
                onClick = onProceedToValidation,
                modifier = Modifier.weight(0.95f).height(38.dp),
                contentPadding = PaddingValues(horizontal = 6.dp, vertical = 2.dp)
            ) {
                Icon(Icons.Default.Palette, contentDescription = null, modifier = Modifier.size(15.dp))
                Spacer(Modifier.width(4.dp))
                Text(labelColors, style = MaterialTheme.typography.labelMedium, fontWeight = FontWeight.Bold, maxLines = 1)
            }
        }

        // Step Progress Strip (6 faces for SINGLE_FACE OR 5 corner shots for THREE_FACES)
        if (isSingleMode) {
            Row(
                modifier = Modifier.fillMaxWidth(),
                horizontalArrangement = Arrangement.spacedBy(6.dp)
            ) {
                AppConfig.GUIDED_CAPTURE_ORDER.forEachIndexed { idx, face ->
                    val selected = idx == state.activeGuidedIndex
                    val done = face in state.capturedFaces
                    FilledTonalButton(
                        onClick = { onSelectFace(idx) },
                        modifier = Modifier.weight(1f).height(40.dp),
                        contentPadding = PaddingValues(horizontal = 4.dp, vertical = 4.dp),
                        colors = ButtonDefaults.filledTonalButtonColors(
                            containerColor = if (selected) MaterialTheme.colorScheme.primary
                            else MaterialTheme.colorScheme.surfaceVariant
                        )
                    ) {
                        Box(
                            modifier = Modifier
                                .size(18.dp)
                                .clip(RoundedCornerShape(4.dp))
                                .background(face.defaultColor.composeColor)
                                .border(1.dp, Color.Black.copy(alpha = 0.35f), RoundedCornerShape(4.dp)),
                            contentAlignment = Alignment.Center
                        ) {
                            if (done) {
                                Icon(
                                    imageVector = Icons.Default.Check,
                                    contentDescription = null,
                                    tint = if (face.defaultColor.faceCode == 'U' || face.defaultColor.faceCode == 'D')
                                        Color.Black else Color.White,
                                    modifier = Modifier.size(12.dp)
                                )
                            }
                        }
                    }
                }
            }
        } else {
            Row(
                modifier = Modifier.fillMaxWidth(),
                horizontalArrangement = Arrangement.spacedBy(6.dp)
            ) {
                AppConfig.CORNER_SHOTS.forEachIndexed { idx, shot ->
                    val selected = idx == state.activeShotIndex
                    val done = idx in state.capturedShots
                    FilledTonalButton(
                        onClick = { onSelectShot(idx) },
                        modifier = Modifier.weight(1f).height(42.dp),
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
                                            .size(9.dp)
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
        }

        // CameraX Preview (always LTR so physical Left/Right match cube orientation even in Arabic RTL)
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

                if (isSingleMode) {
                    // Single-Face 3x3 Target Grid + Live 9-Sticker CIELAB Dots + 4-Side Compass
                    Canvas(modifier = Modifier.fillMaxSize()) {
                        val side = minOf(size.width, size.height) * AppConfig.Vision.OVERLAY_GRID_FRACTION
                        val left = (size.width - side) / 2f
                        val top = (size.height - side) / 2f
                        val step = side / AppConfig.GRID_SIZE

                        val centerLeft = left + step + step * 0.16f
                        val centerTop = top + step + step * 0.16f
                        val centerBox = step * 0.68f
                        drawRoundRect(
                            color = activeFace.defaultColor.composeColor.copy(alpha = 0.56f),
                            topLeft = Offset(centerLeft, centerTop),
                            size = Size(centerBox, centerBox),
                            cornerRadius = CornerRadius(12f, 12f)
                        )
                        val ringColor = when {
                            liveSingleCenter == null -> Color.White
                            isSingleCenterAligned -> Color(0xFF34D399)
                            else -> Color(0xFFFBBF24)
                        }
                        drawRoundRect(
                            color = ringColor,
                            topLeft = Offset(centerLeft, centerTop),
                            size = Size(centerBox, centerBox),
                            cornerRadius = CornerRadius(12f, 12f),
                            style = Stroke(width = 5f)
                        )

                        val live = liveSingleColors
                        if (live != null && live.size == AppConfig.FACELETS_PER_FACE) {
                            val dotSize = step * 0.28f
                            for (row in 0 until AppConfig.GRID_SIZE) {
                                for (col in 0 until AppConfig.GRID_SIZE) {
                                    val cellIdx = row * 3 + col
                                    if (cellIdx == AppConfig.CENTER_CELL_INDEX) continue
                                    val dx = left + (col + 0.5f) * step - dotSize / 2f
                                    val dy = top + (row + 0.5f) * step - dotSize / 2f
                                    drawRoundRect(
                                        color = live[cellIdx].composeColor,
                                        topLeft = Offset(dx, dy),
                                        size = Size(dotSize, dotSize),
                                        cornerRadius = CornerRadius(6f, 6f)
                                    )
                                    drawRoundRect(
                                        color = Color.White,
                                        topLeft = Offset(dx, dy),
                                        size = Size(dotSize, dotSize),
                                        cornerRadius = CornerRadius(6f, 6f),
                                        style = Stroke(width = 2.5f)
                                    )
                                }
                            }
                        }

                        for (i in 0..AppConfig.GRID_SIZE) {
                            drawLine(
                                color = Color.White.copy(alpha = 0.92f),
                                start = Offset(left + i * step, top),
                                end = Offset(left + i * step, top + side),
                                strokeWidth = 4f
                            )
                            drawLine(
                                color = Color.White.copy(alpha = 0.92f),
                                start = Offset(left, top + i * step),
                                end = Offset(left + side, top + i * step),
                                strokeWidth = 4f
                            )
                        }
                    }

                    CompassEdgePill(
                        arrow = "▲",
                        color = neighbors.top.defaultColor,
                        label = neighbors.top.defaultColor.label(state.language),
                        vertical = false,
                        modifier = Modifier.align(Alignment.TopCenter).padding(top = 8.dp)
                    )
                    CompassEdgePill(
                        arrow = "▼",
                        color = neighbors.bottom.defaultColor,
                        label = neighbors.bottom.defaultColor.label(state.language),
                        vertical = false,
                        modifier = Modifier.align(Alignment.BottomCenter).padding(bottom = 8.dp)
                    )
                    CompassEdgePill(
                        arrow = "◀",
                        color = neighbors.left.defaultColor,
                        label = neighbors.left.defaultColor.label(state.language),
                        vertical = true,
                        modifier = Modifier.align(Alignment.CenterStart).padding(start = 6.dp)
                    )
                    CompassEdgePill(
                        arrow = "▶",
                        color = neighbors.right.defaultColor,
                        label = neighbors.right.defaultColor.label(state.language),
                        vertical = true,
                        modifier = Modifier.align(Alignment.CenterEnd).padding(end = 6.dp)
                    )

                    Surface(
                        color = Color(0xCC0B0E14),
                        shape = RoundedCornerShape(14.dp),
                        modifier = Modifier.align(Alignment.TopEnd).padding(8.dp)
                    ) {
                        IsometricCubeWatermark(
                            activeFace = activeFace,
                            alpha = 0.96f,
                            showTurnArrow = true,
                            modifier = Modifier.padding(5.dp).size(50.dp)
                        )
                    }
                } else {
                    // Three-Face Isometric Wireframe + Live 27-Sticker CIELAB Dots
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

                        val gridColor = Color.White.copy(alpha = 0.85f)
                        for (k in 0..3) {
                            val t = k / 3f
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

                        drawFaceDots(IsoFaceRole.TOP, liveCornerDetection?.topColors, activeShot.topFace.defaultColor, topAligned)
                        drawFaceDots(IsoFaceRole.LEFT, liveCornerDetection?.leftColors, activeShot.leftFace.defaultColor, leftAligned)
                        drawFaceDots(IsoFaceRole.RIGHT, liveCornerDetection?.rightColors, activeShot.rightFace.defaultColor, rightAligned)
                    }

                    CornerFaceBadge(
                        color = activeShot.topFace.defaultColor,
                        label = activeShot.topFace.defaultColor.label(state.language),
                        aligned = if (liveCornerDetection == null) null else topAligned,
                        modifier = Modifier.align(Alignment.TopCenter).padding(top = 8.dp)
                    )
                    CornerFaceBadge(
                        color = activeShot.leftFace.defaultColor,
                        label = activeShot.leftFace.defaultColor.label(state.language),
                        aligned = if (liveCornerDetection == null) null else leftAligned,
                        modifier = Modifier.align(Alignment.BottomStart).padding(start = 8.dp, bottom = 8.dp)
                    )
                    CornerFaceBadge(
                        color = activeShot.rightFace.defaultColor,
                        label = activeShot.rightFace.defaultColor.label(state.language),
                        aligned = if (liveCornerDetection == null) null else rightAligned,
                        modifier = Modifier.align(Alignment.BottomEnd).padding(end = 8.dp, bottom = 8.dp)
                    )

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
        }

        // 6-Face Multi-View Coverage Strip (shown in 3-face corner mode)
        if (!isSingleMode) {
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
        }

        // Coaching Card for active step (adapts cleanly to 1-face or 3-face mode)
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
                if (isSingleMode) {
                    IsometricCubeWatermark(
                        activeFace = activeFace,
                        showTurnArrow = true,
                        modifier = Modifier.size(46.dp)
                    )
                } else {
                    CornerShotWatermark(
                        shot = activeShot,
                        showTurnArrow = true,
                        modifier = Modifier.size(46.dp)
                    )
                }
                Column(
                    modifier = Modifier.weight(1f),
                    verticalArrangement = Arrangement.spacedBy(2.dp)
                ) {
                    Surface(
                        color = MaterialTheme.colorScheme.primary,
                        shape = RoundedCornerShape(6.dp)
                    ) {
                        Text(
                            text = if (isSingleMode) activeFace.turnMotionLabel(state.language)
                            else activeShot.motionLabel(state.language),
                            style = MaterialTheme.typography.labelSmall,
                            fontWeight = FontWeight.Bold,
                            color = MaterialTheme.colorScheme.onPrimary,
                            modifier = Modifier.padding(horizontal = 8.dp, vertical = 2.dp)
                        )
                    }
                    Text(
                        text = if (isSingleMode) activeFace.title(state.language)
                        else activeShot.title(state.language),
                        style = MaterialTheme.typography.labelMedium,
                        fontWeight = FontWeight.Bold
                    )
                    Text(
                        text = if (isSingleMode) activeFace.coachHint(state.language)
                        else activeShot.hint(state.language),
                        style = MaterialTheme.typography.bodySmall,
                        color = MaterialTheme.colorScheme.onSurfaceVariant
                    )
                }
            }
        }

        // Capture, Gallery, Demo & Adjust-by-Color Controls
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

                val isReady = if (isSingleMode) state.allFacesCaptured else state.allShotsCaptured
                Button(
                    onClick = onProceedToValidation,
                    colors = if (isReady) {
                        ButtonDefaults.buttonColors(containerColor = Color(0xFF16A34A))
                    } else {
                        ButtonDefaults.buttonColors()
                    },
                    modifier = Modifier.weight(1.05f).height(44.dp)
                ) {
                    Icon(Icons.Default.Palette, contentDescription = null, modifier = Modifier.size(16.dp))
                    Spacer(Modifier.width(5.dp))
                    Text(adjustColorsCta, maxLines = 1)
                }
            }
        }
    }
}

@Composable
private fun CompassEdgePill(
    arrow: String,
    color: CubeColor,
    label: String,
    vertical: Boolean,
    modifier: Modifier = Modifier
) {
    Surface(
        color = Color(0xD90B0E14),
        shape = RoundedCornerShape(8.dp),
        modifier = modifier.border(1.dp, Color.White.copy(alpha = 0.25f), RoundedCornerShape(8.dp))
    ) {
        if (vertical) {
            Column(
                modifier = Modifier.padding(horizontal = 6.dp, vertical = 6.dp),
                horizontalAlignment = Alignment.CenterHorizontally,
                verticalArrangement = Arrangement.spacedBy(3.dp)
            ) {
                Text(text = arrow, color = Color.White, style = MaterialTheme.typography.labelSmall, fontWeight = FontWeight.Bold)
                Box(
                    modifier = Modifier
                        .size(13.dp)
                        .clip(RoundedCornerShape(3.dp))
                        .background(color.composeColor)
                        .border(1.dp, Color.White.copy(alpha = 0.7f), RoundedCornerShape(3.dp))
                )
                Text(text = label, color = Color.White, style = MaterialTheme.typography.labelSmall, fontWeight = FontWeight.Bold)
            }
        } else {
            Row(
                modifier = Modifier.padding(horizontal = 9.dp, vertical = 4.dp),
                verticalAlignment = Alignment.CenterVertically,
                horizontalArrangement = Arrangement.spacedBy(5.dp)
            ) {
                Box(
                    modifier = Modifier
                        .size(12.dp)
                        .clip(RoundedCornerShape(3.dp))
                        .background(color.composeColor)
                        .border(1.dp, Color.White.copy(alpha = 0.7f), RoundedCornerShape(3.dp))
                )
                Text(
                    text = "$arrow $label",
                    color = Color.White,
                    style = MaterialTheme.typography.labelSmall,
                    fontWeight = FontWeight.Bold
                )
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
