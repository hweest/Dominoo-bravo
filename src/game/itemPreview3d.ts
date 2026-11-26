import * as THREE from 'three';
import { buildCharacterRig } from './CharacterBuilder';
import { TextureLibrary } from './textures';
import { SHOP_CATALOG } from './shopCatalog';
import { CharacterConfig } from './types';

export function applyPreviewItemToCharacter(
  base: CharacterConfig,
  itemId: string
): CharacterConfig {
  const next: CharacterConfig = { ...base };
  if (itemId === 'hat_fedora_gold') next.hatStyle = 'fedora_gold';
  else if (itemId === 'shirt_silk_gold') next.shirtStyle = 'silk_gold';
  else if (itemId === 'shirt_suit_don') next.shirtStyle = 'suit_don';
  else if (itemId === 'acc_vip_glasses') {
    next.vipGlasses = true;
    next.glasses = false;
  } else if (itemId === 'acc_gold_watch') {
    next.goldWatch = true;
  } else if (itemId === 'prop_habano') {
    next.cigar = true;
  }
  return next;
}

export function isCharacterWearableItem(itemId: string): boolean {
  return (
    itemId === 'hat_fedora_gold' ||
    itemId === 'shirt_silk_gold' ||
    itemId === 'shirt_suit_don' ||
    itemId === 'acc_vip_glasses' ||
    itemId === 'acc_gold_watch' ||
    itemId === 'prop_habano'
  );
}

export function buildStandaloneItemMesh(
  itemId: string,
  textures: TextureLibrary
): THREE.Group {
  const group = new THREE.Group();
  const goldMat = new THREE.MeshStandardMaterial({
    color: 0xfbbf24,
    metalness: 0.92,
    roughness: 0.18,
  });
  const darkMat = new THREE.MeshStandardMaterial({
    color: 0x161412,
    roughness: 0.48,
    metalness: 0.1,
  });
  const brassMat = new THREE.MeshStandardMaterial({
    color: 0xd9a441,
    metalness: 0.88,
    roughness: 0.22,
  });

  if (itemId === 'hat_fedora_gold') {
    const brim = new THREE.Mesh(
      new THREE.CylinderGeometry(1.15, 1.2, 0.08, 28),
      darkMat
    );
    brim.position.y = -0.15;
    group.add(brim);

    const crown = new THREE.Mesh(
      new THREE.CylinderGeometry(0.62, 0.72, 0.56, 24),
      darkMat
    );
    crown.position.y = 0.15;
    group.add(crown);

    const band = new THREE.Mesh(
      new THREE.CylinderGeometry(0.73, 0.73, 0.14, 24),
      goldMat
    );
    band.position.y = -0.02;
    group.add(band);
  } else if (itemId === 'shirt_silk_gold' || itemId === 'shirt_suit_don') {
    const isSuit = itemId === 'shirt_suit_don';
    const fabricMat = new THREE.MeshStandardMaterial({
      color: isSuit ? 0x09090b : 0xfef3c7,
      roughness: isSuit ? 0.55 : 0.3,
      metalness: isSuit ? 0.08 : 0.22,
    });
    const torso = new THREE.Mesh(
      new THREE.CapsuleGeometry(0.55, 0.75, 10, 18),
      fabricMat
    );
    torso.scale.set(1.18, 1, 0.78);
    group.add(torso);

    for (const sx of [-0.72, 0.72]) {
      const sleeve = new THREE.Mesh(
        new THREE.CapsuleGeometry(0.16, 0.45, 6, 12),
        fabricMat
      );
      sleeve.position.set(sx, 0.18, 0);
      sleeve.rotation.z = sx < 0 ? 0.32 : -0.32;
      group.add(sleeve);
    }

    const placket = new THREE.Mesh(
      new THREE.BoxGeometry(0.16, 0.9, 0.06),
      goldMat
    );
    placket.position.set(0, -0.02, 0.44);
    group.add(placket);

    if (isSuit) {
      const pocketSquare = new THREE.Mesh(
        new THREE.BoxGeometry(0.18, 0.1, 0.05),
        new THREE.MeshStandardMaterial({ color: 0xb91c1c, roughness: 0.5 })
      );
      pocketSquare.position.set(0.28, 0.28, 0.42);
      pocketSquare.rotation.z = 0.18;
      group.add(pocketSquare);
    }
  } else if (itemId === 'acc_vip_glasses') {
    const lensMat = new THREE.MeshPhysicalMaterial({
      color: 0xf59e0b,
      roughness: 0.06,
      metalness: 0.92,
      clearcoat: 1,
    });
    for (const sx of [-0.42, 0.42]) {
      const lens = new THREE.Mesh(
        new THREE.BoxGeometry(0.62, 0.36, 0.08),
        lensMat
      );
      lens.position.set(sx, 0, 0.2);
      group.add(lens);

      const temple = new THREE.Mesh(
        new THREE.BoxGeometry(0.05, 0.05, 1.05),
        goldMat
      );
      temple.position.set(sx * 1.65, 0.08, -0.32);
      group.add(temple);
    }
    const bridge = new THREE.Mesh(
      new THREE.BoxGeometry(0.32, 0.07, 0.07),
      goldMat
    );
    bridge.position.set(0, 0.06, 0.2);
    group.add(bridge);
  } else if (itemId === 'acc_gold_watch') {
    const band = new THREE.Mesh(
      new THREE.TorusGeometry(0.55, 0.12, 12, 28),
      goldMat
    );
    group.add(band);

    const dial = new THREE.Mesh(
      new THREE.CylinderGeometry(0.36, 0.36, 0.16, 24),
      goldMat
    );
    dial.rotation.x = Math.PI / 2;
    dial.position.set(0, 0.58, 0);
    group.add(dial);

    const face = new THREE.Mesh(
      new THREE.CylinderGeometry(0.28, 0.28, 0.18, 24),
      darkMat
    );
    face.rotation.x = Math.PI / 2;
    face.position.set(0, 0.58, 0);
    group.add(face);
  } else if (itemId === 'prop_habano') {
    const tray = new THREE.Mesh(
      new THREE.CylinderGeometry(0.85, 0.95, 0.22, 24),
      brassMat
    );
    tray.position.y = -0.35;
    group.add(tray);

    const cigar = new THREE.Mesh(
      new THREE.CylinderGeometry(0.11, 0.12, 1.35, 14),
      new THREE.MeshStandardMaterial({ color: 0x5c3317, roughness: 0.8 })
    );
    cigar.rotation.z = Math.PI / 2 - 0.18;
    cigar.position.set(0.1, -0.1, 0);
    group.add(cigar);

    const ring = new THREE.Mesh(
      new THREE.CylinderGeometry(0.118, 0.118, 0.16, 14),
      goldMat
    );
    ring.rotation.z = cigar.rotation.z;
    ring.position.set(-0.2, -0.16, 0);
    group.add(ring);

    const ember = new THREE.Mesh(
      new THREE.SphereGeometry(0.115, 10, 10),
      new THREE.MeshStandardMaterial({
        color: 0xff4500,
        emissive: 0xff5500,
        emissiveIntensity: 2.6,
      })
    );
    ember.position.set(0.75, 0.02, 0);
    group.add(ember);
  } else if (itemId === 'prop_tarro_maestro' || itemId === 'skill_higado_acero') {
    const isSkill = itemId === 'skill_higado_acero';
    const mugMat = new THREE.MeshPhysicalMaterial({
      color: isSkill ? 0xfbbf24 : 0xfff8e7,
      roughness: 0.15,
      metalness: isSkill ? 0.85 : 0.1,
      transparent: !isSkill,
      opacity: isSkill ? 1 : 0.72,
    });
    const body = new THREE.Mesh(
      new THREE.CylinderGeometry(0.55, 0.48, 1.25, 20),
      mugMat
    );
    group.add(body);

    const rim = new THREE.Mesh(
      new THREE.TorusGeometry(0.55, 0.055, 10, 24),
      goldMat
    );
    rim.rotation.x = Math.PI / 2;
    rim.position.y = 0.62;
    group.add(rim);

    const handle = new THREE.Mesh(
      new THREE.TorusGeometry(0.32, 0.075, 10, 18, Math.PI),
      isSkill ? goldMat : mugMat
    );
    handle.rotation.z = -Math.PI / 2;
    handle.position.set(0.52, 0, 0);
    group.add(handle);

    const foam = new THREE.Mesh(
      new THREE.CylinderGeometry(0.53, 0.5, 0.25, 20),
      new THREE.MeshStandardMaterial({ color: 0xfffbeb, roughness: 0.85 })
    );
    foam.position.y = 0.64;
    group.add(foam);
  } else if (itemId === 'prop_marfil_imperial' || itemId === 'skill_mano_pesada') {
    const isHeavy = itemId === 'skill_mano_pesada';
    const tileBody = new THREE.Mesh(
      new THREE.BoxGeometry(0.86, 0.26, 1.65),
      new THREE.MeshPhysicalMaterial({
        color: isHeavy ? 0xf59e0b : 0xf4ebd9,
        roughness: 0.22,
        metalness: isHeavy ? 0.8 : 0.05,
        clearcoat: 0.5,
      })
    );
    const face = new THREE.Mesh(
      new THREE.PlaneGeometry(0.8, 1.56),
      new THREE.MeshStandardMaterial({
        map: textures.getDominoFaceTexture(6, 6),
        roughness: 0.3,
      })
    );
    face.rotation.x = -Math.PI / 2;
    face.position.y = 0.135;

    const rim = new THREE.Mesh(
      new THREE.BoxGeometry(0.94, 0.12, 1.73),
      goldMat
    );
    rim.position.y = -0.05;

    const wrapper = new THREE.Group();
    wrapper.add(tileBody, face, rim);
    wrapper.rotation.x = 0.55;
    group.add(wrapper);
  } else if (itemId === 'skill_vista_aguila') {
    const ring = new THREE.Mesh(
      new THREE.TorusGeometry(0.75, 0.1, 14, 32),
      goldMat
    );
    group.add(ring);

    const eye = new THREE.Mesh(
      new THREE.SphereGeometry(0.45, 18, 18),
      new THREE.MeshStandardMaterial({
        color: 0xfef3c7,
        emissive: 0xd97706,
        emissiveIntensity: 0.45,
      })
    );
    eye.scale.set(1.2, 0.85, 0.65);
    group.add(eye);

    const pupil = new THREE.Mesh(
      new THREE.SphereGeometry(0.2, 14, 14),
      darkMat
    );
    pupil.position.z = 0.22;
    group.add(pupil);
  } else {
    // skill_tranca_maestra: crossed dominoes with golden seal
    for (const rotZ of [-0.35, 0.35]) {
      const tile = new THREE.Mesh(
        new THREE.BoxGeometry(0.55, 0.16, 1.1),
        new THREE.MeshStandardMaterial({ color: 0xf4ebd9, roughness: 0.28 })
      );
      tile.rotation.x = 0.4;
      tile.rotation.z = rotZ;
      tile.position.x = rotZ * 0.45;
      group.add(tile);
    }
    const seal = new THREE.Mesh(
      new THREE.OctahedronGeometry(0.32, 0),
      goldMat
    );
    seal.position.set(0, 0.25, 0.28);
    group.add(seal);
  }

  return group;
}

const thumbnailCache = new Map<string, string>();

export function getShopItemThumbnails(): Record<string, string> {
  if (thumbnailCache.size >= SHOP_CATALOG.length) {
    return Object.fromEntries(thumbnailCache.entries());
  }

  try {
    const size = 180;
    const renderer = new THREE.WebGLRenderer({
      alpha: true,
      antialias: true,
      preserveDrawingBuffer: true,
    });
    renderer.setSize(size, size);
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.2;

    const scene = new THREE.Scene();
    const camera = new THREE.PerspectiveCamera(36, 1, 0.1, 30);
    camera.position.set(0, 0.9, 3.3);
    camera.lookAt(0, 0, 0);

    const hemi = new THREE.HemisphereLight(0xfff1d6, 0x3b2316, 1.3);
    scene.add(hemi);
    const key = new THREE.DirectionalLight(0xffdfb0, 2.2);
    key.position.set(2.5, 4, 4);
    scene.add(key);
    const rim = new THREE.DirectionalLight(0xf59e0b, 1.4);
    rim.position.set(-3, 2, -2);
    scene.add(rim);

    const textures = new TextureLibrary();

    for (const item of SHOP_CATALOG) {
      if (thumbnailCache.has(item.id)) continue;
      const model = buildStandaloneItemMesh(item.id, textures);
      model.rotation.y = 0.45;
      scene.add(model);
      renderer.render(scene, camera);
      thumbnailCache.set(item.id, renderer.domElement.toDataURL('image/png'));
      scene.remove(model);
      model.traverse((obj) => {
        const m = obj as THREE.Mesh;
        if (m.geometry) m.geometry.dispose();
        if (m.material) {
          const mats = Array.isArray(m.material) ? m.material : [m.material];
          mats.forEach((mat) => mat.dispose());
        }
      });
    }

    textures.dispose();
    renderer.dispose();
    const gl = renderer.getContext();
    gl.getExtension('WEBGL_lose_context')?.loseContext();
  } catch {
    // Graceful fallback if WebGL unavailable
  }

  return Object.fromEntries(thumbnailCache.entries());
}

export function buildPreviewCharacterModel(
  character: CharacterConfig,
  itemId: string,
  textures: TextureLibrary
): THREE.Group {
  const previewConfig = applyPreviewItemToCharacter(character, itemId);
  const woodMat = new THREE.MeshStandardMaterial({
    map: textures.createMahoganyTexture(),
    roughness: 0.4,
  });
  const rig = buildCharacterRig(previewConfig, woodMat, true);
  rig.root.position.y = -2.45;
  return rig.root;
}

const STUDIO_OPTION_KEYS = [
  'skin_#f2c8a2',
  'skin_#d89b6c',
  'skin_#c68652',
  'skin_#9b6039',
  'skin_#673c22',
  'pants_#1e293b',
  'pants_#292524',
  'pants_#09090b',
  'pants_#d6c7ad',
  'pants_#3f2e21',
  'hat_panama',
  'hat_cap',
  'hat_fade',
  'hat_bald',
  'hat_fedora_gold',
  'facial_none',
  'facial_mustache',
  'facial_goatee',
  'acc_glasses',
  'acc_vip_glasses',
  'prop_habano',
  'shirt_guayabera_white',
  'shirt_guayabera_blue',
  'shirt_red_brava',
  'shirt_vest_black',
  'shirt_silk_gold',
  'shirt_suit_don',
  'acc_gold_chain',
  'acc_gold_watch',
];

function buildStudioOptionMesh(
  key: string,
  textures: TextureLibrary
): THREE.Group {
  if (
    key === 'hat_fedora_gold' ||
    key === 'shirt_silk_gold' ||
    key === 'shirt_suit_don' ||
    key === 'acc_vip_glasses' ||
    key === 'acc_gold_watch' ||
    key === 'prop_habano'
  ) {
    return buildStandaloneItemMesh(key, textures);
  }

  const group = new THREE.Group();
  const goldMat = new THREE.MeshStandardMaterial({
    color: 0xfbbf24,
    metalness: 0.92,
    roughness: 0.18,
  });
  const hairMat = new THREE.MeshStandardMaterial({
    color: 0x171412,
    roughness: 0.85,
  });

  if (key.startsWith('skin_')) {
    const hex = key.slice(5);
    const skinMat = new THREE.MeshStandardMaterial({
      color: new THREE.Color(hex),
      roughness: 0.56,
    });
    const head = new THREE.Mesh(new THREE.SphereGeometry(0.68, 20, 20), skinMat);
    head.scale.set(0.95, 1.08, 0.98);
    head.position.y = 0.15;
    group.add(head);
    const neck = new THREE.Mesh(
      new THREE.CylinderGeometry(0.28, 0.34, 0.45, 14),
      skinMat
    );
    neck.position.y = -0.58;
    group.add(neck);
    return group;
  }

  if (key.startsWith('pants_')) {
    const hex = key.slice(6);
    const pantsMat = new THREE.MeshStandardMaterial({
      color: new THREE.Color(hex),
      roughness: 0.78,
    });
    const shoeMat = new THREE.MeshStandardMaterial({
      color: 0x111111,
      roughness: 0.35,
    });
    const belt = new THREE.Mesh(
      new THREE.CylinderGeometry(0.56, 0.56, 0.18, 16),
      pantsMat
    );
    belt.scale.set(1.1, 1, 0.75);
    belt.position.y = 0.78;
    group.add(belt);
    for (const sx of [-0.26, 0.26]) {
      const leg = new THREE.Mesh(
        new THREE.CapsuleGeometry(0.2, 1.05, 6, 12),
        pantsMat
      );
      leg.position.set(sx, 0.05, 0);
      group.add(leg);
      const shoe = new THREE.Mesh(
        new THREE.BoxGeometry(0.32, 0.18, 0.52),
        shoeMat
      );
      shoe.position.set(sx, -0.78, 0.1);
      group.add(shoe);
    }
    return group;
  }

  if (key === 'hat_panama') {
    const mat = new THREE.MeshStandardMaterial({ color: 0xf3e4c3, roughness: 0.75 });
    const brim = new THREE.Mesh(new THREE.CylinderGeometry(1.12, 1.18, 0.08, 24), mat);
    brim.position.y = -0.14;
    const crown = new THREE.Mesh(new THREE.CylinderGeometry(0.6, 0.7, 0.54, 20), mat);
    crown.position.y = 0.14;
    const band = new THREE.Mesh(
      new THREE.CylinderGeometry(0.71, 0.71, 0.13, 20),
      new THREE.MeshStandardMaterial({ color: 0x7f1d1d, roughness: 0.6 })
    );
    band.position.y = -0.02;
    group.add(brim, crown, band);
    return group;
  }

  if (key === 'hat_cap') {
    const capMat = new THREE.MeshStandardMaterial({ color: 0x1d4ed8, roughness: 0.7 });
    const dome = new THREE.Mesh(
      new THREE.SphereGeometry(0.75, 20, 14, 0, Math.PI * 2, 0, Math.PI / 2),
      capMat
    );
    dome.position.y = -0.12;
    const visor = new THREE.Mesh(
      new THREE.CylinderGeometry(0.72, 0.72, 0.08, 16, 1, false, -0.9, 1.8),
      capMat
    );
    visor.position.set(0, -0.1, 0.45);
    group.add(dome, visor);
    return group;
  }

  if (key === 'hat_fade' || key === 'hat_bald') {
    const headSkin = new THREE.MeshStandardMaterial({
      color: 0xc68652,
      roughness: 0.56,
    });
    const head = new THREE.Mesh(new THREE.SphereGeometry(0.62, 18, 18), headSkin);
    head.scale.set(0.95, 1.05, 0.98);
    group.add(head);
    if (key === 'hat_fade') {
      const fade = new THREE.Mesh(
        new THREE.SphereGeometry(0.65, 18, 14, 0, Math.PI * 2, 0, Math.PI * 0.55),
        hairMat
      );
      fade.position.set(0, 0.18, -0.04);
      group.add(fade);
    }
    return group;
  }

  if (key.startsWith('facial_')) {
    const headSkin = new THREE.MeshStandardMaterial({
      color: 0xc68652,
      roughness: 0.56,
    });
    const head = new THREE.Mesh(new THREE.SphereGeometry(0.65, 18, 18), headSkin);
    group.add(head);
    const eyeMat = new THREE.MeshStandardMaterial({ color: 0x09090b });
    for (const sx of [-0.22, 0.22]) {
      const eye = new THREE.Mesh(new THREE.SphereGeometry(0.075, 10, 10), eyeMat);
      eye.position.set(sx, 0.12, 0.56);
      group.add(eye);
    }
    if (key === 'facial_mustache') {
      const stache = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.1, 0.12), hairMat);
      stache.position.set(0, -0.12, 0.62);
      group.add(stache);
    } else if (key === 'facial_goatee') {
      const goatee = new THREE.Mesh(
        new THREE.CylinderGeometry(0.22, 0.14, 0.32, 12),
        hairMat
      );
      goatee.position.set(0, -0.28, 0.54);
      group.add(goatee);
    }
    return group;
  }

  if (key === 'acc_glasses') {
    const lensMat = new THREE.MeshPhysicalMaterial({
      color: 0x09090b,
      roughness: 0.1,
      metalness: 0.6,
      clearcoat: 1,
    });
    for (const sx of [-0.42, 0.42]) {
      const lens = new THREE.Mesh(new THREE.BoxGeometry(0.62, 0.34, 0.08), lensMat);
      lens.position.set(sx, 0, 0.2);
      group.add(lens);
      const temple = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.05, 1.05), lensMat);
      temple.position.set(sx * 1.65, 0.08, -0.32);
      group.add(temple);
    }
    const bridge = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.07, 0.07), lensMat);
    bridge.position.set(0, 0.06, 0.2);
    group.add(bridge);
    return group;
  }

  if (key === 'acc_gold_chain') {
    const chain = new THREE.Mesh(new THREE.TorusGeometry(0.68, 0.12, 14, 32), goldMat);
    chain.rotation.x = 0.35;
    group.add(chain);
    const pendant = new THREE.Mesh(new THREE.OctahedronGeometry(0.2, 0), goldMat);
    pendant.position.set(0, -0.68, 0.24);
    group.add(pendant);
    return group;
  }

  // Remaining shirts
  const shirtMap: Record<string, { color: number; placket: number }> = {
    shirt_guayabera_white: { color: 0xf4efe6, placket: 0xe7dec8 },
    shirt_guayabera_blue: { color: 0x2563eb, placket: 0xd97706 },
    shirt_red_brava: { color: 0x991b1b, placket: 0xd97706 },
    shirt_vest_black: { color: 0x18181b, placket: 0xd97706 },
  };
  const spec = shirtMap[key] ?? shirtMap.shirt_guayabera_white;
  const fabricMat = new THREE.MeshStandardMaterial({
    color: spec.color,
    roughness: 0.65,
  });
  const torso = new THREE.Mesh(
    new THREE.CapsuleGeometry(0.55, 0.75, 10, 18),
    fabricMat
  );
  torso.scale.set(1.18, 1, 0.78);
  group.add(torso);
  for (const sx of [-0.72, 0.72]) {
    const sleeve = new THREE.Mesh(
      new THREE.CapsuleGeometry(0.16, 0.45, 6, 12),
      fabricMat
    );
    sleeve.position.set(sx, 0.18, 0);
    sleeve.rotation.z = sx < 0 ? 0.32 : -0.32;
    group.add(sleeve);
  }
  const placket = new THREE.Mesh(
    new THREE.BoxGeometry(0.16, 0.9, 0.06),
    new THREE.MeshStandardMaterial({ color: spec.placket, roughness: 0.4 })
  );
  placket.position.set(0, -0.02, 0.44);
  group.add(placket);
  return group;
}

const studioThumbCache = new Map<string, string>();

export function getStudioOptionThumbnails(): Record<string, string> {
  if (studioThumbCache.size >= STUDIO_OPTION_KEYS.length) {
    return Object.fromEntries(studioThumbCache.entries());
  }

  try {
    const size = 128;
    const renderer = new THREE.WebGLRenderer({
      alpha: true,
      antialias: true,
      preserveDrawingBuffer: true,
    });
    renderer.setSize(size, size);
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.25;

    const scene = new THREE.Scene();
    const camera = new THREE.PerspectiveCamera(36, 1, 0.1, 30);
    camera.position.set(0, 0.65, 3.2);
    camera.lookAt(0, 0, 0);

    scene.add(new THREE.HemisphereLight(0xfff1d6, 0x3b2316, 1.35));
    const keyLight = new THREE.DirectionalLight(0xffdfb0, 2.2);
    keyLight.position.set(2.5, 4, 4);
    scene.add(keyLight);
    const rim = new THREE.DirectionalLight(0xf59e0b, 1.35);
    rim.position.set(-3, 2, -2);
    scene.add(rim);

    const textures = new TextureLibrary();

    for (const optKey of STUDIO_OPTION_KEYS) {
      if (studioThumbCache.has(optKey)) continue;
      const model = buildStudioOptionMesh(optKey, textures);
      model.rotation.y = optKey.startsWith('facial_') || optKey.startsWith('skin_') ? 0.15 : 0.42;
      scene.add(model);
      renderer.render(scene, camera);
      studioThumbCache.set(optKey, renderer.domElement.toDataURL('image/png'));
      scene.remove(model);
      model.traverse((obj) => {
        const m = obj as THREE.Mesh;
        if (m.geometry) m.geometry.dispose();
        if (m.material) {
          const mats = Array.isArray(m.material) ? m.material : [m.material];
          mats.forEach((mat) => mat.dispose());
        }
      });
    }

    textures.dispose();
    renderer.dispose();
    renderer.getContext().getExtension('WEBGL_lose_context')?.loseContext();
  } catch {
    // Graceful fallback if WebGL unavailable
  }

  return Object.fromEntries(studioThumbCache.entries());
}
