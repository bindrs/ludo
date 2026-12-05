import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import {
  createStudioContext,
  scheduleAfterDraw,
  type StudioContext,
} from './renderer';
import {
  createPlaceholderHero,
  createProceduralStage,
  createRadialShadowTexture,
  type StageObjects,
} from './proceduralStage';
import { AssetRegistry, type StagedAsset } from './assetRegistry';
import { soundFX } from './audio';

export type GameMode = 'title' | 'playing' | 'paused';
export type CameraPreset = 'hero' | 'wide' | 'top' | 'low';

export interface EngineSnapshot {
  mode: GameMode;
  activeAssetName: string;
  activeAssetKind: string;
  clipNames: string[];
  activeClipIndex: number;
  isSoftwareGl: boolean;
}

const CAMERA_PRESETS: Record<
  CameraPreset,
  { pos: THREE.Vector3; target: THREE.Vector3 }
> = {
  hero: { pos: new THREE.Vector3(4.8, 3.0, 5.8), target: new THREE.Vector3(0, 1.05, 0) },
  wide: { pos: new THREE.Vector3(9.5, 6.2, 11.2), target: new THREE.Vector3(0, 0.9, 0) },
  top: { pos: new THREE.Vector3(0.01, 11.5, 4.2), target: new THREE.Vector3(0, 0.4, 0) },
  low: { pos: new THREE.Vector3(3.4, 1.05, 4.4), target: new THREE.Vector3(0, 1.15, 0) },
};

// Scratch math objects (zero allocations in RAF loop)
const _moveDir = new THREE.Vector3();
const _camForward = new THREE.Vector3();
const _camRight = new THREE.Vector3();
const _up = new THREE.Vector3(0, 1, 0);
const _targetFollowOffset = new THREE.Vector3();

export class GameStageController {
  private studio: StudioContext;
  private controls: OrbitControls;
  private stage: StageObjects;
  private placeholder: ReturnType<typeof createPlaceholderHero>;
  private actorContainer: THREE.Group;
  private contactShadow: THREE.Mesh;
  private contactShadowTex: THREE.CanvasTexture;

  readonly assets: AssetRegistry;

  private mode: GameMode = 'title';
  private activeModelRoot: THREE.Object3D | null = null;
  private mixer: THREE.AnimationMixer | null = null;
  private activeActions: THREE.AnimationAction[] = [];
  private activeClipIndex = 0;

  // Player kinematic state for Play mode
  private velocity = new THREE.Vector3();
  private grounded = true;
  private squashY = 1;
  private heldKeys = new Set<string>();
  private jumpBuffered = false;

  // Camera preset transition state
  private cameraPresetTransition: {
    pos: THREE.Vector3;
    target: THREE.Vector3;
  } | null = null;

  // Pooled landing dust particles
  private dustParticles: Array<{
    mesh: THREE.Mesh;
    vel: THREE.Vector3;
    life: number;
    maxLife: number;
  }> = [];
  private dustGeo: THREE.SphereGeometry;
  private dustMat: THREE.MeshBasicMaterial;

  private clock = new THREE.Clock();
  private frameHandle = 0;
  private isTimerHandle = false;
  private disposed = false;
  private onSnapshot: (snap: EngineSnapshot) => void;
  private activeAssetName = 'Aether Sentinel (Procedural)';
  private activeAssetKind = 'procedural';
  private activeClipNames: string[] = [];

  constructor(
    private container: HTMLElement,
    onSnapshot: (snap: EngineSnapshot) => void,
  ) {
    this.onSnapshot = onSnapshot;
    this.studio = createStudioContext(container);
    this.assets = new AssetRegistry(this.studio.renderer, this.studio.maxAnisotropy);

    this.controls = new OrbitControls(
      this.studio.camera,
      this.studio.renderer.domElement,
    );
    this.controls.enableDamping = !this.studio.isSoftwareGl;
    this.controls.dampingFactor = 0.06;
    this.controls.maxPolarAngle = Math.PI / 2 - 0.04;
    this.controls.minDistance = 2.2;
    this.controls.maxDistance = 28;
    this.controls.target.set(0, 1.05, 0);
    this.controls.addEventListener('start', () => {
      // Cancel preset transitions immediately if user drags camera
      this.cameraPresetTransition = null;
    });

    this.stage = createProceduralStage(
      this.studio.maxAnisotropy,
      this.studio.isSoftwareGl,
    );
    this.studio.scene.add(this.stage.stageGroup);

    this.actorContainer = new THREE.Group();
    this.actorContainer.name = 'ActorContainer';
    this.studio.scene.add(this.actorContainer);

    this.contactShadowTex = createRadialShadowTexture();
    const shadowGeo = new THREE.PlaneGeometry(2.6, 2.6);
    const shadowMat = new THREE.MeshBasicMaterial({
      map: this.contactShadowTex,
      transparent: true,
      depthWrite: false,
      opacity: 0.52,
    });
    this.contactShadow = new THREE.Mesh(shadowGeo, shadowMat);
    this.contactShadow.rotation.x = -Math.PI / 2;
    this.contactShadow.position.y = 0.008;
    this.actorContainer.add(this.contactShadow);

    this.placeholder = createPlaceholderHero(this.studio.isSoftwareGl);
    this.actorContainer.add(this.placeholder.group);
    this.activeModelRoot = this.placeholder.group;

    // Pooled landing dust particles
    this.dustGeo = new THREE.SphereGeometry(0.08, 8, 8);
    this.dustMat = new THREE.MeshBasicMaterial({
      color: 0x93c5fd,
      transparent: true,
      opacity: 0.65,
    });
    for (let i = 0; i < 12; i++) {
      const mesh = new THREE.Mesh(this.dustGeo, this.dustMat);
      mesh.visible = false;
      this.studio.scene.add(mesh);
      this.dustParticles.push({
        mesh,
        vel: new THREE.Vector3(),
        life: 0,
        maxLife: 0.45,
      });
    }

    if (!this.studio.isSoftwareGl) {
      this.studio.renderer.compile(this.studio.scene, this.studio.camera);
    }

    this.bindEvents();
    this.emitSnapshot();
    this.startLoop();
  }

  private bindEvents(): void {
    window.addEventListener('resize', this.handleResize);
    window.addEventListener('keydown', this.handleKeyDown);
    window.addEventListener('keyup', this.handleKeyUp);
    window.addEventListener('blur', this.handleBlur);
  }

  private handleResize = (): void => {
    if (this.disposed) return;
    const width = this.container.clientWidth || window.innerWidth;
    const height = this.container.clientHeight || window.innerHeight;
    this.studio.camera.aspect = width / height;
    this.studio.camera.updateProjectionMatrix();
    this.studio.renderer.setSize(width, height);
  };

  private handleKeyDown = (e: KeyboardEvent): void => {
    if (
      e.target instanceof HTMLInputElement ||
      e.target instanceof HTMLTextAreaElement
    ) {
      return;
    }

    if (e.code === 'Escape') {
      if (this.mode === 'playing') {
        this.setMode('paused');
      } else if (this.mode === 'paused') {
        this.setMode('playing');
      }
      return;
    }

    if (
      this.mode === 'title' &&
      (e.code === 'Enter' || e.code === 'Space')
    ) {
      e.preventDefault();
      this.setMode('playing');
      return;
    }

    if (!this.heldKeys.has(e.code)) {
      if (e.code === 'Space' && this.mode === 'playing') {
        e.preventDefault();
        this.jumpBuffered = true;
      }
    }
    this.heldKeys.add(e.code);
  };

  private handleKeyUp = (e: KeyboardEvent): void => {
    this.heldKeys.delete(e.code);
  };

  private handleBlur = (): void => {
    this.heldKeys.clear();
  };

  setMode(mode: GameMode): void {
    this.mode = mode;
    if (mode === 'title') {
      this.actorContainer.position.set(0, 0, 0);
      this.actorContainer.rotation.set(0, 0, 0);
      this.velocity.set(0, 0, 0);
      this.grounded = true;
      this.setCameraPreset('hero');
    } else if (mode === 'playing') {
      soundFX.playClick();
    }
    this.emitSnapshot();
  }

  setCameraPreset(preset: CameraPreset): void {
    const targetPreset = CAMERA_PRESETS[preset];
    this.cameraPresetTransition = {
      pos: targetPreset.pos.clone(),
      target: targetPreset.target.clone(),
    };
  }

  activateStagedAsset(asset: StagedAsset): void {
    if (asset.kind === 'model' && asset.object3d) {
      if (this.activeModelRoot && this.activeModelRoot !== this.placeholder.group) {
        this.actorContainer.remove(this.activeModelRoot);
      }
      this.placeholder.group.visible = false;

      this.mixer?.stopAllAction();
      this.mixer = null;
      this.activeActions = [];
      this.activeClipNames = [];
      this.activeClipIndex = 0;

      this.actorContainer.add(asset.object3d);
      this.activeModelRoot = asset.object3d;

      if (asset.animations && asset.animations.length > 0) {
        this.mixer = new THREE.AnimationMixer(asset.object3d);
        this.activeClipNames = asset.animations.map(
          (clip, i) => clip.name || `Clip ${i + 1}`,
        );
        this.activeActions = asset.animations.map((clip) =>
          this.mixer!.clipAction(clip),
        );
        this.activeActions[0]?.reset().play();
      }

      this.activeAssetName = asset.name;
      this.activeAssetKind = asset.extension.toUpperCase();
      soundFX.playAssetLoaded();
      this.emitSnapshot();
      return;
    }

    if (asset.kind === 'texture' && asset.texture) {
      const mat = this.stage.previewSurfaceMesh
        .material as THREE.MeshStandardMaterial;
      mat.map = asset.texture;
      mat.color.setHex(0xffffff);
      mat.needsUpdate = true;
      soundFX.playAssetLoaded();
      return;
    }

    if (asset.kind === 'environment' && asset.texture) {
      this.studio.scene.environment = asset.texture;
      soundFX.playAssetLoaded();
    }
  }

  restorePlaceholderHero(): void {
    if (this.activeModelRoot && this.activeModelRoot !== this.placeholder.group) {
      this.actorContainer.remove(this.activeModelRoot);
    }
    this.mixer?.stopAllAction();
    this.mixer = null;
    this.activeActions = [];
    this.activeClipNames = [];
    this.activeClipIndex = 0;

    this.placeholder.group.visible = true;
    this.activeModelRoot = this.placeholder.group;
    this.activeAssetName = 'Aether Sentinel (Procedural)';
    this.activeAssetKind = 'procedural';
    this.emitSnapshot();
  }

  selectAnimationClip(index: number): void {
    if (!this.mixer || index < 0 || index >= this.activeActions.length) return;
    this.activeActions.forEach((act, idx) => {
      if (idx === index) {
        act.reset().fadeIn(0.25).play();
      } else {
        act.fadeOut(0.2);
      }
    });
    this.activeClipIndex = index;
    this.emitSnapshot();
  }

  private spawnLandingDust(pos: THREE.Vector3): void {
    for (let i = 0; i < this.dustParticles.length; i++) {
      const p = this.dustParticles[i];
      const angle = (i / this.dustParticles.length) * Math.PI * 2;
      const speed = 1.8 + (i % 3) * 0.7;
      p.mesh.position.set(pos.x, Math.max(0.05, pos.y + 0.05), pos.z);
      p.vel.set(Math.cos(angle) * speed, 1.1 + (i % 2) * 0.4, Math.sin(angle) * speed);
      p.life = p.maxLife;
      p.mesh.visible = true;
      p.mesh.scale.setScalar(1);
    }
  }

  private emitSnapshot(): void {
    this.onSnapshot({
      mode: this.mode,
      activeAssetName: this.activeAssetName,
      activeAssetKind: this.activeAssetKind,
      clipNames: [...this.activeClipNames],
      activeClipIndex: this.activeClipIndex,
      isSoftwareGl: this.studio.isSoftwareGl,
    });
  }

  private startLoop(): void {
    this.clock.start();
    const tick = () => {
      if (this.disposed) return;

      const rawDt = this.clock.getDelta();
      const dt = Math.min(rawDt, 0.05);
      const elapsed = this.clock.elapsedTime;

      this.updateSimulation(dt, elapsed);
      this.studio.renderer.render(this.studio.scene, this.studio.camera);

      if (this.studio.isSoftwareGl) {
        this.isTimerHandle = true;
        scheduleAfterDraw(this.studio.renderer, tick, (id) => {
          this.frameHandle = id;
        });
      } else {
        this.isTimerHandle = false;
        this.frameHandle = requestAnimationFrame(tick);
      }
    };

    if (this.studio.isSoftwareGl) {
      this.isTimerHandle = true;
      this.frameHandle = window.setTimeout(tick, 16);
    } else {
      this.isTimerHandle = false;
      this.frameHandle = requestAnimationFrame(tick);
    }
  }

  private updateSimulation(dt: number, elapsed: number): void {
    // Animate procedural sentinel ring if visible
    if (this.placeholder.group.visible) {
      this.placeholder.ringMesh.rotation.z = elapsed * 0.85;
      if (this.mode === 'title') {
        this.placeholder.group.rotation.y = Math.sin(elapsed * 0.4) * 0.35;
      }
    }

    if (this.mixer && this.mode !== 'paused') {
      this.mixer.update(dt);
    }

    // Damped camera preset transitions
    if (this.cameraPresetTransition) {
      const k = 6.5;
      this.studio.camera.position.x = THREE.MathUtils.damp(
        this.studio.camera.position.x,
        this.cameraPresetTransition.pos.x,
        k,
        dt,
      );
      this.studio.camera.position.y = THREE.MathUtils.damp(
        this.studio.camera.position.y,
        this.cameraPresetTransition.pos.y,
        k,
        dt,
      );
      this.studio.camera.position.z = THREE.MathUtils.damp(
        this.studio.camera.position.z,
        this.cameraPresetTransition.pos.z,
        k,
        dt,
      );
      this.controls.target.x = THREE.MathUtils.damp(
        this.controls.target.x,
        this.cameraPresetTransition.target.x,
        k,
        dt,
      );
      this.controls.target.y = THREE.MathUtils.damp(
        this.controls.target.y,
        this.cameraPresetTransition.target.y,
        k,
        dt,
      );
      this.controls.target.z = THREE.MathUtils.damp(
        this.controls.target.z,
        this.cameraPresetTransition.target.z,
        k,
        dt,
      );

      if (
        this.studio.camera.position.distanceToSquared(
          this.cameraPresetTransition.pos,
        ) < 0.002 &&
        this.controls.target.distanceToSquared(
          this.cameraPresetTransition.target,
        ) < 0.002
      ) {
        this.cameraPresetTransition = null;
      }
    }

    // Active Play Mode kinematics
    if (this.mode === 'playing') {
      const forwardInput =
        (this.heldKeys.has('KeyW') || this.heldKeys.has('ArrowUp') ? 1 : 0) -
        (this.heldKeys.has('KeyS') || this.heldKeys.has('ArrowDown') ? 1 : 0);
      const rightInput =
        (this.heldKeys.has('KeyD') || this.heldKeys.has('ArrowRight') ? 1 : 0) -
        (this.heldKeys.has('KeyA') || this.heldKeys.has('ArrowLeft') ? 1 : 0);

      this.studio.camera.getWorldDirection(_camForward);
      _camForward.y = 0;
      if (_camForward.lengthSq() > 0.0001) _camForward.normalize();
      _camRight.crossVectors(_camForward, _up).normalize();

      _moveDir
        .set(0, 0, 0)
        .addScaledVector(_camForward, forwardInput)
        .addScaledVector(_camRight, rightInput);

      const sprint =
        this.heldKeys.has('ShiftLeft') || this.heldKeys.has('ShiftRight')
          ? 1.55
          : 1;
      const moveSpeed = 7.2 * sprint;

      if (_moveDir.lengthSq() > 0.001) {
        _moveDir.normalize();
        this.velocity.x = THREE.MathUtils.damp(
          this.velocity.x,
          _moveDir.x * moveSpeed,
          10,
          dt,
        );
        this.velocity.z = THREE.MathUtils.damp(
          this.velocity.z,
          _moveDir.z * moveSpeed,
          10,
          dt,
        );
        const targetYaw = Math.atan2(_moveDir.x, _moveDir.z);
        const diff =
          ((targetYaw - this.actorContainer.rotation.y + Math.PI * 3) %
            (Math.PI * 2)) -
          Math.PI;
        this.actorContainer.rotation.y += diff * (1 - Math.exp(-12 * dt));
      } else {
        this.velocity.x = THREE.MathUtils.damp(this.velocity.x, 0, 12, dt);
        this.velocity.z = THREE.MathUtils.damp(this.velocity.z, 0, 12, dt);
      }

      if (this.jumpBuffered) {
        this.jumpBuffered = false;
        if (this.grounded) {
          this.velocity.y = 7.6;
          this.grounded = false;
          this.squashY = 1.18;
          soundFX.playJump();
        }
      }

      // Gravity & floor collision (plinth center vs arena floor)
      this.velocity.y -= 20 * dt;
      this.actorContainer.position.addScaledVector(this.velocity, dt);

      const radialDist = Math.hypot(
        this.actorContainer.position.x,
        this.actorContainer.position.z,
      );
      const floorY = radialDist < 2.52 ? 0 : -0.22;

      if (this.actorContainer.position.y <= floorY) {
        if (!this.grounded && this.velocity.y < -2.5) {
          this.squashY = 0.82;
          soundFX.playLand();
          this.spawnLandingDust(this.actorContainer.position);
        }
        this.actorContainer.position.y = floorY;
        this.velocity.y = 0;
        this.grounded = true;
      }

      // Keep actor inside natural pylon ring boundary
      if (radialDist > 17.5) {
        const clampScale = 17.5 / radialDist;
        this.actorContainer.position.x *= clampScale;
        this.actorContainer.position.z *= clampScale;
      }

      // Squash & stretch recovery
      this.squashY = THREE.MathUtils.damp(this.squashY, 1, 14, dt);
      const invXZ = 1 / Math.sqrt(Math.max(0.5, this.squashY));
      if (this.activeModelRoot) {
        this.activeModelRoot.scale.set(invXZ, this.squashY, invXZ);
      }

      // Contact shadow tracks height above floor
      const airGap = Math.max(0, this.actorContainer.position.y - floorY);
      this.contactShadow.position.y = floorY - this.actorContainer.position.y + 0.008;
      const shadowScale = Math.max(0.45, 1 - airGap * 0.14);
      this.contactShadow.scale.setScalar(shadowScale);

      // Smooth follow target
      _targetFollowOffset.set(
        this.actorContainer.position.x,
        this.actorContainer.position.y + 1.05,
        this.actorContainer.position.z,
      );
      this.controls.target.lerp(_targetFollowOffset, 1 - Math.exp(-7 * dt));
    }

    // Update dust particles
    for (const p of this.dustParticles) {
      if (p.life <= 0) continue;
      p.life -= dt;
      if (p.life <= 0) {
        p.mesh.visible = false;
      } else {
        p.mesh.position.addScaledVector(p.vel, dt);
        p.vel.multiplyScalar(0.92);
        const s = (p.life / p.maxLife) * 1.1;
        p.mesh.scale.setScalar(s);
      }
    }

    this.controls.update();
  }

  dispose(): void {
    this.disposed = true;
    if (this.isTimerHandle) {
      window.clearTimeout(this.frameHandle);
    } else {
      cancelAnimationFrame(this.frameHandle);
    }
    window.removeEventListener('resize', this.handleResize);
    window.removeEventListener('keydown', this.handleKeyDown);
    window.removeEventListener('keyup', this.handleKeyUp);
    window.removeEventListener('blur', this.handleBlur);

    this.controls.dispose();
    this.stage.dispose();
    this.placeholder.dispose();
    this.assets.dispose();
    this.contactShadowTex.dispose();
    this.contactShadow.geometry.dispose();
    (this.contactShadow.material as THREE.Material).dispose();
    this.dustGeo.dispose();
    this.dustMat.dispose();
    this.studio.dispose();
  }
}
