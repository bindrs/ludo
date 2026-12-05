import type {
  BoardTrapState,
  LudoGameState,
  TokenState,
  TrapType,
  TriggeredTrapEvent,
} from '../types/game';
import {
  MAIN_TRACK_LENGTH,
  SAFE_TRACK_INDICES,
  TERRITORY_CONFIGS,
  getGlobalTrackIndex,
} from './ludoBoard';

export interface TrapSpec {
  type: TrapType;
  name: string;
  description: string;
  knockbackSteps: number;
  stunTurns: number;
  cooldownTurns: number;
  accentHex: number;
}

export const TRAP_SPECS: Record<TrapType, TrapSpec> = {
  spike_trap: {
    type: 'spike_trap',
    name: 'Spike Pit',
    description: 'Concealed steel spikes erupt and knock the hero back 3 spaces.',
    knockbackSteps: 3,
    stunTurns: 0,
    cooldownTurns: 3,
    accentHex: 0xef4444,
  },
  snare_trap: {
    type: 'snare_trap',
    name: 'Iron Snare',
    description: 'Heavy serrated jaws clamp shut, stunning the hero for 1 turn.',
    knockbackSteps: 0,
    stunTurns: 1,
    cooldownTurns: 3,
    accentHex: 0xf59e0b,
  },
  curse_mire: {
    type: 'curse_mire',
    name: 'Shadow Mire',
    description: 'Arcane bog saps momentum and pushes the hero back 2 spaces.',
    knockbackSteps: 2,
    stunTurns: 0,
    cooldownTurns: 3,
    accentHex: 0xa855f7,
  },
  ambush_bomb: {
    type: 'ambush_bomb',
    name: 'Ember Mine',
    description: 'Black-powder charge detonates, blasting the hero back 4 spaces.',
    knockbackSteps: 4,
    stunTurns: 0,
    cooldownTurns: 3,
    accentHex: 0xf97316,
  },
};

// Symmetric hazard layout across all 4 quadrants (strictly on non-safe main-track squares)
export const TRAP_LAYOUT: readonly { globalTile: number; type: TrapType }[] = [
  { globalTile: 4, type: 'spike_trap' },
  { globalTile: 10, type: 'snare_trap' },
  { globalTile: 17, type: 'curse_mire' },
  { globalTile: 23, type: 'ambush_bomb' },
  { globalTile: 30, type: 'spike_trap' },
  { globalTile: 36, type: 'snare_trap' },
  { globalTile: 43, type: 'curse_mire' },
  { globalTile: 49, type: 'ambush_bomb' },
] as const;

export function createInitialBoardTraps(): BoardTrapState[] {
  return TRAP_LAYOUT.map((entry) => {
    const spec = TRAP_SPECS[entry.type];
    return {
      id: `trap_${entry.globalTile}`,
      type: spec.type,
      name: spec.name,
      description: spec.description,
      globalTile: entry.globalTile,
      cooldownTurnsRemaining: 0,
    };
  });
}

export function findArmedTrapAtTile(
  traps: BoardTrapState[],
  globalTile: number | null
): BoardTrapState | undefined {
  if (globalTile === null) return undefined;
  return traps.find((t) => t.globalTile === globalTile && t.cooldownTurnsRemaining === 0);
}

export function resolveTrapOnLanding(
  state: LudoGameState,
  playerIndex: number,
  token: TokenState
): TriggeredTrapEvent | undefined {
  if (!state.rules.trapsEnabled || token.progress < 0 || token.progress > 50) {
    return undefined;
  }

  const player = state.players[playerIndex];
  if (!player) return undefined;

  const landingGlobal = getGlobalTrackIndex(player.startTrackIndex, token.progress);
  const trap = findArmedTrapAtTile(state.traps, landingGlobal);
  if (!trap) return undefined;

  const spec = TRAP_SPECS[trap.type];

  if (token.shielded) {
    token.shielded = false;
    token.shieldExpiresTurn = null;
    state.logs.unshift({
      id: `trp_blk_${Date.now()}_${Math.random()}`,
      turn: state.turnNumber,
      playerIndex,
      type: 'block',
      message: `${player.name}'s Royal Shield deflected ${trap.name}!`,
    });
    return {
      trapId: trap.id,
      type: trap.type,
      name: trap.name,
      globalTile: trap.globalTile,
      landedProgress: token.progress,
      afterProgress: token.progress,
      knockbackSteps: 0,
      stunned: false,
      blockedByShield: true,
    };
  }

  trap.cooldownTurnsRemaining = spec.cooldownTurns;
  const landedProgress = token.progress;
  const afterProgress = Math.max(0, landedProgress - spec.knockbackSteps);
  const actualKnockback = landedProgress - afterProgress;
  token.progress = afterProgress;

  if (spec.stunTurns > 0) {
    token.stunnedTurns = Math.max(token.stunnedTurns, spec.stunTurns);
  }

  state.logs.unshift({
    id: `trp_${Date.now()}_${Math.random()}`,
    turn: state.turnNumber,
    playerIndex,
    type: 'trap',
    message:
      spec.stunTurns > 0
        ? `${player.name} #${token.tokenIndex + 1} stepped on ${trap.name} and is stunned for 1 turn!`
        : `${player.name} #${token.tokenIndex + 1} triggered ${trap.name} and was knocked back ${actualKnockback} spaces!`,
  });

  return {
    trapId: trap.id,
    type: trap.type,
    name: trap.name,
    globalTile: trap.globalTile,
    landedProgress,
    afterProgress,
    knockbackSteps: actualKnockback,
    stunned: spec.stunTurns > 0,
    blockedByShield: false,
  };
}

export function verifyTrapPlacements(): {
  valid: boolean;
  count: number;
  overlapsSafeTile: boolean;
  overlapsHomeEntry: boolean;
} {
  const homeEntries = new Set(TERRITORY_CONFIGS.map((t) => t.homeEntryTrackIndex));
  const seenTiles = new Set<number>();
  let overlapsSafeTile = false;
  let overlapsHomeEntry = false;

  for (const item of TRAP_LAYOUT) {
    if (item.globalTile < 0 || item.globalTile >= MAIN_TRACK_LENGTH) {
      return { valid: false, count: TRAP_LAYOUT.length, overlapsSafeTile, overlapsHomeEntry };
    }
    if (SAFE_TRACK_INDICES.has(item.globalTile)) overlapsSafeTile = true;
    if (homeEntries.has(item.globalTile)) overlapsHomeEntry = true;
    seenTiles.add(item.globalTile);
  }

  return {
    valid:
      TRAP_LAYOUT.length === 8 &&
      seenTiles.size === TRAP_LAYOUT.length &&
      !overlapsSafeTile &&
      !overlapsHomeEntry,
    count: TRAP_LAYOUT.length,
    overlapsSafeTile,
    overlapsHomeEntry,
  };
}
