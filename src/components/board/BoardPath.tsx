import * as THREE from 'three';
import {
  MAIN_TRACK_GRID,
  STAR_SAFE_INDICES,
  TERRITORY_CONFIGS,
  TILE_SIZE,
  gridToWorld,
} from '../../engine/ludoBoard';
import {
  createRoundedPlateGeometry,
  createStarEmblemGeometry,
  type BoardMaterialPalette,
} from '../../three/BoardMaterials';

export interface BoardPathBuildResult {
  group: THREE.Group;
  dispose: () => void;
}

/**
 * Builds the continuous 52-tile 3D outer pathway with rounded beveled tiles,
 * distinct colored starting tiles, and raised brass stars on all safe squares.
 */
export function buildBoardPath(palette: BoardMaterialPalette): BoardPathBuildResult {
  const group = new THREE.Group();
  group.name = 'board_main_path';

  const tileGeo = createRoundedPlateGeometry(TILE_SIZE * 0.91, TILE_SIZE * 0.91, 0.16, 0.12, 0.024);
  const starGeo = createStarEmblemGeometry(0.25, 0.11, 0.035);
  const arrowGeo = new THREE.ConeGeometry(0.16, 0.28, 3);
  arrowGeo.rotateX(Math.PI / 2);

  // Lookup map from startTrackIndex -> TerritoryConfig
  const startTerritoryMap = new Map(
    TERRITORY_CONFIGS.map((t) => [t.startTrackIndex, t])
  );

  MAIN_TRACK_GRID.forEach(([row, col], idx) => {
    const [wx, , wz] = gridToWorld(row, col, 0);
    const startTerritory = startTerritoryMap.get(idx);
    const isStarSafe = STAR_SAFE_INDICES.has(idx);

    const mat = startTerritory
      ? palette.territorySurface[startTerritory.id]
      : isStarSafe
      ? palette.safeTile
      : palette.neutralTile;

    const tile = new THREE.Mesh(tileGeo, mat);
    tile.position.set(wx, 0.16, wz);
    tile.castShadow = true;
    tile.receiveShadow = true;
    tile.userData = { trackIndex: idx, isSafe: Boolean(startTerritory || isStarSafe) };
    group.add(tile);

    if (isStarSafe || startTerritory) {
      const emblem = new THREE.Mesh(starGeo, palette.starEmblem);
      emblem.position.set(wx, 0.325, wz);
      emblem.receiveShadow = true;
      group.add(emblem);
    }

    // Subtle directional chevron on each starting tile pointing along the clockwise path
    if (startTerritory) {
      const [nextR, nextC] = MAIN_TRACK_GRID[(idx + 1) % MAIN_TRACK_GRID.length];
      const [nx, , nz] = gridToWorld(nextR, nextC, 0);
      const arrow = new THREE.Mesh(arrowGeo, palette.brassTrim);
      arrow.position.set(wx + (nx - wx) * 0.3, 0.34, wz + (nz - wz) * 0.3);
      arrow.lookAt(nx, 0.34, nz);
      group.add(arrow);
    }
  });

  return {
    group,
    dispose: () => {
      tileGeo.dispose();
      starGeo.dispose();
      arrowGeo.dispose();
    },
  };
}
