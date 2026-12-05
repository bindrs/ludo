import type { PlayerState } from '../../types/game';

export class AbilityChargeManager {
  public getCharges(player: PlayerState): number {
    return player.charges;
  }

  public hasCharge(player: PlayerState): boolean {
    return player.charges > 0;
  }

  public consumeCharge(player: PlayerState, amount = 1): boolean {
    if (player.charges < amount) return false;
    player.charges -= amount;
    return true;
  }

  public awardCharge(player: PlayerState, amount = 1): number {
    const prev = player.charges;
    player.charges = Math.min(player.maxCharges, player.charges + amount);
    return player.charges - prev;
  }
}

export const abilityChargeManager = new AbilityChargeManager();
