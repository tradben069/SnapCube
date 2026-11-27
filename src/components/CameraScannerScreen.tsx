import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  Camera,
  Check,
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
  detectFaceFromImageSource,
  FaceDetectionResult,
} from '../engine/colorDetector';
import { Language, TRANSLATIONS } from '../i18n/translations';

interface CameraScannerScreenProps {
  lang: Language;
  facelets: FaceCode[];
  capturedFaces: Record<FaceCode, boolean>;
  onFaceCaptured: (face: FaceCode, cells: FaceCode[]) => void;
  onLaunchDemo: () => void;
  onGoToValidation: () => void;
  onSimulateFace: (face: FaceCode) => void;
}

export const CameraScannerScreen: React.FC<CameraScannerScreenProps> = ({
  lang,
  facelets,
  capturedFaces,
  onFaceCaptured,
  onLaunchDemo,
  onGoToValidation,
  onSimulateFace,
}) => {
  const t = TRANSLATIONS[lang];
  const [inputMode, setInputMode] = useState<'camera' | 'gallery'>('camera');
  const [activeFaceIndex, setActiveFaceIndex] = useState<number>(0);
  const [cameraActive, setCameraActive] = useState(false);
  const [cameraError, setCameraError] = useState(false);
  const [livePreview, setLivePreview] = useState<FaceDetectionResult | null>(null);
  const [galleryPreviewUrl, setGalleryPreviewUrl] = useState<string | null>(null);

  const videoRef = useRef<HTMLVideoElement | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const workCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const singleFileInputRef = useRef<HTMLInputElement | null>(null);
  const batchFileInputRef = useRef<HTMLInputElement | null>(null);

  const activeFace = APP_CONFIG.FACE_ORDER[activeFaceIndex];
  const activeColorRef = APP_CONFIG.COLORS[activeFace];
  const capturedCount = APP_CONFIG.FACE_ORDER.filter((f) => capturedFaces[f]).length;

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

  // Live CIELAB sampling loop over the 3x3 grid while camera is streaming
  useEffect(() => {
    if (!cameraActive || inputMode !== 'camera') return;
    if (!workCanvasRef.current) {
      workCanvasRef.current = document.createElement('canvas');
    }

    const timer = window.setInterval(() => {
      if (!videoRef.current || !workCanvasRef.current) return;
      const result = detectFaceFromImageSource(videoRef.current, workCanvasRef.current);
      if (result) {
        setLivePreview(result);
      }
    }, APP_CONFIG.CAPTURE.LIVE_PREVIEW_INTERVAL_MS);

    return () => window.clearInterval(timer);
  }, [cameraActive, inputMode]);

  const advanceToNextUncaptured = (justCapturedFace: FaceCode) => {
    const nextIdx = APP_CONFIG.FACE_ORDER.findIndex(
      (f, idx) => idx > activeFaceIndex && !capturedFaces[f]
    );
    if (nextIdx !== -1) {
      setActiveFaceIndex(nextIdx);
      return;
    }
    const anyRemaining = APP_CONFIG.FACE_ORDER.findIndex(
      (f) => f !== justCapturedFace && !capturedFaces[f]
    );
    if (anyRemaining !== -1) {
      setActiveFaceIndex(anyRemaining);
    }
  };

  const handleCaptureCameraFrame = () => {
    if (!videoRef.current) return;
    if (!workCanvasRef.current) {
      workCanvasRef.current = document.createElement('canvas');
    }
    const result = detectFaceFromImageSource(videoRef.current, workCanvasRef.current);
    if (!result) return;
    const cells = [...result.cells];
    // Lock center sticker to the target face identity for ergonomic guidance
    cells[APP_CONFIG.CENTER_INDEX_IN_FACE] = activeFace;
    onFaceCaptured(activeFace, cells);
    advanceToNextUncaptured(activeFace);
  };

  const processImageFile = (file: File, targetFace: FaceCode, showPreview: boolean) => {
    const reader = new FileReader();
    reader.onload = () => {
      const url = String(reader.result);
      if (showPreview) {
        setGalleryPreviewUrl(url);
      }
      const img = new Image();
      img.onload = () => {
        if (!workCanvasRef.current) {
          workCanvasRef.current = document.createElement('canvas');
        }
        const result = detectFaceFromImageSource(img, workCanvasRef.current, 0.82);
        if (result) {
          setLivePreview(result);
          const cells = [...result.cells];
          cells[APP_CONFIG.CENTER_INDEX_IN_FACE] = targetFace;
          onFaceCaptured(targetFace, cells);
          if (showPreview) {
            advanceToNextUncaptured(targetFace);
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
    processImageFile(file, activeFace, true);
    e.target.value = '';
  };

  const handleBatchFilesSelect = (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = Array.from(e.target.files ?? []).slice(0, APP_CONFIG.FACE_COUNT);
    files.forEach((file, idx) => {
      const targetFace = APP_CONFIG.FACE_ORDER[idx];
      processImageFile(file, targetFace, idx === files.length - 1);
    });
    e.target.value = '';
  };

  const currentFaceStartIdx = activeFaceIndex * APP_CONFIG.FACELETS_PER_FACE;
  const storedCells = facelets.slice(
    currentFaceStartIdx,
    currentFaceStartIdx + APP_CONFIG.FACELETS_PER_FACE
  );

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-6">
      {/* Top Hero Strip with Instant Demo CTA */}
      <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-4 pb-6 border-b border-slate-200 dark:border-slate-800">
        <div className="space-y-1.5 max-w-2xl">
          <div className="flex items-center gap-2 text-xs font-medium text-slate-500 dark:text-slate-400">
            <span>01. {t.nav.scanner}</span>
            <span aria-hidden="true">·</span>
            <span className="tabular-nums">
              {capturedCount} / {APP_CONFIG.FACE_COUNT} {t.scanner.faceProgress.toLowerCase()}
            </span>
          </div>
          <h1 className="text-2xl sm:text-3xl font-bold tracking-tight text-slate-900 dark:text-slate-50">
            {t.scanner.title}
          </h1>
          <p className="text-sm text-slate-600 dark:text-slate-400 leading-relaxed">
            {t.scanner.subtitle}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-3 shrink-0">
          <button
            type="button"
            onClick={onLaunchDemo}
            className="min-h-[44px] px-5 py-2.5 rounded-xl bg-blue-600 hover:bg-blue-700 active:scale-[0.99] text-white font-semibold text-sm flex items-center gap-2 transition-all whitespace-nowrap shrink-0 cursor-pointer"
          >
            <Shuffle className="w-4 h-4" />
            <span>{t.actions.demoModeLong}</span>
          </button>
          <button
            type="button"
            onClick={onGoToValidation}
            className="min-h-[44px] px-4 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-[#131822] hover:bg-slate-50 dark:hover:bg-slate-800/80 text-slate-800 dark:text-slate-100 font-medium text-sm flex items-center gap-2 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            <Layers className="w-4 h-4" />
            <span>{t.scanner.skipToValidation}</span>
          </button>
        </div>
      </div>

      {/* Main 2-Column Responsive Workspace */}
      <div className="mt-6 grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Left: Viewfinder / Gallery Capture Canvas */}
        <div className="lg:col-span-7 bg-white dark:bg-[#131822] border border-slate-200 dark:border-slate-800 rounded-2xl p-4 sm:p-5">
          {/* Segmented Mode Control */}
          <div className="flex flex-wrap items-center justify-between gap-3 mb-4">
            <div className="inline-flex p-1 rounded-xl bg-slate-100 dark:bg-slate-900 border border-slate-200/70 dark:border-slate-800">
              <button
                type="button"
                onClick={() => setInputMode('camera')}
                className={`min-h-[38px] px-3.5 py-1.5 rounded-lg text-xs font-semibold flex items-center gap-2 transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                  inputMode === 'camera'
                    ? 'bg-white dark:bg-[#1D2433] text-slate-900 dark:text-white shadow-sm'
                    : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200'
                }`}
              >
                <Video className="w-3.5 h-3.5" />
                <span>{t.scanner.modeCamera}</span>
              </button>
              <button
                type="button"
                onClick={() => setInputMode('gallery')}
                className={`min-h-[38px] px-3.5 py-1.5 rounded-lg text-xs font-semibold flex items-center gap-2 transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                  inputMode === 'gallery'
                    ? 'bg-white dark:bg-[#1D2433] text-slate-900 dark:text-white shadow-sm'
                    : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200'
                }`}
              >
                <ImageIcon className="w-3.5 h-3.5" />
                <span>{t.scanner.modeGallery}</span>
              </button>
            </div>

            <div className="flex items-center gap-2 text-xs text-slate-600 dark:text-slate-300 font-medium">
              <span
                className="w-3.5 h-3.5 rounded-sm border border-slate-400/50 shrink-0"
                style={{ backgroundColor: activeColorRef.hex }}
              />
              <span>
                {lang === 'fr' ? activeColorRef.faceNameFr : activeColorRef.faceNameEn}
              </span>
              <span aria-hidden="true" className="text-slate-400">
                ·
              </span>
              <span className="text-slate-500 dark:text-slate-400">
                {lang === 'fr' ? activeColorRef.scanHintFr : activeColorRef.scanHintEn}
              </span>
            </div>
          </div>

          {/* Square Capture Viewport */}
          <div className="relative aspect-square max-h-[430px] mx-auto rounded-2xl overflow-hidden bg-slate-950 border border-slate-800 flex items-center justify-center">
            {inputMode === 'camera' ? (
              <>
                <video
                  ref={videoRef}
                  playsInline
                  muted
                  className={`w-full h-full object-cover ${cameraActive ? 'opacity-100' : 'opacity-0'}`}
                />

                {/* 3x3 Viewfinder Overlay Grid */}
                {cameraActive && (
                  <div className="absolute inset-0 flex items-center justify-center pointer-events-none">
                    <div
                      className="grid grid-cols-3 grid-rows-3 border-2 border-white/90 rounded-lg overflow-hidden shadow-[0_0_0_9999px_rgba(0,0,0,0.42)]"
                      style={{
                        width: `${APP_CONFIG.CAPTURE.GRID_OVERLAY_FRACTION * 100}%`,
                        height: `${APP_CONFIG.CAPTURE.GRID_OVERLAY_FRACTION * 100}%`,
                      }}
                    >
                      {Array.from({ length: 9 }).map((_, idx) => {
                        const liveCode = livePreview?.cells[idx];
                        const isCenter = idx === APP_CONFIG.CENTER_INDEX_IN_FACE;
                        const swatchColor = isCenter
                          ? activeColorRef.hex
                          : liveCode
                            ? APP_CONFIG.COLORS[liveCode].hex
                            : 'transparent';
                        return (
                          <div
                            key={idx}
                            className="border border-white/50 flex items-center justify-center relative"
                          >
                            <div
                              className="w-6 h-6 rounded-md border-2 border-white/90 shadow-sm"
                              style={{ backgroundColor: swatchColor }}
                            />
                          </div>
                        );
                      })}
                    </div>
                  </div>
                )}

                {!cameraActive && (
                  <div className="absolute inset-0 flex flex-col items-center justify-center p-6 text-center space-y-4">
                    <div className="w-12 h-12 rounded-2xl bg-slate-800/90 text-slate-300 flex items-center justify-center">
                      <VideoOff className="w-6 h-6" />
                    </div>
                    <p className="text-sm text-slate-300 max-w-sm leading-relaxed">
                      {t.scanner.cameraUnavailable}
                    </p>
                    <div className="flex flex-wrap items-center justify-center gap-2.5">
                      {!cameraError ? null : (
                        <button
                          type="button"
                          onClick={startCamera}
                          className="min-h-[40px] px-4 py-2 rounded-xl bg-slate-800 hover:bg-slate-700 text-white text-xs font-semibold cursor-pointer"
                        >
                          {t.scanner.enableCamera}
                        </button>
                      )}
                      <button
                        type="button"
                        onClick={() => setInputMode('gallery')}
                        className="min-h-[40px] px-4 py-2 rounded-xl bg-white text-slate-900 hover:bg-slate-100 text-xs font-semibold cursor-pointer"
                      >
                        {t.scanner.modeGallery}
                      </button>
                    </div>
                  </div>
                )}
              </>
            ) : (
              <div className="w-full h-full flex flex-col items-center justify-center p-6 text-center relative">
                {galleryPreviewUrl ? (
                  <img
                    src={galleryPreviewUrl}
                    alt={activeFace}
                    className="w-full h-full object-contain opacity-90"
                  />
                ) : (
                  <div className="space-y-4 max-w-sm">
                    <div className="w-12 h-12 rounded-2xl bg-slate-800 text-blue-400 mx-auto flex items-center justify-center">
                      <Upload className="w-6 h-6" />
                    </div>
                    <div className="space-y-1">
                      <p className="text-sm font-semibold text-white">
                        {t.scanner.galleryPrompt}{' '}
                        {lang === 'fr' ? activeColorRef.faceNameFr : activeColorRef.faceNameEn}
                      </p>
                      <p className="text-xs text-slate-400 leading-relaxed">
                        {t.scanner.galleryHint}
                      </p>
                    </div>
                  </div>
                )}
              </div>
            )}
          </div>

          {/* Ergonomic Bottom Action Row */}
          <div className="mt-4 flex flex-wrap items-center justify-between gap-3">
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

            {inputMode === 'camera' ? (
              <button
                type="button"
                disabled={!cameraActive}
                onClick={handleCaptureCameraFrame}
                className="flex-1 min-h-[46px] px-5 py-2.5 rounded-xl bg-blue-600 hover:bg-blue-700 disabled:opacity-45 disabled:cursor-not-allowed text-white font-semibold text-sm flex items-center justify-center gap-2 transition-colors whitespace-nowrap cursor-pointer"
              >
                <Camera className="w-4 h-4" />
                <span>{t.actions.captureFace}</span>
              </button>
            ) : (
              <div className="flex-1 flex flex-wrap gap-2.5">
                <button
                  type="button"
                  onClick={() => singleFileInputRef.current?.click()}
                  className="flex-1 min-h-[46px] px-4 py-2.5 rounded-xl bg-blue-600 hover:bg-blue-700 text-white font-semibold text-sm flex items-center justify-center gap-2 transition-colors whitespace-nowrap cursor-pointer"
                >
                  <ImageIcon className="w-4 h-4" />
                  <span>{t.actions.importGallery}</span>
                </button>
                <button
                  type="button"
                  onClick={() => batchFileInputRef.current?.click()}
                  className="min-h-[46px] px-4 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 hover:bg-slate-50 dark:hover:bg-slate-800 text-slate-800 dark:text-slate-100 font-medium text-sm flex items-center justify-center gap-2 transition-colors whitespace-nowrap cursor-pointer"
                >
                  <Upload className="w-4 h-4" />
                  <span>{t.actions.importBatch}</span>
                </button>
              </div>
            )}

            <button
              type="button"
              onClick={() => {
                onSimulateFace(activeFace);
                advanceToNextUncaptured(activeFace);
              }}
              className="min-h-[46px] px-4 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-700 dark:text-slate-200 font-medium text-sm flex items-center gap-2 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              <Sparkles className="w-4 h-4 text-blue-600 dark:text-blue-400" />
              <span>{t.actions.simulateFace}</span>
            </button>
          </div>
        </div>

        {/* Right: 6-Face Capture Sequence & Live CIELAB Readout */}
        <div className="lg:col-span-5 space-y-5">
          {/* 6-Face Selector Grid */}
          <div className="bg-white dark:bg-[#131822] border border-slate-200 dark:border-slate-800 rounded-2xl p-5">
            <div className="flex items-center justify-between mb-4">
              <h2 className="text-base font-semibold text-slate-900 dark:text-slate-100">
                {t.scanner.faceProgress}
              </h2>
              <span className="font-mono text-xs font-semibold tabular-nums text-blue-600 dark:text-blue-400">
                {capturedCount} / 6
              </span>
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-2 gap-2.5">
              {APP_CONFIG.FACE_ORDER.map((faceCode, idx) => {
                const ref = APP_CONFIG.COLORS[faceCode];
                const isSelected = idx === activeFaceIndex;
                const isDone = capturedFaces[faceCode];
                const slice = facelets.slice(idx * 9, idx * 9 + 9);

                return (
                  <button
                    key={faceCode}
                    type="button"
                    onClick={() => setActiveFaceIndex(idx)}
                    className={`p-3 rounded-xl border text-left transition-all flex items-center gap-3 cursor-pointer ${
                      isSelected
                        ? 'border-blue-600 bg-blue-50/60 dark:bg-blue-950/30'
                        : 'border-slate-200 dark:border-slate-800 hover:border-slate-300 dark:hover:border-slate-700 bg-transparent'
                    }`}
                  >
                    {/* Mini 3x3 face thumbnail */}
                    <div className="grid grid-cols-3 gap-0.5 w-10 h-10 p-1 rounded-md bg-slate-900 shrink-0">
                      {slice.map((c, i) => (
                        <span
                          key={i}
                          className="rounded-[2px]"
                          style={{ backgroundColor: APP_CONFIG.COLORS[c].hex }}
                        />
                      ))}
                    </div>

                    <div className="min-w-0 flex-1">
                      <div className="flex items-center justify-between gap-1">
                        <span className="text-xs font-semibold text-slate-900 dark:text-slate-100 truncate">
                          {lang === 'fr' ? ref.faceNameFr : ref.faceNameEn}
                        </span>
                        {isDone && (
                          <Check className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400 shrink-0" />
                        )}
                      </div>
                      <p className="text-[11px] text-slate-500 dark:text-slate-400 truncate mt-0.5">
                        {lang === 'fr' ? ref.labelFr : ref.labelEn}
                      </p>
                    </div>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Current Face 3x3 CIELAB Readout */}
          <div className="bg-white dark:bg-[#131822] border border-slate-200 dark:border-slate-800 rounded-2xl p-5">
            <div className="flex items-center justify-between mb-3">
              <h3 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
                {t.scanner.livePreviewLabel}
              </h3>
              {livePreview && (
                <span className="font-mono text-xs tabular-nums text-slate-500 dark:text-slate-400">
                  {t.scanner.deltaEConfidence}: {livePreview.averageDeltaE.toFixed(1)}
                </span>
              )}
            </div>

            <div className="flex items-center gap-5">
              <div className="grid grid-cols-3 gap-1.5 w-28 h-28 p-2 rounded-xl bg-slate-900 shrink-0">
                {(livePreview?.cells ?? storedCells).map((code, i) => {
                  const displayCode =
                    i === APP_CONFIG.CENTER_INDEX_IN_FACE ? activeFace : code;
                  return (
                    <div
                      key={i}
                      className="rounded-sm border border-black/15"
                      style={{ backgroundColor: APP_CONFIG.COLORS[displayCode].hex }}
                    />
                  );
                })}
              </div>

              <div className="space-y-2 text-xs text-slate-600 dark:text-slate-400">
                <p className="leading-relaxed">
                  {capturedCount === APP_CONFIG.FACE_COUNT
                    ? t.scanner.allCaptured
                    : lang === 'fr'
                      ? activeColorRef.scanHintFr
                      : activeColorRef.scanHintEn}
                </p>
                {capturedCount === APP_CONFIG.FACE_COUNT && (
                  <button
                    type="button"
                    onClick={onGoToValidation}
                    className="min-h-[40px] px-4 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white font-semibold text-xs transition-colors cursor-pointer"
                  >
                    {t.actions.validateState}
                  </button>
                )}
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
