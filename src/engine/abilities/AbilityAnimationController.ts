import type { AbilityExecutionResult } from '../../types/game';

export type AbilityVisualHandler = (event: AbilityExecutionResult) => Promise<void> | void;

export class AbilityAnimationController {
  private locked = false;
  private listeners = new Set<AbilityVisualHandler>();

  public isLocked(): boolean {
    return this.locked;
  }

  public setLocked(locked: boolean): void {
    this.locked = locked;
  }

  public subscribe(handler: AbilityVisualHandler): () => void {
    this.listeners.add(handler);
    return () => {
      this.listeners.delete(handler);
    };
  }

  public async playAbilitySequence(result: AbilityExecutionResult): Promise<void> {
    if (!result.success) return;
    this.locked = true;
    try {
      for (const listener of this.listeners) {
        await listener(result);
      }
    } finally {
      this.locked = false;
    }
  }
}

export const abilityAnimationController = new AbilityAnimationController();
