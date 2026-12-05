import React, { useEffect, useMemo, useRef, useState } from 'react';
import * as THREE from 'three';
import { CheckCircle2, Compass, Eye, Maximize2, Play, RotateCcw, ZoomIn, ZoomOut } from 'lucide-react';
import { characterAssetLoader, type LoadedCharacterInstance } from '../../assets/characterLoader';
import {
  BOARD_WORLD_SPAN,
  TERRITORY_CONFIGS,
  type TerritoryId,
  verifyBoardTopology,
} from '../../engine/ludoBoard';
import {
  createBoardMaterialPalette,
  createRoundedPlateGeometry,
} from '../../three/BoardMaterials';
import {
  createStudioRenderer,
  detectSoftwareWebGL,
  scheduleSoftwareFrame,
  setupStudioEnvironment,
} from '../../three/renderUtils';
import { createMedievalEnvironment } from '../../three/MedievalEnvironment';
import { createSkyEnvironment } from '../../three/SkyEnvironment';
import type { CharacterId } from '../../types/game';
import { createInitialBoardTraps } from '../../engine/boardTraps';
import { BoardCameraController, type BoardCameraPreset } from './BoardCamera';
import { buildBoardPath } from './BoardPath';
import { buildBoardTerritory } from './BoardTerritory';
import { buildBoardTraps, updateBoardTrapsVisuals } from './BoardTraps';
import { buildCentralHome } from './CentralHome';
import { createSharedTokenGeometries, type TokenFoundationData } from './TokenBase';

interface LudoBoardProps {
  onOpenArena?: () => void;
}

const TERRITORY_HERO_MAP: Record<TerritoryId, CharacterId> = {
  red: 'knight',
  blue: 'mage',
  green: 'ranger',
  yellow: 'barbarian',
};

export const LudoBoard: React.FC<LudoBoardProps> = ({ onOpenArena }) => {
  const mountRef = useRef<HTMLDivElement | null>(null);
  const cameraCtrlRef = useRef<BoardCameraController | null>(null);
  const requestRenderRef = useRef<() => void>(() => {});
  const heroGroupRef = useRef<THREE.Group | null>(null);
  const trapsGroupRef = useRef<THREE.Group | null>(null);
  const pawnMeshesRef = useRef<THREE.Object3D[]>([]);
  const heroInstancesRef = useRef<LoadedCharacterInstance[]>([]);

  const [preset, setPreset] = useState<BoardCameraPreset>('three_quarter');
  const [pieceStyle, setPieceStyle] = useState<'heroes' | 'pawns'>('heroes');
  const [showTraps, setShowTraps] = useState<boolean>(true);
  const [selectedClip, setSelectedClip] = useState<string>('Idle_A');
  const [availableClips, setAvailableClips] = useState<string[]>(['Idle_A']);
  const [showAuditDrawer, setShowAuditDrawer] = useState<boolean>(false);
  const [contextLost, setContextLost] = useState<boolean>(false);
  const [tokensFoundation, setTokensFoundation] = useState<TokenFoundationData[]>([]);

  const pieceStyleRef = useRef<'heroes' | 'pawns'>(pieceStyle);
  pieceStyleRef.current = pieceStyle;
  const showTrapsRef = useRef<boolean>(showTraps);
  showTrapsRef.current = showTraps;
  const selectedClipRef = useRef<string>(selectedClip);
  selectedClipRef.current = selectedClip;

  const previewTraps = useMemo(() => createInitialBoardTraps(), []);
  const topology = useMemo(() => verifyBoardTopology(), []);

  // Toggle between Animated Heroes and Classic Pawns cleanly
  useEffect(() => {
    const showHeroes = pieceStyle === 'heroes';
    if (heroGroupRef.current) {
      heroGroupRef.current.visible = showHeroes;
    }
    for (const pawn of pawnMeshesRef.current) {
      pawn.visible = !showHeroes;
    }
    requestRenderRef.current();
  }, [pieceStyle]);

  useEffect(() => {
    if (trapsGroupRef.current) {
      trapsGroupRef.current.visible = showTraps;
    }
    requestRenderRef.current();
  }, [showTraps]);

  // Apply chosen Rig_Medium animation clip across all 16 board heroes
  useEffect(() => {
    if (pieceStyle !== 'heroes') return;
    for (const inst of heroInstancesRef.current) {
      characterAssetLoader.playAnimation(inst, selectedClip, {
        loop: true,
        fadeDuration: 0.2,
      });
    }
  }, [selectedClip, pieceStyle]);

  useEffect(() => {
    const container = mountRef.current;
    if (!container) return;

    let disposed = false;
    let frameId = 0;
    let renderBusy = false;
    let renderDirty = false;
    let isTransitioning = false;

    const isSoftwareGl = detectSoftwareWebGL();
    const renderer = createStudioRenderer(container, isSoftwareGl);

    const onContextLost = (e: Event) => {
      e.preventDefault();
      setContextLost(true);
    };
    const onContextRestored = () => {
      setContextLost(false);
      requestRender();
    };
    renderer.domElement.addEventListener('webglcontextlost', onContextLost);
    renderer.domElement.addEventListener('webglcontextrestored', onContextRestored);

    const scene = new THREE.Scene();
    const skyEnv = createSkyEnvironment(scene, {
      loadClouds: !isSoftwareGl,
      fogNear: 42,
      fogFar: 98,
    });
    const envTexture = setupStudioEnvironment(renderer, scene);

    const width = container.clientWidth || window.innerWidth;
    const height = container.clientHeight || window.innerHeight;
    const cameraCtrl = new BoardCameraController(
      renderer.domElement,
      width,
      height,
      isSoftwareGl
    );
    cameraCtrlRef.current = cameraCtrl;

    // Balanced professional board-game lighting (Warm Key + Cool Hemisphere + Soft Rim)
    const hemiLight = new THREE.HemisphereLight(0xdbeafe, 0x1e293b, 0.85);
    scene.add(hemiLight);

    const keyLight = new THREE.DirectionalLight(0xfff4e0, 2.05);
    keyLight.position.set(12, 22, 14);
    keyLight.castShadow = !isSoftwareGl;
    keyLight.shadow.mapSize.set(2048, 2048);
    keyLight.shadow.camera.left = -12;
    keyLight.shadow.camera.right = 12;
    keyLight.shadow.camera.top = 12;
    keyLight.shadow.camera.bottom = -12;
    keyLight.shadow.camera.near = 2;
    keyLight.shadow.camera.far = 52;
    keyLight.shadow.bias = -0.0004;
    keyLight.shadow.normalBias = 0.02;
    scene.add(keyLight);

    const rimLight = new THREE.DirectionalLight(0x93c5fd, 0.72);
    rimLight.position.set(-14, 11, -14);
    scene.add(rimLight);

    // Floating Medieval Kingdom Citadel & Surrounding Territories
    const medievalEnv = createMedievalEnvironment(scene, {
      graphicsQuality: isSoftwareGl ? 'low' : 'high',
    });

    const palette = createBoardMaterialPalette();
    const tokenGeometries = createSharedTokenGeometries();

    // Board root group
    const boardGroup = new THREE.Group();
    boardGroup.name = 'ludo_board_root';
    scene.add(boardGroup);

    // Contact shadow beneath board plinth
    const boardShadowGeo = new THREE.PlaneGeometry(BOARD_WORLD_SPAN + 3.4, BOARD_WORLD_SPAN + 3.4);
    boardShadowGeo.rotateX(-Math.PI / 2);
    const boardShadow = new THREE.Mesh(boardShadowGeo, palette.contactShadowMat);
    boardShadow.position.y = -0.16;
    boardGroup.add(boardShadow);

    // Raised outer wooden/slate chassis & brass frame bevel
    const bezelSpan = BOARD_WORLD_SPAN + 1.15;
    const chassisGeo = createRoundedPlateGeometry(bezelSpan, bezelSpan, 0.34, 0.7, 0.06);
    const chassisMesh = new THREE.Mesh(chassisGeo, palette.boardChassis);
    chassisMesh.position.y = -0.18;
    chassisMesh.castShadow = true;
    chassisMesh.receiveShadow = true;
    boardGroup.add(chassisMesh);

    const innerDeckSpan = BOARD_WORLD_SPAN + 0.35;
    const innerDeckGeo = createRoundedPlateGeometry(innerDeckSpan, innerDeckSpan, 0.16, 0.45, 0.03);
    const innerDeckMesh = new THREE.Mesh(innerDeckGeo, palette.boardBezel);
    innerDeckMesh.position.y = 0.02;
    innerDeckMesh.receiveShadow = true;
    boardGroup.add(innerDeckMesh);

    // Subtle brass corner cornerstones on the outer board bezel
    const cornerstoneGeo = new THREE.CylinderGeometry(0.18, 0.22, 0.1, 8);
    const cornerOffset = bezelSpan * 0.468;
    for (const [cx, cz] of [
      [-cornerOffset, -cornerOffset],
      [cornerOffset, -cornerOffset],
      [-cornerOffset, cornerOffset],
      [cornerOffset, cornerOffset],
    ]) {
      const stone = new THREE.Mesh(cornerstoneGeo, palette.brassTrim);
      stone.position.set(cx, 0.18, cz);
      stone.castShadow = true;
      boardGroup.add(stone);
    }

    // 1. Continuous 52-tile outer pathway
    const pathBuild = buildBoardPath(palette);
    boardGroup.add(pathBuild.group);

    // 1b. Armed hazard traps along non-safe path squares
    const trapsBuild = buildBoardTraps(previewTraps);
    trapsBuild.group.visible = showTrapsRef.current;
    boardGroup.add(trapsBuild.group);
    trapsGroupRef.current = trapsBuild.group;

    // 2. Central 3x3 Winning Citadel
    const centralBuild = buildCentralHome(palette);
    boardGroup.add(centralBuild.group);

    // 3. Four Player Territories (HomeArea + HomeLane + 4 TokenBase pawn meshes each)
    const territoryBuilds = TERRITORY_CONFIGS.map((cfg) => {
      const built = buildBoardTerritory(cfg, palette, tokenGeometries);
      boardGroup.add(built.group);
      return built;
    });

    const pawnMeshes: THREE.Object3D[] = [];
    for (const built of territoryBuilds) {
      built.group.traverse((obj) => {
        if (obj.name.startsWith('token_')) {
          obj.visible = pieceStyleRef.current === 'pawns';
          pawnMeshes.push(obj);
        }
      });
    }
    pawnMeshesRef.current = pawnMeshes;

    const allTokens = territoryBuilds.flatMap((b) => b.tokens);
    setTokensFoundation(allTokens);

    // 4. Load Animated KayKit Adventurers with Rig_Medium clips onto the 16 starting positions
    const heroGroup = new THREE.Group();
    heroGroup.name = 'board_animated_heroes';
    heroGroup.visible = pieceStyleRef.current === 'heroes';
    boardGroup.add(heroGroup);
    heroGroupRef.current = heroGroup;

    const heroRingGeo = new THREE.RingGeometry(0.54, 0.72, 24);
    const heroRingMats: THREE.MeshBasicMaterial[] = [];

    Promise.all(
      allTokens.map(async (tok) => {
        const cfg = TERRITORY_CONFIGS.find((t) => t.id === tok.territoryId) ?? TERRITORY_CONFIGS[0];
        const charId = TERRITORY_HERO_MAP[tok.territoryId];
        try {
          const inst = await characterAssetLoader.instantiateCharacter(charId, {
            attachWeapons: true,
            tintHex: cfg.hexNumber,
          });
          if (disposed) {
            inst.mixer.stopAllAction();
            return;
          }
          inst.root.scale.setScalar(0.55);
          inst.root.position.set(tok.worldPosition[0], tok.worldPosition[1], tok.worldPosition[2]);
          inst.root.lookAt(0, tok.worldPosition[1], 0);

          const ringMat = new THREE.MeshBasicMaterial({
            color: cfg.hexNumber,
            side: THREE.DoubleSide,
          });
          heroRingMats.push(ringMat);
          const ring = new THREE.Mesh(heroRingGeo, ringMat);
          ring.rotation.x = -Math.PI / 2;
          ring.position.y = 0.04;
          inst.root.add(ring);

          heroGroup.add(inst.root);
          heroInstancesRef.current.push(inst);
          characterAssetLoader.playAnimation(inst, selectedClipRef.current, {
            loop: true,
            fadeDuration: 0,
          });
        } catch {
          // Keep sculpted pawn visible as fallback if hero GLB fails
          const fallbackPawn = pawnMeshes.find((p) => p.name === `token_${tok.id}`);
          if (fallbackPawn) fallbackPawn.visible = true;
        }
      })
    ).then(() => {
      if (disposed) return;
      const clips = characterAssetLoader
        .getAvailableClipNames()
        .filter((name) => name !== 'T-Pose');
      if (clips.length > 0) {
        setAvailableClips(clips);
      }
      requestRender();
    });

    if (!isSoftwareGl) {
      renderer.compile(scene, cameraCtrl.camera);
    }

    const clock = new THREE.Clock();
    let elapsed = 0;

    function requestRender() {
      if (disposed) return;
      if (renderBusy) {
        renderDirty = true;
        return;
      }
      renderBusy = true;
      frameId = requestAnimationFrame(() => {
        if (disposed) return;
        renderDirty = false;
        const delta = Math.min(clock.getDelta(), 0.08);
        elapsed += delta;
        isTransitioning = cameraCtrl.update(delta);

        const heroesAnimating =
          pieceStyleRef.current === 'heroes' && heroInstancesRef.current.length > 0;
        if (heroesAnimating) {
          for (const inst of heroInstancesRef.current) {
            inst.mixer.update(delta);
          }
        }

        const trapsAnimating = showTrapsRef.current;
        if (trapsAnimating) {
          updateBoardTrapsVisuals(trapsBuild.visuals, previewTraps, elapsed, delta, false);
        }

        centralBuild.update(elapsed, isSoftwareGl, false);
        medievalEnv.update(elapsed, delta, isSoftwareGl);
        skyEnv.update(delta);
        renderer.render(scene, cameraCtrl.camera);

        const done = () => {
          renderBusy = false;
          if (renderDirty || isTransitioning || heroesAnimating || trapsAnimating) {
            requestRender();
          }
        };

        if (isSoftwareGl) {
          scheduleSoftwareFrame(renderer, done, (id) => {
            frameId = id;
          });
        } else {
          done();
        }
      });
    }
    requestRenderRef.current = requestRender;

    cameraCtrl.controls.addEventListener('change', requestRender);

    const resizeObserver = new ResizeObserver(() => {
      if (!container || disposed) return;
      cameraCtrl.updateViewportSize(
        container.clientWidth || window.innerWidth,
        container.clientHeight || window.innerHeight,
        false
      );
      renderer.setSize(
        container.clientWidth || window.innerWidth,
        container.clientHeight || window.innerHeight
      );
      requestRender();
    });
    resizeObserver.observe(container);

    // Initial render
    requestRender();

    return () => {
      disposed = true;
      cancelAnimationFrame(frameId);
      clearTimeout(frameId);
      resizeObserver.disconnect();
      cameraCtrl.controls.removeEventListener('change', requestRender);
      renderer.domElement.removeEventListener('webglcontextlost', onContextLost);
      renderer.domElement.removeEventListener('webglcontextrestored', onContextRestored);

      heroInstancesRef.current.forEach((inst) => inst.mixer.stopAllAction());
      heroInstancesRef.current = [];
      pawnMeshesRef.current = [];
      heroRingGeo.dispose();
      heroRingMats.forEach((m) => m.dispose());

      pathBuild.dispose();
      trapsBuild.dispose();
      centralBuild.dispose();
      territoryBuilds.forEach((b) => b.dispose());
      tokenGeometries.dispose();
      palette.dispose();
      medievalEnv.dispose();
      boardShadowGeo.dispose();
      chassisGeo.dispose();
      innerDeckGeo.dispose();
      cornerstoneGeo.dispose();
      cameraCtrl.dispose();
      skyEnv.dispose();
      envTexture.dispose();
      renderer.dispose();

      if (renderer.domElement.parentNode === container) {
        container.removeChild(renderer.domElement);
      }
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const handlePreset = (nextPreset: BoardCameraPreset) => {
    setPreset(nextPreset);
    cameraCtrlRef.current?.applyPreset(nextPreset, false);
    requestRenderRef.current();
  };

  const handleResetView = () => {
    setPreset('three_quarter');
    const container = mountRef.current;
    if (container && cameraCtrlRef.current) {
      cameraCtrlRef.current.updateViewportSize(container.clientWidth, container.clientHeight, true);
      requestRenderRef.current();
    }
  };

  const handleZoom = (factor: number) => {
    cameraCtrlRef.current?.adjustZoom(factor);
    requestRenderRef.current();
  };

  return (
    <div className="relative w-full h-[calc(100vh-57px)] overflow-hidden bg-[#111824]">
      {/* 3D Board Viewport */}
      <div ref={mountRef} className="w-full h-full" />

      {/* WebGL Context Lost Fallback */}
      {contextLost && (
        <div className="absolute inset-0 z-30 flex items-center justify-center bg-[#111824]/95 p-6">
          <div className="max-w-sm rounded-xl border border-white/15 bg-[#1a2230] p-5 text-center">
            <h2 className="font-display text-lg font-bold text-slate-100">
              3D Context Paused
            </h2>
            <p className="mt-2 text-xs text-slate-300">
              WebGL context was interrupted. Restore or reload to resume the 3D board view.
            </p>
          </div>
        </div>
      )}

      {/* Top-Left Minimal Spec Header */}
      <div className="pointer-events-none absolute top-4 left-4 right-4 flex flex-wrap items-start justify-between gap-3 z-10">
        <div className="pointer-events-auto rounded-xl border border-white/10 bg-[#0d1117]/90 px-4 py-2.5 shadow-lg">
          <div className="flex items-center gap-2 text-[11px] sm:text-xs text-slate-400">
            <span>Ludo: King’s Territory</span>
            <span aria-hidden="true">·</span>
            <span className="font-mono-tabular">52 Tiles</span>
            <span aria-hidden="true">·</span>
            <span className="font-mono-tabular">{tokensFoundation.length} Pieces</span>
          </div>
          <h1 className="font-display text-base sm:text-xl font-bold text-slate-100 mt-0.5">
            3D Board &amp; Territories
          </h1>
        </div>

        <div className="pointer-events-auto flex items-center gap-2">
          <button
            onClick={() => setShowAuditDrawer((v) => !v)}
            className="flex items-center gap-2 rounded-lg border border-white/15 bg-[#0d1117]/90 px-3 py-2 text-xs font-medium text-slate-200 hover:bg-slate-800 transition-colors cursor-pointer"
          >
            <CheckCircle2 className="h-4 w-4 text-emerald-400" />
            <span>{showAuditDrawer ? 'Hide Board Audit' : 'Board Audit'}</span>
          </button>
          {onOpenArena && (
            <button
              onClick={onOpenArena}
              className="hidden sm:flex items-center gap-1.5 rounded-lg bg-amber-500 px-3.5 py-2 text-xs font-semibold text-slate-950 hover:bg-amber-400 transition-colors cursor-pointer"
            >
              <Maximize2 className="h-3.5 w-3.5" />
              <span>Play Arena</span>
            </button>
          )}
        </div>
      </div>

      {/* Topology & 16-Token Verification Drawer */}
      {showAuditDrawer && (
        <div className="absolute top-20 right-4 z-20 w-[min(420px,92vw)] max-h-[64vh] overflow-y-auto rounded-xl border border-white/15 bg-[#0d1117]/95 p-4 shadow-2xl text-xs space-y-3">
          <div className="flex items-center justify-between border-b border-white/10 pb-2">
            <div>
              <div className="font-display text-sm font-semibold text-slate-100">
                Board Structure Verification
              </div>
              <div className="text-slate-400">
                Traditional 4-player layout &amp; 16-token foundation
              </div>
            </div>
            <button
              onClick={() => setShowAuditDrawer(false)}
              className="rounded px-2 py-1 text-slate-300 hover:bg-white/10 cursor-pointer"
            >
              Close
            </button>
          </div>

          <div className="grid grid-cols-2 gap-2 font-mono-tabular">
            <div className="rounded-lg bg-white/5 px-3 py-2">
              <div className="text-slate-400 font-sans">Main Track</div>
              <div className="text-emerald-400 font-semibold mt-0.5">
                {topology.mainPathLength} continuous tiles
              </div>
            </div>
            <div className="rounded-lg bg-white/5 px-3 py-2">
              <div className="text-slate-400 font-sans">Safe Positions</div>
              <div className="text-emerald-400 font-semibold mt-0.5">
                {topology.safeTilesCount} marked squares
              </div>
            </div>
            <div className="rounded-lg bg-white/5 px-3 py-2">
              <div className="text-slate-400 font-sans">Home Lanes</div>
              <div className="text-emerald-400 font-semibold mt-0.5">
                {topology.homeLanesConnected ? '4 lanes connected' : 'Check alignment'}
              </div>
            </div>
            <div className="rounded-lg bg-white/5 px-3 py-2">
              <div className="text-slate-400 font-sans">Board Hazards</div>
              <div className="text-amber-400 font-semibold mt-0.5">
                {previewTraps.length} active traps
              </div>
            </div>
            <div className="rounded-lg bg-white/5 px-3 py-2">
              <div className="text-slate-400 font-sans">Starting Tokens</div>
              <div className="text-emerald-400 font-semibold mt-0.5">
                {topology.startingTokenPositionsCount} / 16 ready
              </div>
            </div>
          </div>

          <div className="border-t border-white/10 pt-2">
            <div className="text-slate-400 font-medium mb-1.5">Registered Token Positions</div>
            <div className="grid grid-cols-2 gap-1.5 font-mono-tabular text-[11px]">
              {tokensFoundation.map((tok) => (
                <div
                  key={tok.id}
                  className="flex items-center justify-between rounded bg-white/[0.04] px-2 py-1 text-slate-300"
                >
                  <span>{tok.id}</span>
                  <span className="text-slate-400">
                    ({tok.worldPosition[0].toFixed(1)}, {tok.worldPosition[2].toFixed(1)})
                  </span>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* Unified Bottom Control Dock */}
      <div className="absolute bottom-4 left-1/2 -translate-x-1/2 z-20 w-[min(960px,95vw)] rounded-xl border border-white/15 bg-[#0d1117]/95 px-4 py-3 shadow-2xl space-y-2.5">
        <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
          {/* 4 Territory Legend */}
          <div className="grid grid-cols-2 gap-2 sm:flex sm:flex-wrap sm:items-center sm:gap-3.5 text-xs">
            {TERRITORY_CONFIGS.map((t) => (
              <div key={t.id} className="flex items-center gap-2">
                <span
                  className="h-3 w-3 rounded-sm shrink-0"
                  style={{ backgroundColor: t.hex }}
                />
                <span className="font-medium text-slate-200 whitespace-nowrap">
                  {t.name.replace(' Territory', '')}
                </span>
                <span className="font-mono-tabular text-slate-400">4/4</span>
              </div>
            ))}
          </div>

          {/* Piece Animation Style & Camera Controls */}
          <div className="flex flex-wrap items-center gap-2">
            {/* Animated Heroes vs Classic Pawns Toggle */}
            <div className="flex items-center gap-1 rounded-lg border border-white/10 bg-[#11161f] p-0.5">
              <button
                onClick={() => setPieceStyle('heroes')}
                className={`rounded-md px-2.5 py-1 text-xs font-medium transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
                  pieceStyle === 'heroes'
                    ? 'bg-amber-500 text-slate-950 font-semibold'
                    : 'text-slate-300 hover:text-white'
                }`}
              >
                Animated Heroes
              </button>
              <button
                onClick={() => setPieceStyle('pawns')}
                className={`rounded-md px-2.5 py-1 text-xs font-medium transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
                  pieceStyle === 'pawns'
                    ? 'bg-amber-500 text-slate-950 font-semibold'
                    : 'text-slate-300 hover:text-white'
                }`}
              >
                Classic Pawns
              </button>
            </div>

            <button
              onClick={() => setShowTraps((v) => !v)}
              className={`rounded-lg border px-2.5 py-1.5 text-xs font-medium transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
                showTraps
                  ? 'border-rose-400/50 bg-rose-500/15 text-rose-200'
                  : 'border-white/10 bg-white/5 text-slate-300 hover:bg-white/10'
              }`}
            >
              {showTraps ? 'Traps On' : 'Traps Off'}
            </button>

            {pieceStyle === 'heroes' && (
              <div className="flex items-center gap-1.5">
                <Play className="h-3.5 w-3.5 text-amber-400 shrink-0" />
                <select
                  aria-label="Board hero animation clip"
                  value={selectedClip}
                  onChange={(e) => setSelectedClip(e.target.value)}
                  className="rounded-lg border border-white/15 bg-[#11161f] px-2.5 py-1 text-xs text-slate-200 focus:border-amber-400 focus:outline-none"
                >
                  {availableClips.map((clip) => (
                    <option key={clip} value={clip}>
                      {clip}
                    </option>
                  ))}
                </select>
              </div>
            )}

            <button
              onClick={() => handlePreset('three_quarter')}
              className={`flex items-center gap-1.5 rounded-lg px-2.5 py-1.5 text-xs font-medium transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
                preset === 'three_quarter'
                  ? 'bg-amber-500 text-slate-950 font-semibold'
                  : 'bg-white/5 text-slate-300 hover:bg-white/10'
              }`}
            >
              <Compass className="h-3.5 w-3.5" />
              <span>3/4 View</span>
            </button>
            <button
              onClick={() => handlePreset('top_down')}
              className={`flex items-center gap-1.5 rounded-lg px-2.5 py-1.5 text-xs font-medium transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
                preset === 'top_down'
                  ? 'bg-amber-500 text-slate-950 font-semibold'
                  : 'bg-white/5 text-slate-300 hover:bg-white/10'
              }`}
            >
              <Eye className="h-3.5 w-3.5" />
              <span>Top View</span>
            </button>
            <button
              onClick={() => handleZoom(0.84)}
              title="Zoom In"
              className="rounded-lg border border-white/10 bg-white/5 p-1.5 text-slate-300 hover:bg-white/10 cursor-pointer"
            >
              <ZoomIn className="h-4 w-4" />
            </button>
            <button
              onClick={() => handleZoom(1.18)}
              title="Zoom Out"
              className="rounded-lg border border-white/10 bg-white/5 p-1.5 text-slate-300 hover:bg-white/10 cursor-pointer"
            >
              <ZoomOut className="h-4 w-4" />
            </button>
            <button
              onClick={handleResetView}
              title="Reset Camera"
              className="rounded-lg border border-white/10 bg-white/5 p-1.5 text-slate-300 hover:bg-white/10 cursor-pointer"
            >
              <RotateCcw className="h-4 w-4" />
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
