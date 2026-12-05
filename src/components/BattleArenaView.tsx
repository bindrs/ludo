import React, { useCallback, useEffect, useRef, useState } from 'react';
import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import {
  ChevronLeft,
  ChevronRight,
  Compass,
  Dices,
  Eye,
  Pause,
  RotateCcw,
  ScrollText,
  SlidersHorizontal,
  Trophy,
  Volume2,
  VolumeX,
  X,
} from 'lucide-react';
import {
  CHARACTER_REGISTRY,
  FACTION_COLORS,
} from '../assets/characterRegistry';
import { characterAssetLoader, type LoadedCharacterInstance } from '../assets/characterLoader';
import { abilityAnimationController } from '../engine/abilities/AbilityAnimationController';
import { AbilityRegistry } from '../engine/abilities/AbilityRegistry';
import { characterAbilityManager } from '../engine/abilities/CharacterAbilityManager';
import {
  BOARD_WORLD_SPAN,
  FINISH_PROGRESS,
  HOME_STRETCH_GRID,
  TERRITORY_CONFIGS,
  TILE_SIZE,
  getCornerIndexForPlayer,
  getTokenWorldPosition,
  gridToWorld,
} from '../engine/ludoBoard';
import {
  chooseAIAbilityAction,
  chooseAIDieAndMove,
  chooseAITokenMove,
  createInitialGameState,
  moveTokenAuthoritative,
  rollDiceAuthoritative,
  selectActiveDieAuthoritative,
  skipTurnIfNoMoves,
} from '../engine/ludoEngine';
import {
  createBoardMaterialPalette,
  createRoundedPlateGeometry,
} from '../three/BoardMaterials';
import type { KingdomColorKey } from '../three/EnvironmentAssetRegistry';
import { createMedievalEnvironment } from '../three/MedievalEnvironment';
import {
  createStudioRenderer,
  detectSoftwareWebGL,
  scheduleSoftwareFrame,
  setupStudioEnvironment,
} from '../three/renderUtils';
import { createSkyEnvironment } from '../three/SkyEnvironment';
import { soundEffects } from '../three/soundEffects';
import { VfxManager } from '../three/VfxManager';
import type {
  AbilityExecutionResult,
  AbilityId,
  BoardTrapState,
  CharacterId,
  LudoGameState,
  LudoRulesConfig,
  PlayerSlotConfig,
  TokenState,
  UserSettings,
} from '../types/game';
import { AbilityIcon } from './AbilityIcon';
import { SettingsModal } from './SettingsModal';
import { buildBoardPath } from './board/BoardPath';
import {
  buildBoardTraps,
  type TrapVisualHandle,
  updateBoardTrapsVisuals,
} from './board/BoardTraps';
import { buildCentralHome } from './board/CentralHome';
import { buildHomeArea } from './board/HomeArea';
import { buildTokenBaseMesh, createSharedTokenGeometries } from './board/TokenBase';

interface BattleArenaViewProps {
  playerCount: 2 | 3 | 4;
  playerSlots: PlayerSlotConfig[];
  rulesConfig: LudoRulesConfig;
  userSettings: UserSettings;
  onChangeSettings: (next: UserSettings) => void;
  onExitToSelect: () => void;
  onExitToMenu: () => void;
}

interface TokenVisual {
  tokenId: string;
  playerIndex: number;
  instance: LoadedCharacterInstance;
  baseRing: THREE.Mesh;
  highlightRing: THREE.Mesh;
  shieldMesh: THREE.Mesh;
  shadowMesh: THREE.Mesh;
  markMesh: THREE.Group;
  stunStarsGroup: THREE.Group;
  hitBox: THREE.Mesh;
  targetPos: THREE.Vector3;
  isStepping: boolean;
}

function createDiceFaceTexture(pipCount: number): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 128;
  canvas.height = 128;
  const ctx = canvas.getContext('2d')!;

  ctx.fillStyle = '#f8fafc';
  ctx.fillRect(0, 0, 128, 128);
  ctx.strokeStyle = '#cbd5e1';
  ctx.lineWidth = 6;
  ctx.strokeRect(3, 3, 122, 122);

  ctx.fillStyle = pipCount === 1 ? '#dc2626' : '#0f172a';
  const pips: Record<number, [number, number][]> = {
    1: [[64, 64]],
    2: [[36, 36], [92, 92]],
    3: [[34, 34], [64, 64], [94, 94]],
    4: [[36, 36], [92, 36], [36, 92], [92, 92]],
    5: [[34, 34], [94, 34], [64, 64], [34, 94], [94, 94]],
    6: [[36, 30], [92, 30], [36, 64], [92, 64], [36, 98], [92, 98]],
  };

  for (const [x, y] of pips[pipCount] || []) {
    ctx.beginPath();
    ctx.arc(x, y, 11, 0, Math.PI * 2);
    ctx.fill();
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

const DICE_FACE_ROTATIONS: Record<number, [number, number, number]> = {
  1: [0, 0, Math.PI / 2],
  2: [0, 0, -Math.PI / 2],
  3: [0, 0, 0],
  4: [Math.PI, 0, 0],
  5: [-Math.PI / 2, 0, 0],
  6: [Math.PI / 2, 0, 0],
};

const DIE_SVG_PIPS: Record<number, [number, number][]> = {
  1: [[16, 16]],
  2: [[9, 9], [23, 23]],
  3: [[8, 8], [16, 16], [24, 24]],
  4: [[9, 9], [23, 9], [9, 23], [23, 23]],
  5: [[8, 8], [24, 8], [16, 16], [8, 24], [24, 24]],
  6: [[9, 7.5], [23, 7.5], [9, 16], [23, 16], [9, 24.5], [23, 24.5]],
};

const DieFaceBadge: React.FC<{ value: number | null }> = ({ value }) => {
  if (value === null) {
    return (
      <svg viewBox="0 0 32 32" className="h-7 w-7 shrink-0" aria-hidden="true">
        <rect x="2" y="2" width="28" height="28" rx="6" fill="#1e293b" stroke="#475569" strokeWidth="2" />
        <text x="16" y="20" textAnchor="middle" fill="#94a3b8" fontSize="14" fontWeight="bold">
          ?
        </text>
      </svg>
    );
  }
  const pips = DIE_SVG_PIPS[value] ?? [];
  return (
    <svg viewBox="0 0 32 32" className="h-7 w-7 shrink-0" aria-hidden="true">
      <rect x="1.5" y="1.5" width="29" height="29" rx="6" fill="#f8fafc" stroke="#cbd5e1" strokeWidth="2" />
      {pips.map(([cx, cy], idx) => (
        <circle
          key={idx}
          cx={cx}
          cy={cy}
          r="2.75"
          fill={value === 1 ? '#dc2626' : '#0f172a'}
        />
      ))}
    </svg>
  );
};

interface DieSlotInfo {
  value: number | null;
  remainingIdx: number | null;
  active: boolean;
  used: boolean;
}

function getDieSlotStatus(state: LudoGameState): [DieSlotInfo, DieSlotInfo] {
  if (!state.diceValues) {
    return [
      { value: null, remainingIdx: null, active: false, used: false },
      { value: null, remainingIdx: null, active: false, used: false },
    ];
  }
  const [d0, d1] = state.diceValues;
  if (state.remainingDice.length >= 2) {
    return [
      { value: d0, remainingIdx: 0, active: state.selectedDieIndex === 0, used: false },
      { value: d1, remainingIdx: 1, active: state.selectedDieIndex === 1, used: false },
    ];
  }
  if (state.remainingDice.length === 1) {
    const rem = state.remainingDice[0];
    if (d0 === rem && d1 !== rem) {
      return [
        { value: d0, remainingIdx: 0, active: true, used: false },
        { value: d1, remainingIdx: null, active: false, used: true },
      ];
    }
    return [
      { value: d0, remainingIdx: null, active: false, used: true },
      { value: d1, remainingIdx: 0, active: true, used: false },
    ];
  }
  return [
    { value: d0, remainingIdx: null, active: false, used: true },
    { value: d1, remainingIdx: null, active: false, used: true },
  ];
}

function computeArenaFitDistance(width: number, height: number): number {
  const aspect = Math.max(0.45, width / Math.max(1, height));
  const boardRadius = BOARD_WORLD_SPAN * 0.72;
  const vFovRad = THREE.MathUtils.degToRad(40);
  const tanHalfV = Math.tan(vFovRad / 2);
  const tanHalfH = tanHalfV * aspect;
  const limitingTan = Math.min(tanHalfV, tanHalfH);
  return Math.max(20, (boardRadius / limitingTan) * 1.08);
}

export const BattleArenaView: React.FC<BattleArenaViewProps> = ({
  playerCount,
  playerSlots,
  rulesConfig,
  userSettings,
  onChangeSettings,
  onExitToSelect,
  onExitToMenu,
}) => {
  const [gameState, setGameState] = useState<LudoGameState>(() =>
    createInitialGameState(playerSlots, playerCount, rulesConfig)
  );
  const [isAnimating, setIsAnimating] = useState<boolean>(false);
  const [dockCollapsed, setDockCollapsed] = useState<boolean>(false);
  const [showLogDrawer, setShowLogDrawer] = useState<boolean>(false);
  const [showSettingsModal, setShowSettingsModal] = useState<boolean>(false);
  const [showPauseModal, setShowPauseModal] = useState<boolean>(false);
  const [confirmRestart, setConfirmRestart] = useState<boolean>(false);
  const [contextLost, setContextLost] = useState<boolean>(false);
  const [victoryCinematic, setVictoryCinematic] = useState<boolean>(false);
  const [victoryBannerReady, setVictoryBannerReady] = useState<boolean>(false);
  const [bannerNotice, setBannerNotice] = useState<string | null>(null);
  const [cameraViewMode, setCameraViewMode] = useState<'board' | 'hero_pov'>('board');
  const [povTokenId, setPovTokenId] = useState<string>(() => {
    const humanPlayer = gameState.players.find((p) => !p.isAI);
    const targetPlayerIdx = humanPlayer ? humanPlayer.playerIndex : 0;
    return (
      gameState.tokens.find((t) => t.playerIndex === targetPlayerIdx)?.id ??
      gameState.tokens[0]?.id ??
      'p0_t0'
    );
  });

  const gameStateRef = useRef<LudoGameState>(gameState);
  gameStateRef.current = gameState;
  const isAnimatingRef = useRef<boolean>(false);
  isAnimatingRef.current = isAnimating;
  const settingsRef = useRef<UserSettings>(userSettings);
  settingsRef.current = userSettings;
  const cameraViewModeRef = useRef<'board' | 'hero_pov'>('board');
  cameraViewModeRef.current = cameraViewMode;
  const povTokenIdRef = useRef<string>(povTokenId);
  povTokenIdRef.current = povTokenId;
  const stepForwardDirRef = useRef<THREE.Vector3>(new THREE.Vector3(1, 0, 0));

  const mountRef = useRef<HTMLDivElement | null>(null);
  const tokenVisualsRef = useRef<Map<string, TokenVisual>>(new Map());
  const trapsVisualsRef = useRef<Map<string, TrapVisualHandle>>(new Map());
  const trapsVisualStateRef = useRef<BoardTrapState[]>(gameState.traps);
  const vfxRef = useRef<VfxManager | null>(null);
  const diceMeshRef = useRef<THREE.Mesh | null>(null);
  const diceMesh2Ref = useRef<THREE.Mesh | null>(null);
  const diceSpinRef = useRef<{ active: boolean; timer: number; targetValues: [number, number] }>({
    active: false,
    timer: 0,
    targetValues: [3, 5],
  });
  const cameraPresetRef = useRef<{ pos: THREE.Vector3; target: THREE.Vector3 } | null>(null);

  const getMyPlayerIndex = useCallback((state: LudoGameState): number => {
    const currPlayer = state.players[state.currentPlayerIndex];
    if (currPlayer && !currPlayer.isAI) return currPlayer.playerIndex;
    const firstHuman = state.players.find((p) => !p.isAI);
    return firstHuman ? firstHuman.playerIndex : 0;
  }, []);

  const showToast = useCallback((msg: string) => {
    setBannerNotice(msg);
  }, []);

  useEffect(() => {
    if (!bannerNotice) return;
    const t = window.setTimeout(() => setBannerNotice(null), 2600);
    return () => clearTimeout(t);
  }, [bannerNotice]);

  // Compute exact 3D board surface position for a token considering stacking
  const getTokenStackPosition = useCallback((state: LudoGameState, token: TokenState): THREE.Vector3 => {
    const player = state.players[token.playerIndex];
    const corner = getCornerIndexForPlayer(token.playerIndex, state.players.length);

    let stackIndex = 0;
    let stackCount = 1;
    if (token.progress >= 0 && token.progress < FINISH_PROGRESS) {
      const sameTile = state.tokens.filter((other) => {
        if (other.progress < 0 || other.progress >= FINISH_PROGRESS) return false;
        if (other.progress > 50 && token.progress > 50) {
          return other.playerIndex === token.playerIndex && other.progress === token.progress;
        }
        if (other.progress <= 50 && token.progress <= 50) {
          const pA = state.players[other.playerIndex];
          const gA = (pA.startTrackIndex + other.progress) % 52;
          const gB = (player.startTrackIndex + token.progress) % 52;
          return gA === gB;
        }
        return false;
      });
      stackCount = sameTile.length;
      stackIndex = Math.max(0, sameTile.findIndex((o) => o.id === token.id));
    }

    const [x, , z] = getTokenWorldPosition(
      corner,
      player.startTrackIndex,
      token.tokenIndex,
      token.progress,
      stackIndex,
      stackCount
    );
    const surfaceY =
      token.progress < 0 ? 0.465 : token.progress >= FINISH_PROGRESS ? 0.47 : 0.33;
    return new THREE.Vector3(x, surfaceY, z);
  }, []);

  const triggerVictorySequence = useCallback(
    (winnerIdx: number, stateAfter: LudoGameState) => {
      soundEffects.playVictory();
      const winner = stateAfter.players[winnerIdx];
      const winnerColor = FACTION_COLORS[winner.colorId];
      const winnerSpec = CHARACTER_REGISTRY[winner.characterId];

      // Celebrate on winning player's tokens
      stateAfter.tokens
        .filter((t) => t.playerIndex === winnerIdx)
        .forEach((t) => {
          const vis = tokenVisualsRef.current.get(t.id);
          if (vis) {
            characterAssetLoader.playAnimation(vis.instance, winnerSpec.victoryAnimation, {
              loop: true,
              fadeDuration: 0.2,
            });
          }
        });

      if (vfxRef.current) {
        vfxRef.current.playVictoryCelebration(
          new THREE.Vector3(0, 0.55, 0),
          winnerColor.hexNumber
        );
      }

      if (settingsRef.current.reducedMotion) {
        setVictoryCinematic(false);
        setVictoryBannerReady(true);
        return;
      }

      cameraViewModeRef.current = 'board';
      setCameraViewMode('board');
      cameraPresetRef.current = {
        pos: new THREE.Vector3(0, 9.5, 10.5),
        target: new THREE.Vector3(0, 0.45, 0),
      };
      setVictoryCinematic(true);
      setVictoryBannerReady(false);
    },
    []
  );

  useEffect(() => {
    if (!victoryCinematic) return;
    const timer = window.setTimeout(() => {
      setVictoryCinematic(false);
      setVictoryBannerReady(true);
    }, 1800);
    return () => clearTimeout(timer);
  }, [victoryCinematic]);

  // Play a one-shot Rig_Medium animation and cleanly blend back to the character's idle clip
  const playOneShotAndReturn = useCallback(
    async (
      vis: TokenVisual,
      clipName: string,
      characterId: CharacterId,
      maxWaitMs = 480
    ): Promise<void> => {
      const idleClip = CHARACTER_REGISTRY[characterId].idleAnimation;
      if (vis.instance.actions.size === 0) {
        await new Promise((r) => setTimeout(r, settingsRef.current.reducedMotion ? 80 : 180));
        return;
      }

      const action = characterAssetLoader.playAnimation(vis.instance, clipName, {
        loop: false,
        fadeDuration: 0.1,
      });

      if (!action) {
        await new Promise((r) => setTimeout(r, 120));
        return;
      }

      const waitDuration = settingsRef.current.reducedMotion
        ? Math.min(180, maxWaitMs)
        : Math.min(maxWaitMs, Math.max(220, action.getClip().duration * 1000));

      await new Promise<void>((resolve) => {
        let settled = false;
        const finish = () => {
          if (settled) return;
          settled = true;
          vis.instance.mixer.removeEventListener('finished', onFinished);
          resolve();
        };
        const onFinished = (e: { action?: THREE.AnimationAction }) => {
          if (e.action === action) finish();
        };
        vis.instance.mixer.addEventListener('finished', onFinished);
        window.setTimeout(finish, waitDuration);
      });

      if (!vis.isStepping && gameStateRef.current.winnerPlayerIndex === null) {
        characterAssetLoader.playAnimation(vis.instance, idleClip, {
          loop: true,
          fadeDuration: 0.2,
        });
      }
    },
    []
  );

  // Animate token stepping tile-by-tile along the path
  const animateTokenPath = useCallback(
    async (
      stateAfter: LudoGameState,
      tokenId: string,
      fromProgress: number,
      toProgress: number
    ) => {
      const vis = tokenVisualsRef.current.get(tokenId);
      if (!vis) return;

      const tokenAfter = stateAfter.tokens.find((t) => t.id === tokenId);
      if (!tokenAfter) return;

      const player = stateAfter.players[tokenAfter.playerIndex];
      const charSpec = CHARACTER_REGISTRY[player.characterId];
      const corner = getCornerIndexForPlayer(tokenAfter.playerIndex, stateAfter.players.length);

      // Follow only your own moving hero automatically when in 3rd-person view
      if (
        cameraViewModeRef.current === 'hero_pov' &&
        tokenAfter.playerIndex === getMyPlayerIndex(stateAfter)
      ) {
        povTokenIdRef.current = tokenId;
        setPovTokenId(tokenId);
      }

      vis.isStepping = true;
      characterAssetLoader.playAnimation(vis.instance, charSpec.walkAnimation, {
        loop: true,
        fadeDuration: 0.12,
        timeScale: 1.35,
      });

      const stepList: number[] = [];
      if (fromProgress === -1) {
        stepList.push(0);
      } else {
        for (let p = fromProgress + 1; p <= toProgress; p++) {
          stepList.push(p);
        }
      }

      const reduced = settingsRef.current.reducedMotion;
      const stepDuration = reduced ? 70 : 170;

      for (const stepProgress of stepList) {
        const [tx, , tz] = getTokenWorldPosition(
          corner,
          player.startTrackIndex,
          tokenAfter.tokenIndex,
          stepProgress
        );
        const ty =
          stepProgress < 0 ? 0.465 : stepProgress >= FINISH_PROGRESS ? 0.47 : 0.33;
        const startVec = vis.instance.root.position.clone();
        const endVec = new THREE.Vector3(tx, ty, tz);

        if (startVec.distanceToSquared(endVec) > 0.001) {
          vis.instance.root.lookAt(endVec.x, vis.instance.root.position.y, endVec.z);
          stepForwardDirRef.current
            .set(endVec.x - startVec.x, 0, endVec.z - startVec.z)
            .normalize();
        }

        soundEffects.playStep();
        const t0 = performance.now();
        await new Promise<void>((resolve) => {
          const stepFrame = () => {
            const elapsed = performance.now() - t0;
            const alpha = Math.min(1, elapsed / stepDuration);
            vis.instance.root.position.lerpVectors(startVec, endVec, alpha);
            vis.instance.root.position.y =
              ty + (reduced ? 0 : Math.sin(alpha * Math.PI) * 0.42);
            if (alpha < 1) {
              requestAnimationFrame(stepFrame);
            } else {
              vis.instance.root.position.copy(endVec);
              resolve();
            }
          };
          requestAnimationFrame(stepFrame);
        });
      }

      vis.isStepping = false;
      vis.targetPos.copy(getTokenStackPosition(stateAfter, tokenAfter));

      if (fromProgress === -1) {
        await playOneShotAndReturn(vis, 'Spawn_Ground', player.characterId, 420);
      } else {
        characterAssetLoader.playAnimation(vis.instance, charSpec.idleAnimation, {
          loop: true,
          fadeDuration: 0.2,
        });
      }
    },
    [getMyPlayerIndex, getTokenStackPosition, playOneShotAndReturn]
  );

  const playAbilityVisuals = useCallback(
    async (res: AbilityExecutionResult, stateAfter: LudoGameState) => {
      if (!res.success) return;
      const vfx = vfxRef.current;
      const caster = stateAfter.players[res.casterPlayerIndex];
      const casterSpec = CHARACTER_REGISTRY[caster.characterId];

      const casterToken =
        stateAfter.tokens.find(
          (t) => t.id === res.targetTokenId && t.playerIndex === caster.playerIndex
        ) ||
        stateAfter.tokens.find((t) => t.playerIndex === caster.playerIndex && t.progress >= 0) ||
        stateAfter.tokens.find((t) => t.playerIndex === caster.playerIndex);

      const casterVis = casterToken ? tokenVisualsRef.current.get(casterToken.id) : undefined;
      const targetVis = res.targetTokenId ? tokenVisualsRef.current.get(res.targetTokenId) : undefined;

      if (casterVis) {
        const abilityDef = AbilityRegistry.getByAbilityId(res.abilityId);
        characterAssetLoader.playAnimation(casterVis.instance, abilityDef.animationKey, {
          loop: false,
          fadeDuration: 0.12,
        });
      }

      switch (res.abilityId) {
        case 'royal_shield':
          soundEffects.playRoyalShield();
          if (targetVis && vfx) {
            vfx.playRoyalShieldActivate(targetVis.instance.root.position);
          }
          break;

        case 'shadow_escape':
          soundEffects.playShadowEscape();
          if (targetVis && vfx) {
            vfx.playShadowEscape(targetVis.instance.root.position);
          }
          break;

        case 'magic_teleport': {
          soundEffects.playMagicTeleport();
          const tokenAfter = stateAfter.tokens.find((t) => t.id === res.targetTokenId);
          if (targetVis && tokenAfter && vfx) {
            const fromPos = targetVis.instance.root.position.clone();
            const destPos = getTokenStackPosition(stateAfter, tokenAfter);
            vfx.playMagicTeleport(fromPos, destPos);
            await new Promise((r) => setTimeout(r, 240));
            targetVis.instance.root.position.copy(destPos);
            targetVis.targetPos.copy(destPos);
            if (res.triggeredTrap) {
              const trapEvt = res.triggeredTrap;
              if (trapEvt.blockedByShield) {
                soundEffects.playShieldBlock();
                vfx.playShieldBlockImpact(destPos);
                showToast(`Royal Shield deflected ${trapEvt.name}!`);
              } else {
                trapsVisualStateRef.current = trapsVisualStateRef.current.map((t) =>
                  t.id === trapEvt.trapId ? { ...t, cooldownTurnsRemaining: 2 } : t
                );
                soundEffects.playTrapTriggered(trapEvt.type);
                vfx.playTrapTrigger(destPos, trapEvt.type);
                showToast(
                  trapEvt.stunned
                    ? `${trapEvt.name}! Stunned for 1 turn!`
                    : `${trapEvt.name}! Knocked back ${trapEvt.knockbackSteps} spaces!`
                );
                characterAssetLoader.playAnimation(targetVis.instance, 'Hit_A', {
                  loop: false,
                  fadeDuration: 0.1,
                });
              }
            } else {
              characterAssetLoader.playAnimation(targetVis.instance, 'Spawn_Ground', {
                loop: false,
                fadeDuration: 0.1,
              });
            }
          }
          break;
        }

        case 'target_mark':
          soundEffects.playTargetMark();
          if (casterVis && targetVis && vfx) {
            casterVis.instance.root.lookAt(
              targetVis.instance.root.position.x,
              casterVis.instance.root.position.y,
              targetVis.instance.root.position.z
            );
            vfx.playTargetMarkArrow(
              casterVis.instance.root.position,
              targetVis.instance.root.position
            );
          }
          break;

        case 'ground_smash':
          soundEffects.playGroundSmash();
          if (casterVis && targetVis && vfx) {
            vfx.playGroundSmash(
              casterVis.instance.root.position,
              targetVis.instance.root.position
            );
            characterAssetLoader.playAnimation(targetVis.instance, 'Hit_A', {
              loop: false,
              fadeDuration: 0.1,
            });
          }
          break;

        case 'dice_trick':
          soundEffects.playDiceTrick();
          if (vfx && diceMeshRef.current) {
            vfx.playDiceTrick(diceMeshRef.current.position);
          }
          if (res.newDiceValue) {
            const pair: [number, number] = res.newDiceValues ?? [res.newDiceValue, res.newDiceValue];
            diceSpinRef.current = {
              active: true,
              timer: settingsRef.current.reducedMotion ? 0.12 : 0.45,
              targetValues: pair,
            };
          }
          break;
      }

      await new Promise((r) => setTimeout(r, settingsRef.current.reducedMotion ? 220 : 500));
      if (casterVis) {
        characterAssetLoader.playAnimation(casterVis.instance, casterSpec.idleAnimation, {
          loop: true,
          fadeDuration: 0.25,
        });
      }
      if (targetVis && targetVis !== casterVis) {
        const tState = stateAfter.tokens.find((t) => t.id === targetVis.tokenId);
        if (tState) {
          const tSpec = CHARACTER_REGISTRY[stateAfter.players[tState.playerIndex].characterId];
          characterAssetLoader.playAnimation(targetVis.instance, tSpec.idleAnimation, {
            loop: true,
            fadeDuration: 0.25,
          });
        }
      }
    },
    [getTokenStackPosition]
  );

  // Player Action: Roll 2 Dice
  const handleRollDice = useCallback(async () => {
    const curr = gameStateRef.current;
    if (isAnimatingRef.current || curr.phase !== 'awaiting_roll') return;

    setIsAnimating(true);
    abilityAnimationController.setLocked(true);
    soundEffects.playDiceRoll();

    const rolledState = rollDiceAuthoritative(curr);
    const pair: [number, number] = rolledState.diceValues ?? [
      rolledState.diceValue ?? 1,
      rolledState.diceValue ?? 1,
    ];
    const rollDuration = settingsRef.current.reducedMotion ? 140 : 480;
    diceSpinRef.current = {
      active: true,
      timer: rollDuration / 1000,
      targetValues: pair,
    };

    await new Promise((r) => setTimeout(r, rollDuration + 30));
    setGameState(rolledState);
    abilityAnimationController.setLocked(false);
    setIsAnimating(false);
  }, []);

  const handleSelectDie = useCallback((remainingIndex: number) => {
    const curr = gameStateRef.current;
    if (isAnimatingRef.current || curr.players[curr.currentPlayerIndex]?.isAI) return;
    setGameState((prev) => selectActiveDieAuthoritative(prev, remainingIndex));
  }, []);

  // Player Action: Move Token
  const handleMoveToken = useCallback(
    async (tokenId: string) => {
      const curr = gameStateRef.current;
      if (
        isAnimatingRef.current ||
        (curr.phase !== 'awaiting_move' && curr.phase !== 'awaiting_reroll_or_move') ||
        !curr.validMoveTokenIds.includes(tokenId)
      ) {
        return;
      }

      const resolution = moveTokenAuthoritative(curr, tokenId);
      if (!resolution) return;

      setIsAnimating(true);
      abilityAnimationController.setLocked(true);

      await animateTokenPath(
        resolution.nextState,
        resolution.movedTokenId,
        resolution.fromProgress,
        resolution.toProgress
      );

      const movedVis = tokenVisualsRef.current.get(resolution.movedTokenId);
      const movedPlayer = resolution.nextState.players[
        resolution.nextState.tokens.find((t) => t.id === resolution.movedTokenId)?.playerIndex ?? 0
      ];

      if (resolution.blockedByAbility && resolution.blockedTokenId) {
        const bVis = tokenVisualsRef.current.get(resolution.blockedTokenId);
        const blockerPlayer = bVis ? resolution.nextState.players[bVis.playerIndex] : undefined;
        if (bVis && vfxRef.current) {
          if (resolution.blockedByAbility === 'royal_shield') {
            soundEffects.playShieldBlock();
            vfxRef.current.playShieldBlockImpact(bVis.instance.root.position);
            showToast('Royal Shield blocked the capture!');
            if (blockerPlayer) {
              await playOneShotAndReturn(bVis, 'Use_Item', blockerPlayer.characterId, 460);
            }
          } else {
            soundEffects.playShadowEscape();
            vfxRef.current.playShadowEscape(bVis.instance.root.position);
            showToast('Shadow Escape dodged the capture!');
            if (blockerPlayer) {
              await playOneShotAndReturn(bVis, 'Jump_Full_Short', blockerPlayer.characterId, 460);
            }
          }
        } else {
          await new Promise((r) => setTimeout(r, 400));
        }
      } else if (resolution.capturedTokenIds.length > 0) {
        soundEffects.playCapture();
        const impactPromises: Promise<void>[] = [];

        if (movedVis && movedPlayer) {
          const firstCap = tokenVisualsRef.current.get(resolution.capturedTokenIds[0]);
          if (firstCap) {
            movedVis.instance.root.lookAt(
              firstCap.instance.root.position.x,
              movedVis.instance.root.position.y,
              firstCap.instance.root.position.z
            );
          }
          impactPromises.push(
            playOneShotAndReturn(movedVis, 'Interact', movedPlayer.characterId, 420)
          );
        }

        for (const capId of resolution.capturedTokenIds) {
          const capVis = tokenVisualsRef.current.get(capId);
          if (capVis) {
            const capPlayer = resolution.nextState.players[capVis.playerIndex];
            if (vfxRef.current) {
              const pColor = FACTION_COLORS[capPlayer.colorId];
              vfxRef.current.playCaptureBurst(capVis.instance.root.position, pColor.hexNumber);
            }
            impactPromises.push(playOneShotAndReturn(capVis, 'Hit_A', capPlayer.characterId, 420));
          }
        }

        if (resolution.markRewarded) {
          showToast('Target Mark claimed! +1 Power Charge');
        }
        await Promise.all(impactPromises);
      } else if (
        resolution.toProgress === FINISH_PROGRESS &&
        resolution.nextState.winnerPlayerIndex === null &&
        movedVis &&
        movedPlayer
      ) {
        const finishClip = CHARACTER_REGISTRY[movedPlayer.characterId].victoryAnimation;
        await playOneShotAndReturn(movedVis, finishClip, movedPlayer.characterId, 480);
      }

      if (resolution.triggeredTrap && movedVis && movedPlayer) {
        const trapEvt = resolution.triggeredTrap;
        if (trapEvt.blockedByShield) {
          soundEffects.playShieldBlock();
          vfxRef.current?.playShieldBlockImpact(movedVis.instance.root.position);
          showToast(`Royal Shield deflected ${trapEvt.name}!`);
          await playOneShotAndReturn(movedVis, 'Use_Item', movedPlayer.characterId, 420);
        } else {
          trapsVisualStateRef.current = trapsVisualStateRef.current.map((t) =>
            t.id === trapEvt.trapId ? { ...t, cooldownTurnsRemaining: 2 } : t
          );
          soundEffects.playTrapTriggered(trapEvt.type);
          vfxRef.current?.playTrapTrigger(movedVis.instance.root.position, trapEvt.type);
          showToast(
            trapEvt.stunned
              ? `${trapEvt.name}! Stunned for 1 turn!`
              : `${trapEvt.name}! Knocked back ${trapEvt.knockbackSteps} spaces!`
          );
          await playOneShotAndReturn(movedVis, 'Hit_A', movedPlayer.characterId, 440);
        }
      }

      setGameState(resolution.nextState);
      abilityAnimationController.setLocked(false);
      setIsAnimating(false);

      if (resolution.nextState.winnerPlayerIndex !== null) {
        triggerVictorySequence(resolution.nextState.winnerPlayerIndex, resolution.nextState);
      }
    },
    [animateTokenPath, playOneShotAndReturn, showToast, triggerVictorySequence]
  );

  // Player Action: Activate Ability
  const handleTriggerAbility = useCallback(
    async (abilityId: AbilityId, targetId?: string) => {
      const curr = gameStateRef.current;
      if (isAnimatingRef.current || curr.rules.mode !== 'hero_powers') return;

      const targets = characterAbilityManager.getAvailableTargets(
        curr,
        curr.currentPlayerIndex,
        abilityId
      );

      if (targets.length === 0) {
        showToast('No legal targets available for this ability right now.');
        return;
      }

      if (!targetId && abilityId !== 'dice_trick') {
        setGameState((prev) => ({
          ...prev,
          selectedAbilityMode: prev.selectedAbilityMode === abilityId ? null : abilityId,
        }));
        return;
      }

      const finalTargetId = targetId ?? targets[0].targetId;
      const { nextState, result } = characterAbilityManager.executeAbility(
        curr,
        curr.currentPlayerIndex,
        abilityId,
        finalTargetId
      );

      if (!result.success) {
        showToast(result.reason || 'Ability could not be activated.');
        return;
      }

      setIsAnimating(true);
      abilityAnimationController.setLocked(true);
      await playAbilityVisuals(result, nextState);

      let finalState = nextState;
      if (result.abilityId === 'dice_trick' && nextState.validMoveTokenIds.length === 0) {
        showToast(`Rerolled a ${nextState.diceValue} — no legal moves available.`);
        await new Promise((r) => setTimeout(r, 600));
        finalState = skipTurnIfNoMoves(nextState);
      }

      setGameState(finalState);
      abilityAnimationController.setLocked(false);
      setIsAnimating(false);

      if (finalState.winnerPlayerIndex !== null) {
        triggerVictorySequence(finalState.winnerPlayerIndex, finalState);
      }
    },
    [playAbilityVisuals, showToast, triggerVictorySequence]
  );

  // Sync token visual positions & status overlays whenever gameState updates
  useEffect(() => {
    trapsVisualStateRef.current = gameState.traps;
    for (const token of gameState.tokens) {
      const vis = tokenVisualsRef.current.get(token.id);
      if (!vis) continue;

      if (!vis.isStepping) {
        vis.targetPos.copy(getTokenStackPosition(gameState, token));
      }

      vis.shieldMesh.visible = token.shielded;
      vis.shadowMesh.visible = token.evadeNextCapture;
      vis.markMesh.visible = token.markedByPlayer !== null;
      vis.stunStarsGroup.visible = token.stunnedTurns > 0;

      let isTargetable = false;
      if (gameState.selectedAbilityMode) {
        const targets = characterAbilityManager.getAvailableTargets(
          gameState,
          gameState.currentPlayerIndex,
          gameState.selectedAbilityMode
        );
        isTargetable = targets.some((t) => t.targetId === token.id);
      } else if (
        (gameState.phase === 'awaiting_move' || gameState.phase === 'awaiting_reroll_or_move') &&
        gameState.validMoveTokenIds.includes(token.id)
      ) {
        isTargetable = true;
      }

      vis.highlightRing.visible = isTargetable;
      if (isTargetable) {
        const ringMat = vis.highlightRing.material as THREE.MeshBasicMaterial;
        ringMat.color.setHex(gameState.selectedAbilityMode ? 0xc084fc : 0xfbbf24);
      }
    }
  }, [gameState, getTokenStackPosition]);

  // AI Turn Driver (paused when pause/settings modal is open)
  useEffect(() => {
    if (isAnimating || showPauseModal || showSettingsModal) return;
    if (gameState.winnerPlayerIndex !== null || gameState.phase === 'match_over') return;

    const currentPlayer = gameState.players[gameState.currentPlayerIndex];
    if (!currentPlayer?.isAI) return;

    const timer = window.setTimeout(async () => {
      const curr = gameStateRef.current;
      if (isAnimatingRef.current) return;

      if (curr.phase === 'awaiting_roll') {
        if (curr.rules.mode === 'hero_powers') {
          const aiAbility = chooseAIAbilityAction(curr);
          if (aiAbility && aiAbility.abilityId !== 'dice_trick') {
            await handleTriggerAbility(aiAbility.abilityId, aiAbility.targetId);
            return;
          }
        }
        await handleRollDice();
        return;
      }

      if (curr.phase === 'awaiting_reroll_or_move') {
        if (curr.rules.mode === 'hero_powers') {
          const aiReroll = chooseAIAbilityAction(curr);
          if (aiReroll && aiReroll.abilityId === 'dice_trick') {
            await handleTriggerAbility('dice_trick', 'dice');
            return;
          }
        }
        if (curr.validMoveTokenIds.length === 0) {
          setGameState((s) => skipTurnIfNoMoves(s));
          return;
        }
      }

      if (curr.phase === 'awaiting_move' || curr.phase === 'awaiting_reroll_or_move') {
        const aiChoice = chooseAIDieAndMove(curr);
        if (aiChoice) {
          if (aiChoice.dieIndex !== curr.selectedDieIndex) {
            const switched = selectActiveDieAuthoritative(curr, aiChoice.dieIndex);
            gameStateRef.current = switched;
            setGameState(switched);
          }
          await handleMoveToken(aiChoice.tokenId);
        } else {
          const moveId = chooseAITokenMove(curr);
          if (moveId) {
            await handleMoveToken(moveId);
          } else {
            setGameState((s) => skipTurnIfNoMoves(s));
          }
        }
      }
    }, settingsRef.current.reducedMotion ? 360 : 620);

    return () => clearTimeout(timer);
  }, [
    gameState,
    isAnimating,
    showPauseModal,
    showSettingsModal,
    handleRollDice,
    handleMoveToken,
    handleTriggerAbility,
  ]);

  const setCameraPreset = useCallback((preset: 'angle' | 'top' | 'close') => {
    cameraViewModeRef.current = 'board';
    setCameraViewMode('board');
    const container = mountRef.current;
    const w = container?.clientWidth || window.innerWidth;
    const h = container?.clientHeight || window.innerHeight;
    const dist = computeArenaFitDistance(w, h);

    if (preset === 'angle') {
      cameraPresetRef.current = {
        pos: new THREE.Vector3(0, dist * 0.76, dist * 0.66),
        target: new THREE.Vector3(0, 0.25, 0),
      };
    } else if (preset === 'top') {
      cameraPresetRef.current = {
        pos: new THREE.Vector3(0, dist * 1.02, dist * 0.09),
        target: new THREE.Vector3(0, 0, 0),
      };
    } else {
      cameraPresetRef.current = {
        pos: new THREE.Vector3(0, 9.5, 10.5),
        target: new THREE.Vector3(0, 0.45, 0),
      };
    }
  }, []);

  const cycleHeroPov = useCallback(
    (delta: -1 | 1) => {
      const curr = gameStateRef.current;
      const myIdx = getMyPlayerIndex(curr);
      const myTokens = curr.tokens.filter((t) => t.playerIndex === myIdx);
      if (myTokens.length === 0) return;

      const currentIdx = myTokens.findIndex((t) => t.id === povTokenIdRef.current);
      const baseIdx = currentIdx >= 0 ? currentIdx : 0;
      const nextIdx = (baseIdx + delta + myTokens.length) % myTokens.length;
      const nextId = myTokens[nextIdx].id;

      povTokenIdRef.current = nextId;
      setPovTokenId(nextId);
      cameraViewModeRef.current = 'hero_pov';
      setCameraViewMode('hero_pov');
      cameraPresetRef.current = null;
    },
    [getMyPlayerIndex]
  );

  const toggleHeroPov = useCallback(() => {
    if (cameraViewModeRef.current === 'hero_pov') {
      setCameraPreset('angle');
      return;
    }
    const curr = gameStateRef.current;
    const myIdx = getMyPlayerIndex(curr);
    const myTokens = curr.tokens.filter((t) => t.playerIndex === myIdx);
    const fallbackToken =
      myTokens.find((t) => t.id === povTokenIdRef.current) ||
      myTokens.find((t) => t.progress >= 0 && t.progress < FINISH_PROGRESS) ||
      myTokens[0];
    if (fallbackToken) {
      povTokenIdRef.current = fallbackToken.id;
      setPovTokenId(fallbackToken.id);
    }
    cameraViewModeRef.current = 'hero_pov';
    setCameraViewMode('hero_pov');
    cameraPresetRef.current = null;
  }, [getMyPlayerIndex, setCameraPreset]);

  // Keyboard accessibility (Space/Enter = Roll, 1-4 = Token move, Escape = Pause, R = Reset Camera, Left/Right = Cycle Hero POV, V = Toggle View)
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.target instanceof HTMLInputElement || e.target instanceof HTMLTextAreaElement) return;
      if (e.key === 'Escape') {
        if (showSettingsModal) {
          setShowSettingsModal(false);
        } else if (showLogDrawer) {
          setShowLogDrawer(false);
        } else if (gameStateRef.current.selectedAbilityMode) {
          setGameState((s) => ({ ...s, selectedAbilityMode: null }));
        } else {
          setShowPauseModal((v) => !v);
          setConfirmRestart(false);
        }
        return;
      }

      if (showPauseModal || showSettingsModal) return;

      if (e.key === 'r' || e.key === 'R') {
        setCameraPreset('angle');
        return;
      }

      if (e.key === 'v' || e.key === 'V') {
        toggleHeroPov();
        return;
      }

      if (e.key === 'ArrowLeft') {
        e.preventDefault();
        cycleHeroPov(-1);
        return;
      }

      if (e.key === 'ArrowRight') {
        e.preventDefault();
        cycleHeroPov(1);
        return;
      }

      const curr = gameStateRef.current;
      const activePlayer = curr.players[curr.currentPlayerIndex];
      if (!activePlayer || activePlayer.isAI || isAnimatingRef.current) return;

      if ((e.key === ' ' || e.key === 'Enter') && curr.phase === 'awaiting_roll') {
        e.preventDefault();
        handleRollDice();
        return;
      }

      if (['1', '2', '3', '4'].includes(e.key)) {
        const tokIdx = Number(e.key) - 1;
        const tok = curr.tokens.find(
          (t) => t.playerIndex === curr.currentPlayerIndex && t.tokenIndex === tokIdx
        );
        if (tok && curr.validMoveTokenIds.includes(tok.id)) {
          handleMoveToken(tok.id);
        }
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [
    showPauseModal,
    showSettingsModal,
    showLogDrawer,
    setCameraPreset,
    cycleHeroPov,
    toggleHeroPov,
    handleRollDice,
    handleMoveToken,
  ]);

  // Initialize Three.js King's Territory Battle Arena Scene once
  useEffect(() => {
    const container = mountRef.current;
    if (!container) return;

    let disposed = false;
    let frameId = 0;
    const isSoftwareGl = detectSoftwareWebGL();
    const quality = isSoftwareGl ? 'low' : userSettings.graphicsQuality;
    const renderer = createStudioRenderer(container, isSoftwareGl || quality === 'low');

    const onContextLost = (e: Event) => {
      e.preventDefault();
      setContextLost(true);
    };
    const onContextRestored = () => {
      setContextLost(false);
    };
    renderer.domElement.addEventListener('webglcontextlost', onContextLost);
    renderer.domElement.addEventListener('webglcontextrestored', onContextRestored);

    const scene = new THREE.Scene();
    const skyEnv = createSkyEnvironment(scene, {
      loadClouds: !isSoftwareGl && quality !== 'low',
      fogNear: 42,
      fogFar: 98,
    });
    const envTex = setupStudioEnvironment(renderer, scene);

    const initW = container.clientWidth || window.innerWidth;
    const initH = container.clientHeight || window.innerHeight;
    const initDist = computeArenaFitDistance(initW, initH);

    const camera = new THREE.PerspectiveCamera(42, Math.max(0.45, initW / Math.max(1, initH)), 0.12, 160);
    camera.position.set(0, initDist * 0.76, initDist * 0.66);

    const controls = new OrbitControls(camera, renderer.domElement);
    controls.enableDamping = !isSoftwareGl;
    controls.dampingFactor = 0.06;
    controls.target.set(0, 0.25, 0);
    controls.minDistance = 10;
    controls.maxDistance = initDist * 1.48;
    controls.minPolarAngle = 0.08;
    controls.maxPolarAngle = Math.PI * 0.41;
    controls.enablePan = false;

    controls.addEventListener('start', () => {
      cameraPresetRef.current = null;
    });

    // Balanced 3-point lighting rig
    const hemi = new THREE.HemisphereLight(0xdbeafe, 0x1e293b, 0.88);
    scene.add(hemi);

    const keyLight = new THREE.DirectionalLight(0xfff4e0, 2.05);
    keyLight.position.set(13, 23, 14);
    keyLight.castShadow = !isSoftwareGl && quality !== 'low';
    const shadowSize = quality === 'high' ? 2048 : 1024;
    keyLight.shadow.mapSize.set(shadowSize, shadowSize);
    keyLight.shadow.camera.left = -16;
    keyLight.shadow.camera.right = 16;
    keyLight.shadow.camera.top = 16;
    keyLight.shadow.camera.bottom = -16;
    keyLight.shadow.bias = -0.0004;
    keyLight.shadow.normalBias = 0.02;
    scene.add(keyLight);

    const rimLight = new THREE.DirectionalLight(0x60a5fa, 0.75);
    rimLight.position.set(-14, 12, -16);
    scene.add(rimLight);

    // Polished 3D Ludo Board Geometry & Materials
    const palette = createBoardMaterialPalette();
    const initial = gameStateRef.current;

    // Match each territory's board materials & kingdom castles to the active player's chosen faction color
    const territoryColors: Partial<Record<0 | 1 | 2 | 3, KingdomColorKey>> = {};
    for (const cfg of TERRITORY_CONFIGS) {
      const owner = initial.players.find(
        (p) => getCornerIndexForPlayer(p.playerIndex, initial.players.length) === cfg.cornerIndex
      );
      if (owner) {
        const fColor = FACTION_COLORS[owner.colorId];
        palette.territorySurface[cfg.id].color.setHex(fColor.hexNumber);
        palette.territoryDark[cfg.id].color.setStyle(fColor.darkHex);
        palette.territoryToken[cfg.id].color.setHex(fColor.hexNumber);
        if (cfg.cornerIndex === 0 || cfg.cornerIndex === 1 || cfg.cornerIndex === 2 || cfg.cornerIndex === 3) {
          territoryColors[cfg.cornerIndex] = fColor.castleColor;
        }
      }
    }

    // Floating Medieval Kingdom Citadel, Moat, Royal Territories, Banners & Torches
    const medievalEnv = createMedievalEnvironment(scene, {
      graphicsQuality: quality,
      territoryColors,
    });

    const boardGroup = new THREE.Group();
    boardGroup.name = 'arena_ludo_board';
    scene.add(boardGroup);

    const boardShadowGeo = new THREE.PlaneGeometry(BOARD_WORLD_SPAN + 3.4, BOARD_WORLD_SPAN + 3.4);
    boardShadowGeo.rotateX(-Math.PI / 2);
    const boardShadow = new THREE.Mesh(boardShadowGeo, palette.contactShadowMat);
    boardShadow.position.y = -0.16;
    boardGroup.add(boardShadow);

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

    const pathBuild = buildBoardPath(palette);
    boardGroup.add(pathBuild.group);

    const trapsBuild = initial.rules.trapsEnabled ? buildBoardTraps(initial.traps) : null;
    if (trapsBuild) {
      boardGroup.add(trapsBuild.group);
      trapsVisualsRef.current = trapsBuild.visuals;
    }

    const centralBuild = buildCentralHome(palette);
    boardGroup.add(centralBuild.group);

    const homeAreaBuilds = TERRITORY_CONFIGS.map((cfg) => {
      const built = buildHomeArea(cfg, palette);
      boardGroup.add(built.group);
      return built;
    });

    const laneTileGeo = createRoundedPlateGeometry(TILE_SIZE * 0.91, TILE_SIZE * 0.91, 0.18, 0.12, 0.024);
    for (const cfg of TERRITORY_CONFIGS) {
      for (const [row, col] of HOME_STRETCH_GRID[cfg.cornerIndex]) {
        const [wx, , wz] = gridToWorld(row, col, 0);
        const tile = new THREE.Mesh(laneTileGeo, palette.territorySurface[cfg.id]);
        tile.position.set(wx, 0.16, wz);
        tile.castShadow = true;
        tile.receiveShadow = true;
        boardGroup.add(tile);
      }
    }

    // Dual 3D Side Dice Tray & 2 Dice on the right flank (keeps King's Territory & 3rd-Person view clear)
    const diceTrayX = 10.75;
    const diceTrayZ = 0;
    const dicePlinthGeo = createRoundedPlateGeometry(2.1, 2.85, 0.28, 0.45, 0.04);
    const dicePlinth = new THREE.Mesh(dicePlinthGeo, palette.boardChassis);
    dicePlinth.position.set(diceTrayX, -0.18, diceTrayZ);
    dicePlinth.castShadow = true;
    dicePlinth.receiveShadow = true;
    scene.add(dicePlinth);

    const dicePedestalGeo = createRoundedPlateGeometry(1.8, 2.52, 0.12, 0.35, 0.025);
    const dicePedestal = new THREE.Mesh(dicePedestalGeo, palette.brassTrim);
    dicePedestal.position.set(diceTrayX, 0.08, diceTrayZ);
    dicePedestal.castShadow = true;
    dicePedestal.receiveShadow = true;
    scene.add(dicePedestal);

    const diceFeltGeo = createRoundedPlateGeometry(1.58, 2.28, 0.04, 0.26, 0.012);
    const diceFeltMat = new THREE.MeshStandardMaterial({
      color: 0x164e3f,
      roughness: 0.92,
      metalness: 0.02,
    });
    const diceFelt = new THREE.Mesh(diceFeltGeo, diceFeltMat);
    diceFelt.position.set(diceTrayX, 0.2, diceTrayZ);
    diceFelt.receiveShadow = true;
    scene.add(diceFelt);

    const diceMats = [1, 2, 3, 4, 5, 6].map(
      (n) =>
        new THREE.MeshStandardMaterial({
          map: createDiceFaceTexture(n),
          roughness: 0.35,
          metalness: 0.05,
        })
    );
    const diceMats2 = [1, 2, 3, 4, 5, 6].map(
      (n) =>
        new THREE.MeshStandardMaterial({
          map: createDiceFaceTexture(n),
          roughness: 0.35,
          metalness: 0.05,
        })
    );
    const diceGeo = new THREE.BoxGeometry(0.74, 0.74, 0.74);

    const diceMesh = new THREE.Mesh(diceGeo, diceMats);
    diceMesh.position.set(diceTrayX, 0.66, diceTrayZ - 0.54);
    diceMesh.castShadow = true;
    diceMesh.userData = { isDice: true, dieSlot: 0 };
    scene.add(diceMesh);
    diceMeshRef.current = diceMesh;

    const diceMesh2 = new THREE.Mesh(diceGeo, diceMats2);
    diceMesh2.position.set(diceTrayX, 0.66, diceTrayZ + 0.54);
    diceMesh2.castShadow = true;
    diceMesh2.userData = { isDice: true, dieSlot: 1 };
    scene.add(diceMesh2);
    diceMesh2Ref.current = diceMesh2;

    const vfx = new VfxManager(scene);
    vfxRef.current = vfx;

    // Instantiate all player tokens (Hero models OR Classic sculpted pawns + graceful fallback)
    const clickableHitboxes: THREE.Mesh[] = [];
    const hitGeo = new THREE.CylinderGeometry(0.5, 0.5, 1.5, 10);
    const hitMat = new THREE.MeshBasicMaterial({ visible: false });
    const sharedPawnGeos = createSharedTokenGeometries();

    const baseRingGeo = new THREE.RingGeometry(0.56, 0.74, 24);
    const highlightRingGeo = new THREE.RingGeometry(0.78, 1.02, 24);
    const shieldGeo = new THREE.SphereGeometry(0.95, 16, 12);
    const shadowGeo = new THREE.TorusGeometry(0.75, 0.08, 8, 24);
    const markRingGeo = new THREE.TorusGeometry(0.38, 0.05, 8, 20);
    const markConeGeo = new THREE.ConeGeometry(0.18, 0.38, 4);
    const starOrbGeo = new THREE.OctahedronGeometry(0.14, 0);

    Promise.all(
      initial.tokens.map(async (token) => {
        const player = initial.players[token.playerIndex];
        const fColor = FACTION_COLORS[player.colorId];
        const cornerIdx = getCornerIndexForPlayer(player.playerIndex, initial.players.length);
        const territoryCfg = TERRITORY_CONFIGS[cornerIdx] ?? TERRITORY_CONFIGS[0];
        const startPos = getTokenStackPosition(initial, token);

        let inst: LoadedCharacterInstance;
        const usePawns = initial.rules.tokenPresentation === 'pawns';

        if (!usePawns) {
          try {
            inst = await characterAssetLoader.instantiateCharacter(player.characterId, {
              attachWeapons: true,
              tintHex: fColor.hexNumber,
            });
            inst.root.scale.setScalar(0.56);
          } catch {
            // Graceful fallback to sculpted pawn if GLB fails
            const pawnMesh = buildTokenBaseMesh(
              {
                id: token.id,
                territoryId: territoryCfg.id,
                tokenIndex: token.tokenIndex,
                worldPosition: [0, 0, 0],
              },
              sharedPawnGeos,
              palette
            );
            const root = new THREE.Group();
            root.add(pawnMesh);
            inst = {
              characterId: player.characterId,
              root,
              model: pawnMesh,
              mixer: new THREE.AnimationMixer(root),
              actions: new Map(),
              currentActionName: null,
              bones: new Map(),
              attachedWeapons: [],
            };
          }
        } else {
          const pawnMesh = buildTokenBaseMesh(
            {
              id: token.id,
              territoryId: territoryCfg.id,
              tokenIndex: token.tokenIndex,
              worldPosition: [0, 0, 0],
            },
            sharedPawnGeos,
            palette
          );
          const root = new THREE.Group();
          root.add(pawnMesh);
          inst = {
            characterId: player.characterId,
            root,
            model: pawnMesh,
            mixer: new THREE.AnimationMixer(root),
            actions: new Map(),
            currentActionName: null,
            bones: new Map(),
            attachedWeapons: [],
          };
        }

        if (disposed) return;

        inst.root.position.copy(startPos);

        const baseRing = new THREE.Mesh(
          baseRingGeo,
          new THREE.MeshBasicMaterial({
            color: fColor.hexNumber,
            side: THREE.DoubleSide,
          })
        );
        baseRing.rotation.x = -Math.PI / 2;
        baseRing.position.y = 0.04;
        inst.root.add(baseRing);

        const highlightRing = new THREE.Mesh(
          highlightRingGeo,
          new THREE.MeshBasicMaterial({
            color: 0xfbbf24,
            side: THREE.DoubleSide,
            transparent: true,
            opacity: 0.95,
          })
        );
        highlightRing.rotation.x = -Math.PI / 2;
        highlightRing.position.y = 0.06;
        highlightRing.visible = false;
        inst.root.add(highlightRing);

        const shieldMesh = new THREE.Mesh(
          shieldGeo,
          new THREE.MeshBasicMaterial({
            color: 0x38bdf8,
            wireframe: true,
            transparent: true,
            opacity: 0.55,
          })
        );
        shieldMesh.position.y = 1.05;
        shieldMesh.visible = false;
        inst.root.add(shieldMesh);

        const shadowMesh = new THREE.Mesh(
          shadowGeo,
          new THREE.MeshBasicMaterial({
            color: 0xd946ef,
            transparent: true,
            opacity: 0.85,
          })
        );
        shadowMesh.rotation.x = Math.PI / 2;
        shadowMesh.position.y = 0.9;
        shadowMesh.visible = false;
        inst.root.add(shadowMesh);

        const markMesh = new THREE.Group();
        const markRing = new THREE.Mesh(markRingGeo, new THREE.MeshBasicMaterial({ color: 0xfacc15 }));
        markRing.rotation.x = Math.PI / 2;
        const markCone = new THREE.Mesh(markConeGeo, new THREE.MeshBasicMaterial({ color: 0xef4444 }));
        markCone.rotation.x = Math.PI;
        markCone.position.y = 0.25;
        markMesh.add(markRing, markCone);
        markMesh.position.y = 2.55;
        markMesh.visible = false;
        inst.root.add(markMesh);

        const stunStarsGroup = new THREE.Group();
        stunStarsGroup.position.y = 2.45;
        const starOrbMat = new THREE.MeshBasicMaterial({ color: 0xfef08a });
        for (let s = 0; s < 3; s++) {
          const star = new THREE.Mesh(starOrbGeo, starOrbMat);
          const a = (s / 3) * Math.PI * 2;
          star.position.set(Math.cos(a) * 0.52, 0, Math.sin(a) * 0.52);
          stunStarsGroup.add(star);
        }
        stunStarsGroup.visible = false;
        inst.root.add(stunStarsGroup);

        const hitBox = new THREE.Mesh(hitGeo, hitMat);
        hitBox.position.y = 0.9;
        hitBox.userData.tokenId = token.id;
        inst.root.add(hitBox);
        clickableHitboxes.push(hitBox);

        scene.add(inst.root);
        tokenVisualsRef.current.set(token.id, {
          tokenId: token.id,
          playerIndex: token.playerIndex,
          instance: inst,
          baseRing,
          highlightRing,
          shieldMesh,
          shadowMesh,
          markMesh,
          stunStarsGroup,
          hitBox,
          targetPos: startPos.clone(),
          isStepping: false,
        });
      })
    );

    // 3D Raycast click handler
    const raycaster = new THREE.Raycaster();
    const pointer = new THREE.Vector2();
    let pointerDownXY = { x: 0, y: 0 };

    const onPointerDown = (e: PointerEvent) => {
      pointerDownXY = { x: e.clientX, y: e.clientY };
    };

    const onPointerUp = (e: PointerEvent) => {
      const dist = Math.hypot(e.clientX - pointerDownXY.x, e.clientY - pointerDownXY.y);
      if (dist > 8) return;

      const rect = renderer.domElement.getBoundingClientRect();
      pointer.x = ((e.clientX - rect.left) / rect.width) * 2 - 1;
      pointer.y = -((e.clientY - rect.top) / rect.height) * 2 + 1;
      raycaster.setFromCamera(pointer, camera);

      const hits = raycaster.intersectObjects([...clickableHitboxes, diceMesh, diceMesh2], false);
      if (hits.length > 0) {
        const hitObj = hits[0].object;
        if (hitObj.userData.isDice) {
          const curr = gameStateRef.current;
          if (curr.players[curr.currentPlayerIndex]?.isAI) return;
          if (curr.phase === 'awaiting_roll') {
            handleRollDice();
          } else if (curr.phase === 'awaiting_move' || curr.phase === 'awaiting_reroll_or_move') {
            const dieSlot = (hitObj.userData.dieSlot as 0 | 1) ?? 0;
            const slotStatus = getDieSlotStatus(curr)[dieSlot];
            if (slotStatus.remainingIdx !== null) {
              handleSelectDie(slotStatus.remainingIdx);
            }
          }
          return;
        }
        const tokenId = hitObj.userData.tokenId as string | undefined;
        if (!tokenId) return;
        const curr = gameStateRef.current;
        if (curr.players[curr.currentPlayerIndex]?.isAI) return;

        if (curr.selectedAbilityMode) {
          handleTriggerAbility(curr.selectedAbilityMode, tokenId);
        } else if (curr.validMoveTokenIds.includes(tokenId)) {
          handleMoveToken(tokenId);
        }
      }
    };

    renderer.domElement.addEventListener('pointerdown', onPointerDown);
    renderer.domElement.addEventListener('pointerup', onPointerUp);

    const resizeObserver = new ResizeObserver(() => {
      if (!container || disposed) return;
      const w = container.clientWidth || window.innerWidth;
      const h = container.clientHeight || window.innerHeight;
      camera.aspect = Math.max(0.45, w / Math.max(1, h));
      camera.updateProjectionMatrix();
      controls.maxDistance = computeArenaFitDistance(w, h) * 1.48;
      renderer.setSize(w, h);
    });
    resizeObserver.observe(container);

    const clock = new THREE.Clock();
    let elapsed = 0;

    // Pre-allocated scratch vectors for zero-GC First-Person Hero POV tracking
    const _povForward = new THREE.Vector3(1, 0, 0);
    const _povTargetDir = new THREE.Vector3(1, 0, 0);
    const _povCamGoal = new THREE.Vector3();
    const _povLookGoal = new THREE.Vector3();
    const _povCurrentLook = new THREE.Vector3(0, 0.25, 0);
    let wasHeroPov = false;

    const tick = () => {
      if (disposed) return;
      const delta = Math.min(clock.getDelta(), 0.1);
      elapsed += delta;
      const reduced = settingsRef.current.reducedMotion;

      skyEnv.update(delta);
      medievalEnv.update(elapsed, delta, reduced);
      centralBuild.update(elapsed, reduced, gameStateRef.current.winnerPlayerIndex !== null);

      for (const vis of tokenVisualsRef.current.values()) {
        vis.instance.mixer.update(delta);
        if (!vis.isStepping) {
          vis.instance.root.position.lerp(vis.targetPos, 1 - Math.exp(-10 * delta));
        }
        if (vis.highlightRing.visible) {
          const pulse = reduced ? 1.05 : 1 + Math.sin(elapsed * 6) * 0.1;
          vis.highlightRing.scale.setScalar(pulse);
        }
        if (vis.shieldMesh.visible) {
          vis.shieldMesh.rotation.y += delta * 1.4;
        }
        if (vis.shadowMesh.visible) {
          vis.shadowMesh.rotation.z += delta * 2.2;
          vis.shadowMesh.position.y = 0.8 + (reduced ? 0 : Math.sin(elapsed * 4) * 0.15);
        }
        if (vis.markMesh.visible) {
          vis.markMesh.rotation.y += delta * 2.5;
        }
        if (vis.stunStarsGroup.visible) {
          vis.stunStarsGroup.rotation.y += delta * 4.5;
        }
      }

      if (trapsVisualsRef.current.size > 0) {
        updateBoardTrapsVisuals(
          trapsVisualsRef.current,
          trapsVisualStateRef.current,
          elapsed,
          delta,
          reduced
        );
      }

      const d1 = diceMeshRef.current;
      const d2 = diceMesh2Ref.current;
      if (d1 && d2) {
        if (diceSpinRef.current.active) {
          diceSpinRef.current.timer -= delta;
          if (!reduced) {
            d1.rotation.x += delta * 18;
            d1.rotation.y += delta * 14;
            d1.position.y = 0.88 + Math.abs(Math.sin(elapsed * 14)) * 0.62;
            d1.scale.setScalar(1);

            d2.rotation.x -= delta * 15;
            d2.rotation.y += delta * 19;
            d2.position.y = 0.88 + Math.abs(Math.cos(elapsed * 13)) * 0.62;
            d2.scale.setScalar(1);
          }
          if (diceSpinRef.current.timer <= 0) {
            diceSpinRef.current.active = false;
            const r1 = DICE_FACE_ROTATIONS[diceSpinRef.current.targetValues[0]] || [0, 0, 0];
            const r2 = DICE_FACE_ROTATIONS[diceSpinRef.current.targetValues[1]] || [0, 0, 0];
            d1.rotation.set(r1[0], r1[1], r1[2]);
            d2.rotation.set(r2[0], r2[1], r2[2]);
          }
        } else {
          const slots = getDieSlotStatus(gameStateRef.current);
          const bob1 = reduced ? 0 : Math.sin(elapsed * 2.2) * 0.03;
          const bob2 = reduced ? 0 : Math.sin(elapsed * 2.2 + 0.9) * 0.03;
          d1.position.y = (slots[0].used ? 0.58 : 0.66) + (slots[0].used ? 0 : bob1);
          d2.position.y = (slots[1].used ? 0.58 : 0.66) + (slots[1].used ? 0 : bob2);
          d1.scale.setScalar(slots[0].used ? 0.84 : slots[0].active ? 1.06 : 0.96);
          d2.scale.setScalar(slots[1].used ? 0.84 : slots[1].active ? 1.06 : 0.96);
        }
      }

      vfx.update(delta);

      const inHeroPov = cameraViewModeRef.current === 'hero_pov';
      controls.enabled = !inHeroPov;

      if (inHeroPov) {
        const enteringHeroPov = !wasHeroPov;
        if (enteringHeroPov) {
          _povCurrentLook.copy(controls.target);
        }
        wasHeroPov = true;

        const currState = gameStateRef.current;
        const activePovId = povTokenIdRef.current;
        const povVis = tokenVisualsRef.current.get(activePovId);
        const povTok = currState.tokens.find((t) => t.id === activePovId);

        if (povVis && povTok) {
          const heroPos = povVis.instance.root.position;
          if (povVis.isStepping) {
            _povTargetDir.copy(stepForwardDirRef.current);
          } else {
            const corner = getCornerIndexForPlayer(povTok.playerIndex, currState.players.length);
            const player = currState.players[povTok.playerIndex];
            if (povTok.progress < 0) {
              const [sx, , sz] = getTokenWorldPosition(
                corner,
                player.startTrackIndex,
                povTok.tokenIndex,
                0
              );
              _povTargetDir.set(sx - heroPos.x, 0, sz - heroPos.z);
            } else if (povTok.progress < FINISH_PROGRESS) {
              const [nx, , nz] = getTokenWorldPosition(
                corner,
                player.startTrackIndex,
                povTok.tokenIndex,
                povTok.progress + 1
              );
              _povTargetDir.set(nx - heroPos.x, 0, nz - heroPos.z);
            } else {
              _povTargetDir.set(-heroPos.x, 0, -heroPos.z);
            }
          }

          if (_povTargetDir.lengthSq() > 0.0001) {
            _povTargetDir.normalize();
          } else {
            _povTargetDir.set(0, 0, 1);
          }

          const dirDamp = reduced ? 1 : 1 - Math.exp(-8.5 * delta);
          if (enteringHeroPov) {
            _povForward.copy(_povTargetDir);
          } else {
            _povForward.lerp(_povTargetDir, dirDamp);
            if (_povForward.lengthSq() > 0.0001) {
              _povForward.normalize();
            }
          }

          // 3rd-person over-shoulder follow camera showing hero, weapons, path ahead & sky
          const rightX = -_povForward.z;
          const rightZ = _povForward.x;
          _povCamGoal.set(
            heroPos.x - _povForward.x * 2.85 + rightX * 0.28,
            heroPos.y + 2.15,
            heroPos.z - _povForward.z * 2.85 + rightZ * 0.28
          );
          _povLookGoal.set(
            heroPos.x + _povForward.x * 4.4,
            heroPos.y + 0.65,
            heroPos.z + _povForward.z * 4.4
          );

          const camDamp = reduced
            ? 1
            : 1 - Math.exp(-(povVis.isStepping ? 16 : 8.5) * delta);
          camera.position.lerp(_povCamGoal, camDamp);
          _povCurrentLook.lerp(_povLookGoal, camDamp);
          camera.lookAt(_povCurrentLook);
        }
      } else {
        wasHeroPov = false;
        if (cameraPresetRef.current) {
          const damp = reduced ? 1 : 1 - Math.exp(-6 * delta);
          camera.position.lerp(cameraPresetRef.current.pos, damp);
          controls.target.lerp(cameraPresetRef.current.target, damp);
          if (camera.position.distanceTo(cameraPresetRef.current.pos) < 0.05) {
            cameraPresetRef.current = null;
          }
        }
        controls.update();
      }

      if (!reduced && vfx.shakeIntensity > 0.001) {
        camera.position.x += (Math.random() - 0.5) * vfx.shakeIntensity;
        camera.position.y += (Math.random() - 0.5) * vfx.shakeIntensity;
      }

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
      renderer.domElement.removeEventListener('pointerdown', onPointerDown);
      renderer.domElement.removeEventListener('pointerup', onPointerUp);
      renderer.domElement.removeEventListener('webglcontextlost', onContextLost);
      renderer.domElement.removeEventListener('webglcontextrestored', onContextRestored);

      vfx.dispose();
      pathBuild.dispose();
      trapsBuild?.dispose();
      trapsVisualsRef.current.clear();
      centralBuild.dispose();
      homeAreaBuilds.forEach((b) => b.dispose());
      palette.dispose();
      sharedPawnGeos.dispose();
      medievalEnv.dispose();
      boardShadowGeo.dispose();
      chassisGeo.dispose();
      innerDeckGeo.dispose();
      laneTileGeo.dispose();
      dicePlinthGeo.dispose();
      dicePedestalGeo.dispose();
      diceFeltGeo.dispose();
      diceFeltMat.dispose();
      diceGeo.dispose();
      diceMats.forEach((m) => {
        m.map?.dispose();
        m.dispose();
      });
      diceMats2.forEach((m) => {
        m.map?.dispose();
        m.dispose();
      });
      diceMeshRef.current = null;
      diceMesh2Ref.current = null;
      hitGeo.dispose();
      hitMat.dispose();
      baseRingGeo.dispose();
      highlightRingGeo.dispose();
      shieldGeo.dispose();
      shadowGeo.dispose();
      markRingGeo.dispose();
      markConeGeo.dispose();
      starOrbGeo.dispose();
      controls.dispose();
      skyEnv.dispose();
      envTex.dispose();
      renderer.dispose();
      if (renderer.domElement.parentNode === container) {
        container.removeChild(renderer.domElement);
      }
      tokenVisualsRef.current.clear();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [userSettings.graphicsQuality]);

  const currentPlayer = gameState.players[gameState.currentPlayerIndex];
  const currentChar = CHARACTER_REGISTRY[currentPlayer.characterId];
  const currentColor = FACTION_COLORS[currentPlayer.colorId];
  const currentAbility = AbilityRegistry.getByCharacterId(currentPlayer.characterId);
  const heroPowersEnabled = gameState.rules.mode === 'hero_powers';
  const abilityTargets = heroPowersEnabled
    ? characterAbilityManager.getAvailableTargets(
        gameState,
        gameState.currentPlayerIndex,
        currentAbility.id
      )
    : [];
  const canUseAbilityNow =
    heroPowersEnabled &&
    !currentPlayer.isAI &&
    !isAnimating &&
    gameState.winnerPlayerIndex === null &&
    currentPlayer.charges > 0 &&
    abilityTargets.length > 0;

  const handleRestartMatch = () => {
    const fresh = createInitialGameState(playerSlots, playerCount, rulesConfig);
    trapsVisualStateRef.current = fresh.traps;
    setGameState(fresh);
    setIsAnimating(false);
    setVictoryCinematic(false);
    setVictoryBannerReady(false);
    setShowPauseModal(false);
    setConfirmRestart(false);
    abilityAnimationController.setLocked(false);
    setCameraPreset('angle');
    const firstOwn = fresh.tokens.find((t) => t.playerIndex === getMyPlayerIndex(fresh)) ?? fresh.tokens[0];
    if (firstOwn) {
      povTokenIdRef.current = firstOwn.id;
      setPovTokenId(firstOwn.id);
    }
    setBannerNotice('New match started!');
    for (const vis of tokenVisualsRef.current.values()) {
      const owner = fresh.players[vis.playerIndex];
      if (owner) {
        characterAssetLoader.playAnimation(
          vis.instance,
          CHARACTER_REGISTRY[owner.characterId].idleAnimation,
          { loop: true, fadeDuration: 0.2 }
        );
      }
    }
  };

  const myPlayerIndex = getMyPlayerIndex(gameState);
  const myTokens = gameState.tokens.filter((t) => t.playerIndex === myPlayerIndex);
  const povToken = myTokens.find((t) => t.id === povTokenId) ?? myTokens[0] ?? gameState.tokens[0];
  const povSlotNumber = povToken ? Math.max(1, myTokens.findIndex((t) => t.id === povToken.id) + 1) : 1;
  const povPlayer = povToken ? gameState.players[povToken.playerIndex] : currentPlayer;
  const povChar = CHARACTER_REGISTRY[povPlayer.characterId];
  const povColor = FACTION_COLORS[povPlayer.colorId];
  const povStage = !povToken
    ? ''
    : povToken.progress < 0
    ? 'Yard'
    : povToken.progress >= FINISH_PROGRESS
    ? 'Home'
    : povToken.progress > 50
    ? 'Lane'
    : `Tile ${povToken.progress + 1}`;
  const dieSlots = getDieSlotStatus(gameState);

  const skipVictoryCinematic = () => {
    setVictoryCinematic(false);
    setVictoryBannerReady(true);
  };

  return (
    <div className="relative w-full h-[calc(100vh-57px)] overflow-hidden bg-[#0f172a]">
      {/* 3D Arena Viewport */}
      <div ref={mountRef} className="w-full h-full" />

      {/* WebGL Context Lost Fallback */}
      {contextLost && (
        <div className="absolute inset-0 z-40 flex items-center justify-center bg-[#0f172a]/95 p-6">
          <div className="max-w-sm rounded-xl border border-white/15 bg-[#11161f] p-5 text-center space-y-2">
            <h2 className="font-display text-lg font-bold text-slate-100">3D Graphics Paused</h2>
            <p className="text-xs text-slate-300">
              WebGL context was interrupted. Restore the window or restart the match to continue.
            </p>
          </div>
        </div>
      )}

      {/* Top HUD Bar */}
      <div className="pointer-events-none absolute top-3 left-3 right-3 flex flex-wrap items-start justify-between gap-2 z-10">
        {/* Player Strip (Color + Name + Icon/Character + Progress — never color alone) */}
        <div className="pointer-events-auto flex flex-wrap items-center gap-1.5 rounded-xl border border-white/10 bg-[#0d1117]/92 p-1.5 shadow-lg">
          {gameState.players.map((p) => {
            const fColor = FACTION_COLORS[p.colorId];
            const cSpec = CHARACTER_REGISTRY[p.characterId];
            const isTurn = p.playerIndex === gameState.currentPlayerIndex;
            return (
              <div
                key={p.playerIndex}
                className={`flex items-center gap-2 rounded-lg px-2.5 py-1.5 text-xs transition-colors ${
                  isTurn ? 'bg-white/12 border border-amber-400/60' : 'border border-transparent opacity-80'
                }`}
              >
                <span
                  className="h-3 w-3 rounded-sm shrink-0 flex items-center justify-center text-[9px] font-bold text-white"
                  style={{ backgroundColor: fColor.hex }}
                  aria-hidden="true"
                >
                  {p.playerIndex + 1}
                </span>
                <div className="leading-tight">
                  <div className="font-semibold text-slate-100 whitespace-nowrap">
                    {p.name}
                    {heroPowersEnabled ? ` · ${cSpec.name}` : ''}
                  </div>
                  <div className="text-[11px] text-slate-400 font-mono-tabular whitespace-nowrap">
                    Home {p.finishedCount}/4
                    {heroPowersEnabled ? ` · Charges ${p.charges}/${p.maxCharges}` : ''}
                  </div>
                </div>
              </div>
            );
          })}
        </div>

        {/* Camera & Utility Buttons */}
        <div className="pointer-events-auto flex items-center gap-1 rounded-xl border border-white/10 bg-[#0d1117]/92 p-1.5 shadow-lg">
          <button
            onClick={() => setCameraPreset('angle')}
            aria-label="Three-quarter board angle"
            className={`rounded-md px-2.5 py-1.5 text-xs cursor-pointer whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-amber-400 ${
              cameraViewMode === 'board'
                ? 'bg-amber-500 text-slate-950 font-semibold'
                : 'text-slate-300 hover:bg-white/10'
            }`}
          >
            Board View
          </button>
          <button
            onClick={() => setCameraPreset('top')}
            aria-label="Top-down board view"
            className="rounded-md px-2.5 py-1.5 text-xs text-slate-300 hover:bg-white/10 cursor-pointer whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-amber-400"
          >
            Top
          </button>
          <button
            onClick={toggleHeroPov}
            aria-label="Toggle 3rd-person hero view"
            className={`flex items-center gap-1 rounded-md px-2.5 py-1.5 text-xs cursor-pointer whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-amber-400 ${
              cameraViewMode === 'hero_pov'
                ? 'bg-amber-500 text-slate-950 font-semibold'
                : 'text-slate-300 hover:bg-white/10'
            }`}
          >
            <Eye className="h-3.5 w-3.5" />
            <span>3rd Person</span>
          </button>
          <button
            onClick={() =>
              onChangeSettings({ ...userSettings, soundMuted: !userSettings.soundMuted })
            }
            aria-label={userSettings.soundMuted ? 'Unmute audio' : 'Mute audio'}
            title={userSettings.soundMuted ? 'Unmute audio' : 'Mute audio'}
            className="rounded-md p-1.5 text-slate-300 hover:bg-white/10 cursor-pointer focus-visible:outline-2 focus-visible:outline-amber-400"
          >
            {userSettings.soundMuted ? <VolumeX className="h-4 w-4" /> : <Volume2 className="h-4 w-4" />}
          </button>
          <button
            onClick={() => setShowLogDrawer((v) => !v)}
            aria-label="Toggle match log"
            title="Match Log"
            className="rounded-md p-1.5 text-slate-300 hover:bg-white/10 cursor-pointer focus-visible:outline-2 focus-visible:outline-amber-400"
          >
            <ScrollText className="h-4 w-4" />
          </button>
          <button
            onClick={() => setShowSettingsModal(true)}
            aria-label="Open settings"
            title="Settings"
            className="rounded-md p-1.5 text-slate-300 hover:bg-white/10 cursor-pointer focus-visible:outline-2 focus-visible:outline-amber-400"
          >
            <SlidersHorizontal className="h-4 w-4" />
          </button>
          <button
            onClick={() => {
              setShowPauseModal(true);
              setConfirmRestart(false);
            }}
            aria-label="Pause match"
            title="Pause Match (Esc)"
            className="rounded-md p-1.5 text-slate-300 hover:bg-white/10 cursor-pointer focus-visible:outline-2 focus-visible:outline-amber-400"
          >
            <Pause className="h-4 w-4" />
          </button>
        </div>
      </div>

      {/* Transient Event Toast */}
      {bannerNotice && (
        <div className="pointer-events-none absolute top-20 left-1/2 -translate-x-1/2 z-20 rounded-lg border border-amber-400/50 bg-[#0d1117]/95 px-4 py-2 text-xs font-medium text-amber-200 shadow-lg">
          {bannerNotice}
        </div>
      )}

      {/* King's Territory Skip Cinematic Floating Prompt */}
      {victoryCinematic && gameState.winnerPlayerIndex !== null && (
        <div className="absolute bottom-5 left-1/2 -translate-x-1/2 z-30 flex items-center gap-3 rounded-xl border border-amber-400/50 bg-[#0d1117]/95 px-5 py-3 shadow-2xl">
          <Trophy className="h-5 w-5 text-amber-400 shrink-0" />
          <div className="text-xs">
            <div className="font-display font-bold text-amber-300">
              {gameState.players[gameState.winnerPlayerIndex].name} Claims King’s Territory!
            </div>
            <div className="text-slate-300">Celebrating 4/4 finished pieces</div>
          </div>
          <button
            onClick={skipVictoryCinematic}
            className="rounded-lg bg-amber-500 px-3 py-1.5 text-xs font-semibold text-slate-950 hover:bg-amber-400 cursor-pointer whitespace-nowrap shrink-0"
          >
            Skip
          </button>
        </div>
      )}

      {/* Battle Log Drawer */}
      {showLogDrawer && (
        <div className="absolute top-16 right-3 z-30 w-[min(340px,90vw)] max-h-[55vh] flex flex-col rounded-xl border border-white/15 bg-[#0d1117]/95 shadow-2xl">
          <div className="flex items-center justify-between border-b border-white/10 px-3.5 py-2.5">
            <span className="font-display text-xs font-semibold text-slate-100">Match Log</span>
            <button
              onClick={() => setShowLogDrawer(false)}
              aria-label="Close match log"
              className="text-slate-400 hover:text-white cursor-pointer"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
          <div className="flex-1 overflow-y-auto p-3 space-y-2 text-xs">
            {gameState.logs.map((entry) => (
              <div key={entry.id} className="border-b border-white/5 pb-1.5 text-slate-300">
                <span className="font-mono-tabular text-slate-500 mr-1.5">T{entry.turn}</span>
                <span>{entry.message}</span>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Right-Side Dice, Hero POV Switcher & Turn Control Panel (leaves bottom & center open) */}
      {gameState.winnerPlayerIndex === null && (
        <div
          className={`absolute right-3 top-1/2 -translate-y-1/2 z-20 flex items-center transition-transform duration-200 ${
            dockCollapsed ? 'translate-x-[calc(100%-22px)]' : 'translate-x-0'
          }`}
        >
          <button
            onClick={() => setDockCollapsed((c) => !c)}
            aria-label={dockCollapsed ? 'Show side controls' : 'Hide side controls'}
            title={dockCollapsed ? 'Show Controls' : 'Hide Controls'}
            className="flex h-16 w-6 items-center justify-center rounded-l-lg border border-r-0 border-white/15 bg-[#0d1117]/95 text-slate-300 hover:text-white cursor-pointer shrink-0 shadow-lg"
          >
            {dockCollapsed ? (
              <ChevronLeft className="h-4 w-4" />
            ) : (
              <ChevronRight className="h-4 w-4" />
            )}
          </button>

          <div className="w-[238px] sm:w-[258px] max-h-[calc(100vh-136px)] overflow-y-auto rounded-xl border border-white/15 bg-[#0d1117]/95 p-3 shadow-2xl space-y-3">
            {/* Active Turn Info */}
            <div className="flex items-start gap-2.5 border-b border-white/10 pb-2.5">
              <span
                className="mt-0.5 h-5 w-5 rounded-sm shrink-0 flex items-center justify-center text-[11px] font-bold text-white"
                style={{ backgroundColor: currentColor.hex }}
                aria-hidden="true"
              >
                {currentPlayer.playerIndex + 1}
              </span>
              <div className="min-w-0">
                <div className="text-xs font-semibold text-slate-100 truncate">
                  {currentPlayer.name}’s Turn
                  {heroPowersEnabled ? ` · ${currentChar.name}` : ` · ${currentColor.name}`}
                </div>
                <div className="text-[11px] text-slate-400 leading-snug mt-0.5">
                  {currentPlayer.isAI
                    ? 'AI opponent is choosing a move...'
                    : gameState.selectedAbilityMode
                    ? `Select a target for ${currentAbility.name}`
                    : gameState.phase === 'awaiting_roll'
                    ? heroPowersEnabled
                      ? 'Roll 2 dice (Space) or use a power'
                      : 'Roll 2 dice (Space) to continue'
                    : gameState.phase === 'awaiting_reroll_or_move'
                    ? `Rolled ${gameState.diceValues?.join(' & ') ?? gameState.diceValue} — Move or reroll`
                    : `Using Die ${gameState.diceValue} — Pick a piece (1–4)`}
                </div>
              </div>
            </div>

            {/* Dual Side Dice Display & Roll Control */}
            <div className="space-y-2">
              <div className="flex items-center justify-between text-[11px] text-slate-400">
                <span>2 Dice</span>
                <span className="font-mono-tabular text-amber-300 font-semibold">
                  {gameState.diceValues
                    ? `${gameState.remainingDice.length} left`
                    : 'Ready'}
                </span>
              </div>

              <div className="grid grid-cols-2 gap-1.5">
                {dieSlots.map((slot, idx) => {
                  const canSwitch =
                    !currentPlayer.isAI &&
                    !isAnimating &&
                    slot.remainingIdx !== null &&
                    (gameState.phase === 'awaiting_move' || gameState.phase === 'awaiting_reroll_or_move');
                  return (
                    <button
                      key={idx}
                      type="button"
                      onClick={() => slot.remainingIdx !== null && handleSelectDie(slot.remainingIdx)}
                      disabled={!canSwitch}
                      className={`flex items-center gap-2 rounded-lg border px-2 py-1.5 text-left transition-colors ${
                        slot.used
                          ? 'border-white/5 bg-white/[0.02] opacity-40'
                          : slot.active
                          ? 'border-amber-400 bg-amber-500/15'
                          : 'border-white/15 bg-white/[0.04] hover:border-amber-400/50'
                      } ${canSwitch ? 'cursor-pointer' : 'cursor-default'}`}
                    >
                      <DieFaceBadge value={slot.value} />
                      <div className="min-w-0 leading-tight">
                        <div className="text-[10px] font-semibold text-slate-200">
                          Die {idx + 1}
                        </div>
                        <div className="text-[10px] font-mono-tabular text-slate-400">
                          {slot.used
                            ? 'Used'
                            : slot.active
                            ? 'Active'
                            : slot.value !== null
                            ? 'Tap'
                            : 'Wait'}
                        </div>
                      </div>
                    </button>
                  );
                })}
              </div>

              <button
                onClick={handleRollDice}
                disabled={currentPlayer.isAI || isAnimating || gameState.phase !== 'awaiting_roll'}
                className="w-full flex items-center justify-center gap-2 rounded-lg bg-amber-500 px-3.5 py-2.5 text-xs font-semibold text-slate-950 hover:bg-amber-400 disabled:opacity-40 disabled:cursor-not-allowed transition-colors cursor-pointer focus-visible:outline-2 focus-visible:outline-amber-400"
              >
                <Dices className="h-4 w-4 shrink-0" />
                <span>
                  {gameState.phase === 'awaiting_roll'
                    ? 'Roll 2 Dice'
                    : `Playing Die ${gameState.diceValue ?? ''}`}
                </span>
              </button>
            </div>

            {/* 3rd-Person My-Tokens View (< >) & Board Overview Switch */}
            <div className="rounded-lg border border-white/10 bg-white/[0.03] p-2.5 space-y-2">
              <div className="flex items-center justify-between gap-2">
                <span className="text-[11px] font-medium text-slate-300">3rd Person</span>
                <button
                  onClick={toggleHeroPov}
                  className={`flex items-center gap-1 rounded-md px-2 py-1 text-[11px] font-semibold transition-colors cursor-pointer whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-amber-400 ${
                    cameraViewMode === 'hero_pov'
                      ? 'bg-sky-500/25 border border-sky-400/50 text-sky-200 hover:bg-sky-500/35'
                      : 'bg-white/10 text-slate-200 hover:bg-white/15'
                  }`}
                >
                  {cameraViewMode === 'hero_pov' ? (
                    <>
                      <Compass className="h-3 w-3" />
                      <span>Board View</span>
                    </>
                  ) : (
                    <>
                      <Eye className="h-3 w-3" />
                      <span>3rd Person</span>
                    </>
                  )}
                </button>
              </div>

              <div className="flex items-center gap-1.5">
                <button
                  onClick={() => cycleHeroPov(-1)}
                  aria-label="Previous own hero"
                  title="Previous My Hero (<)"
                  className="flex h-8 w-8 items-center justify-center rounded-md border border-white/15 bg-white/5 text-slate-200 hover:bg-white/15 cursor-pointer shrink-0 focus-visible:outline-2 focus-visible:outline-amber-400"
                >
                  <ChevronLeft className="h-4 w-4" />
                </button>

                <button
                  onClick={toggleHeroPov}
                  className="flex-1 min-w-0 rounded-md border border-white/10 bg-[#11161f] px-2 py-1 text-left hover:border-amber-400/40 cursor-pointer"
                >
                  <div className="flex items-center gap-1.5">
                    <span
                      className="h-2.5 w-2.5 rounded-sm shrink-0"
                      style={{ backgroundColor: povColor.hex }}
                      aria-hidden="true"
                    />
                    <span className="text-[11px] font-semibold text-slate-100 truncate">
                      {povChar.name} #{(povToken?.tokenIndex ?? 0) + 1} · {povSlotNumber}/{myTokens.length}
                    </span>
                  </div>
                  <div className="text-[10px] font-mono-tabular text-slate-400 mt-0.5 truncate">
                    {cameraViewMode === 'hero_pov' ? `3rd Person · ${povStage}` : `My Hero · ${povStage}`}
                  </div>
                </button>

                <button
                  onClick={() => cycleHeroPov(1)}
                  aria-label="Next own hero"
                  title="Next My Hero (>)"
                  className="flex h-8 w-8 items-center justify-center rounded-md border border-white/15 bg-white/5 text-slate-200 hover:bg-white/15 cursor-pointer shrink-0 focus-visible:outline-2 focus-visible:outline-amber-400"
                >
                  <ChevronRight className="h-4 w-4" />
                </button>
              </div>
            </div>

            {/* Hero Power */}
            {heroPowersEnabled && (
              <div className="space-y-2 border-t border-white/10 pt-2.5">
                <button
                  onClick={() => handleTriggerAbility(currentAbility.id)}
                  disabled={!canUseAbilityNow}
                  className={`w-full flex items-center justify-between gap-2 rounded-lg border px-3 py-2 text-xs font-semibold transition-colors cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed focus-visible:outline-2 focus-visible:outline-amber-400 ${
                    gameState.selectedAbilityMode === currentAbility.id
                      ? 'border-purple-400 bg-purple-500/25 text-purple-100'
                      : 'border-white/15 bg-white/5 text-slate-100 hover:bg-white/10'
                  }`}
                >
                  <span className="flex items-center gap-1.5 truncate">
                    <AbilityIcon abilityId={currentAbility.id} className="w-4 h-4 text-amber-400 shrink-0" />
                    <span className="truncate">{currentAbility.name}</span>
                  </span>
                  <span className="font-mono-tabular text-amber-300 shrink-0">
                    {currentPlayer.charges}/{currentPlayer.maxCharges}
                  </span>
                </button>

                {!currentPlayer.isAI && gameState.selectedAbilityMode && (
                  <div className="space-y-1.5">
                    <div className="flex items-center justify-between text-[11px] text-purple-300">
                      <span>Select Target</span>
                      <button
                        onClick={() => setGameState((s) => ({ ...s, selectedAbilityMode: null }))}
                        className="text-slate-400 hover:text-white cursor-pointer"
                      >
                        Cancel
                      </button>
                    </div>
                    <div className="flex flex-col gap-1">
                      {abilityTargets.map((t) => (
                        <button
                          key={t.targetId}
                          onClick={() => handleTriggerAbility(currentAbility.id, t.targetId)}
                          className="w-full text-left rounded-md border border-purple-400/50 bg-purple-500/15 px-2.5 py-1.5 text-xs text-purple-100 hover:bg-purple-500/30 cursor-pointer"
                        >
                          {t.label}
                        </button>
                      ))}
                    </div>
                  </div>
                )}
              </div>
            )}

            {/* Legal Moves */}
            {!currentPlayer.isAI &&
              !gameState.selectedAbilityMode &&
              (gameState.phase === 'awaiting_move' || gameState.phase === 'awaiting_reroll_or_move') && (
                <div className="space-y-1.5 border-t border-white/10 pt-2.5">
                  <div className="text-[11px] text-slate-400">
                    Legal Moves · Die {gameState.diceValue ?? ''}
                  </div>
                  <div className="flex flex-col gap-1.5">
                    {gameState.validMoveTokenIds.length > 0 ? (
                      gameState.validMoveTokenIds.map((tId) => {
                        const tok = gameState.tokens.find((t) => t.id === tId);
                        if (!tok) return null;
                        return (
                          <button
                            key={tId}
                            onClick={() => handleMoveToken(tId)}
                            disabled={isAnimating}
                            className="w-full text-left rounded-md border border-amber-400/50 bg-amber-500/15 px-2.5 py-1.5 text-xs font-medium text-amber-200 hover:bg-amber-500/30 cursor-pointer focus-visible:outline-2 focus-visible:outline-amber-400"
                          >
                            {tok.progress === -1
                              ? `Deploy #${tok.tokenIndex + 1} (Die ${gameState.diceValue})`
                              : `Move #${tok.tokenIndex + 1} (${tok.progress}→${tok.progress + (gameState.diceValue ?? 0)} · Die ${gameState.diceValue})`}
                          </button>
                        );
                      })
                    ) : (
                      <button
                        onClick={() => setGameState((s) => skipTurnIfNoMoves(s))}
                        className="w-full rounded-md border border-white/15 bg-white/5 px-3 py-1.5 text-xs text-slate-200 hover:bg-white/10 cursor-pointer"
                      >
                        No Moves — Pass Turn
                      </button>
                    )}
                  </div>
                </div>
              )}
          </div>
        </div>
      )}

      {/* Pause Modal */}
      {showPauseModal && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4"
          role="dialog"
          aria-modal="true"
          aria-labelledby="pause-modal-title"
        >
          <div className="w-full max-w-sm rounded-xl border border-white/15 bg-[#11161f] p-5 shadow-2xl space-y-4">
            <div className="flex items-center justify-between border-b border-white/10 pb-3">
              <h2 id="pause-modal-title" className="font-display text-lg font-bold text-slate-100">
                Match Paused
              </h2>
              <button
                onClick={() => setShowPauseModal(false)}
                aria-label="Resume match"
                className="rounded-lg p-1 text-slate-400 hover:bg-white/10 hover:text-white cursor-pointer"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="space-y-2">
              <button
                onClick={() => setShowPauseModal(false)}
                className="w-full rounded-lg bg-amber-500 px-4 py-2.5 text-xs font-semibold text-slate-950 hover:bg-amber-400 cursor-pointer"
              >
                Resume Match
              </button>

              {!confirmRestart ? (
                <button
                  onClick={() => setConfirmRestart(true)}
                  className="w-full flex items-center justify-center gap-2 rounded-lg border border-white/15 bg-white/5 px-4 py-2.5 text-xs font-medium text-slate-200 hover:bg-white/10 cursor-pointer"
                >
                  <RotateCcw className="h-3.5 w-3.5" />
                  <span>Restart Match</span>
                </button>
              ) : (
                <div className="rounded-lg border border-rose-400/40 bg-rose-500/10 p-3 space-y-2">
                  <div className="text-xs text-rose-200">
                    Reset all pieces and restart this match?
                  </div>
                  <div className="flex gap-2">
                    <button
                      onClick={handleRestartMatch}
                      className="flex-1 rounded-md bg-rose-500 px-3 py-1.5 text-xs font-semibold text-white hover:bg-rose-400 cursor-pointer"
                    >
                      Confirm Restart
                    </button>
                    <button
                      onClick={() => setConfirmRestart(false)}
                      className="flex-1 rounded-md border border-white/15 bg-white/5 px-3 py-1.5 text-xs text-slate-200 hover:bg-white/10 cursor-pointer"
                    >
                      Cancel
                    </button>
                  </div>
                </div>
              )}

              <button
                onClick={() => {
                  setShowPauseModal(false);
                  onExitToSelect();
                }}
                className="w-full rounded-lg border border-white/15 bg-white/5 px-4 py-2.5 text-xs font-medium text-slate-200 hover:bg-white/10 cursor-pointer"
              >
                Match Setup
              </button>

              <button
                onClick={() => {
                  setShowPauseModal(false);
                  onExitToMenu();
                }}
                className="w-full rounded-lg border border-white/15 bg-white/5 px-4 py-2.5 text-xs font-medium text-slate-300 hover:bg-white/10 cursor-pointer"
              >
                Exit to Main Menu
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Settings Modal */}
      <SettingsModal
        open={showSettingsModal}
        onClose={() => setShowSettingsModal(false)}
        settings={userSettings}
        onChangeSettings={onChangeSettings}
        onResetCamera={() => setCameraPreset('angle')}
      />

      {/* Victory Overlay */}
      {gameState.winnerPlayerIndex !== null && victoryBannerReady && (
        <div className="absolute inset-0 z-30 flex items-center justify-center bg-black/75 p-4">
          <div className="w-full max-w-md rounded-xl border border-amber-400/40 bg-[#11161f] p-6 text-center shadow-2xl space-y-4">
            <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-full bg-amber-500/20 text-amber-400">
              <Trophy className="h-7 w-7" />
            </div>
            <div>
              <div className="text-xs text-amber-400 font-medium">King’s Territory Conquered</div>
              <h2 className="font-display text-2xl font-bold text-white mt-1">
                {gameState.players[gameState.winnerPlayerIndex].name} Wins!
              </h2>
              <div className="mt-2 flex items-center justify-center gap-2 text-xs text-slate-300">
                <span
                  className="h-3 w-3 rounded-sm shrink-0"
                  style={{
                    backgroundColor:
                      FACTION_COLORS[gameState.players[gameState.winnerPlayerIndex].colorId].hex,
                  }}
                />
                <span>
                  {FACTION_COLORS[gameState.players[gameState.winnerPlayerIndex].colorId].name}
                </span>
                <span aria-hidden="true">·</span>
                <span>
                  {
                    CHARACTER_REGISTRY[
                      gameState.players[gameState.winnerPlayerIndex].characterId
                    ].name
                  }
                </span>
                <span aria-hidden="true">·</span>
                <span className="font-mono-tabular">4/4 Home in {gameState.turnNumber} turns</span>
              </div>
            </div>
            <div className="flex flex-wrap items-center justify-center gap-2.5 pt-2">
              <button
                onClick={handleRestartMatch}
                className="rounded-lg bg-amber-500 px-5 py-2.5 text-xs font-semibold text-slate-950 hover:bg-amber-400 cursor-pointer whitespace-nowrap shrink-0"
              >
                Rematch
              </button>
              <button
                onClick={onExitToSelect}
                className="rounded-lg border border-white/15 bg-white/5 px-4 py-2.5 text-xs font-medium text-slate-200 hover:bg-white/10 cursor-pointer whitespace-nowrap shrink-0"
              >
                Match Setup
              </button>
              <button
                onClick={onExitToMenu}
                className="rounded-lg border border-white/15 bg-white/5 px-4 py-2.5 text-xs font-medium text-slate-300 hover:bg-white/10 cursor-pointer whitespace-nowrap shrink-0"
              >
                Main Menu
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
