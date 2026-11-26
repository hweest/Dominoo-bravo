import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import {
  buildCharacterRig,
  CharacterRig,
  getRigWorldAnchor,
  updateCharacterAnimation,
} from './CharacterBuilder';
import {
  computePlacementPreview,
  getValidSides,
  TILE_H,
  TILE_L,
  TILE_W,
} from './dominoEngine';
import { TextureLibrary } from './textures';
import {
  BoardState,
  CameraPreset,
  CharacterConfig,
  DEFAULT_CHARACTER,
  DominoTile,
  GameSnapshot,
  PlaySide,
} from './types';

export interface SceneCallbacks {
  onSelectTile: (tileId: string) => void;
  onPlaySide: (side: PlaySide) => void;
  onDrinkBeer: () => void;
  onDrawPozo: () => void;
}

interface AnimatedBoardTile {
  group: THREE.Group;
  targetPos: THREE.Vector3;
  startPos: THREE.Vector3;
  targetQuat: THREE.Quaternion;
  progress: number;
  slamDone: boolean;
}

interface BurstParticle {
  x: number;
  y: number;
  z: number;
  vx: number;
  vy: number;
  vz: number;
  life: number;
  maxLife: number;
}

const _v3A = new THREE.Vector3();
const _v3B = new THREE.Vector3();
const _v3Proj = new THREE.Vector3();
const _mouse = new THREE.Vector2();

const PLAYER_SEAT_POS = new THREE.Vector3(-5.15, -2.85, 4.2);
const PLAYER_SEAT_YAW = Math.atan2(5.15, -4.2);
const RIVAL_SEAT_POS = new THREE.Vector3(0, -2.85, -5.25);
const LEFT_SEAT_POS = new THREE.Vector3(-7.35, -2.85, 0);
const RIGHT_SEAT_POS = new THREE.Vector3(7.35, -2.85, 0);
const STUDIO_POS = new THREE.Vector3(0, -2.85, 14.5);

export class DominoScene {
  private container: HTMLElement;
  private callbacks: SceneCallbacks;
  private isSoftwareGl: boolean;
  private renderer: THREE.WebGLRenderer;
  private scene: THREE.Scene;
  private camera: THREE.PerspectiveCamera;
  private controls: OrbitControls;
  private textures = new TextureLibrary();
  private raycaster = new THREE.Raycaster();

  private clock = new THREE.Clock();
  private frameId = 0;
  private disposed = false;

  // Shared geometries & materials
  private dominoBodyGeo: THREE.BufferGeometry;
  private dominoFaceGeo: THREE.BufferGeometry;
  private pinGeo: THREE.BufferGeometry;
  private highlightRingGeo: THREE.BufferGeometry;
  private ivoryMat: THREE.MeshStandardMaterial;
  private brassMat: THREE.MeshStandardMaterial;
  private darkBackMat: THREE.MeshStandardMaterial;
  private mahoganyMat: THREE.MeshStandardMaterial;

  // Scene groups
  private boardGroup = new THREE.Group();
  private handGroup = new THREE.Group();
  private rivalGroup = new THREE.Group();
  private leftRivalGroup = new THREE.Group();
  private rightRivalGroup = new THREE.Group();
  private pozoGroup = new THREE.Group();
  private potGroup = new THREE.Group();
  private ghostGroup = new THREE.Group();
  private bottleStashGroup = new THREE.Group();
  private beerMugGroup = new THREE.Group();
  private beerRimMesh!: THREE.Mesh;
  private cigarPropGroup = new THREE.Group();
  private studioGroup = new THREE.Group();
  private auraRingMesh!: THREE.Mesh;
  private auraRingMat!: THREE.MeshBasicMaterial;
  private auraLight!: THREE.PointLight;

  // 3D Characters
  private playerRig!: CharacterRig;
  private rivalRig!: CharacterRig;
  private leftRivalRig!: CharacterRig;
  private rightRivalRig!: CharacterRig;
  private studioRig!: CharacterRig;
  private studioYaw = 0.2;
  private studioDragging = false;
  private studioLastX = 0;
  private currentCharConfig: CharacterConfig = DEFAULT_CHARACTER;
  private currentRivalKey = '';
  private currentLeftRivalKey = '';
  private currentRightRivalKey = '';
  private currentRivalSkin = '#d89b6c';
  private currentLeftRivalSkin = '#d89b6c';
  private currentRightRivalSkin = '#d89b6c';
  private currentEmpingue = 0;

  // Speech bubble DOM refs
  private playerBubbleEl: HTMLDivElement | null = null;
  private rivalBubbleEl: HTMLDivElement | null = null;

  // Interactive hit meshes
  private clickableObjects: THREE.Object3D[] = [];
  private handMeshes = new Map<string, THREE.Group>();
  private hoveredTileId: string | null = null;
  private hoveredType: 'tile' | 'ghost' | 'beer' | 'pozo' | null = null;

  // Board tile tracking
  private placedTileMap = new Map<string, AnimatedBoardTile>();

  // Particles
  private auraPoints!: THREE.Points;
  private auraPositions!: Float32Array;
  private auraSpeeds!: Float32Array;
  private burstPoints!: THREE.Points;
  private burstPositions!: Float32Array;
  private bursts: BurstParticle[] = [];

  // Camera & juice state
  private cameraTransitionActive = false;
  private isTitleMode = true;
  private isStudioMode = false;
  private desiredCamPos = new THREE.Vector3(0, 7.6, 8.8);
  private desiredCamTarget = new THREE.Vector3(0, 0.2, 0.35);
  private shakeIntensity = 0;
  private beerAnimTimer = 0;
  private currentAuraLevel = 0;
  private lastRaycastTime = 0;

  private snapshot: GameSnapshot | null = null;

  constructor(container: HTMLElement, callbacks: SceneCallbacks) {
    this.container = container;
    this.callbacks = callbacks;

    this.isSoftwareGl = (() => {
      const probe = document.createElement('canvas').getContext('webgl2');
      if (!probe) return true;
      const ext = probe.getExtension('WEBGL_debug_renderer_info');
      const param = ext ? ext.UNMASKED_RENDERER_WEBGL : probe.RENDERER;
      const gpu = String(probe.getParameter(param));
      probe.getExtension('WEBGL_lose_context')?.loseContext();
      return /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(gpu);
    })();

    this.renderer = new THREE.WebGLRenderer({
      antialias: !this.isSoftwareGl,
      powerPreference: 'high-performance',
    });
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.12;
    this.renderer.setPixelRatio(
      this.isSoftwareGl ? 1 : Math.min(window.devicePixelRatio, 2)
    );
    this.renderer.shadowMap.enabled = !this.isSoftwareGl;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;

    const width = container.clientWidth || window.innerWidth;
    const height = container.clientHeight || window.innerHeight;
    this.renderer.setSize(width, height);
    container.appendChild(this.renderer.domElement);

    this.textures.setMaxAnisotropy(
      this.renderer.capabilities.getMaxAnisotropy()
    );

    this.scene = new THREE.Scene();
    this.scene.background = new THREE.Color(0x100a08);
    this.scene.fog = new THREE.FogExp2(0x100a08, 0.032);

    const pmrem = new THREE.PMREMGenerator(this.renderer);
    this.scene.environment = pmrem.fromScene(
      new RoomEnvironment(),
      0.04
    ).texture;
    pmrem.dispose();

    this.camera = new THREE.PerspectiveCamera(44, width / height, 0.1, 80);
    this.camera.position.set(0, 7.6, 8.8);

    this.controls = new OrbitControls(this.camera, this.renderer.domElement);
    this.controls.enableDamping = !this.isSoftwareGl;
    this.controls.dampingFactor = 0.06;
    this.controls.minPolarAngle = 0.15;
    this.controls.maxPolarAngle = Math.PI / 2 - 0.06;
    this.controls.minDistance = 3.2;
    this.controls.maxDistance = 16;
    this.controls.target.set(0, 0.2, 0.35);
    this.controls.addEventListener('start', () => {
      this.cameraTransitionActive = false;
    });

    this.dominoBodyGeo = this.createBeveledDominoGeometry();
    this.dominoFaceGeo = new THREE.PlaneGeometry(TILE_W * 0.92, TILE_L * 0.92);
    this.dominoFaceGeo.rotateX(-Math.PI / 2);
    this.pinGeo = new THREE.CylinderGeometry(0.025, 0.025, 0.018, 16);
    this.highlightRingGeo = new THREE.PlaneGeometry(TILE_W + 0.12, TILE_L + 0.12);
    this.highlightRingGeo.rotateX(-Math.PI / 2);

    this.ivoryMat = new THREE.MeshPhysicalMaterial({
      color: 0xf4ebd9,
      roughness: 0.26,
      metalness: 0.04,
      clearcoat: 0.45,
      clearcoatRoughness: 0.2,
    });
    this.brassMat = new THREE.MeshStandardMaterial({
      color: 0xd9a441,
      roughness: 0.2,
      metalness: 0.92,
    });
    this.darkBackMat = new THREE.MeshStandardMaterial({
      color: 0x26150e,
      roughness: 0.45,
      metalness: 0.08,
    });
    this.mahoganyMat = new THREE.MeshStandardMaterial({
      map: this.textures.createMahoganyTexture(),
      roughness: 0.38,
      metalness: 0.08,
    });

    this.setupLighting();
    this.buildCantinaEnvironment();
    this.buildDominoTable();
    this.buildBeerMugAndCoaster();
    this.buildCigarProp();
    this.buildCharacterStudioPedestal();
    this.buildAuraSystem();
    this.buildBurstParticles();

    // Characters
    this.playerRig = buildCharacterRig(this.currentCharConfig, this.mahoganyMat, false);
    this.playerRig.root.position.copy(PLAYER_SEAT_POS);
    this.playerRig.root.rotation.y = PLAYER_SEAT_YAW;
    this.scene.add(this.playerRig.root);

    this.rivalRig = buildCharacterRig(DEFAULT_CHARACTER, this.mahoganyMat, false);
    this.rivalRig.root.position.copy(RIVAL_SEAT_POS);
    this.rivalRig.root.rotation.y = 0;
    this.scene.add(this.rivalRig.root);

    this.leftRivalRig = buildCharacterRig(DEFAULT_CHARACTER, this.mahoganyMat, false);
    this.leftRivalRig.root.position.copy(LEFT_SEAT_POS);
    this.leftRivalRig.root.rotation.y = Math.PI / 2;
    this.leftRivalRig.root.visible = false;
    this.scene.add(this.leftRivalRig.root);

    this.rightRivalRig = buildCharacterRig(DEFAULT_CHARACTER, this.mahoganyMat, false);
    this.rightRivalRig.root.position.copy(RIGHT_SEAT_POS);
    this.rightRivalRig.root.rotation.y = -Math.PI / 2;
    this.rightRivalRig.root.visible = false;
    this.scene.add(this.rightRivalRig.root);

    this.studioRig = buildCharacterRig(this.currentCharConfig, this.mahoganyMat, true);
    this.studioRig.root.position.set(STUDIO_POS.x, STUDIO_POS.y + 0.22, STUDIO_POS.z);
    this.studioRig.root.rotation.y = this.studioYaw;
    this.scene.add(this.studioRig.root);

    this.scene.add(this.boardGroup);
    this.scene.add(this.handGroup);
    this.scene.add(this.rivalGroup);
    this.scene.add(this.leftRivalGroup);
    this.scene.add(this.rightRivalGroup);
    this.scene.add(this.pozoGroup);
    this.scene.add(this.potGroup);
    this.scene.add(this.ghostGroup);
    this.scene.add(this.bottleStashGroup);
    this.scene.add(this.cigarPropGroup);
    this.scene.add(this.studioGroup);

    if (!this.isSoftwareGl) {
      this.renderer.compile(this.scene, this.camera);
    }

    this.bindEvents();
    this.startLoop();
  }

  public setSpeechBubbleElements(
    playerEl: HTMLDivElement | null,
    rivalEl: HTMLDivElement | null
  ) {
    this.playerBubbleEl = playerEl;
    this.rivalBubbleEl = rivalEl;
  }

  public rotateStudioCharacter(deltaYaw: number) {
    this.studioYaw += deltaYaw;
  }

  public triggerEmpingueAnim() {
    this.playerRig.empingueTimer = 0.95;
    this.shakeIntensity = Math.max(this.shakeIntensity, 0.22);
    this.spawnSlamBurst(-4.4, 0.35, 3.6, 22);
  }

  private rebuildPlayerCharacters(config: CharacterConfig) {
    this.currentCharConfig = config;
    const prevThrow = this.playerRig.throwTimer;
    const prevDrink = this.playerRig.drinkTimer;
    const prevEmp = this.playerRig.empingueTimer;

    this.disposeObjectTree(this.playerRig.root);
    this.scene.remove(this.playerRig.root);
    this.playerRig = buildCharacterRig(config, this.mahoganyMat, false);
    this.playerRig.root.position.copy(PLAYER_SEAT_POS);
    this.playerRig.root.rotation.y = PLAYER_SEAT_YAW;
    this.playerRig.throwTimer = prevThrow;
    this.playerRig.drinkTimer = prevDrink;
    this.playerRig.empingueTimer = prevEmp;
    this.scene.add(this.playerRig.root);

    this.disposeObjectTree(this.studioRig.root);
    this.scene.remove(this.studioRig.root);
    this.studioRig = buildCharacterRig(config, this.mahoganyMat, true);
    this.studioRig.root.position.set(STUDIO_POS.x, STUDIO_POS.y + 0.22, STUDIO_POS.z);
    this.studioRig.root.rotation.y = this.studioYaw;
    this.scene.add(this.studioRig.root);
  }

  private rebuildRivalCharacter(config: CharacterConfig) {
    this.currentRivalSkin = config.skinColor;
    this.disposeObjectTree(this.rivalRig.root);
    this.scene.remove(this.rivalRig.root);

    this.rivalRig = buildCharacterRig(config, this.mahoganyMat, false);
    this.rivalRig.root.position.copy(RIVAL_SEAT_POS);
    this.rivalRig.root.rotation.y = 0;
    this.scene.add(this.rivalRig.root);
  }

  private rebuildSideCharacter(
    side: 'left' | 'right',
    config: CharacterConfig
  ) {
    if (side === 'left') {
      this.currentLeftRivalSkin = config.skinColor;
      this.disposeObjectTree(this.leftRivalRig.root);
      this.scene.remove(this.leftRivalRig.root);
      this.leftRivalRig = buildCharacterRig(config, this.mahoganyMat, false);
      this.leftRivalRig.root.position.copy(LEFT_SEAT_POS);
      this.leftRivalRig.root.rotation.y = Math.PI / 2;
      this.scene.add(this.leftRivalRig.root);
    } else {
      this.currentRightRivalSkin = config.skinColor;
      this.disposeObjectTree(this.rightRivalRig.root);
      this.scene.remove(this.rightRivalRig.root);
      this.rightRivalRig = buildCharacterRig(config, this.mahoganyMat, false);
      this.rightRivalRig.root.position.copy(RIGHT_SEAT_POS);
      this.rightRivalRig.root.rotation.y = -Math.PI / 2;
      this.scene.add(this.rightRivalRig.root);
    }
  }

  private disposeObjectTree(group: THREE.Object3D) {
    group.traverse((obj) => {
      const mesh = obj as THREE.Mesh;
      if (
        mesh.geometry &&
        mesh.geometry !== this.dominoBodyGeo &&
        mesh.geometry !== this.dominoFaceGeo &&
        mesh.geometry !== this.pinGeo &&
        mesh.geometry !== this.highlightRingGeo
      ) {
        mesh.geometry.dispose();
      }
      if (mesh.material) {
        const mats = Array.isArray(mesh.material)
          ? mesh.material
          : [mesh.material];
        mats.forEach((m) => {
          if (
            m !== this.ivoryMat &&
            m !== this.brassMat &&
            m !== this.darkBackMat &&
            m !== this.mahoganyMat
          ) {
            m.dispose();
          }
        });
      }
    });
  }

  private createBeveledDominoGeometry(): THREE.BufferGeometry {
    const hw = TILE_W / 2 - 0.02;
    const hl = TILE_L / 2 - 0.02;
    const r = 0.04;
    const shape = new THREE.Shape();
    shape.moveTo(-hw + r, -hl);
    shape.lineTo(hw - r, -hl);
    shape.quadraticCurveTo(hw, -hl, hw, -hl + r);
    shape.lineTo(hw, hl - r);
    shape.quadraticCurveTo(hw, hl, hw - r, hl);
    shape.lineTo(-hw + r, hl);
    shape.quadraticCurveTo(-hw, hl, -hw, hl - r);
    shape.lineTo(-hw, -hl + r);
    shape.quadraticCurveTo(-hw, -hl, -hw + r, -hl);

    const extrude = new THREE.ExtrudeGeometry(shape, {
      depth: TILE_H - 0.03,
      bevelEnabled: true,
      bevelThickness: 0.015,
      bevelSize: 0.018,
      bevelSegments: 2,
      curveSegments: 6,
    });
    extrude.rotateX(-Math.PI / 2);
    extrude.center();
    return extrude;
  }

  private setupLighting() {
    const hemi = new THREE.HemisphereLight(0x8aa2c8, 0x2b1710, 0.8);
    this.scene.add(hemi);

    const keySpot = new THREE.SpotLight(
      0xffcf87,
      48,
      26,
      Math.PI / 2.9,
      0.55,
      1.6
    );
    keySpot.position.set(0.4, 7.6, 0.8);
    keySpot.target.position.set(0, 0, 0.3);
    keySpot.castShadow = !this.isSoftwareGl;
    keySpot.shadow.mapSize.set(1024, 1024);
    keySpot.shadow.bias = -0.0005;
    keySpot.shadow.normalBias = 0.02;
    this.scene.add(keySpot);
    this.scene.add(keySpot.target);

    const rimDir = new THREE.DirectionalLight(0xff8e42, 1.15);
    rimDir.position.set(-4, 5.5, -7);
    rimDir.castShadow = !this.isSoftwareGl;
    rimDir.shadow.mapSize.set(512, 512);
    rimDir.shadow.camera.left = -8;
    rimDir.shadow.camera.right = 8;
    rimDir.shadow.camera.top = 8;
    rimDir.shadow.camera.bottom = -8;
    rimDir.shadow.bias = -0.0005;
    this.scene.add(rimDir);

    const frontFill = new THREE.DirectionalLight(0xb8c7e0, 0.52);
    frontFill.position.set(4, 4, 8);
    this.scene.add(frontFill);

    this.auraLight = new THREE.PointLight(0xfbbf24, 0, 8, 1.8);
    this.auraLight.position.set(0, 1.1, 4.1);
    this.scene.add(this.auraLight);
  }

  private buildCharacterStudioPedestal() {
    this.studioGroup.position.copy(STUDIO_POS);

    const baseWood = new THREE.Mesh(
      new THREE.CylinderGeometry(1.75, 1.95, 0.22, 36),
      this.mahoganyMat
    );
    baseWood.position.y = 0.11;
    baseWood.receiveShadow = true;
    this.studioGroup.add(baseWood);

    const brassTrim = new THREE.Mesh(
      new THREE.TorusGeometry(1.76, 0.045, 10, 48),
      this.brassMat
    );
    brassTrim.rotation.x = Math.PI / 2;
    brassTrim.position.y = 0.21;
    this.studioGroup.add(brassTrim);

    // Dedicated warm studio front & rim lights
    const studioKey = new THREE.PointLight(0xffe2b0, 18, 14, 1.4);
    studioKey.position.set(2.2, 4.2, 4.5);
    this.studioGroup.add(studioKey);

    const studioRim = new THREE.PointLight(0xf59e0b, 14, 12, 1.5);
    studioRim.position.set(-2.5, 4.5, -2.5);
    this.studioGroup.add(studioRim);
  }

  private buildCantinaEnvironment() {
    const floorTex = this.textures.createFloorTexture();
    const floorMat = new THREE.MeshStandardMaterial({
      map: floorTex,
      roughness: 0.78,
      metalness: 0.05,
    });
    const floor = new THREE.Mesh(new THREE.PlaneGeometry(58, 58), floorMat);
    floor.rotation.x = -Math.PI / 2;
    floor.position.y = -2.85;
    floor.receiveShadow = true;
    this.scene.add(floor);

    const shadowTex = this.textures.createContactShadowTexture();
    const tableShadow = new THREE.Mesh(
      new THREE.PlaneGeometry(16, 12),
      new THREE.MeshBasicMaterial({
        map: shadowTex,
        transparent: true,
        opacity: 0.7,
        depthWrite: false,
      })
    );
    tableShadow.rotation.x = -Math.PI / 2;
    tableShadow.position.y = -2.83;
    this.scene.add(tableShadow);

    const lampGroup = new THREE.Group();
    lampGroup.position.set(0, 7.6, 0.5);

    const cord = new THREE.Mesh(
      new THREE.CylinderGeometry(0.035, 0.035, 4.0, 8),
      this.brassMat
    );
    cord.position.y = 2.0;
    lampGroup.add(cord);

    const shadePoints = [
      new THREE.Vector2(0.18, 0.55),
      new THREE.Vector2(0.45, 0.42),
      new THREE.Vector2(1.15, 0.06),
      new THREE.Vector2(1.22, 0.0),
      new THREE.Vector2(1.14, -0.02),
    ];
    const shadeGeo = new THREE.LatheGeometry(shadePoints, 28);
    const shadeMat = new THREE.MeshStandardMaterial({
      color: 0x7c2d12,
      roughness: 0.35,
      metalness: 0.72,
      side: THREE.DoubleSide,
    });
    const shade = new THREE.Mesh(shadeGeo, shadeMat);
    lampGroup.add(shade);

    const bulb = new THREE.Mesh(
      new THREE.SphereGeometry(0.22, 16, 16),
      new THREE.MeshStandardMaterial({
        color: 0xffedd5,
        emissive: 0xffb347,
        emissiveIntensity: 3.0,
      })
    );
    bulb.position.y = 0.05;
    lampGroup.add(bulb);
    this.scene.add(lampGroup);

    const barGroup = new THREE.Group();
    barGroup.position.set(0, -2.85, -10.5);

    const backWall = new THREE.Mesh(
      new THREE.BoxGeometry(24, 9.5, 0.5),
      new THREE.MeshStandardMaterial({ color: 0x1a0f0b, roughness: 0.9 })
    );
    backWall.position.set(0, 4.75, -1.2);
    barGroup.add(backWall);

    const counter = new THREE.Mesh(
      new THREE.BoxGeometry(16, 2.2, 1.4),
      this.mahoganyMat
    );
    counter.position.set(0, 1.1, 0.8);
    barGroup.add(counter);

    const bottleColors = [0x92400e, 0x065f46, 0x7f1d1d, 0xb45309, 0x1e3a8a];
    for (let shelfIdx = 0; shelfIdx < 2; shelfIdx++) {
      const sy = 3.2 + shelfIdx * 1.45;
      const shelf = new THREE.Mesh(
        new THREE.BoxGeometry(12.5, 0.14, 0.7),
        this.mahoganyMat
      );
      shelf.position.set(0, sy, -0.65);
      barGroup.add(shelf);

      for (let b = -5; b <= 5; b++) {
        if (b === 0) continue;
        const bColor = bottleColors[Math.abs(b + shelfIdx) % bottleColors.length];
        const bMat = new THREE.MeshStandardMaterial({
          color: bColor,
          roughness: 0.18,
          metalness: 0.15,
        });
        const bottle = new THREE.Mesh(
          new THREE.CylinderGeometry(0.11, 0.13, 0.68, 10),
          bMat
        );
        bottle.position.set(b * 0.95 + (shelfIdx % 2) * 0.3, sy + 0.42, -0.65);
        barGroup.add(bottle);

        const neck = new THREE.Mesh(
          new THREE.CylinderGeometry(0.045, 0.09, 0.24, 10),
          bMat
        );
        neck.position.set(bottle.position.x, sy + 0.85, -0.65);
        barGroup.add(neck);
      }
    }

    const barLight = new THREE.PointLight(0xff8c24, 12, 16, 1.8);
    barLight.position.set(0, 4.3, 0.2);
    barGroup.add(barLight);

    this.scene.add(barGroup);
  }

  private buildDominoTable() {
    const tableGroup = new THREE.Group();
    const feltMat = new THREE.MeshPhysicalMaterial({
      map: this.textures.createFeltTexture(),
      roughness: 0.92,
      metalness: 0.0,
      sheen: 0.7,
      sheenRoughness: 0.75,
      sheenColor: new THREE.Color(0x34d399),
    });

    const tableW = 12.2;
    const tableD = 7.8;

    const feltBed = new THREE.Mesh(
      new THREE.BoxGeometry(tableW - 0.8, 0.18, tableD - 0.8),
      feltMat
    );
    feltBed.position.y = -0.09;
    feltBed.receiveShadow = true;
    tableGroup.add(feltBed);

    const apron = new THREE.Mesh(
      new THREE.BoxGeometry(tableW - 0.3, 0.52, tableD - 0.3),
      this.mahoganyMat
    );
    apron.position.y = -0.35;
    apron.castShadow = true;
    apron.receiveShadow = true;
    tableGroup.add(apron);

    const railH = 0.28;
    const railThick = 0.55;
    const northRail = new THREE.Mesh(
      new THREE.BoxGeometry(tableW + 0.3, railH, railThick),
      this.mahoganyMat
    );
    northRail.position.set(0, 0.05, -(tableD / 2 - railThick / 2 + 0.05));
    northRail.castShadow = true;
    northRail.receiveShadow = true;
    tableGroup.add(northRail);

    const southRail = northRail.clone();
    southRail.position.z = tableD / 2 - railThick / 2 + 0.05;
    tableGroup.add(southRail);

    const westRail = new THREE.Mesh(
      new THREE.BoxGeometry(railThick, railH, tableD - 0.8),
      this.mahoganyMat
    );
    westRail.position.set(-(tableW / 2 - railThick / 2 + 0.05), 0.05, 0);
    westRail.castShadow = true;
    westRail.receiveShadow = true;
    tableGroup.add(westRail);

    const eastRail = westRail.clone();
    eastRail.position.x = tableW / 2 - railThick / 2 + 0.05;
    tableGroup.add(eastRail);

    const cornerOffsets = [
      [-1, -1],
      [1, -1],
      [-1, 1],
      [1, 1],
    ];
    for (const [sx, sz] of cornerOffsets) {
      const plate = new THREE.Mesh(
        new THREE.BoxGeometry(0.68, 0.31, 0.68),
        this.brassMat
      );
      plate.position.set(
        sx * (tableW / 2 - 0.16),
        0.055,
        sz * (tableD / 2 - 0.16)
      );
      tableGroup.add(plate);
    }

    const legPoints = [
      new THREE.Vector2(0.14, 0.0),
      new THREE.Vector2(0.24, 0.18),
      new THREE.Vector2(0.17, 0.7),
      new THREE.Vector2(0.27, 1.4),
      new THREE.Vector2(0.22, 2.0),
      new THREE.Vector2(0.28, 2.35),
    ];
    const legGeo = new THREE.LatheGeometry(legPoints, 16);
    for (const [sx, sz] of cornerOffsets) {
      const leg = new THREE.Mesh(legGeo, this.mahoganyMat);
      leg.position.set(sx * (tableW / 2 - 0.9), -2.85, sz * (tableD / 2 - 0.9));
      leg.castShadow = true;
      tableGroup.add(leg);
    }

    const playerRack = new THREE.Mesh(
      new THREE.BoxGeometry(6.8, 0.14, 0.56),
      this.mahoganyMat
    );
    playerRack.position.set(0, 0.07, 4.35);
    playerRack.castShadow = true;
    playerRack.receiveShadow = true;
    tableGroup.add(playerRack);

    const rackLip = new THREE.Mesh(
      new THREE.BoxGeometry(6.8, 0.18, 0.1),
      this.brassMat
    );
    rackLip.position.set(0, 0.1, 4.58);
    tableGroup.add(rackLip);

    const rivalRack = new THREE.Mesh(
      new THREE.BoxGeometry(6.2, 0.14, 0.5),
      this.mahoganyMat
    );
    rivalRack.position.set(0, 0.07, -4.25);
    rivalRack.castShadow = true;
    tableGroup.add(rivalRack);

    this.scene.add(tableGroup);
  }

  private buildBeerMugAndCoaster() {
    const coasterGroup = new THREE.Group();
    coasterGroup.position.set(4.75, 0, 2.85);

    const coaster = new THREE.Mesh(
      new THREE.CylinderGeometry(0.58, 0.62, 0.05, 24),
      this.mahoganyMat
    );
    coaster.position.y = 0.025;
    coaster.receiveShadow = true;
    coasterGroup.add(coaster);

    const coasterRim = new THREE.Mesh(
      new THREE.TorusGeometry(0.58, 0.02, 8, 32),
      this.brassMat
    );
    coasterRim.rotation.x = Math.PI / 2;
    coasterRim.position.y = 0.048;
    coasterGroup.add(coasterRim);

    this.scene.add(coasterGroup);

    this.beerMugGroup.position.set(4.75, 0.05, 2.85);

    const glassProfile = [
      new THREE.Vector2(0.0, 0.0),
      new THREE.Vector2(0.38, 0.0),
      new THREE.Vector2(0.41, 0.12),
      new THREE.Vector2(0.39, 0.98),
      new THREE.Vector2(0.42, 1.08),
      new THREE.Vector2(0.36, 1.08),
      new THREE.Vector2(0.34, 0.14),
      new THREE.Vector2(0.0, 0.14),
    ];
    const mugGlassGeo = new THREE.LatheGeometry(glassProfile, 24);
    const glassMat = new THREE.MeshPhysicalMaterial({
      color: 0xf8fafc,
      roughness: 0.09,
      metalness: 0.02,
      transmission: this.isSoftwareGl ? 0 : 0.84,
      transparent: true,
      opacity: this.isSoftwareGl ? 0.38 : 1,
      ior: 1.52,
      thickness: 0.35,
      depthWrite: false,
    });
    const mugGlass = new THREE.Mesh(mugGlassGeo, glassMat);
    mugGlass.renderOrder = 3;
    mugGlass.castShadow = true;
    mugGlass.userData = { interactType: 'beer' };
    this.beerMugGroup.add(mugGlass);

    this.beerRimMesh = new THREE.Mesh(
      new THREE.TorusGeometry(0.39, 0.035, 10, 24),
      this.brassMat
    );
    this.beerRimMesh.rotation.x = Math.PI / 2;
    this.beerRimMesh.position.y = 1.08;
    this.beerRimMesh.visible = false;
    this.beerMugGroup.add(this.beerRimMesh);

    const handleCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(0.38, 0.88, 0),
      new THREE.Vector3(0.66, 0.82, 0),
      new THREE.Vector3(0.68, 0.52, 0),
      new THREE.Vector3(0.64, 0.25, 0),
      new THREE.Vector3(0.38, 0.22, 0),
    ]);
    const handleMesh = new THREE.Mesh(
      new THREE.TubeGeometry(handleCurve, 16, 0.055, 10, false),
      glassMat
    );
    handleMesh.userData = { interactType: 'beer' };
    this.beerMugGroup.add(handleMesh);

    const beerMat = new THREE.MeshPhysicalMaterial({
      color: 0xd97706,
      emissive: 0x78350f,
      emissiveIntensity: 0.35,
      roughness: 0.12,
      metalness: 0.0,
      clearcoat: 0.6,
    });
    const liquid = new THREE.Mesh(
      new THREE.CylinderGeometry(0.34, 0.33, 0.72, 20),
      beerMat
    );
    liquid.position.y = 0.5;
    liquid.userData = { interactType: 'beer' };
    this.beerMugGroup.add(liquid);

    const foamMat = new THREE.MeshStandardMaterial({
      color: 0xfffbeb,
      roughness: 0.85,
      metalness: 0.0,
    });
    const foam = new THREE.Mesh(
      new THREE.CylinderGeometry(0.365, 0.345, 0.22, 20),
      foamMat
    );
    foam.position.y = 0.94;
    foam.userData = { interactType: 'beer' };
    this.beerMugGroup.add(foam);

    const mugHit = new THREE.Mesh(
      new THREE.CylinderGeometry(0.65, 0.65, 1.3, 12),
      new THREE.MeshBasicMaterial({ visible: false })
    );
    mugHit.position.y = 0.65;
    mugHit.userData = { interactType: 'beer' };
    this.beerMugGroup.add(mugHit);

    this.scene.add(this.beerMugGroup);
  }

  private buildCigarProp() {
    this.cigarPropGroup.position.set(3.45, 0.02, 3.1);
    const tray = new THREE.Mesh(
      new THREE.CylinderGeometry(0.32, 0.36, 0.09, 20),
      this.brassMat
    );
    tray.position.y = 0.045;
    this.cigarPropGroup.add(tray);

    const cigar = new THREE.Mesh(
      new THREE.CylinderGeometry(0.04, 0.042, 0.48, 10),
      new THREE.MeshStandardMaterial({ color: 0x5c3317, roughness: 0.82 })
    );
    cigar.rotation.z = Math.PI / 2 - 0.12;
    cigar.rotation.y = 0.4;
    cigar.position.set(0.08, 0.12, 0);
    this.cigarPropGroup.add(cigar);

    const ember = new THREE.Mesh(
      new THREE.SphereGeometry(0.042, 8, 8),
      new THREE.MeshStandardMaterial({
        color: 0xff4500,
        emissive: 0xff5500,
        emissiveIntensity: 2.5,
      })
    );
    ember.position.set(0.28, 0.15, -0.09);
    this.cigarPropGroup.add(ember);
    this.cigarPropGroup.visible = false;
  }

  private buildAuraSystem() {
    this.auraRingMat = new THREE.MeshBasicMaterial({
      color: 0xfbbf24,
      transparent: true,
      opacity: 0.0,
      side: THREE.DoubleSide,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    });
    this.auraRingMesh = new THREE.Mesh(
      new THREE.RingGeometry(2.6, 4.15, 48),
      this.auraRingMat
    );
    this.auraRingMesh.rotation.x = -Math.PI / 2;
    this.auraRingMesh.position.set(0, 0.025, 4.35);
    this.scene.add(this.auraRingMesh);

    const count = 80;
    this.auraPositions = new Float32Array(count * 3);
    this.auraSpeeds = new Float32Array(count);
    for (let i = 0; i < count; i++) {
      this.resetAuraParticle(i, true);
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(this.auraPositions, 3));
    const mat = new THREE.PointsMaterial({
      size: 0.24,
      map: this.textures.createSparkTexture(),
      transparent: true,
      opacity: 0.0,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      color: 0xfbbf24,
    });
    this.auraPoints = new THREE.Points(geo, mat);
    this.auraPoints.frustumCulled = false;
    this.scene.add(this.auraPoints);
  }

  private resetAuraParticle(i: number, randomY = false) {
    const angle = Math.random() * Math.PI * 2;
    const rx = 1.2 + Math.random() * 2.8;
    const rz = 0.4 + Math.random() * 0.7;
    this.auraPositions[i * 3] = Math.cos(angle) * rx;
    this.auraPositions[i * 3 + 1] = randomY ? Math.random() * 2.2 : 0.05;
    this.auraPositions[i * 3 + 2] = 4.35 + Math.sin(angle) * rz;
    this.auraSpeeds[i] = 0.45 + Math.random() * 0.85;
  }

  private buildBurstParticles() {
    const maxCount = 60;
    this.burstPositions = new Float32Array(maxCount * 3);
    for (let i = 0; i < maxCount; i++) {
      this.burstPositions[i * 3 + 1] = -999;
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute(
      'position',
      new THREE.BufferAttribute(this.burstPositions, 3)
    );
    const mat = new THREE.PointsMaterial({
      size: 0.22,
      map: this.textures.createSparkTexture(),
      transparent: true,
      opacity: 0.9,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      color: 0xfde68a,
    });
    this.burstPoints = new THREE.Points(geo, mat);
    this.burstPoints.frustumCulled = false;
    this.scene.add(this.burstPoints);
  }

  private spawnSlamBurst(x: number, y: number, z: number, count = 18) {
    for (let i = 0; i < count; i++) {
      const angle = Math.random() * Math.PI * 2;
      const speed = 1.2 + Math.random() * 2.4;
      this.bursts.push({
        x,
        y: y + 0.08,
        z,
        vx: Math.cos(angle) * speed,
        vy: 1.0 + Math.random() * 2.0,
        vz: Math.sin(angle) * speed,
        life: 0,
        maxLife: 0.35 + Math.random() * 0.25,
      });
    }
  }

  private createDominoMesh(
    tile: DominoTile | null,
    faceUp: boolean,
    highlightMode: 'none' | 'playable' | 'selected' | 'best' | 'revealed' | 'imperial'
  ): THREE.Group {
    const group = new THREE.Group();

    const body = new THREE.Mesh(this.dominoBodyGeo, this.ivoryMat);
    body.castShadow = true;
    body.receiveShadow = true;
    group.add(body);

    if (faceUp && tile) {
      const faceTex = this.textures.getDominoFaceTexture(tile.a, tile.b);
      const faceMat = new THREE.MeshStandardMaterial({
        map: faceTex,
        roughness: 0.32,
        metalness: 0.02,
        polygonOffset: true,
        polygonOffsetFactor: -1,
        polygonOffsetUnits: -1,
      });
      const face = new THREE.Mesh(this.dominoFaceGeo, faceMat);
      face.position.y = TILE_H / 2 + 0.002;
      face.receiveShadow = true;
      group.add(face);

      const pin = new THREE.Mesh(this.pinGeo, this.brassMat);
      pin.position.y = TILE_H / 2 + 0.004;
      group.add(pin);
    } else {
      const backPlate = new THREE.Mesh(this.dominoFaceGeo, this.darkBackMat);
      backPlate.position.y = TILE_H / 2 + 0.002;
      group.add(backPlate);
    }

    if (highlightMode !== 'none') {
      let color = 0xfbbf24;
      let opacity = 0.55;
      if (highlightMode === 'selected') {
        color = 0xfef08a;
        opacity = 0.92;
      } else if (highlightMode === 'best') {
        color = 0x34d399;
        opacity = 0.85;
      } else if (highlightMode === 'revealed') {
        color = 0xf97316;
        opacity = 0.7;
      } else if (highlightMode === 'imperial') {
        color = 0xfacc15;
        opacity = 0.4;
      }
      const ringMat = new THREE.MeshBasicMaterial({
        color,
        transparent: true,
        opacity,
        side: THREE.DoubleSide,
        depthWrite: false,
      });
      const ring = new THREE.Mesh(this.highlightRingGeo, ringMat);
      ring.position.y = -TILE_H / 2 + 0.004;
      group.add(ring);
    }

    return group;
  }

  private clearGroupChildren(group: THREE.Group) {
    while (group.children.length > 0) {
      const child = group.children[0];
      group.remove(child);
      this.disposeObjectTree(child);
    }
  }

  public syncState(snap: GameSnapshot) {
    const prevAura = this.snapshot?.aura ?? 0;
    const prevBeers = this.snapshot?.beersDrunk ?? 0;
    const prevRound = this.snapshot?.roundNumber ?? 0;

    if (
      JSON.stringify(snap.character) !== JSON.stringify(this.currentCharConfig)
    ) {
      this.rebuildPlayerCharacters(snap.character);
    }

    const northConfig =
      snap.matchFormat === '2v2' && snap.partner
        ? snap.partner.avatar
        : snap.rival.avatar;
    const northName =
      snap.matchFormat === '2v2' && snap.partner
        ? snap.partner.name
        : snap.rival.id;
    const rivalKey = `${northName}-${JSON.stringify(northConfig)}`;
    if (rivalKey !== this.currentRivalKey) {
      this.currentRivalKey = rivalKey;
      this.rebuildRivalCharacter(northConfig);
    }

    const is2v2 = snap.matchFormat === '2v2';
    if (is2v2 && snap.leftRival) {
      const lKey = `${snap.leftRival.name}-${JSON.stringify(snap.leftRival.avatar)}`;
      if (lKey !== this.currentLeftRivalKey) {
        this.currentLeftRivalKey = lKey;
        this.rebuildSideCharacter('left', snap.leftRival.avatar);
      }
    }
    if (is2v2 && snap.rightRival) {
      const rKey = `${snap.rightRival.name}-${JSON.stringify(snap.rightRival.avatar)}`;
      if (rKey !== this.currentRightRivalKey) {
        this.currentRightRivalKey = rKey;
        this.rebuildSideCharacter('right', snap.rightRival.avatar);
      }
    }
    this.leftRivalRig.root.visible = is2v2 && Boolean(snap.leftRival);
    this.rightRivalRig.root.visible = is2v2 && Boolean(snap.rightRival);

    const wasStudio = this.isStudioMode;
    this.isStudioMode = snap.phase === 'studio';
    this.isTitleMode = snap.phase === 'title';

    if (this.isStudioMode && !wasStudio) {
      this.updateStudioCameraTargets();
      this.cameraTransitionActive = true;
      // Snap near studio immediately if coming from far table angle so user sees full body right away
      this.camera.position.copy(this.desiredCamPos);
      this.controls.target.copy(this.desiredCamTarget);
      this.controls.maxDistance = 28;
      this.controls.update();
    } else if (!this.isStudioMode && wasStudio) {
      this.controls.maxDistance = 16;
      this.setCameraPreset('table');
    }

    // Shop props visibility
    this.cigarPropGroup.visible = snap.equippedProps.includes('prop_habano');
    this.beerRimMesh.visible = snap.equippedProps.includes('prop_tarro_maestro');

    this.snapshot = snap;
    this.currentAuraLevel = snap.aura;
    this.currentEmpingue = snap.empingue;

    if (snap.beersDrunk > prevBeers || snap.aura > prevAura) {
      this.beerAnimTimer = 0.95;
      this.playerRig.drinkTimer = 0.95;
      if (snap.empingue >= 45) {
        this.playerRig.empingueTimer = 0.75;
      }
      this.spawnSlamBurst(4.75, 0.8, 2.85, 22);
    }
    if (snap.rivalRattled && this.rivalRig.wobbleTimer <= 0) {
      this.rivalRig.wobbleTimer = 0.9;
    }

    if (snap.board.placed.length === 0 || snap.roundNumber !== prevRound) {
      this.clearGroupChildren(this.boardGroup);
      this.placedTileMap.clear();
    }

    this.syncBoardTiles(snap.board, snap.phase !== 'title');
    this.syncPlayerHand(snap);
    this.syncRivalHand(snap);
    this.syncPozo(snap);
    this.syncPotChips(snap);
    this.syncGhosts(snap);
    this.syncBeerBottleStash(snap.beersDrunk);
    this.rebuildClickableList();
  }

  private syncBoardTiles(board: BoardState, animateThrow: boolean) {
    for (const placed of board.placed) {
      if (this.placedTileMap.has(placed.tile.id)) continue;

      const mesh = this.createDominoMesh(placed.tile, true, 'none');
      const startPos = new THREE.Vector3();

      if (animateThrow) {
        if (placed.owner === 'player') {
          this.playerRig.throwTimer = 0.55;
          getRigWorldAnchor(this.playerRig.handTipAnchor, startPos);
        } else if (placed.owner === 'rivalLeft') {
          this.leftRivalRig.throwTimer = 0.55;
          getRigWorldAnchor(this.leftRivalRig.handTipAnchor, startPos);
        } else if (placed.owner === 'rivalRight') {
          this.rightRivalRig.throwTimer = 0.55;
          getRigWorldAnchor(this.rightRivalRig.handTipAnchor, startPos);
        } else {
          this.rivalRig.throwTimer = 0.55;
          getRigWorldAnchor(this.rivalRig.handTipAnchor, startPos);
        }
      } else {
        startPos.set(placed.x, TILE_H / 2 + 0.01, placed.z);
      }

      const targetPos = new THREE.Vector3(placed.x, TILE_H / 2 + 0.01, placed.z);
      const targetQuat = new THREE.Quaternion().setFromAxisAngle(
        new THREE.Vector3(0, 1, 0),
        placed.angleY
      );

      mesh.position.copy(startPos);
      mesh.quaternion.copy(targetQuat);
      this.boardGroup.add(mesh);

      this.placedTileMap.set(placed.tile.id, {
        group: mesh,
        startPos,
        targetPos,
        targetQuat,
        progress: animateThrow ? 0 : 1,
        slamDone: !animateThrow,
      });
    }
  }

  private syncPlayerHand(snap: GameSnapshot) {
    this.clearGroupChildren(this.handGroup);
    this.handMeshes.clear();

    const hand = snap.playerHand;
    const count = hand.length;
    if (count === 0) return;

    const hasImperial = snap.equippedProps.includes('prop_marfil_imperial');
    const spacing = Math.min(0.58, 5.8 / Math.max(count, 1));
    const startX = -((count - 1) * spacing) / 2;

    hand.forEach((tile, idx) => {
      const canPlay =
        snap.phase === 'playing' &&
        snap.turn === 'player' &&
        getValidSides(tile, snap.board).length > 0;
      const isSelected = snap.selectedTileId === tile.id;
      const isBest = snap.recommendedTileId === tile.id;

      let hl: 'none' | 'playable' | 'selected' | 'best' | 'imperial' = 'none';
      if (isSelected) hl = 'selected';
      else if (isBest && canPlay) hl = 'best';
      else if (canPlay) hl = 'playable';
      else if (hasImperial) hl = 'imperial';

      const tileGroup = this.createDominoMesh(tile, true, hl);
      tileGroup.position.set(startX + idx * spacing, 0.45, 4.32);
      tileGroup.rotation.set(0.92, 0, 0);
      tileGroup.userData = {
        interactType: 'tile',
        tileId: tile.id,
        baseY: 0.45,
        canPlay,
      };
      tileGroup.traverse((child) => {
        child.userData = tileGroup.userData;
      });

      this.handGroup.add(tileGroup);
      this.handMeshes.set(tile.id, tileGroup);
    });
  }

  private syncRivalHand(snap: GameSnapshot) {
    this.clearGroupChildren(this.rivalGroup);
    this.clearGroupChildren(this.leftRivalGroup);
    this.clearGroupChildren(this.rightRivalGroup);

    const count =
      snap.matchFormat === '2v2' && snap.partner
        ? snap.partner.tileCount
        : snap.rivalTileCount;
    if (count > 0) {
      const spacing = Math.min(0.56, 5.4 / Math.max(count, 1));
      const startX = -((count - 1) * spacing) / 2;
      const revealed = snap.revealedRivalTiles;

      for (let i = 0; i < count; i++) {
        const revTile = i < revealed.length ? revealed[i] : null;
        const mesh = this.createDominoMesh(
          revTile,
          Boolean(revTile),
          revTile ? 'revealed' : 'none'
        );
        mesh.position.set(startX + i * spacing, 0.42, -4.25);
        mesh.rotation.set(revTile ? 1.1 : -1.25, 0, 0);
        this.rivalGroup.add(mesh);
      }
    }

    if (snap.matchFormat === '2v2') {
      const lCount = snap.leftRival?.tileCount ?? 0;
      if (lCount > 0) {
        const sp = Math.min(0.54, 4.2 / Math.max(lCount, 1));
        const startZ = -((lCount - 1) * sp) / 2;
        for (let i = 0; i < lCount; i++) {
          const mesh = this.createDominoMesh(null, false, 'none');
          mesh.position.set(-5.05, 0.42, startZ + i * sp);
          mesh.rotation.set(0, Math.PI / 2, -1.25);
          this.leftRivalGroup.add(mesh);
        }
      }

      const rCount = snap.rightRival?.tileCount ?? 0;
      if (rCount > 0) {
        const sp = Math.min(0.54, 4.2 / Math.max(rCount, 1));
        const startZ = -((rCount - 1) * sp) / 2;
        for (let i = 0; i < rCount; i++) {
          const mesh = this.createDominoMesh(null, false, 'none');
          mesh.position.set(5.05, 0.42, startZ + i * sp);
          mesh.rotation.set(0, -Math.PI / 2, -1.25);
          this.rightRivalGroup.add(mesh);
        }
      }
    }
  }

  private syncPozo(snap: GameSnapshot) {
    this.clearGroupChildren(this.pozoGroup);
    const count = snap.pozoCount;
    if (count === 0) return;

    const layers = Math.min(count, 14);
    for (let i = 0; i < layers; i++) {
      const col = i % 2;
      const row = Math.floor(i / 2) % 2;
      const stack = Math.floor(i / 4);
      const tileMesh = this.createDominoMesh(null, false, 'none');
      tileMesh.position.set(
        -5.05 + col * 0.54,
        TILE_H / 2 + stack * (TILE_H + 0.015),
        1.15 + row * 1.02
      );
      tileMesh.userData = { interactType: 'pozo' };
      tileMesh.traverse((c) => {
        c.userData = tileMesh.userData;
      });
      this.pozoGroup.add(tileMesh);
    }
  }

  private syncPotChips(snap: GameSnapshot) {
    this.clearGroupChildren(this.potGroup);
    const pot = snap.pot;
    if (pot <= 0) return;

    const chipGeo = new THREE.CylinderGeometry(0.32, 0.32, 0.065, 22);
    const redMat = new THREE.MeshStandardMaterial({
      map: this.textures.createChipTexture('#991b1b', '#fbbf24', '$50'),
      roughness: 0.35,
    });
    const goldMat = new THREE.MeshStandardMaterial({
      map: this.textures.createChipTexture('#b45309', '#fef3c7', '$100'),
      roughness: 0.25,
      metalness: 0.35,
    });
    const blackMat = new THREE.MeshStandardMaterial({
      map: this.textures.createChipTexture('#1c1917', '#f59e0b', '$25'),
      roughness: 0.4,
    });

    const totalChips = Math.min(28, Math.max(4, Math.round(pot / 25)));
    const stacks = 3;
    const offsets = [
      [-0.45, 0.1],
      [0.32, -0.18],
      [0.08, 0.48],
    ];

    for (let i = 0; i < totalChips; i++) {
      const s = i % stacks;
      const level = Math.floor(i / stacks);
      const mat = i % 4 === 0 ? goldMat : i % 2 === 0 ? redMat : blackMat;
      const chip = new THREE.Mesh(chipGeo, mat);
      chip.position.set(
        -4.95 + offsets[s][0],
        0.035 + level * 0.068,
        -2.55 + offsets[s][1]
      );
      chip.rotation.y = (i * 0.7) % Math.PI;
      chip.castShadow = true;
      chip.receiveShadow = true;
      this.potGroup.add(chip);
    }
  }

  private syncGhosts(snap: GameSnapshot) {
    this.clearGroupChildren(this.ghostGroup);
    if (
      snap.phase !== 'playing' ||
      snap.turn !== 'player' ||
      !snap.selectedTileId
    ) {
      return;
    }

    const tile = snap.playerHand.find((t) => t.id === snap.selectedTileId);
    if (!tile) return;

    const validSides = getValidSides(tile, snap.board);
    for (const side of validSides) {
      const preview = computePlacementPreview(tile, side, snap.board);
      const ghostMat = new THREE.MeshBasicMaterial({
        color: 0xfbbf24,
        transparent: true,
        opacity: 0.48,
      });
      const ghost = new THREE.Mesh(this.dominoBodyGeo, ghostMat);
      ghost.position.set(preview.x, TILE_H / 2 + 0.04, preview.z);
      ghost.rotation.y = preview.angleY;
      ghost.scale.set(1.06, 1.15, 1.06);
      ghost.userData = { interactType: 'ghost', side };
      this.ghostGroup.add(ghost);
    }
  }

  private syncBeerBottleStash(beersDrunk: number) {
    const targetCount = Math.min(beersDrunk, 8);
    if (this.bottleStashGroup.children.length === targetCount) return;

    this.clearGroupChildren(this.bottleStashGroup);
    const labelTex = this.textures.createBeerLabelTexture();
    const bottleMat = new THREE.MeshPhysicalMaterial({
      color: 0x78350f,
      roughness: 0.14,
      metalness: 0.08,
      clearcoat: 0.9,
    });
    const labelMat = new THREE.MeshStandardMaterial({
      map: labelTex,
      roughness: 0.55,
    });

    const profile = [
      new THREE.Vector2(0, 0),
      new THREE.Vector2(0.17, 0),
      new THREE.Vector2(0.17, 0.55),
      new THREE.Vector2(0.065, 0.8),
      new THREE.Vector2(0.065, 1.05),
      new THREE.Vector2(0.08, 1.08),
    ];
    const bottleGeo = new THREE.LatheGeometry(profile, 16);

    for (let i = 0; i < targetCount; i++) {
      const bGroup = new THREE.Group();
      const row = Math.floor(i / 4);
      const col = i % 4;
      bGroup.position.set(4.55 + col * 0.42, 0, 1.6 - row * 0.48);

      const glass = new THREE.Mesh(bottleGeo, bottleMat);
      glass.castShadow = true;
      bGroup.add(glass);

      const label = new THREE.Mesh(
        new THREE.CylinderGeometry(0.173, 0.173, 0.28, 16, 1, true),
        labelMat
      );
      label.position.y = 0.3;
      label.rotation.y = -Math.PI * 0.35;
      bGroup.add(label);

      this.bottleStashGroup.add(bGroup);
    }
  }

  private rebuildClickableList() {
    this.clickableObjects = [];
    this.handGroup.children.forEach((c) => this.clickableObjects.push(c));
    this.ghostGroup.children.forEach((c) => this.clickableObjects.push(c));
    this.pozoGroup.children.forEach((c) => this.clickableObjects.push(c));
    this.beerMugGroup.children.forEach((c) => this.clickableObjects.push(c));
  }

  private updateStudioCameraTargets() {
    const width = this.container.clientWidth || window.innerWidth;
    const height = this.container.clientHeight || window.innerHeight;
    const aspect = Math.max(0.5, width / Math.max(1, height));
    const halfFovRad = THREE.MathUtils.degToRad(this.camera.fov * 0.5);
    const tanHalfFov = Math.tan(halfFovRad);

    // Character + pedestal spans y = -2.85 .. +2.57 (height = 5.42, midpoint = -0.14)
    if (width >= 768) {
      const drawerW = width >= 1024 ? 420 : 400;
      const dist = Math.max(10.2, 7.8 / Math.max(0.65, aspect * ((width - drawerW) / width)));
      const halfVisW = dist * tanHalfFov * aspect;
      const offsetX = (drawerW / width) * halfVisW;
      this.desiredCamTarget.set(offsetX, -0.14, STUDIO_POS.z);
      this.desiredCamPos.set(offsetX, 0.95, STUDIO_POS.z + dist);
    } else {
      // Mobile: editor panel sits on bottom 46% of screen, character framed in top 54%
      const dist = 14.2;
      const halfVisH = dist * tanHalfFov;
      const offsetY = -0.44 * halfVisH;
      this.desiredCamTarget.set(0, -0.14 + offsetY, STUDIO_POS.z);
      this.desiredCamPos.set(0, 1.0 + offsetY, STUDIO_POS.z + dist);
    }
  }

  public setCameraPreset(preset: CameraPreset) {
    this.cameraTransitionActive = true;
    if (preset === 'table') {
      this.desiredCamPos.set(0, 7.6, 8.8);
      this.desiredCamTarget.set(0, 0.2, 0.35);
    } else if (preset === 'hand') {
      this.desiredCamPos.set(0, 4.6, 7.8);
      this.desiredCamTarget.set(0, 0.35, 1.75);
    } else {
      this.desiredCamPos.set(0, 11.4, 2.2);
      this.desiredCamTarget.set(0, 0, 0);
    }
  }

  public triggerImpactJuice(isHeavy: boolean) {
    this.shakeIntensity = isHeavy ? 0.26 : 0.12;
  }

  private updateMouse(e: PointerEvent) {
    const rect = this.renderer.domElement.getBoundingClientRect();
    _mouse.x = ((e.clientX - rect.left) / rect.width) * 2 - 1;
    _mouse.y = -((e.clientY - rect.top) / rect.height) * 2 + 1;
  }

  private onPointerMove = (e: PointerEvent) => {
    if (this.isStudioMode && this.studioDragging) {
      const dx = e.clientX - this.studioLastX;
      this.studioLastX = e.clientX;
      this.studioYaw += dx * 0.012;
      return;
    }

    const now = performance.now();
    if (now - this.lastRaycastTime < 35) return;
    this.lastRaycastTime = now;

    if (this.isTitleMode || this.isStudioMode) return;
    this.updateMouse(e);
    this.raycaster.setFromCamera(_mouse, this.camera);
    const hits = this.raycaster.intersectObjects(this.clickableObjects, true);

    if (hits.length > 0) {
      const data = hits[0].object.userData;
      this.hoveredType = data.interactType ?? null;
      this.hoveredTileId = data.tileId ?? null;
      this.renderer.domElement.style.cursor = 'pointer';
    } else {
      this.hoveredType = null;
      this.hoveredTileId = null;
      this.renderer.domElement.style.cursor = 'grab';
    }
  };

  private pointerDownPos = { x: 0, y: 0 };

  private onPointerDown = (e: PointerEvent) => {
    this.pointerDownPos = { x: e.clientX, y: e.clientY };
    if (this.isStudioMode) {
      this.studioDragging = true;
      this.studioLastX = e.clientX;
      this.controls.enabled = false;
    }
  };

  private onPointerUp = (e: PointerEvent) => {
    if (this.isStudioMode) {
      this.studioDragging = false;
      this.controls.enabled = true;
      return;
    }
    if (this.isTitleMode) return;
    const dx = e.clientX - this.pointerDownPos.x;
    const dy = e.clientY - this.pointerDownPos.y;
    if (Math.hypot(dx, dy) > 8) return;

    this.updateMouse(e);
    this.raycaster.setFromCamera(_mouse, this.camera);
    const hits = this.raycaster.intersectObjects(this.clickableObjects, true);
    if (hits.length === 0) return;

    const data = hits[0].object.userData;
    if (data.interactType === 'ghost' && data.side) {
      this.callbacks.onPlaySide(data.side as PlaySide);
    } else if (data.interactType === 'tile' && data.tileId) {
      this.callbacks.onSelectTile(data.tileId as string);
    } else if (data.interactType === 'beer') {
      this.callbacks.onDrinkBeer();
    } else if (data.interactType === 'pozo') {
      this.callbacks.onDrawPozo();
    }
  };

  private onResize = () => {
    if (this.disposed) return;
    const width = this.container.clientWidth || window.innerWidth;
    const height = this.container.clientHeight || window.innerHeight;
    this.camera.aspect = width / height;
    this.camera.updateProjectionMatrix();
    this.renderer.setSize(width, height);
    if (this.isStudioMode) {
      this.updateStudioCameraTargets();
    }
  };

  private onContextLost = (e: Event) => {
    e.preventDefault();
    cancelAnimationFrame(this.frameId);
    clearTimeout(this.frameId);
  };

  private bindEvents() {
    const dom = this.renderer.domElement;
    dom.addEventListener('pointermove', this.onPointerMove);
    dom.addEventListener('pointerdown', this.onPointerDown);
    dom.addEventListener('pointerup', this.onPointerUp);
    dom.addEventListener('webglcontextlost', this.onContextLost);
    window.addEventListener('resize', this.onResize);
  }

  private startLoop() {
    const tick = () => {
      if (this.disposed) return;
      const rawDt = this.clock.getDelta();
      const dt = Math.min(rawDt, 0.05);
      const elapsed = this.clock.elapsedTime;

      this.updateSimulation(dt, elapsed);
      this.renderer.render(this.scene, this.camera);
      this.projectSpeechBubbles();

      if (this.isSoftwareGl) {
        this.afterDraw(tick);
      } else {
        this.frameId = requestAnimationFrame(tick);
      }
    };

    if (this.isSoftwareGl) {
      this.afterDraw(tick);
    } else {
      this.frameId = requestAnimationFrame(tick);
    }
  }

  private projectSpeechBubbles() {
    const width = this.container.clientWidth || window.innerWidth;
    const height = this.container.clientHeight || window.innerHeight;

    const projectAnchor = (
      anchor: THREE.Object3D,
      el: HTMLDivElement | null
    ) => {
      if (!el) return;
      anchor.getWorldPosition(_v3Proj);
      _v3Proj.project(this.camera);
      if (_v3Proj.z > 1) {
        el.style.opacity = '0';
        return;
      }
      const x = Math.max(90, Math.min(width - 90, ((_v3Proj.x + 1) / 2) * width));
      const y = Math.max(70, Math.min(height - 100, (-(_v3Proj.y - 1) / 2) * height));
      el.style.transform = `translate3d(${x}px, ${y}px, 0) translate(-50%, -100%)`;
      el.style.opacity = '1';
    };

    projectAnchor(this.playerRig.speechAnchor, this.playerBubbleEl);
    projectAnchor(this.rivalRig.speechAnchor, this.rivalBubbleEl);
  }

  private afterDraw(cb: () => void) {
    const gl = this.renderer.getContext() as WebGL2RenderingContext;
    const sync = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
    gl.flush();
    const poll = () => {
      if (this.disposed) return;
      const state = sync && gl.getSyncParameter(sync, gl.SYNC_STATUS);
      if (state === gl.UNSIGNALED) {
        this.frameId = window.setTimeout(poll, 5);
      } else {
        if (sync) gl.deleteSync(sync);
        this.frameId = window.setTimeout(cb, 80);
      }
    };
    this.frameId = window.setTimeout(poll, 5);
  }

  private updateSimulation(dt: number, elapsed: number) {
    // 1. Camera choreography
    if (this.isStudioMode) {
      this.camera.position.x = THREE.MathUtils.damp(
        this.camera.position.x,
        this.desiredCamPos.x,
        8,
        dt
      );
      this.camera.position.y = THREE.MathUtils.damp(
        this.camera.position.y,
        this.desiredCamPos.y,
        8,
        dt
      );
      this.camera.position.z = THREE.MathUtils.damp(
        this.camera.position.z,
        this.desiredCamPos.z,
        8,
        dt
      );
      this.controls.target.x = THREE.MathUtils.damp(
        this.controls.target.x,
        this.desiredCamTarget.x,
        8,
        dt
      );
      this.controls.target.y = THREE.MathUtils.damp(
        this.controls.target.y,
        this.desiredCamTarget.y,
        8,
        dt
      );
      this.controls.target.z = THREE.MathUtils.damp(
        this.controls.target.z,
        this.desiredCamTarget.z,
        8,
        dt
      );
      this.controls.update();

      // Rotate standing studio avatar smoothly
      this.studioRig.root.rotation.y = THREE.MathUtils.damp(
        this.studioRig.root.rotation.y,
        this.studioYaw,
        12,
        dt
      );
      updateCharacterAnimation(
        this.studioRig,
        dt,
        elapsed,
        12,
        this.currentCharConfig.skinColor
      );
    } else if (this.isTitleMode) {
      const orbitAngle = elapsed * 0.2;
      _v3A.set(
        Math.sin(orbitAngle) * 9.2,
        5.8 + Math.sin(elapsed * 0.4) * 0.5,
        Math.cos(orbitAngle) * 9.2
      );
      this.camera.position.x = THREE.MathUtils.damp(
        this.camera.position.x,
        _v3A.x,
        3.5,
        dt
      );
      this.camera.position.y = THREE.MathUtils.damp(
        this.camera.position.y,
        _v3A.y,
        3.5,
        dt
      );
      this.camera.position.z = THREE.MathUtils.damp(
        this.camera.position.z,
        _v3A.z,
        3.5,
        dt
      );
      this.controls.target.set(0, 0.25, 0);
      this.controls.update();
    } else {
      if (this.cameraTransitionActive) {
        this.camera.position.x = THREE.MathUtils.damp(
          this.camera.position.x,
          this.desiredCamPos.x,
          6,
          dt
        );
        this.camera.position.y = THREE.MathUtils.damp(
          this.camera.position.y,
          this.desiredCamPos.y,
          6,
          dt
        );
        this.camera.position.z = THREE.MathUtils.damp(
          this.camera.position.z,
          this.desiredCamPos.z,
          6,
          dt
        );
        this.controls.target.x = THREE.MathUtils.damp(
          this.controls.target.x,
          this.desiredCamTarget.x,
          6,
          dt
        );
        this.controls.target.y = THREE.MathUtils.damp(
          this.controls.target.y,
          this.desiredCamTarget.y,
          6,
          dt
        );
        this.controls.target.z = THREE.MathUtils.damp(
          this.controls.target.z,
          this.desiredCamTarget.z,
          6,
          dt
        );
        if (this.camera.position.distanceToSquared(this.desiredCamPos) < 0.004) {
          this.cameraTransitionActive = false;
        }
      }
      this.controls.update();
    }

    if (this.shakeIntensity > 0.002) {
      this.camera.position.x += (Math.random() - 0.5) * this.shakeIntensity;
      this.camera.position.y += (Math.random() - 0.5) * this.shakeIntensity;
      this.shakeIntensity = THREE.MathUtils.damp(this.shakeIntensity, 0, 12, dt);
    }

    // 2. Seated Character Animations
    updateCharacterAnimation(
      this.playerRig,
      dt,
      elapsed,
      this.currentEmpingue,
      this.currentCharConfig.skinColor
    );
    updateCharacterAnimation(
      this.rivalRig,
      dt,
      elapsed + 1.4,
      10,
      this.currentRivalSkin
    );
    if (this.leftRivalRig.root.visible) {
      updateCharacterAnimation(
        this.leftRivalRig,
        dt,
        elapsed + 2.7,
        10,
        this.currentLeftRivalSkin
      );
    }
    if (this.rightRivalRig.root.visible) {
      updateCharacterAnimation(
        this.rightRivalRig,
        dt,
        elapsed + 4.1,
        10,
        this.currentRightRivalSkin
      );
    }

    // 3. Parabolic Domino Throw from Hand to Board
    this.placedTileMap.forEach((anim) => {
      if (anim.progress < 1) {
        anim.progress = Math.min(1, anim.progress + dt * 3.6);
        const t = anim.progress;
        const ease = 1 - Math.pow(1 - t, 3);
        _v3B.lerpVectors(anim.startPos, anim.targetPos, ease);
        _v3B.y += Math.sin(t * Math.PI) * 1.45;
        anim.group.position.copy(_v3B);
        if (anim.progress >= 1 && !anim.slamDone) {
          anim.slamDone = true;
          this.shakeIntensity = Math.max(this.shakeIntensity, 0.16);
          this.spawnSlamBurst(
            anim.targetPos.x,
            anim.targetPos.y,
            anim.targetPos.z,
            16
          );
        }
      }
    });

    // 4. Hand Tile Hover & Selection Lift
    this.handMeshes.forEach((group, id) => {
      const isSelected = this.snapshot?.selectedTileId === id;
      const isHovered = this.hoveredTileId === id && this.hoveredType === 'tile';
      const targetY = isSelected ? 0.72 : isHovered ? 0.58 : 0.45;
      group.position.y = THREE.MathUtils.damp(group.position.y, targetY, 14, dt);
    });

    // 5. Ghost Pulse
    this.ghostGroup.children.forEach((ghost, idx) => {
      const s = 1.04 + Math.sin(elapsed * 5 + idx) * 0.04;
      ghost.scale.set(s, 1.15, s);
    });

    // 6. Beer Mug Cheer Animation
    if (this.beerAnimTimer > 0) {
      this.beerAnimTimer = Math.max(0, this.beerAnimTimer - dt);
      const p = Math.sin((this.beerAnimTimer / 0.95) * Math.PI);
      this.beerMugGroup.position.y = 0.05 + p * 0.95;
      this.beerMugGroup.rotation.z = p * 0.32;
    } else {
      const hoverScale = this.hoveredType === 'beer' ? 1.07 : 1.0;
      const curScale = THREE.MathUtils.damp(
        this.beerMugGroup.scale.x,
        hoverScale,
        12,
        dt
      );
      this.beerMugGroup.scale.setScalar(curScale);
      this.beerMugGroup.position.y = 0.05;
      this.beerMugGroup.rotation.z = 0;
    }

    // 7. Rival Rack Rattled Wobble
    if (this.rivalRig.wobbleTimer > 0) {
      this.rivalGroup.position.x =
        Math.sin(elapsed * 45) * 0.12 * this.rivalRig.wobbleTimer;
    } else {
      this.rivalGroup.position.x = 0;
    }

    // 8. Aura Ring & Spark Particles
    const auraNorm = THREE.MathUtils.clamp(this.currentAuraLevel / 100, 0, 1);
    const empNorm = THREE.MathUtils.clamp(this.currentEmpingue / 100, 0, 1);
    this.auraRingMat.opacity =
      auraNorm > 0.05
        ? auraNorm * (0.28 + Math.sin(elapsed * 3.2) * 0.08)
        : 0;
    this.auraLight.intensity = auraNorm * 4.2;

    const pMat = this.auraPoints.material as THREE.PointsMaterial;
    pMat.opacity = auraNorm > 0.1 ? auraNorm * 0.85 : 0;
    if (empNorm >= 0.65) {
      this.auraRingMat.color.setHex(0xf97316);
      this.auraLight.color.setHex(0xfb923c);
      pMat.color.setHex(0xfb923c);
    } else if (auraNorm >= 0.85) {
      this.auraRingMat.color.setHex(0xfef08a);
      this.auraLight.color.setHex(0xfde047);
      pMat.color.setHex(0xfde047);
    } else {
      this.auraRingMat.color.setHex(0xfbbf24);
      this.auraLight.color.setHex(0xfbbf24);
      pMat.color.setHex(0xfbbf24);
    }

    if (auraNorm > 0.1) {
      const count = this.auraSpeeds.length;
      for (let i = 0; i < count; i++) {
        this.auraPositions[i * 3 + 1] +=
          this.auraSpeeds[i] * (0.5 + auraNorm * 1.4) * dt;
        if (this.auraPositions[i * 3 + 1] > 2.4) {
          this.resetAuraParticle(i, false);
        }
      }
      this.auraPoints.geometry.attributes.position.needsUpdate = true;
    }

    // 9. Burst Particles
    if (this.bursts.length > 0) {
      for (let i = this.bursts.length - 1; i >= 0; i--) {
        const b = this.bursts[i];
        b.life += dt;
        if (b.life >= b.maxLife) {
          this.bursts.splice(i, 1);
          continue;
        }
        b.x += b.vx * dt;
        b.y += b.vy * dt;
        b.z += b.vz * dt;
        b.vy -= 5.2 * dt;
      }
      const maxSlots = this.burstPositions.length / 3;
      for (let i = 0; i < maxSlots; i++) {
        if (i < this.bursts.length) {
          this.burstPositions[i * 3] = this.bursts[i].x;
          this.burstPositions[i * 3 + 1] = this.bursts[i].y;
          this.burstPositions[i * 3 + 2] = this.bursts[i].z;
        } else {
          this.burstPositions[i * 3 + 1] = -999;
        }
      }
      this.burstPoints.geometry.attributes.position.needsUpdate = true;
    }
  }

  public dispose() {
    this.disposed = true;
    cancelAnimationFrame(this.frameId);
    clearTimeout(this.frameId);

    const dom = this.renderer.domElement;
    dom.removeEventListener('pointermove', this.onPointerMove);
    dom.removeEventListener('pointerdown', this.onPointerDown);
    dom.removeEventListener('pointerup', this.onPointerUp);
    dom.removeEventListener('webglcontextlost', this.onContextLost);
    window.removeEventListener('resize', this.onResize);

    this.controls.dispose();
    this.dominoBodyGeo.dispose();
    this.dominoFaceGeo.dispose();
    this.pinGeo.dispose();
    this.highlightRingGeo.dispose();
    this.ivoryMat.dispose();
    this.brassMat.dispose();
    this.darkBackMat.dispose();
    this.mahoganyMat.dispose();
    this.textures.dispose();

    this.scene.traverse((obj) => {
      const m = obj as THREE.Mesh;
      if (m.geometry) m.geometry.dispose();
      if (m.material) {
        const list = Array.isArray(m.material) ? m.material : [m.material];
        list.forEach((mat) => mat.dispose());
      }
    });

    this.renderer.dispose();
    if (dom.parentElement) {
      dom.parentElement.removeChild(dom);
    }
  }
}
