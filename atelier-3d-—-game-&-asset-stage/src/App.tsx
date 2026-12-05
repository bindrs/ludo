import { useEffect, useRef, useState, type ChangeEvent, type DragEvent } from 'react';
import {
  Camera,
  ChevronDown,
  ChevronUp,
  FolderUp,
  Pause,
  Play,
  RotateCcw,
  Trash2,
  Volume2,
  VolumeX,
} from 'lucide-react';
import {
  GameStageController,
  type CameraPreset,
  type EngineSnapshot,
} from './engine/gameShell';
import type { StagedAsset } from './engine/assetRegistry';
import { soundFX } from './engine/audio';

const INITIAL_SNAPSHOT: EngineSnapshot = {
  mode: 'title',
  activeAssetName: 'Aether Sentinel (Procedural)',
  activeAssetKind: 'procedural',
  clipNames: [],
  activeClipIndex: 0,
  isSoftwareGl: false,
};

export default function App() {
  const canvasMountRef = useRef<HTMLDivElement | null>(null);
  const controllerRef = useRef<GameStageController | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const [snapshot, setSnapshot] = useState<EngineSnapshot>(INITIAL_SNAPSHOT);
  const [stagedAssets, setStagedAssets] = useState<StagedAsset[]>([]);
  const [activeAssetId, setActiveAssetId] = useState<string | null>(null);
  const [dockCollapsed, setDockCollapsed] = useState(false);
  const [muted, setMuted] = useState(false);
  const [cameraPreset, setCameraPreset] = useState<CameraPreset>('hero');
  const [dragOver, setDragOver] = useState(false);
  const [uploadError, setUploadError] = useState<string | null>(null);

  useEffect(() => {
    const mount = canvasMountRef.current;
    if (!mount) return;

    const controller = new GameStageController(mount, (nextSnap) => {
      setSnapshot(nextSnap);
    });
    controllerRef.current = controller;

    return () => {
      controller.dispose();
      controllerRef.current = null;
    };
  }, []);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (
        e.target instanceof HTMLInputElement ||
        e.target instanceof HTMLTextAreaElement
      ) {
        return;
      }
      if (e.key === 'h' || e.key === 'H') {
        setDockCollapsed((prev) => !prev);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, []);

  const ingestFiles = async (files: FileList | File[]) => {
    const controller = controllerRef.current;
    if (!controller) return;
    setUploadError(null);

    const list = Array.from(files);
    for (const file of list) {
      try {
        const asset = await controller.assets.loadFromFile(file);
        setStagedAssets(controller.assets.getAll());
        if (
          asset.kind === 'model' ||
          asset.kind === 'texture' ||
          asset.kind === 'environment'
        ) {
          controller.activateStagedAsset(asset);
          if (asset.kind === 'model') {
            setActiveAssetId(asset.id);
          }
        } else if (asset.kind === 'audio' && asset.audioBufferUrl) {
          soundFX.playAssetLoaded();
        }
      } catch (err) {
        setUploadError(
          err instanceof Error ? err.message : 'Failed to load asset',
        );
      }
    }
  };

  const handleFileChange = (e: ChangeEvent<HTMLInputElement>) => {
    if (e.target.files && e.target.files.length > 0) {
      void ingestFiles(e.target.files);
      e.target.value = '';
    }
  };

  const handleDrop = (e: DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    setDragOver(false);
    if (e.dataTransfer.files && e.dataTransfer.files.length > 0) {
      void ingestFiles(e.dataTransfer.files);
    }
  };

  const handleSelectAsset = (asset: StagedAsset) => {
    const controller = controllerRef.current;
    if (!controller) return;
    soundFX.playClick();
    controller.activateStagedAsset(asset);
    if (asset.kind === 'model') {
      setActiveAssetId(asset.id);
    }
  };

  const handleRemoveAsset = (id: string) => {
    const controller = controllerRef.current;
    if (!controller) return;
    soundFX.playClick();
    if (activeAssetId === id) {
      controller.restorePlaceholderHero();
      setActiveAssetId(null);
    }
    controller.assets.remove(id);
    setStagedAssets(controller.assets.getAll());
  };

  const handleResetHero = () => {
    soundFX.playClick();
    controllerRef.current?.restorePlaceholderHero();
    setActiveAssetId(null);
  };

  const handleCameraPreset = (preset: CameraPreset) => {
    soundFX.playClick();
    setCameraPreset(preset);
    controllerRef.current?.setCameraPreset(preset);
  };

  const handleToggleMute = () => {
    const next = !muted;
    setMuted(next);
    soundFX.setMuted(next);
    if (!next) soundFX.playClick();
  };

  return (
    <div
      className="relative h-screen w-screen overflow-hidden bg-[#0b0f17] font-sans text-slate-100"
      onDragOver={(e) => {
        e.preventDefault();
        setDragOver(true);
      }}
      onDragLeave={(e) => {
        if (e.currentTarget === e.target) setDragOver(false);
      }}
      onDrop={handleDrop}
    >
      {/* Isolated WebGL Mount Container */}
      <div
        ref={canvasMountRef}
        className="absolute inset-0 h-full w-full"
      />

      {/* Hidden File Input for Assets */}
      <input
        ref={fileInputRef}
        type="file"
        multiple
        accept=".glb,.gltf,.obj,.png,.jpg,.jpeg,.webp,.hdr,.exr,.mp3,.wav,.ogg"
        className="hidden"
        onChange={handleFileChange}
      />

      {/* Drag & Drop Target Overlay */}
      {dragOver && (
        <div className="pointer-events-none absolute inset-4 z-40 flex items-center justify-center rounded-2xl border-2 border-dashed border-sky-400 bg-[#0b1220]/85">
          <div className="flex flex-col items-center gap-2 text-center">
            <FolderUp className="h-10 w-10 text-sky-400" />
            <p className="text-lg font-semibold tracking-tight text-slate-100">
              Drop 3D Models, Textures, HDRIs, or Audio
            </p>
            <p className="text-xs text-slate-400">
              Supports .glb, .gltf, .obj, .png, .jpg, .webp, .hdr, .exr, .mp3, .wav
            </p>
          </div>
        </div>
      )}

      {/* Minimal Top-Left Header Badge */}
      <div className="pointer-events-none absolute top-4 left-4 z-20 flex items-center gap-3">
        <div className="pointer-events-auto flex items-center gap-2.5 rounded-xl border border-slate-700/80 bg-[#0d1424]/90 px-3.5 py-2 shadow-lg">
          <svg
            width="20"
            height="20"
            viewBox="0 0 24 24"
            fill="none"
            aria-hidden="true"
          >
            <polygon
              points="12,2 21,7 21,17 12,22 3,17 3,7"
              stroke="#38bdf8"
              strokeWidth="1.8"
              fill="rgba(56,189,248,0.14)"
            />
            <polygon
              points="12,6 17,9 17,15 12,18 7,15 7,9"
              stroke="#e29a54"
              strokeWidth="1.5"
              fill="none"
            />
          </svg>
          <div>
            <div className="text-xs font-semibold tracking-wider text-slate-100 uppercase">
              Atelier 3D
            </div>
            <div className="text-[11px] text-slate-400 tabular-nums">
              {snapshot.activeAssetName}
            </div>
          </div>
        </div>

        {snapshot.mode === 'playing' && (
          <button
            type="button"
            onClick={() => controllerRef.current?.setMode('paused')}
            className="pointer-events-auto flex items-center gap-1.5 rounded-xl border border-slate-700/80 bg-[#0d1424]/90 px-3 py-2 text-xs font-medium text-slate-200 transition-colors hover:border-sky-400/70 hover:text-white"
          >
            <Pause className="h-3.5 w-3.5" />
            Pause (Esc)
          </button>
        )}
      </div>

      {/* Title Screen Overlay (Calm negative space over live 3D stage) */}
      {snapshot.mode === 'title' && (
        <div className="pointer-events-none absolute inset-x-0 top-14 z-10 flex flex-col items-center px-4 text-center">
          <svg
            width="340"
            height="58"
            viewBox="0 0 340 58"
            fill="none"
            className="mb-2 max-w-[88vw]"
            aria-label="Atelier 3D Game Stage"
          >
            <text
              x="170"
              y="32"
              textAnchor="middle"
              fill="#f8fafc"
              fontSize="28"
              fontWeight="700"
              letterSpacing="5"
            >
              ATELIER 3D
            </text>
            <line
              x1="76"
              y1="44"
              x2="264"
              y2="44"
              stroke="#38bdf8"
              strokeWidth="1.5"
              strokeOpacity="0.65"
            />
            <text
              x="170"
              y="55"
              textAnchor="middle"
              fill="#94a3b8"
              fontSize="10"
              letterSpacing="3"
            >
              STAGE READY FOR ASSET UPLOAD
            </text>
          </svg>

          <div className="pointer-events-auto mt-3 flex flex-wrap items-center justify-center gap-2.5">
            <button
              type="button"
              onClick={() => controllerRef.current?.setMode('playing')}
              className="flex items-center gap-2 rounded-xl bg-sky-500 px-5 py-2.5 text-sm font-semibold text-slate-950 shadow-lg transition-colors hover:bg-sky-400"
            >
              <Play className="h-4 w-4 fill-current" />
              Test Play Mode
            </button>
            <button
              type="button"
              onClick={() => fileInputRef.current?.click()}
              className="flex items-center gap-2 rounded-xl border border-slate-600 bg-[#0d1424]/90 px-4 py-2.5 text-sm font-medium text-slate-100 shadow-lg transition-colors hover:border-sky-400"
            >
              <FolderUp className="h-4 w-4 text-sky-400" />
              Stage Local Assets
            </button>
          </div>

          <p className="mt-2.5 text-xs tracking-wide text-slate-400">
            Drag Orbit · Scroll Zoom · WASD Move · Space Jump · Drop .glb/.png/.hdr files anytime
          </p>
        </div>
      )}

      {/* Playing Control Hint Strip */}
      {snapshot.mode === 'playing' && (
        <div className="pointer-events-none absolute top-4 right-4 z-20 rounded-xl border border-slate-700/80 bg-[#0d1424]/90 px-3.5 py-2 text-xs text-slate-300">
          WASD Move · Space Jump · Shift Sprint · Esc Pause
        </div>
      )}

      {/* Pause Modal */}
      {snapshot.mode === 'paused' && (
        <div className="absolute inset-0 z-30 flex items-center justify-center bg-[#060911]/75 px-4">
          <div className="w-full max-w-sm rounded-2xl border border-slate-700 bg-[#0f172a] p-6 text-center shadow-2xl">
            <h2 className="text-lg font-semibold tracking-wide text-slate-100">
              Simulation Paused
            </h2>
            <p className="mt-1 text-xs text-slate-400">
              Active subject: {snapshot.activeAssetName}
            </p>
            <div className="mt-5 flex flex-col gap-2.5">
              <button
                type="button"
                onClick={() => controllerRef.current?.setMode('playing')}
                className="w-full rounded-xl bg-sky-500 py-2.5 text-sm font-semibold text-slate-950 transition-colors hover:bg-sky-400"
              >
                Resume Play (Esc)
              </button>
              <button
                type="button"
                onClick={() => controllerRef.current?.setMode('title')}
                className="w-full rounded-xl border border-slate-700 bg-slate-800/80 py-2.5 text-sm font-medium text-slate-200 transition-colors hover:border-slate-500"
              >
                Return to Stage View
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Error Toast if Unsupported File */}
      {uploadError && (
        <div className="absolute bottom-28 left-1/2 z-30 -translate-x-1/2 rounded-xl border border-rose-500/50 bg-[#1f1219] px-4 py-2 text-xs text-rose-200 shadow-lg">
          {uploadError}
        </div>
      )}

      {/* Unified Collapsible Bottom Control Dock */}
      <div
        className="pointer-events-none fixed bottom-5 left-1/2 z-20 flex w-[min(940px,94vw)] -translate-x-1/2 flex-col items-center transition-transform duration-200"
        style={{
          transform: dockCollapsed
            ? 'translate(-50%, calc(100% - 24px))'
            : 'translate(-50%, 0)',
        }}
      >
        {/* Collapse Toggle Tab */}
        <button
          type="button"
          onClick={() => setDockCollapsed((prev) => !prev)}
          className="pointer-events-auto flex items-center gap-1.5 rounded-t-xl border border-b-0 border-slate-700/90 bg-[#0d1424]/95 px-3.5 py-1 text-[11px] font-medium text-slate-300 transition-colors hover:text-white"
        >
          {dockCollapsed ? (
            <>
              <ChevronUp className="h-3.5 w-3.5" />
              Show Controls (H)
            </>
          ) : (
            <>
              <ChevronDown className="h-3.5 w-3.5" />
              Hide Controls (H)
            </>
          )}
        </button>

        {/* Main Dock Bar */}
        <div className="pointer-events-auto flex w-full flex-col gap-2.5 rounded-2xl border border-slate-700/90 bg-[#0d1424]/95 px-4 py-3 shadow-2xl">
          <div className="flex flex-wrap items-center justify-between gap-2">
            {/* Left: Upload & Reset */}
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => fileInputRef.current?.click()}
                className="flex items-center gap-1.5 rounded-lg bg-sky-500/15 px-3 py-1.5 text-xs font-semibold text-sky-300 ring-1 ring-sky-400/40 transition-colors hover:bg-sky-500/25"
              >
                <FolderUp className="h-3.5 w-3.5" />
                Upload Asset
              </button>

              {activeAssetId && (
                <button
                  type="button"
                  onClick={handleResetHero}
                  className="flex items-center gap-1 rounded-lg border border-slate-700 bg-slate-800/70 px-2.5 py-1.5 text-xs text-slate-300 transition-colors hover:border-slate-500 hover:text-white"
                  title="Restore Procedural Sentinel"
                >
                  <RotateCcw className="h-3.5 w-3.5" />
                  Default
                </button>
              )}
            </div>

            {/* Center: Camera Presets */}
            <div className="flex items-center gap-1 rounded-lg border border-slate-800 bg-slate-900/80 p-1">
              <Camera className="mx-1.5 h-3.5 w-3.5 text-slate-400" />
              {(['hero', 'wide', 'top', 'low'] as CameraPreset[]).map((p) => (
                <button
                  key={p}
                  type="button"
                  onClick={() => handleCameraPreset(p)}
                  className={`rounded-md px-2.5 py-1 text-xs font-medium capitalize transition-colors ${
                    cameraPreset === p
                      ? 'bg-sky-500 text-slate-950'
                      : 'text-slate-300 hover:text-white'
                  }`}
                >
                  {p}
                </button>
              ))}
            </div>

            {/* Right: Play Toggle & Audio Mute */}
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() =>
                  controllerRef.current?.setMode(
                    snapshot.mode === 'playing' ? 'title' : 'playing',
                  )
                }
                className="flex items-center gap-1.5 rounded-lg border border-slate-700 bg-slate-800/80 px-3 py-1.5 text-xs font-medium text-slate-200 transition-colors hover:border-sky-400/70"
              >
                <Play className="h-3.5 w-3.5 text-sky-400" />
                {snapshot.mode === 'playing' ? 'Stage View' : 'Play'}
              </button>

              <button
                type="button"
                onClick={handleToggleMute}
                aria-label={muted ? 'Unmute audio' : 'Mute audio'}
                className="rounded-lg border border-slate-700 bg-slate-800/80 p-1.5 text-slate-300 transition-colors hover:border-slate-500 hover:text-white"
              >
                {muted ? (
                  <VolumeX className="h-4 w-4 text-slate-400" />
                ) : (
                  <Volume2 className="h-4 w-4 text-sky-400" />
                )}
              </button>
            </div>
          </div>

          {/* Staged Assets & Animation Clips Row (renders when assets or animations exist) */}
          {(stagedAssets.length > 0 || snapshot.clipNames.length > 0) && (
            <div className="flex flex-wrap items-center gap-2 border-t border-slate-800 pt-2">
              {stagedAssets.map((asset) => {
                const isSelected = activeAssetId === asset.id;
                return (
                  <div
                    key={asset.id}
                    className={`flex items-center gap-1.5 rounded-lg border px-2.5 py-1 text-xs ${
                      isSelected
                        ? 'border-sky-400 bg-sky-500/15 text-sky-200'
                        : 'border-slate-700 bg-slate-900/90 text-slate-300'
                    }`}
                  >
                    <button
                      type="button"
                      onClick={() => handleSelectAsset(asset)}
                      className="max-w-[160px] truncate font-medium hover:text-white"
                    >
                      {asset.name}
                    </button>
                    <span className="text-[10px] text-slate-500 uppercase">
                      {asset.extension}
                    </span>
                    <button
                      type="button"
                      onClick={() => handleRemoveAsset(asset.id)}
                      aria-label={`Remove ${asset.name}`}
                      className="text-slate-500 hover:text-rose-400"
                    >
                      <Trash2 className="h-3 w-3" />
                    </button>
                  </div>
                );
              })}

              {snapshot.clipNames.length > 0 && (
                <div className="ml-auto flex items-center gap-1.5">
                  <span className="text-[11px] text-slate-400">Anim:</span>
                  {snapshot.clipNames.map((clipName, idx) => (
                    <button
                      key={`${clipName}-${idx}`}
                      type="button"
                      onClick={() =>
                        controllerRef.current?.selectAnimationClip(idx)
                      }
                      className={`rounded-md px-2 py-0.5 text-[11px] font-medium ${
                        snapshot.activeClipIndex === idx
                          ? 'bg-amber-400 text-slate-950'
                          : 'bg-slate-800 text-slate-300 hover:text-white'
                      }`}
                    >
                      {clipName}
                    </button>
                  ))}
                </div>
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
