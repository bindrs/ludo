export interface AbilityRulesConfig {
  startingCharges: number;
  maxCharges: number;
  cooldownTurns: number;
  royalShieldDurationTurns: number;
  magicTeleportSteps: number;
  targetMarkDurationTurns: number;
  targetMarkBonusCharge: number;
  barbarianSmashRangeTiles: number;
  barbarianStunTurns: number;
  shadowEscapeDurationTurns: number;
}

export const DEFAULT_ABILITY_CONFIG: AbilityRulesConfig = {
  startingCharges: 2,
  maxCharges: 3,
  cooldownTurns: 0,
  royalShieldDurationTurns: 8,
  magicTeleportSteps: 3,
  targetMarkDurationTurns: 8,
  targetMarkBonusCharge: 1,
  barbarianSmashRangeTiles: 1,
  barbarianStunTurns: 1,
  shadowEscapeDurationTurns: 8,
};
