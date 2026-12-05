import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';

export interface StudioContext {
  renderer: THREE.WebGLRenderer;
  scene: THREE.Scene;
  camera: THREE.PerspectiveCamera;
  keyLight: THREE.DirectionalLight;
  hemiLight: THREE.HemisphereLight;
  rimLight: THREE.DirectionalLight;
  isSoftwareGl: boolean;
  maxAnisotropy: number;
  dispose: () => void;
}

export const HORIZON_COLOR = 0x0d1320;

export function detectSoftwareWebGL(): boolean {
  const probeCanvas = document.createElement('canvas');
  const gl = probeCanvas.getContext('webgl2') || probeCanvas.getContext('webgl');
  if (!gl) return true;
  const ext = gl.getExtension('WEBGL_debug_renderer_info');
  const param = ext ? ext.UNMASKED_RENDERER_WEBGL : gl.RENDERER;
  const gpu = String(gl.getParameter(param) ?? '');
  gl.getExtension('WEBGL_lose_context')?.loseContext();
  return /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(gpu);
}

export function createStudioContext(container: HTMLElement): StudioContext {
  const isSoftwareGl = detectSoftwareWebGL();
  const width = container.clientWidth || window.innerWidth;
  const height = container.clientHeight || window.innerHeight;

  const renderer = new THREE.WebGLRenderer({
    antialias: !isSoftwareGl,
    powerPreference: 'high-performance',
  });
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.1;
  renderer.setPixelRatio(isSoftwareGl ? 1 : Math.min(window.devicePixelRatio, 2));
  renderer.setSize(width, height);
  renderer.shadowMap.enabled = !isSoftwareGl;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;

  container.appendChild(renderer.domElement);

  const scene = new THREE.Scene();
  scene.background = new THREE.Color(HORIZON_COLOR);
  scene.fog = new THREE.FogExp2(HORIZON_COLOR, 0.022);

  // Studio PBR reflection environment
  const pmremGenerator = new THREE.PMREMGenerator(renderer);
  const envRT = pmremGenerator.fromScene(new RoomEnvironment(), 0.04);
  scene.environment = envRT.texture;
  pmremGenerator.dispose();

  const camera = new THREE.PerspectiveCamera(46, width / height, 0.1, 220);
  camera.position.set(5.6, 3.8, 7.2);

  // 3-point warm/cool studio lighting rig (1 shadow caster)
  const hemiLight = new THREE.HemisphereLight(0x9ec5ff, 0x1b2232, 0.72);
  hemiLight.position.set(0, 25, 0);
  scene.add(hemiLight);

  const keyLight = new THREE.DirectionalLight(0xfff0d8, 2.1);
  keyLight.position.set(7.5, 11.5, 6.5);
  keyLight.castShadow = !isSoftwareGl;
  keyLight.shadow.mapSize.set(2048, 2048);
  keyLight.shadow.camera.near = 1;
  keyLight.shadow.camera.far = 34;
  const d = 10;
  keyLight.shadow.camera.left = -d;
  keyLight.shadow.camera.right = d;
  keyLight.shadow.camera.top = d;
  keyLight.shadow.camera.bottom = -d;
  keyLight.shadow.bias = -0.0005;
  keyLight.shadow.normalBias = 0.02;
  scene.add(keyLight);

  const rimLight = new THREE.DirectionalLight(0x7cb8ff, 0.9);
  rimLight.position.set(-7, 5.5, -8);
  scene.add(rimLight);

  const maxAnisotropy = renderer.capabilities.getMaxAnisotropy();

  const dispose = () => {
    envRT.dispose();
    if (renderer.domElement.parentNode === container) {
      container.removeChild(renderer.domElement);
    }
    renderer.dispose();
  };

  return {
    renderer,
    scene,
    camera,
    keyLight,
    hemiLight,
    rimLight,
    isSoftwareGl,
    maxAnisotropy,
    dispose,
  };
}

export function scheduleAfterDraw(
  renderer: THREE.WebGLRenderer,
  cb: () => void,
  registerHandle: (id: number) => void,
): void {
  const gl = renderer.getContext() as WebGL2RenderingContext;
  if (!gl || typeof gl.fenceSync !== 'function') {
    registerHandle(window.setTimeout(cb, 80));
    return;
  }
  const sync = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
  gl.flush();
  const poll = () => {
    const state = sync ? gl.getSyncParameter(sync, gl.SYNC_STATUS) : gl.SIGNALED;
    if (state === gl.UNSIGNALED) {
      registerHandle(window.setTimeout(poll, 5));
    } else {
      if (sync) gl.deleteSync(sync);
      registerHandle(window.setTimeout(cb, 80));
    }
  };
  registerHandle(window.setTimeout(poll, 5));
}
