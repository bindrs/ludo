import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { OBJLoader } from 'three/addons/loaders/OBJLoader.js';
import { RGBELoader } from 'three/addons/loaders/RGBELoader.js';
import { EXRLoader } from 'three/addons/loaders/EXRLoader.js';

export type AssetKind = 'model' | 'texture' | 'environment' | 'audio';

export interface StagedAsset {
  id: string;
  name: string;
  extension: string;
  kind: AssetKind;
  sizeBytes: number;
  url: string;
  object3d?: THREE.Group;
  animations?: THREE.AnimationClip[];
  texture?: THREE.Texture;
  audioBufferUrl?: string;
}

const _box = new THREE.Box3();
const _size = new THREE.Vector3();
const _center = new THREE.Vector3();

export function classifyAssetExtension(filename: string): {
  ext: string;
  kind: AssetKind | null;
} {
  const ext = filename.split('.').pop()?.toLowerCase() ?? '';
  if (ext === 'glb' || ext === 'gltf' || ext === 'obj') {
    return { ext, kind: 'model' };
  }
  if (ext === 'png' || ext === 'jpg' || ext === 'jpeg' || ext === 'webp') {
    return { ext, kind: 'texture' };
  }
  if (ext === 'hdr' || ext === 'exr') {
    return { ext, kind: 'environment' };
  }
  if (ext === 'mp3' || ext === 'wav' || ext === 'ogg') {
    return { ext, kind: 'audio' };
  }
  return { ext, kind: null };
}

export function normalizeModelToGround(
  root: THREE.Object3D,
  targetSize = 2.2,
): THREE.Group {
  const wrapper = new THREE.Group();
  wrapper.name = 'NormalizedAssetRoot';

  root.traverse((child) => {
    if ((child as THREE.Mesh).isMesh) {
      const mesh = child as THREE.Mesh;
      mesh.castShadow = true;
      mesh.receiveShadow = true;
    }
  });

  root.updateMatrixWorld(true);
  _box.setFromObject(root);
  _box.getSize(_size);
  _box.getCenter(_center);

  const maxDim = Math.max(_size.x, _size.y, _size.z, 0.0001);
  const scale = targetSize / maxDim;

  root.scale.multiplyScalar(scale);
  root.updateMatrixWorld(true);

  _box.setFromObject(root);
  _box.getCenter(_center);

  // Center on X/Z and place bottom-center flush at Y = 0
  root.position.x -= _center.x;
  root.position.z -= _center.z;
  root.position.y -= _box.min.y;

  wrapper.add(root);
  return wrapper;
}

export function disposeObject3D(root: THREE.Object3D): void {
  root.traverse((child) => {
    if ((child as THREE.Mesh).isMesh) {
      const mesh = child as THREE.Mesh;
      mesh.geometry?.dispose();
      const materials = Array.isArray(mesh.material) ? mesh.material : [mesh.material];
      for (const mat of materials) {
        if (!mat) continue;
        for (const key of Object.keys(mat)) {
          const val = (mat as unknown as Record<string, unknown>)[key];
          if (val && typeof val === 'object' && 'isTexture' in val) {
            (val as THREE.Texture).dispose();
          }
        }
        mat.dispose();
      }
    }
  });
}

export class AssetRegistry {
  private gltfLoader = new GLTFLoader();
  private objLoader = new OBJLoader();
  private textureLoader = new THREE.TextureLoader();
  private rgbeLoader = new RGBELoader();
  private exrLoader = new EXRLoader();
  private assets = new Map<string, StagedAsset>();
  private maxAnisotropy: number;
  private renderer: THREE.WebGLRenderer;

  constructor(renderer: THREE.WebGLRenderer, maxAnisotropy: number) {
    this.renderer = renderer;
    this.maxAnisotropy = maxAnisotropy;
  }

  async loadFromFile(file: File): Promise<StagedAsset> {
    const { ext, kind } = classifyAssetExtension(file.name);
    if (!kind) {
      throw new Error(`Unsupported asset format: .${ext || 'unknown'}`);
    }

    const url = URL.createObjectURL(file);
    const id = `${file.name}-${file.size}-${Date.now()}`;

    try {
      const staged = await this.loadByKind({
        id,
        name: file.name,
        extension: ext,
        kind,
        sizeBytes: file.size,
        url,
      });
      this.assets.set(id, staged);
      return staged;
    } catch (err) {
      URL.revokeObjectURL(url);
      throw err;
    }
  }

  async loadFromUrl(
    name: string,
    url: string,
  ): Promise<StagedAsset> {
    const { ext, kind } = classifyAssetExtension(name);
    if (!kind) {
      throw new Error(`Unsupported asset format: .${ext || 'unknown'}`);
    }
    const id = `url-${name}-${Date.now()}`;
    const staged = await this.loadByKind({
      id,
      name,
      extension: ext,
      kind,
      sizeBytes: 0,
      url,
    });
    this.assets.set(id, staged);
    return staged;
  }

  private async loadByKind(base: StagedAsset): Promise<StagedAsset> {
    if (base.kind === 'model') {
      if (base.extension === 'obj') {
        const obj = await this.objLoader.loadAsync(base.url);
        obj.traverse((child) => {
          if ((child as THREE.Mesh).isMesh) {
            const mesh = child as THREE.Mesh;
            if (!mesh.material) {
              mesh.material = new THREE.MeshStandardMaterial({
                color: 0xd0d7e2,
                roughness: 0.45,
                metalness: 0.15,
              });
            }
          }
        });
        base.object3d = normalizeModelToGround(obj);
        base.animations = [];
        return base;
      }

      const gltf = await this.gltfLoader.loadAsync(base.url);
      base.object3d = normalizeModelToGround(gltf.scene);
      base.animations = gltf.animations ?? [];
      return base;
    }

    if (base.kind === 'texture') {
      const texture = await this.textureLoader.loadAsync(base.url);
      texture.colorSpace = THREE.SRGBColorSpace;
      texture.anisotropy = this.maxAnisotropy;
      texture.needsUpdate = true;
      base.texture = texture;
      return base;
    }

    if (base.kind === 'environment') {
      const raw =
        base.extension === 'exr'
          ? await this.exrLoader.loadAsync(base.url)
          : await this.rgbeLoader.loadAsync(base.url);
      raw.mapping = THREE.EquirectangularReflectionMapping;
      const pmrem = new THREE.PMREMGenerator(this.renderer);
      pmrem.compileEquirectangularShader();
      const env = pmrem.fromEquirectangular(raw).texture;
      raw.dispose();
      pmrem.dispose();
      base.texture = env;
      return base;
    }

    base.audioBufferUrl = base.url;
    return base;
  }

  getAll(): StagedAsset[] {
    return Array.from(this.assets.values());
  }

  get(id: string): StagedAsset | undefined {
    return this.assets.get(id);
  }

  remove(id: string): void {
    const asset = this.assets.get(id);
    if (!asset) return;
    if (asset.object3d) disposeObject3D(asset.object3d);
    if (asset.texture) asset.texture.dispose();
    if (asset.url.startsWith('blob:')) {
      URL.revokeObjectURL(asset.url);
    }
    this.assets.delete(id);
  }

  dispose(): void {
    for (const id of this.assets.keys()) {
      this.remove(id);
    }
  }
}
