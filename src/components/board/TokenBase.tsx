import * as THREE from 'three';
import type { BoardMaterialPalette } from '../../three/BoardMaterials';
import type { TerritoryId } from '../../engine/ludoBoard';

export interface TokenFoundationData {
  id: string;
  territoryId: TerritoryId;
  tokenIndex: number;
  worldPosition: [number, number, number];
}

export interface SharedTokenGeometries {
  pedestalGeo: THREE.CylinderGeometry;
  collarGeo: THREE.TorusGeometry;
  bodyGeo: THREE.LatheGeometry;
  crownGeo: THREE.SphereGeometry;
  shadowGeo: THREE.PlaneGeometry;
  dispose: () => void;
}

export function createSharedTokenGeometries(): SharedTokenGeometries {
  const pedestalGeo = new THREE.CylinderGeometry(0.32, 0.36, 0.1, 24);
  pedestalGeo.translate(0, 0.05, 0);

  const collarGeo = new THREE.TorusGeometry(0.24, 0.032, 10, 24);
  collarGeo.rotateX(Math.PI / 2);

  // Sculpted pawn silhouette via LatheGeometry (bottom-center pivot at Y=0)
  const profile = [
    new THREE.Vector2(0.0, 0.08),
    new THREE.Vector2(0.26, 0.08),
    new THREE.Vector2(0.24, 0.2),
    new THREE.Vector2(0.16, 0.45),
    new THREE.Vector2(0.12, 0.68),
    new THREE.Vector2(0.19, 0.74),
    new THREE.Vector2(0.12, 0.8),
    new THREE.Vector2(0.0, 0.8),
  ];
  const bodyGeo = new THREE.LatheGeometry(profile, 24);
  bodyGeo.computeVertexNormals();

  const crownGeo = new THREE.SphereGeometry(0.145, 20, 16);
  const shadowGeo = new THREE.PlaneGeometry(0.88, 0.88);
  shadowGeo.rotateX(-Math.PI / 2);

  return {
    pedestalGeo,
    collarGeo,
    bodyGeo,
    crownGeo,
    shadowGeo,
    dispose: () => {
      pedestalGeo.dispose();
      collarGeo.dispose();
      bodyGeo.dispose();
      crownGeo.dispose();
      shadowGeo.dispose();
    },
  };
}

/**
 * Reusable 3D Token Foundation object (4-part sculpted pawn + contact shadow).
 * Positioned strictly at its starting location; movement is intentionally omitted in Phase 2.
 */
export function buildTokenBaseMesh(
  data: TokenFoundationData,
  geometries: SharedTokenGeometries,
  palette: BoardMaterialPalette
): THREE.Group {
  const group = new THREE.Group();
  group.name = `token_${data.id}`;
  group.userData = {
    tokenId: data.id,
    territoryId: data.territoryId,
    tokenIndex: data.tokenIndex,
  };

  const tokenMat = palette.territoryToken[data.territoryId];

  const shadowPlane = new THREE.Mesh(geometries.shadowGeo, palette.contactShadowMat);
  shadowPlane.position.y = 0.015;
  group.add(shadowPlane);

  const pedestal = new THREE.Mesh(geometries.pedestalGeo, tokenMat);
  pedestal.castShadow = true;
  pedestal.receiveShadow = true;
  group.add(pedestal);

  const collar = new THREE.Mesh(geometries.collarGeo, palette.brassTrim);
  collar.position.y = 0.11;
  collar.castShadow = true;
  group.add(collar);

  const body = new THREE.Mesh(geometries.bodyGeo, tokenMat);
  body.castShadow = true;
  body.receiveShadow = true;
  group.add(body);

  const crown = new THREE.Mesh(geometries.crownGeo, tokenMat);
  crown.position.y = 0.91;
  crown.castShadow = true;
  crown.receiveShadow = true;
  group.add(crown);

  group.position.set(
    data.worldPosition[0],
    data.worldPosition[1],
    data.worldPosition[2]
  );

  return group;
}
