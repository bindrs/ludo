import * as THREE from 'three';
import { MAIN_TRACK_GRID, gridToWorld } from '../../engine/ludoBoard';
import type { BoardTrapState, TrapType } from '../../types/game';

export interface TrapVisualHandle {
  trapId: string;
  type: TrapType;
  globalTile: number;
  root: THREE.Group;
  spikeCluster?: THREE.Group;
  jawLeft?: THREE.Group;
  jawRight?: THREE.Group;
  orbitGroup?: THREE.Group;
  mirePoolMat?: THREE.MeshStandardMaterial;
  fuseMesh?: THREE.Mesh;
  fuseMat?: THREE.MeshStandardMaterial;
  beaconMat: THREE.MeshBasicMaterial;
}

export interface BoardTrapsBuildResult {
  group: THREE.Group;
  visuals: Map<string, TrapVisualHandle>;
  dispose: () => void;
}

/**
 * Builds 3-9 part composite 3D medieval hazard props mounted flush atop non-safe path tiles.
 */
export function buildBoardTraps(traps: BoardTrapState[]): BoardTrapsBuildResult {
  const group = new THREE.Group();
  group.name = 'board_traps';

  const visuals = new Map<string, TrapVisualHandle>();
  const geometries: THREE.BufferGeometry[] = [];
  const materials: THREE.Material[] = [];

  const trackGeo = <T extends THREE.BufferGeometry>(g: T): T => {
    geometries.push(g);
    return g;
  };
  const trackMat = <T extends THREE.Material>(m: T): T => {
    materials.push(m);
    return m;
  };

  // Shared geometries
  const plateGeo = trackGeo(new THREE.CylinderGeometry(0.41, 0.44, 0.036, 8));
  const rimTorusGeo = trackGeo(new THREE.TorusGeometry(0.36, 0.026, 8, 16));
  const beaconRingGeo = trackGeo(new THREE.RingGeometry(0.42, 0.48, 24));
  const spikeGeo = trackGeo(new THREE.ConeGeometry(0.048, 0.24, 6));
  const studGeo = trackGeo(new THREE.CylinderGeometry(0.032, 0.038, 0.035, 6));
  const padGeo = trackGeo(new THREE.CylinderGeometry(0.14, 0.16, 0.04, 12));
  const jawArcGeo = trackGeo(new THREE.TorusGeometry(0.28, 0.032, 6, 12, Math.PI * 0.85));
  const jawToothGeo = trackGeo(new THREE.ConeGeometry(0.032, 0.085, 4));
  const stoneRingGeo = trackGeo(new THREE.TorusGeometry(0.34, 0.046, 8, 18));
  const mireDiscGeo = trackGeo(new THREE.CircleGeometry(0.31, 18));
  const crystalGeo = trackGeo(new THREE.OctahedronGeometry(0.055, 0));
  const kegGeo = trackGeo(new THREE.CylinderGeometry(0.11, 0.125, 0.22, 10));
  const hoopGeo = trackGeo(new THREE.TorusGeometry(0.12, 0.015, 6, 12));
  const fuseGeo = trackGeo(new THREE.SphereGeometry(0.046, 8, 8));

  // Shared PBR materials with clear roughness/metalness contrast
  const ironMat = trackMat(
    new THREE.MeshStandardMaterial({ color: 0x262c36, roughness: 0.78, metalness: 0.45 })
  );
  const steelMat = trackMat(
    new THREE.MeshStandardMaterial({ color: 0xd1d5db, roughness: 0.24, metalness: 0.86 })
  );
  const bronzeMat = trackMat(
    new THREE.MeshStandardMaterial({ color: 0xb45309, roughness: 0.34, metalness: 0.76 })
  );
  const crimsonMat = trackMat(
    new THREE.MeshStandardMaterial({ color: 0xb91c1c, roughness: 0.48, metalness: 0.18 })
  );
  const obsidianMat = trackMat(
    new THREE.MeshStandardMaterial({ color: 0x1e1b2e, roughness: 0.88, metalness: 0.1 })
  );
  const woodMat = trackMat(
    new THREE.MeshStandardMaterial({ color: 0x6b3e26, roughness: 0.84, metalness: 0.06 })
  );
  const crystalMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0xc084fc,
      emissive: 0x7e22ce,
      emissiveIntensity: 0.75,
      roughness: 0.2,
      metalness: 0.35,
    })
  );

  for (const trap of traps) {
    const rc = MAIN_TRACK_GRID[trap.globalTile];
    if (!rc) continue;
    const [wx, , wz] = gridToWorld(rc[0], rc[1], 0);

    const root = new THREE.Group();
    root.name = `board_trap_${trap.id}`;
    // Sit cleanly on top of path tile (tile height 0.16 at y=0.16 -> top 0.32)
    root.position.set(wx, 0.322, wz);

    const accentColor =
      trap.type === 'spike_trap'
        ? 0xef4444
        : trap.type === 'snare_trap'
        ? 0xf59e0b
        : trap.type === 'curse_mire'
        ? 0xa855f7
        : 0xf97316;

    const beaconMat = trackMat(
      new THREE.MeshBasicMaterial({
        color: accentColor,
        side: THREE.DoubleSide,
        transparent: true,
        opacity: 0.65,
      })
    );
    const beacon = new THREE.Mesh(beaconRingGeo, beaconMat);
    beacon.rotation.x = -Math.PI / 2;
    beacon.position.y = 0.004;
    root.add(beacon);

    const handle: TrapVisualHandle = {
      trapId: trap.id,
      type: trap.type,
      globalTile: trap.globalTile,
      root,
      beaconMat,
    };

    if (trap.type === 'spike_trap') {
      const base = new THREE.Mesh(plateGeo, ironMat);
      base.position.y = 0.018;
      base.receiveShadow = true;
      root.add(base);

      const rim = new THREE.Mesh(rimTorusGeo, crimsonMat);
      rim.rotation.x = Math.PI / 2;
      rim.position.y = 0.036;
      root.add(rim);

      for (const [sx, sz] of [
        [-0.27, -0.27],
        [0.27, -0.27],
        [-0.27, 0.27],
        [0.27, 0.27],
      ]) {
        const stud = new THREE.Mesh(studGeo, bronzeMat);
        stud.position.set(sx, 0.038, sz);
        root.add(stud);
      }

      const spikeCluster = new THREE.Group();
      const offsets: [number, number][] = [
        [0, 0],
        [-0.17, -0.17],
        [0.17, -0.17],
        [-0.17, 0.17],
        [0.17, 0.17],
      ];
      for (const [ox, oz] of offsets) {
        const sp = new THREE.Mesh(spikeGeo, steelMat);
        sp.position.set(ox, 0.12, oz);
        sp.castShadow = true;
        spikeCluster.add(sp);
      }
      spikeCluster.position.y = -0.06;
      root.add(spikeCluster);
      handle.spikeCluster = spikeCluster;
    } else if (trap.type === 'snare_trap') {
      const base = new THREE.Mesh(plateGeo, ironMat);
      base.position.y = 0.018;
      base.receiveShadow = true;
      root.add(base);

      const pad = new THREE.Mesh(padGeo, crimsonMat);
      pad.position.y = 0.038;
      root.add(pad);

      const makeJaw = (side: -1 | 1) => {
        const jaw = new THREE.Group();
        jaw.position.set(side * 0.18, 0.05, 0);
        const arc = new THREE.Mesh(jawArcGeo, steelMat);
        arc.rotation.x = Math.PI / 2;
        arc.rotation.z = side === -1 ? Math.PI * 0.57 : -Math.PI * 0.43;
        arc.position.x = -side * 0.18;
        jaw.add(arc);

        for (const tz of [-0.14, 0, 0.14]) {
          const tooth = new THREE.Mesh(jawToothGeo, steelMat);
          tooth.position.set(-side * 0.02, 0.055, tz);
          tooth.rotation.z = side * 0.35;
          jaw.add(tooth);
        }
        return jaw;
      };

      const jawLeft = makeJaw(-1);
      const jawRight = makeJaw(1);
      root.add(jawLeft, jawRight);
      handle.jawLeft = jawLeft;
      handle.jawRight = jawRight;
    } else if (trap.type === 'curse_mire') {
      const ring = new THREE.Mesh(stoneRingGeo, obsidianMat);
      ring.rotation.x = Math.PI / 2;
      ring.position.y = 0.032;
      root.add(ring);

      const mirePoolMat = trackMat(
        new THREE.MeshStandardMaterial({
          color: 0x581c87,
          emissive: 0x7e22ce,
          emissiveIntensity: 0.7,
          roughness: 0.25,
          metalness: 0.15,
        })
      );
      const pool = new THREE.Mesh(mireDiscGeo, mirePoolMat);
      pool.rotation.x = -Math.PI / 2;
      pool.position.y = 0.022;
      root.add(pool);

      const orbitGroup = new THREE.Group();
      for (let i = 0; i < 4; i++) {
        const a = (i / 4) * Math.PI * 2;
        const shard = new THREE.Mesh(crystalGeo, crystalMat);
        shard.position.set(Math.cos(a) * 0.34, 0.12, Math.sin(a) * 0.34);
        orbitGroup.add(shard);
      }
      root.add(orbitGroup);
      handle.orbitGroup = orbitGroup;
      handle.mirePoolMat = mirePoolMat;
    } else {
      // ambush_bomb (Ember Mine + compact corner powder keg so tile center stays clear for heroes)
      const base = new THREE.Mesh(plateGeo, ironMat);
      base.position.y = 0.018;
      base.receiveShadow = true;
      root.add(base);

      const rim = new THREE.Mesh(rimTorusGeo, bronzeMat);
      rim.rotation.x = Math.PI / 2;
      rim.position.y = 0.036;
      root.add(rim);

      const kegGroup = new THREE.Group();
      kegGroup.position.set(0.32, 0.13, -0.32);

      const barrel = new THREE.Mesh(kegGeo, woodMat);
      barrel.castShadow = true;
      kegGroup.add(barrel);

      const hoopTop = new THREE.Mesh(hoopGeo, ironMat);
      hoopTop.rotation.x = Math.PI / 2;
      hoopTop.position.y = 0.06;
      const hoopBot = new THREE.Mesh(hoopGeo, ironMat);
      hoopBot.rotation.x = Math.PI / 2;
      hoopBot.position.y = -0.06;
      kegGroup.add(hoopTop, hoopBot);

      const fuseMat = trackMat(
        new THREE.MeshStandardMaterial({
          color: 0xfb923c,
          emissive: 0xf97316,
          emissiveIntensity: 1.3,
          roughness: 0.3,
        })
      );
      const fuseMesh = new THREE.Mesh(fuseGeo, fuseMat);
      fuseMesh.position.set(0, 0.145, 0);
      kegGroup.add(fuseMesh);

      root.add(kegGroup);
      handle.fuseMesh = fuseMesh;
      handle.fuseMat = fuseMat;
    }

    group.add(root);
    visuals.set(trap.id, handle);
  }

  return {
    group,
    visuals,
    dispose: () => {
      geometries.forEach((g) => g.dispose());
      materials.forEach((m) => m.dispose());
    },
  };
}

/**
 * Animates armed idle motion and sprung cooldown states cleanly with zero allocations.
 */
export function updateBoardTrapsVisuals(
  visuals: Map<string, TrapVisualHandle>,
  traps: BoardTrapState[],
  elapsed: number,
  delta: number,
  reducedMotion: boolean
): void {
  const damp = reducedMotion ? 1 : 1 - Math.exp(-10 * delta);

  for (const trap of traps) {
    const vis = visuals.get(trap.id);
    if (!vis) continue;

    const armed = trap.cooldownTurnsRemaining === 0;
    vis.beaconMat.opacity = armed
      ? reducedMotion
        ? 0.65
        : 0.45 + Math.sin(elapsed * 3.5 + trap.globalTile) * 0.22
      : 0.16;

    if (vis.spikeCluster) {
      const targetY = armed
        ? reducedMotion
          ? -0.06
          : -0.06 + Math.sin(elapsed * 2.8 + trap.globalTile) * 0.016
        : 0.08;
      vis.spikeCluster.position.y = THREE.MathUtils.lerp(
        vis.spikeCluster.position.y,
        targetY,
        damp
      );
    }

    if (vis.jawLeft && vis.jawRight) {
      const targetRot = armed ? 0.04 : 0.85;
      vis.jawLeft.rotation.z = THREE.MathUtils.lerp(vis.jawLeft.rotation.z, -targetRot, damp);
      vis.jawRight.rotation.z = THREE.MathUtils.lerp(vis.jawRight.rotation.z, targetRot, damp);
    }

    if (vis.orbitGroup && vis.mirePoolMat) {
      if (armed && !reducedMotion) {
        vis.orbitGroup.rotation.y += delta * 1.45;
      }
      vis.orbitGroup.position.y = THREE.MathUtils.lerp(
        vis.orbitGroup.position.y,
        armed ? 0 : -0.07,
        damp
      );
      vis.mirePoolMat.emissiveIntensity = armed ? 0.72 : 0.15;
    }

    if (vis.fuseMesh && vis.fuseMat) {
      vis.fuseMesh.visible = armed;
      if (armed) {
        const pulse = reducedMotion ? 1 : 0.85 + Math.sin(elapsed * 9 + trap.globalTile) * 0.25;
        vis.fuseMesh.scale.setScalar(pulse);
        vis.fuseMat.emissiveIntensity = 1.25;
      }
    }
  }
}
