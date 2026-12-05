import * as THREE from 'three';
import { GLTFLoader, type GLTF } from 'three/addons/loaders/GLTFLoader.js';
import * as SkeletonUtils from 'three/addons/utils/SkeletonUtils.js';
import {
  ANIMATION_PACK_PATHS,
  CHARACTER_LIST,
  CHARACTER_REGISTRY,
  REQUIRED_RIG_BONES,
  WEAPON_PATHS,
} from './characterRegistry';
import type {
  AnimationPackReport,
  AssetCompatibilityReport,
  CharacterCompatibilityEntry,
  CharacterId,
  WeaponSpec,
} from '../types/game';

export interface LoadedCharacterInstance {
  characterId: CharacterId;
  root: THREE.Group;
  model: THREE.Object3D;
  mixer: THREE.AnimationMixer;
  actions: Map<string, THREE.AnimationAction>;
  currentActionName: string | null;
  bones: Map<string, THREE.Bone>;
  attachedWeapons: THREE.Object3D[];
}

class CharacterAssetLoaderService {
  private loader = new GLTFLoader();
  private gltfCache = new Map<string, Promise<GLTF>>();
  private clipsMap = new Map<string, THREE.AnimationClip>();
  private animationsLoadedPromise: Promise<void> | null = null;
  private packReports: AnimationPackReport[] = [];

  private loadGLTF(path: string): Promise<GLTF> {
    const existing = this.gltfCache.get(path);
    if (existing) return existing;

    const promise = new Promise<GLTF>((resolve, reject) => {
      this.loader.load(
        path,
        (gltf) => resolve(gltf),
        undefined,
        (err) => {
          this.gltfCache.delete(path);
          reject(err);
        }
      );
    });
    this.gltfCache.set(path, promise);
    return promise;
  }

  public async ensureAnimationsLoaded(): Promise<Map<string, THREE.AnimationClip>> {
    if (this.animationsLoadedPromise) {
      await this.animationsLoadedPromise;
      return this.clipsMap;
    }

    this.animationsLoadedPromise = (async () => {
      const packs = [
        { key: 'general', path: ANIMATION_PACK_PATHS.general },
        { key: 'movement', path: ANIMATION_PACK_PATHS.movement },
      ];
      const reports: AnimationPackReport[] = [];

      for (const pack of packs) {
        try {
          const exists = await this.checkFileExists(pack.path);
          const gltf = await this.loadGLTF(pack.path);
          const names: string[] = [];
          for (const clip of gltf.animations) {
            if (!this.clipsMap.has(clip.name)) {
              this.clipsMap.set(clip.name, clip);
            }
            names.push(clip.name);
          }
          reports.push({
            path: pack.path,
            fileExists: exists,
            loaded: true,
            clipNames: names,
          });
        } catch (err) {
          reports.push({
            path: pack.path,
            fileExists: false,
            loaded: false,
            clipNames: [],
            error: err instanceof Error ? err.message : String(err),
          });
        }
      }
      this.packReports = reports;
    })();

    await this.animationsLoadedPromise;
    return this.clipsMap;
  }

  public getAvailableClipNames(): string[] {
    return Array.from(this.clipsMap.keys()).sort();
  }

  public getAnimationClip(name: string): THREE.AnimationClip | undefined {
    return this.clipsMap.get(name);
  }

  public async checkFileExists(path: string): Promise<boolean> {
    try {
      const res = await fetch(path, { method: 'HEAD' });
      return res.ok;
    } catch {
      return false;
    }
  }

  public async loadWeaponModel(path: string): Promise<THREE.Object3D> {
    const gltf = await this.loadGLTF(path);
    const clone = gltf.scene.clone(true);
    clone.traverse((child) => {
      if ((child as THREE.Mesh).isMesh) {
        const mesh = child as THREE.Mesh;
        mesh.castShadow = true;
        mesh.receiveShadow = true;
      }
    });
    return clone;
  }

  public async loadSceneryModel(path: string): Promise<THREE.Object3D> {
    const gltf = await this.loadGLTF(path);
    const clone = gltf.scene.clone(true);
    clone.traverse((child) => {
      if ((child as THREE.Mesh).isMesh) {
        const mesh = child as THREE.Mesh;
        mesh.castShadow = true;
        mesh.receiveShadow = true;
      }
    });
    return clone;
  }

  private collectBones(root: THREE.Object3D): Map<string, THREE.Bone> {
    const bones = new Map<string, THREE.Bone>();
    root.traverse((obj) => {
      if ((obj as THREE.Bone).isBone || obj.type === 'Bone') {
        bones.set(obj.name, obj as THREE.Bone);
      }
      // Some GLTF handslot nodes are empty Object3D/Group or Bone nodes
      if (obj.name === 'handslot.r' || obj.name === 'handslot.l') {
        bones.set(obj.name, obj as THREE.Bone);
      }
    });
    return bones;
  }

  private async attachWeaponToCharacter(
    bones: Map<string, THREE.Bone>,
    weapon: WeaponSpec
  ): Promise<THREE.Object3D | null> {
    const slotNode = bones.get(weapon.slot);
    if (!slotNode) return null;

    const weaponObj = await this.loadWeaponModel(weapon.path);
    if (weapon.offset) {
      weaponObj.position.set(weapon.offset[0], weapon.offset[1], weapon.offset[2]);
    }
    if (weapon.rotation) {
      weaponObj.rotation.set(weapon.rotation[0], weapon.rotation[1], weapon.rotation[2]);
    }
    if (weapon.scale && weapon.scale !== 1) {
      weaponObj.scale.setScalar(weapon.scale);
    }
    slotNode.add(weaponObj);
    return weaponObj;
  }

  public async instantiateCharacter(
    characterId: CharacterId,
    options: { attachWeapons?: boolean; tintHex?: number } = {}
  ): Promise<LoadedCharacterInstance> {
    const spec = CHARACTER_REGISTRY[characterId];
    await this.ensureAnimationsLoaded();

    const gltf = await this.loadGLTF(spec.modelPath);
    const model = SkeletonUtils.clone(gltf.scene);

    const root = new THREE.Group();
    root.name = `character_${characterId}`;
    root.add(model);

    model.traverse((child) => {
      if ((child as THREE.Mesh).isMesh) {
        const mesh = child as THREE.Mesh;
        mesh.castShadow = true;
        mesh.receiveShadow = true;
        if (options.tintHex !== undefined && mesh.material) {
          // Subtle base ring / material env calibration without clobbering character texture
          const mat = mesh.material as THREE.MeshStandardMaterial;
          if (mat.map) {
            mat.map.colorSpace = THREE.SRGBColorSpace;
          }
        }
      }
    });

    const bones = this.collectBones(model);
    const attachedWeapons: THREE.Object3D[] = [];

    if (options.attachWeapons !== false) {
      try {
        const primary = await this.attachWeaponToCharacter(bones, spec.primaryWeapon);
        if (primary) attachedWeapons.push(primary);
        if (spec.secondaryWeapon) {
          const secondary = await this.attachWeaponToCharacter(bones, spec.secondaryWeapon);
          if (secondary) attachedWeapons.push(secondary);
        }
      } catch (err) {
        console.warn(`Weapon attachment warning for ${characterId}:`, err);
      }
    }

    const mixer = new THREE.AnimationMixer(model);
    const actions = new Map<string, THREE.AnimationAction>();

    for (const [clipName, clip] of this.clipsMap.entries()) {
      const action = mixer.clipAction(clip);
      actions.set(clipName, action);
    }

    const instance: LoadedCharacterInstance = {
      characterId,
      root,
      model,
      mixer,
      actions,
      currentActionName: null,
      bones,
      attachedWeapons,
    };

    this.playAnimation(instance, spec.idleAnimation, { loop: true, fadeDuration: 0 });
    return instance;
  }

  public playAnimation(
    instance: LoadedCharacterInstance,
    clipName: string,
    options: { loop?: boolean; fadeDuration?: number; timeScale?: number } = {}
  ): THREE.AnimationAction | null {
    const nextAction = instance.actions.get(clipName) || instance.actions.get('Idle_A');
    if (!nextAction) return null;

    const fade = options.fadeDuration ?? 0.2;
    const isLoop = options.loop ?? true;
    const prevName = instance.currentActionName;

    if (prevName === nextAction.getClip().name && nextAction.isRunning()) {
      return nextAction;
    }

    const prevAction = prevName ? instance.actions.get(prevName) : undefined;

    nextAction.reset();
    nextAction.enabled = true;
    nextAction.timeScale = options.timeScale ?? 1;
    nextAction.setLoop(isLoop ? THREE.LoopRepeat : THREE.LoopOnce, isLoop ? Infinity : 1);
    nextAction.clampWhenFinished = !isLoop;

    if (prevAction && prevAction !== nextAction && fade > 0) {
      nextAction.play();
      prevAction.crossFadeTo(nextAction, fade, false);
    } else {
      if (prevAction && prevAction !== nextAction) {
        prevAction.stop();
      }
      nextAction.fadeIn(fade).play();
    }

    instance.currentActionName = nextAction.getClip().name;
    return nextAction;
  }

  public async inspectAssetCompatibility(): Promise<AssetCompatibilityReport> {
    await this.ensureAnimationsLoaded();
    const characters: CharacterCompatibilityEntry[] = [];

    for (const spec of CHARACTER_LIST) {
      const fileExists = await this.checkFileExists(spec.modelPath);
      try {
        const gltf = await this.loadGLTF(spec.modelPath);
        const sceneClone = SkeletonUtils.clone(gltf.scene);

        let meshCount = 0;
        let skinnedMeshCount = 0;
        let hasTextures = false;
        const nodeNames = new Set<string>();

        sceneClone.traverse((child) => {
          if (child.name) nodeNames.add(child.name);
          if ((child as THREE.Mesh).isMesh) {
            meshCount++;
            const mesh = child as THREE.Mesh;
            if ((mesh as THREE.SkinnedMesh).isSkinnedMesh) {
              skinnedMeshCount++;
            }
            const mats = Array.isArray(mesh.material) ? mesh.material : [mesh.material];
            for (const m of mats) {
              if (m && (m as THREE.MeshStandardMaterial).map) {
                hasTextures = true;
              }
            }
          }
        });

        const bones = this.collectBones(sceneClone);
        const missingBones = REQUIRED_RIG_BONES.filter(
          (req) => !bones.has(req) && !nodeNames.has(req)
        );

        const box = new THREE.Box3().setFromObject(sceneClone);
        const size = new THREE.Vector3();
        box.getSize(size);

        // Verify animation track compatibility with skeleton nodes
        let compatibleClipsCount = 0;
        for (const clip of this.clipsMap.values()) {
          const allTracksMatch = clip.tracks.every((track) => {
            const targetNodeName = track.name.split('.')[0];
            return bones.has(targetNodeName) || nodeNames.has(targetNodeName);
          });
          if (allTracksMatch) compatibleClipsCount++;
        }

        let weaponLoaded = false;
        try {
          await this.loadWeaponModel(spec.primaryWeapon.path);
          if (spec.secondaryWeapon) {
            await this.loadWeaponModel(spec.secondaryWeapon.path);
          }
          weaponLoaded = true;
        } catch {
          weaponLoaded = false;
        }

        characters.push({
          id: spec.id,
          name: spec.name,
          modelPath: spec.modelPath,
          fileExists,
          loaded: true,
          meshCount,
          skinnedMeshCount,
          boneCount: bones.size,
          hasRequiredBones: missingBones.length === 0,
          missingBones,
          boundsSize: [
            Number(size.x.toFixed(2)),
            Number(size.y.toFixed(2)),
            Number(size.z.toFixed(2)),
          ],
          minY: Number(box.min.y.toFixed(3)),
          hasTextures,
          compatibleClipsCount,
          totalClipsCount: this.clipsMap.size,
          weaponLoaded,
        });
      } catch (err) {
        characters.push({
          id: spec.id,
          name: spec.name,
          modelPath: spec.modelPath,
          fileExists,
          loaded: false,
          meshCount: 0,
          skinnedMeshCount: 0,
          boneCount: 0,
          hasRequiredBones: false,
          missingBones: REQUIRED_RIG_BONES,
          boundsSize: [0, 0, 0],
          minY: 0,
          hasTextures: false,
          compatibleClipsCount: 0,
          totalClipsCount: this.clipsMap.size,
          weaponLoaded: false,
          error: err instanceof Error ? err.message : String(err),
        });
      }
    }

    const weaponsChecked = await Promise.all(
      Object.entries(WEAPON_PATHS).map(async ([name, path]) => {
        const exists = await this.checkFileExists(path);
        let loaded = false;
        try {
          await this.loadWeaponModel(path);
          loaded = true;
        } catch {
          loaded = false;
        }
        return { name, path, exists, loaded };
      })
    );

    const allAssetsValid =
      characters.every((c) => c.fileExists && c.loaded && c.hasRequiredBones && c.weaponLoaded) &&
      this.packReports.every((p) => p.fileExists && p.loaded && p.clipNames.length > 0) &&
      weaponsChecked.every((w) => w.exists && w.loaded);

    return {
      timestamp: new Date().toISOString(),
      allAssetsValid,
      characters,
      animationPacks: this.packReports,
      weaponsChecked,
    };
  }
}

export const characterAssetLoader = new CharacterAssetLoaderService();
