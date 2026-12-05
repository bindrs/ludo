import {
  FINISH_PROGRESS,
  getGlobalTrackIndex,
  getTrackRingDistance,
  isGlobalTileSafe,
} from '../ludoBoard';
import type { AbilityId, AbilityTargetOption, LudoGameState, TokenState } from '../../types/game';
import { DEFAULT_ABILITY_CONFIG, type AbilityRulesConfig } from './AbilityConfig';

export class AbilityTargetingSystem {
  constructor(private config: AbilityRulesConfig = DEFAULT_ABILITY_CONFIG) {}

  public getValidTargets(
    state: LudoGameState,
    casterPlayerIndex: number,
    abilityId: AbilityId
  ): AbilityTargetOption[] {
    const caster = state.players[casterPlayerIndex];
    if (!caster) return [];

    switch (abilityId) {
      case 'royal_shield': {
        return state.tokens
          .filter(
            (t) =>
              t.playerIndex === casterPlayerIndex &&
              t.progress >= 0 &&
              t.progress <= 50 &&
              !t.shielded
          )
          .map((t) => ({
            targetId: t.id,
            label: `Hero #${t.tokenIndex + 1} (Tile ${getGlobalTrackIndex(caster.startTrackIndex, t.progress)})`,
            playerIndex: t.playerIndex,
          }));
      }

      case 'shadow_escape': {
        return state.tokens
          .filter(
            (t) =>
              t.playerIndex === casterPlayerIndex &&
              t.progress >= 0 &&
              t.progress <= 50 &&
              !t.evadeNextCapture
          )
          .map((t) => ({
            targetId: t.id,
            label: `Hero #${t.tokenIndex + 1} (Tile ${getGlobalTrackIndex(caster.startTrackIndex, t.progress)})`,
            playerIndex: t.playerIndex,
          }));
      }

      case 'magic_teleport': {
        const steps = this.config.magicTeleportSteps;
        return state.tokens
          .filter(
            (t) =>
              t.playerIndex === casterPlayerIndex &&
              t.progress >= 0 &&
              t.progress < FINISH_PROGRESS &&
              t.progress + steps <= FINISH_PROGRESS
          )
          .map((t) => {
            const destProgress = t.progress + steps;
            const destGlobal = getGlobalTrackIndex(caster.startTrackIndex, destProgress);
            return {
              targetId: t.id,
              label:
                destProgress === FINISH_PROGRESS
                  ? `Hero #${t.tokenIndex + 1} -> Citadel Finish`
                  : destProgress > 50
                  ? `Hero #${t.tokenIndex + 1} -> Home Lane ${destProgress - 50}`
                  : `Hero #${t.tokenIndex + 1} -> Tile ${destGlobal}`,
              playerIndex: t.playerIndex,
              destinationGlobalTile: destGlobal ?? undefined,
              destinationProgress: destProgress,
            };
          });
      }

      case 'target_mark': {
        // Only one active marked target per Ranger
        const alreadyHasActiveMark = state.tokens.some(
          (t) => t.markedByPlayer === casterPlayerIndex && t.progress >= 0 && t.progress <= 50
        );
        if (alreadyHasActiveMark) return [];

        return state.tokens
          .filter((t) => {
            if (t.playerIndex === casterPlayerIndex) return false;
            if (t.progress < 0 || t.progress > 50) return false;
            const owner = state.players[t.playerIndex];
            const globalTile = getGlobalTrackIndex(owner.startTrackIndex, t.progress);
            return !isGlobalTileSafe(globalTile);
          })
          .map((t) => {
            const owner = state.players[t.playerIndex];
            const globalTile = getGlobalTrackIndex(owner.startTrackIndex, t.progress);
            return {
              targetId: t.id,
              label: `${owner.name} #${t.tokenIndex + 1} (Tile ${globalTile})`,
              playerIndex: t.playerIndex,
            };
          });
      }

      case 'ground_smash': {
        const barbarianTrackTiles = state.tokens
          .filter((t) => t.playerIndex === casterPlayerIndex && t.progress >= 0 && t.progress <= 50)
          .map((t) => getGlobalTrackIndex(caster.startTrackIndex, t.progress))
          .filter((idx): idx is number => idx !== null);

        if (barbarianTrackTiles.length === 0) return [];

        return state.tokens
          .filter((t: TokenState) => {
            if (t.playerIndex === casterPlayerIndex) return false;
            if (t.progress < 0 || t.progress > 50) return false;
            if (t.stunnedTurns > 0) return false;
            const owner = state.players[t.playerIndex];
            const oppTile = getGlobalTrackIndex(owner.startTrackIndex, t.progress);
            if (oppTile === null || isGlobalTileSafe(oppTile)) return false;

            return barbarianTrackTiles.some(
              (bTile) => getTrackRingDistance(bTile, oppTile) <= this.config.barbarianSmashRangeTiles
            );
          })
          .map((t) => {
            const owner = state.players[t.playerIndex];
            const oppTile = getGlobalTrackIndex(owner.startTrackIndex, t.progress);
            return {
              targetId: t.id,
              label: `${owner.name} #${t.tokenIndex + 1} (Tile ${oppTile})`,
              playerIndex: t.playerIndex,
            };
          });
      }

      case 'dice_trick': {
        if (
          state.currentPlayerIndex === casterPlayerIndex &&
          state.phase === 'awaiting_reroll_or_move' &&
          !caster.rerolledThisTurn &&
          state.diceValue !== null
        ) {
          const label = state.diceValues
            ? `Reroll Dice (${state.diceValues[0]} & ${state.diceValues[1]})`
            : `Reroll Dice (${state.diceValue})`;
          return [{ targetId: 'dice', label }];
        }
        return [];
      }
    }
  }
}

export const abilityTargetingSystem = new AbilityTargetingSystem();
