export type CharacterId =
  | 'knight'
  | 'mage'
  | 'ranger'
  | 'barbarian'
  | 'rogue'
  | 'rogue_hooded';

export type AbilityId =
  | 'royal_shield'
  | 'magic_teleport'
  | 'target_mark'
  | 'ground_smash'
  | 'shadow_escape'
  | 'dice_trick';

export type TrapType = 'spike_trap' | 'snare_trap' | 'curse_mire' | 'ambush_bomb';

export interface BoardTrapState {
  id: string;
  type: TrapType;
  name: string;
  description: string;
  globalTile: number;
  cooldownTurnsRemaining: number;
}

export interface TriggeredTrapEvent {
  trapId: string;
  type: TrapType;
  name: string;
  globalTile: number;
  landedProgress: number;
  afterProgress: number;
  knockbackSteps: number;
  stunned: boolean;
  blockedByShield: boolean;
}

export type FactionColorId =
  | 'crimson'
  | 'cobalt'
  | 'emerald'
  | 'amber'
  | 'violet'
  | 'teal';

export interface FactionColorOption {
  id: FactionColorId;
  name: string;
  hex: string;
  hexNumber: number;
  lightHex: string;
  darkHex: string;
  castleColor: 'red' | 'blue' | 'green' | 'yellow';
}

export interface WeaponSpec {
  id: string;
  name: string;
  path: string;
  slot: 'handslot.r' | 'handslot.l';
  offset?: [number, number, number];
  rotation?: [number, number, number];
  scale?: number;
}

export interface CharacterSpec {
  id: CharacterId;
  name: string;
  classTitle: string;
  description: string;
  personalityQuote: string;
  modelPath: string;
  sampleImagePath: string;
  accentHex: string;
  abilityId: AbilityId;
  abilityName: string;
  abilityShortSummary: string;
  primaryWeapon: WeaponSpec;
  secondaryWeapon?: WeaponSpec;
  extraAssets?: string[];
  introAnimation: string;
  idleAnimation: string;
  walkAnimation: string;
  victoryAnimation: string;
}

export interface PlayerSlotConfig {
  slotIndex: number;
  name: string;
  isAI: boolean;
  characterId: CharacterId;
  colorId: FactionColorId;
}

export interface TokenState {
  id: string;
  playerIndex: number;
  tokenIndex: number;
  /** -1 = in yard, 0..51 = relative steps along player's path (0 = start square, 50 = last main square before home stretch), 51..55 = home stretch (5 steps), 56 = finished center */
  progress: number;
  /** Status effects tracked authoritatively by the game engine */
  shielded: boolean;
  shieldExpiresTurn: number | null;
  evadeNextCapture: boolean;
  evadeExpiresTurn: number | null;
  markedByPlayer: number | null;
  markExpiresTurn: number | null;
  stunnedTurns: number;
}

export type TurnPhase =
  | 'awaiting_roll'
  | 'awaiting_reroll_or_move'
  | 'awaiting_move'
  | 'targeting_ability'
  | 'animating'
  | 'match_over';

export interface PlayerState {
  playerIndex: number;
  name: string;
  isAI: boolean;
  characterId: CharacterId;
  colorId: FactionColorId;
  startTrackIndex: number; // 0, 13, 26, 39
  charges: number;
  maxCharges: number;
  cooldownRemaining: number;
  rerolledThisTurn: boolean;
  finishedCount: number;
}

export interface BattleLogEntry {
  id: string;
  turn: number;
  playerIndex: number;
  type: 'roll' | 'move' | 'capture' | 'ability' | 'block' | 'trap' | 'system' | 'victory';
  message: string;
}

export type GameMode = 'classic' | 'hero_powers';
export type TokenPresentation = 'heroes' | 'pawns';

export interface LudoRulesConfig {
  mode: GameMode;
  diceCount: 1 | 2;
  startRollRequirement: number;
  extraTurnOnSix: boolean;
  extraTurnOnCapture: boolean;
  extraTurnOnFinish: boolean;
  maxConsecutiveSixes: number;
  safeSquaresEnabled: boolean;
  exactFinishRequired: boolean;
  blockadeBlocksOpponents: boolean;
  trapsEnabled: boolean;
  tokenPresentation: TokenPresentation;
}

export interface UserSettings {
  soundMuted: boolean;
  soundVolume: number;
  graphicsQuality: 'low' | 'medium' | 'high';
  reducedMotion: boolean;
}

export interface LudoGameState {
  rules: LudoRulesConfig;
  players: PlayerState[];
  tokens: TokenState[];
  traps: BoardTrapState[];
  currentPlayerIndex: number;
  turnNumber: number;
  phase: TurnPhase;
  diceValue: number | null;
  diceValues: [number, number] | null;
  remainingDice: number[];
  selectedDieIndex: number;
  pendingBonusTurn: boolean;
  newlyStunnedTokenIds?: string[];
  consecutiveSixes: number;
  selectedAbilityMode: AbilityId | null;
  selectedSourceTokenId: string | null;
  validMoveTokenIds: string[];
  winnerPlayerIndex: number | null;
  logs: BattleLogEntry[];
}

export interface AbilityDefinition {
  id: AbilityId;
  characterId: CharacterId;
  name: string;
  description: string;
  activationRequirements: string;
  targetRequirements: string;
  initialCharges: number;
  maxCharges: number;
  cooldownTurns: number;
  animationKey: string;
  sfxKey: string;
  vfxKey: string;
  targetType: 'own_token' | 'teleport_3' | 'opponent_token' | 'adjacent_opponent' | 'dice_reroll';
}

export interface AbilityTargetOption {
  targetId: string; // tokenId or 'dice'
  label: string;
  playerIndex?: number;
  destinationGlobalTile?: number;
  destinationProgress?: number;
}

export interface AbilityExecutionResult {
  success: boolean;
  reason?: string;
  abilityId: AbilityId;
  casterPlayerIndex: number;
  targetTokenId?: string;
  affectedTokenIds: string[];
  newDiceValue?: number;
  newDiceValues?: [number, number];
  fromWorldTile?: number;
  toWorldTile?: number;
  capturedTokenIds?: string[];
  blockedByAbility?: AbilityId;
  triggeredTrap?: TriggeredTrapEvent;
  vfxEvent?: {
    type: AbilityId | 'shield_block' | 'shadow_dodge' | 'capture';
    sourceTokenId?: string;
    targetTokenId?: string;
    fromProgress?: number;
    toProgress?: number;
  };
}

export interface CharacterCompatibilityEntry {
  id: CharacterId;
  name: string;
  modelPath: string;
  fileExists: boolean;
  loaded: boolean;
  meshCount: number;
  skinnedMeshCount: number;
  boneCount: number;
  hasRequiredBones: boolean;
  missingBones: string[];
  boundsSize: [number, number, number];
  minY: number;
  hasTextures: boolean;
  compatibleClipsCount: number;
  totalClipsCount: number;
  weaponLoaded: boolean;
  error?: string;
}

export interface AnimationPackReport {
  path: string;
  fileExists: boolean;
  loaded: boolean;
  clipNames: string[];
  error?: string;
}

export interface AssetCompatibilityReport {
  timestamp: string;
  allAssetsValid: boolean;
  characters: CharacterCompatibilityEntry[];
  animationPacks: AnimationPackReport[];
  weaponsChecked: { name: string; path: string; exists: boolean; loaded: boolean }[];
}
