import * as THREE from 'three';
import { CharacterConfig } from './types';

export interface CharacterRig {
  root: THREE.Group;
  torsoPivot: THREE.Group;
  headPivot: THREE.Group;
  leftArmPivot: THREE.Group;
  rightArmPivot: THREE.Group;
  rightForearmPivot: THREE.Group;
  handTipAnchor: THREE.Object3D;
  speechAnchor: THREE.Object3D;
  heldDomino: THREE.Mesh;
  leftBrow: THREE.Mesh;
  rightBrow: THREE.Mesh;
  mouthMesh: THREE.Mesh;
  skinMat: THREE.MeshStandardMaterial;
  throwTimer: number;
  drinkTimer: number;
  empingueTimer: number;
  wobbleTimer: number;
}

const _v3 = new THREE.Vector3();

export function buildCharacterRig(
  config: CharacterConfig,
  woodMat: THREE.Material,
  standing = false
): CharacterRig {
  const root = new THREE.Group();
  root.scale.setScalar(1.38);

  const pantsMat = new THREE.MeshStandardMaterial({
    color: new THREE.Color(config.pantsColor || '#1e293b'),
    roughness: 0.78,
  });
  const shoeMat = new THREE.MeshStandardMaterial({
    color: 0x111111,
    roughness: 0.35,
    metalness: 0.15,
  });

  if (standing) {
    // Full-body standing legs + shoes grounded at y = 0 (Sims Character Studio!)
    for (const sx of [-0.24, 0.24]) {
      const leg = new THREE.Mesh(
        new THREE.CapsuleGeometry(0.16, 1.15, 6, 12),
        pantsMat
      );
      leg.position.set(sx, 0.85, 0);
      leg.castShadow = true;
      root.add(leg);

      const shoe = new THREE.Mesh(
        new THREE.BoxGeometry(0.26, 0.14, 0.44),
        shoeMat
      );
      shoe.position.set(sx, 0.07, 0.08);
      shoe.castShadow = true;
      root.add(shoe);
    }
  } else {
    // Grounded Wooden Cantina Chair (base at y = 0)
    const chairGroup = new THREE.Group();
    const seat = new THREE.Mesh(
      new THREE.BoxGeometry(1.45, 0.14, 1.35),
      woodMat
    );
    seat.position.y = 1.35;
    seat.castShadow = true;
    seat.receiveShadow = true;
    chairGroup.add(seat);

    const legGeo = new THREE.CylinderGeometry(0.06, 0.05, 1.35, 10);
    const legPos: [number, number][] = [
      [-0.6, -0.55],
      [0.6, -0.55],
      [-0.6, 0.55],
      [0.6, 0.55],
    ];
    for (const [lx, lz] of legPos) {
      const leg = new THREE.Mesh(legGeo, woodMat);
      leg.position.set(lx, 0.675, lz);
      leg.castShadow = true;
      chairGroup.add(leg);
    }

    const backPostGeo = new THREE.CylinderGeometry(0.055, 0.055, 1.6, 10);
    for (const sx of [-0.6, 0.6]) {
      const post = new THREE.Mesh(backPostGeo, woodMat);
      post.position.set(sx, 2.15, -0.6);
      chairGroup.add(post);
    }
    const backSlat = new THREE.Mesh(
      new THREE.BoxGeometry(1.32, 0.45, 0.1),
      woodMat
    );
    backSlat.position.set(0, 2.68, -0.6);
    chairGroup.add(backSlat);
    root.add(chairGroup);

    // Seated legs
    for (const sx of [-0.28, 0.28]) {
      const thigh = new THREE.Mesh(
        new THREE.CapsuleGeometry(0.17, 0.55, 6, 12),
        pantsMat
      );
      thigh.rotation.x = Math.PI / 2;
      thigh.position.set(sx, 1.56, 0.34);
      root.add(thigh);

      const shin = new THREE.Mesh(
        new THREE.CapsuleGeometry(0.145, 0.9, 6, 12),
        pantsMat
      );
      shin.position.set(sx, 0.75, 0.68);
      root.add(shin);

      const shoe = new THREE.Mesh(
        new THREE.BoxGeometry(0.24, 0.12, 0.4),
        shoeMat
      );
      shoe.position.set(sx, 0.06, 0.78);
      root.add(shoe);
    }
  }

  // 2. Torso Pivot
  const torsoPivot = new THREE.Group();
  torsoPivot.position.set(0, standing ? 1.48 : 1.55, standing ? 0 : -0.05);
  root.add(torsoPivot);

  const shirtColors: Record<CharacterConfig['shirtStyle'], number> = {
    guayabera_white: 0xf4efe6,
    guayabera_blue: 0x2563eb,
    red_brava: 0x991b1b,
    vest_black: 0x18181b,
    silk_gold: 0xfef3c7,
    suit_don: 0x09090b,
  };
  const shirtMat = new THREE.MeshStandardMaterial({
    color: shirtColors[config.shirtStyle],
    roughness: config.shirtStyle === 'silk_gold' ? 0.32 : 0.68,
    metalness: config.shirtStyle === 'silk_gold' ? 0.18 : 0.04,
  });

  const goldMat = new THREE.MeshStandardMaterial({
    color: 0xfbbf24,
    metalness: 0.92,
    roughness: 0.16,
  });

  const chest = new THREE.Mesh(
    new THREE.CapsuleGeometry(0.46, 0.68, 8, 16),
    shirtMat
  );
  chest.scale.set(1.18, 1, 0.8);
  chest.position.y = 0.64;
  chest.castShadow = true;
  torsoPivot.add(chest);

  // Placket / Suit Details
  const placketColor =
    config.shirtStyle === 'silk_gold' || config.shirtStyle === 'suit_don'
      ? 0xfbbf24
      : config.shirtStyle === 'guayabera_white'
      ? 0xe7dec8
      : 0xd97706;
  const placket = new THREE.Mesh(
    new THREE.BoxGeometry(0.14, 0.78, 0.05),
    new THREE.MeshStandardMaterial({
      color: placketColor,
      roughness: 0.35,
      metalness: config.shirtStyle === 'silk_gold' ? 0.7 : 0.1,
    })
  );
  placket.position.set(0, 0.62, 0.37);
  torsoPivot.add(placket);

  if (config.shirtStyle === 'suit_don') {
    const pocketSquare = new THREE.Mesh(
      new THREE.BoxGeometry(0.14, 0.08, 0.04),
      new THREE.MeshStandardMaterial({ color: 0xb91c1c, roughness: 0.5 })
    );
    pocketSquare.position.set(0.24, 0.86, 0.35);
    pocketSquare.rotation.z = 0.18;
    torsoPivot.add(pocketSquare);
  }

  // Gold Chain
  if (config.goldChain) {
    const chain = new THREE.Mesh(
      new THREE.TorusGeometry(0.24, 0.032, 10, 24),
      goldMat
    );
    chain.rotation.x = Math.PI / 2 - 0.38;
    chain.position.set(0, 1.12, 0.14);
    torsoPivot.add(chain);
  }

  // 3. Head Pivot
  const headPivot = new THREE.Group();
  headPivot.position.set(0, 1.32, 0.04);
  torsoPivot.add(headPivot);

  const skinMat = new THREE.MeshStandardMaterial({
    color: new THREE.Color(config.skinColor),
    roughness: 0.56,
    metalness: 0.02,
  });

  const neck = new THREE.Mesh(
    new THREE.CylinderGeometry(0.15, 0.17, 0.24, 12),
    skinMat
  );
  neck.position.y = 0.06;
  headPivot.add(neck);

  const head = new THREE.Mesh(
    new THREE.SphereGeometry(0.37, 20, 20),
    skinMat
  );
  head.scale.set(0.95, 1.08, 0.98);
  head.position.y = 0.42;
  head.castShadow = true;
  headPivot.add(head);

  for (const sx of [-1, 1]) {
    const ear = new THREE.Mesh(
      new THREE.SphereGeometry(0.085, 10, 10),
      skinMat
    );
    ear.scale.set(0.55, 1.1, 0.8);
    ear.position.set(sx * 0.35, 0.4, 0);
    headPivot.add(ear);
  }

  const nose = new THREE.Mesh(
    new THREE.ConeGeometry(0.065, 0.15, 10),
    skinMat
  );
  nose.rotation.x = Math.PI / 2;
  nose.position.set(0, 0.4, 0.37);
  headPivot.add(nose);

  const eyeMat = new THREE.MeshStandardMaterial({ color: 0x09090b, roughness: 0.2 });
  const browMat = new THREE.MeshStandardMaterial({ color: 0x1c1917, roughness: 0.8 });
  for (const sx of [-1, 1]) {
    const eye = new THREE.Mesh(new THREE.SphereGeometry(0.042, 10, 10), eyeMat);
    eye.position.set(sx * 0.14, 0.48, 0.32);
    headPivot.add(eye);
  }
  const browGeo = new THREE.BoxGeometry(0.14, 0.036, 0.04);
  const leftBrow = new THREE.Mesh(browGeo, browMat);
  leftBrow.position.set(-0.14, 0.57, 0.33);
  headPivot.add(leftBrow);

  const rightBrow = new THREE.Mesh(browGeo, browMat);
  rightBrow.position.set(0.14, 0.57, 0.33);
  headPivot.add(rightBrow);

  const mouthMesh = new THREE.Mesh(
    new THREE.BoxGeometry(0.16, 0.045, 0.05),
    new THREE.MeshStandardMaterial({ color: 0x450a0a, roughness: 0.6 })
  );
  mouthMesh.position.set(0, 0.27, 0.33);
  headPivot.add(mouthMesh);

  // Regular Glasses or VIP Gold Aviator Glasses
  if (config.vipGlasses || config.glasses) {
    const isVip = config.vipGlasses;
    const lensMat = new THREE.MeshPhysicalMaterial({
      color: isVip ? 0xf59e0b : 0x09090b,
      roughness: 0.06,
      metalness: isVip ? 0.92 : 0.6,
      clearcoat: 1.0,
    });
    for (const sx of [-1, 1]) {
      const lens = new THREE.Mesh(
        new THREE.BoxGeometry(0.17, 0.1, 0.04),
        lensMat
      );
      lens.position.set(sx * 0.145, 0.48, 0.365);
      headPivot.add(lens);
    }
    const bridge = new THREE.Mesh(
      new THREE.BoxGeometry(0.1, 0.024, 0.03),
      goldMat
    );
    bridge.position.set(0, 0.5, 0.37);
    headPivot.add(bridge);
  }

  // Facial Hair
  const hairMat = new THREE.MeshStandardMaterial({ color: 0x171412, roughness: 0.85 });
  if (config.facialHair === 'mustache') {
    const stache = new THREE.Mesh(
      new THREE.BoxGeometry(0.22, 0.055, 0.07),
      hairMat
    );
    stache.position.set(0, 0.33, 0.35);
    headPivot.add(stache);
  } else if (config.facialHair === 'goatee') {
    const goatee = new THREE.Mesh(
      new THREE.CylinderGeometry(0.11, 0.07, 0.16, 12),
      hairMat
    );
    goatee.position.set(0, 0.22, 0.31);
    headPivot.add(goatee);
  }

  // Cuban Habano Cigar in mouth
  if (config.cigar) {
    const cigarStick = new THREE.Mesh(
      new THREE.CylinderGeometry(0.025, 0.028, 0.26, 8),
      new THREE.MeshStandardMaterial({ color: 0x5c3317, roughness: 0.85 })
    );
    cigarStick.rotation.x = Math.PI / 2 - 0.18;
    cigarStick.rotation.z = -0.25;
    cigarStick.position.set(0.09, 0.25, 0.44);
    headPivot.add(cigarStick);

    const ember = new THREE.Mesh(
      new THREE.SphereGeometry(0.027, 8, 8),
      new THREE.MeshStandardMaterial({
        color: 0xff4500,
        emissive: 0xff5500,
        emissiveIntensity: 2.5,
      })
    );
    ember.position.set(0.12, 0.23, 0.56);
    headPivot.add(ember);
  }

  // Hat / Hair Styles
  if (config.hatStyle === 'panama' || config.hatStyle === 'fedora_gold') {
    const isGoldFedora = config.hatStyle === 'fedora_gold';
    const hatMat = new THREE.MeshStandardMaterial({
      color: isGoldFedora ? 0x141414 : 0xf3e4c3,
      roughness: isGoldFedora ? 0.45 : 0.78,
    });
    const brim = new THREE.Mesh(
      new THREE.CylinderGeometry(0.62, 0.64, 0.04, 24),
      hatMat
    );
    brim.position.set(0, 0.69, 0.02);
    headPivot.add(brim);

    const crown = new THREE.Mesh(
      new THREE.CylinderGeometry(0.33, 0.38, 0.28, 20),
      hatMat
    );
    crown.position.set(0, 0.83, 0.02);
    headPivot.add(crown);

    const band = new THREE.Mesh(
      new THREE.CylinderGeometry(0.385, 0.385, 0.07, 20),
      isGoldFedora
        ? goldMat
        : new THREE.MeshStandardMaterial({ color: 0x7f1d1d, roughness: 0.6 })
    );
    band.position.set(0, 0.74, 0.02);
    headPivot.add(band);
  } else if (config.hatStyle === 'cap') {
    const capMat = new THREE.MeshStandardMaterial({
      color: 0x1d4ed8,
      roughness: 0.72,
    });
    const dome = new THREE.Mesh(
      new THREE.SphereGeometry(0.38, 18, 12, 0, Math.PI * 2, 0, Math.PI / 2),
      capMat
    );
    dome.position.set(0, 0.56, 0);
    headPivot.add(dome);

    const visor = new THREE.Mesh(
      new THREE.CylinderGeometry(0.36, 0.36, 0.04, 16, 1, false, -0.9, 1.8),
      capMat
    );
    visor.position.set(0, 0.57, 0.22);
    headPivot.add(visor);
  } else if (config.hatStyle === 'fade') {
    const fade = new THREE.Mesh(
      new THREE.SphereGeometry(0.385, 16, 12, 0, Math.PI * 2, 0, Math.PI * 0.55),
      hairMat
    );
    fade.position.set(0, 0.52, -0.02);
    headPivot.add(fade);
  }

  const speechAnchor = new THREE.Object3D();
  speechAnchor.position.set(0, 1.25, 0);
  headPivot.add(speechAnchor);

  // 4. Left Arm
  const leftArmPivot = new THREE.Group();
  leftArmPivot.position.set(-0.62, 1.05, 0.02);
  torsoPivot.add(leftArmPivot);

  const upperL = new THREE.Mesh(
    new THREE.CapsuleGeometry(0.13, 0.45, 6, 10),
    shirtMat
  );
  upperL.position.set(-0.04, -0.25, standing ? 0.04 : 0.18);
  upperL.rotation.x = standing ? -0.15 : -0.65;
  leftArmPivot.add(upperL);

  const handL = new THREE.Mesh(new THREE.SphereGeometry(0.13, 12, 12), skinMat);
  handL.position.set(-0.06, -0.52, standing ? 0.1 : 0.48);
  leftArmPivot.add(handL);

  // 5. Right Arm
  const rightArmPivot = new THREE.Group();
  rightArmPivot.position.set(0.62, 1.05, 0.02);
  torsoPivot.add(rightArmPivot);

  const upperR = new THREE.Mesh(
    new THREE.CapsuleGeometry(0.13, 0.42, 6, 10),
    shirtMat
  );
  upperR.position.set(0.04, -0.24, standing ? 0.04 : 0.12);
  upperR.rotation.x = standing ? -0.15 : -0.45;
  rightArmPivot.add(upperR);

  const rightForearmPivot = new THREE.Group();
  rightForearmPivot.position.set(0.06, -0.45, standing ? 0.08 : 0.25);
  rightArmPivot.add(rightForearmPivot);

  const forearmR = new THREE.Mesh(
    new THREE.CapsuleGeometry(0.11, 0.4, 6, 10),
    skinMat
  );
  forearmR.rotation.x = standing ? 0.35 : Math.PI / 2 - 0.25;
  forearmR.position.set(0, standing ? -0.14 : 0.04, standing ? 0.14 : 0.24);
  rightForearmPivot.add(forearmR);

  if (config.goldWatch) {
    const watch = new THREE.Mesh(
      new THREE.CylinderGeometry(0.125, 0.125, 0.08, 16),
      goldMat
    );
    watch.rotation.x = standing ? 0.35 : Math.PI / 2 - 0.25;
    watch.position.set(0, standing ? -0.22 : 0.06, standing ? 0.18 : 0.38);
    rightForearmPivot.add(watch);
  }

  const handR = new THREE.Mesh(new THREE.SphereGeometry(0.13, 12, 12), skinMat);
  handR.position.set(0, standing ? -0.32 : 0.08, standing ? 0.24 : 0.52);
  rightForearmPivot.add(handR);

  const handTipAnchor = new THREE.Object3D();
  handTipAnchor.position.set(0, 0.1, 0.6);
  rightForearmPivot.add(handTipAnchor);

  // Realistic hand-sized domino held during throw windup
  const heldDomino = new THREE.Mesh(
    new THREE.BoxGeometry(0.26, 0.09, 0.5),
    new THREE.MeshStandardMaterial({ color: 0xf4ebd9, roughness: 0.3 })
  );
  heldDomino.position.set(0, 0.14, 0.56);
  heldDomino.visible = false;
  rightForearmPivot.add(heldDomino);

  return {
    root,
    torsoPivot,
    headPivot,
    leftArmPivot,
    rightArmPivot,
    rightForearmPivot,
    handTipAnchor,
    speechAnchor,
    heldDomino,
    leftBrow,
    rightBrow,
    mouthMesh,
    skinMat,
    throwTimer: 0,
    drinkTimer: 0,
    empingueTimer: 0,
    wobbleTimer: 0,
  };
}

export function updateCharacterAnimation(
  rig: CharacterRig,
  dt: number,
  elapsed: number,
  empingueLevel: number,
  baseSkinHex: string
) {
  const drunkNorm = THREE.MathUtils.clamp(empingueLevel / 100, 0, 1);

  const baseCol = new THREE.Color(baseSkinHex);
  const flushedCol = new THREE.Color(0xd96b52);
  rig.skinMat.color.copy(baseCol).lerp(flushedCol, drunkNorm * 0.42);

  const browTilt = drunkNorm * 0.36 + (rig.empingueTimer > 0 ? 0.22 : 0);
  rig.leftBrow.rotation.z = -browTilt;
  rig.rightBrow.rotation.z = browTilt;

  const swaySpeed = 1.4 + drunkNorm * 2.1;
  const swayAmp = 0.02 + drunkNorm * 0.09;
  let targetTorsoZ = Math.sin(elapsed * swaySpeed) * swayAmp;
  let targetTorsoX = Math.cos(elapsed * swaySpeed * 0.7) * swayAmp * 0.55;
  let targetHeadX = Math.sin(elapsed * 1.1) * 0.04;
  let targetHeadZ = Math.cos(elapsed * swaySpeed) * drunkNorm * 0.08;
  let targetHeadY = Math.sin(elapsed * 0.8) * 0.05;

  let rArmX = -0.15;
  let rArmZ = 0;
  let rForeX = -0.2;
  let lArmX = 0;
  let mouthScaleY = 1;

  if (rig.throwTimer > 0) {
    rig.throwTimer = Math.max(0, rig.throwTimer - dt);
    const p = 1 - rig.throwTimer / 0.55;
    if (p < 0.35) {
      const w = p / 0.35;
      rig.heldDomino.visible = true;
      targetTorsoX -= 0.16 * w;
      rArmX = -1.1 * w;
      rForeX = -0.7 * w;
    } else {
      const s = (p - 0.35) / 0.65;
      const slam = Math.sin(s * Math.PI);
      rig.heldDomino.visible = s < 0.35;
      targetTorsoX += 0.28 * slam;
      rArmX = -1.1 + 1.95 * Math.min(1, s * 1.4);
      rForeX = -0.7 + 1.0 * Math.min(1, s * 1.4);
    }
  } else {
    rig.heldDomino.visible = false;
  }

  if (rig.drinkTimer > 0) {
    rig.drinkTimer = Math.max(0, rig.drinkTimer - dt);
    const d = Math.sin((rig.drinkTimer / 0.95) * Math.PI);
    rArmX = -1.15 * d;
    rArmZ = -0.35 * d;
    rForeX = -1.05 * d;
    targetHeadX -= 0.42 * d;
    mouthScaleY = 1 + 1.8 * d;
  }

  if (rig.empingueTimer > 0) {
    rig.empingueTimer = Math.max(0, rig.empingueTimer - dt);
    const e = rig.empingueTimer / 0.95;
    const pound = Math.abs(Math.sin(elapsed * 22)) * e;
    targetTorsoX += 0.24 * e;
    lArmX = -0.85 * pound;
    if (rig.throwTimer <= 0 && rig.drinkTimer <= 0) {
      rArmX = -0.75 * pound;
    }
    targetHeadY += Math.sin(elapsed * 26) * 0.14 * e;
    mouthScaleY = 1.4 + Math.abs(Math.sin(elapsed * 24)) * 2.4;
  }

  if (rig.wobbleTimer > 0) {
    rig.wobbleTimer = Math.max(0, rig.wobbleTimer - dt);
    targetTorsoZ += Math.sin(elapsed * 32) * 0.16 * rig.wobbleTimer;
    targetHeadZ += Math.cos(elapsed * 32) * 0.2 * rig.wobbleTimer;
  }

  rig.torsoPivot.rotation.x = THREE.MathUtils.damp(
    rig.torsoPivot.rotation.x,
    targetTorsoX,
    12,
    dt
  );
  rig.torsoPivot.rotation.z = THREE.MathUtils.damp(
    rig.torsoPivot.rotation.z,
    targetTorsoZ,
    10,
    dt
  );
  rig.headPivot.rotation.x = THREE.MathUtils.damp(
    rig.headPivot.rotation.x,
    targetHeadX,
    12,
    dt
  );
  rig.headPivot.rotation.y = THREE.MathUtils.damp(
    rig.headPivot.rotation.y,
    targetHeadY,
    12,
    dt
  );
  rig.headPivot.rotation.z = THREE.MathUtils.damp(
    rig.headPivot.rotation.z,
    targetHeadZ,
    12,
    dt
  );

  rig.rightArmPivot.rotation.x = THREE.MathUtils.damp(
    rig.rightArmPivot.rotation.x,
    rArmX,
    14,
    dt
  );
  rig.rightArmPivot.rotation.z = THREE.MathUtils.damp(
    rig.rightArmPivot.rotation.z,
    rArmZ,
    14,
    dt
  );
  rig.rightForearmPivot.rotation.x = THREE.MathUtils.damp(
    rig.rightForearmPivot.rotation.x,
    rForeX,
    14,
    dt
  );
  rig.leftArmPivot.rotation.x = THREE.MathUtils.damp(
    rig.leftArmPivot.rotation.x,
    lArmX,
    14,
    dt
  );
  rig.mouthMesh.scale.y = THREE.MathUtils.damp(
    rig.mouthMesh.scale.y,
    mouthScaleY,
    16,
    dt
  );
}

export function getRigWorldAnchor(
  obj: THREE.Object3D,
  out: THREE.Vector3
): THREE.Vector3 {
  obj.getWorldPosition(_v3);
  return out.copy(_v3);
}
