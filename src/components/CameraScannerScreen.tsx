import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  Camera,
  Check,
  CheckCircle2,
  Image as ImageIcon,
  Layers,
  Shuffle,
  Sparkles,
  Upload,
  Video,
  VideoOff,
} from 'lucide-react';
import { APP_CONFIG, FaceCode } from '../config/appConfig';
import {
  CornerShotDetection,
  detectCornerShotFromImageSource,
  getIsometricStickerCenter,
  IsoFaceRole,
  LabColor,
} from '../engine/colorDetector';
import { Language, TRANSLATIONS } from '../i18n/translations';
import { CornerShotWatermark } from './CubeWatermarkGuide';

interface CameraScannerScreenProps {
  lang: Language;
  cornerShots: Partial<Record<number, CornerShotDetection>>;
  faceObservationCounts: Record<FaceCode, number>;
  calibratedCenters: Partial<Record<FaceCode, LabColor>>;
  consensusRate: number;
  isCalibrated: boolean;
  onCornerShotCaptured: (shotIndex: number, detection: CornerShotDetection) => void;
  onSimulateCornerShot: (shotIndex: number) => void;
  onLaunchDemo: () => void;
  onReconstructAndValidate: () => void;
}

const SVG_SIZE = 360;
const SVG_CX = 180;
const SVG_CY = 180;
const SVG_R = SVG_SIZE * APP_CONFIG.CAPTURE.ISO_HEX_RADIUS_FRACTION;
const COS30 = 0.8660254037844386;
const SIN30 = 0.5;

const vULx = -COS30 * SVG_R;
const vULy = -SIN30 * SVG_R;
const vURx = COS30 * SVG_R;
const vURy = -SIN30 * SVG_R;
const vDNy = SVG_R;

const PT_O = { x: SVG_CX, y: SVG_CY };
const PT_TOP = { x: SVG_CX + vULx + vURx, y: SVG_CY + vULy + vURy };
const PT_LEFT = { x: SVG_CX + vULx, y: SVG_CY + vULy };
const PT_RIGHT = { x: SVG_CX + vURx, y: SVG_CY + vURy };
const PT_BL = { x: SVG_CX + vULx, y: SVG_CY + vULy + vDNy };
const PT_BOT = { x: SVG_CX, y: SVG_CY + vDNy };
const PT_BR = { x: SVG_CX + vURx, y: SVG_CY + vURy + vDNy };

function lerpPt(a: { x: number; y: number }, b: { x: number; y: number }, t: number) {
  return { x: a.x + (b.x - a.x) * t, y: a.y + (b.y - a.y) * t };
}

function buildRhombusGridLines(
  p00: { x: number; y: number },
  p10: { x: number; y: number },
  p01: { x: number; y: number },
  p11: { x: number; y: number }
) {
  const lines: Array<{ x1: number; y1: number; x2: number; y2: number }> = [];
  for (const frac of [1 / 3, 2 / 3]) {
    const a1 = lerpPt(p00, p10, frac);
    const b1 = lerpPt(p01, p11, frac);
    lines.push({ x1: a1.x, y1: a1.y, x2: b1.x, y2: b1.y });

    const a2 = lerpPt(p00, p01, frac);
    const b2 = lerpPt(p10, p11, frac);
    lines.push({ x1: a2.x, y1: a2.y, x2: b2.x, y2: b2.y });
  }
  return lines;
}

const TOP_GRID_LINES = buildRhombusGridLines(PT_TOP, PT_RIGHT, PT_LEFT, PT_O);
const LEFT_GRID_LINES = buildRhombusGridLines(PT_LEFT, PT_O, PT_BL, PT_BOT);
const RIGHT_GRID_LINES = buildRhombusGridLines(PT_O, PT_RIGHT, PT_BOT, PT_BR);

export const CameraScannerScreen: React.FC<CameraScannerScreenProps> = ({
  lang,
  cornerShots,
  faceObservationCounts,
  calibratedCenters,
  consensusRate,
  isCalibrated,
  onCornerShotCaptured,
  onSimulateCornerShot,
  onLaunchDemo,
  onReconstructAndValidate,
}) => {
  const t = TRANSLATIONS[lang];
  const cs = t.scanner.corner;

  const [inputMode, setInputMode] = useState<'camera' | 'gallery'>('camera');
  const [activeShotIdx, setActiveShotIdx] = useState<number>(0);
  const [cameraActive, setCameraActive] = useState(false);
  const [cameraError, setCameraError] = useState(false);
  const [livePreview, setLivePreview] = useState<CornerShotDetection | null>(null);
  const [galleryPreviewUrl, setGalleryPreviewUrl] = useState<string | null>(null);

  const videoRef = useRef<HTMLVideoElement | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const workCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const singleFileInputRef = useRef<HTMLInputElement | null>(null);
  const batchFileInputRef = useRef<HTMLInputElement | null>(null);

  const activeShot = APP_CONFIG.CORNER_SHOTS[activeShotIdx];
  const capturedCount = APP_CONFIG.CORNER_SHOTS.filter((s) => Boolean(cornerShots[s.index])).length;
  const allFiveReady = capturedCount === APP_CONFIG.CORNER_SHOT_COUNT;
  const storedShot = cornerShots[activeShotIdx] ?? null;
  const displayedDetection = inputMode === 'camera' && cameraActive ? livePreview ?? storedShot : storedShot ?? livePreview;

  const stopCamera = useCallback(() => {
    if (streamRef.current) {
      streamRef.current.getTracks().forEach((tr) => tr.stop());
      streamRef.current = null;
    }
    setCameraActive(false);
  }, []);

  const startCamera = useCallback(async () => {
    setCameraError(false);
    try {
      if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
        setCameraError(true);
        return;
      }
      const stream = await navigator.mediaDevices.getUserMedia({
        video: {
          facingMode: { ideal: 'environment' },
          width: { ideal: 720 },
          height: { ideal: 720 },
        },
        audio: false,
      });
      streamRef.current = stream;
      if (videoRef.current) {
        videoRef.current.srcObject = stream;
        await videoRef.current.play();
      }
      setCameraActive(true);
    } catch {
      setCameraError(true);
      setCameraActive(false);
    }
  }, []);

  useEffect(() => {
    if (inputMode === 'camera') {
      startCamera();
    } else {
      stopCamera();
    }
    return () => {
      stopCamera();
    };
  }, [inputMode, startCamera, stopCamera]);

  // Live 27-sticker isometric CIELAB sampling loop
  useEffect(() => {
    if (!cameraActive || inputMode !== 'camera') return;
    if (!workCanvasRef.current) {
      workCanvasRef.current = document.createElement('canvas');
    }

    const timer = window.setInterval(() => {
      if (!videoRef.current || !workCanvasRef.current) return;
      const result = detectCornerShotFromImageSource(
        videoRef.current,
        workCanvasRef.current,
        activeShotIdx,
        calibratedCenters
      );
      if (result) {
        setLivePreview(result);
      }
    }, APP_CONFIG.CAPTURE.LIVE_PREVIEW_INTERVAL_MS);

    return () => window.clearInterval(timer);
  }, [cameraActive, inputMode, activeShotIdx, calibratedCenters]);

  const advanceToNextUncaptured = (justCapturedIdx: number) => {
    const nextAfter = APP_CONFIG.CORNER_SHOTS.find(
      (s) => s.index > justCapturedIdx && !cornerShots[s.index]
    );
    if (nextAfter) {
      setActiveShotIdx(nextAfter.index);
      return;
    }
    const anyLeft = APP_CONFIG.CORNER_SHOTS.find(
      (s) => s.index !== justCapturedIdx && !cornerShots[s.index]
    );
    if (anyLeft) {
      setActiveShotIdx(anyLeft.index);
    }
  };

  const handleCaptureCameraFrame = () => {
    if (!videoRef.current) return;
    if (!workCanvasRef.current) {
      workCanvasRef.current = document.createElement('canvas');
    }
    const result = detectCornerShotFromImageSource(
      videoRef.current,
      workCanvasRef.current,
      activeShotIdx,
      calibratedCenters
    );
    if (!result) return;
    onCornerShotCaptured(activeShotIdx, result);
    advanceToNextUncaptured(activeShotIdx);
  };

  const processImageFile = (file: File, targetShotIdx: number, showPreview: boolean) => {
    const reader = new FileReader();
    reader.onload = () => {
      const url = String(reader.result);
      if (showPreview) setGalleryPreviewUrl(url);
      const img = new Image();
      img.onload = () => {
        if (!workCanvasRef.current) {
          workCanvasRef.current = document.createElement('canvas');
        }
        const result = detectCornerShotFromImageSource(
          img,
          workCanvasRef.current,
          targetShotIdx,
          calibratedCenters
        );
        if (result) {
          setLivePreview(result);
          onCornerShotCaptured(targetShotIdx, result);
          if (showPreview) {
            advanceToNextUncaptured(targetShotIdx);
          }
        }
      };
      img.src = url;
    };
    reader.readAsDataURL(file);
  };

  const handleSingleFileSelect = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    processImageFile(file, activeShotIdx, true);
    e.target.value = '';
  };

  const handleBatchFilesSelect = (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = Array.from(e.target.files ?? []).slice(0, APP_CONFIG.CORNER_SHOT_COUNT);
    files.forEach((file, idx) => {
      processImageFile(file, idx, idx === files.length - 1);
    });
    e.target.value = '';
  };

  // Check if all 3 visible centers align with the active corner shot target
  const topCenterAligned = livePreview?.top[4]?.code === activeShot.topFace;
  const leftCenterAligned = livePreview?.left[4]?.code === activeShot.leftFace;
  const rightCenterAligned = livePreview?.right[4]?.code === activeShot.rightFace;
  const allThreeAligned = Boolean(livePreview && topCenterAligned && leftCenterAligned && rightCenterAligned);

  const stickerDots = useMemo(() => {
    const roles: Array<{ role: IsoFaceRole; expectedFace: FaceCode; cells?: CornerShotDetection['top'] }> = [
      { role: 'top', expectedFace: activeShot.topFace, cells: displayedDetection?.top },
      { role: 'left', expectedFace: activeShot.leftFace, cells: displayedDetection?.left },
      { role: 'right', expectedFace: activeShot.rightFace, cells: displayedDetection?.right },
    ];
    const out: Array<{ key: string; x: number; y: number; hex: string; isCenter: boolean; aligned: boolean }> = [];
    for (const item of roles) {
      for (let r = 0; r < 3; r++) {
        for (let c = 0; c < 3; c++) {
          const idx = r * 3 + c;
          const pt = getIsometricStickerCenter(item.role, r, c, SVG_CX, SVG_CY, SVG_R);
          const isCenter = idx === 4;
          const detectedCode = item.cells?.[idx]?.code;
          const displayCode = detectedCode ?? (isCenter ? item.expectedFace : undefined);
          if (!displayCode) continue;
          out.push({
            key: `${item.role}-${idx}`,
            x: pt.x,
            y: pt.y,
            hex: APP_CONFIG.COLORS[displayCode].hex,
            isCenter,
            aligned: Boolean(isCenter && detectedCode === item.expectedFace),
          });
        }
      }
    }
    return out;
  }, [activeShot, displayedDetection]);

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-6">
      {/* Top Header Strip */}
      <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-4 pb-6 border-b border-slate-200 dark:border-slate-800">
        <div className="space-y-1.5 max-w-2xl">
          <div className="flex flex-wrap items-center gap-2 text-xs font-medium text-slate-500 dark:text-slate-400">
            <span>01. {t.nav.scanner}</span>
            <span aria-hidden="true">·</span>
            <span className="tabular-nums font-semibold text-slate-700 dark:text-slate-200">
              {capturedCount} / {APP_CONFIG.CORNER_SHOT_COUNT} {cs.shotProgress}
            </span>
            {isCalibrated && (
              <>
                <span aria-hidden="true">·</span>
                <span className="text-emerald-600 dark:text-emerald-400 font-semibold">
                  {cs.consensusLabel}: {consensusRate}%
                </span>
              </>
            )}
          </div>
          <h1 className="text-2xl sm:text-3xl font-bold tracking-tight text-slate-900 dark:text-slate-50">
            {cs.title}
          </h1>
          <p className="text-sm text-slate-600 dark:text-slate-400 leading-relaxed">
            {cs.subtitle}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5 shrink-0">
          <button
            type="button"
            onClick={onLaunchDemo}
            className="min-h-[44px] px-4 py-2 rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-sm font-semibold flex items-center gap-2 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            <Shuffle className="w-4 h-4" />
            <span>{t.actions.demoMode}</span>
          </button>
          <button
            type="button"
            onClick={onReconstructAndValidate}
            className={`min-h-[44px] px-4 py-2 rounded-xl text-sm font-semibold flex items-center gap-2 transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
              allFiveReady
                ? 'bg-emerald-600 hover:bg-emerald-700 text-white'
                : 'border border-slate-300 dark:border-slate-700 bg-white dark:bg-[#131822] hover:bg-slate-50 dark:hover:bg-slate-800 text-slate-800 dark:text-slate-100'
            }`}
          >
            <Layers className="w-4 h-4" />
            <span>{cs.reconstructCta}</span>
          </button>
        </div>
      </div>

      {/* 5-Shot Isometric Progress Selector */}
      <div className="mt-5 grid grid-cols-5 gap-2 sm:gap-3">
        {APP_CONFIG.CORNER_SHOTS.map((shot) => {
          const isActive = shot.index === activeShotIdx;
          const isCaptured = Boolean(cornerShots[shot.index]);
          return (
            <button
              key={shot.index}
              type="button"
              onClick={() => setActiveShotIdx(shot.index)}
              className={`p-2 sm:p-2.5 rounded-xl border text-left transition-all flex items-center gap-2 cursor-pointer ${
                isActive
                  ? 'border-blue-600 ring-2 ring-blue-600/20 bg-blue-50/70 dark:bg-blue-950/35'
                  : isCaptured
                    ? 'border-emerald-300 dark:border-emerald-800/80 bg-emerald-50/40 dark:bg-emerald-950/20'
                    : 'border-slate-200 dark:border-slate-800 bg-white dark:bg-[#131822] hover:border-slate-300 dark:hover:border-slate-700'
              }`}
            >
              <div className="shrink-0">
                <CornerShotWatermark
                  topFace={shot.topFace}
                  leftFace={shot.leftFace}
                  rightFace={shot.rightFace}
                  size={38}
                  showTurnArrow={false}
                />
              </div>
              <div className="min-w-0 flex-1 hidden sm:block">
                <div className="flex items-center justify-between gap-1">
                  <span className="text-xs font-bold text-slate-900 dark:text-slate-100 tabular-nums">
                    {cs.shotLabel} {shot.id}/5
                  </span>
                  {isCaptured && (
                    <span className="w-4 h-4 rounded-full bg-emerald-600 text-white flex items-center justify-center shrink-0">
                      <Check className="w-2.5 h-2.5" />
                    </span>
                  )}
                </div>
                <p className="text-[10px] text-slate-500 dark:text-slate-400 truncate mt-0.5">
                  {t.colorNames[shot.topFace]} · {t.colorNames[shot.leftFace]} · {t.colorNames[shot.rightFace]}
                </p>
              </div>
              {isCaptured && (
                <span className="sm:hidden w-4 h-4 rounded-full bg-emerald-600 text-white flex items-center justify-center shrink-0">
                  <Check className="w-2.5 h-2.5" />
                </span>
              )}
            </button>
          );
        })}
      </div>

      {/* Main Split Grid */}
      <div className="mt-5 grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Left: Isometric 3-Face Camera / Gallery Viewfinder */}
        <div className="lg:col-span-7 bg-white dark:bg-[#131822] border border-slate-200 dark:border-slate-800 rounded-2xl p-4 sm:p-5 space-y-4">
          {/* Input Mode Toggle + Target 3-Face Indicator */}
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="inline-flex rounded-xl bg-slate-100 dark:bg-slate-900 p-1 border border-slate-200/80 dark:border-slate-800">
              <button
                type="button"
                onClick={() => setInputMode('camera')}
                className={`min-h-[36px] px-3.5 py-1.5 rounded-lg text-xs font-semibold flex items-center gap-1.5 transition-colors whitespace-nowrap cursor-pointer ${
                  inputMode === 'camera'
                    ? 'bg-white dark:bg-[#1C2331] text-slate-900 dark:text-white shadow-xs'
                    : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200'
                }`}
              >
                <Video className="w-3.5 h-3.5" />
                <span>{t.scanner.modeCamera}</span>
              </button>
              <button
                type="button"
                onClick={() => setInputMode('gallery')}
                className={`min-h-[36px] px-3.5 py-1.5 rounded-lg text-xs font-semibold flex items-center gap-1.5 transition-colors whitespace-nowrap cursor-pointer ${
                  inputMode === 'gallery'
                    ? 'bg-white dark:bg-[#1C2331] text-slate-900 dark:text-white shadow-xs'
                    : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200'
                }`}
              >
                <ImageIcon className="w-3.5 h-3.5" />
                <span>{t.scanner.modeGallery}</span>
              </button>
            </div>

            <span className="px-2.5 py-1 rounded-lg bg-blue-600 text-white text-xs font-bold tabular-nums">
              {cs.shotLabel} {activeShot.id} / {APP_CONFIG.CORNER_SHOT_COUNT}
            </span>
          </div>

          {/* Isometric 3-Face Viewfinder kept strictly LTR so Left/Right match physical cube */}
          <div
            dir="ltr"
            className="relative aspect-square max-h-[470px] w-full mx-auto rounded-2xl overflow-hidden bg-slate-950 border border-slate-800 flex items-center justify-center"
          >
            {inputMode === 'camera' ? (
              <>
                <video
                  ref={videoRef}
                  playsInline
                  muted
                  className={`w-full h-full object-cover ${cameraActive ? 'opacity-100' : 'opacity-0'}`}
                />
                {!cameraActive && (
                  <div className="absolute inset-0 flex flex-col items-center justify-center p-6 text-center space-y-4">
                    <div className="w-14 h-14 rounded-2xl bg-slate-900 border border-slate-800 flex items-center justify-center text-slate-400">
                      <VideoOff className="w-7 h-7" />
                    </div>
                    <p className="text-sm text-slate-300 max-w-sm leading-relaxed">
                      {cameraError ? t.scanner.cameraUnavailable : t.scanner.enableCamera}
                    </p>
                    <button
                      type="button"
                      onClick={startCamera}
                      className="min-h-[42px] px-4 py-2 rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-sm font-semibold flex items-center gap-2 cursor-pointer"
                    >
                      <Camera className="w-4 h-4" />
                      <span>{t.scanner.enableCamera}</span>
                    </button>
                  </div>
                )}
              </>
            ) : (
              <div className="w-full h-full flex flex-col items-center justify-center relative">
                {galleryPreviewUrl ? (
                  <img
                    src={galleryPreviewUrl}
                    alt={`${cs.shotLabel} ${activeShot.id}`}
                    className="w-full h-full object-cover"
                  />
                ) : (
                  <div className="flex flex-col items-center justify-center p-6 text-center space-y-3">
                    <CornerShotWatermark
                      topFace={activeShot.topFace}
                      leftFace={activeShot.leftFace}
                      rightFace={activeShot.rightFace}
                      motion={activeShot.motion}
                      size={112}
                    />
                    <p className="text-sm font-medium text-slate-200 max-w-xs">
                      {cs.shotHints[activeShotIdx]}
                    </p>
                    <p className="text-xs text-slate-400 max-w-xs">
                      {t.scanner.galleryHint}
                    </p>
                  </div>
                )}
              </div>
            )}

            {/* Exact Isometric 3-Face Wireframe Overlay + Live 27-Cell CIELAB Preview */}
            <svg
              viewBox={`0 0 ${SVG_SIZE} ${SVG_SIZE}`}
              className="pointer-events-none absolute inset-0 w-full h-full"
              aria-hidden="true"
            >
              {/* Subtle translucent face tint guides */}
              <polygon
                points={`${PT_TOP.x},${PT_TOP.y} ${PT_RIGHT.x},${PT_RIGHT.y} ${PT_O.x},${PT_O.y} ${PT_LEFT.x},${PT_LEFT.y}`}
                fill={APP_CONFIG.COLORS[activeShot.topFace].hex}
                fillOpacity="0.14"
                stroke={allThreeAligned ? '#22C55E' : '#FFFFFF'}
                strokeWidth="2.8"
                strokeLinejoin="round"
              />
              <polygon
                points={`${PT_LEFT.x},${PT_LEFT.y} ${PT_O.x},${PT_O.y} ${PT_BOT.x},${PT_BOT.y} ${PT_BL.x},${PT_BL.y}`}
                fill={APP_CONFIG.COLORS[activeShot.leftFace].hex}
                fillOpacity="0.14"
                stroke={allThreeAligned ? '#22C55E' : '#FFFFFF'}
                strokeWidth="2.8"
                strokeLinejoin="round"
              />
              <polygon
                points={`${PT_O.x},${PT_O.y} ${PT_RIGHT.x},${PT_RIGHT.y} ${PT_BR.x},${PT_BR.y} ${PT_BOT.x},${PT_BOT.y}`}
                fill={APP_CONFIG.COLORS[activeShot.rightFace].hex}
                fillOpacity="0.14"
                stroke={allThreeAligned ? '#22C55E' : '#FFFFFF'}
                strokeWidth="2.8"
                strokeLinejoin="round"
              />

              {/* 3x3 internal grid lines on all 3 faces */}
              {[...TOP_GRID_LINES, ...LEFT_GRID_LINES, ...RIGHT_GRID_LINES].map((ln, idx) => (
                <line
                  key={idx}
                  x1={ln.x1}
                  y1={ln.y1}
                  x2={ln.x2}
                  y2={ln.y2}
                  stroke="#FFFFFF"
                  strokeOpacity="0.78"
                  strokeWidth="1.5"
                />
              ))}

              {/* Central Y-edge emphasis */}
              <line x1={PT_O.x} y1={PT_O.y} x2={PT_LEFT.x} y2={PT_LEFT.y} stroke={allThreeAligned ? '#22C55E' : '#38BDF8'} strokeWidth="3.2" strokeLinecap="round" />
              <line x1={PT_O.x} y1={PT_O.y} x2={PT_RIGHT.x} y2={PT_RIGHT.y} stroke={allThreeAligned ? '#22C55E' : '#38BDF8'} strokeWidth="3.2" strokeLinecap="round" />
              <line x1={PT_O.x} y1={PT_O.y} x2={PT_BOT.x} y2={PT_BOT.y} stroke={allThreeAligned ? '#22C55E' : '#38BDF8'} strokeWidth="3.2" strokeLinecap="round" />

              {/* Live / Stored 27 Sticker Sampling Dots */}
              {stickerDots.map((dot) => (
                <g key={dot.key}>
                  <circle
                    cx={dot.x}
                    cy={dot.y}
                    r={dot.isCenter ? 10 : 6.5}
                    fill={dot.hex}
                    stroke={dot.isCenter ? (dot.aligned ? '#22C55E' : '#FACC15') : '#FFFFFF'}
                    strokeWidth={dot.isCenter ? 2.6 : 1.8}
                  />
                </g>
              ))}
            </svg>

            {/* 3 Face Target Badges positioned around the isometric hexagon */}
            <div className="pointer-events-none absolute top-2.5 inset-x-0 flex justify-center">
              <div className="px-2.5 py-1 rounded-lg bg-slate-950/85 border border-white/25 text-white text-[11px] font-bold flex items-center gap-1.5">
                <span
                  className="w-3 h-3 rounded-xs border border-white/70"
                  style={{ backgroundColor: APP_CONFIG.COLORS[activeShot.topFace].hex }}
                />
                <span>{cs.topRole}: {t.colorNames[activeShot.topFace]}</span>
              </div>
            </div>

            <div className="pointer-events-none absolute bottom-2.5 left-2.5">
              <div className="px-2.5 py-1 rounded-lg bg-slate-950/85 border border-white/25 text-white text-[11px] font-bold flex items-center gap-1.5">
                <span
                  className="w-3 h-3 rounded-xs border border-white/70"
                  style={{ backgroundColor: APP_CONFIG.COLORS[activeShot.leftFace].hex }}
                />
                <span>{cs.leftRole}: {t.colorNames[activeShot.leftFace]}</span>
              </div>
            </div>

            <div className="pointer-events-none absolute bottom-2.5 right-2.5">
              <div className="px-2.5 py-1 rounded-lg bg-slate-950/85 border border-white/25 text-white text-[11px] font-bold flex items-center gap-1.5">
                <span
                  className="w-3 h-3 rounded-xs border border-white/70"
                  style={{ backgroundColor: APP_CONFIG.COLORS[activeShot.rightFace].hex }}
                />
                <span>{cs.rightRole}: {t.colorNames[activeShot.rightFace]}</span>
              </div>
            </div>

            {/* Alignment Status Indicator */}
            {allThreeAligned && (
              <div className="pointer-events-none absolute top-2.5 right-2.5 px-2.5 py-1 rounded-lg bg-emerald-600/95 text-white text-[11px] font-bold flex items-center gap-1 shadow-md">
                <CheckCircle2 className="w-3.5 h-3.5" />
                <span>{cs.centersMatched}</span>
              </div>
            )}
          </div>

          {/* Primary Capture / Upload Controls */}
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
            {inputMode === 'camera' ? (
              <button
                type="button"
                disabled={!cameraActive}
                onClick={handleCaptureCameraFrame}
                className="sm:col-span-2 min-h-[46px] px-4 py-2.5 rounded-xl bg-blue-600 hover:bg-blue-700 disabled:bg-slate-300 dark:disabled:bg-slate-800 disabled:text-slate-500 text-white text-sm font-semibold flex items-center justify-center gap-2 transition-colors cursor-pointer disabled:cursor-not-allowed"
              >
                <Camera className="w-4 h-4" />
                <span>{cs.captureShotBtn} ({activeShot.id}/5)</span>
              </button>
            ) : (
              <>
                <button
                  type="button"
                  onClick={() => singleFileInputRef.current?.click()}
                  className="min-h-[46px] px-4 py-2.5 rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-sm font-semibold flex items-center justify-center gap-2 transition-colors cursor-pointer"
                >
                  <Upload className="w-4 h-4" />
                  <span>{cs.importOneShot}</span>
                </button>
                <button
                  type="button"
                  onClick={() => batchFileInputRef.current?.click()}
                  className="min-h-[46px] px-4 py-2.5 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-[#1C2331] hover:bg-slate-50 dark:hover:bg-slate-800 text-slate-800 dark:text-slate-100 text-sm font-semibold flex items-center justify-center gap-2 transition-colors cursor-pointer"
                >
                  <ImageIcon className="w-4 h-4" />
                  <span>{cs.importFiveShots}</span>
                </button>
              </>
            )}

            <button
              type="button"
              onClick={() => {
                onSimulateCornerShot(activeShotIdx);
                advanceToNextUncaptured(activeShotIdx);
              }}
              className="min-h-[46px] px-4 py-2.5 rounded-xl border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-800 dark:text-slate-200 text-sm font-medium flex items-center justify-center gap-2 transition-colors cursor-pointer"
            >
              <Sparkles className="w-4 h-4 text-amber-500" />
              <span>{cs.simulateShot}</span>
            </button>
          </div>

          <input
            ref={singleFileInputRef}
            type="file"
            accept="image/*"
            onChange={handleSingleFileSelect}
            className="hidden"
          />
          <input
            ref={batchFileInputRef}
            type="file"
            accept="image/*"
            multiple
            onChange={handleBatchFilesSelect}
            className="hidden"
          />
        </div>

        {/* Right: Hand-Rotation Coaching Card + 6-Face Multi-View Coverage Tracker */}
        <div className="lg:col-span-5 space-y-5">
          {/* Coaching Card */}
          <div className="bg-white dark:bg-[#131822] border border-slate-200 dark:border-slate-800 rounded-2xl p-5 space-y-4">
            <div className="flex items-center gap-3.5">
              <div className="shrink-0 p-1.5 rounded-xl bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-800">
                <CornerShotWatermark
                  topFace={activeShot.topFace}
                  leftFace={activeShot.leftFace}
                  rightFace={activeShot.rightFace}
                  motion={activeShot.motion}
                  size={78}
                />
              </div>
              <div className="space-y-1.5 min-w-0">
                <span className="inline-block px-2.5 py-1 rounded-md bg-blue-600 text-white text-[11px] font-bold">
                  {cs.motions[activeShot.motion]}
                </span>
                <p className="text-sm font-bold text-slate-900 dark:text-white">
                  {cs.shotLabel} {activeShot.id} / 5
                </p>
                <p className="text-xs text-slate-600 dark:text-slate-400 leading-relaxed">
                  {cs.shotHints[activeShotIdx]}
                </p>
              </div>
            </div>

            {/* 3 Target Face Swatches */}
            <div className="grid grid-cols-3 gap-2 pt-3 border-t border-slate-100 dark:border-slate-800">
              {[
                { roleLabel: cs.topRole, face: activeShot.topFace, ok: topCenterAligned },
                { roleLabel: cs.leftRole, face: activeShot.leftFace, ok: leftCenterAligned },
                { roleLabel: cs.rightRole, face: activeShot.rightFace, ok: rightCenterAligned },
              ].map((item) => (
                <div
                  key={item.roleLabel}
                  className={`p-2 rounded-xl border flex flex-col items-center gap-1 text-center ${
                    item.ok
                      ? 'border-emerald-400 bg-emerald-50/70 dark:bg-emerald-950/30'
                      : 'border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-900/50'
                  }`}
                >
                  <span className="text-[10px] font-semibold text-slate-500 dark:text-slate-400 uppercase tracking-wide">
                    {item.roleLabel}
                  </span>
                  <span
                    className="w-6 h-6 rounded-md border border-slate-400/50 shadow-xs"
                    style={{ backgroundColor: APP_CONFIG.COLORS[item.face].hex }}
                  />
                  <span className="text-xs font-bold text-slate-800 dark:text-slate-100">
                    {t.colorNames[item.face]}
                  </span>
                </div>
              ))}
            </div>
          </div>

          {/* 6-Face Multi-View Redundancy Coverage Tracker */}
          <div className="bg-white dark:bg-[#131822] border border-slate-200 dark:border-slate-800 rounded-2xl p-5 space-y-4">
            <div className="flex items-center justify-between gap-2">
              <h2 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
                {cs.coverageTitle}
              </h2>
              {capturedCount > 0 && (
                <span className="text-xs font-mono font-semibold text-emerald-600 dark:text-emerald-400 tabular-nums">
                  {cs.consensusLabel}: {consensusRate}%
                </span>
              )}
            </div>

            <div className="grid grid-cols-3 gap-2">
              {APP_CONFIG.FACE_ORDER.map((face) => {
                const views = faceObservationCounts[face] ?? 0;
                return (
                  <div
                    key={face}
                    className={`p-2.5 rounded-xl border flex items-center justify-between gap-2 ${
                      views >= 2
                        ? 'border-emerald-300 dark:border-emerald-800/70 bg-emerald-50/50 dark:bg-emerald-950/20'
                        : views === 1
                          ? 'border-blue-200 dark:border-blue-800/60 bg-blue-50/40 dark:bg-blue-950/20'
                          : 'border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-900/40'
                    }`}
                  >
                    <div className="flex items-center gap-2 min-w-0">
                      <span
                        className="w-4 h-4 rounded-xs border border-slate-400/60 shrink-0"
                        style={{ backgroundColor: APP_CONFIG.COLORS[face].hex }}
                      />
                      <span className="text-xs font-semibold text-slate-800 dark:text-slate-200 truncate">
                        {t.colorNames[face]}
                      </span>
                    </div>
                    <span
                      className={`text-xs font-mono font-bold tabular-nums ${
                        views >= 2
                          ? 'text-emerald-600 dark:text-emerald-400'
                          : views === 1
                            ? 'text-blue-600 dark:text-blue-400'
                            : 'text-slate-400'
                      }`}
                    >
                      {views}×
                    </span>
                  </div>
                );
              })}
            </div>

            {allFiveReady && (
              <div className="p-3.5 rounded-xl bg-emerald-50 dark:bg-emerald-950/35 border border-emerald-200 dark:border-emerald-800/60 flex items-start gap-2.5">
                <CheckCircle2 className="w-4 h-4 text-emerald-600 dark:text-emerald-400 shrink-0 mt-0.5" />
                <p className="text-xs font-medium text-emerald-800 dark:text-emerald-300 leading-relaxed">
                  {cs.allFiveCaptured}
                </p>
              </div>
            )}

            <button
              type="button"
              onClick={onReconstructAndValidate}
              className={`w-full min-h-[46px] px-4 py-2.5 rounded-xl text-sm font-semibold flex items-center justify-center gap-2 transition-colors cursor-pointer ${
                allFiveReady
                  ? 'bg-emerald-600 hover:bg-emerald-700 text-white'
                  : 'bg-slate-900 dark:bg-slate-100 hover:opacity-90 text-white dark:text-slate-900'
              }`}
            >
              <Layers className="w-4 h-4" />
              <span>{cs.reconstructCta} ({capturedCount}/5)</span>
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
