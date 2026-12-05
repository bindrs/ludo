import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { BOARD_WORLD_SPAN } from '../../engine/ludoBoard';

export type BoardCameraPreset = 'three_quarter' | 'top_down';

export class BoardCameraController {
  public readonly camera: THREE.PerspectiveCamera;
  public readonly controls: OrbitControls;

  private targetGoal = new THREE.Vector3(0, 0.25, 0);
  private positionGoal: THREE.Vector3 | null = null;
  private baseFitDistance = 24;
  private isMobile = false;

  constructor(
    domElement: HTMLElement,
    width: number,
    height: number,
    isSoftwareGl: boolean
  ) {
    const aspect = Math.max(0.4, width / Math.max(1, height));
    this.camera = new THREE.PerspectiveCamera(40, aspect, 0.2, 160);

    this.controls = new OrbitControls(this.camera, domElement);
    this.controls.enableDamping = !isSoftwareGl;
    this.controls.dampingFactor = 0.07;
    this.controls.target.copy(this.targetGoal);

    // Prevent camera from going underneath or inside the board
    this.controls.minPolarAngle = 0.08;
    this.controls.maxPolarAngle = Math.PI * 0.41;
    this.controls.enablePan = false;

    this.controls.addEventListener('start', () => {
      // Cancel scripted transition immediately so user interaction feels natural
      this.positionGoal = null;
    });

    this.updateViewportSize(width, height, true);
  }

  private computeFitDistance(width: number, height: number): number {
    const aspect = width / Math.max(1, height);
    const boardRadius = BOARD_WORLD_SPAN * 0.72; // covers full 15x15 corners + bezel
    const vFovRad = THREE.MathUtils.degToRad(this.camera.fov);
    const tanHalfV = Math.tan(vFovRad / 2);
    const tanHalfH = tanHalfV * aspect;
    const limitingTan = Math.min(tanHalfV, tanHalfH);
    return Math.max(19.5, (boardRadius / limitingTan) * 1.06);
  }

  public updateViewportSize(width: number, height: number, snap = false) {
    const safeW = Math.max(240, width);
    const safeH = Math.max(240, height);
    this.isMobile = safeW < 768;

    this.camera.aspect = safeW / safeH;
    this.camera.updateProjectionMatrix();

    this.baseFitDistance = this.computeFitDistance(safeW, safeH);
    this.controls.minDistance = Math.max(12, this.baseFitDistance * 0.52);
    this.controls.maxDistance = this.baseFitDistance * 1.48;
    this.controls.rotateSpeed = this.isMobile ? 0.55 : 0.8;
    this.controls.zoomSpeed = this.isMobile ? 0.7 : 0.9;

    if (snap) {
      this.applyPreset('three_quarter', true);
    }
  }

  public applyPreset(preset: BoardCameraPreset, immediate = false) {
    const dist = this.baseFitDistance;
    let goal: THREE.Vector3;

    if (preset === 'top_down') {
      goal = new THREE.Vector3(0, dist * 1.02, dist * 0.09);
    } else {
      // Elevated 3/4 board-game perspective showing all 4 territories cleanly
      goal = new THREE.Vector3(0, dist * 0.76, dist * 0.66);
    }

    if (immediate) {
      this.camera.position.copy(goal);
      this.controls.target.copy(this.targetGoal);
      this.controls.update();
      this.positionGoal = null;
    } else {
      this.positionGoal = goal;
    }
  }

  public adjustZoom(factor: number) {
    const offset = this.camera.position.clone().sub(this.controls.target);
    const currentDist = offset.length();
    const nextDist = THREE.MathUtils.clamp(
      currentDist * factor,
      this.controls.minDistance,
      this.controls.maxDistance
    );
    offset.setLength(nextDist);
    this.positionGoal = this.controls.target.clone().add(offset);
  }

  public update(delta: number): boolean {
    let moving = false;
    if (this.positionGoal) {
      const alpha = 1 - Math.exp(-7 * delta);
      this.camera.position.lerp(this.positionGoal, alpha);
      this.controls.target.lerp(this.targetGoal, alpha);
      if (this.camera.position.distanceTo(this.positionGoal) < 0.04) {
        this.camera.position.copy(this.positionGoal);
        this.positionGoal = null;
      } else {
        moving = true;
      }
    }
    this.controls.update();
    return moving;
  }

  public dispose() {
    this.controls.dispose();
  }
}
