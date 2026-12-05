import type { LudoRulesConfig, UserSettings } from '../types/game';

export const DEFAULT_RULES_CONFIG: LudoRulesConfig = {
  mode: 'classic',
  diceCount: 2,
  startRollRequirement: 6,
  extraTurnOnSix: true,
  extraTurnOnCapture: true,
  extraTurnOnFinish: true,
  maxConsecutiveSixes: 3,
  safeSquaresEnabled: true,
  exactFinishRequired: true,
  blockadeBlocksOpponents: false,
  trapsEnabled: true,
  tokenPresentation: 'heroes',
};

export const HERO_POWERS_RULES_CONFIG: LudoRulesConfig = {
  ...DEFAULT_RULES_CONFIG,
  mode: 'hero_powers',
};

export function createDefaultUserSettings(): UserSettings {
  const prefersReducedMotion =
    typeof window !== 'undefined' &&
    typeof window.matchMedia === 'function' &&
    window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  return {
    soundMuted: false,
    soundVolume: 0.75,
    graphicsQuality: 'high',
    reducedMotion: prefersReducedMotion,
  };
}
