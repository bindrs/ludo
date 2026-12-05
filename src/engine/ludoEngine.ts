import { CHARACTER_REGISTRY } from '../assets/characterRegistry';
import type {
  AbilityId,
  LudoGameState,
  LudoRulesConfig,
  PlayerSlotConfig,
  PlayerState,
  TokenState,
  TriggeredTrapEvent,
} from '../types/game';
import {
  createInitialBoardTraps,
  findArmedTrapAtTile,
  resolveTrapOnLanding,
} from './boardTraps';
import { DEFAULT_RULES_CONFIG } from './rulesConfig';
import { abilityChargeManager } from './abilities/AbilityChargeManager';
import { DEFAULT_ABILITY_CONFIG } from './abilities/AbilityConfig';
import { abilityCooldownManager } from './abilities/AbilityCooldownManager';
import { AbilityRegistry } from './abilities/AbilityRegistry';
import { characterAbilityManager } from './abilities/CharacterAbilityManager';
import {
  FINISH_PROGRESS,
  getCornerIndexForPlayer,
  getGlobalTrackIndex,
  getStartTrackForCorner,
  isGlobalTileSafe,
} from './ludoBoard';

export interface MoveResolution {
  nextState: LudoGameState;
  movedTokenId: string;
  fromProgress: number;
  toProgress: number;
  capturedTokenIds: string[];
  blockedByAbility?: AbilityId;
  blockedTokenId?: string;
  triggeredTrap?: TriggeredTrapEvent;
  markRewarded: boolean;
  bonusTurn: boolean;
}

export function createInitialGameState(
  slots: PlayerSlotConfig[],
  playerCount: number,
  rulesConfig: LudoRulesConfig = DEFAULT_RULES_CONFIG
): LudoGameState {
  const rules: LudoRulesConfig = { ...rulesConfig };
  const activeSlots = slots.slice(0, playerCount);
  const players: PlayerState[] = activeSlots.map((slot, idx) => {
    const corner = getCornerIndexForPlayer(idx, playerCount);
    const startTrackIndex = getStartTrackForCorner(corner);
    return {
      playerIndex: idx,
      name: slot.name || `Player ${idx + 1}`,
      isAI: slot.isAI,
      characterId: slot.characterId,
      colorId: slot.colorId,
      startTrackIndex,
      charges: rules.mode === 'hero_powers' ? DEFAULT_ABILITY_CONFIG.startingCharges : 0,
      maxCharges: rules.mode === 'hero_powers' ? DEFAULT_ABILITY_CONFIG.maxCharges : 0,
      cooldownRemaining: 0,
      rerolledThisTurn: false,
      finishedCount: 0,
    };
  });

  const tokens: TokenState[] = [];
  for (let p = 0; p < players.length; p++) {
    for (let t = 0; t < 4; t++) {
      tokens.push({
        id: `p${p}_t${t}`,
        playerIndex: p,
        tokenIndex: t,
        progress: -1,
        shielded: false,
        shieldExpiresTurn: null,
        evadeNextCapture: false,
        evadeExpiresTurn: null,
        markedByPlayer: null,
        markExpiresTurn: null,
        stunnedTurns: 0,
      });
    }
  }

  return {
    rules,
    players,
    tokens,
    traps: rules.trapsEnabled ? createInitialBoardTraps() : [],
    currentPlayerIndex: 0,
    turnNumber: 1,
    phase: 'awaiting_roll',
    diceValue: null,
    diceValues: null,
    remainingDice: [],
    selectedDieIndex: 0,
    pendingBonusTurn: false,
    newlyStunnedTokenIds: [],
    consecutiveSixes: 0,
    selectedAbilityMode: null,
    selectedSourceTokenId: null,
    validMoveTokenIds: [],
    winnerPlayerIndex: null,
    logs: [
      {
        id: 'init_log',
        turn: 1,
        playerIndex: 0,
        type: 'system',
        message: `${rules.mode === 'hero_powers' ? 'Hero Powers' : 'Classic Ludo'} match started with ${players.length} players${rules.trapsEnabled ? ' and board traps' : ''}. ${players[0].name}'s turn to roll.`,
      },
    ],
  };
}

function hasOpponentBlockadeAt(
  state: LudoGameState,
  movingPlayerIndex: number,
  globalTile: number
): boolean {
  if (!state.rules.blockadeBlocksOpponents) return false;
  if (state.rules.safeSquaresEnabled && isGlobalTileSafe(globalTile)) return false;
  const counts = new Map<number, number>();
  for (const tok of state.tokens) {
    if (tok.playerIndex === movingPlayerIndex) continue;
    if (tok.progress < 0 || tok.progress > 50) continue;
    const owner = state.players[tok.playerIndex];
    const g = getGlobalTrackIndex(owner.startTrackIndex, tok.progress);
    if (g === globalTile) {
      const next = (counts.get(tok.playerIndex) ?? 0) + 1;
      if (next >= 2) return true;
      counts.set(tok.playerIndex, next);
    }
  }
  return false;
}

export function computeValidMoves(
  state: LudoGameState,
  playerIndex: number,
  diceValue: number
): string[] {
  const player = state.players[playerIndex];
  if (!player) return [];
  return state.tokens
    .filter((t) => {
      if (t.playerIndex !== playerIndex) return false;
      if (t.stunnedTurns > 0) return false;
      if (t.progress === -1) return diceValue === state.rules.startRollRequirement;
      if (t.progress >= FINISH_PROGRESS) return false;
      const dest = t.progress + diceValue;
      if (state.rules.exactFinishRequired && dest > FINISH_PROGRESS) return false;
      const cappedDest = Math.min(dest, FINISH_PROGRESS);
      if (cappedDest <= 50) {
        const destGlobal = getGlobalTrackIndex(player.startTrackIndex, cappedDest);
        if (destGlobal !== null && hasOpponentBlockadeAt(state, playerIndex, destGlobal)) {
          return false;
        }
      }
      return true;
    })
    .map((t) => t.id);
}

export function rollDiceAuthoritative(
  state: LudoGameState,
  rng: () => number = Math.random
): LudoGameState {
  if (state.phase !== 'awaiting_roll' || state.winnerPlayerIndex !== null) {
    return state;
  }

  const player = state.players[state.currentPlayerIndex];
  const isTwoDice = state.rules.diceCount === 2;
  const d1 = Math.floor(rng() * 6) + 1;
  const d2 = isTwoDice ? Math.floor(rng() * 6) + 1 : null;
  const consecutiveSixes = isTwoDice
    ? d1 === 6 && d2 === 6
      ? state.consecutiveSixes + 1
      : 0
    : d1 === 6
    ? state.consecutiveSixes + 1
    : 0;

  const remainingDice = isTwoDice && d2 !== null ? [d1, d2] : [d1];
  const diceValues: [number, number] | null = isTwoDice && d2 !== null ? [d1, d2] : null;
  const rollLabel = isTwoDice && d2 !== null ? `${d1} & ${d2}` : `a ${d1}`;

  const nextState: LudoGameState = {
    ...state,
    players: state.players.map((p) => ({ ...p })),
    tokens: state.tokens.map((t) => ({ ...t })),
    traps: state.traps.map((tr) => ({ ...tr })),
    diceValue: d1,
    diceValues,
    remainingDice,
    selectedDieIndex: 0,
    pendingBonusTurn: false,
    newlyStunnedTokenIds: [],
    consecutiveSixes,
    selectedAbilityMode: null,
    logs: [
      {
        id: `roll_${Date.now()}_${Math.random()}`,
        turn: state.turnNumber,
        playerIndex: state.currentPlayerIndex,
        type: 'roll' as const,
        message: `${player.name} (${CHARACTER_REGISTRY[player.characterId].name}) rolled ${rollLabel}.`,
      },
      ...state.logs,
    ].slice(0, 40),
  };

  // Repeated-six forfeiture per configurable Ludo rules
  if (state.rules.maxConsecutiveSixes > 0 && consecutiveSixes >= state.rules.maxConsecutiveSixes) {
    nextState.logs.unshift({
      id: `six3_${Date.now()}`,
      turn: state.turnNumber,
      playerIndex: state.currentPlayerIndex,
      type: 'system',
      message: `${player.name} rolled ${consecutiveSixes} consecutive ${isTwoDice ? 'double 6s' : '6s'}! Turn passed.`,
    });
    return advanceTurn(nextState);
  }

  const moves0 = computeValidMoves(nextState, state.currentPlayerIndex, remainingDice[0]);
  const moves1 =
    remainingDice.length > 1
      ? computeValidMoves(nextState, state.currentPlayerIndex, remainingDice[1])
      : [];

  let chosenIdx = 0;
  let validMoveTokenIds = moves0;
  if (moves0.length === 0 && moves1.length > 0) {
    chosenIdx = 1;
    validMoveTokenIds = moves1;
  }

  nextState.selectedDieIndex = chosenIdx;
  nextState.diceValue = remainingDice[chosenIdx];
  nextState.validMoveTokenIds = validMoveTokenIds;

  // Hooded Rogue gets an optional reroll phase only when Hero Powers mode is enabled
  const canUseDiceTrick =
    state.rules.mode === 'hero_powers' &&
    player.characterId === 'rogue_hooded' &&
    player.charges > 0 &&
    !player.rerolledThisTurn;

  if (canUseDiceTrick) {
    nextState.phase = 'awaiting_reroll_or_move';
  } else if (validMoveTokenIds.length > 0) {
    nextState.phase = 'awaiting_move';
  } else {
    nextState.logs.unshift({
      id: `nomove_${Date.now()}`,
      turn: state.turnNumber,
      playerIndex: state.currentPlayerIndex,
      type: 'system',
      message: `${player.name} has no legal moves on ${rollLabel}.`,
    });
    return advanceTurn(nextState);
  }

  return nextState;
}

export function selectActiveDieAuthoritative(
  state: LudoGameState,
  dieIndex: number
): LudoGameState {
  if (
    (state.phase !== 'awaiting_move' && state.phase !== 'awaiting_reroll_or_move') ||
    dieIndex < 0 ||
    dieIndex >= state.remainingDice.length ||
    dieIndex === state.selectedDieIndex
  ) {
    return state;
  }
  const chosenValue = state.remainingDice[dieIndex];
  const validMoves = computeValidMoves(state, state.currentPlayerIndex, chosenValue);
  if (validMoves.length === 0) {
    return state;
  }
  return {
    ...state,
    selectedDieIndex: dieIndex,
    diceValue: chosenValue,
    validMoveTokenIds: validMoves,
  };
}

export function skipTurnIfNoMoves(state: LudoGameState): LudoGameState {
  if (state.validMoveTokenIds.length > 0) return state;
  return state.pendingBonusTurn ? grantBonusTurn(state) : advanceTurn(state);
}

export function moveTokenAuthoritative(
  state: LudoGameState,
  tokenId: string
): MoveResolution | null {
  if (
    (state.phase !== 'awaiting_move' && state.phase !== 'awaiting_reroll_or_move') ||
    state.diceValue === null ||
    !state.validMoveTokenIds.includes(tokenId)
  ) {
    return null;
  }

  const hasRemaining = state.remainingDice.length > 0;
  const usedIdx = hasRemaining
    ? Math.max(0, Math.min(state.selectedDieIndex, state.remainingDice.length - 1))
    : 0;
  const dice = hasRemaining ? state.remainingDice[usedIdx] : state.diceValue!;
  const nextRemaining = hasRemaining
    ? state.remainingDice.filter((_, idx) => idx !== usedIdx)
    : [];

  const nextState: LudoGameState = {
    ...state,
    players: state.players.map((p) => ({ ...p })),
    tokens: state.tokens.map((t) => ({ ...t })),
    traps: state.traps.map((tr) => ({ ...tr })),
    remainingDice: nextRemaining,
    newlyStunnedTokenIds: [...(state.newlyStunnedTokenIds ?? [])],
    validMoveTokenIds: [],
    selectedAbilityMode: null,
    logs: [...state.logs],
  };

  const player = nextState.players[nextState.currentPlayerIndex];
  const token = nextState.tokens.find((t) => t.id === tokenId);
  if (!token) return null;

  const fromProgress = token.progress;
  const rawTo = fromProgress === -1 ? 0 : fromProgress + dice;
  if (nextState.rules.exactFinishRequired && rawTo > FINISH_PROGRESS) return null;
  const toProgress = Math.min(rawTo, FINISH_PROGRESS);

  token.progress = toProgress;

  const capturedTokenIds: string[] = [];
  let blockedByAbility: AbilityId | undefined;
  let blockedTokenId: string | undefined;
  let markRewarded = false;

  // Check capture on main track
  if (toProgress <= 50) {
    const landingGlobal = getGlobalTrackIndex(player.startTrackIndex, toProgress);
    const tileProtected = nextState.rules.safeSquaresEnabled && isGlobalTileSafe(landingGlobal);
    if (landingGlobal !== null && !tileProtected) {
      const opponentsHere = nextState.tokens.filter((opp) => {
        if (opp.playerIndex === player.playerIndex) return false;
        if (opp.progress < 0 || opp.progress > 50) return false;
        const oppOwner = nextState.players[opp.playerIndex];
        return getGlobalTrackIndex(oppOwner.startTrackIndex, opp.progress) === landingGlobal;
      });

      for (const opp of opponentsHere) {
        if (opp.shielded) {
          opp.shielded = false;
          opp.shieldExpiresTurn = null;
          blockedByAbility = 'royal_shield';
          blockedTokenId = opp.id;
          nextState.logs.unshift({
            id: `blk_${Date.now()}_${Math.random()}`,
            turn: nextState.turnNumber,
            playerIndex: opp.playerIndex,
            type: 'block',
            message: `${nextState.players[opp.playerIndex].name}'s Royal Shield blocked ${player.name}'s capture!`,
          });
        } else if (opp.evadeNextCapture) {
          opp.evadeNextCapture = false;
          opp.evadeExpiresTurn = null;
          blockedByAbility = 'shadow_escape';
          blockedTokenId = opp.id;
          nextState.logs.unshift({
            id: `dod_${Date.now()}_${Math.random()}`,
            turn: nextState.turnNumber,
            playerIndex: opp.playerIndex,
            type: 'block',
            message: `${nextState.players[opp.playerIndex].name}'s Shadow Escape dodged ${player.name}'s capture!`,
          });
        } else {
          // Legal capture! Check Ranger Target Mark reward first
          if (
            opp.markedByPlayer === player.playerIndex &&
            player.characterId === 'ranger'
          ) {
            const added = abilityChargeManager.awardCharge(
              player,
              DEFAULT_ABILITY_CONFIG.targetMarkBonusCharge
            );
            markRewarded = added > 0;
            nextState.logs.unshift({
              id: `mrk_${Date.now()}_${Math.random()}`,
              turn: nextState.turnNumber,
              playerIndex: player.playerIndex,
              type: 'ability',
              message: `Eagle Eye bounty claimed! ${player.name} gained +${added} power charge.`,
            });
          }

          opp.progress = -1;
          opp.markedByPlayer = null;
          opp.markExpiresTurn = null;
          opp.stunnedTurns = 0;
          capturedTokenIds.push(opp.id);
          nextState.logs.unshift({
            id: `cap_${Date.now()}_${Math.random()}`,
            turn: nextState.turnNumber,
            playerIndex: player.playerIndex,
            type: 'capture',
            message: `${player.name} captured ${nextState.players[opp.playerIndex].name} #${opp.tokenIndex + 1}!`,
          });
        }
      }
    }
  }

  // Check armed board trap hazard on the main track
  const triggeredTrap = resolveTrapOnLanding(nextState, player.playerIndex, token);

  // Check if token reached final home citadel
  const reachedFinish = toProgress === FINISH_PROGRESS;
  if (reachedFinish) {
    player.finishedCount = nextState.tokens.filter(
      (t) => t.playerIndex === player.playerIndex && t.progress === FINISH_PROGRESS
    ).length;

    nextState.logs.unshift({
      id: `fin_${Date.now()}_${Math.random()}`,
      turn: nextState.turnNumber,
      playerIndex: player.playerIndex,
      type: 'move',
      message: `${player.name}'s Hero #${token.tokenIndex + 1} reached the Citadel! (${player.finishedCount}/4)`,
    });

    if (player.finishedCount >= 4) {
      nextState.winnerPlayerIndex = player.playerIndex;
      nextState.phase = 'match_over';
      nextState.logs.unshift({
        id: `win_${Date.now()}`,
        turn: nextState.turnNumber,
        playerIndex: player.playerIndex,
        type: 'victory',
        message: `${player.name} (${CHARACTER_REGISTRY[player.characterId].name}) claims Victory!`,
      });
      return {
        nextState,
        movedTokenId: token.id,
        fromProgress,
        toProgress,
        capturedTokenIds,
        blockedByAbility,
        blockedTokenId,
        markRewarded,
        bonusTurn: false,
      };
    }
  } else {
    nextState.logs.unshift({
      id: `mv_${Date.now()}_${Math.random()}`,
      turn: nextState.turnNumber,
      playerIndex: player.playerIndex,
      type: 'move',
      message:
        fromProgress === -1
          ? `${player.name} deployed Hero #${token.tokenIndex + 1} onto the battlefield.`
          : `${player.name} moved Hero #${token.tokenIndex + 1} by ${dice} spaces.`,
    });
  }

  if (triggeredTrap?.stunned) {
    nextState.newlyStunnedTokenIds = [...(nextState.newlyStunnedTokenIds ?? []), token.id];
  }

  const bonusFromThisMove =
    (nextState.rules.extraTurnOnSix && dice === 6) ||
    (nextState.rules.extraTurnOnCapture && capturedTokenIds.length > 0) ||
    (nextState.rules.extraTurnOnFinish && reachedFinish);

  const accumulatedBonus = Boolean(state.pendingBonusTurn || bonusFromThisMove);
  nextState.pendingBonusTurn = accumulatedBonus;

  // If another die remains from this 2-dice roll and has legal moves, keep playing the same turn
  if (nextRemaining.length > 0) {
    const remainingMoves = computeValidMoves(nextState, player.playerIndex, nextRemaining[0]);
    if (remainingMoves.length > 0) {
      nextState.phase = 'awaiting_move';
      nextState.selectedDieIndex = 0;
      nextState.diceValue = nextRemaining[0];
      nextState.validMoveTokenIds = remainingMoves;
      nextState.logs = nextState.logs.slice(0, 40);
      return {
        nextState,
        movedTokenId: token.id,
        fromProgress,
        toProgress,
        capturedTokenIds,
        blockedByAbility,
        blockedTokenId,
        triggeredTrap,
        markRewarded,
        bonusTurn: false,
      };
    }
  }

  const finalState = accumulatedBonus
    ? grantBonusTurn(nextState)
    : advanceTurn(nextState, triggeredTrap?.stunned ? token.id : undefined);

  return {
    nextState: finalState,
    movedTokenId: token.id,
    fromProgress,
    toProgress,
    capturedTokenIds,
    blockedByAbility,
    blockedTokenId,
    triggeredTrap,
    markRewarded,
    bonusTurn: accumulatedBonus,
  };
}

function grantBonusTurn(state: LudoGameState): LudoGameState {
  const next = {
    ...state,
    phase: 'awaiting_roll' as const,
    diceValue: null,
    diceValues: null,
    remainingDice: [],
    selectedDieIndex: 0,
    pendingBonusTurn: false,
    validMoveTokenIds: [],
    selectedAbilityMode: null,
    logs: state.logs.slice(0, 40),
  };
  next.players[next.currentPlayerIndex].rerolledThisTurn = false;
  return next;
}

export function advanceTurn(state: LudoGameState, justStunnedTokenId?: string): LudoGameState {
  const prevPlayerIndex = state.currentPlayerIndex;
  const immuneIds = new Set<string>(state.newlyStunnedTokenIds ?? []);
  if (justStunnedTokenId) immuneIds.add(justStunnedTokenId);

  // Clear 1-turn stun on the player who just finished their turn opportunity (unless newly snared this turn)
  const tokens = state.tokens.map((t) => {
    if (t.playerIndex === prevPlayerIndex && t.stunnedTurns > 0 && !immuneIds.has(t.id)) {
      return { ...t, stunnedTurns: Math.max(0, t.stunnedTurns - 1) };
    }
    return { ...t };
  });

  const nextPlayerIndex = (prevPlayerIndex + 1) % state.players.length;
  const nextTurnNumber = nextPlayerIndex === 0 ? state.turnNumber + 1 : state.turnNumber;

  const players = state.players.map((p) => ({
    ...p,
    rerolledThisTurn: false,
  }));

  const traps = state.traps.map((tr) =>
    tr.cooldownTurnsRemaining > 0
      ? { ...tr, cooldownTurnsRemaining: tr.cooldownTurnsRemaining - 1 }
      : { ...tr }
  );

  const nextState: LudoGameState = {
    ...state,
    players,
    tokens,
    traps,
    currentPlayerIndex: nextPlayerIndex,
    turnNumber: nextTurnNumber,
    phase: 'awaiting_roll',
    diceValue: null,
    diceValues: null,
    remainingDice: [],
    selectedDieIndex: 0,
    pendingBonusTurn: false,
    newlyStunnedTokenIds: [],
    consecutiveSixes: 0,
    validMoveTokenIds: [],
    selectedAbilityMode: null,
    logs: state.logs.slice(0, 40),
  };

  abilityCooldownManager.tickTurnExpirations(nextState);
  return nextState;
}

/**
 * Tactical AI decision helper:
 * 1. Considers using character ability when advantageous.
 * 2. Chooses the best legal token move (prioritizing captures, deploying on 6, entering home, escaping danger).
 */
function scoreAIMoveForDie(state: LudoGameState, tokenId: string, dice: number): number {
  const pIdx = state.currentPlayerIndex;
  const player = state.players[pIdx];
  const token = state.tokens.find((t) => t.id === tokenId);
  if (!token) return -999;

  let score = 0;
  const dest = token.progress === -1 ? 0 : token.progress + dice;
  if (token.progress === -1) score += 35; // Deploy from yard
  if (dest === FINISH_PROGRESS) score += 80; // Finish citadel
  if (dest > 50 && token.progress <= 50) score += 45; // Enter safe home stretch

  if (dest <= 50) {
    const destGlobal = getGlobalTrackIndex(player.startTrackIndex, dest);
    if (destGlobal !== null && isGlobalTileSafe(destGlobal)) {
      score += 20;
    } else if (destGlobal !== null) {
      const opp = state.tokens.find(
        (o) =>
          o.playerIndex !== pIdx &&
          o.progress >= 0 &&
          o.progress <= 50 &&
          getGlobalTrackIndex(state.players[o.playerIndex].startTrackIndex, o.progress) === destGlobal
      );
      if (opp) {
        score += opp.markedByPlayer === pIdx ? 95 : 65; // Capture enemy!
      }
    }
    if (state.rules.trapsEnabled && destGlobal !== null) {
      const armedTrap = findArmedTrapAtTile(state.traps, destGlobal);
      if (armedTrap && !token.shielded) {
        score -= 28; // Avoid armed hazards when safer moves exist
      }
    }
  }

  score += token.progress * 0.35;
  return score;
}

export function chooseAIDieAndMove(
  state: LudoGameState
): { dieIndex: number; tokenId: string } | null {
  const diceList =
    state.remainingDice.length > 0
      ? state.remainingDice
      : state.diceValue !== null
      ? [state.diceValue]
      : [];

  let bestChoice: { dieIndex: number; tokenId: string } | null = null;
  let bestScore = -999;

  for (let dIdx = 0; dIdx < diceList.length; dIdx++) {
    const dieVal = diceList[dIdx];
    const moves = computeValidMoves(state, state.currentPlayerIndex, dieVal);
    for (const tokenId of moves) {
      const score = scoreAIMoveForDie(state, tokenId, dieVal);
      if (score > bestScore) {
        bestScore = score;
        bestChoice = { dieIndex: dIdx, tokenId };
      }
    }
  }

  return bestChoice;
}

export function chooseAITokenMove(state: LudoGameState): string | null {
  if (state.validMoveTokenIds.length === 0) return null;
  const dice = state.diceValue ?? 0;

  let bestId = state.validMoveTokenIds[0];
  let bestScore = -999;

  for (const id of state.validMoveTokenIds) {
    const score = scoreAIMoveForDie(state, id, dice);
    if (score > bestScore) {
      bestScore = score;
      bestId = id;
    }
  }

  return bestId;
}

export function chooseAIAbilityAction(
  state: LudoGameState
): { abilityId: AbilityId; targetId: string } | null {
  const pIdx = state.currentPlayerIndex;
  const player = state.players[pIdx];
  if (!player || player.charges <= 0 || player.cooldownRemaining > 0) return null;

  const ability = AbilityRegistry.getByCharacterId(player.characterId);
  const targets = characterAbilityManager.getAvailableTargets(state, pIdx, ability.id);
  if (targets.length === 0) return null;

  if (ability.id === 'dice_trick') {
    // AI rerolls if it has no valid moves or rolled a 1/2
    if (state.validMoveTokenIds.length === 0 || (state.diceValue !== null && state.diceValue <= 2)) {
      return { abilityId: ability.id, targetId: targets[0].targetId };
    }
    return null;
  }

  if (ability.id === 'ground_smash' || ability.id === 'target_mark' || ability.id === 'magic_teleport') {
    return { abilityId: ability.id, targetId: targets[0].targetId };
  }

  if (ability.id === 'royal_shield' || ability.id === 'shadow_escape') {
    // Prefer protecting a token on a non-safe tile
    const exposed = targets.find((t) => {
      const tok = state.tokens.find((tk) => tk.id === t.targetId);
      if (!tok) return false;
      const g = getGlobalTrackIndex(player.startTrackIndex, tok.progress);
      return !isGlobalTileSafe(g);
    });
    if (exposed) {
      return { abilityId: ability.id, targetId: exposed.targetId };
    }
  }

  return null;
}
