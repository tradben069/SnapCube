import React, { useEffect, useRef, useState } from 'react';
import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { APP_CONFIG, FaceCode } from '../config/appConfig';
import { SolutionMove } from '../engine/cubeSolver';

export type CameraPreset = 'iso' | 'front' | 'back';

export interface ActiveSliceAnimation {
  id: number;
  move: SolutionMove;
  reversed?: boolean;
}

interface Cube3DViewportProps {
  facelets: FaceCode[];
  nextMove: SolutionMove | null;
  activeAnimation: ActiveSliceAnimation | null;
  speedMultiplier: number;
  isDark: boolean;
  cameraPresetRequest: { preset: CameraPreset; seq: number } | null;
  onAnimationComplete: (animId: number) => void;
}

interface CubieEntry {
  group: THREE.Group;
  gx: number;
  gy: number;
  gz: number;
  stickers: Partial<Record<FaceCode, THREE.Mesh>>;
}

// Pre-allocated math helpers outside render loop (zero GC)
const _targetCamPos = new THREE.Vector3();
const _origin = new THREE.Vector3(0, 0, 0);

function createRoundedSquareShape(size: number, radius: number): THREE.Shape {
  const half = size / 2;
  const r = Math.min(radius, half * 0.45);
  const shape = new THREE.Shape();
  shape.moveTo(-half + r, -half);
  shape.lineTo(half - r, -half);
  shape.quadraticCurveTo(half, -half, half, -half + r);
  shape.lineTo(half, half - r);
  shape.quadraticCurveTo(half, half, half - r, half);
  shape.lineTo(-half + r, half);
  shape.quadraticCurveTo(-half, half, -half, half - r);
  shape.lineTo(-half, -half + r);
  shape.quadraticCurveTo(-half, -half, -half + r, -half);
  return shape;
}

function createContactShadowTexture(): THREE.CanvasTexture {
  const size = 256;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;
  const grad = ctx.createRadialGradient(
    size / 2,
    size / 2,
    size * 0.08,
    size / 2,
    size / 2,
    size * 0.48
  );
  grad.addColorStop(0, 'rgba(15, 23, 42, 0.38)');
  grad.addColorStop(0.55, 'rgba(15, 23, 42, 0.14)');
  grad.addColorStop(1, 'rgba(15, 23, 42, 0)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, size, size);
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function getFaceletIndexForCubie(
  face: FaceCode,
  gx: number,
  gy: number,
  gz: number
): number | null {
  switch (face) {
    case 'U':
      if (gy !== 1) return null;
      return (gz + 1) * 3 + (gx + 1);
    case 'D':
      if (gy !== -1) return null;
      return 27 + (1 - gz) * 3 + (gx + 1);
    case 'F':
      if (gz !== 1) return null;
      return 18 + (1 - gy) * 3 + (gx + 1);
    case 'B':
      if (gz !== -1) return null;
      return 45 + (1 - gy) * 3 + (1 - gx);
    case 'R':
      if (gx !== 1) return null;
      return 9 + (1 - gy) * 3 + (1 - gz);
    case 'L':
      if (gx !== -1) return null;
      return 36 + (1 - gy) * 3 + (gz + 1);
  }
}

function getSliceDefinition(move: SolutionMove, reversed = false): {
  axis: 'x' | 'y' | 'z';
  layer: number;
  targetAngle: number;
} {
  let baseAngle = 0;
  let axis: 'x' | 'y' | 'z' = 'y';
  let layer = 1;

  switch (move.face) {
    case 'U':
      axis = 'y';
      layer = 1;
      baseAngle = -Math.PI / 2;
      break;
    case 'D':
      axis = 'y';
      layer = -1;
      baseAngle = Math.PI / 2;
      break;
    case 'R':
      axis = 'x';
      layer = 1;
      baseAngle = -Math.PI / 2;
      break;
    case 'L':
      axis = 'x';
      layer = -1;
      baseAngle = Math.PI / 2;
      break;
    case 'F':
      axis = 'z';
      layer = 1;
      baseAngle = -Math.PI / 2;
      break;
    case 'B':
      axis = 'z';
      layer = -1;
      baseAngle = Math.PI / 2;
      break;
  }

  let mult = 1;
  if (move.direction === 'CCW') mult = -1;
  else if (move.direction === 'DOUBLE') mult = 2;

  if (reversed) mult = -mult;

  return { axis, layer, targetAngle: baseAngle * mult };
}

function buildDirectionalArrowGroup(move: SolutionMove): THREE.Group {
  const group = new THREE.Group();
  const radius = 0.92;
  const isDouble = move.direction === 'DOUBLE';
  // Looking down +Z in local face space, CW is decreasing angle
  const cwSign = move.direction === 'CCW' ? 1 : -1;
  const arcSpan = isDouble ? Math.PI * 1.15 : Math.PI * 0.72;
  const startAngle = isDouble ? Math.PI * 0.75 : Math.PI * 0.65;
  const endAngle = startAngle + cwSign * arcSpan;

  const points: THREE.Vector3[] = [];
  const segs = 28;
  for (let i = 0; i <= segs; i++) {
    const t = i / segs;
    const ang = startAngle + (endAngle - startAngle) * t;
    points.push(new THREE.Vector3(Math.cos(ang) * radius, Math.sin(ang) * radius, 0));
  }

  const curve = new THREE.CatmullRomCurve3(points);
  const tubeGeo = new THREE.TubeGeometry(curve, 32, 0.052, 10, false);
  const arrowMat = new THREE.MeshPhysicalMaterial({
    color: 0x3b82f6,
    emissive: 0x1d4ed8,
    emissiveIntensity: 0.45,
    roughness: 0.22,
    metalness: 0.25,
    clearcoat: 0.8,
  });

  const tubeMesh = new THREE.Mesh(tubeGeo, arrowMat);
  group.add(tubeMesh);

  // Arrowhead cone tangent to arc end
  const headGeo = new THREE.ConeGeometry(0.145, 0.32, 14);
  const headMesh = new THREE.Mesh(headGeo, arrowMat);
  const tipPos = points[points.length - 1];
  const prevPos = points[points.length - 2];
  const tangent = new THREE.Vector3().subVectors(tipPos, prevPos).normalize();
  headMesh.position.copy(tipPos);
  headMesh.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), tangent);
  group.add(headMesh);

  // Orient local +Z outward from the target face
  const offset = 1.66;
  switch (move.face) {
    case 'F':
      group.position.set(0, 0, offset);
      break;
    case 'B':
      group.position.set(0, 0, -offset);
      group.rotation.y = Math.PI;
      break;
    case 'R':
      group.position.set(offset, 0, 0);
      group.rotation.y = Math.PI / 2;
      break;
    case 'L':
      group.position.set(-offset, 0, 0);
      group.rotation.y = -Math.PI / 2;
      break;
    case 'U':
      group.position.set(0, offset, 0);
      group.rotation.x = -Math.PI / 2;
      break;
    case 'D':
      group.position.set(0, -offset, 0);
      group.rotation.x = Math.PI / 2;
      break;
  }

  return group;
}

function easeInOutCubic(t: number): number {
  return t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2;
}

export const Cube3DViewport: React.FC<Cube3DViewportProps> = ({
  facelets,
  nextMove,
  activeAnimation,
  speedMultiplier,
  isDark,
  cameraPresetRequest,
  onAnimationComplete,
}) => {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const [contextLost, setContextLost] = useState(false);

  // Refs synced into the persistent Three.js engine without remounting WebGL
  const onCompleteRef = useRef(onAnimationComplete);
  onCompleteRef.current = onAnimationComplete;

  const speedRef = useRef(speedMultiplier);
  speedRef.current = speedMultiplier;

  const sceneApiRef = useRef<{
    syncFacelets: (f: FaceCode[]) => void;
    setNextMoveArrow: (move: SolutionMove | null) => void;
    startSliceAnimation: (anim: ActiveSliceAnimation | null) => void;
    applyTheme: (dark: boolean) => void;
    setCameraPreset: (preset: CameraPreset) => void;
  } | null>(null);

  useEffect(() => {
    const mount = containerRef.current;
    if (!mount) return;

    // Detect software WebGL strictly from renderer string
    const isSoftwareGl = (() => {
      const probe = document.createElement('canvas').getContext('webgl2');
      if (!probe) return true;
      const ext = probe.getExtension('WEBGL_debug_renderer_info');
      const param = ext ? ext.UNMASKED_RENDERER_WEBGL : probe.RENDERER;
      const gpu = String(probe.getParameter(param));
      probe.getExtension('WEBGL_lose_context')?.loseContext();
      return /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(gpu);
    })();

    const scene = new THREE.Scene();
    const bgHex = isDark ? 0x0e131d : 0xeef1f6;
    scene.background = new THREE.Color(bgHex);
    scene.fog = new THREE.Fog(bgHex, 13, 28);

    const width = mount.clientWidth || 640;
    const height = mount.clientHeight || 420;
    const camera = new THREE.PerspectiveCamera(
      APP_CONFIG.RENDERER_3D.CAMERA_FOV,
      width / height,
      0.1,
      60
    );
    camera.position.set(...APP_CONFIG.RENDERER_3D.CAMERA_DEFAULT_POS);

    const renderer = new THREE.WebGLRenderer({
      antialias: !isSoftwareGl,
      powerPreference: 'high-performance',
    });
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.08;
    renderer.setPixelRatio(isSoftwareGl ? 1 : Math.min(window.devicePixelRatio, 2));
    renderer.setSize(width, height);
    renderer.shadowMap.enabled = !isSoftwareGl;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;

    mount.innerHTML = '';
    mount.appendChild(renderer.domElement);

    const handleContextLost = (e: Event) => {
      e.preventDefault();
      setContextLost(true);
    };
    const handleContextRestored = () => {
      setContextLost(false);
      requestRender();
    };
    renderer.domElement.addEventListener('webglcontextlost', handleContextLost);
    renderer.domElement.addEventListener('webglcontextrestored', handleContextRestored);

    // Mandatory RoomEnvironment studio reflections
    const pmrem = new THREE.PMREMGenerator(renderer);
    const roomEnv = new RoomEnvironment();
    const envTarget = pmrem.fromScene(roomEnv, 0.04);
    scene.environment = envTarget.texture;
    roomEnv.dispose();
    pmrem.dispose();

    // 3-point warm/cool studio lighting rig
    const hemiLight = new THREE.HemisphereLight(0xeef6ff, 0x1e293b, 0.72);
    scene.add(hemiLight);

    const keyLight = new THREE.DirectionalLight(0xfff7ed, 1.35);
    keyLight.position.set(6, 9, 7);
    if (!isSoftwareGl) {
      keyLight.castShadow = true;
      keyLight.shadow.mapSize.set(1024, 1024);
      keyLight.shadow.camera.near = 2;
      keyLight.shadow.camera.far = 22;
      keyLight.shadow.camera.left = -4;
      keyLight.shadow.camera.right = 4;
      keyLight.shadow.camera.top = 4;
      keyLight.shadow.camera.bottom = -4;
      keyLight.shadow.bias = -0.0005;
      keyLight.shadow.normalBias = 0.02;
    }
    scene.add(keyLight);

    const rimLight = new THREE.DirectionalLight(0xc7d2fe, 0.65);
    rimLight.position.set(-7, 3, -6);
    scene.add(rimLight);

    // Ground contact shadow plane directly beneath the floating cube
    const shadowTex = createContactShadowTexture();
    const shadowPlaneGeo = new THREE.PlaneGeometry(5.6, 5.6);
    const shadowPlaneMat = new THREE.MeshBasicMaterial({
      map: shadowTex,
      transparent: true,
      depthWrite: false,
      opacity: isDark ? 0.48 : 0.34,
    });
    const shadowPlane = new THREE.Mesh(shadowPlaneGeo, shadowPlaneMat);
    shadowPlane.rotation.x = -Math.PI / 2;
    shadowPlane.position.y = -2.28;
    scene.add(shadowPlane);

    // OrbitControls for free 360° finger/mouse inspection
    const controls = new OrbitControls(camera, renderer.domElement);
    controls.enablePan = false;
    controls.enableDamping = !isSoftwareGl;
    controls.dampingFactor = 0.08;
    controls.minDistance = APP_CONFIG.RENDERER_3D.CAMERA_MIN_DISTANCE;
    controls.maxDistance = APP_CONFIG.RENDERER_3D.CAMERA_MAX_DISTANCE;
    controls.rotateSpeed = 0.85;
    controls.target.copy(_origin);

    // Shared PBR materials for the 6 sticker colors & charcoal core
    const coreMat = new THREE.MeshStandardMaterial({
      color: new THREE.Color(APP_CONFIG.RENDERER_3D.CORE_COLOR_HEX),
      roughness: 0.48,
      metalness: 0.08,
    });

    const stickerMaterials: Record<FaceCode, THREE.MeshPhysicalMaterial> = {
      U: new THREE.MeshPhysicalMaterial({
        color: new THREE.Color(APP_CONFIG.COLORS.U.hex),
        roughness: 0.18,
        metalness: 0.02,
        clearcoat: 0.65,
        clearcoatRoughness: 0.14,
      }),
      R: new THREE.MeshPhysicalMaterial({
        color: new THREE.Color(APP_CONFIG.COLORS.R.hex),
        roughness: 0.18,
        metalness: 0.03,
        clearcoat: 0.7,
        clearcoatRoughness: 0.12,
      }),
      F: new THREE.MeshPhysicalMaterial({
        color: new THREE.Color(APP_CONFIG.COLORS.F.hex),
        roughness: 0.18,
        metalness: 0.03,
        clearcoat: 0.7,
        clearcoatRoughness: 0.12,
      }),
      D: new THREE.MeshPhysicalMaterial({
        color: new THREE.Color(APP_CONFIG.COLORS.D.hex),
        roughness: 0.18,
        metalness: 0.02,
        clearcoat: 0.65,
        clearcoatRoughness: 0.14,
      }),
      L: new THREE.MeshPhysicalMaterial({
        color: new THREE.Color(APP_CONFIG.COLORS.L.hex),
        roughness: 0.18,
        metalness: 0.03,
        clearcoat: 0.7,
        clearcoatRoughness: 0.12,
      }),
      B: new THREE.MeshPhysicalMaterial({
        color: new THREE.Color(APP_CONFIG.COLORS.B.hex),
        roughness: 0.18,
        metalness: 0.03,
        clearcoat: 0.7,
        clearcoatRoughness: 0.12,
      }),
    };

    // Sculpted beveled cubie core + beveled rounded-square sticker tile geometry
    const coreShape = createRoundedSquareShape(
      APP_CONFIG.RENDERER_3D.CUBIE_SIZE - 0.1,
      APP_CONFIG.RENDERER_3D.CORNER_BEVEL
    );
    const coreGeo = new THREE.ExtrudeGeometry(coreShape, {
      depth: APP_CONFIG.RENDERER_3D.CUBIE_SIZE - 0.1,
      bevelEnabled: true,
      bevelThickness: 0.05,
      bevelSize: 0.05,
      bevelSegments: 3,
    });
    coreGeo.center();

    const stickerShape = createRoundedSquareShape(
      APP_CONFIG.RENDERER_3D.STICKER_SIZE,
      0.11
    );
    const stickerGeo = new THREE.ExtrudeGeometry(stickerShape, {
      depth: APP_CONFIG.RENDERER_3D.STICKER_DEPTH,
      bevelEnabled: true,
      bevelThickness: 0.012,
      bevelSize: 0.012,
      bevelSegments: 2,
    });
    stickerGeo.center();

    // Assemble the 27 cubies
    const cubeRoot = new THREE.Group();
    const pivotGroup = new THREE.Group();
    cubeRoot.add(pivotGroup);
    scene.add(cubeRoot);

    const cubies: CubieEntry[] = [];
    const offset = APP_CONFIG.RENDERER_3D.STICKER_OFFSET;

    const addSticker = (
      parent: THREE.Group,
      face: FaceCode,
      pos: [number, number, number],
      rot: [number, number, number]
    ): THREE.Mesh => {
      const m = new THREE.Mesh(stickerGeo, stickerMaterials[face]);
      m.position.set(...pos);
      m.rotation.set(...rot);
      parent.add(m);
      return m;
    };

    for (let gx = -1; gx <= 1; gx++) {
      for (let gy = -1; gy <= 1; gy++) {
        for (let gz = -1; gz <= 1; gz++) {
          const g = new THREE.Group();
          g.position.set(
            gx * APP_CONFIG.RENDERER_3D.CUBIE_SPACING,
            gy * APP_CONFIG.RENDERER_3D.CUBIE_SPACING,
            gz * APP_CONFIG.RENDERER_3D.CUBIE_SPACING
          );

          const body = new THREE.Mesh(coreGeo, coreMat);
          if (!isSoftwareGl) {
            body.castShadow = true;
            body.receiveShadow = true;
          }
          g.add(body);

          const stickers: Partial<Record<FaceCode, THREE.Mesh>> = {};
          if (gy === 1) {
            stickers.U = addSticker(g, 'U', [0, offset, 0], [-Math.PI / 2, 0, 0]);
          }
          if (gy === -1) {
            stickers.D = addSticker(g, 'D', [0, -offset, 0], [Math.PI / 2, 0, 0]);
          }
          if (gz === 1) {
            stickers.F = addSticker(g, 'F', [0, 0, offset], [0, 0, 0]);
          }
          if (gz === -1) {
            stickers.B = addSticker(g, 'B', [0, 0, -offset], [0, Math.PI, 0]);
          }
          if (gx === 1) {
            stickers.R = addSticker(g, 'R', [offset, 0, 0], [0, Math.PI / 2, 0]);
          }
          if (gx === -1) {
            stickers.L = addSticker(g, 'L', [-offset, 0, 0], [0, -Math.PI / 2, 0]);
          }

          cubeRoot.add(g);
          cubies.push({ group: g, gx, gy, gz, stickers });
        }
      }
    }

    // Directional 3D arrow holder
    let arrowGroup: THREE.Group | null = null;
    const disposeArrow = () => {
      if (!arrowGroup) return;
      scene.remove(arrowGroup);
      arrowGroup.traverse((child) => {
        if (child instanceof THREE.Mesh) {
          child.geometry.dispose();
          if (Array.isArray(child.material)) {
            child.material.forEach((m) => m.dispose());
          } else {
            child.material.dispose();
          }
        }
      });
      arrowGroup = null;
    };

    // Active slice animation state
    let runningAnim: {
      id: number;
      axis: 'x' | 'y' | 'z';
      targetAngle: number;
      startTime: number;
      durationMs: number;
      attached: CubieEntry[];
    } | null = null;

    const resetPivot = () => {
      if (!runningAnim) return;
      for (const c of runningAnim.attached) {
        cubeRoot.add(c.group);
        c.group.position.set(
          c.gx * APP_CONFIG.RENDERER_3D.CUBIE_SPACING,
          c.gy * APP_CONFIG.RENDERER_3D.CUBIE_SPACING,
          c.gz * APP_CONFIG.RENDERER_3D.CUBIE_SPACING
        );
        c.group.rotation.set(0, 0, 0);
      }
      pivotGroup.rotation.set(0, 0, 0);
      runningAnim = null;
    };

    // Smooth camera preset transition state
    let camTransition: { target: THREE.Vector3 } | null = null;

    // On-demand render scheduler with software-WebGL afterDraw pacing
    let frameId = 0;
    let renderBusy = false;
    let renderDirty = false;
    let lastFrameTime = performance.now();
    let disposed = false;

    const afterDraw = (cb: () => void) => {
      const gl = renderer.getContext() as WebGL2RenderingContext;
      const sync = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
      gl.flush();
      const poll = () => {
        if (disposed) {
          if (sync) gl.deleteSync(sync);
          return;
        }
        const status = sync && gl.getSyncParameter(sync, gl.SYNC_STATUS);
        if (status === gl.UNSIGNALED) {
          frameId = window.setTimeout(poll, 5);
        } else {
          if (sync) gl.deleteSync(sync);
          frameId = window.setTimeout(cb, 70);
        }
      };
      frameId = window.setTimeout(poll, 5);
    };

    const requestRender = () => {
      if (disposed) return;
      if (renderBusy) {
        renderDirty = true;
        return;
      }
      renderBusy = true;
      frameId = requestAnimationFrame(() => {
        if (disposed) return;
        renderDirty = false;

        const now = performance.now();
        const dt = Math.min((now - lastFrameTime) / 1000, 0.1);
        lastFrameTime = now;

        let needsMoreFrames = false;

        // Advance active slice turn animation
        if (runningAnim) {
          const elapsed = now - runningAnim.startTime;
          const rawT = Math.min(elapsed / runningAnim.durationMs, 1);
          const eased = easeInOutCubic(rawT);
          pivotGroup.rotation[runningAnim.axis] = runningAnim.targetAngle * eased;

          if (rawT >= 1) {
            const finishedId = runningAnim.id;
            resetPivot();
            onCompleteRef.current(finishedId);
          } else {
            needsMoreFrames = true;
          }
        }

        // Advance scripted camera preset transition
        if (camTransition) {
          camera.position.x = THREE.MathUtils.damp(
            camera.position.x,
            camTransition.target.x,
            7,
            dt
          );
          camera.position.y = THREE.MathUtils.damp(
            camera.position.y,
            camTransition.target.y,
            7,
            dt
          );
          camera.position.z = THREE.MathUtils.damp(
            camera.position.z,
            camTransition.target.z,
            7,
            dt
          );
          camera.lookAt(_origin);
          if (camera.position.distanceTo(camTransition.target) < 0.03) {
            camera.position.copy(camTransition.target);
            camTransition = null;
          } else {
            needsMoreFrames = true;
          }
        }

        const controlsChanged = controls.update();
        if (controlsChanged && controls.enableDamping) {
          needsMoreFrames = true;
        }

        renderer.render(scene, camera);

        const done = () => {
          renderBusy = false;
          if (!disposed && (renderDirty || needsMoreFrames)) {
            requestRender();
          }
        };

        if (isSoftwareGl) afterDraw(done);
        else done();
      });
    };

    controls.addEventListener('change', requestRender);
    controls.addEventListener('start', () => {
      camTransition = null;
    });

    if (!isSoftwareGl) {
      renderer.compile(scene, camera);
    }

    const syncFacelets = (state: FaceCode[]) => {
      resetPivot();
      for (const c of cubies) {
        c.group.position.set(
          c.gx * APP_CONFIG.RENDERER_3D.CUBIE_SPACING,
          c.gy * APP_CONFIG.RENDERER_3D.CUBIE_SPACING,
          c.gz * APP_CONFIG.RENDERER_3D.CUBIE_SPACING
        );
        c.group.rotation.set(0, 0, 0);

        for (const face of APP_CONFIG.FACE_ORDER) {
          const mesh = c.stickers[face];
          if (!mesh) continue;
          const idx = getFaceletIndexForCubie(face, c.gx, c.gy, c.gz);
          if (idx !== null && state[idx]) {
            mesh.material = stickerMaterials[state[idx]];
          }
        }
      }
      requestRender();
    };

    const setNextMoveArrow = (move: SolutionMove | null) => {
      disposeArrow();
      if (move && !runningAnim) {
        arrowGroup = buildDirectionalArrowGroup(move);
        scene.add(arrowGroup);
      }
      requestRender();
    };

    const startSliceAnimation = (anim: ActiveSliceAnimation | null) => {
      resetPivot();
      if (!anim) {
        requestRender();
        return;
      }
      disposeArrow();
      const { axis, layer, targetAngle } = getSliceDefinition(
        anim.move,
        Boolean(anim.reversed)
      );
      const attached = cubies.filter((c) => {
        if (axis === 'x') return c.gx === layer;
        if (axis === 'y') return c.gy === layer;
        return c.gz === layer;
      });
      pivotGroup.rotation.set(0, 0, 0);
      for (const c of attached) {
        pivotGroup.add(c.group);
      }

      const baseMs =
        anim.move.direction === 'DOUBLE'
          ? APP_CONFIG.ANIMATION.BASE_MOVE_DURATION_MS *
            APP_CONFIG.ANIMATION.DOUBLE_MOVE_DURATION_FACTOR
          : APP_CONFIG.ANIMATION.BASE_MOVE_DURATION_MS;
      const durationMs = Math.max(120, baseMs / Math.max(0.25, speedRef.current));

      runningAnim = {
        id: anim.id,
        axis,
        targetAngle,
        startTime: performance.now(),
        durationMs,
        attached,
      };
      requestRender();
    };

    const applyTheme = (dark: boolean) => {
      const col = dark ? 0x0e131d : 0xeef1f6;
      scene.background = new THREE.Color(col);
      scene.fog = new THREE.Fog(col, 13, 28);
      shadowPlaneMat.opacity = dark ? 0.48 : 0.34;
      requestRender();
    };

    const setCameraPreset = (preset: CameraPreset) => {
      if (preset === 'iso') {
        _targetCamPos.set(...APP_CONFIG.RENDERER_3D.CAMERA_DEFAULT_POS);
      } else if (preset === 'front') {
        _targetCamPos.set(0.2, 1.5, 7.6);
      } else {
        _targetCamPos.set(-4.8, 3.8, -5.6);
      }
      camTransition = { target: _targetCamPos.clone() };
      requestRender();
    };

    sceneApiRef.current = {
      syncFacelets,
      setNextMoveArrow,
      startSliceAnimation,
      applyTheme,
      setCameraPreset,
    };

    // Initial sync
    syncFacelets(facelets);
    setNextMoveArrow(nextMove);

    // ResizeObserver for crisp viewport filling
    const ro = new ResizeObserver((entries) => {
      for (const entry of entries) {
        const w = Math.max(1, Math.floor(entry.contentRect.width));
        const h = Math.max(1, Math.floor(entry.contentRect.height));
        camera.aspect = w / h;
        camera.updateProjectionMatrix();
        renderer.setSize(w, h);
        requestRender();
      }
    });
    ro.observe(mount);

    return () => {
      disposed = true;
      cancelAnimationFrame(frameId);
      clearTimeout(frameId);
      ro.disconnect();
      controls.dispose();
      renderer.domElement.removeEventListener('webglcontextlost', handleContextLost);
      renderer.domElement.removeEventListener(
        'webglcontextrestored',
        handleContextRestored
      );
      disposeArrow();
      coreGeo.dispose();
      stickerGeo.dispose();
      coreMat.dispose();
      Object.values(stickerMaterials).forEach((m) => m.dispose());
      shadowPlaneGeo.dispose();
      shadowPlaneMat.dispose();
      shadowTex.dispose();
      envTarget.dispose();
      renderer.dispose();
      sceneApiRef.current = null;
    };
    // Mount once
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    sceneApiRef.current?.syncFacelets(facelets);
  }, [facelets]);

  useEffect(() => {
    sceneApiRef.current?.setNextMoveArrow(activeAnimation ? null : nextMove);
  }, [nextMove, activeAnimation]);

  useEffect(() => {
    sceneApiRef.current?.startSliceAnimation(activeAnimation);
  }, [activeAnimation]);

  useEffect(() => {
    sceneApiRef.current?.applyTheme(isDark);
  }, [isDark]);

  useEffect(() => {
    if (cameraPresetRequest) {
      sceneApiRef.current?.setCameraPreset(cameraPresetRequest.preset);
    }
  }, [cameraPresetRequest]);

  return (
    <div className="relative w-full h-full select-none overflow-hidden">
      <div
        ref={containerRef}
        className="w-full h-full cursor-grab active:cursor-grabbing"
      />
      {contextLost && (
        <div className="absolute inset-0 flex items-center justify-center bg-slate-900/90 text-white text-sm font-medium p-6 text-center">
          WebGL context paused — restoring 3D cube viewport...
        </div>
      )}
    </div>
  );
};
