import * as THREE from 'three';

/**
 * High-powered handheld horror flashlight with:
 * - Strong focused main SpotLight beam that lights up entire hallways & rooms
 * - Wide soft spill SpotLight + gentle forward bounce PointLight so whole areas illuminate naturally
 * - Volumetric dust cone & proximity flicker when the monster gets close
 * Works on both Desktop and Meta Quest VR (attached to right controller).
 */
export class FlashlightModel {
  public readonly root = new THREE.Group();
  public readonly spotLight: THREE.SpotLight;
  public readonly spillLight: THREE.SpotLight;
  public readonly bounceLight: THREE.PointLight;
  public readonly target = new THREE.Object3D();

  private readonly lensMat: THREE.MeshBasicMaterial;
  private readonly beamMat: THREE.MeshBasicMaterial;
  private isOn = true;
  private flickerTimer = 0;

  private readonly baseMainIntensity = 42;
  private readonly baseSpillIntensity = 16;
  private readonly baseBounceIntensity = 3.2;

  constructor() {
    this.root.name = 'Flashlight';

    const bodyMat = new THREE.MeshStandardMaterial({
      color: 0x262b36,
      roughness: 0.42,
      metalness: 0.65,
    });
    const gripMat = new THREE.MeshStandardMaterial({
      color: 0x151820,
      roughness: 0.88,
      metalness: 0.1,
    });
    const accentMat = new THREE.MeshStandardMaterial({
      color: 0xd97706,
      roughness: 0.4,
      metalness: 0.4,
    });

    // Handle aligned along -Z (pointing forward)
    const handle = new THREE.Mesh(new THREE.CylinderGeometry(0.022, 0.024, 0.18, 12), gripMat);
    handle.rotation.x = Math.PI / 2;
    handle.position.z = 0.04;
    handle.userData.partName = 'Flashlight Handle';
    this.root.add(handle);

    const head = new THREE.Mesh(new THREE.CylinderGeometry(0.036, 0.024, 0.075, 14), bodyMat);
    head.rotation.x = Math.PI / 2;
    head.position.z = -0.075;
    head.userData.partName = 'Flashlight Bezel';
    this.root.add(head);

    const ring = new THREE.Mesh(new THREE.TorusGeometry(0.035, 0.004, 8, 16), accentMat);
    ring.position.z = -0.105;
    ring.userData.partName = 'Flashlight Bezel';
    this.root.add(ring);

    const powerBtn = new THREE.Mesh(new THREE.BoxGeometry(0.012, 0.008, 0.024), accentMat);
    powerBtn.position.set(0, 0.024, -0.01);
    powerBtn.userData.partName = 'Power Switch';
    this.root.add(powerBtn);

    this.lensMat = new THREE.MeshBasicMaterial({ color: 0xfff8dc });
    const lens = new THREE.Mesh(new THREE.CircleGeometry(0.031, 14), this.lensMat);
    lens.position.z = -0.114;
    lens.rotation.y = Math.PI;
    lens.userData.partName = 'Flashlight Lens';
    this.root.add(lens);

    // Subtle translucent volumetric dust cone
    this.beamMat = new THREE.MeshBasicMaterial({
      color: 0xfff4d2,
      transparent: true,
      opacity: 0.055,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      side: THREE.DoubleSide,
    });
    const beamCone = new THREE.Mesh(new THREE.ConeGeometry(1.55, 6.2, 18, 1, true), this.beamMat);
    beamCone.rotation.x = Math.PI / 2;
    beamCone.position.z = -3.22;
    beamCone.raycast = () => {}; // Don't block inspector raycasts
    this.root.add(beamCone);

    this.target.position.set(0, 0, -6);

    // 1. Primary bright beam — reaches far down hallways and lights up distant walls/monster
    this.spotLight = new THREE.SpotLight(
      0xfff6e0,
      this.baseMainIntensity,
      28,
      Math.PI / 3.4,
      0.62,
      1.1,
    );
    this.spotLight.position.set(0, 0, -0.11);
    this.spotLight.target = this.target;

    // 2. Wide soft spill cone — lights up the wider area around where you aim
    this.spillLight = new THREE.SpotLight(
      0xffecc8,
      this.baseSpillIntensity,
      16,
      Math.PI / 2.05,
      0.92,
      1.15,
    );
    this.spillLight.position.set(0, 0, -0.11);
    this.spillLight.target = this.target;

    // 3. Soft forward indirect bounce — illuminates nearby walls/floor when entering a dark room
    this.bounceLight = new THREE.PointLight(0xffe8c2, this.baseBounceIntensity, 8.5, 1.25);
    this.bounceLight.position.set(0, 0, -1.35);

    this.root.add(this.spotLight, this.spillLight, this.bounceLight, this.target);
  }

  public setOn(on: boolean): void {
    this.isOn = on;
    this.applyIntensity(1);
  }

  public toggle(): boolean {
    this.setOn(!this.isOn);
    return this.isOn;
  }

  public getIsOn(): boolean {
    return this.isOn;
  }

  /**
   * Flickers the flashlight slightly when the scary monster gets very close!
   */
  public update(dt: number, monsterProximity01: number): void {
    if (!this.isOn) return;
    if (monsterProximity01 <= 0.18) {
      this.applyIntensity(1);
      return;
    }
    this.flickerTimer -= dt;
    if (this.flickerTimer <= 0) {
      this.flickerTimer = 0.05 + Math.random() * 0.13;
      const dipChance = monsterProximity01 * 0.6;
      const mult = Math.random() < dipChance ? 0.22 + Math.random() * 0.48 : 1;
      this.applyIntensity(mult);
    }
  }

  private applyIntensity(mult: number): void {
    const active = this.isOn ? mult : 0;
    this.spotLight.intensity = this.baseMainIntensity * active;
    this.spillLight.intensity = this.baseSpillIntensity * active;
    this.bounceLight.intensity = this.baseBounceIntensity * active;
    this.lensMat.color.setHex(this.isOn ? 0xfff8dc : 0x333333);
    this.beamMat.opacity = 0.055 * active;
  }
}
