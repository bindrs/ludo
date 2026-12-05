import React, { useEffect, useRef, useState } from 'react';
import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { CheckCircle2, AlertTriangle, RotateCcw, Swords, ShieldAlert, Play } from 'lucide-react';
import { CHARACTER_LIST, CHARACTER_REGISTRY } from '../assets/characterRegistry';
import { characterAssetLoader, type LoadedCharacterInstance } from '../assets/characterLoader';
import { createStudioRenderer, detectSoftwareWebGL, scheduleSoftwareFrame, setupStudioEnvironment } from '../three/renderUtils';
import type { AssetCompatibilityReport, CharacterId } from '../types/game';

interface AssetGalleryViewProps {
  onProceedToSelect: () => void;
}

export const AssetGalleryView: React.FC<AssetGalleryViewProps> = ({ onProceedToSelect }) => {
  const mountRef = useRef<HTMLDivElement | null>(null);
  const instancesRef = useRef<Map<CharacterId, LoadedCharacterInstance>>(new Map());
  const pedestalRingsRef = useRef<Map<CharacterId, THREE.Mesh>>(new Map());

  const [selectedId, setSelectedId] = useState<CharacterId>('knight');
  const [selectedClip, setSelectedClip] = useState<string>('Idle_A');
  const [attachWeapons, setAttachWeapons] = useState<boolean>(true);
  const [availableClips, setAvailableClips] = useState<string[]>([]);
  const [report, setReport] = useState<AssetCompatibilityReport | null>(null);
  const [loading, setLoading] = useState<boolean>(true);
  const [showReportDrawer, setShowReportDrawer] = useState<boolean>(false);

  // Sync pedestal ring highlight when selected character changes
  useEffect(() => {
    for (const [id, ring] of pedestalRingsRef.current.entries()) {
      (ring.material as THREE.MeshBasicMaterial).opacity = id === selectedId ? 0.95 : 0.25;
    }
  }, [selectedId]);

  // Sync animation clip across all gallery characters when user chooses a clip
  useEffect(() => {
    for (const instance of instancesRef.current.values()) {
      characterAssetLoader.playAnimation(instance, selectedClip, { loop: true, fadeDuration: 0.22 });
    }
  }, [selectedClip]);

  // Sync weapon visibility
  useEffect(() => {
    for (const instance of instancesRef.current.values()) {
      for (const w of instance.attachedWeapons) {
        w.visible = attachWeapons;
      }
    }
  }, [attachWeapons]);

  useEffect(() => {
    const container = mountRef.current;
    if (!container) return;

    let disposed = false;
    let frameId = 0;
    const isSoftwareGl = detectSoftwareWebGL();
    const renderer = createStudioRenderer(container, isSoftwareGl);

    const scene = new THREE.Scene();
    scene.background = new THREE.Color(0x0d1117);
    scene.fog = new THREE.Fog(0x0d1117, 16, 36);
    const envTex = setupStudioEnvironment(renderer, scene);

    const camera = new THREE.PerspectiveCamera(
      42,
      (container.clientWidth || window.innerWidth) / (container.clientHeight || window.innerHeight),
      0.1,
      80
    );
    camera.position.set(0, 4.4, 11.5);

    const controls = new OrbitControls(camera, renderer.domElement);
    controls.enableDamping = !isSoftwareGl;
    controls.dampingFactor = 0.06;
    controls.target.set(0, 1.0, 0);
    controls.minDistance = 4;
    controls.maxDistance = 20;
    controls.maxPolarAngle = Math.PI * 0.48;

    // 3-Point Studio Lighting Rig
    const hemi = new THREE.HemisphereLight(0x93c5fd, 0x1e293b, 0.75);
    scene.add(hemi);

    const keyLight = new THREE.DirectionalLight(0xfff1d6, 2.2);
    keyLight.position.set(7, 12, 8);
    keyLight.castShadow = !isSoftwareGl;
    keyLight.shadow.mapSize.set(1024, 1024);
    keyLight.shadow.camera.left = -9;
    keyLight.shadow.camera.right = 9;
    keyLight.shadow.camera.top = 7;
    keyLight.shadow.camera.bottom = -7;
    keyLight.shadow.bias = -0.0005;
    keyLight.shadow.normalBias = 0.02;
    scene.add(keyLight);

    const rimLight = new THREE.DirectionalLight(0x60a5fa, 0.9);
    rimLight.position.set(-8, 6, -8);
    scene.add(rimLight);

    // Stage floor & subtle radial ring
    const floorGeo = new THREE.CylinderGeometry(11, 11.5, 0.3, 48);
    const floorMat = new THREE.MeshStandardMaterial({
      color: 0x151c27,
      roughness: 0.78,
      metalness: 0.15,
    });
    const floor = new THREE.Mesh(floorGeo, floorMat);
    floor.position.y = -0.15;
    floor.receiveShadow = true;
    scene.add(floor);

    const gridRingGeo = new THREE.RingGeometry(7.2, 7.28, 64);
    const gridRingMat = new THREE.MeshBasicMaterial({
      color: 0xf59e0b,
      transparent: true,
      opacity: 0.24,
      side: THREE.DoubleSide,
    });
    const gridRing = new THREE.Mesh(gridRingGeo, gridRingMat);
    gridRing.rotation.x = -Math.PI / 2;
    gridRing.position.y = 0.02;
    scene.add(gridRing);

    // Load all 6 characters onto semicircular showcase pedestals
    Promise.all([
      characterAssetLoader.inspectAssetCompatibility(),
      ...CHARACTER_LIST.map(async (spec, idx) => {
        const inst = await characterAssetLoader.instantiateCharacter(spec.id, {
          attachWeapons: true,
        });
        if (disposed) return null;

        const spacing = 2.4;
        const x = (idx - 2.5) * spacing;
        const z = Math.abs(idx - 2.5) * 0.45 - 0.5;

        const pedestal = new THREE.Mesh(
          new THREE.CylinderGeometry(0.95, 1.05, 0.24, 24),
          new THREE.MeshStandardMaterial({
            color: 0x1e293b,
            roughness: 0.55,
            metalness: 0.3,
          })
        );
        pedestal.position.set(x, 0.12, z);
        pedestal.receiveShadow = true;
        pedestal.castShadow = true;
        scene.add(pedestal);

        const ring = new THREE.Mesh(
          new THREE.RingGeometry(0.92, 1.04, 32),
          new THREE.MeshBasicMaterial({
            color: new THREE.Color(spec.accentHex),
            side: THREE.DoubleSide,
            transparent: true,
            opacity: spec.id === 'knight' ? 0.95 : 0.25,
          })
        );
        ring.rotation.x = -Math.PI / 2;
        ring.position.set(x, 0.25, z);
        scene.add(ring);
        pedestalRingsRef.current.set(spec.id, ring);

        inst.root.position.set(x, 0.24, z);
        inst.root.lookAt(x * 0.4, 0.24, 9);
        scene.add(inst.root);
        instancesRef.current.set(spec.id, inst);
        return inst;
      }),
    ]).then(([compatReport]) => {
      if (disposed) return;
      setReport(compatReport);
      setAvailableClips(characterAssetLoader.getAvailableClipNames());
      setLoading(false);
    });

    // Raycast click to select character in 3D
    const raycaster = new THREE.Raycaster();
    const pointer = new THREE.Vector2();
    const onPointerDown = (e: PointerEvent) => {
      const rect = renderer.domElement.getBoundingClientRect();
      pointer.x = ((e.clientX - rect.left) / rect.width) * 2 - 1;
      pointer.y = -((e.clientY - rect.top) / rect.height) * 2 + 1;
      raycaster.setFromCamera(pointer, camera);

      for (const [id, inst] of instancesRef.current.entries()) {
        const hits = raycaster.intersectObject(inst.root, true);
        if (hits.length > 0) {
          setSelectedId(id);
          break;
        }
      }
    };
    renderer.domElement.addEventListener('pointerdown', onPointerDown);

    const onResize = () => {
      if (!container) return;
      const w = container.clientWidth || window.innerWidth;
      const h = container.clientHeight || window.innerHeight;
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
      renderer.setSize(w, h);
    };
    window.addEventListener('resize', onResize);

    const clock = new THREE.Clock();
    const tick = () => {
      if (disposed) return;
      const delta = Math.min(clock.getDelta(), 0.1);
      for (const inst of instancesRef.current.values()) {
        inst.mixer.update(delta);
      }
      controls.update();
      renderer.render(scene, camera);

      if (isSoftwareGl) {
        scheduleSoftwareFrame(renderer, tick, (id) => {
          frameId = id;
        });
      } else {
        frameId = requestAnimationFrame(tick);
      }
    };
    tick();

    return () => {
      disposed = true;
      cancelAnimationFrame(frameId);
      clearTimeout(frameId);
      window.removeEventListener('resize', onResize);
      renderer.domElement.removeEventListener('pointerdown', onPointerDown);
      controls.dispose();
      envTex.dispose();
      renderer.dispose();
      if (renderer.domElement.parentNode === container) {
        container.removeChild(renderer.domElement);
      }
      instancesRef.current.clear();
    };
  }, []);

  const selectedSpec = CHARACTER_REGISTRY[selectedId];
  const selectedReport = report?.characters.find((c) => c.id === selectedId);

  return (
    <div className="relative w-full h-[calc(100vh-57px)] overflow-hidden bg-[#0d1117]">
      {/* 3D Viewport */}
      <div ref={mountRef} className="w-full h-full" />

      {/* Top-Left Minimal Spec Header */}
      <div className="pointer-events-none absolute top-4 left-4 right-4 flex flex-wrap items-start justify-between gap-3">
        <div className="pointer-events-auto rounded-xl border border-white/10 bg-[#11161f]/90 px-4 py-3 shadow-lg">
          <div className="flex items-center gap-2 text-xs text-slate-400">
            <span>KayKit Adventurers 2.0</span>
            <span aria-hidden="true">·</span>
            <span>Rig_Medium Skeleton</span>
            <span aria-hidden="true">·</span>
            <span className="font-mono-tabular">
              {report ? `${report.characters.filter((c) => c.loaded).length}/6 Verified` : 'Inspecting...'}
            </span>
          </div>
          <h1 className="font-display mt-0.5 text-xl font-bold text-slate-100">
            Character &amp; Asset Gallery
          </h1>
        </div>

        <div className="pointer-events-auto flex items-center gap-2">
          <button
            onClick={() => setShowReportDrawer((v) => !v)}
            className="flex items-center gap-2 rounded-lg border border-white/15 bg-[#11161f]/90 px-3.5 py-2 text-xs font-medium text-slate-200 hover:bg-slate-800 transition-colors cursor-pointer"
          >
            {report?.allAssetsValid ? (
              <CheckCircle2 className="h-4 w-4 text-emerald-400" />
            ) : (
              <ShieldAlert className="h-4 w-4 text-amber-400" />
            )}
            <span>{showReportDrawer ? 'Hide Compatibility Report' : 'Compatibility Report'}</span>
          </button>
          <button
            onClick={onProceedToSelect}
            className="flex items-center gap-2 rounded-lg bg-amber-500 px-4 py-2 text-xs font-semibold text-slate-950 hover:bg-amber-400 transition-colors cursor-pointer"
          >
            <Play className="h-3.5 w-3.5" />
            <span>Select Heroes &amp; Play</span>
          </button>
        </div>
      </div>

      {/* Loading Overlay */}
      {loading && (
        <div className="absolute inset-0 flex items-center justify-center bg-[#0d1117]/80 z-20">
          <div className="rounded-xl border border-white/10 bg-[#161b22] px-6 py-4 text-sm text-slate-200">
            Loading 6 character GLBs, Rig_Medium animations &amp; 8 weapon GLTFs...
          </div>
        </div>
      )}

      {/* Compatibility Report Slide-Down Drawer */}
      {showReportDrawer && report && (
        <div className="absolute top-24 right-4 z-20 w-[min(560px,92vw)] max-h-[65vh] overflow-y-auto rounded-xl border border-white/15 bg-[#11161f]/95 p-4 shadow-2xl">
          <div className="flex items-center justify-between border-b border-white/10 pb-2.5 mb-3">
            <div>
              <h2 className="font-display text-sm font-semibold text-slate-100">
                Asset Compatibility Report
              </h2>
              <p className="text-xs text-slate-400">
                {report.allAssetsValid
                  ? 'All 6 characters, 2 animation packs, and 8 weapons passed verification.'
                  : 'Some assets reported warnings.'}
              </p>
            </div>
            <button
              onClick={() => setShowReportDrawer(false)}
              className="rounded-md px-2.5 py-1 text-xs text-slate-300 hover:bg-white/10 cursor-pointer"
            >
              Close
            </button>
          </div>

          <div className="space-y-3 text-xs">
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="border-b border-white/10 text-slate-400">
                    <th className="py-1.5 pr-2">Hero</th>
                    <th className="py-1.5 pr-2">Bones</th>
                    <th className="py-1.5 pr-2">Bounds (m)</th>
                    <th className="py-1.5 pr-2">Clips</th>
                    <th className="py-1.5">Status</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-white/5 font-mono-tabular">
                  {report.characters.map((c) => (
                    <tr key={c.id} className="text-slate-200">
                      <td className="py-1.5 pr-2 font-sans font-medium">{c.name}</td>
                      <td className="py-1.5 pr-2">{c.boneCount}</td>
                      <td className="py-1.5 pr-2">
                        {c.boundsSize[0]}×{c.boundsSize[1]}×{c.boundsSize[2]}
                      </td>
                      <td className="py-1.5 pr-2">
                        {c.compatibleClipsCount}/{c.totalClipsCount}
                      </td>
                      <td className="py-1.5">
                        {c.loaded && c.hasRequiredBones && c.weaponLoaded ? (
                          <span className="text-emerald-400">OK</span>
                        ) : (
                          <span className="text-rose-400">ERR</span>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            <div className="border-t border-white/10 pt-2.5">
              <div className="text-slate-400 font-medium mb-1">Animation Packs</div>
              {report.animationPacks.map((p) => (
                <div key={p.path} className="flex items-center justify-between py-1 text-slate-300">
                  <span className="truncate max-w-[340px] font-mono-tabular">{p.path.split('/').pop()}</span>
                  <span className="font-mono-tabular text-emerald-400">{p.clipNames.length} clips</span>
                </div>
              ))}
            </div>

            <div className="border-t border-white/10 pt-2.5">
              <div className="text-slate-400 font-medium mb-1">Weapons Verified</div>
              <div className="grid grid-cols-2 gap-1.5">
                {report.weaponsChecked.map((w) => (
                  <div key={w.name} className="flex items-center justify-between rounded bg-white/5 px-2 py-1">
                    <span className="font-mono-tabular text-slate-300">{w.name}</span>
                    <span className={w.loaded ? 'text-emerald-400' : 'text-rose-400'}>
                      {w.loaded ? 'Loaded' : 'Missing'}
                    </span>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Unified Bottom Control Dock */}
      <div className="absolute bottom-5 left-1/2 -translate-x-1/2 w-[min(960px,95vw)] rounded-xl border border-white/15 bg-[#11161f]/95 px-4 py-3 shadow-2xl">
        <div className="flex flex-col gap-3 md:flex-row md:items-center md:justify-between">
          {/* Character Quick Tabs */}
          <div className="flex flex-wrap items-center gap-1.5">
            {CHARACTER_LIST.map((char) => (
              <button
                key={char.id}
                onClick={() => setSelectedId(char.id)}
                className={`px-3 py-1.5 rounded-lg text-xs font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                  selectedId === char.id
                    ? 'bg-amber-500 text-slate-950 font-semibold'
                    : 'bg-white/5 text-slate-300 hover:bg-white/10'
                }`}
              >
                {char.name}
              </button>
            ))}
          </div>

          {/* Animation Clip & Weapon Controls */}
          <div className="flex flex-wrap items-center gap-2">
            <label className="text-xs text-slate-400">Clip:</label>
            <select
              value={selectedClip}
              onChange={(e) => setSelectedClip(e.target.value)}
              className="rounded-lg border border-white/15 bg-[#0d1117] px-2.5 py-1.5 text-xs text-slate-200 focus:outline-none focus:border-amber-500"
            >
              {availableClips.map((clip) => (
                <option key={clip} value={clip}>
                  {clip}
                </option>
              ))}
            </select>

            <button
              onClick={() => setAttachWeapons((v) => !v)}
              className={`flex items-center gap-1.5 rounded-lg border px-3 py-1.5 text-xs font-medium transition-colors cursor-pointer ${
                attachWeapons
                  ? 'border-amber-500/50 bg-amber-500/15 text-amber-200'
                  : 'border-white/15 bg-white/5 text-slate-300'
              }`}
            >
              <Swords className="h-3.5 w-3.5" />
              <span>{attachWeapons ? 'Weapons On' : 'Weapons Off'}</span>
            </button>

            <button
              onClick={() => setSelectedClip('Idle_A')}
              title="Reset animation"
              className="flex items-center gap-1 rounded-lg border border-white/15 bg-white/5 px-2.5 py-1.5 text-xs text-slate-300 hover:bg-white/10 cursor-pointer"
            >
              <RotateCcw className="h-3.5 w-3.5" />
            </button>
          </div>
        </div>

        {/* Selected Character Inspector Line */}
        <div className="mt-2.5 pt-2.5 border-t border-white/10 flex flex-wrap items-center justify-between gap-2 text-xs text-slate-300">
          <div className="flex flex-wrap items-center gap-2">
            <span className="font-semibold text-slate-100">{selectedSpec.name}</span>
            <span aria-hidden="true">·</span>
            <span className="text-amber-300">{selectedSpec.classTitle}</span>
            <span aria-hidden="true">·</span>
            <span className="text-slate-400">
              {selectedSpec.primaryWeapon.name}
              {selectedSpec.secondaryWeapon ? ` & ${selectedSpec.secondaryWeapon.name}` : ''}
            </span>
          </div>
          {selectedReport && (
            <div className="flex items-center gap-3 font-mono-tabular text-slate-400">
              <span>{selectedReport.boneCount} bones</span>
              <span aria-hidden="true">/</span>
              <span>{selectedReport.compatibleClipsCount} compatible clips</span>
              <span aria-hidden="true">/</span>
              <span className="text-emerald-400 flex items-center gap-1">
                {selectedReport.hasRequiredBones ? (
                  <>
                    <CheckCircle2 className="h-3.5 w-3.5" /> Verified
                  </>
                ) : (
                  <>
                    <AlertTriangle className="h-3.5 w-3.5 text-amber-400" /> Check Rig
                  </>
                )}
              </span>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
