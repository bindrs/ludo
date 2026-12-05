import * as THREE from 'three';
import { characterAssetLoader } from '../assets/characterLoader';
import { MEDIEVAL_SCENERY_ASSETS } from '../assets/characterRegistry';

export interface SkyEnvironmentOptions {
  radius?: number;
  loadClouds?: boolean;
  fogNear?: number;
  fogFar?: number;
}

export interface SkyEnvironmentHandle {
  update: (delta: number) => void;
  dispose: () => void;
}

function createProceduralSkyTexture(): THREE.CanvasTexture {
  const width = 1024;
  const height = 512;
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d')!;

  // Vertical sky dome gradient (equirectangular: y=0 zenith, y=0.5 horizon, y=1 nadir)
  const skyGrad = ctx.createLinearGradient(0, 0, 0, height);
  skyGrad.addColorStop(0.0, '#123266');
  skyGrad.addColorStop(0.18, '#265aa6');
  skyGrad.addColorStop(0.34, '#4e91d4');
  skyGrad.addColorStop(0.45, '#99c8ec');
  skyGrad.addColorStop(0.495, '#f2dfc2');
  skyGrad.addColorStop(0.515, '#c7d5cf');
  skyGrad.addColorStop(0.58, '#294234');
  skyGrad.addColorStop(1.0, '#16241d');
  ctx.fillStyle = skyGrad;
  ctx.fillRect(0, 0, width, height);

  // Subtle sun bloom & solar disc aligned with warm directional key light
  const sunX = width * 0.63;
  const sunY = height * 0.25;

  const outerGlow = ctx.createRadialGradient(sunX, sunY, 6, sunX, sunY, 175);
  outerGlow.addColorStop(0.0, 'rgba(255, 250, 224, 0.92)');
  outerGlow.addColorStop(0.12, 'rgba(255, 236, 179, 0.52)');
  outerGlow.addColorStop(0.42, 'rgba(253, 210, 145, 0.18)');
  outerGlow.addColorStop(1.0, 'rgba(253, 210, 145, 0)');
  ctx.fillStyle = outerGlow;
  ctx.fillRect(0, 0, width, height * 0.56);

  const sunCore = ctx.createRadialGradient(sunX, sunY, 1, sunX, sunY, 22);
  sunCore.addColorStop(0.0, '#ffffff');
  sunCore.addColorStop(0.55, '#fff6d6');
  sunCore.addColorStop(1.0, 'rgba(255, 240, 190, 0)');
  ctx.fillStyle = sunCore;
  ctx.beginPath();
  ctx.arc(sunX, sunY, 22, 0, Math.PI * 2);
  ctx.fill();

  // Warm atmospheric horizon scatter glow beneath sun
  const horizonGlow = ctx.createRadialGradient(
    sunX,
    height * 0.495,
    10,
    sunX,
    height * 0.495,
    240
  );
  horizonGlow.addColorStop(0.0, 'rgba(255, 228, 176, 0.36)');
  horizonGlow.addColorStop(1.0, 'rgba(255, 228, 176, 0)');
  ctx.fillStyle = horizonGlow;
  ctx.fillRect(0, height * 0.25, width, height * 0.3);

  // Soft painterly cloud bands in mid-sky (drawn cleanly with wraparound)
  const drawCloudPuff = (cx: number, cy: number, rx: number, ry: number, alpha: number) => {
    const drawAt = (ox: number) => {
      ctx.save();
      ctx.translate(ox, cy);
      ctx.scale(1, ry / rx);
      const grad = ctx.createRadialGradient(0, -rx * 0.14, rx * 0.12, 0, 0, rx);
      grad.addColorStop(0.0, `rgba(255, 252, 246, ${alpha})`);
      grad.addColorStop(0.55, `rgba(232, 241, 250, ${alpha * 0.72})`);
      grad.addColorStop(1.0, 'rgba(210, 225, 242, 0)');
      ctx.fillStyle = grad;
      ctx.beginPath();
      ctx.arc(0, 0, rx, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    };
    drawAt(cx);
    if (cx - rx < 0) drawAt(cx + width);
    if (cx + rx > width) drawAt(cx - width);
  };

  const cloudClusters: [number, number, number, number, number][] = [
    [110, 185, 68, 22, 0.45],
    [148, 178, 52, 19, 0.48],
    [186, 188, 56, 18, 0.38],
    [340, 152, 74, 24, 0.42],
    [388, 146, 54, 20, 0.46],
    [432, 156, 58, 18, 0.36],
    [545, 204, 62, 18, 0.32],
    [775, 166, 82, 25, 0.44],
    [825, 158, 60, 22, 0.48],
    [874, 170, 62, 18, 0.36],
    [955, 212, 66, 18, 0.34],
    [255, 218, 70, 16, 0.28],
    [685, 222, 74, 16, 0.26],
  ];

  for (const [cx, cy, rx, ry, a] of cloudClusters) {
    drawCloudPuff(cx, cy, rx, ry, a);
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.ClampToEdgeWrapping;
  return tex;
}

interface DriftingCloud {
  root: THREE.Object3D;
  angle: number;
  radius: number;
  height: number;
  angularSpeed: number;
  bobPhase: number;
}

export function createSkyEnvironment(
  scene: THREE.Scene,
  options: SkyEnvironmentOptions = {}
): SkyEnvironmentHandle {
  const {
    radius = 92,
    loadClouds = true,
    fogNear = 42,
    fogFar = 98,
  } = options;

  let disposed = false;

  scene.background = new THREE.Color(0x9bc4e8);
  scene.fog = new THREE.Fog(0xc7daea, fogNear, fogFar);

  const skyTexture = createProceduralSkyTexture();
  const skyGeo = new THREE.SphereGeometry(radius, 36, 24);
  const skyMat = new THREE.MeshBasicMaterial({
    map: skyTexture,
    side: THREE.BackSide,
    fog: false,
    depthWrite: false,
  });

  const skyMesh = new THREE.Mesh(skyGeo, skyMat);
  skyMesh.name = 'procedural_sky_dome';
  skyMesh.renderOrder = -10;
  skyMesh.rotation.y = -0.35;
  scene.add(skyMesh);

  const cloudsGroup = new THREE.Group();
  cloudsGroup.name = 'sky_clouds_group';
  scene.add(cloudsGroup);

  const clouds: DriftingCloud[] = [];

  if (loadClouds) {
    const cloudConfigs: { path: string; angle: number; radius: number; height: number; scale: number; speed: number }[] = [
      { path: MEDIEVAL_SCENERY_ASSETS.cloudBig, angle: 0.25, radius: 29, height: 15.5, scale: 2.3, speed: 0.018 },
      { path: MEDIEVAL_SCENERY_ASSETS.cloudSmall, angle: 1.05, radius: 34, height: 17.0, scale: 2.0, speed: 0.014 },
      { path: MEDIEVAL_SCENERY_ASSETS.cloudBig, angle: 1.9, radius: 31, height: 14.8, scale: 2.5, speed: 0.016 },
      { path: MEDIEVAL_SCENERY_ASSETS.cloudSmall, angle: 2.7, radius: 27, height: 16.5, scale: 1.9, speed: 0.021 },
      { path: MEDIEVAL_SCENERY_ASSETS.cloudBig, angle: 3.55, radius: 35, height: 17.8, scale: 2.4, speed: 0.013 },
      { path: MEDIEVAL_SCENERY_ASSETS.cloudSmall, angle: 4.35, radius: 30, height: 15.2, scale: 2.1, speed: 0.019 },
      { path: MEDIEVAL_SCENERY_ASSETS.cloudBig, angle: 5.15, radius: 33, height: 16.2, scale: 2.2, speed: 0.015 },
      { path: MEDIEVAL_SCENERY_ASSETS.cloudSmall, angle: 5.85, radius: 28, height: 14.4, scale: 1.85, speed: 0.022 },
    ];

    cloudConfigs.forEach(async (cfg, idx) => {
      try {
        const obj = await characterAssetLoader.loadSceneryModel(cfg.path);
        if (disposed) return;
        obj.scale.setScalar(cfg.scale);
        obj.position.set(
          Math.cos(cfg.angle) * cfg.radius,
          cfg.height,
          Math.sin(cfg.angle) * cfg.radius
        );
        obj.lookAt(0, cfg.height, 0);
        cloudsGroup.add(obj);
        clouds.push({
          root: obj,
          angle: cfg.angle,
          radius: cfg.radius,
          height: cfg.height,
          angularSpeed: cfg.speed,
          bobPhase: idx * 0.9,
        });
      } catch {
        // Cloud GLTFs are decorative; procedural sky dome still renders cleanly
      }
    });
  }

  let totalTime = 0;

  return {
    update(delta: number) {
      if (disposed) return;
      totalTime += delta;
      skyMesh.rotation.y += delta * 0.0025;
      for (const c of clouds) {
        c.angle += c.angularSpeed * delta;
        c.root.position.set(
          Math.cos(c.angle) * c.radius,
          c.height + Math.sin(totalTime * 0.45 + c.bobPhase) * 0.25,
          Math.sin(c.angle) * c.radius
        );
        c.root.lookAt(0, c.height, 0);
      }
    },
    dispose() {
      disposed = true;
      scene.remove(skyMesh);
      scene.remove(cloudsGroup);
      skyGeo.dispose();
      skyMat.dispose();
      skyTexture.dispose();
    },
  };
}
