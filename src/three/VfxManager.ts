import * as THREE from 'three';

interface ActiveParticle {
  mesh: THREE.Mesh;
  vel: THREE.Vector3;
  age: number;
  maxAge: number;
  gravity: number;
  scaleDecay: boolean;
}

interface ExpandingRing {
  mesh: THREE.Mesh;
  age: number;
  maxAge: number;
  startScale: number;
  endScale: number;
}

interface FlyingArrow {
  group: THREE.Group;
  start: THREE.Vector3;
  end: THREE.Vector3;
  age: number;
  duration: number;
  onArrive?: () => void;
}

export class VfxManager {
  private group = new THREE.Group();
  private particles: ActiveParticle[] = [];
  private rings: ExpandingRing[] = [];
  private arrows: FlyingArrow[] = [];

  private sphereGeo = new THREE.SphereGeometry(0.11, 8, 8);
  private boxGeo = new THREE.BoxGeometry(0.14, 0.14, 0.14);
  private ringGeo = new THREE.RingGeometry(0.45, 0.62, 32);

  public shakeIntensity = 0;

  constructor(scene: THREE.Scene) {
    this.group.name = 'vfx_layer';
    scene.add(this.group);
  }

  private spawnParticle(
    pos: THREE.Vector3,
    vel: THREE.Vector3,
    colorHex: number,
    maxAge = 0.65,
    size = 1,
    gravity = 4.5,
    isBox = false
  ) {
    const mat = new THREE.MeshBasicMaterial({
      color: colorHex,
      transparent: true,
      opacity: 0.95,
    });
    const mesh = new THREE.Mesh(isBox ? this.boxGeo : this.sphereGeo, mat);
    mesh.position.copy(pos);
    mesh.scale.setScalar(size);
    this.group.add(mesh);
    this.particles.push({
      mesh,
      vel,
      age: 0,
      maxAge,
      gravity,
      scaleDecay: true,
    });
  }

  private spawnRing(
    pos: THREE.Vector3,
    colorHex: number,
    startScale = 0.4,
    endScale = 2.6,
    maxAge = 0.55
  ) {
    const mat = new THREE.MeshBasicMaterial({
      color: colorHex,
      side: THREE.DoubleSide,
      transparent: true,
      opacity: 0.95,
    });
    const mesh = new THREE.Mesh(this.ringGeo, mat);
    mesh.rotation.x = -Math.PI / 2;
    mesh.position.set(pos.x, pos.y + 0.08, pos.z);
    mesh.scale.setScalar(startScale);
    this.group.add(mesh);
    this.rings.push({ mesh, age: 0, maxAge, startScale, endScale });
  }

  public playRoyalShieldActivate(pos: THREE.Vector3) {
    this.spawnRing(pos, 0x38bdf8, 0.5, 2.2, 0.6);
    this.spawnRing(pos, 0xfbbf24, 0.3, 1.8, 0.5);
    for (let i = 0; i < 16; i++) {
      const a = (i / 16) * Math.PI * 2;
      this.spawnParticle(
        new THREE.Vector3(pos.x + Math.cos(a) * 0.5, pos.y + 0.3, pos.z + Math.sin(a) * 0.5),
        new THREE.Vector3(Math.cos(a) * 1.1, 2.2 + Math.random() * 1.2, Math.sin(a) * 1.1),
        i % 2 === 0 ? 0x60a5fa : 0xfcd34d,
        0.7,
        0.8,
        2.5
      );
    }
  }

  public playShieldBlockImpact(pos: THREE.Vector3) {
    this.shakeIntensity = Math.max(this.shakeIntensity, 0.14);
    this.spawnRing(pos, 0xfbbf24, 0.6, 3.0, 0.45);
    this.spawnRing(pos, 0x38bdf8, 0.4, 2.4, 0.5);
    for (let i = 0; i < 22; i++) {
      const a = Math.random() * Math.PI * 2;
      const spd = 2.0 + Math.random() * 2.8;
      this.spawnParticle(
        new THREE.Vector3(pos.x, pos.y + 0.8, pos.z),
        new THREE.Vector3(Math.cos(a) * spd, 1.5 + Math.random() * 2.5, Math.sin(a) * spd),
        i % 2 === 0 ? 0xfbbf24 : 0xe0f2fe,
        0.55,
        0.95,
        6.5
      );
    }
  }

  public playMagicTeleport(fromPos: THREE.Vector3, toPos: THREE.Vector3) {
    this.spawnRing(fromPos, 0xa855f7, 0.4, 2.3, 0.55);
    this.spawnRing(toPos, 0xc084fc, 0.5, 2.7, 0.65);

    // Trail along arc
    for (let i = 0; i <= 14; i++) {
      const t = i / 14;
      const p = new THREE.Vector3().lerpVectors(fromPos, toPos, t);
      p.y += Math.sin(t * Math.PI) * 1.5 + 0.4;
      this.spawnParticle(
        p,
        new THREE.Vector3((Math.random() - 0.5) * 0.6, 0.7 + Math.random(), (Math.random() - 0.5) * 0.6),
        i % 2 === 0 ? 0xa855f7 : 0x38bdf8,
        0.75,
        0.9,
        1.2
      );
    }

    // Smoke & landing burst
    for (let i = 0; i < 18; i++) {
      const a = Math.random() * Math.PI * 2;
      this.spawnParticle(
        new THREE.Vector3(toPos.x, toPos.y + 0.5, toPos.z),
        new THREE.Vector3(Math.cos(a) * 2.1, 1.2 + Math.random() * 2.0, Math.sin(a) * 2.1),
        0xd8b4fe,
        0.65,
        1.1,
        3.5
      );
    }
  }

  public playTargetMarkArrow(fromPos: THREE.Vector3, toPos: THREE.Vector3) {
    const arrowGroup = new THREE.Group();
    const shaft = new THREE.Mesh(
      new THREE.CylinderGeometry(0.035, 0.035, 0.9, 8),
      new THREE.MeshBasicMaterial({ color: 0xfbbf24 })
    );
    shaft.rotation.x = Math.PI / 2;
    const tip = new THREE.Mesh(
      new THREE.ConeGeometry(0.09, 0.24, 8),
      new THREE.MeshBasicMaterial({ color: 0xfef08a })
    );
    tip.rotation.x = Math.PI / 2;
    tip.position.z = 0.52;
    arrowGroup.add(shaft, tip);

    const start = fromPos.clone().add(new THREE.Vector3(0, 1.1, 0));
    const end = toPos.clone().add(new THREE.Vector3(0, 0.9, 0));
    arrowGroup.position.copy(start);
    this.group.add(arrowGroup);

    this.arrows.push({
      group: arrowGroup,
      start,
      end,
      age: 0,
      duration: 0.42,
      onArrive: () => {
        this.spawnRing(toPos, 0xfbbf24, 0.4, 2.2, 0.55);
        for (let i = 0; i < 14; i++) {
          const a = (i / 14) * Math.PI * 2;
          this.spawnParticle(
            new THREE.Vector3(toPos.x, toPos.y + 0.8, toPos.z),
            new THREE.Vector3(Math.cos(a) * 1.8, 1.5, Math.sin(a) * 1.8),
            0xfacc15,
            0.55,
            0.75,
            4
          );
        }
      },
    });
  }

  public playGroundSmash(centerPos: THREE.Vector3, targetPos: THREE.Vector3) {
    this.shakeIntensity = 0.28;
    this.spawnRing(centerPos, 0xef4444, 0.5, 3.6, 0.6);
    this.spawnRing(targetPos, 0xf59e0b, 0.4, 2.4, 0.55);

    // Dust & stone debris
    for (let i = 0; i < 26; i++) {
      const a = Math.random() * Math.PI * 2;
      const spd = 1.6 + Math.random() * 3.0;
      const isRock = i % 3 === 0;
      this.spawnParticle(
        new THREE.Vector3(centerPos.x, centerPos.y + 0.2, centerPos.z),
        new THREE.Vector3(Math.cos(a) * spd, 2.2 + Math.random() * 2.8, Math.sin(a) * spd),
        isRock ? 0x78716c : 0xd6d3d1,
        0.75,
        isRock ? 1.15 : 1.35,
        9.0,
        isRock
      );
    }
  }

  public playShadowEscape(pos: THREE.Vector3) {
    this.spawnRing(pos, 0xec4899, 0.4, 2.1, 0.55);
    for (let i = 0; i < 20; i++) {
      const a = Math.random() * Math.PI * 2;
      this.spawnParticle(
        new THREE.Vector3(pos.x + (Math.random() - 0.5) * 0.4, pos.y + 0.4, pos.z + (Math.random() - 0.5) * 0.4),
        new THREE.Vector3(Math.cos(a) * 1.3, 1.2 + Math.random() * 1.6, Math.sin(a) * 1.3),
        i % 2 === 0 ? 0x3b0764 : 0xd946ef,
        0.75,
        1.25,
        1.5
      );
    }
  }

  public playCaptureBurst(pos: THREE.Vector3, colorHex = 0xef4444) {
    this.shakeIntensity = Math.max(this.shakeIntensity, 0.16);
    this.spawnRing(pos, colorHex, 0.4, 2.6, 0.5);
    for (let i = 0; i < 20; i++) {
      const a = Math.random() * Math.PI * 2;
      const spd = 1.5 + Math.random() * 2.5;
      this.spawnParticle(
        new THREE.Vector3(pos.x, pos.y + 0.7, pos.z),
        new THREE.Vector3(Math.cos(a) * spd, 2.2 + Math.random() * 2.0, Math.sin(a) * spd),
        colorHex,
        0.65,
        0.95,
        6.0
      );
    }
  }

  public playDiceTrick(pos: THREE.Vector3) {
    this.spawnRing(pos, 0xf59e0b, 0.5, 2.4, 0.5);
    for (let i = 0; i < 16; i++) {
      const a = (i / 16) * Math.PI * 2;
      this.spawnParticle(
        new THREE.Vector3(pos.x, pos.y + 0.8, pos.z),
        new THREE.Vector3(Math.cos(a) * 1.6, 2.0 + Math.random(), Math.sin(a) * 1.6),
        i % 2 === 0 ? 0xfbbf24 : 0xa855f7,
        0.6,
        0.85,
        3.0
      );
    }
  }

  public playTrapTrigger(
    pos: THREE.Vector3,
    trapType: 'spike_trap' | 'snare_trap' | 'curse_mire' | 'ambush_bomb'
  ) {
    const colorMap = {
      spike_trap: 0xef4444,
      snare_trap: 0xf59e0b,
      curse_mire: 0xa855f7,
      ambush_bomb: 0xf97316,
    };
    const primary = colorMap[trapType];
    this.shakeIntensity = Math.max(this.shakeIntensity, trapType === 'ambush_bomb' ? 0.26 : 0.18);
    this.spawnRing(pos, primary, 0.35, 2.8, 0.55);
    this.spawnRing(pos, 0xfef08a, 0.25, 2.0, 0.4);

    const count = trapType === 'ambush_bomb' ? 24 : 16;
    for (let i = 0; i < count; i++) {
      const a = (i / count) * Math.PI * 2 + Math.random() * 0.25;
      const spd = 1.6 + Math.random() * 2.6;
      const isDebris = trapType === 'spike_trap' || trapType === 'ambush_bomb';
      this.spawnParticle(
        new THREE.Vector3(pos.x, pos.y + 0.35, pos.z),
        new THREE.Vector3(Math.cos(a) * spd, 2.0 + Math.random() * 2.4, Math.sin(a) * spd),
        i % 3 === 0 ? 0xfef08a : primary,
        0.65,
        trapType === 'ambush_bomb' ? 1.15 : 0.85,
        trapType === 'curse_mire' ? 2.4 : 7.5,
        isDebris && i % 2 === 0
      );
    }
  }

  public playVictoryCelebration(pos: THREE.Vector3, accentHex = 0xfbbf24) {
    this.spawnRing(pos, 0xfbbf24, 0.8, 4.6, 0.9);
    this.spawnRing(pos, accentHex, 0.5, 3.8, 0.8);
    for (let i = 0; i < 36; i++) {
      const a = (i / 36) * Math.PI * 2 + Math.random() * 0.2;
      const spd = 1.8 + Math.random() * 2.8;
      this.spawnParticle(
        new THREE.Vector3(pos.x, pos.y + 0.8, pos.z),
        new THREE.Vector3(Math.cos(a) * spd, 3.4 + Math.random() * 3.0, Math.sin(a) * spd),
        i % 3 === 0 ? 0xfef08a : i % 3 === 1 ? 0xf59e0b : accentHex,
        1.15,
        1.05,
        4.2,
        i % 4 === 0
      );
    }
  }

  public update(delta: number) {
    if (this.shakeIntensity > 0) {
      this.shakeIntensity = Math.max(0, this.shakeIntensity - delta * 0.9);
    }

    for (let i = this.particles.length - 1; i >= 0; i--) {
      const p = this.particles[i];
      p.age += delta;
      if (p.age >= p.maxAge) {
        this.group.remove(p.mesh);
        (p.mesh.material as THREE.Material).dispose();
        this.particles.splice(i, 1);
        continue;
      }
      p.vel.y -= p.gravity * delta;
      p.mesh.position.addScaledVector(p.vel, delta);
      const t = p.age / p.maxAge;
      const mat = p.mesh.material as THREE.MeshBasicMaterial;
      mat.opacity = 1 - t;
      if (p.scaleDecay) {
        p.mesh.scale.setScalar(Math.max(0.05, 1 - t * 0.8));
      }
    }

    for (let i = this.rings.length - 1; i >= 0; i--) {
      const r = this.rings[i];
      r.age += delta;
      if (r.age >= r.maxAge) {
        this.group.remove(r.mesh);
        (r.mesh.material as THREE.Material).dispose();
        this.rings.splice(i, 1);
        continue;
      }
      const t = r.age / r.maxAge;
      const s = THREE.MathUtils.lerp(r.startScale, r.endScale, 1 - Math.pow(1 - t, 2));
      r.mesh.scale.setScalar(s);
      (r.mesh.material as THREE.MeshBasicMaterial).opacity = 1 - t;
    }

    for (let i = this.arrows.length - 1; i >= 0; i--) {
      const a = this.arrows[i];
      a.age += delta;
      const t = Math.min(1, a.age / a.duration);
      const pos = new THREE.Vector3().lerpVectors(a.start, a.end, t);
      pos.y += Math.sin(t * Math.PI) * 1.9;
      const nextT = Math.min(1, t + 0.05);
      const lookPos = new THREE.Vector3().lerpVectors(a.start, a.end, nextT);
      lookPos.y += Math.sin(nextT * Math.PI) * 1.9;

      a.group.position.copy(pos);
      a.group.lookAt(lookPos);

      if (t >= 1) {
        a.onArrive?.();
        this.group.remove(a.group);
        this.arrows.splice(i, 1);
      }
    }
  }

  public dispose() {
    this.sphereGeo.dispose();
    this.boxGeo.dispose();
    this.ringGeo.dispose();
  }
}
