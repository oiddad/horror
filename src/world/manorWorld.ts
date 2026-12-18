import * as THREE from 'three';
import { BoxCollider, FlickerLight, RoomZone, SpiritKey } from './manorTypes.js';

export type ManorViewMode = 'full' | 'cutaway';

/**
 * Spooky 1-story Haunted Manor (20m x 16m) designed for Quest VR performance:
 * - 6 interconnected rooms: Entry Foyer, Grand Hallway, Parlor, Dining Room, Library, Cellar Workshop
 * - Flickering wall sconces, warm fireplace glow, moonlight windows
 * - 5 collectible Spirit Keys to unlock the Front Exit Door
 * - Monster patrol waypoints weaving through the corridors & rooms
 * - Ceiling/roof group can be hidden for top-down floorplan inspection in the 3D Studio!
 */
export class ManorWorld {
  public readonly root = new THREE.Group();
  public readonly colliders: BoxCollider[] = [];
  public readonly keys: SpiritKey[] = [];
  public readonly patrolPoints: THREE.Vector3[] = [];
  public readonly spawnPosition = new THREE.Vector3(0, 0, 6.2);
  public readonly spawnYaw = 0; // Facing -Z down the Grand Hallway
  public readonly exitDoorPosition = new THREE.Vector3(0, 1.1, 7.65);

  private readonly ceilingGroup = new THREE.Group();
  private readonly flickerLights: FlickerLight[] = [];
  private readonly exitBeaconMat: THREE.MeshBasicMaterial;
  private readonly rooms: RoomZone[] = [
    { name: 'Entry Foyer', minX: -2.4, maxX: 2.4, minZ: 3.5, maxZ: 8.0 },
    { name: 'Grand Hallway', minX: -2.2, maxX: 2.2, minZ: -8.0, maxZ: 3.5 },
    { name: 'Haunted Parlor', minX: -10.0, maxX: -2.2, minZ: 0.2, maxZ: 8.0 },
    { name: 'Dusty Library', minX: -10.0, maxX: -2.2, minZ: -8.0, maxZ: 0.2 },
    { name: 'Banquet Dining Room', minX: 2.2, maxX: 10.0, minZ: 0.2, maxZ: 8.0 },
    { name: 'Storage Cellar', minX: 2.2, maxX: 10.0, minZ: -8.0, maxZ: 0.2 },
  ];

  // Shared materials (fast draw calls for Quest)
  private readonly floorMat = new THREE.MeshStandardMaterial({ color: 0x2a211b, roughness: 0.9, metalness: 0.05 });
  private readonly rugMat = new THREE.MeshStandardMaterial({ color: 0x561622, roughness: 0.95 });
  private readonly wallMat = new THREE.MeshStandardMaterial({ color: 0x2c2a35, roughness: 0.88 });
  private readonly wainscotMat = new THREE.MeshStandardMaterial({ color: 0x1d1715, roughness: 0.82 });
  private readonly ceilingMat = new THREE.MeshStandardMaterial({ color: 0x181720, roughness: 0.92 });
  private readonly woodMat = new THREE.MeshStandardMaterial({ color: 0x3b261a, roughness: 0.8 });
  private readonly darkWoodMat = new THREE.MeshStandardMaterial({ color: 0x241711, roughness: 0.85 });
  private readonly fabricMat = new THREE.MeshStandardMaterial({ color: 0x3f1d2b, roughness: 0.92 });
  private readonly metalMat = new THREE.MeshStandardMaterial({ color: 0x4b5563, roughness: 0.45, metalness: 0.65 });
  private readonly bookColors = [0x5c1a1b, 0x1b3b2f, 0x1e2c4a, 0x4a3519, 0x3a2042];

  constructor() {
    this.root.name = 'HauntedManor';
    this.exitBeaconMat = new THREE.MeshBasicMaterial({ color: 0xef4444 });

    this.buildShell();
    this.buildInteriorWalls();
    this.buildFurniture();
    this.buildSconces();
    this.buildSpiritKeys();
    this.setupPatrolPoints();

    this.root.add(this.ceilingGroup);
  }

  private addBox(
    parent: THREE.Object3D,
    x: number,
    y: number,
    z: number,
    w: number,
    h: number,
    d: number,
    mat: THREE.Material,
    collide = true,
    label?: string,
  ): THREE.Mesh {
    const mesh = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat);
    mesh.position.set(x, y, z);
    if (label) mesh.userData.partName = label;
    parent.add(mesh);

    if (collide) {
      this.colliders.push({
        minX: x - w / 2,
        maxX: x + w / 2,
        minY: y - h / 2,
        maxY: y + h / 2,
        minZ: z - d / 2,
        maxZ: z + d / 2,
      });
    }
    return mesh;
  }

  private buildShell(): void {
    const W = 20;
    const D = 16;
    const H = 3.6;
    const T = 0.28;

    // Floor slab
    this.addBox(this.root, 0, -0.1, 0, W, 0.2, D, this.floorMat, false, 'Wooden Floor');

    // Grand hallway red carpet runner
    this.addBox(this.root, 0, 0.008, -0.2, 1.8, 0.016, 13.6, this.rugMat, false, 'Hallway Runner Rug');

    // Outer perimeter walls
    this.addBox(this.root, 0, H / 2, -D / 2, W + T, H, T, this.wallMat, true, 'North Outer Wall');
    this.addBox(this.root, 0, H / 2, D / 2, W + T, H, T, this.wallMat, true, 'South Outer Wall');
    this.addBox(this.root, -W / 2, H / 2, 0, T, H, D, this.wallMat, true, 'West Outer Wall');
    this.addBox(this.root, W / 2, H / 2, 0, T, H, D, this.wallMat, true, 'East Outer Wall');

    // Dark wooden wainscoting trim around outer walls
    this.addBox(this.root, 0, 0.45, -D / 2 + 0.16, W - 0.3, 0.9, 0.05, this.wainscotMat, false);
    this.addBox(this.root, -W / 2 + 0.16, 0.45, 0, 0.05, 0.9, D - 0.3, this.wainscotMat, false);
    this.addBox(this.root, W / 2 - 0.16, 0.45, 0, 0.05, 0.9, D - 0.3, this.wainscotMat, false);

    // Locked Front Exit Door on South wall (behind spawn)
    this.addBox(this.root, 0, 1.25, D / 2 - 0.18, 1.7, 2.5, 0.12, this.darkWoodMat, false, 'Front Exit Door');
    // Lock indicator gem above door (red = locked, green = unlocked!)
    const beacon = new THREE.Mesh(new THREE.OctahedronGeometry(0.14, 0), this.exitBeaconMat);
    beacon.position.set(0, 2.75, D / 2 - 0.25);
    beacon.userData.partName = 'Exit Lock Gem';
    this.root.add(beacon);

    // Moonlit boarded windows on west & east walls
    const windowMat = new THREE.MeshBasicMaterial({ color: 0x3b527a });
    for (const z of [-4.2, 4.2]) {
      this.addBox(this.root, -W / 2 + 0.16, 1.9, z, 0.06, 1.5, 1.8, windowMat, false, 'Moonlit Window');
      this.addBox(this.root, -W / 2 + 0.21, 1.9, z, 0.05, 0.12, 1.95, this.darkWoodMat, false);
      this.addBox(this.root, -W / 2 + 0.21, 1.55, z, 0.05, 0.12, 1.95, this.darkWoodMat, false);

      this.addBox(this.root, W / 2 - 0.16, 1.9, z, 0.06, 1.5, 1.8, windowMat, false, 'Moonlit Window');
      this.addBox(this.root, W / 2 - 0.21, 1.9, z, 0.05, 0.12, 1.95, this.darkWoodMat, false);
      this.addBox(this.root, W / 2 - 0.21, 2.25, z, 0.05, 0.12, 1.95, this.darkWoodMat, false);
    }

    // Ceiling & exposed rafters (put in ceilingGroup so Inspector cutaway hides it!)
    this.addBox(this.ceilingGroup, 0, H + 0.1, 0, W + 0.4, 0.2, D + 0.4, this.ceilingMat, false, 'Ceiling');
    for (let z = -6; z <= 6; z += 3) {
      this.addBox(this.ceilingGroup, 0, H - 0.12, z, W - 0.4, 0.24, 0.24, this.darkWoodMat, false, 'Ceiling Beam');
    }
  }

  private buildInteriorWalls(): void {
    const H = 3.6;
    const T = 0.24;

    // West Hallway wall (x = -2.2), with two wide 2.0m doorways:
    // Door 1 into Parlor: z in [3.2, 5.2]
    // Door 2 into Library: z in [-5.2, -3.2]
    this.addBox(this.root, -2.2, H / 2, 6.6, T, H, 2.8, this.wallMat, true, 'West Hall Wall');
    this.addBox(this.root, -2.2, H / 2, 0.0, T, H, 6.4, this.wallMat, true, 'West Hall Wall');
    this.addBox(this.root, -2.2, H / 2, -6.6, T, H, 2.8, this.wallMat, true, 'West Hall Wall');
    // Door lintels
    this.addBox(this.root, -2.2, 3.05, 4.2, T, 1.1, 2.0, this.wallMat, false);
    this.addBox(this.root, -2.2, 3.05, -4.2, T, 1.1, 2.0, this.wallMat, false);

    // East Hallway wall (x = +2.2), with two wide 2.0m doorways:
    // Door 1 into Dining Room: z in [3.2, 5.2]
    // Door 2 into Cellar: z in [-5.2, -3.2]
    this.addBox(this.root, 2.2, H / 2, 6.6, T, H, 2.8, this.wallMat, true, 'East Hall Wall');
    this.addBox(this.root, 2.2, H / 2, 0.0, T, H, 6.4, this.wallMat, true, 'East Hall Wall');
    this.addBox(this.root, 2.2, H / 2, -6.6, T, H, 2.8, this.wallMat, true, 'East Hall Wall');
    this.addBox(this.root, 2.2, 3.05, 4.2, T, 1.1, 2.0, this.wallMat, false);
    this.addBox(this.root, 2.2, 3.05, -4.2, T, 1.1, 2.0, this.wallMat, false);

    // West Wing divider (Parlor <-> Library at z = 0.2) with doorway at x in [-7.2, -5.2]
    this.addBox(this.root, -8.6, H / 2, 0.2, 2.8, H, T, this.wallMat, true, 'Parlor-Library Wall');
    this.addBox(this.root, -3.7, H / 2, 0.2, 3.0, H, T, this.wallMat, true, 'Parlor-Library Wall');
    this.addBox(this.root, -6.2, 3.05, 0.2, 2.0, 1.1, T, this.wallMat, false);

    // East Wing divider (Dining <-> Cellar at z = 0.2) with doorway at x in [5.2, 7.2]
    this.addBox(this.root, 8.6, H / 2, 0.2, 2.8, H, T, this.wallMat, true, 'Dining-Cellar Wall');
    this.addBox(this.root, 3.7, H / 2, 0.2, 3.0, H, T, this.wallMat, true, 'Dining-Cellar Wall');
    this.addBox(this.root, 6.2, 3.05, 0.2, 2.0, 1.1, T, this.wallMat, false);
  }

  private buildFurniture(): void {
    // --- GRAND HALLWAY: Grandfather Clock at far North end + Creepy Portraits ---
    this.addBox(this.root, 0, 1.15, -7.45, 0.72, 2.3, 0.45, this.darkWoodMat, true, 'Grandfather Clock');
    const clockFace = new THREE.Mesh(
      new THREE.CircleGeometry(0.22, 16),
      new THREE.MeshStandardMaterial({ color: 0xd6cbb5, roughness: 0.7 }),
    );
    clockFace.position.set(0, 1.85, -7.21);
    this.root.add(clockFace);

    // Framed spooky portraits along hallway
    for (const z of [-1.2, 1.2]) {
      this.addBox(this.root, -2.05, 1.85, z, 0.06, 1.0, 0.78, this.darkWoodMat, false, 'Haunted Portrait');
      this.addBox(this.root, 2.05, 1.85, z, 0.06, 1.0, 0.78, this.darkWoodMat, false, 'Haunted Portrait');
    }

    // --- HAUNTED PARLOR (Front-Left): Fireplace, Sofa, Coffee Table ---
    this.addBox(this.root, -6.2, 0.9, 7.45, 2.4, 1.8, 0.8, this.wainscotMat, true, 'Parlor Fireplace');
    const emberMat = new THREE.MeshBasicMaterial({ color: 0xff5a1f });
    this.addBox(this.root, -6.2, 0.25, 7.15, 1.1, 0.35, 0.35, emberMat, false, 'Fireplace Embers');
    const fireLight = new THREE.PointLight(0xff6b2b, 2.2, 8.5, 1.8);
    fireLight.position.set(-6.2, 0.65, 6.7);
    this.root.add(fireLight);
    this.flickerLights.push({ light: fireLight, baseIntensity: 2.2, phase: 0.5 });

    // Parlor Sofa & Table
    this.addBox(this.root, -6.2, 0.38, 3.6, 2.3, 0.5, 0.9, this.fabricMat, true, 'Parlor Sofa');
    this.addBox(this.root, -6.2, 0.78, 3.25, 2.3, 0.55, 0.22, this.fabricMat, false);
    this.addBox(this.root, -6.2, 0.3, 5.1, 1.4, 0.45, 0.75, this.woodMat, true, 'Coffee Table');

    // --- DUSTY LIBRARY (Back-Left): Bookshelves & Study Desk ---
    const shelfPositions = [
      { x: -8.6, z: -7.45, rot: 0 },
      { x: -6.2, z: -7.45, rot: 0 },
      { x: -3.8, z: -7.45, rot: 0 },
    ];
    for (const sp of shelfPositions) {
      this.addBox(this.root, sp.x, 1.3, sp.z, 1.8, 2.6, 0.55, this.darkWoodMat, true, 'Library Bookshelf');
      // Colored book rows
      for (let row = 0; row < 4; row++) {
        const bookMat = new THREE.MeshStandardMaterial({
          color: this.bookColors[(row + Math.abs(Math.round(sp.x))) % this.bookColors.length],
          roughness: 0.85,
        });
        this.addBox(this.root, sp.x, 0.55 + row * 0.52, sp.z + 0.16, 1.5, 0.34, 0.22, bookMat, false);
      }
    }
    this.addBox(this.root, -6.2, 0.42, -3.8, 1.9, 0.84, 1.0, this.woodMat, true, 'Library Study Desk');

    // --- BANQUET DINING ROOM (Front-Right): Long Table & Chairs ---
    this.addBox(this.root, 6.2, 0.44, 4.1, 1.8, 0.88, 4.2, this.woodMat, true, 'Banquet Table');
    for (const dz of [-1.2, 0, 1.2]) {
      this.addBox(this.root, 4.95, 0.45, 4.1 + dz, 0.5, 0.9, 0.5, this.darkWoodMat, true, 'Dining Chair');
      this.addBox(this.root, 7.45, 0.45, 4.1 + dz, 0.5, 0.9, 0.5, this.darkWoodMat, true, 'Dining Chair');
    }

    // --- STORAGE CELLAR (Back-Right): Wooden Crates & Mystery Pedestal ---
    this.addBox(this.root, 8.7, 0.55, -6.7, 1.1, 1.1, 1.1, this.woodMat, true, 'Storage Crate');
    this.addBox(this.root, 8.5, 1.5, -6.6, 0.85, 0.85, 0.85, this.woodMat, false, 'Stacked Crate');
    this.addBox(this.root, 7.4, 0.45, -7.0, 0.9, 0.9, 0.9, this.woodMat, true, 'Storage Crate');
    this.addBox(this.root, 3.6, 0.55, -6.6, 1.1, 1.1, 1.1, this.woodMat, true, 'Storage Crate');

    // Eerie stone pedestal in center of cellar
    this.addBox(this.root, 6.1, 0.55, -3.9, 0.95, 1.1, 0.95, this.metalMat, true, 'Cellar Pedestal');
  }

  private buildSconces(): void {
    const bulbMat = new THREE.MeshBasicMaterial({ color: 0xffb347 });
    const sconceLocations: Array<[number, number, number]> = [
      [0, 2.35, 5.2], // Foyer
      [0, 2.35, -1.0], // Mid Hallway
      [-6.2, 2.35, -3.8], // Library
      [6.2, 2.35, 4.1], // Dining Room
      [6.1, 2.35, -3.9], // Cellar
    ];

    sconceLocations.forEach(([x, y, z], idx) => {
      const fixture = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.14, 0.24, 8), this.metalMat);
      fixture.position.set(x, y + 0.18, z);
      fixture.userData.partName = 'Lantern Fixture';
      this.ceilingGroup.add(fixture);

      const bulb = new THREE.Mesh(new THREE.SphereGeometry(0.08, 8, 8), bulbMat);
      bulb.position.set(x, y, z);
      this.ceilingGroup.add(bulb);

      const light = new THREE.PointLight(0xffaa55, 1.35, 11.5, 1.7);
      light.position.set(x, y - 0.1, z);
      this.root.add(light);
      this.flickerLights.push({ light, baseIntensity: 1.35, phase: idx * 1.7 });
    });
  }

  private buildSpiritKeys(): void {
    const keySpots: Array<{ id: string; roomName: string; pos: [number, number, number] }> = [
      { id: 'key-parlor', roomName: 'Haunted Parlor', pos: [-6.2, 0.95, 5.1] },
      { id: 'key-library', roomName: 'Dusty Library', pos: [-6.2, 1.18, -3.8] },
      { id: 'key-hall', roomName: 'Grand Hallway', pos: [0, 1.05, -6.3] },
      // Placed at the open north end of the Banquet Table so it's easily reachable without chairs blocking!
      { id: 'key-dining', roomName: 'Banquet Dining Room', pos: [6.2, 1.18, 2.35] },
      { id: 'key-cellar', roomName: 'Storage Cellar', pos: [6.1, 1.45, -3.9] },
    ];

    const keyMat = new THREE.MeshStandardMaterial({
      color: 0x38bdf8,
      emissive: 0x0ea5e9,
      emissiveIntensity: 0.9,
      roughness: 0.25,
      metalness: 0.6,
    });

    for (const spot of keySpots) {
      const g = new THREE.Group();
      g.position.set(spot.pos[0], spot.pos[1], spot.pos[2]);

      const bow = new THREE.Mesh(new THREE.TorusGeometry(0.11, 0.028, 8, 14), keyMat);
      bow.position.y = 0.14;
      g.add(bow);

      const shaft = new THREE.Mesh(new THREE.CylinderGeometry(0.022, 0.022, 0.26, 8), keyMat);
      shaft.position.y = -0.05;
      g.add(shaft);

      const tooth1 = new THREE.Mesh(new THREE.BoxGeometry(0.09, 0.03, 0.03), keyMat);
      tooth1.position.set(0.05, -0.14, 0);
      g.add(tooth1);

      const tooth2 = new THREE.Mesh(new THREE.BoxGeometry(0.07, 0.03, 0.03), keyMat);
      tooth2.position.set(0.04, -0.08, 0);
      g.add(tooth2);

      const glow = new THREE.PointLight(0x38bdf8, 0.9, 3.8, 2);
      g.add(glow);

      g.traverse((c) => {
        c.userData.partName = `Spirit Key (${spot.roomName})`;
      });
      this.root.add(g);

      this.keys.push({
        id: spot.id,
        roomName: spot.roomName,
        position: new THREE.Vector3(spot.pos[0], spot.pos[1], spot.pos[2]),
        mesh: g,
        collected: false,
      });
    }
  }

  private setupPatrolPoints(): void {
    // Starts far away in the Dusty Library (never right in front of the Entry Foyer!)
    // Loops through Library -> Parlor -> Hallway -> Dining -> Cellar -> Hallway
    this.patrolPoints.push(
      new THREE.Vector3(-6.2, 0, -5.2),
      new THREE.Vector3(-6.2, 0, -1.6),
      new THREE.Vector3(-6.2, 0, 1.8),
      new THREE.Vector3(-3.8, 0, 4.2),
      new THREE.Vector3(0, 0, 2.2),
      new THREE.Vector3(0, 0, -4.2),
      new THREE.Vector3(4.2, 0, -4.2),
      new THREE.Vector3(6.2, 0, -1.6),
      new THREE.Vector3(6.2, 0, 1.4),
      new THREE.Vector3(3.8, 0, 4.2),
      new THREE.Vector3(0, 0, 1.6),
      new THREE.Vector3(0, 0, -4.2),
      new THREE.Vector3(-4.2, 0, -4.2),
    );
  }

  public setViewMode(mode: ManorViewMode): void {
    this.ceilingGroup.visible = mode === 'full';
  }

  public setExitUnlocked(unlocked: boolean): void {
    this.exitBeaconMat.color.setHex(unlocked ? 0x22c55e : 0xef4444);
  }

  public resetKeys(): void {
    for (const key of this.keys) {
      key.collected = false;
      key.mesh.visible = true;
    }
    this.setExitUnlocked(false);
  }

  public getRoomNameAt(pos: THREE.Vector3): string {
    for (const r of this.rooms) {
      if (pos.x >= r.minX && pos.x <= r.maxX && pos.z >= r.minZ && pos.z <= r.maxZ) {
        return r.name;
      }
    }
    return 'Haunted Manor';
  }

  public update(elapsedTime: number): void {
    // Gentle eerie flicker on lanterns and fireplace
    for (const fl of this.flickerLights) {
      const wave =
        Math.sin(elapsedTime * 6.5 + fl.phase) * 0.08 +
        Math.sin(elapsedTime * 17.3 + fl.phase * 2.1) * 0.05;
      fl.light.intensity = fl.baseIntensity * (0.94 + wave);
    }

    // Float & spin uncollected Spirit Keys
    for (let i = 0; i < this.keys.length; i++) {
      const k = this.keys[i];
      if (k.collected) continue;
      k.mesh.rotation.y = elapsedTime * 1.6 + i;
      k.mesh.position.y = k.position.y + Math.sin(elapsedTime * 2.4 + i) * 0.08;
    }
  }
}
