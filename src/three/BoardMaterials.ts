import * as THREE from 'three';
import { TERRITORY_CONFIGS, type TerritoryId } from '../engine/ludoBoard';

/**
 * Creates a rounded-rectangle ExtrudeGeometry centered on X/Z with bottom at Y=0.
 */
export function createRoundedPlateGeometry(
  width: number,
  depth: number,
  height: number,
  cornerRadius: number,
  bevelSize = 0.03
): THREE.ExtrudeGeometry {
  const hw = Math.max(0.05, width / 2 - bevelSize);
  const hd = Math.max(0.05, depth / 2 - bevelSize);
  const r = Math.min(cornerRadius, hw * 0.45, hd * 0.45);

  const shape = new THREE.Shape();
  shape.moveTo(-hw + r, -hd);
  shape.lineTo(hw - r, -hd);
  shape.quadraticCurveTo(hw, -hd, hw, -hd + r);
  shape.lineTo(hw, hd - r);
  shape.quadraticCurveTo(hw, hd, hw - r, hd);
  shape.lineTo(-hw + r, hd);
  shape.quadraticCurveTo(-hw, hd, -hw, hd - r);
  shape.lineTo(-hw, -hd + r);
  shape.quadraticCurveTo(-hw, -hd, -hw + r, -hd);

  const extrudeDepth = Math.max(0.02, height - bevelSize * 2);
  const geo = new THREE.ExtrudeGeometry(shape, {
    depth: extrudeDepth,
    bevelEnabled: true,
    bevelSegments: 2,
    steps: 1,
    bevelSize,
    bevelThickness: bevelSize,
  });

  // Rotate from XY extrusion to XZ horizontal plate, then sit bottom flush at Y=0
  geo.rotateX(-Math.PI / 2);
  geo.computeBoundingBox();
  if (geo.boundingBox) {
    geo.translate(0, -geo.boundingBox.min.y, 0);
  }
  geo.computeVertexNormals();
  return geo;
}

/**
 * Creates a 5-point star ExtrudeGeometry lying flat on XZ with bottom at Y=0.
 */
export function createStarEmblemGeometry(
  outerRadius = 0.28,
  innerRadius = 0.13,
  height = 0.045
): THREE.ExtrudeGeometry {
  const shape = new THREE.Shape();
  const points = 5;
  for (let i = 0; i < points * 2; i++) {
    const r = i % 2 === 0 ? outerRadius : innerRadius;
    const angle = (i / (points * 2)) * Math.PI * 2 - Math.PI / 2;
    const x = Math.cos(angle) * r;
    const y = Math.sin(angle) * r;
    if (i === 0) shape.moveTo(x, y);
    else shape.lineTo(x, y);
  }
  shape.closePath();

  const geo = new THREE.ExtrudeGeometry(shape, {
    depth: height,
    bevelEnabled: true,
    bevelSegments: 1,
    bevelSize: 0.012,
    bevelThickness: 0.01,
  });
  geo.rotateX(-Math.PI / 2);
  geo.computeBoundingBox();
  if (geo.boundingBox) {
    geo.translate(0, -geo.boundingBox.min.y, 0);
  }
  geo.computeVertexNormals();
  return geo;
}

/**
 * Creates a soft radial contact shadow CanvasTexture (no external files).
 */
export function createContactShadowTexture(): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 128;
  canvas.height = 128;
  const ctx = canvas.getContext('2d')!;
  const grad = ctx.createRadialGradient(64, 64, 8, 64, 64, 62);
  grad.addColorStop(0, 'rgba(6, 10, 18, 0.62)');
  grad.addColorStop(0.55, 'rgba(6, 10, 18, 0.24)');
  grad.addColorStop(1, 'rgba(6, 10, 18, 0)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 128, 128);
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

export interface BoardMaterialPalette {
  boardChassis: THREE.MeshStandardMaterial;
  boardBezel: THREE.MeshStandardMaterial;
  brassTrim: THREE.MeshStandardMaterial;
  neutralTile: THREE.MeshStandardMaterial;
  safeTile: THREE.MeshStandardMaterial;
  starEmblem: THREE.MeshStandardMaterial;
  centralStone: THREE.MeshStandardMaterial;
  yardInnerMat: THREE.MeshStandardMaterial;
  contactShadowMat: THREE.MeshBasicMaterial;
  territorySurface: Record<TerritoryId, THREE.MeshStandardMaterial>;
  territoryDark: Record<TerritoryId, THREE.MeshStandardMaterial>;
  territoryToken: Record<TerritoryId, THREE.MeshPhysicalMaterial>;
  dispose: () => void;
}

export function createBoardMaterialPalette(): BoardMaterialPalette {
  const shadowTex = createContactShadowTexture();

  const boardChassis = new THREE.MeshStandardMaterial({
    color: 0x1c232d,
    roughness: 0.72,
    metalness: 0.16,
  });

  const boardBezel = new THREE.MeshStandardMaterial({
    color: 0x2b3442,
    roughness: 0.56,
    metalness: 0.28,
  });

  const brassTrim = new THREE.MeshStandardMaterial({
    color: 0xd4af63,
    roughness: 0.28,
    metalness: 0.78,
  });

  const neutralTile = new THREE.MeshStandardMaterial({
    color: 0xe4dfd4,
    roughness: 0.62,
    metalness: 0.04,
  });

  const safeTile = new THREE.MeshStandardMaterial({
    color: 0xf4e6c2,
    roughness: 0.52,
    metalness: 0.08,
  });

  const starEmblem = new THREE.MeshStandardMaterial({
    color: 0xc99636,
    roughness: 0.3,
    metalness: 0.72,
  });

  const centralStone = new THREE.MeshStandardMaterial({
    color: 0x252e3c,
    roughness: 0.48,
    metalness: 0.22,
  });

  const yardInnerMat = new THREE.MeshStandardMaterial({
    color: 0x181f29,
    roughness: 0.72,
    metalness: 0.1,
  });

  const contactShadowMat = new THREE.MeshBasicMaterial({
    map: shadowTex,
    transparent: true,
    depthWrite: false,
    opacity: 0.55,
  });

  const territorySurface = {} as Record<TerritoryId, THREE.MeshStandardMaterial>;
  const territoryDark = {} as Record<TerritoryId, THREE.MeshStandardMaterial>;
  const territoryToken = {} as Record<TerritoryId, THREE.MeshPhysicalMaterial>;

  for (const cfg of TERRITORY_CONFIGS) {
    territorySurface[cfg.id] = new THREE.MeshStandardMaterial({
      color: cfg.hexNumber,
      roughness: 0.54,
      metalness: 0.08,
    });
    territoryDark[cfg.id] = new THREE.MeshStandardMaterial({
      color: cfg.darkHexNumber,
      roughness: 0.65,
      metalness: 0.15,
    });
    territoryToken[cfg.id] = new THREE.MeshPhysicalMaterial({
      color: cfg.hexNumber,
      roughness: 0.28,
      metalness: 0.12,
      clearcoat: 0.65,
      clearcoatRoughness: 0.2,
    });
  }

  return {
    boardChassis,
    boardBezel,
    brassTrim,
    neutralTile,
    safeTile,
    starEmblem,
    centralStone,
    yardInnerMat,
    contactShadowMat,
    territorySurface,
    territoryDark,
    territoryToken,
    dispose: () => {
      shadowTex.dispose();
      boardChassis.dispose();
      boardBezel.dispose();
      brassTrim.dispose();
      neutralTile.dispose();
      safeTile.dispose();
      starEmblem.dispose();
      centralStone.dispose();
      yardInnerMat.dispose();
      contactShadowMat.dispose();
      Object.values(territorySurface).forEach((m) => m.dispose());
      Object.values(territoryDark).forEach((m) => m.dispose());
      Object.values(territoryToken).forEach((m) => m.dispose());
    },
  };
}
