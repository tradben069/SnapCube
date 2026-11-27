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
import androidx.compose.foundation.layout.*
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.filled.CameraAlt
import androidx.compose.material.icons.filled.PhotoLibrary
import androidx.compose.material.icons.filled.Shuffle
import androidx.compose.material3.*
import androidx.compose.runtime.*
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.geometry.Offset
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.res.stringResource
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

    // Gallery image picker using ActivityResultContracts.GetContent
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

    Column(
        modifier = Modifier
            .fillMaxSize()
            .padding(16.dp),
        verticalArrangement = Arrangement.SpaceBetween
    ) {
        // 6-face progress bar
        Row(
            modifier = Modifier.fillMaxWidth(),
            horizontalArrangement = Arrangement.spacedBy(6.dp)
        ) {
            AppConfig.STANDARD_CAPTURE_ORDER.forEachIndexed { idx, face ->
                val selected = idx == state.activeScanFaceIndex
                val done = face in state.capturedFaces
                FilledTonalButton(
                    onClick = { onSelectFace(idx) },
                    modifier = Modifier.weight(1f),
                    contentPadding = PaddingValues(vertical = 8.dp),
                    colors = ButtonDefaults.filledTonalButtonColors(
                        containerColor = when {
                            selected -> MaterialTheme.colorScheme.primary
                            done -> MaterialTheme.colorScheme.secondaryContainer
                            else -> MaterialTheme.colorScheme.surfaceVariant
                        },
                        contentColor = if (selected) Color.White else MaterialTheme.colorScheme.onSurface
                    )
                ) {
                    Text(text = face.code.toString())
                }
            }
        }

        // CameraX Preview with 3x3 calibration grid overlay
        Box(
            modifier = Modifier
                .fillMaxWidth()
                .weight(1f)
                .padding(vertical = 12.dp)
                .clip(RoundedCornerShape(20.dp))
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

            // 3x3 Viewfinder Overlay Grid driven by AppConfig.Vision.OVERLAY_GRID_FRACTION
            Canvas(modifier = Modifier.fillMaxSize()) {
                val side = minOf(size.width, size.height) * AppConfig.Vision.OVERLAY_GRID_FRACTION
                val left = (size.width - side) / 2f
                val top = (size.height - side) / 2f
                val step = side / AppConfig.GRID_SIZE

                for (i in 0..AppConfig.GRID_SIZE) {
                    drawLine(
                        color = Color.White.copy(alpha = 0.9f),
                        start = Offset(left + i * step, top),
                        end = Offset(left + i * step, top + side),
                        strokeWidth = 4f
                    )
                    drawLine(
                        color = Color.White.copy(alpha = 0.9f),
                        start = Offset(left, top + i * step),
                        end = Offset(left + side, top + i * step),
                        strokeWidth = 4f
                    )
                }
            }
        }

        // One-handed thumb-zone primary controls
        Column(verticalArrangement = Arrangement.spacedBy(10.dp)) {
            Row(
                modifier = Modifier.fillMaxWidth(),
                horizontalArrangement = Arrangement.spacedBy(10.dp)
            ) {
                Button(
                    onClick = { previewViewRef?.bitmap?.let(onBitmapCaptured) },
                    modifier = Modifier.weight(1f).height(50.dp)
                ) {
                    Icon(Icons.Default.CameraAlt, contentDescription = null)
                    Spacer(Modifier.width(8.dp))
                    Text(stringResource(R.string.capture_face))
                }
                OutlinedButton(
                    onClick = { galleryLauncher.launch("image/*") },
                    modifier = Modifier.weight(1f).height(50.dp)
                ) {
                    Icon(Icons.Default.PhotoLibrary, contentDescription = null)
                    Spacer(Modifier.width(8.dp))
                    Text(stringResource(R.string.import_gallery))
                }
            }

            // Deliverable #6: Instant Demo Mode button on home screen
            FilledTonalButton(
                onClick = onLaunchDemo,
                modifier = Modifier.fillMaxWidth().height(48.dp)
            ) {
                Icon(Icons.Default.Shuffle, contentDescription = null)
                Spacer(Modifier.width(8.dp))
                Text(stringResource(R.string.demo_mode_cta))
            }

            if (state.capturedFaces.size == AppConfig.FACE_COUNT) {
                Button(
                    onClick = onProceedToValidation,
                    modifier = Modifier.fillMaxWidth().height(48.dp)
                ) {
                    Text(stringResource(R.string.tab_validation))
                }
            }
        }
    }
}
