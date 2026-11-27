package com.cubix.solver.ui.gl

import android.content.Context
import android.opengl.GLES20
import android.opengl.GLSurfaceView
import android.opengl.Matrix
import android.view.MotionEvent
import androidx.compose.runtime.Composable
import androidx.compose.ui.Modifier
import androidx.compose.ui.viewinterop.AndroidView
import com.cubix.solver.config.AppConfig
import com.cubix.solver.domain.model.CubeColor
import com.cubix.solver.domain.model.CubeMove
import com.cubix.solver.domain.model.FaceType
import com.cubix.solver.domain.model.TurnDirection
import java.nio.ByteBuffer
import java.nio.ByteOrder
import java.nio.FloatBuffer
import javax.microedition.khronos.egl.EGLConfig
import javax.microedition.khronos.opengles.GL10
import kotlin.math.pow

/**
 * OpenGL ES 2.0 Renderer modeling all 27 cubies with scanned sticker colors,
 * free touch rotation, and smooth cubic-eased ±90° / 180° slice turns.
 */
class Cube3DRenderer : GLSurfaceView.Renderer {

    @Volatile var facelets: List<CubeColor> = List(AppConfig.TOTAL_FACELETS) {
        AppConfig.STANDARD_CAPTURE_ORDER[it / 9].defaultColor
    }
    @Volatile var pitchDeg: Float = AppConfig.Renderer3D.INITIAL_PITCH_DEG
    @Volatile var yawDeg: Float = AppConfig.Renderer3D.INITIAL_YAW_DEG
    @Volatile var isDarkTheme: Boolean = true
    @Volatile var speedMultiplier: Float = AppConfig.Animation.DEFAULT_SPEED_MULTIPLIER

    private var activeMove: CubeMove? = null
    private var activeReversed: Boolean = false
    private var animStartTimeMs: Long = 0L
    private var animDurationMs: Long = AppConfig.Animation.BASE_MOVE_DURATION_MS
    var onMoveAnimationEnd: (() -> Unit)? = null

    private var program = 0
    private var posHandle = 0
    private var mvpHandle = 0
    private var colorHandle = 0

    private val projMatrix = FloatArray(16)
    private val viewMatrix = FloatArray(16)
    private val vpMatrix = FloatArray(16)
    private val modelMatrix = FloatArray(16)
    private val mvpMatrix = FloatArray(16)

    private lateinit var quadBuffer: FloatBuffer

    fun triggerMoveAnimation(move: CubeMove, reversed: Boolean = false) {
        activeMove = move
        activeReversed = reversed
        val base = if (move.direction == TurnDirection.DOUBLE) {
            (AppConfig.Animation.BASE_MOVE_DURATION_MS * AppConfig.Animation.DOUBLE_MOVE_FACTOR).toLong()
        } else {
            AppConfig.Animation.BASE_MOVE_DURATION_MS
        }
        animDurationMs = (base / speedMultiplier.coerceAtLeast(AppConfig.Animation.MIN_SPEED_MULTIPLIER)).toLong()
        animStartTimeMs = System.currentTimeMillis()
    }

    override fun onSurfaceCreated(gl: GL10?, config: EGLConfig?) {
        GLES20.glEnable(GLES20.GL_DEPTH_TEST)
        program = createProgram(VERTEX_SHADER, FRAGMENT_SHADER)
        posHandle = GLES20.glGetAttribLocation(program, "aPosition")
        mvpHandle = GLES20.glGetUniformLocation(program, "uMvpMatrix")
        colorHandle = GLES20.glGetUniformLocation(program, "uColor")

        val quad = floatArrayOf(
            -0.5f,  0.5f, 0f,
            -0.5f, -0.5f, 0f,
             0.5f, -0.5f, 0f,
            -0.5f,  0.5f, 0f,
             0.5f, -0.5f, 0f,
             0.5f,  0.5f, 0f
        )
        quadBuffer = ByteBuffer.allocateDirect(quad.size * 4)
            .order(ByteOrder.nativeOrder())
            .asFloatBuffer()
            .put(quad).apply { position(0) }
    }

    override fun onSurfaceChanged(gl: GL10?, width: Int, height: Int) {
        GLES20.glViewport(0, 0, width, height)
        val aspect = width.toFloat() / height.coerceAtLeast(1)
        Matrix.perspectiveM(
            projMatrix, 0,
            AppConfig.Renderer3D.FOV_Y_DEG, aspect,
            AppConfig.Renderer3D.Z_NEAR, AppConfig.Renderer3D.Z_FAR
        )
        Matrix.setLookAtM(
            viewMatrix, 0,
            0f, 0f, AppConfig.Renderer3D.CAMERA_DISTANCE,
            0f, 0f, 0f,
            0f, 1f, 0f
        )
        Matrix.multiplyMM(vpMatrix, 0, projMatrix, 0, viewMatrix, 0)
    }

    override fun onDrawFrame(gl: GL10?) {
        if (isDarkTheme) {
            GLES20.glClearColor(0.055f, 0.075f, 0.114f, 1f)
        } else {
            GLES20.glClearColor(0.933f, 0.945f, 0.965f, 1f)
        }
        GLES20.glClear(GLES20.GL_COLOR_BUFFER_BIT or GLES20.GL_DEPTH_BUFFER_BIT)
        GLES20.glUseProgram(program)

        // Advance active slice animation
        var sliceAngle = 0f
        val anim = activeMove
        if (anim != null) {
            val rawT = ((System.currentTimeMillis() - animStartTimeMs).toFloat() / animDurationMs).coerceIn(0f, 1f)
            val eased = if (rawT < 0.5f) 4f * rawT * rawT * rawT else 1f - (-2f * rawT + 2f).pow(3) / 2f
            sliceAngle = computeSliceTargetAngle(anim, activeReversed) * eased
            if (rawT >= 1f) {
                activeMove = null
                onMoveAnimationEnd?.invoke()
            }
        }

        val currentFacelets = facelets
        for (gx in -1..1) {
            for (gy in -1..1) {
                for (gz in -1..1) {
                    drawCubie(gx, gy, gz, currentFacelets, anim, sliceAngle)
                }
            }
        }
    }

    private fun drawCubie(
        gx: Int, gy: Int, gz: Int,
        state: List<CubeColor>,
        anim: CubeMove?,
        sliceAngle: Float
    ) {
        Matrix.setIdentityM(modelMatrix, 0)
        Matrix.rotateM(modelMatrix, 0, pitchDeg, 1f, 0f, 0f)
        Matrix.rotateM(modelMatrix, 0, yawDeg, 0f, 1f, 0f)

        if (anim != null && isInSlice(anim.face, gx, gy, gz)) {
            when (anim.face) {
                FaceType.U, FaceType.D -> Matrix.rotateM(modelMatrix, 0, sliceAngle, 0f, 1f, 0f)
                FaceType.R, FaceType.L -> Matrix.rotateM(modelMatrix, 0, sliceAngle, 1f, 0f, 0f)
                FaceType.F, FaceType.B -> Matrix.rotateM(modelMatrix, 0, sliceAngle, 0f, 0f, 1f)
            }
        }

        Matrix.translateM(
            modelMatrix, 0,
            gx * AppConfig.Renderer3D.CUBIE_SPACING,
            gy * AppConfig.Renderer3D.CUBIE_SPACING,
            gz * AppConfig.Renderer3D.CUBIE_SPACING
        )

        val coreHalf = AppConfig.Renderer3D.CUBIE_SIZE / 2f
        val stickerOff = AppConfig.Renderer3D.STICKER_OFFSET
        val stickerScale = AppConfig.Renderer3D.STICKER_SCALE

        // Draw 6 dark core faces + colored exterior stickers
        drawFaceQuad(0f, coreHalf, 0f, -90f, 1f, 0f, 0f, AppConfig.Renderer3D.CUBIE_SIZE, AppConfig.GL_CORE_COLOR)
        drawFaceQuad(0f, -coreHalf, 0f, 90f, 1f, 0f, 0f, AppConfig.Renderer3D.CUBIE_SIZE, AppConfig.GL_CORE_COLOR)
        drawFaceQuad(0f, 0f, coreHalf, 0f, 0f, 1f, 0f, AppConfig.Renderer3D.CUBIE_SIZE, AppConfig.GL_CORE_COLOR)
        drawFaceQuad(0f, 0f, -coreHalf, 180f, 0f, 1f, 0f, AppConfig.Renderer3D.CUBIE_SIZE, AppConfig.GL_CORE_COLOR)
        drawFaceQuad(coreHalf, 0f, 0f, 90f, 0f, 1f, 0f, AppConfig.Renderer3D.CUBIE_SIZE, AppConfig.GL_CORE_COLOR)
        drawFaceQuad(-coreHalf, 0f, 0f, -90f, 0f, 1f, 0f, AppConfig.Renderer3D.CUBIE_SIZE, AppConfig.GL_CORE_COLOR)

        if (gy == 1)  drawFaceQuad(0f, stickerOff, 0f, -90f, 1f, 0f, 0f, stickerScale, AppConfig.GL_COLORS.getValue(state[(gz + 1) * 3 + (gx + 1)]))
        if (gy == -1) drawFaceQuad(0f, -stickerOff, 0f, 90f, 1f, 0f, 0f, stickerScale, AppConfig.GL_COLORS.getValue(state[27 + (1 - gz) * 3 + (gx + 1)]))
        if (gz == 1)  drawFaceQuad(0f, 0f, stickerOff, 0f, 0f, 1f, 0f, stickerScale, AppConfig.GL_COLORS.getValue(state[18 + (1 - gy) * 3 + (gx + 1)]))
        if (gz == -1) drawFaceQuad(0f, 0f, -stickerOff, 180f, 0f, 1f, 0f, stickerScale, AppConfig.GL_COLORS.getValue(state[45 + (1 - gy) * 3 + (1 - gx)]))
        if (gx == 1)  drawFaceQuad(stickerOff, 0f, 0f, 90f, 0f, 1f, 0f, stickerScale, AppConfig.GL_COLORS.getValue(state[9 + (1 - gy) * 3 + (1 - gz)]))
        if (gx == -1) drawFaceQuad(-stickerOff, 0f, 0f, -90f, 0f, 1f, 0f, stickerScale, AppConfig.GL_COLORS.getValue(state[36 + (1 - gy) * 3 + (gz + 1)]))
    }

    private fun drawFaceQuad(
        tx: Float, ty: Float, tz: Float,
        angle: Float, rx: Float, ry: Float, rz: Float,
        scale: Float, color: FloatArray
    ) {
        val local = modelMatrix.copyOf()
        Matrix.translateM(local, 0, tx, ty, tz)
        if (angle != 0f) Matrix.rotateM(local, 0, angle, rx, ry, rz)
        Matrix.scaleM(local, 0, scale, scale, 1f)
        Matrix.multiplyMM(mvpMatrix, 0, vpMatrix, 0, local, 0)

        GLES20.glUniformMatrix4fv(mvpHandle, 1, false, mvpMatrix, 0)
        GLES20.glUniform4fv(colorHandle, 1, color, 0)
        GLES20.glEnableVertexAttribArray(posHandle)
        GLES20.glVertexAttribPointer(posHandle, 3, GLES20.GL_FLOAT, false, 12, quadBuffer)
        GLES20.glDrawArrays(GLES20.GL_TRIANGLES, 0, 6)
    }

    private fun isInSlice(face: FaceType, gx: Int, gy: Int, gz: Int): Boolean = when (face) {
        FaceType.U -> gy == 1
        FaceType.D -> gy == -1
        FaceType.R -> gx == 1
        FaceType.L -> gx == -1
        FaceType.F -> gz == 1
        FaceType.B -> gz == -1
    }

    private fun computeSliceTargetAngle(move: CubeMove, reversed: Boolean): Float {
        val sign = when (move.face) {
            FaceType.U, FaceType.R, FaceType.F -> -1f
            FaceType.D, FaceType.L, FaceType.B -> 1f
        }
        val mult = when (move.direction) {
            TurnDirection.CW -> 1f
            TurnDirection.CCW -> -1f
            TurnDirection.DOUBLE -> 2f
        }
        return sign * mult * 90f * if (reversed) -1f else 1f
    }

    private fun createProgram(vertexSrc: String, fragmentSrc: String): Int {
        fun compile(type: Int, src: String): Int {
            val shader = GLES20.glCreateShader(type)
            GLES20.glShaderSource(shader, src)
            GLES20.glCompileShader(shader)
            return shader
        }
        val program = GLES20.glCreateProgram()
        GLES20.glAttachShader(program, compile(GLES20.GL_VERTEX_SHADER, vertexSrc))
        GLES20.glAttachShader(program, compile(GLES20.GL_FRAGMENT_SHADER, fragmentSrc))
        GLES20.glLinkProgram(program)
        return program
    }

    companion object {
        private const val VERTEX_SHADER = """
            uniform mat4 uMvpMatrix;
            attribute vec4 aPosition;
            void main() { gl_Position = uMvpMatrix * aPosition; }
        """
        private const val FRAGMENT_SHADER = """
            precision mediump float;
            uniform vec4 uColor;
            void main() { gl_FragColor = uColor; }
        """
    }
}

class InteractiveCubeGLView(context: Context) : GLSurfaceView(context) {
    val cubeRenderer = Cube3DRenderer()
    private var prevX = 0f
    private var prevY = 0f

    init {
        setEGLContextClientVersion(2)
        setRenderer(cubeRenderer)
        renderMode = RENDERMODE_CONTINUOUSLY
    }

    override fun onTouchEvent(event: MotionEvent): Boolean {
        when (event.action) {
            MotionEvent.ACTION_DOWN -> {
                prevX = event.x; prevY = event.y
            }
            MotionEvent.ACTION_MOVE -> {
                val dx = event.x - prevX
                val dy = event.y - prevY
                cubeRenderer.yawDeg += dx * AppConfig.Renderer3D.DRAG_SENSITIVITY
                cubeRenderer.pitchDeg = (cubeRenderer.pitchDeg + dy * AppConfig.Renderer3D.DRAG_SENSITIVITY)
                    .coerceIn(-85f, 85f)
                prevX = event.x; prevY = event.y
            }
        }
        return true
    }
}

@Composable
fun Cube3DView(
    facelets: List<CubeColor>,
    activeAnimation: Pair<CubeMove, Boolean>?,
    speedMultiplier: Float,
    isDarkTheme: Boolean,
    onAnimationFinished: () -> Unit,
    modifier: Modifier = Modifier
) {
    AndroidView(
        modifier = modifier,
        factory = { context ->
            InteractiveCubeGLView(context).apply {
                cubeRenderer.onMoveAnimationEnd = { post { onAnimationFinished() } }
            }
        },
        update = { glView ->
            glView.cubeRenderer.facelets = facelets
            glView.cubeRenderer.isDarkTheme = isDarkTheme
            glView.cubeRenderer.speedMultiplier = speedMultiplier
            activeAnimation?.let { (move, reversed) ->
                glView.cubeRenderer.triggerMoveAnimation(move, reversed)
            }
        }
    )
}
