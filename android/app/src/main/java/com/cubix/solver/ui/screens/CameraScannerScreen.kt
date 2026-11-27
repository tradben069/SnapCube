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
import androidx.compose.ui.geometry.CornerRadius
import androidx.compose.ui.geometry.Offset
import androidx.compose.ui.geometry.Size
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.res.stringResource
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.unit.dp
import androidx.compose.ui.viewinterop.AndroidView
import androidx.core.content.ContextCompat
import androidx.lifecycle.compose.LocalLifecycleOwner
import com.cubix.solver.R
import com.cubix.solver.config.AppConfig
import com.cubix.solver.ui.viewmodel.CubeUiState

@Composable
fun CameraScannerScreen(
    state: CubeUiState,
    onSelectFace: (Int) -> Unit,
    onBitmapCaptured: (android.graphics.Bitmap) -> Unit,
    onLaunchDemo: () -> Unit,
    onProceedToValidation: () -> Unit
) {
    val context = LocalContext.current
    val lifecycleOwner = LocalLifecycleOwner.current
    var previewViewRef by remember { mutableStateOf<PreviewView?>(null) }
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

    val activeFace = state.activeScanFace
    val neighbors = AppConfig.FACE_NEIGHBORS.getValue(activeFace)

    Column(
        modifier = Modifier
            .fillMaxSize()
            .padding(14.dp),
        verticalArrangement = Arrangement.spacedBy(10.dp)
    ) {
        // Visual 6-face color progress bar (zero cryptic U/R/L codes)
        Row(
            modifier = Modifier.fillMaxWidth(),
            horizontalArrangement = Arrangement.spacedBy(6.dp)
        ) {
            AppConfig.GUIDED_CAPTURE_ORDER.forEachIndexed { idx, face ->
                val selected = idx == state.activeGuidedIndex
                val done = face in state.capturedFaces
                FilledTonalButton(
                    onClick = { onSelectFace(idx) },
                    modifier = Modifier.weight(1f).height(42.dp),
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

        // CameraX Preview with Visual Cube Watermark + 4 Neighbor Edge Bars + 3x3 Grid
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

            // 3x3 Grid + 4 Colored Neighbor Edge Strips + Translucent Center Target
            Canvas(modifier = Modifier.fillMaxSize()) {
                val side = minOf(size.width, size.height) * AppConfig.Vision.OVERLAY_GRID_FRACTION
                val left = (size.width - side) / 2f
                val top = (size.height - side) / 2f
                val step = side / AppConfig.GRID_SIZE

                // 4 neighbor color guide bars around the grid
                val barThickness = 14f
                val barGap = 18f
                drawRoundRect(
                    color = neighbors.top.defaultColor.composeColor,
                    topLeft = Offset(left + side * 0.2f, (top - barGap - barThickness).coerceAtLeast(8f)),
                    size = Size(side * 0.6f, barThickness),
                    cornerRadius = CornerRadius(8f, 8f)
                )
                drawRoundRect(
                    color = neighbors.bottom.defaultColor.composeColor,
                    topLeft = Offset(left + side * 0.2f, top + side + barGap),
                    size = Size(side * 0.6f, barThickness),
                    cornerRadius = CornerRadius(8f, 8f)
                )
                drawRoundRect(
                    color = neighbors.left.defaultColor.composeColor,
                    topLeft = Offset((left - barGap - barThickness).coerceAtLeast(8f), top + side * 0.2f),
                    size = Size(barThickness, side * 0.6f),
                    cornerRadius = CornerRadius(8f, 8f)
                )
                drawRoundRect(
                    color = neighbors.right.defaultColor.composeColor,
                    topLeft = Offset(left + side + barGap, top + side * 0.2f),
                    size = Size(barThickness, side * 0.6f),
                    cornerRadius = CornerRadius(8f, 8f)
                )

                // Translucent center square watermark matching target face color
                drawRoundRect(
                    color = activeFace.defaultColor.composeColor.copy(alpha = 0.52f),
                    topLeft = Offset(left + step + step * 0.15f, top + step + step * 0.15f),
                    size = Size(step * 0.7f, step * 0.7f),
                    cornerRadius = CornerRadius(12f, 12f)
                )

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

            // Visual Isometric 3D Cube Watermark in top-end corner
            Surface(
                color = Color(0xAA0B0E14),
                shape = RoundedCornerShape(14.dp),
                modifier = Modifier
                    .align(Alignment.TopEnd)
                    .padding(10.dp)
            ) {
                IsometricCubeWatermark(
                    activeFace = activeFace,
                    alpha = 0.92f,
                    modifier = Modifier.padding(6.dp).size(54.dp)
                )
            }
        }

        // Physical Hand-Rotation Coaching Card
        Surface(
            tonalElevation = 2.dp,
            shape = RoundedCornerShape(14.dp),
            modifier = Modifier.fillMaxWidth()
        ) {
            Row(
                modifier = Modifier.padding(horizontal = 12.dp, vertical = 10.dp),
                verticalAlignment = Alignment.CenterVertically,
                horizontalArrangement = Arrangement.spacedBy(10.dp)
            ) {
                IsometricCubeWatermark(activeFace = activeFace, modifier = Modifier.size(44.dp))
                Column(modifier = Modifier.weight(1f)) {
                    Text(
                        text = activeFace.title(state.language),
                        style = MaterialTheme.typography.labelLarge,
                        fontWeight = FontWeight.Bold
                    )
                    Text(
                        text = activeFace.coachHint(state.language),
                        style = MaterialTheme.typography.bodySmall,
                        color = MaterialTheme.colorScheme.onSurfaceVariant
                    )
                }
            }
        }

        // Thumb-zone Capture, Gallery & Demo Controls
        Column(verticalArrangement = Arrangement.spacedBy(8.dp)) {
            Row(
                modifier = Modifier.fillMaxWidth(),
                horizontalArrangement = Arrangement.spacedBy(10.dp)
            ) {
                Button(
                    onClick = { previewViewRef?.bitmap?.let(onBitmapCaptured) },
                    modifier = Modifier.weight(1f).height(48.dp)
                ) {
                    Icon(Icons.Default.CameraAlt, contentDescription = null)
                    Spacer(Modifier.width(6.dp))
                    Text(stringResource(R.string.capture_face))
                }
                OutlinedButton(
                    onClick = { galleryLauncher.launch("image/*") },
                    modifier = Modifier.weight(0.75f).height(48.dp)
                ) {
                    Icon(Icons.Default.PhotoLibrary, contentDescription = null)
                    Spacer(Modifier.width(6.dp))
                    Text(stringResource(R.string.import_gallery))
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

                if (state.capturedFaces.size == AppConfig.FACE_COUNT) {
                    Button(
                        onClick = onProceedToValidation,
                        modifier = Modifier.height(44.dp)
                    ) {
                        Text(stringResource(R.string.tab_validation))
                    }
                }
            }
        }
    }
}
