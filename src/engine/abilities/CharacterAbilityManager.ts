import {
  FINISH_PROGRESS,
  getGlobalTrackIndex,
  isGlobalTileSafe,
} from '../ludoBoard';
import { resolveTrapOnLanding } from '../boardTraps';
import type {
  AbilityExecutionResult,
  AbilityId,
  AbilityTargetOption,
  LudoGameState,
  TokenState,
  TriggeredTrapEvent,
} from '../../types/game';
import { abilityAnimationController } from './AbilityAnimationController';
import { abilityChargeManager } from './AbilityChargeManager';
import { DEFAULT_ABILITY_CONFIG, type AbilityRulesConfig } from './AbilityConfig';
import { abilityCooldownManager } from './AbilityCooldownManager';
import { AbilityRegistry } from './AbilityRegistry';
import { abilityTargetingSystem } from './AbilityTargetingSystem';
import { abilityValidationSystem } from './AbilityValidationSystem';
import { computeValidMoves } from '../ludoEngine';

function cloneState(state: LudoGameState): LudoGameState {
  return {
    ...state,
    players: state.players.map((p) => ({ ...p })),
    tokens: state.tokens.map((t) => ({ ...t })),
    traps: state.traps.map((tr) => ({ ...tr })),
    validMoveTokenIds: [...state.validMoveTokenIds],
    logs: [...state.logs],
  };
}

export class CharacterAbilityManager {
  constructor(private config: AbilityRulesConfig = DEFAULT_ABILITY_CONFIG) {}

  public getAvailableTargets(
    state: LudoGameState,
    casterPlayerIndex: number,
    abilityId: AbilityId
  ): AbilityTargetOption[] {
    if (state.rules.mode !== 'hero_powers') return [];
    return abilityTargetingSystem.getValidTargets(state, casterPlayerIndex, abilityId);
  }

  public executeAbility(
    currentState: LudoGameState,
    casterPlayerIndex: number,
    abilityId: AbilityId,
    targetId: string,
    rng: () => number = Math.random
  ): { nextState: LudoGameState; result: AbilityExecutionResult } {
    if (currentState.rules.mode !== 'hero_powers') {
      return {
        nextState: currentState,
        result: {
          success: false,
          reason: 'Hero Powers are disabled in Classic mode.',
          abilityId,
          casterPlayerIndex,
          affectedTokenIds: [],
        },
      };
    }

    const validation = abilityValidationSystem.validateActivation(
      currentState,
      casterPlayerIndex,
      abilityId,
      targetId,
      abilityAnimationController.isLocked()
    );

    if (!validation.valid) {
      return {
        nextState: currentState,
        result: {
          success: false,
          reason: validation.reason,
          abilityId,
          casterPlayerIndex,
          affectedTokenIds: [],
        },
      };
    }

    const nextState = cloneState(currentState);
    const caster = nextState.players[casterPlayerIndex];
    const def = AbilityRegistry.getByAbilityId(abilityId);

    let result: AbilityExecutionResult = {
      success: false,
      abilityId,
      casterPlayerIndex,
      targetTokenId: targetId,
      affectedTokenIds: [],
    };

    switch (abilityId) {
      case 'royal_shield': {
        const token = nextState.tokens.find((t) => t.id === targetId);
        if (!token) break;
        token.shielded = true;
        token.shieldExpiresTurn = nextState.turnNumber + this.config.royalShieldDurationTurns;
        result = {
          success: true,
          abilityId,
          casterPlayerIndex,
          targetTokenId: token.id,
          affectedTokenIds: [token.id],
          vfxEvent: { type: 'royal_shield', targetTokenId: token.id },
        };
        nextState.logs.unshift({
          id: `log_${Date.now()}_${Math.random()}`,
          turn: nextState.turnNumber,
          playerIndex: casterPlayerIndex,
          type: 'ability',
          message: `${caster.name} activated Royal Shield on Hero #${token.tokenIndex + 1}.`,
        });
        break;
      }

      case 'shadow_escape': {
        const token = nextState.tokens.find((t) => t.id === targetId);
        if (!token) break;
        token.evadeNextCapture = true;
        token.evadeExpiresTurn = nextState.turnNumber + this.config.shadowEscapeDurationTurns;
        result = {
          success: true,
          abilityId,
          casterPlayerIndex,
          targetTokenId: token.id,
          affectedTokenIds: [token.id],
          vfxEvent: { type: 'shadow_escape', targetTokenId: token.id },
        };
        nextState.logs.unshift({
          id: `log_${Date.now()}_${Math.random()}`,
          turn: nextState.turnNumber,
          playerIndex: casterPlayerIndex,
          type: 'ability',
          message: `${caster.name} cloaked Hero #${token.tokenIndex + 1} with Shadow Escape.`,
        });
        break;
      }

      case 'magic_teleport': {
        const token = nextState.tokens.find((t) => t.id === targetId);
        if (!token) break;
        const fromProgress = token.progress;
        const fromGlobal = getGlobalTrackIndex(caster.startTrackIndex, fromProgress);
        const destProgress = fromProgress + this.config.magicTeleportSteps;
        if (destProgress > FINISH_PROGRESS) break;

        token.progress = destProgress;
        const destGlobal = getGlobalTrackIndex(caster.startTrackIndex, destProgress);
        const capturedTokenIds: string[] = [];
        let blockedByAbility: AbilityId | undefined;

        if (
          destProgress <= 50 &&
          destGlobal !== null &&
          (!nextState.rules.safeSquaresEnabled || !isGlobalTileSafe(destGlobal))
        ) {
          const opponentsOnTile = nextState.tokens.filter((other: TokenState) => {
            if (other.playerIndex === casterPlayerIndex) return false;
            if (other.progress < 0 || other.progress > 50) return false;
            const otherOwner = nextState.players[other.playerIndex];
            return getGlobalTrackIndex(otherOwner.startTrackIndex, other.progress) === destGlobal;
          });

          for (const opp of opponentsOnTile) {
            if (opp.shielded) {
              opp.shielded = false;
              opp.shieldExpiresTurn = null;
              blockedByAbility = 'royal_shield';
              nextState.logs.unshift({
                id: `log_${Date.now()}_${Math.random()}`,
                turn: nextState.turnNumber,
                playerIndex: opp.playerIndex,
                type: 'block',
                message: `${nextState.players[opp.playerIndex].name}'s Royal Shield blocked Mage's teleport capture!`,
              });
            } else if (opp.evadeNextCapture) {
              opp.evadeNextCapture = false;
              opp.evadeExpiresTurn = null;
              blockedByAbility = 'shadow_escape';
              nextState.logs.unshift({
                id: `log_${Date.now()}_${Math.random()}`,
                turn: nextState.turnNumber,
                playerIndex: opp.playerIndex,
                type: 'block',
                message: `${nextState.players[opp.playerIndex].name}'s Shadow Escape dodged Mage's teleport!`,
              });
            } else {
              opp.progress = -1;
              opp.markedByPlayer = null;
              opp.markExpiresTurn = null;
              opp.stunnedTurns = 0;
              capturedTokenIds.push(opp.id);
              nextState.logs.unshift({
                id: `log_${Date.now()}_${Math.random()}`,
                turn: nextState.turnNumber,
                playerIndex: casterPlayerIndex,
                type: 'capture',
                message: `${caster.name} teleported onto ${nextState.players[opp.playerIndex].name} #${opp.tokenIndex + 1} and captured it!`,
              });
            }
          }
        }

        const triggeredTrap: TriggeredTrapEvent | undefined = resolveTrapOnLanding(
          nextState,
          casterPlayerIndex,
          token
        );

        if (destProgress === FINISH_PROGRESS) {
          caster.finishedCount = nextState.tokens.filter(
            (t) => t.playerIndex === casterPlayerIndex && t.progress === FINISH_PROGRESS
          ).length;
          if (caster.finishedCount === 4) {
            nextState.winnerPlayerIndex = casterPlayerIndex;
            nextState.phase = 'match_over';
          }
        }

        result = {
          success: true,
          abilityId,
          casterPlayerIndex,
          targetTokenId: token.id,
          affectedTokenIds: [token.id, ...capturedTokenIds],
          fromWorldTile: fromGlobal ?? undefined,
          toWorldTile: destGlobal ?? undefined,
          capturedTokenIds,
          blockedByAbility,
          triggeredTrap,
          vfxEvent: {
            type: 'magic_teleport',
            sourceTokenId: token.id,
            targetTokenId: token.id,
            fromProgress,
            toProgress: token.progress,
          },
        };
        nextState.logs.unshift({
          id: `log_${Date.now()}_${Math.random()}`,
          turn: nextState.turnNumber,
          playerIndex: casterPlayerIndex,
          type: 'ability',
          message: `${caster.name} cast Magic Teleport on Hero #${token.tokenIndex + 1} (+3 spaces).`,
        });
        break;
      }

      case 'target_mark': {
        const token = nextState.tokens.find((t) => t.id === targetId);
        if (!token) break;
        token.markedByPlayer = casterPlayerIndex;
        token.markExpiresTurn = nextState.turnNumber + this.config.targetMarkDurationTurns;
        result = {
          success: true,
          abilityId,
          casterPlayerIndex,
          targetTokenId: token.id,
          affectedTokenIds: [token.id],
          vfxEvent: { type: 'target_mark', targetTokenId: token.id },
        };
        nextState.logs.unshift({
          id: `log_${Date.now()}_${Math.random()}`,
          turn: nextState.turnNumber,
          playerIndex: casterPlayerIndex,
          type: 'ability',
          message: `${caster.name} marked ${nextState.players[token.playerIndex].name} #${token.tokenIndex + 1} with Eagle Eye.`,
        });
        break;
      }

      case 'ground_smash': {
        const token = nextState.tokens.find((t) => t.id === targetId);
        if (!token) break;
        token.stunnedTurns = this.config.barbarianStunTurns;
        result = {
          success: true,
          abilityId,
          casterPlayerIndex,
          targetTokenId: token.id,
          affectedTokenIds: [token.id],
          vfxEvent: { type: 'ground_smash', targetTokenId: token.id },
        };
        nextState.logs.unshift({
          id: `log_${Date.now()}_${Math.random()}`,
          turn: nextState.turnNumber,
          playerIndex: casterPlayerIndex,
          type: 'ability',
          message: `${caster.name} used Ground Smash! ${nextState.players[token.playerIndex].name} #${token.tokenIndex + 1} is stunned for 1 turn.`,
        });
        break;
      }

      case 'dice_trick': {
        const oldLabel = nextState.diceValues
          ? `${nextState.diceValues[0]} & ${nextState.diceValues[1]}`
          : String(nextState.diceValue);

        if (nextState.rules.diceCount === 2) {
          const d1 = Math.floor(rng() * 6) + 1;
          const d2 = Math.floor(rng() * 6) + 1;
          const moves0 = computeValidMoves(nextState, casterPlayerIndex, d1);
          const moves1 = computeValidMoves(nextState, casterPlayerIndex, d2);
          const chosenIdx = moves0.length > 0 ? 0 : moves1.length > 0 ? 1 : 0;
          const activeMoves = chosenIdx === 0 ? moves0 : moves1;
          const activeDie = chosenIdx === 0 ? d1 : d2;

          nextState.diceValues = [d1, d2];
          nextState.remainingDice = [d1, d2];
          nextState.selectedDieIndex = chosenIdx;
          nextState.diceValue = activeDie;
          nextState.validMoveTokenIds = activeMoves;
          caster.rerolledThisTurn = true;
          nextState.phase = 'awaiting_move';

          result = {
            success: true,
            abilityId,
            casterPlayerIndex,
            affectedTokenIds: [],
            newDiceValue: activeDie,
            newDiceValues: [d1, d2],
            vfxEvent: { type: 'dice_trick' },
          };
          nextState.logs.unshift({
            id: `log_${Date.now()}_${Math.random()}`,
            turn: nextState.turnNumber,
            playerIndex: casterPlayerIndex,
            type: 'ability',
            message: `${caster.name} used Dice Trick! Rerolled ${oldLabel} -> ${d1} & ${d2}.`,
          });
        } else {
          const newRoll = Math.floor(rng() * 6) + 1;
          nextState.diceValue = newRoll;
          nextState.diceValues = null;
          nextState.remainingDice = [newRoll];
          nextState.selectedDieIndex = 0;
          caster.rerolledThisTurn = true;
          nextState.phase = 'awaiting_move';
          nextState.validMoveTokenIds = computeValidMoves(nextState, casterPlayerIndex, newRoll);

          result = {
            success: true,
            abilityId,
            casterPlayerIndex,
            affectedTokenIds: [],
            newDiceValue: newRoll,
            vfxEvent: { type: 'dice_trick' },
          };
          nextState.logs.unshift({
            id: `log_${Date.now()}_${Math.random()}`,
            turn: nextState.turnNumber,
            playerIndex: casterPlayerIndex,
            type: 'ability',
            message: `${caster.name} used Dice Trick! Rerolled ${oldLabel} -> ${newRoll}.`,
          });
        }
        break;
      }
    }

    if (result.success) {
      // Consume charge ONLY when ability succeeds
      abilityChargeManager.consumeCharge(caster, 1);
      abilityCooldownManager.startCooldown(caster, def.cooldownTurns);
      nextState.selectedAbilityMode = null;
      nextState.logs = nextState.logs.slice(0, 40);
    }

    return { nextState, result };
  }
}

export const characterAbilityManager = new CharacterAbilityManager();
