import * as THREE from 'three';
import {
  FINISH_GRID,
  TERRITORY_CONFIGS,
  TILE_SIZE,
  gridToWorld,
} from '../../engine/ludoBoard';
import {
  createRoundedPlateGeometry,
  type BoardMaterialPalette,
} from '../../three/BoardMaterials';

export interface CentralHomeBuildResult {
  group: THREE.Group;
  update: (elapsed: number, reducedMotion?: boolean, highlightVictory?: boolean) => void;
  dispose: () => void;
}

/**
 * Builds the 3x3 Central Winning Area ("King's Territory") as the architectural focal point,
 * featuring four territory wedges, 16 dedicated finishing pads, royal corner filigree pillars,
 * and a sculpted rotating golden Royal Crown Keep emblem.
 */
export function buildCentralHome(palette: BoardMaterialPalette): CentralHomeBuildResult {
  const group = new THREE.Group();
  group.name = 'central_winning_area';

  const geometriesToDispose: THREE.BufferGeometry[] = [];
  const materialsToDispose: THREE.Material[] = [];

  const span = TILE_SIZE * 2.92;
  const baseGeo = createRoundedPlateGeometry(span, span, 0.22, 0.24, 0.03);
  geometriesToDispose.push(baseGeo);
  const baseMesh = new THREE.Mesh(baseGeo, palette.centralStone);
  baseMesh.position.set(0, 0.16, 0);
  baseMesh.castShadow = true;
  baseMesh.receiveShadow = true;
  group.add(baseMesh);

  // Four triangular territory wedges connecting each home lane directly into the central dais
  const half = span * 0.45;
  const wedgeShape = new THREE.Shape();
  wedgeShape.moveTo(0, 0);
  wedgeShape.lineTo(half, -half * 0.92);
  wedgeShape.lineTo(half, half * 0.92);
  wedgeShape.closePath();

  const wedgeGeo = new THREE.ExtrudeGeometry(wedgeShape, {
    depth: 0.06,
    bevelEnabled: true,
    bevelSegments: 1,
    bevelSize: 0.015,
    bevelThickness: 0.015,
  });
  wedgeGeo.rotateX(-Math.PI / 2);
  wedgeGeo.computeBoundingBox();
  if (wedgeGeo.boundingBox) {
    wedgeGeo.translate(0, -wedgeGeo.boundingBox.min.y, 0);
  }
  wedgeGeo.computeVertexNormals();
  geometriesToDispose.push(wedgeGeo);

  for (const territory of TERRITORY_CONFIGS) {
    const wedge = new THREE.Mesh(wedgeGeo, palette.territorySurface[territory.id]);
    wedge.position.set(0, 0.38, 0);
    wedge.rotation.y = territory.wedgeRotationY;
    wedge.receiveShadow = true;
    group.add(wedge);
  }

  // Raised octagonal centerpiece Victory Dais (kept compact so all 16 finishing pads stay clear)
  const daisGeo = new THREE.CylinderGeometry(0.74, 0.86, 0.16, 8);
  geometriesToDispose.push(daisGeo);
  const daisMesh = new THREE.Mesh(daisGeo, palette.centralStone);
  daisMesh.position.set(0, 0.46, 0);
  daisMesh.castShadow = true;
  daisMesh.receiveShadow = true;
  group.add(daisMesh);

  const ringGeo = new THREE.TorusGeometry(0.76, 0.035, 10, 32);
  ringGeo.rotateX(Math.PI / 2);
  geometriesToDispose.push(ringGeo);
  const ringMesh = new THREE.Mesh(ringGeo, palette.brassTrim);
  ringMesh.position.set(0, 0.54, 0);
  group.add(ringMesh);

  // Inner stepped royal altar plinth
  const altarGeo = new THREE.CylinderGeometry(0.38, 0.48, 0.12, 8);
  geometriesToDispose.push(altarGeo);
  const altarMesh = new THREE.Mesh(altarGeo, palette.centralStone);
  altarMesh.position.set(0, 0.59, 0);
  altarMesh.castShadow = true;
  altarMesh.receiveShadow = true;
  group.add(altarMesh);

  const altarTrimGeo = new THREE.TorusGeometry(0.39, 0.022, 8, 24);
  altarTrimGeo.rotateX(Math.PI / 2);
  geometriesToDispose.push(altarTrimGeo);
  const altarTrim = new THREE.Mesh(altarTrimGeo, palette.brassTrim);
  altarTrim.position.set(0, 0.65, 0);
  group.add(altarTrim);

  // Four miniature corner filigree pillars positioned cleanly between the 4 finishing zones
  const pillarBaseGeo = new THREE.CylinderGeometry(0.065, 0.08, 0.16, 6);
  const pillarCapGeo = new THREE.OctahedronGeometry(0.055, 0);
  geometriesToDispose.push(pillarBaseGeo, pillarCapGeo);

  for (let i = 0; i < 4; i++) {
    const angle = Math.PI / 4 + (i * Math.PI) / 2;
    const px = Math.cos(angle) * 0.58;
    const pz = Math.sin(angle) * 0.58;
    const pillar = new THREE.Mesh(pillarBaseGeo, palette.centralStone);
    pillar.position.set(px, 0.61, pz);
    pillar.castShadow = true;
    group.add(pillar);

    const cap = new THREE.Mesh(pillarCapGeo, palette.brassTrim);
    cap.position.set(px, 0.73, pz);
    group.add(cap);
  }

  // Sculpted Golden Royal Crown Keep Emblem
  const crownGroup = new THREE.Group();
  crownGroup.name = 'royal_crown_emblem';
  crownGroup.position.set(0, 0.82, 0);
  group.add(crownGroup);

  const crownMat = new THREE.MeshStandardMaterial({
    color: 0xf6c445,
    roughness: 0.24,
    metalness: 0.84,
    emissive: 0x452b03,
    emissiveIntensity: 0.22,
  });
  const royalGemMat = new THREE.MeshPhysicalMaterial({
    color: 0xe11d48,
    emissive: 0x881337,
    emissiveIntensity: 0.45,
    roughness: 0.12,
    metalness: 0.1,
    clearcoat: 1.0,
  });
  materialsToDispose.push(crownMat, royalGemMat);

  const crownBandGeo = new THREE.TorusGeometry(0.22, 0.042, 10, 24);
  crownBandGeo.rotateX(Math.PI / 2);
  geometriesToDispose.push(crownBandGeo);
  const crownBand = new THREE.Mesh(crownBandGeo, crownMat);
  crownBand.castShadow = true;
  crownGroup.add(crownBand);

  const crownRimGeo = new THREE.CylinderGeometry(0.24, 0.21, 0.11, 8, 1, true);
  geometriesToDispose.push(crownRimGeo);
  const crownRimMat = crownMat.clone();
  crownRimMat.side = THREE.DoubleSide;
  materialsToDispose.push(crownRimMat);
  const crownRim = new THREE.Mesh(crownRimGeo, crownRimMat);
  crownRim.position.y = 0.05;
  crownGroup.add(crownRim);

  const spikeGeo = new THREE.ConeGeometry(0.048, 0.15, 4);
  const pearlGeo = new THREE.SphereGeometry(0.024, 8, 6);
  geometriesToDispose.push(spikeGeo, pearlGeo);

  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * Math.PI * 2;
    const rx = Math.cos(a) * 0.22;
    const rz = Math.sin(a) * 0.22;

    const spike = new THREE.Mesh(spikeGeo, crownMat);
    spike.position.set(rx, 0.155, rz);
    spike.rotation.y = -a;
    spike.castShadow = true;
    crownGroup.add(spike);

    const pearl = new THREE.Mesh(pearlGeo, crownMat);
    pearl.position.set(rx, 0.24, rz);
    crownGroup.add(pearl);
  }

  const gemGeo = new THREE.OctahedronGeometry(0.105, 0);
  geometriesToDispose.push(gemGeo);
  const gemMesh = new THREE.Mesh(gemGeo, royalGemMat);
  gemMesh.position.set(0, 0.14, 0);
  gemMesh.castShadow = true;
  crownGroup.add(gemMesh);

  // Finishing pads for all 16 tokens around the 4 wedges (kept completely open and readable)
  const finPadGeo = new THREE.CylinderGeometry(0.18, 0.2, 0.035, 16);
  geometriesToDispose.push(finPadGeo);
  for (const territory of TERRITORY_CONFIGS) {
    const slots = FINISH_GRID[territory.cornerIndex];
    for (const [fr, fc] of slots) {
      const [fx, , fz] = gridToWorld(fr, fc, 0);
      const pad = new THREE.Mesh(finPadGeo, palette.territoryDark[territory.id]);
      pad.position.set(fx, 0.455, fz);
      pad.receiveShadow = true;
      group.add(pad);
    }
  }

  return {
    group,
    update: (elapsed: number, reducedMotion = false, highlightVictory = false) => {
      if (reducedMotion) {
        crownGroup.position.y = 0.82;
        crownGroup.rotation.y = 0.35;
        royalGemMat.emissiveIntensity = highlightVictory ? 0.95 : 0.45;
        return;
      }
      const rotSpeed = highlightVictory ? 1.55 : 0.42;
      crownGroup.rotation.y = elapsed * rotSpeed;
      crownGroup.position.y = 0.82 + Math.sin(elapsed * 2.1) * 0.035;
      gemMesh.rotation.y = -elapsed * rotSpeed * 1.4;
      royalGemMat.emissiveIntensity = highlightVictory
        ? 0.75 + Math.sin(elapsed * 5.0) * 0.25
        : 0.42 + Math.sin(elapsed * 2.4) * 0.08;
    },
    dispose: () => {
      geometriesToDispose.forEach((g) => g.dispose());
      materialsToDispose.forEach((m) => m.dispose());
    },
  };
}
