import type { AbilityDefinition, AbilityId, CharacterId } from '../../types/game';
import { DEFAULT_ABILITY_CONFIG, type AbilityRulesConfig } from './AbilityConfig';

export class AbilityRegistryClass {
  private definitions: Record<AbilityId, AbilityDefinition>;

  constructor(config: AbilityRulesConfig = DEFAULT_ABILITY_CONFIG) {
    this.definitions = {
      royal_shield: {
        id: 'royal_shield',
        characterId: 'knight',
        name: 'Royal Shield',
        description:
          'Creates a protective shield around one active token, cancelling the next legal capture attempt.',
        activationRequirements: 'Requires at least 1 power charge and an active unshielded token on the main track.',
        targetRequirements: 'Own token on main track (not in yard, not inside final home lane, not already shielded).',
        initialCharges: config.startingCharges,
        maxCharges: config.maxCharges,
        cooldownTurns: config.cooldownTurns,
        animationKey: 'Interact',
        sfxKey: 'royal_shield',
        vfxKey: 'royal_shield',
        targetType: 'own_token',
      },
      magic_teleport: {
        id: 'magic_teleport',
        characterId: 'mage',
        name: 'Magic Teleport',
        description: `Teleports one active token forward by exactly ${config.magicTeleportSteps} legal path spaces.`,
        activationRequirements: 'Requires at least 1 power charge and an active token with a legal 3-step forward destination.',
        targetRequirements: 'Own active token whose +3 path destination does not overshoot final home.',
        initialCharges: config.startingCharges,
        maxCharges: config.maxCharges,
        cooldownTurns: config.cooldownTurns,
        animationKey: 'Use_Item',
        sfxKey: 'magic_teleport',
        vfxKey: 'magic_teleport',
        targetType: 'teleport_3',
      },
      target_mark: {
        id: 'target_mark',
        characterId: 'ranger',
        name: 'Target Mark',
        description:
          'Marks an exposed opponent token. Capturing that marked token with a normal legal move awards +1 ability charge.',
        activationRequirements: 'Requires at least 1 power charge and no other active mark from this Ranger.',
        targetRequirements: 'Opponent token on a non-safe main track tile (not in yard or final home lane).',
        initialCharges: config.startingCharges,
        maxCharges: config.maxCharges,
        cooldownTurns: config.cooldownTurns,
        animationKey: 'Throw',
        sfxKey: 'target_mark',
        vfxKey: 'target_mark',
        targetType: 'opponent_token',
      },
      ground_smash: {
        id: 'ground_smash',
        characterId: 'barbarian',
        name: 'Ground Smash',
        description:
          'Slams the earth beside an adjacent exposed opponent token, applying a 1-turn movement stun.',
        activationRequirements: 'Requires at least 1 power charge and an adjacent exposed opponent within 1 playable space.',
        targetRequirements: 'Opponent token within 1 main-track tile of a Barbarian token, not on a safe square and not already stunned.',
        initialCharges: config.startingCharges,
        maxCharges: config.maxCharges,
        cooldownTurns: config.cooldownTurns,
        animationKey: 'Jump_Land',
        sfxKey: 'ground_smash',
        vfxKey: 'ground_smash',
        targetType: 'adjacent_opponent',
      },
      shadow_escape: {
        id: 'shadow_escape',
        characterId: 'rogue',
        name: 'Shadow Escape',
        description:
          'Cloaks one active token in shadow smoke to dodge and cancel one upcoming legal capture attempt.',
        activationRequirements: 'Requires at least 1 power charge and an active unprotected token on the main track.',
        targetRequirements: 'Own token on main track (not in yard, not inside final home lane, not already cloaked).',
        initialCharges: config.startingCharges,
        maxCharges: config.maxCharges,
        cooldownTurns: config.cooldownTurns,
        animationKey: 'Jump_Full_Short',
        sfxKey: 'shadow_escape',
        vfxKey: 'shadow_escape',
        targetType: 'own_token',
      },
      dice_trick: {
        id: 'dice_trick',
        characterId: 'rogue_hooded',
        name: 'Dice Trick',
        description:
          'Performs a sleight-of-hand dice reroll once per turn after rolling and before selecting a token.',
        activationRequirements: 'Requires at least 1 power charge, active roll present, and no token moved or rerolled yet this turn.',
        targetRequirements: 'Self-cast immediately after rolling your own dice.',
        initialCharges: config.startingCharges,
        maxCharges: config.maxCharges,
        cooldownTurns: config.cooldownTurns,
        animationKey: 'PickUp',
        sfxKey: 'dice_trick',
        vfxKey: 'dice_trick',
        targetType: 'dice_reroll',
      },
    };
  }

  public getByAbilityId(id: AbilityId): AbilityDefinition {
    return this.definitions[id];
  }

  public getByCharacterId(characterId: CharacterId): AbilityDefinition {
    const found = Object.values(this.definitions).find((d) => d.characterId === characterId);
    if (!found) {
      throw new Error(`No ability registered for character ${characterId}`);
    }
    return found;
  }

  public getAll(): AbilityDefinition[] {
    return Object.values(this.definitions);
  }
}

export const AbilityRegistry = new AbilityRegistryClass();
