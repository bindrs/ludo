import type { LudoGameState, PlayerState } from '../../types/game';

export class AbilityCooldownManager {
  public isReady(player: PlayerState): boolean {
    return player.cooldownRemaining <= 0;
  }

  public startCooldown(player: PlayerState, cooldownTurns: number): void {
    player.cooldownRemaining = Math.max(0, cooldownTurns);
  }

  public tickTurnExpirations(state: LudoGameState): void {
    for (const player of state.players) {
      if (player.cooldownRemaining > 0) {
        player.cooldownRemaining -= 1;
      }
    }

    for (const token of state.tokens) {
      if (token.shielded && token.shieldExpiresTurn !== null && state.turnNumber >= token.shieldExpiresTurn) {
        token.shielded = false;
        token.shieldExpiresTurn = null;
      }
      if (
        token.evadeNextCapture &&
        token.evadeExpiresTurn !== null &&
        state.turnNumber >= token.evadeExpiresTurn
      ) {
        token.evadeNextCapture = false;
        token.evadeExpiresTurn = null;
      }
      if (
        token.markedByPlayer !== null &&
        token.markExpiresTurn !== null &&
        state.turnNumber >= token.markExpiresTurn
      ) {
        token.markedByPlayer = null;
        token.markExpiresTurn = null;
      }
    }
  }
}

export const abilityCooldownManager = new AbilityCooldownManager();
