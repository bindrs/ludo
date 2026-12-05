import * as THREE from 'three';

function createGridFloorTexture(maxAnisotropy: number): THREE.CanvasTexture {
  const size = 1024;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;

  ctx.fillStyle = '#121927';
  ctx.fillRect(0, 0, size, size);

  // Subtle tile variation
  const cells = 16;
  const step = size / cells;
  for (let y = 0; y < cells; y++) {
    for (let x = 0; x < cells; x++) {
      if ((x + y) % 2 === 0) {
        ctx.fillStyle = 'rgba(255,255,255,0.018)';
        ctx.fillRect(x * step, y * step, step, step);
      }
    }
  }

  // Fine sub-grid lines
  ctx.strokeStyle = 'rgba(130, 168, 224, 0.12)';
  ctx.lineWidth = 1;
  for (let i = 0; i <= cells; i++) {
    const p = i * step;
    ctx.beginPath();
    ctx.moveTo(p, 0);
    ctx.lineTo(p, size);
    ctx.stroke();

    ctx.beginPath();
    ctx.moveTo(0, p);
    ctx.lineTo(size, p);
    ctx.stroke();
  }

  // Major tile border
  ctx.strokeStyle = 'rgba(94, 210, 255, 0.24)';
  ctx.lineWidth = 2;
  ctx.strokeRect(1, 1, size - 2, size - 2);

  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.wrapS = THREE.RepeatWrapping;
  texture.wrapT = THREE.RepeatWrapping;
  texture.repeat.set(16, 16);
  texture.anisotropy = maxAnisotropy;
  return texture;
}

export function createRadialShadowTexture(): THREE.CanvasTexture {
  const size = 256;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;

  const grad = ctx.createRadialGradient(
    size / 2,
    size / 2,
    size * 0.06,
    size / 2,
    size / 2,
    size * 0.48,
  );
  grad.addColorStop(0, 'rgba(3, 6, 12, 0.72)');
  grad.addColorStop(0.55, 'rgba(3, 6, 12, 0.28)');
  grad.addColorStop(1, 'rgba(3, 6, 12, 0)');

  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, size, size);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

export interface StageObjects {
  stageGroup: THREE.Group;
  plinthTopY: number;
  previewSurfaceMesh: THREE.Mesh;
  dispose: () => void;
}

export function createProceduralStage(
  maxAnisotropy: number,
  isSoftwareGl: boolean,
): StageObjects {
  const stageGroup = new THREE.Group();
  stageGroup.name = 'ProceduralStage';

  const disposables: Array<{ dispose: () => void }> = [];

  // 1. Extended arena ground plane
  const groundTex = createGridFloorTexture(maxAnisotropy);
  disposables.push(groundTex);

  const groundGeo = new THREE.CircleGeometry(68, 64);
  const groundMat = new THREE.MeshStandardMaterial({
    map: groundTex,
    roughness: 0.84,
    metalness: 0.12,
  });
  const groundMesh = new THREE.Mesh(groundGeo, groundMat);
  groundMesh.rotation.x = -Math.PI / 2;
  groundMesh.position.y = -0.22;
  groundMesh.receiveShadow = true;
  stageGroup.add(groundMesh);
  disposables.push(groundGeo, groundMat);

  // 2. Calibrated central staging plinth (composite 4-part assembly)
  const plinthGroup = new THREE.Group();
  plinthGroup.name = 'StagingPlinth';

  // Outer stepped stone ring
  const outerBaseGeo = new THREE.CylinderGeometry(2.75, 2.95, 0.16, 48);
  const outerBaseMat = new THREE.MeshStandardMaterial({
    color: 0x1b2333,
    roughness: 0.76,
    metalness: 0.18,
  });
  const outerBase = new THREE.Mesh(outerBaseGeo, outerBaseMat);
  outerBase.position.y = -0.14;
  outerBase.receiveShadow = true;
  outerBase.castShadow = true;
  plinthGroup.add(outerBase);
  disposables.push(outerBaseGeo, outerBaseMat);

  // Chamfered brushed-titanium trim bezel
  const bezelGeo = new THREE.TorusGeometry(2.55, 0.045, 16, 64);
  const bezelMat = new THREE.MeshPhysicalMaterial({
    color: 0x7689a8,
    roughness: 0.24,
    metalness: 0.88,
    clearcoat: 0.35,
  });
  const bezel = new THREE.Mesh(bezelGeo, bezelMat);
  bezel.rotation.x = Math.PI / 2;
  bezel.position.y = -0.02;
  plinthGroup.add(bezel);
  disposables.push(bezelGeo, bezelMat);

  // Inner stage deck (supports live texture preview swap)
  const deckGeo = new THREE.CylinderGeometry(2.48, 2.54, 0.08, 48);
  const deckMat = new THREE.MeshStandardMaterial({
    color: 0x202a3c,
    roughness: 0.55,
    metalness: 0.22,
  });
  const deck = new THREE.Mesh(deckGeo, deckMat);
  deck.position.y = -0.04;
  deck.receiveShadow = true;
  plinthGroup.add(deck);
  disposables.push(deckGeo, deckMat);

  // Subtle glowing calibration ring
  const glowRingGeo = new THREE.RingGeometry(2.28, 2.34, 64);
  const glowRingMat = new THREE.MeshBasicMaterial({
    color: 0x38bdf8,
    transparent: true,
    opacity: 0.55,
    side: THREE.DoubleSide,
    polygonOffset: true,
    polygonOffsetFactor: -1,
    polygonOffsetUnits: -1,
  });
  const glowRing = new THREE.Mesh(glowRingGeo, glowRingMat);
  glowRing.rotation.x = -Math.PI / 2;
  glowRing.position.y = 0.004;
  plinthGroup.add(glowRing);
  disposables.push(glowRingGeo, glowRingMat);

  stageGroup.add(plinthGroup);

  // 3. Outer perimeter instanced monolith pylons (>24 repeated items via InstancedMesh)
  const pylonCount = 28;
  const pylonGeo = new THREE.CylinderGeometry(0.18, 0.28, 2.4, 6);
  const pylonMat = new THREE.MeshStandardMaterial({
    color: 0x222d42,
    roughness: 0.7,
    metalness: 0.25,
  });
  const pylons = new THREE.InstancedMesh(pylonGeo, pylonMat, pylonCount);
  pylons.castShadow = !isSoftwareGl;
  pylons.receiveShadow = true;

  const dummy = new THREE.Object3D();
  const tint = new THREE.Color();
  for (let i = 0; i < pylonCount; i++) {
    const angle = (i / pylonCount) * Math.PI * 2;
    const radius = 19.5 + (i % 3) * 2.2;
    const scaleY = 0.75 + ((i * 37) % 10) * 0.06;
    dummy.position.set(
      Math.cos(angle) * radius,
      1.2 * scaleY - 0.22,
      Math.sin(angle) * radius,
    );
    dummy.rotation.y = angle + Math.PI / 6;
    dummy.scale.set(1, scaleY, 1);
    dummy.updateMatrix();
    pylons.setMatrixAt(i, dummy.matrix);

    const lightness = 0.2 + (i % 4) * 0.03;
    tint.setHSL(0.6, 0.22, lightness);
    pylons.setColorAt(i, tint);
  }
  pylons.instanceMatrix.needsUpdate = true;
  if (pylons.instanceColor) pylons.instanceColor.needsUpdate = true;
  pylons.computeBoundingSphere();
  stageGroup.add(pylons);
  disposables.push(pylonGeo, pylonMat);

  const dispose = () => {
    for (const d of disposables) {
      d.dispose();
    }
  };

  return {
    stageGroup,
    plinthTopY: 0,
    previewSurfaceMesh: deck,
    dispose,
  };
}

/**
 * Composite 9-part procedural placeholder hero ("Aether Sentinel")
 * grounded bottom-center at y = 0 until the user uploads/stages their own 3D asset.
 */
export function createPlaceholderHero(isSoftwareGl: boolean): {
  group: THREE.Group;
  ringMesh: THREE.Mesh;
  dispose: () => void;
} {
  const group = new THREE.Group();
  group.name = 'PlaceholderHeroSentinel';
  const disposables: Array<{ dispose: () => void }> = [];

  const armorMat = new THREE.MeshPhysicalMaterial({
    color: 0xdbe5f5,
    roughness: 0.34,
    metalness: 0.25,
    clearcoat: 0.6,
  });
  const darkAlloyMat = new THREE.MeshStandardMaterial({
    color: 0x1e293b,
    roughness: 0.62,
    metalness: 0.72,
  });
  const copperMat = new THREE.MeshPhysicalMaterial({
    color: 0xe29a54,
    roughness: 0.22,
    metalness: 0.92,
  });
  const visorMat = new THREE.MeshPhysicalMaterial({
    color: 0x38bdf8,
    emissive: 0x0ea5e9,
    emissiveIntensity: 0.65,
    roughness: 0.12,
    metalness: 0.1,
    transmission: isSoftwareGl ? 0 : 0.4,
    transparent: true,
    opacity: isSoftwareGl ? 0.78 : 1,
  });
  disposables.push(armorMat, darkAlloyMat, copperMat, visorMat);

  // 1. Tripod landing base ring (bottom flush at y = 0)
  const baseRingGeo = new THREE.CylinderGeometry(0.48, 0.56, 0.12, 24);
  const baseRing = new THREE.Mesh(baseRingGeo, darkAlloyMat);
  baseRing.position.y = 0.06;
  baseRing.castShadow = true;
  baseRing.receiveShadow = true;
  group.add(baseRing);
  disposables.push(baseRingGeo);

  // 2. Three landing struts
  const strutGeo = new THREE.BoxGeometry(0.12, 0.34, 0.22);
  disposables.push(strutGeo);
  for (let i = 0; i < 3; i++) {
    const a = (i / 3) * Math.PI * 2;
    const strut = new THREE.Mesh(strutGeo, copperMat);
    strut.position.set(Math.cos(a) * 0.42, 0.24, Math.sin(a) * 0.42);
    strut.rotation.y = -a;
    strut.rotation.z = 0.22;
    strut.castShadow = true;
    group.add(strut);
  }

  // 3. Central pedestal column
  const colGeo = new THREE.CylinderGeometry(0.24, 0.32, 0.52, 20);
  const col = new THREE.Mesh(colGeo, darkAlloyMat);
  col.position.y = 0.38;
  col.castShadow = true;
  group.add(col);
  disposables.push(colGeo);

  // 4. Lathe-profiled main hull core
  const hullPoints = [
    new THREE.Vector2(0.0, 0.0),
    new THREE.Vector2(0.36, 0.04),
    new THREE.Vector2(0.56, 0.24),
    new THREE.Vector2(0.58, 0.56),
    new THREE.Vector2(0.42, 0.78),
    new THREE.Vector2(0.0, 0.84),
  ];
  const hullGeo = new THREE.LatheGeometry(hullPoints, 32);
  const hull = new THREE.Mesh(hullGeo, armorMat);
  hull.position.y = 0.62;
  hull.castShadow = true;
  hull.receiveShadow = true;
  group.add(hull);
  disposables.push(hullGeo);

  // 5. Beveled side shoulder pods
  const podShape = new THREE.Shape();
  podShape.moveTo(-0.14, -0.18);
  podShape.lineTo(0.14, -0.18);
  podShape.lineTo(0.18, 0.12);
  podShape.lineTo(0.0, 0.22);
  podShape.lineTo(-0.18, 0.12);
  podShape.closePath();

  const podGeo = new THREE.ExtrudeGeometry(podShape, {
    depth: 0.18,
    bevelEnabled: true,
    bevelThickness: 0.03,
    bevelSize: 0.03,
    bevelSegments: 3,
  });
  podGeo.center();
  disposables.push(podGeo);

  const leftPod = new THREE.Mesh(podGeo, copperMat);
  leftPod.position.set(-0.62, 1.08, 0);
  leftPod.rotation.y = Math.PI / 2;
  leftPod.castShadow = true;
  group.add(leftPod);

  const rightPod = new THREE.Mesh(podGeo, copperMat);
  rightPod.position.set(0.62, 1.08, 0);
  rightPod.rotation.y = Math.PI / 2;
  rightPod.castShadow = true;
  group.add(rightPod);

  // 6. Optical visor dome
  const visorGeo = new THREE.SphereGeometry(0.28, 24, 16, 0, Math.PI * 2, 0, Math.PI * 0.6);
  const visor = new THREE.Mesh(visorGeo, visorMat);
  visor.position.set(0, 1.08, 0.38);
  visor.rotation.x = Math.PI / 2.2;
  group.add(visor);
  disposables.push(visorGeo);

  // 7. Crown antenna mast
  const mastGeo = new THREE.CylinderGeometry(0.025, 0.04, 0.44, 12);
  const mast = new THREE.Mesh(mastGeo, darkAlloyMat);
  mast.position.set(0.16, 1.62, -0.1);
  mast.castShadow = true;
  group.add(mast);
  disposables.push(mastGeo);

  const tipGeo = new THREE.SphereGeometry(0.055, 16, 12);
  const tip = new THREE.Mesh(tipGeo, visorMat);
  tip.position.set(0.16, 1.85, -0.1);
  group.add(tip);
  disposables.push(tipGeo);

  // 8. Orbiting gyro halo ring
  const ringGeo = new THREE.TorusGeometry(0.84, 0.024, 12, 48);
  const ringMesh = new THREE.Mesh(ringGeo, copperMat);
  ringMesh.position.y = 1.08;
  ringMesh.rotation.x = Math.PI / 2.6;
  group.add(ringMesh);
  disposables.push(ringGeo);

  const dispose = () => {
    for (const d of disposables) {
      d.dispose();
    }
  };

  return { group, ringMesh, dispose };
}
