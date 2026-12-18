import * as THREE from 'three';
import { MonsterAnimMode, ScaryMonsterModel } from '../models/scaryMonster.js';
import { ManorWorld } from '../world/manorWorld.js';

export interface MonsterUpdateResult {
  distanceToPlayer: number;
  proximity01: number; // 0 (far) -> 1 (very close)
  isStalking: boolean;
  caughtPlayer: boolean;
}

/**
 * Simple, readable horror patrol & stalking AI:
 * - Patrols smoothly between waypoints in the Haunted Manor so you catch glimpses of it.
 * - When the player gets within detection range, it turns and stalks toward you!
 * - Supports "Observe Mode" (peaceful) so you and your daughter can walk right up
 *   to the monster in VR and inspect it without getting reset!
 */
export class MonsterAI {
  public readonly model: ScaryMonsterModel;
  public observeMode = false;

  private waypointIndex = 0;
  private pauseTimer = 0;
  private scareCooldown = 0;
  private lungeTimer = 0;
  private currentYaw = 0;

  private readonly tmpDir = new THREE.Vector3();

  constructor(model: ScaryMonsterModel) {
    this.model = model;
  }

  public resetToPatrolStart(world: ManorWorld): void {
    // Pick a patrol point far away from the player's Entry Foyer spawn (never right in front of you!)
    this.waypointIndex = 0;
    this.pauseTimer = 1.0;
    this.lungeTimer = 0;
    this.scareCooldown = 3.0;
    const start = world.patrolPoints[0] ?? new THREE.Vector3(-6.2, 0, -5.2);
    this.model.root.position.copy(start);
    this.currentYaw = 0;
    this.model.root.rotation.y = 0;
  }

  public update(dt: number, playerPos: THREE.Vector3, world: ManorWorld): MonsterUpdateResult {
    if (this.scareCooldown > 0) this.scareCooldown = Math.max(0, this.scareCooldown - dt);

    const pos = this.model.root.position;
    const dxToPlayer = playerPos.x - pos.x;
    const dzToPlayer = playerPos.z - pos.z;
    const distanceToPlayer = Math.hypot(dxToPlayer, dzToPlayer);
    const proximity01 = THREE.MathUtils.clamp(1 - (distanceToPlayer - 1.5) / 8.5, 0, 1);

    let animMode: MonsterAnimMode = 'idle';
    let moveSpeed = 0;
    let isStalking = false;
    let caughtPlayer = false;

    if (this.lungeTimer > 0) {
      this.lungeTimer = Math.max(0, this.lungeTimer - dt);
      animMode = 'lunge';
      this.facePoint(playerPos.x, playerPos.z, dt * 8);
      this.model.update(dt, animMode, 0);
      return { distanceToPlayer, proximity01, isStalking: true, caughtPlayer: false };
    }

    // In Observe Mode, the monster stands and slowly turns to look at you so you can inspect it in VR
    if (this.observeMode) {
      this.facePoint(playerPos.x, playerPos.z, dt * 2.5);
      this.model.update(dt, 'idle', 0);
      return { distanceToPlayer, proximity01: proximity01 * 0.25, isStalking: false, caughtPlayer: false };
    }

    // Detect player within 6.2m (unless scare cooldown is active)
    const detectRange = 6.2;
    if (distanceToPlayer < detectRange && this.scareCooldown <= 0) {
      isStalking = true;

      if (distanceToPlayer < 1.25) {
        caughtPlayer = true;
        this.lungeTimer = 1.1;
        this.scareCooldown = 3.5;
        animMode = 'lunge';
      } else {
        // Stalk steadily toward the player (slower than player's sprint so you can always escape!)
        moveSpeed = 1.85;
        this.tmpDir.set(dxToPlayer, 0, dzToPlayer).normalize();
        pos.x += this.tmpDir.x * moveSpeed * dt;
        pos.z += this.tmpDir.z * moveSpeed * dt;
        this.resolveWallPush(pos, world);
        this.facePoint(playerPos.x, playerPos.z, dt * 5.5);
        animMode = 'stalk';
      }
    } else if (world.patrolPoints.length > 0) {
      // Patrol along waypoints
      if (this.pauseTimer > 0) {
        this.pauseTimer -= dt;
        animMode = 'idle';
      } else {
        const target = world.patrolPoints[this.waypointIndex];
        const dx = target.x - pos.x;
        const dz = target.z - pos.z;
        const dist = Math.hypot(dx, dz);

        if (dist < 0.35) {
          this.waypointIndex = (this.waypointIndex + 1) % world.patrolPoints.length;
          this.pauseTimer = 0.6 + Math.random() * 1.1;
          animMode = 'idle';
        } else {
          moveSpeed = 1.35;
          pos.x += (dx / dist) * moveSpeed * dt;
          pos.z += (dz / dist) * moveSpeed * dt;
          this.facePoint(target.x, target.z, dt * 4.2);
          animMode = 'stalk';
        }
      }
    }

    this.model.update(dt, animMode, moveSpeed);
    return { distanceToPlayer, proximity01, isStalking, caughtPlayer };
  }

  private facePoint(tx: number, tz: number, lerpFactor: number): void {
    const pos = this.model.root.position;
    const desiredYaw = Math.atan2(tx - pos.x, tz - pos.z);
    let diff = desiredYaw - this.currentYaw;
    while (diff > Math.PI) diff -= Math.PI * 2;
    while (diff < -Math.PI) diff += Math.PI * 2;
    this.currentYaw += diff * Math.min(1, lerpFactor);
    this.model.root.rotation.y = this.currentYaw;
  }

  private resolveWallPush(pos: THREE.Vector3, world: ManorWorld): void {
    const R = 0.4;
    for (const box of world.colliders) {
      if (box.maxY < 0.2) continue;
      const cx = THREE.MathUtils.clamp(pos.x, box.minX, box.maxX);
      const cz = THREE.MathUtils.clamp(pos.z, box.minZ, box.maxZ);
      const dx = pos.x - cx;
      const dz = pos.z - cz;
      const distSq = dx * dx + dz * dz;
      if (distSq < R * R && distSq > 0.00001) {
        const dist = Math.sqrt(distSq);
        const overlap = R - dist;
        pos.x += (dx / dist) * overlap;
        pos.z += (dz / dist) * overlap;
      }
    }
  }
}
