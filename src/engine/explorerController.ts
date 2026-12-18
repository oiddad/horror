import * as THREE from 'three';
import { PLAYER_EYE_HEIGHT, PLAYER_RADIUS } from '../config/horrorConfig.js';
import { ManorWorld } from '../world/manorWorld.js';

export interface ExplorerInputState {
  moveX: number; // -1..1
  moveZ: number; // -1..1 (forward negative)
  turnYaw: number; // -1..1 (left positive)
  sprint: boolean;
  toggleFlashlightPressed: boolean;
}

/**
 * First-person VR (Meta Quest) & Desktop Explorer controller.
 * - Left thumbstick / WASD: smooth walking in gaze direction with wall-sliding collision.
 * - Right thumbstick / Mouse drag or Q/E: comfortable yaw turning.
 * - Grip / Shift: Sprint.
 * - Trigger / F: Toggle flashlight.
 */
export class ExplorerController {
  public readonly rig = new THREE.Group();
  public headingYaw = 0;
  public currentSpeed = 0;

  private keys = new Set<string>();
  private desktopActive = false;
  private isDraggingLook = false;
  private lastMouseX = 0;
  private lastMouseY = 0;
  private pendingMouseYaw = 0;
  private desktopPitch = 0;

  private prevTriggerBtn = false;
  private pendingFlashlightKey = false;

  private readonly tmpForward = new THREE.Vector3();
  private readonly tmpRight = new THREE.Vector3();
  private readonly tmpMove = new THREE.Vector3();
  private readonly tmpCamQuat = new THREE.Quaternion();
  private readonly tmpEuler = new THREE.Euler(0, 0, 0, 'YXZ');

  constructor() {
    this.bindDesktopEvents();
  }

  public resetToSpawn(pos: THREE.Vector3, yaw: number): void {
    this.rig.position.set(pos.x, 0, pos.z);
    this.headingYaw = yaw;
    this.rig.rotation.set(0, yaw, 0);
    this.desktopPitch = 0;
    this.currentSpeed = 0;
  }

  public setDesktopActive(active: boolean): void {
    this.desktopActive = active;
    if (!active) {
      this.isDraggingLook = false;
      this.pendingMouseYaw = 0;
    }
  }

  public getDesktopPitch(): number {
    return this.desktopPitch;
  }

  public pulseHaptics(
    renderer: THREE.WebGLRenderer,
    hand: 'left' | 'right' | 'both',
    intensity: number,
    durationMs: number,
  ): void {
    const session = renderer.xr.getSession();
    if (!session) return;
    for (const source of session.inputSources) {
      if (hand !== 'both' && source.handedness !== hand) continue;
      const gp = source.gamepad as Gamepad & {
        hapticActuators?: Array<{ pulse?: (value: number, duration: number) => Promise<boolean> }>;
      };
      const actuator = gp?.hapticActuators?.[0];
      if (actuator && typeof actuator.pulse === 'function') {
        void actuator.pulse(THREE.MathUtils.clamp(intensity, 0, 1), durationMs);
      }
    }
  }

  public readInputs(renderer: THREE.WebGLRenderer): ExplorerInputState {
    if (renderer.xr.isPresenting) {
      return this.readVRInputs(renderer);
    }
    return this.readDesktopInputs();
  }

  public updateMovement(
    dt: number,
    input: ExplorerInputState,
    world: ManorWorld,
    camera: THREE.Camera,
    inVR: boolean,
  ): number {
    // 1. Comfortable yaw turn
    const turnSpeed = 1.95;
    this.headingYaw += input.turnYaw * turnSpeed * dt + this.pendingMouseYaw;
    this.pendingMouseYaw = 0;
    this.rig.rotation.y = this.headingYaw;

    // 2. Horizontal movement basis from VR headset gaze or desktop heading
    let lookYaw = this.headingYaw;
    if (inVR) {
      camera.getWorldQuaternion(this.tmpCamQuat);
      this.tmpEuler.setFromQuaternion(this.tmpCamQuat, 'YXZ');
      lookYaw = this.tmpEuler.y;
    }

    this.tmpForward.set(-Math.sin(lookYaw), 0, -Math.cos(lookYaw));
    this.tmpRight.set(Math.cos(lookYaw), 0, -Math.sin(lookYaw));

    this.tmpMove
      .set(0, 0, 0)
      .addScaledVector(this.tmpForward, -input.moveZ)
      .addScaledVector(this.tmpRight, input.moveX);

    const mag = Math.min(1, this.tmpMove.length());
    if (mag > 0.01) {
      this.tmpMove.normalize();
    }

    const speed = (input.sprint ? 4.4 : 2.55) * mag;
    this.currentSpeed = speed;

    const pos = this.rig.position;
    pos.x += this.tmpMove.x * speed * dt;
    pos.z += this.tmpMove.z * speed * dt;

    // 3. Resolve horizontal circle-vs-AABB collisions against manor walls & furniture
    const R = PLAYER_RADIUS;
    for (let pass = 0; pass < 2; pass++) {
      for (const box of world.colliders) {
        if (box.maxY < 0.1 || box.minY > PLAYER_EYE_HEIGHT) continue;
        const cx = THREE.MathUtils.clamp(pos.x, box.minX, box.maxX);
        const cz = THREE.MathUtils.clamp(pos.z, box.minZ, box.maxZ);
        const dx = pos.x - cx;
        const dz = pos.z - cz;
        const distSq = dx * dx + dz * dz;

        if (distSq < R * R) {
          const dist = Math.sqrt(distSq);
          if (dist > 0.0001) {
            const overlap = R - dist;
            pos.x += (dx / dist) * overlap;
            pos.z += (dz / dist) * overlap;
          } else {
            const penL = Math.abs(pos.x - box.minX);
            const penR = Math.abs(box.maxX - pos.x);
            const penB = Math.abs(pos.z - box.minZ);
            const penF = Math.abs(box.maxZ - pos.z);
            const minPen = Math.min(penL, penR, penB, penF);
            if (minPen === penL) pos.x = box.minX - R;
            else if (minPen === penR) pos.x = box.maxX + R;
            else if (minPen === penB) pos.z = box.minZ - R;
            else pos.z = box.maxZ + R;
          }
        }
      }
    }

    // Clamp safely inside outer manor footprint
    pos.x = THREE.MathUtils.clamp(pos.x, -9.6, 9.6);
    pos.z = THREE.MathUtils.clamp(pos.z, -7.6, 7.6);
    pos.y = 0;

    return speed;
  }

  private readVRInputs(renderer: THREE.WebGLRenderer): ExplorerInputState {
    let moveX = 0;
    let moveZ = 0;
    let turnYaw = 0;
    let sprint = false;
    let triggerHeld = false;

    const session = renderer.xr.getSession();
    if (session) {
      for (const source of session.inputSources) {
        const gp = source.gamepad;
        if (!gp) continue;

        const axX = Math.abs(gp.axes[2] ?? 0) > 0.12 ? (gp.axes[2] ?? 0) : (gp.axes[0] ?? 0);
        const axY = Math.abs(gp.axes[3] ?? 0) > 0.12 ? (gp.axes[3] ?? 0) : (gp.axes[1] ?? 0);

        if (source.handedness === 'left') {
          moveX = Math.abs(axX) > 0.14 ? axX : 0;
          moveZ = Math.abs(axY) > 0.14 ? axY : 0;
          if (gp.buttons[1]?.pressed || gp.buttons[3]?.pressed) sprint = true;
        } else if (source.handedness === 'right') {
          turnYaw = Math.abs(axX) > 0.16 ? -axX : 0;
          if (gp.buttons[0]?.pressed) triggerHeld = true;
          if (gp.buttons[1]?.pressed) sprint = true;
        }
      }
    }

    const toggleFlashlightPressed = triggerHeld && !this.prevTriggerBtn;
    this.prevTriggerBtn = triggerHeld;

    return { moveX, moveZ, turnYaw, sprint, toggleFlashlightPressed };
  }

  private readDesktopInputs(): ExplorerInputState {
    if (!this.desktopActive) {
      this.pendingFlashlightKey = false;
      return { moveX: 0, moveZ: 0, turnYaw: 0, sprint: false, toggleFlashlightPressed: false };
    }

    let moveX = 0;
    let moveZ = 0;
    let turnYaw = 0;

    if (this.keys.has('KeyW') || this.keys.has('ArrowUp')) moveZ -= 1;
    if (this.keys.has('KeyS') || this.keys.has('ArrowDown')) moveZ += 1;
    if (this.keys.has('KeyA') || this.keys.has('ArrowLeft')) moveX -= 1;
    if (this.keys.has('KeyD') || this.keys.has('ArrowRight')) moveX += 1;
    if (this.keys.has('KeyQ')) turnYaw += 1;
    if (this.keys.has('KeyE')) turnYaw -= 1;

    const sprint = this.keys.has('ShiftLeft') || this.keys.has('ShiftRight');
    const toggleFlashlightPressed = this.pendingFlashlightKey;
    this.pendingFlashlightKey = false;

    return { moveX, moveZ, turnYaw, sprint, toggleFlashlightPressed };
  }

  private bindDesktopEvents(): void {
    window.addEventListener('keydown', (e) => {
      this.keys.add(e.code);
      if (e.code === 'KeyF' && !e.repeat && this.desktopActive) {
        this.pendingFlashlightKey = true;
      }
    });

    window.addEventListener('keyup', (e) => {
      this.keys.delete(e.code);
    });

    window.addEventListener('blur', () => {
      this.keys.clear();
      this.isDraggingLook = false;
    });

    window.addEventListener('mousedown', (e) => {
      if (!this.desktopActive) return;
      if ((e.target as HTMLElement)?.closest('#launch-panel, button, a')) return;
      this.isDraggingLook = true;
      this.lastMouseX = e.clientX;
      this.lastMouseY = e.clientY;
    });

    window.addEventListener('mousemove', (e) => {
      if (!this.desktopActive || !this.isDraggingLook) return;
      const dx = e.clientX - this.lastMouseX;
      const dy = e.clientY - this.lastMouseY;
      this.lastMouseX = e.clientX;
      this.lastMouseY = e.clientY;
      this.pendingMouseYaw -= dx * 0.0045;
      this.desktopPitch = THREE.MathUtils.clamp(this.desktopPitch - dy * 0.0038, -0.85, 0.85);
    });

    window.addEventListener('mouseup', () => {
      this.isDraggingLook = false;
    });
  }
}
