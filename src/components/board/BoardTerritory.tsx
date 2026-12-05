import * as THREE from 'three';
import {
  HOME_STRETCH_GRID,
  TILE_SIZE,
  gridToWorld,
  type TerritoryConfig,
} from '../../engine/ludoBoard';
import {
  createRoundedPlateGeometry,
  type BoardMaterialPalette,
} from '../../three/BoardMaterials';
import { buildHomeArea } from './HomeArea';
import {
  buildTokenBaseMesh,
  type SharedTokenGeometries,
  type TokenFoundationData,
} from './TokenBase';

export interface BoardTerritoryBuildResult {
  group: THREE.Group;
  tokens: TokenFoundationData[];
  dispose: () => void;
}

/**
 * Builds one complete player territory:
 * - Elevated 6x6 HomeArea with 4 starting token pads
 * - 5-tile colored Home Lane leading directly into CentralHome
 * - 4 reusable TokenBase 3D objects positioned at their starting locations
 */
export function buildBoardTerritory(
  territory: TerritoryConfig,
  palette: BoardMaterialPalette,
  tokenGeometries: SharedTokenGeometries
): BoardTerritoryBuildResult {
  const group = new THREE.Group();
  group.name = `territory_${territory.id}`;

  const homeArea = buildHomeArea(territory, palette);
  group.add(homeArea.group);

  // Build 5-tile Home Lane leading toward center (7,7)
  const laneTileGeo = createRoundedPlateGeometry(
    TILE_SIZE * 0.91,
    TILE_SIZE * 0.91,
    0.18,
    0.12,
    0.024
  );
  const laneCoords = HOME_STRETCH_GRID[territory.cornerIndex];

  laneCoords.forEach(([row, col], idx) => {
    const [wx, , wz] = gridToWorld(row, col, 0);
    const tile = new THREE.Mesh(laneTileGeo, palette.territorySurface[territory.id]);
    tile.position.set(wx, 0.16, wz);
    tile.castShadow = true;
    tile.receiveShadow = true;
    tile.userData = { territoryId: territory.id, homeLaneIndex: idx };
    group.add(tile);
  });

  // Instantiate 4 reusable starting tokens for this territory
  const tokens: TokenFoundationData[] = homeArea.tokenStartPositions.map((pos, idx) => {
    const tokenData: TokenFoundationData = {
      id: `${territory.id}_${idx}`,
      territoryId: territory.id,
      tokenIndex: idx,
      worldPosition: pos,
    };
    const tokenMesh = buildTokenBaseMesh(tokenData, tokenGeometries, palette);
    group.add(tokenMesh);
    return tokenData;
  });

  return {
    group,
    tokens,
    dispose: () => {
      homeArea.dispose();
      laneTileGeo.dispose();
    },
  };
}
