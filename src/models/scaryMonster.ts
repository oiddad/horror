import * as THREE from 'three';
import { MonsterVariant } from '../config/horrorConfig.js';

export type MonsterAnimMode = 'idle' | 'stalk' | 'lunge';

/**
 * Custom 3D horror monster sculpted directly from the daughter's drawing:
 * - Tall lanky purple creature with wide-cheeked triangular head & pointed ears
 * - Large hollow pitch-black eyes with crimson red streaks/bags underneath
 * - Wide curved wicked grin with sharp jagged teeth & red streaks
 * - Blue denim overalls with darker blue shoulder straps and front bib pocket
 * - Long purple arms hanging down and purple feet
 * - Giant black 4-pronged pitchfork with dripping red tips held in its right hand!
 */
export class ScaryMonsterModel {
  public readonly root = new THREE.Group();

  private readonly bodyRoot = new THREE.Group();
  private readonly torsoGroup = new THREE.Group();
  private readonly headGroup = new THREE.Group();
  private readonly leftArmGroup = new THREE.Group();
  private readonly rightArmGroup = new THREE.Group();
  private readonly leftLegGroup = new THREE.Group();
  private readonly rightLegGroup = new THREE.Group();
  private readonly pitchforkGroup = new THREE.Group();

  private readonly furMat: THREE.MeshStandardMaterial;
  private readonly overallsMat: THREE.MeshStandardMaterial;
  private readonly strapMat: THREE.MeshStandardMaterial;
  private readonly dripMat: THREE.MeshStandardMaterial;
  private readonly blackMat: THREE.MeshStandardMaterial;
  private readonly toothMat: THREE.MeshStandardMaterial;
  private readonly eyeGlowLight: THREE.PointLight;

  private animTime = 0;
  private twitchTimer = 1.6;
  private twitchAngle = 0;

  constructor(variant: MonsterVariant) {
    this.root.name = 'ScaryMonster';

    this.furMat = new THREE.MeshStandardMaterial({
      color: variant.furHex,
      roughness: 0.85,
      metalness: 0.04,
    });
    this.overallsMat = new THREE.MeshStandardMaterial({
      color: variant.overallsHex,
      roughness: 0.82,
      metalness: 0.05,
    });
    this.strapMat = new THREE.MeshStandardMaterial({
      color: variant.strapHex,
      roughness: 0.78,
      metalness: 0.08,
    });
    this.dripMat = new THREE.MeshStandardMaterial({
      color: variant.dripHex,
      emissive: variant.dripHex,
      emissiveIntensity: 0.35,
      roughness: 0.35,
      metalness: 0.1,
    });
    this.blackMat = new THREE.MeshStandardMaterial({
      color: 0x0b0b10,
      roughness: 0.7,
      metalness: 0.15,
    });
    this.toothMat = new THREE.MeshStandardMaterial({
      color: 0xf1f5f9,
      roughness: 0.45,
      metalness: 0.05,
    });

    this.root.add(this.bodyRoot);

    this.buildLegs();
    this.buildTorso();
    this.buildHead();
    this.buildArmsAndPitchfork();

    // Subtle eerie red glow near face so you can spot the eyes & grin in dark hallways
    this.eyeGlowLight = new THREE.PointLight(variant.dripHex, 1.15, 6.0, 1.8);
    this.eyeGlowLight.position.set(0, 0.25, 0.35);
    this.headGroup.add(this.eyeGlowLight);
  }

  private tagPart(obj: THREE.Object3D, partName: string): void {
    obj.userData.partName = partName;
    obj.traverse((child) => {
      child.userData.partName = partName;
    });
  }

  private buildLegs(): void {
    // Tall, slender blue overall legs + purple feet
    const hipY = 1.06;

    const buildLeg = (side: -1 | 1, group: THREE.Group) => {
      group.position.set(side * 0.13, hipY, 0);

      // Upper & lower overall pant leg
      const legMesh = new THREE.Mesh(
        new THREE.CylinderGeometry(0.082, 0.062, 0.98, 10),
        this.overallsMat,
      );
      legMesh.position.y = -0.49;
      group.add(legMesh);

      this.tagPart(group, side < 0 ? 'Left Overall Leg' : 'Right Overall Leg');

      // Rounded purple foot
      const foot = new THREE.Mesh(new THREE.CapsuleGeometry(0.058, 0.12, 6, 10), this.furMat);
      foot.rotation.x = Math.PI / 2;
      foot.position.set(0, -1.0, 0.05);
      foot.scale.set(1.05, 1.0, 0.78);
      this.tagPart(foot, side < 0 ? 'Left Purple Foot' : 'Right Purple Foot');
      group.add(foot);

      this.bodyRoot.add(group);
    };

    buildLeg(-1, this.leftLegGroup);
    buildLeg(1, this.rightLegGroup);
  }

  private buildTorso(): void {
    this.torsoGroup.position.set(0, 1.04, 0);
    this.bodyRoot.add(this.torsoGroup);

    // Tall, lanky blue overalls torso (narrow waist, slightly tapered shoulders)
    const pelvis = new THREE.Mesh(new THREE.CylinderGeometry(0.19, 0.175, 0.24, 12), this.overallsMat);
    pelvis.position.y = 0.1;
    pelvis.scale.set(1.1, 1, 0.72);
    this.torsoGroup.add(pelvis);

    const torso = new THREE.Mesh(new THREE.CylinderGeometry(0.17, 0.195, 0.72, 12), this.overallsMat);
    torso.position.y = 0.56;
    torso.scale.set(1.12, 1, 0.72);
    this.torsoGroup.add(torso);

    // Darker blue overall shoulder straps
    for (const side of [-1, 1]) {
      const strap = new THREE.Mesh(new THREE.BoxGeometry(0.068, 0.24, 0.24), this.strapMat);
      strap.position.set(side * 0.085, 0.96, 0.0);
      this.torsoGroup.add(strap);

      // Small strap buttons
      const btn = new THREE.Mesh(new THREE.CylinderGeometry(0.02, 0.02, 0.015, 10), this.blackMat);
      btn.rotation.x = Math.PI / 2;
      btn.position.set(side * 0.085, 0.86, 0.13);
      this.torsoGroup.add(btn);
    }

    // Drawn square front bib pocket on the chest
    const pocketBorder = new THREE.Mesh(new THREE.BoxGeometry(0.145, 0.155, 0.018), this.strapMat);
    pocketBorder.position.set(0, 0.56, 0.132);
    this.torsoGroup.add(pocketBorder);

    const pocketInner = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.13, 0.02), this.overallsMat);
    pocketInner.position.set(0, 0.56, 0.135);
    this.torsoGroup.add(pocketInner);

    // Purple collar/neck base peeking between the straps
    const neckBase = new THREE.Mesh(new THREE.CylinderGeometry(0.065, 0.075, 0.16, 10), this.furMat);
    neckBase.position.set(0, 0.98, 0);
    this.torsoGroup.add(neckBase);

    this.tagPart(this.torsoGroup, 'Blue Overalls & Pocket');
  }

  private buildHead(): void {
    this.headGroup.position.set(0, 1.06, 0.02);
    this.torsoGroup.add(this.headGroup);

    // Iconic inverted-triangle / diamond cat-shaped purple head (wide forehead, narrow chin)
    const headShape = new THREE.Shape();
    headShape.moveTo(0, 0.0); // Narrow chin
    headShape.lineTo(0.29, 0.42); // Right wide cheek/temple
    headShape.lineTo(0.25, 0.48); // Right top corner
    headShape.lineTo(-0.25, 0.48); // Left top corner
    headShape.lineTo(-0.29, 0.42); // Left wide cheek/temple
    headShape.closePath();

    const headGeo = new THREE.ExtrudeGeometry(headShape, {
      depth: 0.22,
      bevelEnabled: true,
      bevelThickness: 0.06,
      bevelSize: 0.04,
      bevelSegments: 3,
    });
    headGeo.translate(0, 0, -0.11);

    const headMesh = new THREE.Mesh(headGeo, this.furMat);
    this.tagPart(headMesh, 'Purple Head');
    this.headGroup.add(headMesh);

    // Two tall pointed triangular purple ears on top of the head
    const earsGroup = new THREE.Group();
    for (const side of [-1, 1]) {
      const ear = new THREE.Mesh(new THREE.ConeGeometry(0.105, 0.3, 4), this.furMat);
      ear.position.set(side * 0.155, 0.61, 0.0);
      ear.rotation.y = Math.PI / 4;
      ear.rotation.z = -side * 0.05;
      ear.scale.set(1.0, 1.0, 0.58);
      earsGroup.add(ear);
    }
    this.tagPart(earsGroup, 'Pointed Purple Ears');
    this.headGroup.add(earsGroup);

    // Two large round pitch-black hollow eyes + creepy red streaks/bags underneath!
    const eyesGroup = new THREE.Group();
    for (const side of [-1, 1]) {
      // Big round black eye
      const eye = new THREE.Mesh(
        new THREE.SphereGeometry(0.072, 14, 12),
        new THREE.MeshBasicMaterial({ color: 0x050508 }),
      );
      eye.position.set(side * 0.105, 0.355, 0.145);
      eye.scale.set(1.0, 1.08, 0.42);
      eyesGroup.add(eye);

      // Red bag / crying streaks right under each black eye
      const bag = new THREE.Mesh(new THREE.BoxGeometry(0.115, 0.045, 0.03), this.dripMat);
      bag.position.set(side * 0.105, 0.268, 0.156);
      bag.rotation.z = side * 0.12;
      eyesGroup.add(bag);

      // Vertical red drip streaks below eye
      for (let d = -1; d <= 1; d++) {
        const len = d === 0 ? 0.075 : 0.052;
        const streak = new THREE.Mesh(new THREE.CapsuleGeometry(0.014, len, 4, 6), this.dripMat);
        streak.position.set(side * 0.105 + d * 0.034, 0.25 - len * 0.28, 0.16);
        eyesGroup.add(streak);
      }
    }
    this.tagPart(eyesGroup, 'Black Eyes & Red Drips');
    this.headGroup.add(eyesGroup);

    // Wide curved wicked grin stretching up to the cheeks, lined with jagged white teeth & red specks!
    const mouthGroup = new THREE.Group();
    const grinSteps = 11;
    const prevPt = new THREE.Vector3();

    for (let i = 0; i < grinSteps; i++) {
      const t = i / (grinSteps - 1); // 0..1 across grin
      const u = t * 2 - 1; // -1..1
      const x = u * 0.22;
      const y = 0.095 + u * u * 0.21; // Deep U-shaped smile curving high up cheeks
      const z = 0.168 - u * u * 0.025;

      // Dark mouth cavity segment
      const cavity = new THREE.Mesh(
        new THREE.SphereGeometry(0.026 + (1 - Math.abs(u)) * 0.018, 8, 8),
        this.blackMat,
      );
      cavity.position.set(x, y, z - 0.008);
      cavity.scale.set(1.2, 1.35, 0.55);
      mouthGroup.add(cavity);

      // Connect smooth grin line with tooth zigzags
      if (i > 0) {
        const midX = (x + prevPt.x) * 0.5;
        const midY = (y + prevPt.y) * 0.5;
        const midZ = (z + prevPt.z) * 0.5 + 0.012;

        // Sharp upper & lower jagged teeth
        const toothUp = new THREE.Mesh(new THREE.ConeGeometry(0.016, 0.046, 4), this.toothMat);
        toothUp.position.set(midX, midY + 0.016, midZ);
        toothUp.rotation.x = Math.PI;
        toothUp.rotation.z = -u * 0.55;
        mouthGroup.add(toothUp);

        if (i % 2 === 1 && Math.abs(u) < 0.78) {
          const toothDown = new THREE.Mesh(new THREE.ConeGeometry(0.014, 0.042, 4), this.toothMat);
          toothDown.position.set(x, y - 0.018, z + 0.012);
          toothDown.rotation.z = -u * 0.45;
          mouthGroup.add(toothDown);
        }
      }

      // Little red specks in the center of the grin just like her drawing
      if (Math.abs(u) < 0.42 && i % 2 === 0) {
        const speck = new THREE.Mesh(new THREE.SphereGeometry(0.013, 6, 6), this.dripMat);
        speck.position.set(x, y - 0.01, z + 0.016);
        mouthGroup.add(speck);
      }

      prevPt.set(x, y, z);
    }

    this.tagPart(mouthGroup, 'Jagged Grin & Teeth');
    this.headGroup.add(mouthGroup);
  }

  private buildArmsAndPitchfork(): void {
    // Long, slender purple arms hanging down the sides of the blue overalls
    const buildArm = (side: -1 | 1, armGroup: THREE.Group) => {
      armGroup.position.set(side * 0.24, 0.9, 0.0);
      this.torsoGroup.add(armGroup);

      // Long purple arm reaching down past the hips
      const armMesh = new THREE.Mesh(new THREE.CapsuleGeometry(0.068, 0.86, 6, 10), this.furMat);
      armMesh.position.y = -0.46;
      armGroup.add(armMesh);

      // Rounded purple hand/paw at end
      const hand = new THREE.Mesh(new THREE.SphereGeometry(0.072, 10, 8), this.furMat);
      hand.position.y = -0.94;
      hand.scale.set(0.95, 1.25, 0.85);
      armGroup.add(hand);

      this.tagPart(armGroup, side < 0 ? 'Right Purple Arm' : 'Left Purple Arm');
    };

    // Note: Character's right side is -X (viewer's left when facing camera, matching the drawing!)
    buildArm(-1, this.rightArmGroup);
    buildArm(1, this.leftArmGroup);

    // --- GIANT BLACK 4-PRONGED PITCHFORK WITH RED DRIPS ---
    // Positioned in the character's right hand (-X side, matching viewer's left in drawing!)
    this.pitchforkGroup.position.set(-0.14, -0.82, 0.08);
    this.rightArmGroup.add(this.pitchforkGroup);

    // Long slightly organic black shaft extending from ground up to head height
    const lowerShaft = new THREE.Mesh(new THREE.CylinderGeometry(0.022, 0.02, 0.82, 8), this.blackMat);
    lowerShaft.position.set(-0.02, -0.34, 0);
    lowerShaft.rotation.z = -0.05;
    this.pitchforkGroup.add(lowerShaft);

    const upperShaft = new THREE.Mesh(new THREE.CylinderGeometry(0.022, 0.022, 1.12, 8), this.blackMat);
    upperShaft.position.set(-0.04, 0.62, 0);
    upperShaft.rotation.z = 0.04;
    this.pitchforkGroup.add(upperShaft);

    // Pitchfork head container at top of shaft
    const forkHead = new THREE.Group();
    forkHead.position.set(-0.07, 1.18, 0);
    forkHead.rotation.z = 0.1; // Slight spooky tilt matching her drawing!
    this.pitchforkGroup.add(forkHead);

    // Flat horizontal black crossbar
    const crossbar = new THREE.Mesh(new THREE.BoxGeometry(0.56, 0.042, 0.042), this.blackMat);
    forkHead.add(crossbar);

    // 4 tall pointed black prongs with crimson red tips & dripping droplets!
    const prongXs = [-0.24, -0.08, 0.08, 0.24];
    prongXs.forEach((px, idx) => {
      const prongShaft = new THREE.Mesh(new THREE.CylinderGeometry(0.018, 0.02, 0.36, 8), this.blackMat);
      prongShaft.position.set(px, 0.18, 0);
      forkHead.add(prongShaft);

      const prongTip = new THREE.Mesh(new THREE.ConeGeometry(0.022, 0.09, 8), this.blackMat);
      prongTip.position.set(px, 0.405, 0);
      forkHead.add(prongTip);

      // Crimson red paint/drips coating the upper prongs & dripping down
      const dripLen = 0.16 + (idx % 2) * 0.05;
      const redCoat = new THREE.Mesh(new THREE.CapsuleGeometry(0.024, dripLen, 6, 8), this.dripMat);
      redCoat.position.set(px + (idx === 0 ? -0.022 : 0.015), 0.29, 0.012);
      forkHead.add(redCoat);

      // Falling red droplet below/between prongs
      const drop = new THREE.Mesh(new THREE.SphereGeometry(0.022, 8, 8), this.dripMat);
      drop.position.set(px + (idx === 0 ? -0.055 : 0.04), 0.1 + (idx % 2) * 0.04, 0.015);
      drop.scale.set(0.85, 1.35, 0.85);
      forkHead.add(drop);
    });

    this.tagPart(this.pitchforkGroup, '4-Prong Pitchfork & Red Drips');
  }

  public setVariant(variant: MonsterVariant): void {
    this.furMat.color.setHex(variant.furHex);
    this.overallsMat.color.setHex(variant.overallsHex);
    this.strapMat.color.setHex(variant.strapHex);
    this.dripMat.color.setHex(variant.dripHex);
    this.dripMat.emissive.setHex(variant.dripHex);
    this.eyeGlowLight.color.setHex(variant.dripHex);
  }

  public setWireframe(enabled: boolean): void {
    this.furMat.wireframe = enabled;
    this.overallsMat.wireframe = enabled;
    this.strapMat.wireframe = enabled;
    this.dripMat.wireframe = enabled;
    this.blackMat.wireframe = enabled;
  }

  public update(dt: number, mode: MonsterAnimMode, moveSpeed = 0): void {
    this.animTime += dt;

    // Occasional creepy head tilt/twitch
    this.twitchTimer -= dt;
    if (this.twitchTimer <= 0) {
      this.twitchTimer = 1.5 + Math.random() * 2.5;
      this.twitchAngle = (Math.random() - 0.5) * 0.45;
    } else {
      this.twitchAngle = THREE.MathUtils.lerp(this.twitchAngle, 0, Math.min(1, dt * 6));
    }

    const breathe = Math.sin(this.animTime * 2.1);

    if (mode === 'idle') {
      this.bodyRoot.position.y = Math.sin(this.animTime * 1.7) * 0.02;
      this.torsoGroup.rotation.x = 0.04 + breathe * 0.025;
      this.torsoGroup.rotation.z = Math.sin(this.animTime * 0.9) * 0.03;

      this.headGroup.rotation.set(
        Math.sin(this.animTime * 1.2) * 0.04,
        Math.sin(this.animTime * 0.75) * 0.14,
        0.08 + this.twitchAngle,
      );

      // Arms hang naturally like the drawing, right arm holding the pitchfork upright
      this.rightArmGroup.rotation.set(-0.06 + breathe * 0.04, 0, 0.06);
      this.leftArmGroup.rotation.set(0.04 - breathe * 0.04, 0, -0.06);
      this.pitchforkGroup.rotation.set(0.04, 0, 0);

      this.leftLegGroup.rotation.x = 0;
      this.rightLegGroup.rotation.x = 0;
    } else if (mode === 'stalk') {
      const walkFreq = Math.max(3.4, moveSpeed * 2.9);
      const stride = Math.sin(this.animTime * walkFreq);

      this.bodyRoot.position.y = Math.abs(stride) * 0.055;
      this.torsoGroup.rotation.x = 0.12 + Math.abs(stride) * 0.04;
      this.torsoGroup.rotation.z = stride * 0.06;

      this.headGroup.rotation.set(-0.06, -stride * 0.08, this.twitchAngle + stride * 0.08);

      this.leftLegGroup.rotation.x = stride * 0.42;
      this.rightLegGroup.rotation.x = -stride * 0.42;

      // Left arm swings freely; right arm carries the pitchfork forward
      this.leftArmGroup.rotation.set(-stride * 0.35, 0, -0.08);
      this.rightArmGroup.rotation.set(-0.35 + stride * 0.16, 0, 0.08);
      this.pitchforkGroup.rotation.set(0.28, 0, 0);
    } else {
      // Dramatic lunge / pitchfork raise!
      const pulse = Math.sin(this.animTime * 12);
      this.bodyRoot.position.y = 0.04 + Math.abs(pulse) * 0.05;
      this.torsoGroup.rotation.x = 0.24;
      this.torsoGroup.rotation.z = pulse * 0.05;

      this.headGroup.rotation.set(-0.15, pulse * 0.08, this.twitchAngle);

      this.leftArmGroup.rotation.set(-1.15 + pulse * 0.1, 0, -0.22);
      this.rightArmGroup.rotation.set(-1.35 - pulse * 0.1, 0, 0.15);
      this.pitchforkGroup.rotation.set(0.65, 0, 0);

      this.leftLegGroup.rotation.x = 0.22;
      this.rightLegGroup.rotation.x = -0.22;
    }
  }
}
