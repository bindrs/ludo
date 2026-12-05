import * as THREE from 'three';
import { characterAssetLoader } from '../assets/characterLoader';
import {
  ENVIRONMENT_ASSET_REGISTRY,
  type KingdomColorKey,
} from './EnvironmentAssetRegistry';

export type EnvironmentQuality = 'low' | 'medium' | 'high';

export interface MedievalEnvironmentOptions {
  graphicsQuality: EnvironmentQuality;
  territoryColors?: Partial<Record<0 | 1 | 2 | 3, KingdomColorKey>>;
}

export interface MedievalEnvironmentHandle {
  group: THREE.Group;
  update: (elapsed: number, delta: number, reducedMotion?: boolean) => void;
  dispose: () => void;
}

interface AnimatedBanner {
  cloth: THREE.Mesh;
  phase: number;
}

interface AnimatedTorch {
  flame: THREE.Mesh;
  glow: THREE.Mesh;
  phase: number;
}

interface CirclingBird {
  root: THREE.Group;
  leftWing: THREE.Mesh;
  rightWing: THREE.Mesh;
  angle: number;
  radius: number;
  height: number;
  speed: number;
  phase: number;
}

const DEFAULT_TERRITORY_COLORS: Record<0 | 1 | 2 | 3, KingdomColorKey> = {
  0: 'red',
  1: 'blue',
  2: 'green',
  3: 'yellow',
};

const KINGDOM_BANNER_HEX: Record<KingdomColorKey, number> = {
  red: 0xdc2626,
  blue: 0x2563eb,
  green: 0x16a34a,
  yellow: 0xeab308,
};

interface SceneryPlacement {
  path: string;
  pos: [number, number, number];
  scale: number;
  rotY: number;
}

function createProceduralBanner(
  colorHex: number,
  x: number,
  y: number,
  z: number,
  rotY: number,
  phase: number,
  geometries: THREE.BufferGeometry[],
  materials: THREE.Material[]
): { group: THREE.Group; anim: AnimatedBanner } {
  const group = new THREE.Group();
  group.position.set(x, y, z);
  group.rotation.y = rotY;

  const poleGeo = new THREE.CylinderGeometry(0.032, 0.042, 1.85, 8);
  const finialGeo = new THREE.OctahedronGeometry(0.075, 0);
  const clothGeo = new THREE.PlaneGeometry(0.68, 0.44, 6, 2);
  clothGeo.translate(0.34, 0, 0);
  geometries.push(poleGeo, finialGeo, clothGeo);

  const poleMat = new THREE.MeshStandardMaterial({
    color: 0x475569,
    roughness: 0.5,
    metalness: 0.65,
  });
  const finialMat = new THREE.MeshStandardMaterial({
    color: 0xeab308,
    roughness: 0.28,
    metalness: 0.8,
  });
  const clothMat = new THREE.MeshStandardMaterial({
    color: colorHex,
    roughness: 0.72,
    metalness: 0.05,
    side: THREE.DoubleSide,
  });
  materials.push(poleMat, finialMat, clothMat);

  const pole = new THREE.Mesh(poleGeo, poleMat);
  pole.position.y = 0.925;
  pole.castShadow = true;
  group.add(pole);

  const finial = new THREE.Mesh(finialGeo, finialMat);
  finial.position.y = 1.9;
  group.add(finial);

  const cloth = new THREE.Mesh(clothGeo, clothMat);
  cloth.position.set(0.02, 1.56, 0);
  cloth.castShadow = true;
  group.add(cloth);

  return { group, anim: { cloth, phase } };
}

function createProceduralTorch(
  x: number,
  y: number,
  z: number,
  phase: number,
  geometries: THREE.BufferGeometry[],
  materials: THREE.Material[]
): { group: THREE.Group; anim: AnimatedTorch } {
  const group = new THREE.Group();
  group.position.set(x, y, z);

  const postGeo = new THREE.CylinderGeometry(0.04, 0.055, 0.85, 6);
  const cupGeo = new THREE.CylinderGeometry(0.095, 0.055, 0.14, 8);
  const flameGeo = new THREE.ConeGeometry(0.085, 0.24, 6);
  const glowGeo = new THREE.SphereGeometry(0.14, 8, 6);
  geometries.push(postGeo, cupGeo, flameGeo, glowGeo);

  const postMat = new THREE.MeshStandardMaterial({
    color: 0x3b2a1e,
    roughness: 0.85,
  });
  const ironMat = new THREE.MeshStandardMaterial({
    color: 0x262d38,
    roughness: 0.45,
    metalness: 0.7,
  });
  const flameMat = new THREE.MeshBasicMaterial({
    color: 0xfbbf24,
  });
  const glowMat = new THREE.MeshBasicMaterial({
    color: 0xf97316,
    transparent: true,
    opacity: 0.35,
  });
  materials.push(postMat, ironMat, flameMat, glowMat);

  const post = new THREE.Mesh(postGeo, postMat);
  post.position.y = 0.425;
  post.castShadow = true;
  group.add(post);

  const cup = new THREE.Mesh(cupGeo, ironMat);
  cup.position.y = 0.88;
  group.add(cup);

  const flame = new THREE.Mesh(flameGeo, flameMat);
  flame.position.y = 1.03;
  group.add(flame);

  const glow = new THREE.Mesh(glowGeo, glowMat);
  glow.position.y = 1.01;
  group.add(glow);

  return { group, anim: { flame, glow, phase } };
}

function createLowPolyBird(
  angle: number,
  radius: number,
  height: number,
  speed: number,
  phase: number,
  geometries: THREE.BufferGeometry[],
  materials: THREE.Material[]
): CirclingBird {
  const root = new THREE.Group();
  const bodyGeo = new THREE.ConeGeometry(0.08, 0.34, 4);
  bodyGeo.rotateX(Math.PI / 2);
  const wingGeo = new THREE.PlaneGeometry(0.28, 0.12);
  wingGeo.translate(0.14, 0, 0);
  geometries.push(bodyGeo, wingGeo);

  const birdMat = new THREE.MeshStandardMaterial({
    color: 0xf8fafc,
    roughness: 0.65,
    side: THREE.DoubleSide,
  });
  materials.push(birdMat);

  const body = new THREE.Mesh(bodyGeo, birdMat);
  root.add(body);

  const leftWing = new THREE.Mesh(wingGeo, birdMat);
  leftWing.rotation.x = Math.PI / 2;
  root.add(leftWing);

  const rightWing = new THREE.Mesh(wingGeo, birdMat);
  rightWing.rotation.x = Math.PI / 2;
  rightWing.scale.x = -1;
  root.add(rightWing);

  root.position.set(Math.cos(angle) * radius, height, Math.sin(angle) * radius);

  return { root, leftWing, rightWing, angle, radius, height, speed, phase };
}

export function createMedievalEnvironment(
  scene: THREE.Scene,
  options: MedievalEnvironmentOptions
): MedievalEnvironmentHandle {
  const { graphicsQuality, territoryColors } = options;
  const colors: Record<0 | 1 | 2 | 3, KingdomColorKey> = {
    0: territoryColors?.[0] ?? DEFAULT_TERRITORY_COLORS[0],
    1: territoryColors?.[1] ?? DEFAULT_TERRITORY_COLORS[1],
    2: territoryColors?.[2] ?? DEFAULT_TERRITORY_COLORS[2],
    3: territoryColors?.[3] ?? DEFAULT_TERRITORY_COLORS[3],
  };

  let disposed = false;
  const envGroup = new THREE.Group();
  envGroup.name = 'medieval_kingdom_environment';
  scene.add(envGroup);

  const geometries: THREE.BufferGeometry[] = [];
  const materials: THREE.Material[] = [];
  const banners: AnimatedBanner[] = [];
  const torches: AnimatedTorch[] = [];
  const birds: CirclingBird[] = [];

  // ---------------------------------------------------------------------------
  // 1. EnvironmentTerrain: Floating Medieval Citadel Island + Moat + Valley Floor
  // ---------------------------------------------------------------------------
  const stoneMat = new THREE.MeshStandardMaterial({
    color: 0x4b5563,
    roughness: 0.86,
    metalness: 0.08,
  });
  const darkRockMat = new THREE.MeshStandardMaterial({
    color: 0x333c48,
    roughness: 0.92,
    metalness: 0.05,
  });
  const innerGrassMat = new THREE.MeshStandardMaterial({
    color: 0x2f5339,
    roughness: 0.9,
    metalness: 0.03,
  });
  const outerGrassMat = new THREE.MeshStandardMaterial({
    color: 0x284732,
    roughness: 0.92,
    metalness: 0.03,
  });
  const moatWaterMat = new THREE.MeshPhysicalMaterial({
    color: 0x246b8b,
    roughness: 0.14,
    metalness: 0.12,
    clearcoat: 0.85,
    clearcoatRoughness: 0.16,
    transparent: true,
    opacity: 0.88,
  });
  const valleyMistMat = new THREE.MeshStandardMaterial({
    color: 0x233b2e,
    roughness: 0.96,
    metalness: 0.02,
  });
  materials.push(stoneMat, darkRockMat, innerGrassMat, outerGrassMat, moatWaterMat, valleyMistMat);

  // Inner Citadel Meadow Deck (top flush at y = -0.185 beneath board plinth & KayKit buildings)
  const citadelDeckGeo = new THREE.CylinderGeometry(18.4, 18.0, 0.44, 40);
  geometries.push(citadelDeckGeo);
  const citadelDeck = new THREE.Mesh(citadelDeckGeo, innerGrassMat);
  citadelDeck.position.y = -0.405;
  citadelDeck.receiveShadow = true;
  envGroup.add(citadelDeck);

  // Sculpted Stone Citadel Rim & Moat Embankment
  const innerCurbGeo = new THREE.TorusGeometry(18.42, 0.24, 8, 48);
  innerCurbGeo.rotateX(Math.PI / 2);
  geometries.push(innerCurbGeo);
  const innerCurb = new THREE.Mesh(innerCurbGeo, stoneMat);
  innerCurb.position.y = -0.24;
  innerCurb.receiveShadow = true;
  envGroup.add(innerCurb);

  // Shimmering Moat Ring encircling the citadel
  const moatGeo = new THREE.RingGeometry(18.45, 21.15, 56);
  moatGeo.rotateX(-Math.PI / 2);
  geometries.push(moatGeo);
  const moatMesh = new THREE.Mesh(moatGeo, moatWaterMat);
  moatMesh.position.y = -0.27;
  moatMesh.receiveShadow = true;
  envGroup.add(moatMesh);

  // Outer Countryside Ring supporting surrounding hills, mountains & trees
  const outerBankShape = new THREE.Shape();
  outerBankShape.absarc(0, 0, 28.4, 0, Math.PI * 2, false);
  const moatHole = new THREE.Path();
  moatHole.absarc(0, 0, 21.05, 0, Math.PI * 2, true);
  outerBankShape.holes.push(moatHole);

  const outerBankGeo = new THREE.ExtrudeGeometry(outerBankShape, {
    depth: 0.72,
    bevelEnabled: true,
    bevelSegments: 1,
    bevelSize: 0.14,
    bevelThickness: 0.12,
    curveSegments: 36,
  });
  outerBankGeo.rotateX(-Math.PI / 2);
  geometries.push(outerBankGeo);
  const outerBank = new THREE.Mesh(outerBankGeo, outerGrassMat);
  outerBank.position.y = -0.94;
  outerBank.receiveShadow = true;
  envGroup.add(outerBank);

  // Under-island stone base & floating crag spires visible when orbiting
  const underSlabGeo = new THREE.CylinderGeometry(25.8, 17.5, 1.45, 16);
  geometries.push(underSlabGeo);
  const underSlab = new THREE.Mesh(underSlabGeo, stoneMat);
  underSlab.position.y = -1.65;
  envGroup.add(underSlab);

  const mainCragGeo = new THREE.ConeGeometry(16.8, 5.4, 9);
  mainCragGeo.rotateX(Math.PI);
  geometries.push(mainCragGeo);
  const mainCrag = new THREE.Mesh(mainCragGeo, darkRockMat);
  mainCrag.position.y = -4.95;
  envGroup.add(mainCrag);

  const subCragGeo = new THREE.ConeGeometry(5.6, 4.1, 7);
  subCragGeo.rotateX(Math.PI);
  geometries.push(subCragGeo);
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * Math.PI * 2 + 0.2;
    const r = 16.5 + (i % 2) * 3.2;
    const crag = new THREE.Mesh(subCragGeo, darkRockMat);
    crag.position.set(Math.cos(a) * r, -3.75 - (i % 2) * 0.45, Math.sin(a) * r);
    crag.rotation.y = a;
    crag.scale.setScalar(0.85 + (i % 3) * 0.14);
    envGroup.add(crag);
  }

  // Deep misty distant valley plane far below so sky horizon always blends cleanly
  const valleyGeo = new THREE.CylinderGeometry(74, 78, 0.8, 36);
  geometries.push(valleyGeo);
  const valleyFloor = new THREE.Mesh(valleyGeo, valleyMistMat);
  valleyFloor.position.y = -8.6;
  envGroup.add(valleyFloor);

  if (graphicsQuality === 'low') {
    return {
      group: envGroup,
      update: () => {},
      dispose: () => {
        disposed = true;
        scene.remove(envGroup);
        geometries.forEach((g) => g.dispose());
        materials.forEach((m) => m.dispose());
      },
    };
  }

  // ---------------------------------------------------------------------------
  // 2. KingdomTerritory + CastleLandmark (Four Royal Corner Kingdoms)
  // ---------------------------------------------------------------------------
  const placements: SceneryPlacement[] = [];

  const territoryCorners: {
    corner: 0 | 1 | 2 | 3;
    castle: [number, number, number];
    towerA: [number, number, number];
    towerB: [number, number, number];
    banner1: [number, number, number];
    banner2: [number, number, number];
    torch1: [number, number, number];
    torch2: [number, number, number];
    rotY: number;
  }[] = [
    {
      corner: 0,
      castle: [-12.2, -0.185, -8.2],
      towerA: [-8.3, -0.185, -12.3],
      towerB: [-12.8, -0.185, -12.6],
      banner1: [-10.6, -0.185, -8.5],
      banner2: [-9.2, -0.185, -11.0],
      torch1: [-10.9, -0.185, -7.2],
      torch2: [-11.8, -0.185, -9.8],
      rotY: 0.72,
    },
    {
      corner: 1,
      castle: [8.2, -0.185, -12.2],
      towerA: [12.3, -0.185, -8.3],
      towerB: [12.6, -0.185, -12.8],
      banner1: [8.5, -0.185, -10.6],
      banner2: [11.0, -0.185, -9.2],
      torch1: [7.2, -0.185, -10.9],
      torch2: [9.8, -0.185, -11.8],
      rotY: -0.72,
    },
    {
      corner: 2,
      castle: [12.2, -0.185, 8.2],
      towerA: [8.3, -0.185, 12.3],
      towerB: [12.8, -0.185, 12.6],
      banner1: [10.6, -0.185, 8.5],
      banner2: [9.2, -0.185, 11.0],
      torch1: [10.9, -0.185, 7.2],
      torch2: [11.8, -0.185, 9.8],
      rotY: -2.42,
    },
    {
      corner: 3,
      castle: [-8.2, -0.185, 12.2],
      towerA: [-12.3, -0.185, 8.3],
      towerB: [-12.6, -0.185, 12.8],
      banner1: [-8.5, -0.185, 10.6],
      banner2: [-11.0, -0.185, 9.2],
      torch1: [-7.2, -0.185, 10.9],
      torch2: [-9.8, -0.185, 11.8],
      rotY: 2.42,
    },
  ];

  territoryCorners.forEach((tc, idx) => {
    const colorKey = colors[tc.corner];
    const bannerHex = KINGDOM_BANNER_HEX[colorKey];

    placements.push({
      path: ENVIRONMENT_ASSET_REGISTRY.castles[colorKey],
      pos: tc.castle,
      scale: 1.35,
      rotY: tc.rotY,
    });
    placements.push({
      path: ENVIRONMENT_ASSET_REGISTRY.towersA[colorKey],
      pos: tc.towerA,
      scale: 1.25,
      rotY: tc.rotY,
    });

    if (graphicsQuality === 'high') {
      placements.push({
        path: ENVIRONMENT_ASSET_REGISTRY.towersB[colorKey],
        pos: tc.towerB,
        scale: 1.32,
        rotY: tc.rotY,
      });

      const t1 = createProceduralTorch(
        tc.torch1[0],
        tc.torch1[1],
        tc.torch1[2],
        idx * 1.4,
        geometries,
        materials
      );
      const t2 = createProceduralTorch(
        tc.torch2[0],
        tc.torch2[1],
        tc.torch2[2],
        idx * 1.4 + 0.85,
        geometries,
        materials
      );
      envGroup.add(t1.group, t2.group);
      torches.push(t1.anim, t2.anim);
    }

    const b1 = createProceduralBanner(
      bannerHex,
      tc.banner1[0],
      tc.banner1[1],
      tc.banner1[2],
      tc.rotY,
      idx * 1.1,
      geometries,
      materials
    );
    const b2 = createProceduralBanner(
      bannerHex,
      tc.banner2[0],
      tc.banner2[1],
      tc.banner2[2],
      tc.rotY + 0.35,
      idx * 1.1 + 0.65,
      geometries,
      materials
    );
    envGroup.add(b1.group, b2.group);
    banners.push(b1.anim, b2.anim);
  });

  // Four Side Landmarks (kept well outside the board and clear of the right-side 2-dice tray at x=10.75, z=0)
  placements.push(
    {
      path: ENVIRONMENT_ASSET_REGISTRY.landmarks.blacksmithRed,
      pos: [-13.7, -0.185, -4.5],
      scale: 1.18,
      rotY: 1.1,
    },
    {
      path: ENVIRONMENT_ASSET_REGISTRY.landmarks.tavernBlue,
      pos: [14.2, -0.185, -4.9],
      scale: 1.18,
      rotY: -0.95,
    },
    {
      path: ENVIRONMENT_ASSET_REGISTRY.landmarks.archeryrangeGreen,
      pos: [14.2, -0.185, 4.9],
      scale: 1.18,
      rotY: -2.1,
    },
    {
      path: ENVIRONMENT_ASSET_REGISTRY.landmarks.windmillYellow,
      pos: [-13.7, -0.185, 4.5],
      scale: 1.22,
      rotY: 0.75,
    }
  );

  // ---------------------------------------------------------------------------
  // 3. EnvironmentDecorations: Forests, Hills, Fortress Walls, Bridges & Birds
  // ---------------------------------------------------------------------------
  // Medium + High tree clusters & rolling hills
  placements.push(
    { path: ENVIRONMENT_ASSET_REGISTRY.nature.treesLargeA, pos: [-14.8, -0.185, -14.8], scale: 1.45, rotY: 0.4 },
    { path: ENVIRONMENT_ASSET_REGISTRY.nature.treesLargeB, pos: [14.8, -0.185, -14.6], scale: 1.42, rotY: 1.2 },
    { path: ENVIRONMENT_ASSET_REGISTRY.nature.treesLargeA, pos: [-14.8, -0.185, 14.6], scale: 1.45, rotY: 2.1 },
    { path: ENVIRONMENT_ASSET_REGISTRY.nature.treesLargeB, pos: [14.8, -0.185, 14.8], scale: 1.45, rotY: 0.8 },
    { path: ENVIRONMENT_ASSET_REGISTRY.nature.treesMediumA, pos: [-4.8, -0.185, -15.4], scale: 1.25, rotY: 0.3 },
    { path: ENVIRONMENT_ASSET_REGISTRY.nature.treesMediumB, pos: [4.8, -0.185, 15.4], scale: 1.25, rotY: 1.9 },
    { path: ENVIRONMENT_ASSET_REGISTRY.nature.treesMediumA, pos: [-15.8, -0.185, 0.2], scale: 1.25, rotY: 1.1 },
    { path: ENVIRONMENT_ASSET_REGISTRY.nature.treesMediumB, pos: [15.8, -0.185, -1.6], scale: 1.2, rotY: -0.9 },
    { path: ENVIRONMENT_ASSET_REGISTRY.nature.hillsA, pos: [-16.5, -0.22, -23.0], scale: 2.1, rotY: 0.4 },
    { path: ENVIRONMENT_ASSET_REGISTRY.nature.hillsB, pos: [16.5, -0.22, -23.0], scale: 2.1, rotY: -0.4 },
    { path: ENVIRONMENT_ASSET_REGISTRY.nature.hillsC, pos: [-16.5, -0.22, 23.0], scale: 2.1, rotY: 2.6 },
    { path: ENVIRONMENT_ASSET_REGISTRY.nature.hillsA, pos: [16.5, -0.22, 23.0], scale: 2.1, rotY: -2.6 }
  );

  if (graphicsQuality === 'high') {
    // Neutral perimeter walls framing the kingdom corners & cardinal moat bridges
    placements.push(
      { path: ENVIRONMENT_ASSET_REGISTRY.walls.straightGate, pos: [0, -0.185, -16.8], scale: 1.2, rotY: 0 },
      { path: ENVIRONMENT_ASSET_REGISTRY.walls.straightGate, pos: [0, -0.185, 16.8], scale: 1.2, rotY: Math.PI },
      { path: ENVIRONMENT_ASSET_REGISTRY.walls.straightGate, pos: [-16.8, -0.185, 0], scale: 1.2, rotY: Math.PI / 2 },
      { path: ENVIRONMENT_ASSET_REGISTRY.walls.straight, pos: [-3.4, -0.185, -16.8], scale: 1.15, rotY: 0 },
      { path: ENVIRONMENT_ASSET_REGISTRY.walls.straight, pos: [3.4, -0.185, -16.8], scale: 1.15, rotY: 0 },
      { path: ENVIRONMENT_ASSET_REGISTRY.walls.straight, pos: [-3.4, -0.185, 16.8], scale: 1.15, rotY: Math.PI },
      { path: ENVIRONMENT_ASSET_REGISTRY.walls.straight, pos: [3.4, -0.185, 16.8], scale: 1.15, rotY: Math.PI },
      { path: ENVIRONMENT_ASSET_REGISTRY.walls.cornerOutside, pos: [-16.2, -0.185, -16.2], scale: 1.25, rotY: Math.PI / 2 },
      { path: ENVIRONMENT_ASSET_REGISTRY.walls.cornerOutside, pos: [16.2, -0.185, -16.2], scale: 1.25, rotY: 0 },
      { path: ENVIRONMENT_ASSET_REGISTRY.walls.cornerOutside, pos: [16.2, -0.185, 16.2], scale: 1.25, rotY: -Math.PI / 2 },
      { path: ENVIRONMENT_ASSET_REGISTRY.walls.cornerOutside, pos: [-16.2, -0.185, 16.2], scale: 1.25, rotY: Math.PI },

      // Moat Bridges on the 4 cardinal approaches
      { path: ENVIRONMENT_ASSET_REGISTRY.walls.bridge, pos: [0, -0.16, -19.8], scale: 1.45, rotY: Math.PI / 2 },
      { path: ENVIRONMENT_ASSET_REGISTRY.walls.bridge, pos: [0, -0.16, 19.8], scale: 1.45, rotY: Math.PI / 2 },
      { path: ENVIRONMENT_ASSET_REGISTRY.walls.bridge, pos: [-19.8, -0.16, 0], scale: 1.45, rotY: 0 },
      { path: ENVIRONMENT_ASSET_REGISTRY.walls.bridge, pos: [19.8, -0.16, 0], scale: 1.45, rotY: 0 },

      // Outer Horizon Mountain Ring on outer countryside bank
      { path: ENVIRONMENT_ASSET_REGISTRY.nature.mountainA, pos: [0, -0.22, -24.5], scale: 2.55, rotY: 0 },
      { path: ENVIRONMENT_ASSET_REGISTRY.nature.mountainB, pos: [-24.5, -0.22, 0], scale: 2.45, rotY: Math.PI / 2 },
      { path: ENVIRONMENT_ASSET_REGISTRY.nature.mountainC, pos: [24.5, -0.22, 0], scale: 2.45, rotY: -Math.PI / 2 },
      { path: ENVIRONMENT_ASSET_REGISTRY.nature.mountainB, pos: [0, -0.22, 24.8], scale: 2.45, rotY: Math.PI },

      // Rocks & Single Accent Trees
      { path: ENVIRONMENT_ASSET_REGISTRY.nature.rockA, pos: [-10.6, -0.185, -14.8], scale: 1.25, rotY: 0.8 },
      { path: ENVIRONMENT_ASSET_REGISTRY.nature.rockB, pos: [10.8, -0.185, -14.8], scale: 1.2, rotY: 2.1 },
      { path: ENVIRONMENT_ASSET_REGISTRY.nature.rockC, pos: [10.6, -0.185, 14.8], scale: 1.3, rotY: 1.4 },
      { path: ENVIRONMENT_ASSET_REGISTRY.nature.rockA, pos: [-10.8, -0.185, 14.8], scale: 1.25, rotY: 2.8 },
      { path: ENVIRONMENT_ASSET_REGISTRY.nature.treeSingleA, pos: [-7.4, -0.185, -15.6], scale: 1.3, rotY: 0.4 },
      { path: ENVIRONMENT_ASSET_REGISTRY.nature.treeSingleB, pos: [7.4, -0.185, 15.6], scale: 1.3, rotY: 1.7 },

      // Moat Waterlilies & Reeds
      { path: ENVIRONMENT_ASSET_REGISTRY.nature.waterlilyA, pos: [-14.2, -0.27, -14.2], scale: 1.3, rotY: 0.5 },
      { path: ENVIRONMENT_ASSET_REGISTRY.nature.waterlilyA, pos: [14.2, -0.27, 14.2], scale: 1.25, rotY: 2.1 },
      { path: ENVIRONMENT_ASSET_REGISTRY.nature.waterplantA, pos: [-14.5, -0.27, 14.0], scale: 1.2, rotY: 1.2 },
      { path: ENVIRONMENT_ASSET_REGISTRY.nature.waterplantA, pos: [14.5, -0.27, -14.0], scale: 1.2, rotY: 0.3 }
    );

    // Subtle distant circling sky birds
    for (let i = 0; i < 6; i++) {
      const bird = createLowPolyBird(
        (i / 6) * Math.PI * 2,
        21 + (i % 2) * 4.5,
        10.5 + (i % 3) * 1.4,
        0.16 + (i % 2) * 0.04,
        i * 1.3,
        geometries,
        materials
      );
      envGroup.add(bird.root);
      birds.push(bird);
    }
  }

  // Load approved GLTF scenery models asynchronously and attach safely
  placements.forEach(async (item) => {
    try {
      const obj = await characterAssetLoader.loadSceneryModel(item.path);
      if (disposed) return;
      obj.position.set(item.pos[0], item.pos[1], item.pos[2]);
      obj.scale.setScalar(item.scale);
      obj.rotation.y = item.rotY;
      envGroup.add(obj);
    } catch {
      // Decorative scenery degrades gracefully
    }
  });

  return {
    group: envGroup,
    update: (elapsed: number, delta: number, reducedMotion = false) => {
      if (disposed || reducedMotion) return;

      // Gentle moat shimmer
      moatWaterMat.opacity = 0.85 + Math.sin(elapsed * 1.6) * 0.035;

      // Waving royal banners
      for (const b of banners) {
        b.cloth.rotation.y = Math.sin(elapsed * 3.1 + b.phase) * 0.16;
        b.cloth.rotation.z = Math.cos(elapsed * 2.4 + b.phase) * 0.04;
      }

      // Flickering gateway torches
      for (const t of torches) {
        const flicker = 0.92 + Math.sin(elapsed * 11.5 + t.phase) * 0.14 + Math.cos(elapsed * 17.3 + t.phase) * 0.06;
        t.flame.scale.set(1, flicker, 1);
        t.glow.scale.setScalar(0.95 + Math.sin(elapsed * 9.0 + t.phase) * 0.12);
      }

      // Circling sky birds
      for (const bird of birds) {
        bird.angle += bird.speed * delta;
        const nx = Math.cos(bird.angle) * bird.radius;
        const nz = Math.sin(bird.angle) * bird.radius;
        const ny = bird.height + Math.sin(elapsed * 1.2 + bird.phase) * 0.35;
        bird.root.position.set(nx, ny, nz);
        bird.root.rotation.y = -bird.angle;
        const flap = Math.sin(elapsed * 8.5 + bird.phase) * 0.48;
        bird.leftWing.rotation.z = flap;
        bird.rightWing.rotation.z = -flap;
      }
    },
    dispose: () => {
      disposed = true;
      scene.remove(envGroup);
      geometries.forEach((g) => g.dispose());
      materials.forEach((m) => m.dispose());
    },
  };
}
