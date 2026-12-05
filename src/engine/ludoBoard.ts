export const TILE_SIZE = 1.15;
export const MAIN_TRACK_LENGTH = 52;
export const HOME_STRETCH_LENGTH = 5;
export const FINISH_PROGRESS = 56;
export const BOARD_GRID_SIZE = 15;
export const BOARD_WORLD_SPAN = BOARD_GRID_SIZE * TILE_SIZE; // 17.25

// Classic 52-tile Ludo safe indices (4 start squares + 4 star squares)
export const SAFE_TRACK_INDICES = new Set<number>([0, 8, 13, 21, 26, 34, 39, 47]);
export const STAR_SAFE_INDICES = new Set<number>([8, 21, 34, 47]);
export const START_TRACK_INDICES = [0, 13, 26, 39] as const;

export type TerritoryId = 'red' | 'blue' | 'green' | 'yellow';

export interface TerritoryConfig {
  id: TerritoryId;
  name: string;
  cornerIndex: 0 | 1 | 2 | 3;
  startTrackIndex: number;
  homeEntryTrackIndex: number;
  yardCenterGrid: [number, number];
  /** Angle (radians) pointing from center toward this territory's home lane */
  wedgeRotationY: number;
  hex: string;
  hexNumber: number;
  darkHexNumber: number;
  lightHexNumber: number;
}

export const TERRITORY_CONFIGS: readonly TerritoryConfig[] = [
  {
    id: 'red',
    name: 'Red Territory',
    cornerIndex: 0,
    startTrackIndex: 0,
    homeEntryTrackIndex: 50,
    yardCenterGrid: [2.5, 2.5],
    wedgeRotationY: Math.PI, // West arm (-X)
    hex: '#c93b4b',
    hexNumber: 0xc93b4b,
    darkHexNumber: 0x7a1f2b,
    lightHexNumber: 0xe67380,
  },
  {
    id: 'blue',
    name: 'Blue Territory',
    cornerIndex: 1,
    startTrackIndex: 13,
    homeEntryTrackIndex: 11,
    yardCenterGrid: [2.5, 11.5],
    wedgeRotationY: Math.PI / 2, // North arm (-Z)
    hex: '#2f66c4',
    hexNumber: 0x2f66c4,
    darkHexNumber: 0x1a3b75,
    lightHexNumber: 0x6ea0eb,
  },
  {
    id: 'green',
    name: 'Green Territory',
    cornerIndex: 2,
    startTrackIndex: 26,
    homeEntryTrackIndex: 24,
    yardCenterGrid: [11.5, 11.5],
    wedgeRotationY: 0, // East arm (+X)
    hex: '#27966b',
    hexNumber: 0x27966b,
    darkHexNumber: 0x14573d,
    lightHexNumber: 0x63c99f,
  },
  {
    id: 'yellow',
    name: 'Yellow Territory',
    cornerIndex: 3,
    startTrackIndex: 39,
    homeEntryTrackIndex: 37,
    yardCenterGrid: [11.5, 2.5],
    wedgeRotationY: -Math.PI / 2, // South arm (+Z)
    hex: '#d49a2a',
    hexNumber: 0xd49a2a,
    darkHexNumber: 0x7d5812,
    lightHexNumber: 0xedc266,
  },
] as const;

/**
 * 15x15 classic Ludo board grid coordinates (row 0..14, col 0..14)
 * mapped cleanly around center (7, 7).
 */
export const MAIN_TRACK_GRID: readonly [number, number][] = [
  [6, 1], [6, 2], [6, 3], [6, 4], [6, 5], // 0..4 (0 = Corner 0 Start)
  [5, 6], [4, 6], [3, 6], [2, 6], [1, 6], [0, 6], // 5..10 (8 = Star Safe)
  [0, 7], [0, 8], // 11..12 (11 = Corner 1 Home Entry)
  [1, 8], [2, 8], [3, 8], [4, 8], [5, 8], // 13..17 (13 = Corner 1 Start)
  [6, 9], [6, 10], [6, 11], [6, 12], [6, 13], [6, 14], // 18..23 (21 = Star Safe)
  [7, 14], [8, 14], // 24..25 (24 = Corner 2 Home Entry)
  [8, 13], [8, 12], [8, 11], [8, 10], [8, 9], // 26..30 (26 = Corner 2 Start)
  [9, 8], [10, 8], [11, 8], [12, 8], [13, 8], [14, 8], // 31..36 (34 = Star Safe)
  [14, 7], [14, 6], // 37..38 (37 = Corner 3 Home Entry)
  [13, 6], [12, 6], [11, 6], [10, 6], [9, 6], // 39..43 (39 = Corner 3 Start)
  [8, 5], [8, 4], [8, 3], [8, 2], [8, 1], [8, 0], // 44..49 (47 = Star Safe)
  [7, 0], [6, 0], // 50..51 (50 = Corner 0 Home Entry, 51 -> 0 continuous)
];

// Home stretch (5 tiles leading to center [7,7]) per corner index (0..3)
export const HOME_STRETCH_GRID: Record<number, readonly [number, number][]> = {
  0: [[7, 1], [7, 2], [7, 3], [7, 4], [7, 5]],
  1: [[1, 7], [2, 7], [3, 7], [4, 7], [5, 7]],
  2: [[7, 13], [7, 12], [7, 11], [7, 10], [7, 9]],
  3: [[13, 7], [12, 7], [11, 7], [10, 7], [9, 7]],
};

// Yard token pedestals (4 starting positions centered cleanly inside each 6x6 yard)
export const YARD_GRID: Record<number, readonly [number, number][]> = {
  0: [[1.6, 1.6], [1.6, 3.4], [3.4, 1.6], [3.4, 3.4]],
  1: [[1.6, 10.6], [1.6, 12.4], [3.4, 10.6], [3.4, 12.4]],
  2: [[10.6, 10.6], [10.6, 12.4], [12.4, 10.6], [12.4, 12.4]],
  3: [[10.6, 1.6], [10.6, 3.4], [12.4, 1.6], [12.4, 3.4]],
};

// Finish slots inside center citadel [7,7] (3x3 area: rows 6..8, cols 6..8)
export const FINISH_GRID: Record<number, readonly [number, number][]> = {
  0: [[6.6, 6.1], [7.4, 6.1], [6.7, 5.75], [7.3, 5.75]],
  1: [[6.1, 6.6], [6.1, 7.4], [5.75, 6.7], [5.75, 7.3]],
  2: [[6.6, 7.9], [7.4, 7.9], [6.7, 8.25], [7.3, 8.25]],
  3: [[7.9, 6.6], [7.9, 7.4], [8.25, 6.7], [8.25, 7.3]],
};

export function gridToWorld(row: number, col: number, y = 0.25): [number, number, number] {
  const x = (col - 7) * TILE_SIZE;
  const z = (row - 7) * TILE_SIZE;
  return [x, y, z];
}

export function getCornerIndexForPlayer(playerIndex: number, totalPlayers: number): number {
  if (totalPlayers === 2) {
    return playerIndex === 0 ? 0 : 2;
  }
  return playerIndex;
}

export function getStartTrackForCorner(cornerIndex: number): number {
  return START_TRACK_INDICES[cornerIndex] ?? 0;
}

export function getGlobalTrackIndex(startTrackIndex: number, progress: number): number | null {
  if (progress < 0 || progress > 50) return null;
  return (startTrackIndex + progress) % MAIN_TRACK_LENGTH;
}

export function isGlobalTileSafe(globalTile: number | null): boolean {
  if (globalTile === null) return true;
  return SAFE_TRACK_INDICES.has(globalTile);
}

export function getTrackRingDistance(tileA: number, tileB: number): number {
  const diff = Math.abs(tileA - tileB);
  return Math.min(diff, MAIN_TRACK_LENGTH - diff);
}

export function getTokenWorldPosition(
  cornerIndex: number,
  startTrackIndex: number,
  tokenIndex: number,
  progress: number,
  stackIndex = 0,
  stackCount = 1
): [number, number, number] {
  let base: [number, number, number];
  if (progress < 0) {
    const slot = YARD_GRID[cornerIndex]?.[tokenIndex] ?? [2.5, 2.5];
    base = gridToWorld(slot[0], slot[1]);
  } else if (progress <= 50) {
    const g = (startTrackIndex + progress) % MAIN_TRACK_LENGTH;
    const rc = MAIN_TRACK_GRID[g];
    base = gridToWorld(rc[0], rc[1]);
  } else if (progress <= 55) {
    const stretchIdx = progress - 51;
    const rc = HOME_STRETCH_GRID[cornerIndex]?.[stretchIdx] ?? [7, 7];
    base = gridToWorld(rc[0], rc[1]);
  } else {
    const slot = FINISH_GRID[cornerIndex]?.[tokenIndex] ?? [7, 7];
    base = gridToWorld(slot[0], slot[1]);
  }

  if (stackCount > 1 && progress >= 0 && progress < FINISH_PROGRESS) {
    const angle = (stackIndex / stackCount) * Math.PI * 2;
    const radius = 0.24;
    return [base[0] + Math.cos(angle) * radius, base[1], base[2] + Math.sin(angle) * radius];
  }
  return base;
}

export interface BoardTopologyCheck {
  valid: boolean;
  mainPathLength: number;
  isLoopContinuous: boolean;
  territoriesCount: number;
  startingTokenPositionsCount: number;
  homeLanesConnected: boolean;
  safeTilesCount: number;
}

export function verifyBoardTopology(): BoardTopologyCheck {
  const uniqueCoords = new Set(MAIN_TRACK_GRID.map(([r, c]) => `${r},${c}`));
  const isLoopContinuous =
    uniqueCoords.size === MAIN_TRACK_LENGTH &&
    MAIN_TRACK_GRID.every(([r, c], idx) => {
      const [nr, nc] = MAIN_TRACK_GRID[(idx + 1) % MAIN_TRACK_GRID.length];
      const dr = Math.abs(r - nr);
      const dc = Math.abs(c - nc);
      const isOrthogonal = dr + dc === 1;
      const isCenterCornerTurn =
        dr === 1 &&
        dc === 1 &&
        Math.max(Math.abs(r - 7), Math.abs(c - 7)) === 2 &&
        Math.max(Math.abs(nr - 7), Math.abs(nc - 7)) === 2;
      return isOrthogonal || isCenterCornerTurn;
    });

  const homeLanesConnected = TERRITORY_CONFIGS.every((t) => {
    const lane = HOME_STRETCH_GRID[t.cornerIndex];
    if (!lane || lane.length !== HOME_STRETCH_LENGTH) return false;
    const [entryR, entryC] = MAIN_TRACK_GRID[t.homeEntryTrackIndex];
    const [firstR, firstC] = lane[0];
    const [lastR, lastC] = lane[lane.length - 1];
    const touchesEntry = Math.abs(entryR - firstR) + Math.abs(entryC - firstC) === 1;
    const touchesCenter = Math.abs(7 - lastR) + Math.abs(7 - lastC) === 2; // center 3x3 edge is distance 2 from (7,7)
    return touchesEntry && touchesCenter;
  });

  const startingTokenPositionsCount = TERRITORY_CONFIGS.reduce(
    (sum, t) => sum + (YARD_GRID[t.cornerIndex]?.length ?? 0),
    0
  );

  return {
    valid:
      MAIN_TRACK_GRID.length === MAIN_TRACK_LENGTH &&
      isLoopContinuous &&
      TERRITORY_CONFIGS.length === 4 &&
      startingTokenPositionsCount === 16 &&
      homeLanesConnected,
    mainPathLength: MAIN_TRACK_GRID.length,
    isLoopContinuous,
    territoriesCount: TERRITORY_CONFIGS.length,
    startingTokenPositionsCount,
    homeLanesConnected,
    safeTilesCount: SAFE_TRACK_INDICES.size,
  };
}
