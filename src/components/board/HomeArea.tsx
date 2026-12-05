import * as THREE from 'three';
import {
  TILE_SIZE,
  YARD_GRID,
  gridToWorld,
  type TerritoryConfig,
} from '../../engine/ludoBoard';
import {
  createRoundedPlateGeometry,
  type BoardMaterialPalette,
} from '../../three/BoardMaterials';

export interface HomeAreaBuildResult {
  group: THREE.Group;
  tokenStartPositions: [number, number, number][];
  dispose: () => void;
}

/**
 * Builds an elevated 6x6 player Home Area with recessed stone courtyard and 4 starting token pads.
 */
export function buildHomeArea(
  territory: TerritoryConfig,
  palette: BoardMaterialPalette
): HomeAreaBuildResult {
  const group = new THREE.Group();
  group.name = `home_area_${territory.id}`;

  const [ycRow, ycCol] = territory.yardCenterGrid;
  const [cx, , cz] = gridToWorld(ycRow, ycCol, 0);

  // Outer elevated colored territory frame (6x6 grid span)
  const outerSpan = TILE_SIZE * 5.75;
  const outerGeo = createRoundedPlateGeometry(outerSpan, outerSpan, 0.24, 0.34, 0.035);
  const outerMesh = new THREE.Mesh(outerGeo, palette.territorySurface[territory.id]);
  outerMesh.position.set(cx, 0.14, cz);
  outerMesh.castShadow = true;
  outerMesh.receiveShadow = true;
  group.add(outerMesh);

  // Recessed inner stone courtyard
  const innerSpan = TILE_SIZE * 4.35;
  const innerGeo = createRoundedPlateGeometry(innerSpan, innerSpan, 0.14, 0.26, 0.025);
  const innerMesh = new THREE.Mesh(innerGeo, palette.yardInnerMat);
  innerMesh.position.set(cx, 0.28, cz);
  innerMesh.receiveShadow = true;
  group.add(innerMesh);

  // Subtle brass corner accent pins on outer frame
  const pinGeo = new THREE.CylinderGeometry(0.11, 0.13, 0.06, 16);
  const pinOffset = outerSpan * 0.43;
  const pinCorners: [number, number][] = [
    [-pinOffset, -pinOffset],
    [pinOffset, -pinOffset],
    [-pinOffset, pinOffset],
    [pinOffset, pinOffset],
  ];
  for (const [ox, oz] of pinCorners) {
    const pin = new THREE.Mesh(pinGeo, palette.brassTrim);
    pin.position.set(cx + ox, 0.39, cz + oz);
    pin.castShadow = true;
    group.add(pin);
  }

  // Four token starting pads
  const padGeo = new THREE.CylinderGeometry(0.45, 0.49, 0.07, 24);
  const rimGeo = new THREE.TorusGeometry(0.46, 0.028, 10, 28);
  rimGeo.rotateX(Math.PI / 2);

  const tokenStartPositions: [number, number, number][] = [];
  const slots = YARD_GRID[territory.cornerIndex];

  for (let i = 0; i < slots.length; i++) {
    const [sr, sc] = slots[i];
    const [sx, , sz] = gridToWorld(sr, sc, 0);

    const pad = new THREE.Mesh(padGeo, palette.territoryDark[territory.id]);
    pad.position.set(sx, 0.43, sz);
    pad.receiveShadow = true;
    group.add(pad);

    const rim = new THREE.Mesh(rimGeo, palette.brassTrim);
    rim.position.set(sx, 0.465, sz);
    group.add(rim);

    // Top surface of starting pad is at Y = 0.465
    tokenStartPositions.push([sx, 0.465, sz]);
  }

  return {
    group,
    tokenStartPositions,
    dispose: () => {
      outerGeo.dispose();
      innerGeo.dispose();
      pinGeo.dispose();
      padGeo.dispose();
      rimGeo.dispose();
    },
  };
}
