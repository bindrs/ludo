import type { AbilityId, LudoGameState } from '../../types/game';
import { abilityChargeManager } from './AbilityChargeManager';
import { abilityCooldownManager } from './AbilityCooldownManager';
import { AbilityRegistry } from './AbilityRegistry';
import { abilityTargetingSystem } from './AbilityTargetingSystem';

export interface ValidationResult {
  valid: boolean;
  reason?: string;
}

export class AbilityValidationSystem {
  public validateActivation(
    state: LudoGameState,
    casterPlayerIndex: number,
    abilityId: AbilityId,
    targetId: string,
    isAnimationLocked = false
  ): ValidationResult {
    if (isAnimationLocked || state.phase === 'animating') {
      return { valid: false, reason: 'Cannot activate an ability while an animation is playing.' };
    }
    if (state.phase === 'match_over' || state.winnerPlayerIndex !== null) {
      return { valid: false, reason: 'Match has already ended.' };
    }
    if (state.currentPlayerIndex !== casterPlayerIndex) {
      return { valid: false, reason: 'Abilities can only be activated on your own turn.' };
    }

    const player = state.players[casterPlayerIndex];
    if (!player) {
      return { valid: false, reason: 'Invalid player.' };
    }

    const expectedAbility = AbilityRegistry.getByCharacterId(player.characterId);
    if (expectedAbility.id !== abilityId) {
      return {
        valid: false,
        reason: `${player.characterId} does not possess ability ${abilityId}.`,
      };
    }

    if (!abilityChargeManager.hasCharge(player)) {
      return { valid: false, reason: 'No ability charges remaining.' };
    }

    if (!abilityCooldownManager.isReady(player)) {
      return {
        valid: false,
        reason: `Ability is on cooldown (${player.cooldownRemaining} turns remaining).`,
      };
    }

    // Phase constraints
    if (abilityId === 'dice_trick') {
      if (state.phase !== 'awaiting_reroll_or_move') {
        return {
          valid: false,
          reason: 'Dice Trick can only be used right after rolling and before selecting a token.',
        };
      }
      if (player.rerolledThisTurn) {
        return { valid: false, reason: 'Cannot reroll repeatedly in the same turn.' };
      }
    } else {
      // Tactical board abilities can be used before rolling or before moving a token
      if (
        state.phase !== 'awaiting_roll' &&
        state.phase !== 'awaiting_move' &&
        state.phase !== 'awaiting_reroll_or_move' &&
        state.phase !== 'targeting_ability'
      ) {
        return { valid: false, reason: 'Ability cannot be activated in the current turn phase.' };
      }
    }

    const legalTargets = abilityTargetingSystem.getValidTargets(state, casterPlayerIndex, abilityId);
    const matchingTarget = legalTargets.find((t) => t.targetId === targetId);
    if (!matchingTarget) {
      return { valid: false, reason: 'Selected target is illegal or out of range.' };
    }

    return { valid: true };
  }
}

export const abilityValidationSystem = new AbilityValidationSystem();
