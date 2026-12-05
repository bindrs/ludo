import React, { useEffect, useRef, useState } from 'react';
import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { Cpu, User, Swords, Play, Sparkles } from 'lucide-react';
import {
  CHARACTER_LIST,
  CHARACTER_REGISTRY,
  FACTION_COLORS,
  FACTION_COLOR_LIST,
} from '../assets/characterRegistry';
import { characterAssetLoader, type LoadedCharacterInstance } from '../assets/characterLoader';
import { createStudioRenderer, detectSoftwareWebGL, scheduleSoftwareFrame, setupStudioEnvironment } from '../three/renderUtils';
import { soundEffects } from '../three/soundEffects';
import { AbilityIcon } from './AbilityIcon';
import type {
  CharacterId,
  FactionColorId,
  GameMode,
  LudoRulesConfig,
  PlayerSlotConfig,
  TokenPresentation,
} from '../types/game';

interface CharacterSelectViewProps {
  playerCount: 2 | 3 | 4;
  onChangePlayerCount: (count: 2 | 3 | 4) => void;
  players: PlayerSlotConfig[];
  onChangePlayers: (players: PlayerSlotConfig[]) => void;
  rulesConfig: LudoRulesConfig;
  onChangeRulesConfig: (rules: LudoRulesConfig) => void;
  onStartMatch: () => void;
}

export const CharacterSelectView: React.FC<CharacterSelectViewProps> = ({
  playerCount,
  onChangePlayerCount,
  players,
  onChangePlayers,
  rulesConfig,
  onChangeRulesConfig,
  onStartMatch,
}) => {
  const [activeSlotIndex, setActiveSlotIndex] = useState<number>(0);
  const [autoRotate, setAutoRotate] = useState<boolean>(true);
  const previewMountRef = useRef<HTMLDivElement | null>(null);
  const currentHeroRef = useRef<LoadedCharacterInstance | null>(null);
  const weaponDisplayRef = useRef<THREE.Group | null>(null);
  const stageGroupRef = useRef<THREE.Group | null>(null);
  const pedestalRingRef = useRef<THREE.Mesh | null>(null);
  const sceneRef = useRef<THREE.Scene | null>(null);
  const autoRotateRef = useRef<boolean>(true);
  autoRotateRef.current = autoRotate;

  const activeSlot = players[activeSlotIndex] ?? players[0];
  const activeChar = CHARACTER_REGISTRY[activeSlot.characterId];
  const activeColor = FACTION_COLORS[activeSlot.colorId];

  // Clamp activeSlotIndex if playerCount shrinks
  useEffect(() => {
    if (activeSlotIndex >= playerCount) {
      setActiveSlotIndex(0);
    }
  }, [playerCount, activeSlotIndex]);

  // Initialize 3D character + weapon preview stage once
  useEffect(() => {
    const container = previewMountRef.current;
    if (!container) return;

    let disposed = false;
    let frameId = 0;
    const isSoftwareGl = detectSoftwareWebGL();
    const renderer = createStudioRenderer(container, isSoftwareGl);

    const scene = new THREE.Scene();
    scene.background = new THREE.Color(0x0f1520);
    scene.fog = new THREE.Fog(0x0f1520, 8, 20);
    sceneRef.current = scene;
    const envTex = setupStudioEnvironment(renderer, scene);

    const camera = new THREE.PerspectiveCamera(
      36,
      (container.clientWidth || 640) / (container.clientHeight || 480),
      0.1,
      50
    );
    camera.position.set(0, 2.2, 5.3);

    const controls = new OrbitControls(camera, renderer.domElement);
    controls.enableDamping = !isSoftwareGl;
    controls.dampingFactor = 0.06;
    controls.enablePan = false;
    controls.target.set(0.35, 1.05, 0);
    controls.minDistance = 3.2;
    controls.maxDistance = 8.5;
    controls.maxPolarAngle = Math.PI * 0.52;

    const hemi = new THREE.HemisphereLight(0x93c5fd, 0x1e293b, 0.85);
    scene.add(hemi);

    const keyLight = new THREE.DirectionalLight(0xfff1d6, 2.3);
    keyLight.position.set(4, 8, 5);
    keyLight.castShadow = !isSoftwareGl;
    keyLight.shadow.mapSize.set(1024, 1024);
    keyLight.shadow.bias = -0.0005;
    keyLight.shadow.normalBias = 0.02;
    scene.add(keyLight);

    const rimLight = new THREE.DirectionalLight(0x60a5fa, 1.1);
    rimLight.position.set(-4, 5, -5);
    scene.add(rimLight);

    // Main turntable stage group
    const stageGroup = new THREE.Group();
    scene.add(stageGroup);
    stageGroupRef.current = stageGroup;

    const pedestal = new THREE.Mesh(
      new THREE.CylinderGeometry(1.15, 1.3, 0.28, 36),
      new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.5, metalness: 0.35 })
    );
    pedestal.position.y = 0.14;
    pedestal.receiveShadow = true;
    stageGroup.add(pedestal);

    const ring = new THREE.Mesh(
      new THREE.RingGeometry(1.12, 1.24, 48),
      new THREE.MeshBasicMaterial({
        color: 0xf59e0b,
        side: THREE.DoubleSide,
        transparent: true,
        opacity: 0.9,
      })
    );
    ring.rotation.x = -Math.PI / 2;
    ring.position.y = 0.29;
    stageGroup.add(ring);
    pedestalRingRef.current = ring;

    // Weapon showcase plinth beside the hero
    const weaponPlinth = new THREE.Mesh(
      new THREE.CylinderGeometry(0.45, 0.52, 0.55, 24),
      new THREE.MeshStandardMaterial({ color: 0x161f2e, roughness: 0.45, metalness: 0.4 })
    );
    weaponPlinth.position.set(1.6, 0.275, 0.2);
    weaponPlinth.receiveShadow = true;
    scene.add(weaponPlinth);

    const weaponDisplay = new THREE.Group();
    weaponDisplay.position.set(1.6, 1.05, 0.2);
    scene.add(weaponDisplay);
    weaponDisplayRef.current = weaponDisplay;

    const floor = new THREE.Mesh(
      new THREE.CircleGeometry(7, 48),
      new THREE.MeshStandardMaterial({ color: 0x0b1018, roughness: 0.85, metalness: 0.1 })
    );
    floor.rotation.x = -Math.PI / 2;
    floor.receiveShadow = true;
    scene.add(floor);

    const resizeObserver = new ResizeObserver(() => {
      if (!container) return;
      const w = container.clientWidth || 640;
      const h = container.clientHeight || 480;
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
      renderer.setSize(w, h);
    });
    resizeObserver.observe(container);

    const clock = new THREE.Clock();
    let elapsed = 0;

    const tick = () => {
      if (disposed) return;
      const delta = Math.min(clock.getDelta(), 0.1);
      elapsed += delta;

      if (currentHeroRef.current) {
        currentHeroRef.current.mixer.update(delta);
      }
      if (autoRotateRef.current && stageGroupRef.current) {
        stageGroupRef.current.rotation.y += delta * 0.45;
      }
      if (weaponDisplayRef.current) {
        weaponDisplayRef.current.rotation.y += delta * 0.9;
        weaponDisplayRef.current.position.y = 1.05 + Math.sin(elapsed * 2.2) * 0.06;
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
      resizeObserver.disconnect();
      controls.dispose();
      envTex.dispose();
      renderer.dispose();
      if (renderer.domElement.parentNode === container) {
        container.removeChild(renderer.domElement);
      }
    };
  }, []);

  // Load & play intro animation whenever selected character or faction color changes
  useEffect(() => {
    let cancelled = false;
    const stage = stageGroupRef.current;
    const weaponDisplay = weaponDisplayRef.current;
    if (!stage || !weaponDisplay) return;

    if (pedestalRingRef.current) {
      (pedestalRingRef.current.material as THREE.MeshBasicMaterial).color.setHex(
        activeColor.hexNumber
      );
    }

    (async () => {
      const hero = await characterAssetLoader.instantiateCharacter(activeSlot.characterId, {
        attachWeapons: true,
        tintHex: activeColor.hexNumber,
      });
      if (cancelled) return;

      if (currentHeroRef.current) {
        stage.remove(currentHeroRef.current.root);
        currentHeroRef.current.mixer.stopAllAction();
      }

      hero.root.position.set(0, 0.28, 0);
      hero.root.scale.setScalar(1.05);
      stage.add(hero.root);
      currentHeroRef.current = hero;

      // Play introduction animation once, then blend smoothly back to idle
      const introAction = characterAssetLoader.playAnimation(hero, activeChar.introAnimation, {
        loop: false,
        fadeDuration: 0.15,
      });

      const onFinished = () => {
        if (!cancelled && currentHeroRef.current === hero) {
          characterAssetLoader.playAnimation(hero, activeChar.idleAnimation, {
            loop: true,
            fadeDuration: 0.35,
          });
        }
        hero.mixer.removeEventListener('finished', onFinished);
      };
      if (introAction) {
        hero.mixer.addEventListener('finished', onFinished);
      }

      // Showcase weapon on side plinth
      while (weaponDisplay.children.length > 0) {
        weaponDisplay.remove(weaponDisplay.children[0]);
      }
      try {
        const w1 = await characterAssetLoader.loadWeaponModel(activeChar.primaryWeapon.path);
        if (cancelled) return;
        w1.scale.setScalar(1.35);
        w1.rotation.z = Math.PI * 0.15;
        weaponDisplay.add(w1);

        if (activeChar.secondaryWeapon) {
          const w2 = await characterAssetLoader.loadWeaponModel(activeChar.secondaryWeapon.path);
          if (cancelled) return;
          w2.scale.setScalar(1.1);
          w2.position.set(0.35, -0.1, 0.2);
          weaponDisplay.add(w2);
        }
      } catch (err) {
        console.warn('Weapon preview load warning:', err);
      }
    })();

    return () => {
      cancelled = true;
    };
  }, [activeSlot.characterId, activeColor.hexNumber, activeChar]);

  const handleSelectCharacter = (charId: CharacterId) => {
    soundEffects.playSelect();
    // Ensure distinct characters across active players by swapping if another active slot holds charId
    const next = players.map((p) => ({ ...p }));
    const existingOwner = next.find(
      (p, idx) => idx < playerCount && idx !== activeSlotIndex && p.characterId === charId
    );
    if (existingOwner) {
      existingOwner.characterId = next[activeSlotIndex].characterId;
    }
    next[activeSlotIndex].characterId = charId;
    onChangePlayers(next);
  };

  const handleSelectColor = (colorId: FactionColorId) => {
    soundEffects.playSelect();
    const next = players.map((p) => ({ ...p }));
    const existingOwner = next.find(
      (p, idx) => idx < playerCount && idx !== activeSlotIndex && p.colorId === colorId
    );
    if (existingOwner) {
      existingOwner.colorId = next[activeSlotIndex].colorId;
    }
    next[activeSlotIndex].colorId = colorId;
    onChangePlayers(next);
  };

  const handleToggleAI = (slotIndex: number) => {
    const next = players.map((p, idx) =>
      idx === slotIndex
        ? {
            ...p,
            isAI: !p.isAI,
            name: !p.isAI ? `Bot ${idx + 1}` : `Player ${idx + 1}`,
          }
        : p
    );
    onChangePlayers(next);
  };

  const handleRenameActive = (name: string) => {
    const next = players.map((p, idx) => (idx === activeSlotIndex ? { ...p, name } : p));
    onChangePlayers(next);
  };

  const handleModeChange = (mode: GameMode) => {
    soundEffects.playSelect();
    onChangeRulesConfig({ ...rulesConfig, mode });
  };

  const handleTokenPresentationChange = (tokenPresentation: TokenPresentation) => {
    soundEffects.playSelect();
    onChangeRulesConfig({ ...rulesConfig, tokenPresentation });
  };

  return (
    <div className="min-h-[calc(100vh-57px)] bg-[#0d1117] px-4 py-5 md:px-6 lg:px-8">
      <div className="mx-auto max-w-[1360px] space-y-5">
        {/* Top Controls Row: Match Size & Player Roster */}
        <div className="flex flex-col gap-3 rounded-xl border border-white/10 bg-[#11161f] p-4 lg:flex-row lg:items-center lg:justify-between">
          <div className="flex flex-wrap items-center gap-3">
            <span className="text-xs font-medium text-slate-400">Match Size:</span>
            <div className="flex items-center gap-1 rounded-lg bg-[#0d1117] p-1 border border-white/10">
              {([2, 3, 4] as const).map((count) => (
                <button
                  key={count}
                  onClick={() => onChangePlayerCount(count)}
                  className={`px-3 py-1.5 rounded-md text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
                    playerCount === count
                      ? 'bg-amber-500 text-slate-950'
                      : 'text-slate-300 hover:text-white'
                  }`}
                >
                  {count} Players
                </button>
              ))}
            </div>
          </div>

          {/* Player Slots Tabs */}
          <div className="grid grid-cols-2 gap-2 sm:flex sm:flex-wrap sm:items-center">
            {players.slice(0, playerCount).map((slot, idx) => {
              const cSpec = CHARACTER_REGISTRY[slot.characterId];
              const fColor = FACTION_COLORS[slot.colorId];
              const isSelected = idx === activeSlotIndex;
              return (
                <div
                  key={slot.slotIndex}
                  className={`flex items-center gap-2 rounded-lg border px-3 py-2 transition-colors ${
                    isSelected
                      ? 'border-amber-400/70 bg-amber-500/10'
                      : 'border-white/10 bg-[#0d1117] hover:border-white/25'
                  }`}
                >
                  <button
                    onClick={() => setActiveSlotIndex(idx)}
                    className="flex items-center gap-2 text-left cursor-pointer"
                  >
                    <span
                      className="h-3 w-3 rounded-sm shrink-0"
                      style={{ backgroundColor: fColor.hex }}
                    />
                    <div>
                      <div className="text-xs font-semibold text-slate-100 whitespace-nowrap">
                        P{idx + 1} · {slot.name || `Player ${idx + 1}`}
                      </div>
                      <div className="text-[11px] text-slate-400 whitespace-nowrap">
                        {cSpec.name} · {slot.isAI ? 'AI' : 'Human'}
                      </div>
                    </div>
                  </button>
                  <button
                    onClick={() => handleToggleAI(idx)}
                    title={slot.isAI ? 'Switch to Human' : 'Switch to AI'}
                    className="ml-1 rounded p-1.5 text-slate-300 hover:bg-white/10 cursor-pointer"
                  >
                    {slot.isAI ? <Cpu className="h-3.5 w-3.5 text-cyan-400" /> : <User className="h-3.5 w-3.5 text-emerald-400" />}
                  </button>
                </div>
              );
            })}
          </div>

          <button
            onClick={onStartMatch}
            className="flex items-center justify-center gap-2 rounded-lg bg-amber-500 px-5 py-2.5 text-sm font-semibold text-slate-950 hover:bg-amber-400 transition-colors cursor-pointer whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-amber-400"
          >
            <Play className="h-4 w-4" />
            <span>Start Match</span>
          </button>
        </div>

        {/* Rules Mode, Token Style & Player Name Strip */}
        <div className="grid grid-cols-1 gap-4 rounded-xl border border-white/10 bg-[#11161f] p-4 md:grid-cols-12 md:items-center">
          <div className="md:col-span-4 space-y-1.5">
            <label htmlFor="active-player-name" className="block text-xs font-medium text-slate-400">
              Player {activeSlotIndex + 1} Label
            </label>
            <input
              id="active-player-name"
              type="text"
              maxLength={18}
              value={activeSlot.name}
              onChange={(e) => handleRenameActive(e.target.value)}
              placeholder={`Player ${activeSlotIndex + 1}`}
              className="w-full rounded-lg border border-white/15 bg-[#0d1117] px-3 py-2 text-xs text-slate-100 placeholder:text-slate-500 focus:border-amber-400 focus:outline-none"
            />
          </div>

          <div className="md:col-span-4 space-y-1.5">
            <div className="text-xs font-medium text-slate-400">Rule Set</div>
            <div className="flex items-center gap-1 rounded-lg border border-white/10 bg-[#0d1117] p-1">
              <button
                onClick={() => handleModeChange('classic')}
                className={`flex-1 rounded-md px-3 py-1.5 text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
                  rulesConfig.mode === 'classic'
                    ? 'bg-amber-500 text-slate-950'
                    : 'text-slate-300 hover:text-white'
                }`}
              >
                Classic Ludo
              </button>
              <button
                onClick={() => handleModeChange('hero_powers')}
                className={`flex-1 rounded-md px-3 py-1.5 text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
                  rulesConfig.mode === 'hero_powers'
                    ? 'bg-amber-500 text-slate-950'
                    : 'text-slate-300 hover:text-white'
                }`}
              >
                Hero Powers
              </button>
            </div>
          </div>

          <div className="md:col-span-4 space-y-1.5">
            <div className="text-xs font-medium text-slate-400">Board Pieces</div>
            <div className="flex items-center gap-1 rounded-lg border border-white/10 bg-[#0d1117] p-1">
              <button
                onClick={() => handleTokenPresentationChange('heroes')}
                className={`flex-1 rounded-md px-3 py-1.5 text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
                  rulesConfig.tokenPresentation === 'heroes'
                    ? 'bg-amber-500 text-slate-950'
                    : 'text-slate-300 hover:text-white'
                }`}
              >
                Hero Models
              </button>
              <button
                onClick={() => handleTokenPresentationChange('pawns')}
                className={`flex-1 rounded-md px-3 py-1.5 text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
                  rulesConfig.tokenPresentation === 'pawns'
                    ? 'bg-amber-500 text-slate-950'
                    : 'text-slate-300 hover:text-white'
                }`}
              >
                Classic Pawns
              </button>
            </div>
          </div>

          <div className="md:col-span-12 flex flex-wrap items-center gap-4 border-t border-white/10 pt-3 text-xs text-slate-300">
            <label className="flex items-center gap-2 cursor-pointer">
              <input
                type="checkbox"
                checked={rulesConfig.maxConsecutiveSixes === 3}
                onChange={(e) =>
                  onChangeRulesConfig({
                    ...rulesConfig,
                    maxConsecutiveSixes: e.target.checked ? 3 : 0,
                  })
                }
                className="accent-amber-500 rounded cursor-pointer"
              />
              <span>Triple-6 forfeits turn</span>
            </label>
            <label className="flex items-center gap-2 cursor-pointer">
              <input
                type="checkbox"
                checked={rulesConfig.safeSquaresEnabled}
                onChange={(e) =>
                  onChangeRulesConfig({ ...rulesConfig, safeSquaresEnabled: e.target.checked })
                }
                className="accent-amber-500 rounded cursor-pointer"
              />
              <span>Safe star &amp; start squares</span>
            </label>
            <label className="flex items-center gap-2 cursor-pointer">
              <input
                type="checkbox"
                checked={rulesConfig.blockadeBlocksOpponents}
                onChange={(e) =>
                  onChangeRulesConfig({
                    ...rulesConfig,
                    blockadeBlocksOpponents: e.target.checked,
                  })
                }
                className="accent-amber-500 rounded cursor-pointer"
              />
              <span>Paired tokens form blockade</span>
            </label>
            <label className="flex items-center gap-2 cursor-pointer">
              <input
                type="checkbox"
                checked={rulesConfig.trapsEnabled}
                onChange={(e) =>
                  onChangeRulesConfig({
                    ...rulesConfig,
                    trapsEnabled: e.target.checked,
                  })
                }
                className="accent-amber-500 rounded cursor-pointer"
              />
              <span>Board traps &amp; hazards (8 tiles)</span>
            </label>
          </div>
        </div>

        {/* Main 2-Column Split: 3D Stage + Character & Color Grid */}
        <div className="grid grid-cols-1 gap-5 lg:grid-cols-12 lg:items-stretch">
          {/* Left: Full 3D Character & Weapon Preview */}
          <div className="lg:col-span-5 flex flex-col rounded-xl border border-white/10 bg-[#11161f] overflow-hidden">
            <div className="relative h-[340px] sm:h-[400px] lg:h-[430px] w-full bg-[#0f1520]">
              <div ref={previewMountRef} className="w-full h-full" />
              <div className="absolute top-3 left-3 flex items-center gap-2 text-xs text-slate-300 bg-[#0d1117]/80 px-3 py-1.5 rounded-lg border border-white/10">
                <span>Player {activeSlotIndex + 1} Preview</span>
                <span aria-hidden="true">·</span>
                <span style={{ color: activeColor.lightHex }}>{activeColor.name}</span>
              </div>
              <button
                onClick={() => setAutoRotate((v) => !v)}
                className="absolute top-3 right-3 rounded-lg border border-white/10 bg-[#0d1117]/80 px-2.5 py-1.5 text-xs text-slate-300 hover:text-white cursor-pointer"
              >
                {autoRotate ? 'Pause Turn' : 'Auto Turn'}
              </button>
            </div>

            {/* Personality & Ability Dossier */}
            <div className="flex-1 p-5 space-y-4 border-t border-white/10">
              <div className="flex items-start justify-between gap-3">
                <div>
                  <div className="text-xs text-amber-400 font-medium">
                    {activeChar.classTitle}
                  </div>
                  <h2 className="font-display text-2xl font-bold text-slate-100">
                    {activeChar.name}
                  </h2>
                </div>
                <div className="text-right text-xs text-slate-400">
                  <div className="flex items-center justify-end gap-1.5 text-slate-200 font-medium">
                    <Swords className="h-3.5 w-3.5 text-amber-400" />
                    <span>{activeChar.primaryWeapon.name}</span>
                  </div>
                  {activeChar.secondaryWeapon && (
                    <div>+ {activeChar.secondaryWeapon.name}</div>
                  )}
                </div>
              </div>

              <p className="text-sm leading-relaxed text-slate-300">
                {activeChar.description}
              </p>

              <p className="text-xs italic text-slate-400">
                “{activeChar.personalityQuote}”
              </p>

              {/* Special Ability Box */}
              <div className="rounded-lg border border-white/10 bg-[#0d1117] p-3.5">
                <div className="flex items-center gap-2.5">
                  <div
                    className="flex h-9 w-9 items-center justify-center rounded-lg border border-white/10 shrink-0"
                    style={{
                      backgroundColor: `${activeChar.accentHex}22`,
                      color: activeChar.accentHex,
                    }}
                  >
                    <AbilityIcon abilityId={activeChar.abilityId} className="w-5 h-5" />
                  </div>
                  <div>
                    <div className="flex items-center gap-2 text-xs text-slate-400">
                      <span>Special Ability</span>
                      <span aria-hidden="true">·</span>
                      <span className="font-mono-tabular text-amber-300">2 Charges</span>
                    </div>
                    <div className="text-sm font-semibold text-slate-100">
                      {activeChar.abilityName}
                    </div>
                  </div>
                </div>
                <p className="mt-2 text-xs leading-relaxed text-slate-300">
                  {activeChar.abilityShortSummary}
                </p>
              </div>
            </div>
          </div>

          {/* Right: 6 Hero Cards + 6 Faction Colors */}
          <div className="lg:col-span-7 flex flex-col justify-between gap-5">
            <div className="rounded-xl border border-white/10 bg-[#11161f] p-5 space-y-4">
              <div className="flex items-center justify-between">
                <div>
                  <h3 className="font-display text-lg font-semibold text-slate-100">
                    Choose Hero for Player {activeSlotIndex + 1}
                  </h3>
                  <p className="text-xs text-slate-400">
                    All six adventurers are unlocked for any player slot.
                  </p>
                </div>
                <div className="text-xs text-slate-400 font-mono-tabular">
                  6 Classes
                </div>
              </div>

              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                {CHARACTER_LIST.map((char) => {
                  const isSelectedByActive = activeSlot.characterId === char.id;
                  const takenBySlot = players.findIndex(
                    (p, idx) => idx < playerCount && idx !== activeSlotIndex && p.characterId === char.id
                  );

                  return (
                    <button
                      key={char.id}
                      onClick={() => handleSelectCharacter(char.id)}
                      className={`group flex flex-col justify-between rounded-xl border p-4 text-left transition-all cursor-pointer ${
                        isSelectedByActive
                          ? 'border-amber-400 bg-amber-500/10 shadow-md'
                          : 'border-white/10 bg-[#0d1117] hover:border-white/25 hover:bg-[#151c28]'
                      }`}
                    >
                      <div className="flex items-start justify-between gap-2">
                        <div>
                          <div className="text-xs font-medium" style={{ color: char.accentHex }}>
                            {char.classTitle}
                          </div>
                          <div className="font-display text-base font-bold text-slate-100 mt-0.5">
                            {char.name}
                          </div>
                        </div>
                        <div
                          className="flex h-8 w-8 items-center justify-center rounded-lg border border-white/10 shrink-0"
                          style={{
                            backgroundColor: `${char.accentHex}20`,
                            color: char.accentHex,
                          }}
                        >
                          <AbilityIcon abilityId={char.abilityId} className="w-4 h-4" />
                        </div>
                      </div>

                      <div className="mt-3 text-xs text-slate-300 leading-relaxed">
                        <span className="font-semibold text-slate-200">{char.abilityName}: </span>
                        {char.abilityShortSummary}
                      </div>

                      <div className="mt-3 pt-2.5 border-t border-white/5 flex items-center justify-between text-[11px] text-slate-400">
                        <span>{char.primaryWeapon.name}</span>
                        {isSelectedByActive ? (
                          <span className="text-amber-300 font-semibold flex items-center gap-1">
                            <Sparkles className="h-3 w-3" /> Selected
                          </span>
                        ) : takenBySlot >= 0 ? (
                          <span className="text-slate-400">Assigned to P{takenBySlot + 1} (Swap)</span>
                        ) : (
                          <span className="text-slate-400 group-hover:text-slate-200">Select</span>
                        )}
                      </div>
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Heraldic Faction Colors (Unrestricted beyond 4 default Ludo colors) */}
            <div className="rounded-xl border border-white/10 bg-[#11161f] p-5">
              <div className="flex flex-wrap items-center justify-between gap-2 mb-3">
                <div>
                  <h3 className="font-display text-sm font-semibold text-slate-100">
                    Heraldic Banner Color
                  </h3>
                  <p className="text-xs text-slate-400">
                    Pick any banner color for Player {activeSlotIndex + 1} — not restricted to 4 Ludo defaults.
                  </p>
                </div>
              </div>
              <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-3 md:grid-cols-6">
                {FACTION_COLOR_LIST.map((color) => {
                  const isCurrent = activeSlot.colorId === color.id;
                  const usedBy = players.findIndex(
                    (p, idx) => idx < playerCount && idx !== activeSlotIndex && p.colorId === color.id
                  );
                  return (
                    <button
                      key={color.id}
                      onClick={() => handleSelectColor(color.id)}
                      className={`flex items-center gap-2 rounded-lg border px-3 py-2 text-xs transition-colors cursor-pointer ${
                        isCurrent
                          ? 'border-amber-400 bg-white/10 text-white font-semibold'
                          : 'border-white/10 bg-[#0d1117] text-slate-300 hover:border-white/25'
                      }`}
                    >
                      <span
                        className="h-3.5 w-3.5 rounded-sm shrink-0"
                        style={{ backgroundColor: color.hex }}
                      />
                      <span className="truncate">
                        {color.name.split(' ')[0]}
                        {usedBy >= 0 ? ` (P${usedBy + 1})` : ''}
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
