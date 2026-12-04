import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import {
  BUILDINGS_CONFIG,
  GARDEN_FOOTPRINT,
  GARDEN_POSITION,
  GARDEN_STRUCTURES,
  LOTS_CONFIG,
} from '../data/gameConfig';
import { getManagementStatus } from '../engine/simulation';
import {
  BuildingId,
  CollectibleBubble,
  GameState,
  GardenStructureId,
  LotId,
} from '../types/game';
import {
  BirdRig,
  buildDepartmentModel,
  buildGardenAreaModel,
  createBirdModel,
  createCloudModel,
  createCollectibleBubbleTexture,
  createScaffoldingModel,
  createStatusSpriteTexture,
  createStreetlightModel,
  createTreeModel,
  createTrophyPedestalGroup,
  createTruckModel,
  createWorkerModel,
  StatusIconType,
  TruckRig,
  WorkerRig,
} from './models';
import { createProceduralTextures, ProceduralTextures } from './textures';

// Reusable math objects outside animation loop (Zero GC)
const _vA = new THREE.Vector3();
const _vB = new THREE.Vector3();
const _vDir = new THREE.Vector3();
const _rayMouse = new THREE.Vector2();
const _groundPlane = new THREE.Plane(new THREE.Vector3(0, 1, 0), 0);
const _planeHit = new THREE.Vector3();
const _projVec = new THREE.Vector3();

const _colMorningSky = new THREE.Color(0xbfe3ff);
const _colAfternoonSky = new THREE.Color(0x9bd3ff);
const _colSunsetSky = new THREE.Color(0xfba979);
const _colNightSky = new THREE.Color(0x1b2646);
const _colWorkSky = new THREE.Color();

const _colSunDay = new THREE.Color(0xfff1cc);
const _colSunSunset = new THREE.Color(0xff8c42);
const _colSunNight = new THREE.Color(0x93c5fd);
const _colSunWork = new THREE.Color();

const _colHemiDay = new THREE.Color(0xe0f2fe);
const _colHemiSunset = new THREE.Color(0xfdba74);
const _colHemiNight = new THREE.Color(0x334155);
const _colHemiWork = new THREE.Color();

export type DayPhase = 'mattina' | 'pomeriggio' | 'tramonto' | 'notte';

export type MovePayload =
  | { kind: 'building'; id: BuildingId; x: number; z: number }
  | { kind: 'garden'; x: number; z: number }
  | { kind: 'gardenStructure'; id: GardenStructureId; ox: number; oz: number };

export type MoveTarget =
  | { kind: 'building'; id: BuildingId; label: string }
  | { kind: 'garden'; label: string }
  | { kind: 'gardenStructure'; id: GardenStructureId; label: string };

interface SmokePuff {
  mesh: THREE.Mesh;
  age: number;
  life: number;
  origin: THREE.Vector3;
}

interface SparkParticle {
  mesh: THREE.Mesh;
  vel: THREE.Vector3;
  age: number;
  life: number;
}

export interface SceneCallbacks {
  onSelectBuilding: (id: BuildingId) => void;
  onSelectLot: (id: LotId) => void;
  onSelectGarden: () => void;
  onCollectBubble?: (bubbleId: string, screenX: number, screenY: number) => void;
  onMoveEntity?: (payload: MovePayload) => void;
  onDragStateChange?: (draggingLabel: string | null, isValid: boolean) => void;
  onScreenAnchorUpdate?: (anchor: { x: number; y: number } | null) => void;
  onDayPhaseChange?: (phase: DayPhase) => void;
  onContextLost?: () => void;
}

export class IndustrialScene {
  private container: HTMLElement;
  private callbacks: SceneCallbacks;
  private renderer: THREE.WebGLRenderer;
  private scene: THREE.Scene;
  private camera: THREE.PerspectiveCamera;
  private controls: OrbitControls;
  private textures: ProceduralTextures;
  private raycaster = new THREE.Raycaster();
  private isSoftwareGl: boolean;

  private frameId = 0;
  private lastTime = performance.now();
  private disposed = false;

  // Lighting & Day/Night cycle
  private sunLight!: THREE.DirectionalLight;
  private hemiLight!: THREE.HemisphereLight;
  private rimLight!: THREE.DirectionalLight;
  private nightCourtyardLights: THREE.PointLight[] = [];
  private dayClock = 0.14; // parte al mattino luminoso
  private currentDayPhase: DayPhase = 'mattina';

  // Material pools per illuminazione notturna senza traverse costoso ogni frame
  private windowGlowMats: THREE.MeshStandardMaterial[] = [];
  private lampBulbMats: THREE.MeshStandardMaterial[] = [];
  private lampHaloMats: THREE.MeshBasicMaterial[] = [];

  // Dynamic Scene Collections
  private buildingGroups = new Map<BuildingId, THREE.Group>();
  private buildingVersions = new Map<BuildingId, string>();
  private buildingPositions: Record<BuildingId, [number, number]>;
  private buildingLevels: Record<BuildingId, number>;
  private buildingPopAnim = new Map<BuildingId, number>();
  private upgradeScaffolds = new Map<BuildingId | 'giardino', { mesh: THREE.Group; timer: number }>();

  private gardenGroup: THREE.Group | null = null;
  private gardenVersion = '';
  private gardenPosition: [number, number] = [...GARDEN_POSITION];
  private gardenLevel = 0;
  private gardenStructures: GardenStructureId[] = [];
  private gardenStructureOffsets: Partial<Record<GardenStructureId, [number, number]>> = {};
  private gardenPopAnim = 0;

  private trophyGroup: THREE.Group | null = null;
  private claimedMilestonesKey = '';

  private statusSpriteMats = new Map<StatusIconType, THREE.SpriteMaterial>();
  private buildingSprites = new Map<string, THREE.Sprite>();
  private collectibleBubbleMats = new Map<string, THREE.SpriteMaterial>();
  private collectibleSprites = new Map<
    string,
    { sprite: THREE.Sprite; bubble: CollectibleBubble; basePos: THREE.Vector3 }
  >();

  private lotGroups = new Map<LotId, THREE.Group>();
  private lotUnlockStates = new Map<LotId, boolean>();
  private unlockedLots: Record<LotId, boolean> = {
    nord: false,
    est: false,
    sud: false,
    ovest: false,
  };
  private lotHitMeshes: THREE.Object3D[] = [];

  private workers: WorkerRig[] = [];
  private birds: BirdRig[] = [];
  private parkedTrucks: TruckRig[] = [];
  private activeDispatches: TruckRig[] = [];
  private truckRoute: THREE.CatmullRomCurve3;

  private smokePuffs: SmokePuff[] = [];
  private smokeTimer = 0;
  private smokeGeo: THREE.SphereGeometry;
  private smokeMat: THREE.MeshStandardMaterial;

  private sparks: SparkParticle[] = [];
  private sparkGeo: THREE.BoxGeometry;

  private clouds: { mesh: THREE.Group; shadow: THREE.Mesh; speed: number }[] = [];

  // Selection, Radial anchor & Camera Focus
  private selectionRing: THREE.Mesh;
  private selectedBuildingId: BuildingId | null = null;
  private selectedGarden = false;
  private cameraFocusTarget: THREE.Vector3 | null = null;
  private cameraZoomDesiredDist: number | null = null;
  private lastAnchor = { x: -9999, y: -9999 };

  // Build & Move Mode (Griglia Visiva)
  private buildGrid: THREE.GridHelper;
  private footprintPad: THREE.Mesh;
  private footprintPadMat: THREE.MeshBasicMaterial;
  private dragActive: {
    kind: 'building' | 'garden' | 'gardenStructure';
    id?: BuildingId | GardenStructureId;
    label: string;
    origX: number;
    origZ: number;
    curX: number;
    curZ: number;
    valid: boolean;
    fpW: number;
    fpD: number;
  } | null = null;
  private armedMoveTarget: MoveTarget | null = null;

  private isSetupMode = true;
  private simSpeed = 1;
  private factoryBuilt = false;
  private factoryProducing = true;
  private currentCorpColor = '#2563EB';
  private currentCorpDark = '#1D4ED8';
  private currentEmployeeStress = 15;
  private currentShiftRate = 1.0;

  // Tap & Long-press detection (iPad & Desktop)
  private pointerDownPos = { x: 0, y: 0, time: 0 };
  private pointerDownId: number | null = null;
  private longPressTimer: number | null = null;

  constructor(container: HTMLElement, initialState: GameState, callbacks: SceneCallbacks) {
    this.container = container;
    this.callbacks = callbacks;

    this.buildingPositions = { ...initialState.buildingPositions };
    this.buildingLevels = {
      ceo: initialState.buildings.ceo.level,
      fabbrica: initialState.buildings.fabbrica.level,
      magazzino: initialState.buildings.magazzino.level,
      commerciale: initialState.buildings.commerciale.level,
      hr: initialState.buildings.hr.level,
      rd: initialState.buildings.rd.level,
    };

    this.isSoftwareGl = (() => {
      const gl = document.createElement('canvas').getContext('webgl2');
      if (!gl) return true;
      const ext = gl.getExtension('WEBGL_debug_renderer_info');
      const param = ext ? ext.UNMASKED_RENDERER_WEBGL : gl.RENDERER;
      const gpu = String(gl.getParameter(param));
      gl.getExtension('WEBGL_lose_context')?.loseContext();
      return /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(gpu);
    })();

    this.renderer = new THREE.WebGLRenderer({
      antialias: !this.isSoftwareGl,
      powerPreference: 'high-performance',
    });
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.08;
    this.renderer.setPixelRatio(
      this.isSoftwareGl ? 1 : Math.min(window.devicePixelRatio, 2),
    );
    this.renderer.shadowMap.enabled = !this.isSoftwareGl;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;

    const width = container.clientWidth || window.innerWidth;
    const height = container.clientHeight || window.innerHeight;
    this.renderer.setSize(width, height);
    this.renderer.domElement.style.display = 'block';
    this.renderer.domElement.style.width = '100%';
    this.renderer.domElement.style.height = '100%';
    this.renderer.domElement.style.touchAction = 'none';
    container.appendChild(this.renderer.domElement);

    this.scene = new THREE.Scene();
    this.scene.background = _colMorningSky.clone();
    this.scene.fog = new THREE.Fog(_colMorningSky.getHex(), 88, 185);

    const pmrem = new THREE.PMREMGenerator(this.renderer);
    this.scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
    pmrem.dispose();

    // Camera isometrica prospettica a FOV stretto (look Two Point Campus / Clash of Clans)
    this.camera = new THREE.PerspectiveCamera(32, width / height, 0.5, 280);
    this.camera.position.set(36, 31, 38);

    this.controls = new OrbitControls(this.camera, this.renderer.domElement);
    this.controls.enableDamping = !this.isSoftwareGl;
    this.controls.dampingFactor = 0.075;
    this.controls.rotateSpeed = 0.85;
    this.controls.zoomSpeed = 1.0;
    this.controls.panSpeed = 0.8;
    this.controls.minPolarAngle = 0.38;
    this.controls.maxPolarAngle = Math.PI / 2.38;
    this.controls.minDistance = 21;
    this.controls.maxDistance = 88;
    this.controls.target.set(0, 0.5, 0);
    this.controls.touches = {
      ONE: THREE.TOUCH.ROTATE,
      TWO: THREE.TOUCH.DOLLY_PAN,
    };

    // Annulla l'auto-focus se l'utente muove manualmente la camera
    this.controls.addEventListener('start', () => {
      this.cameraFocusTarget = null;
      this.cameraZoomDesiredDist = null;
    });

    this.textures = createProceduralTextures(
      this.renderer.capabilities.getMaxAnisotropy(),
    );

    this.setupLighting();
    this.buildStaticEnvironment();

    // Griglia visuale per Modalità Costruzione & Spostamento
    this.buildGrid = new THREE.GridHelper(38, 38, 0x38bdf8, 0x94a3b8);
    this.buildGrid.position.set(0, 0.09, -2.0);
    const gridMat = this.buildGrid.material as THREE.Material;
    if (!Array.isArray(gridMat)) {
      gridMat.transparent = true;
      gridMat.opacity = 0.42;
    }
    this.buildGrid.visible = false;
    this.scene.add(this.buildGrid);

    this.footprintPadMat = new THREE.MeshBasicMaterial({
      color: 0x22c55e,
      transparent: true,
      opacity: 0.45,
      depthWrite: false,
    });
    this.footprintPad = new THREE.Mesh(
      new THREE.PlaneGeometry(1, 1),
      this.footprintPadMat,
    );
    this.footprintPad.rotation.x = -Math.PI / 2;
    this.footprintPad.position.y = 0.11;
    this.footprintPad.visible = false;
    this.scene.add(this.footprintPad);

    // Ring selezione edificio
    const ringGeo = new THREE.RingGeometry(4.4, 4.9, 40);
    ringGeo.rotateX(-Math.PI / 2);
    const ringMat = new THREE.MeshBasicMaterial({
      color: 0xf59e0b,
      transparent: true,
      opacity: 0.9,
      side: THREE.DoubleSide,
      depthWrite: false,
    });
    this.selectionRing = new THREE.Mesh(ringGeo, ringMat);
    this.selectionRing.position.y = 0.08;
    this.selectionRing.visible = false;
    this.scene.add(this.selectionRing);

    // Route consegna camioncini lungo le strade perimetrali fino all'uscita autostradale
    this.truckRoute = this.createTruckRouteFromMagazzino(this.buildingPositions.magazzino);

    // Risorse fumo fabbrica & scintille 3D
    this.smokeGeo = new THREE.SphereGeometry(0.42, 8, 8);
    this.smokeMat = new THREE.MeshStandardMaterial({
      color: 0xf1f5f9,
      roughness: 1,
      transparent: true,
      opacity: 0.55,
      depthWrite: false,
    });
    this.sparkGeo = new THREE.BoxGeometry(0.24, 0.24, 0.24);

    // Uccellini stilizzati per il giardino
    this.createGardenBirds();

    this.raycaster.layers.set(1);

    this.syncState(initialState);
    this.bindEvents();

    if (!this.isSoftwareGl) {
      this.renderer.compile(this.scene, this.camera);
    }

    this.startLoop();
  }

  private createTruckRouteFromMagazzino(magPos: [number, number]): THREE.CatmullRomCurve3 {
    const startX = THREE.MathUtils.clamp(magPos[0], -12, 13.5);
    const bayZ = THREE.MathUtils.clamp(magPos[1] + 4.4, -4, 12.2);
    return new THREE.CatmullRomCurve3(
      [
        new THREE.Vector3(startX, 0, bayZ),
        new THREE.Vector3(startX, 0, 14.5),
        new THREE.Vector3(startX + 4.0, 0, 18.2),
        new THREE.Vector3(44.0, 0, 18.2),
        new THREE.Vector3(68.0, 0, 18.2),
        new THREE.Vector3(71.0, 0, 16.2),
        new THREE.Vector3(44.0, 0, 16.0),
        new THREE.Vector3(startX + 2.5, 0, 16.0),
        new THREE.Vector3(startX, 0, bayZ),
      ],
      false,
    );
  }

  private createGardenBirds(): void {
    const tints = [0x38bdf8, 0xfbbf24, 0xf472b6, 0x34d399];
    for (let i = 0; i < 4; i++) {
      const bird = createBirdModel(
        new THREE.Vector3(this.gardenPosition[0], 0, this.gardenPosition[1]),
        2.2 + i * 0.65,
        0.75 + i * 0.18,
        i * 1.6,
        3.4 + (i % 2) * 0.7,
        tints[i],
      );
      bird.group.visible = false;
      this.scene.add(bird.group);
      this.birds.push(bird);
    }
  }

  private setupLighting(): void {
    this.sunLight = new THREE.DirectionalLight(0xfff1cc, 2.15);
    this.sunLight.position.set(36, 50, 30);
    this.sunLight.castShadow = !this.isSoftwareGl;
    this.sunLight.shadow.mapSize.width = 2048;
    this.sunLight.shadow.mapSize.height = 2048;
    this.sunLight.shadow.camera.near = 8;
    this.sunLight.shadow.camera.far = 140;
    const d = 48;
    this.sunLight.shadow.camera.left = -d;
    this.sunLight.shadow.camera.right = d;
    this.sunLight.shadow.camera.top = d;
    this.sunLight.shadow.camera.bottom = -d;
    this.sunLight.shadow.bias = -0.0005;
    this.sunLight.shadow.normalBias = 0.025;
    this.scene.add(this.sunLight);

    this.hemiLight = new THREE.HemisphereLight(0xe0f2fe, 0xd4a373, 1.05);
    this.scene.add(this.hemiLight);

    this.rimLight = new THREE.DirectionalLight(0x93c5fd, 0.55);
    this.rimLight.position.set(-28, 24, -32);
    this.scene.add(this.rimLight);

    // 2 luci calde nel piazzale per accensione notturna morbida (Zero costo ombra)
    const p1 = new THREE.PointLight(0xfde68a, 0, 22, 1.6);
    p1.position.set(-6, 4.2, 6);
    const p2 = new THREE.PointLight(0xfde68a, 0, 22, 1.6);
    p2.position.set(8, 4.2, -5);
    this.scene.add(p1, p2);
    this.nightCourtyardLights.push(p1, p2);
  }

  private buildStaticEnvironment(): void {
    const terrainGeo = new THREE.PlaneGeometry(340, 340);
    terrainGeo.rotateX(-Math.PI / 2);
    const terrainMat = new THREE.MeshStandardMaterial({
      color: 0xffffff,
      map: this.textures.industrialZoneGround,
      roughness: 0.9,
      metalness: 0.02,
    });
    const terrain = new THREE.Mesh(terrainGeo, terrainMat);
    terrain.position.y = -0.04;
    terrain.receiveShadow = true;
    this.scene.add(terrain);

    // Piazzale centrale aperto verso la strada frontale (niente strade attorno ai lati!)
    const lotGeo = new THREE.BoxGeometry(39.4, 0.08, 34.4);
    const courtyardMat = new THREE.MeshStandardMaterial({
      color: 0xffffff,
      map: this.textures.courtyardTiles,
      roughness: 0.86,
      metalness: 0.02,
    });
    const centralYard = new THREE.Mesh(lotGeo, courtyardMat);
    centralYard.position.set(0, -0.01, -2.2);
    centralYard.receiveShadow = true;
    this.scene.add(centralYard);

    // Nuvole basse con ombra morbida proiettata sul terreno!
    const cloudCoords: [number, number, number, number][] = [
      [-38, 23, -22, 1.35],
      [18, 25, -32, 1.75],
      [-14, 22, 30, 1.28],
      [42, 24, 18, 1.55],
    ];
    const cloudShadowGeo = new THREE.CircleGeometry(3.2, 18);
    cloudShadowGeo.rotateX(-Math.PI / 2);
    const cloudShadowMat = new THREE.MeshBasicMaterial({
      color: 0x0f172a,
      transparent: true,
      opacity: 0.11,
      depthWrite: false,
    });

    for (const [cx, cy, cz, sc] of cloudCoords) {
      const c = createCloudModel(sc);
      c.position.set(cx, cy, cz);
      this.scene.add(c);

      const shadow = new THREE.Mesh(cloudShadowGeo, cloudShadowMat);
      shadow.scale.set(sc * 1.4, 1, sc * 0.95);
      shadow.position.set(cx + 3.5, 0.035, cz + 2.5);
      this.scene.add(shadow);

      this.clouds.push({ mesh: c, shadow, speed: 0.48 + Math.random() * 0.32 });
    }

    // Unica strada frontale naturale + passo carraio d'ingresso al Magazzino
    const roadMat = new THREE.MeshStandardMaterial({
      color: 0xffffff,
      map: this.textures.asphalt,
      roughness: 0.82,
      metalness: 0.04,
      polygonOffset: true,
      polygonOffsetFactor: -1,
      polygonOffsetUnits: -1,
    });

    const roadFront = new THREE.Mesh(new THREE.BoxGeometry(160, 0.04, 4.8), roadMat);
    roadFront.position.set(0, 0.025, 17.2);
    roadFront.receiveShadow = true;
    this.scene.add(roadFront);

    const drivewayApron = new THREE.Mesh(new THREE.BoxGeometry(8.8, 0.04, 4.6), roadMat);
    drivewayApron.position.set(7.8, 0.02, 12.8);
    drivewayApron.receiveShadow = true;
    this.scene.add(drivewayApron);

    const stripeMat = new THREE.MeshBasicMaterial({
      color: 0xf8fafc,
      polygonOffset: true,
      polygonOffsetFactor: -2,
      polygonOffsetUnits: -2,
    });
    const dashGeo = new THREE.PlaneGeometry(1.8, 0.22);
    dashGeo.rotateX(-Math.PI / 2);
    for (let x = -70; x <= 70; x += 4.6) {
      const d1 = new THREE.Mesh(dashGeo, stripeMat);
      d1.position.set(x, 0.05, 17.2);
      this.scene.add(d1);
    }

    // Marciapiede centrale verde con albero
    const plazaMat = new THREE.MeshStandardMaterial({ color: 0x4ade80, roughness: 0.9 });
    const plaza = new THREE.Mesh(new THREE.BoxGeometry(4.6, 0.09, 4.6), plazaMat);
    plaza.position.set(0, 0.045, 0);
    plaza.receiveShadow = true;
    this.scene.add(plaza);

    const centralTree = createTreeModel(1.1, 0x16a34a);
    centralTree.position.set(0, 0.09, 0);
    this.scene.add(centralTree);

    // Aziende del distretto industriale più lontane nel verde (oltre i lotti espandibili)
    const neighborSpecs: Array<{
      x: number;
      z: number;
      w: number;
      h: number;
      d: number;
      roofColor: number;
      hasSilos?: boolean;
    }> = [
      { x: -58, z: -24, w: 15, h: 5.5, d: 11, roofColor: 0x0284c7, hasSilos: true },
      { x: -58, z: 34, w: 16, h: 5.2, d: 10, roofColor: 0x0f766e },
      { x: 58, z: -20, w: 15, h: 5.6, d: 14, roofColor: 0xd97706, hasSilos: true },
      { x: 59, z: 34, w: 16, h: 6.0, d: 11, roofColor: 0x7c3aed },
      { x: -24, z: -56, w: 18, h: 5.2, d: 12, roofColor: 0x334155 },
      { x: 8, z: -57, w: 16, h: 6.2, d: 13, roofColor: 0x0369a1, hasSilos: true },
      { x: -28, z: 54, w: 17, h: 5.0, d: 11, roofColor: 0x475569 },
      { x: 38, z: 54, w: 15, h: 5.4, d: 12, roofColor: 0xb45309 },
    ];

    const warmWallMat = new THREE.MeshStandardMaterial({
      color: 0xffffff,
      map: this.textures.plasterWarm,
      roughness: 0.78,
    });
    const brickWallMat = new THREE.MeshStandardMaterial({
      color: 0xffffff,
      map: this.textures.brickCartoon,
      roughness: 0.8,
    });
    const siloMat = new THREE.MeshStandardMaterial({
      color: 0xe2e8f0,
      roughness: 0.35,
      metalness: 0.45,
    });

    neighborSpecs.forEach((n, idx) => {
      const grp = new THREE.Group();
      grp.position.set(n.x, 0, n.z);

      const pad = new THREE.Mesh(
        new THREE.BoxGeometry(n.w + 4.5, 0.14, n.d + 4.5),
        new THREE.MeshStandardMaterial({ color: 0x94a3b8, roughness: 0.88 }),
      );
      pad.position.y = 0.07;
      pad.receiveShadow = true;
      grp.add(pad);

      const body = new THREE.Mesh(
        new THREE.BoxGeometry(n.w, n.h, n.d),
        idx % 2 === 0 ? warmWallMat : brickWallMat,
      );
      body.position.y = n.h / 2 + 0.14;
      body.castShadow = true;
      body.receiveShadow = true;
      grp.add(body);

      const roof = new THREE.Mesh(
        new THREE.ConeGeometry(Math.max(n.w, n.d) * 0.72, 2.4, 4),
        new THREE.MeshStandardMaterial({
          color: n.roofColor,
          map: this.textures.roofShingles,
          roughness: 0.55,
        }),
      );
      roof.rotation.y = Math.PI / 4;
      roof.position.y = n.h + 1.3;
      roof.castShadow = true;
      grp.add(roof);

      if (n.hasSilos) {
        for (let s = 0; s < 2; s++) {
          const silo = new THREE.Mesh(
            new THREE.CylinderGeometry(1.2, 1.2, 6.2, 12),
            siloMat,
          );
          silo.position.set(n.w / 2 + 1.8, 3.2, -2 + s * 3.2);
          silo.castShadow = true;
          grp.add(silo);
        }
      }

      this.scene.add(grp);
    });

    // Alberelli stilizzati lungo i confini verdi (lontani dalla strada frontale)
    const treePositions: [number, number, number][] = [
      [-21.5, -18, 0.95],
      [-22, 11.5, 1.0],
      [21.5, -18, 0.95],
      [22, 11.5, 1.0],
      [-37, -37, 1.1],
      [37, -37, 1.1],
      [-37, 37, 1.1],
      [37, 37, 1.1],
      [-48, -12, 1.05],
      [48, -10, 1.05],
      [-25, 25, 1.05],
      [26, 25, 1.05],
    ];
    treePositions.forEach(([tx, tz, sc], i) => {
      const tint = i % 2 === 0 ? 0x22c55e : 0x16a34a;
      const tree = createTreeModel(sc, tint);
      tree.position.set(tx, 0, tz);
      this.scene.add(tree);
    });

    // Lampioni lungo l'unica strada frontale
    const lampCoords: [number, number, number][] = [
      [-16, 14.3, -Math.PI / 2],
      [-4, 14.3, -Math.PI / 2],
      [16, 14.3, -Math.PI / 2],
      [-24, 20.1, Math.PI / 2],
      [0, 20.1, Math.PI / 2],
      [24, 20.1, Math.PI / 2],
    ];
    for (const [lx, lz, lry] of lampCoords) {
      const lamp = createStreetlightModel();
      lamp.position.set(lx, 0, lz);
      lamp.rotation.y = lry;
      lamp.traverse((obj) => {
        const m = obj as THREE.Mesh;
        if (m.isMesh && m.material && !Array.isArray(m.material)) {
          if (m.material.userData?.isLampBulb) {
            this.lampBulbMats.push(m.material as THREE.MeshStandardMaterial);
          } else if (m.material.userData?.isLampGlow) {
            this.lampHaloMats.push(m.material as THREE.MeshBasicMaterial);
          }
        }
      });
      this.scene.add(lamp);
    }
  }

  private refreshWindowGlowMaterials(): void {
    const mats: THREE.MeshStandardMaterial[] = [];
    this.buildingGroups.forEach((grp) => {
      grp.traverse((obj) => {
        const m = obj as THREE.Mesh;
        if (
          m.isMesh &&
          m.material &&
          !Array.isArray(m.material) &&
          m.material.userData?.isWindowGlow
        ) {
          mats.push(m.material as THREE.MeshStandardMaterial);
        }
      });
    });
    this.windowGlowMats = mats;
  }

  private rebuildLot(lotId: LotId, unlocked: boolean): void {
    const existing = this.lotGroups.get(lotId);
    if (existing) {
      this.scene.remove(existing);
    }
    this.lotHitMeshes = this.lotHitMeshes.filter((m) => m.userData.lotId !== lotId);

    const cfg = LOTS_CONFIG[lotId];
    const [lx, lz] = cfg.position;
    const [lw, ld] = cfg.size;
    const group = new THREE.Group();
    group.position.set(lx, 0, lz);

    if (!unlocked) {
      const fenceMat = new THREE.MeshStandardMaterial({ color: 0x94a3b8, roughness: 0.7 });
      const postGeo = new THREE.CylinderGeometry(0.12, 0.12, 1.1, 6);
      const corners: [number, number][] = [
        [-lw / 2 + 1, -ld / 2 + 1],
        [lw / 2 - 1, -ld / 2 + 1],
        [-lw / 2 + 1, ld / 2 - 1],
        [lw / 2 - 1, ld / 2 - 1],
      ];
      for (const [px, pz] of corners) {
        const post = new THREE.Mesh(postGeo, fenceMat);
        post.position.set(px, 0.55, pz);
        post.castShadow = true;
        group.add(post);
      }

      const signPost = new THREE.Mesh(
        new THREE.BoxGeometry(0.22, 2.4, 0.22),
        new THREE.MeshStandardMaterial({ color: 0x334155, roughness: 0.5 }),
      );
      signPost.position.set(0, 1.2, 0);
      signPost.castShadow = true;
      group.add(signPost);

      const signBoard = new THREE.Mesh(
        new THREE.BoxGeometry(5.6, 2.8, 0.26),
        new THREE.MeshStandardMaterial({
          map: this.textures.forSaleSign,
          roughness: 0.45,
        }),
      );
      signBoard.position.set(0, 2.7, 0);
      if (lotId === 'est' || lotId === 'ovest') {
        signBoard.rotation.y = Math.PI / 4;
      }
      signBoard.castShadow = true;
      group.add(signBoard);

      const hitMesh = new THREE.Mesh(
        new THREE.BoxGeometry(lw * 0.88, 3.6, ld * 0.88),
        new THREE.MeshBasicMaterial({ visible: false }),
      );
      hitMesh.position.set(0, 1.8, 0);
      hitMesh.userData.lotId = lotId;
      hitMesh.layers.enable(1);
      group.add(hitMesh);
      this.lotHitMeshes.push(hitMesh);
    } else {
      const padMat = new THREE.MeshStandardMaterial({
        color: 0xffffff,
        map: lotId === 'ovest' ? this.textures.concrete : this.textures.asphalt,
        roughness: 0.85,
      });
      const pad = new THREE.Mesh(new THREE.BoxGeometry(lw - 1.5, 0.08, ld - 1.5), padMat);
      pad.position.set(0, 0.01, 0);
      pad.receiveShadow = true;
      group.add(pad);

      if (lotId === 'nord') {
        const solarMat = new THREE.MeshStandardMaterial({
          map: this.textures.solarPanel,
          roughness: 0.2,
          metalness: 0.5,
        });
        const frameMat = new THREE.MeshStandardMaterial({ color: 0x475569, metalness: 0.6 });
        for (let r = -1; r <= 1; r++) {
          for (let c = -2; c <= 2; c++) {
            const panel = new THREE.Mesh(new THREE.BoxGeometry(4.4, 0.14, 2.8), solarMat);
            panel.position.set(c * 5.8, 1.05, r * 4.2);
            panel.rotation.x = 0.35;
            panel.castShadow = true;
            group.add(panel);
            const leg = new THREE.Mesh(new THREE.BoxGeometry(0.3, 1.0, 0.3), frameMat);
            leg.position.set(c * 5.8, 0.5, r * 4.2);
            group.add(leg);
          }
        }
      } else if (lotId === 'est') {
        const colors = [this.currentCorpColor, '#0284c7', '#d97706', '#059669'];
        for (let i = 0; i < 6; i++) {
          const cMat = new THREE.MeshStandardMaterial({
            color: colors[i % colors.length],
            roughness: 0.55,
            metalness: 0.35,
          });
          const cont = new THREE.Mesh(new THREE.BoxGeometry(2.6, 2.2, 5.8), cMat);
          const row = Math.floor(i / 2);
          const col = i % 2;
          cont.position.set(-3.2 + col * 6.4, 1.14, -9 + row * 8.5);
          cont.castShadow = true;
          cont.receiveShadow = true;
          group.add(cont);
        }
      } else if (lotId === 'sud') {
        const stripeMat = new THREE.MeshBasicMaterial({ color: 0xfacc15 });
        for (let x = -12; x <= 6; x += 4.5) {
          const line = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.04, 6.2), stripeMat);
          line.position.set(x, 0.06, 0);
          group.add(line);
        }
        const canopy = new THREE.Mesh(
          new THREE.BoxGeometry(20, 0.25, 4.5),
          new THREE.MeshStandardMaterial({ color: this.currentCorpColor, roughness: 0.4 }),
        );
        canopy.position.set(-3, 3.2, -3.5);
        canopy.castShadow = true;
        group.add(canopy);
      } else if (lotId === 'ovest') {
        const lawn = new THREE.Mesh(
          new THREE.BoxGeometry(lw - 5, 0.14, ld - 5),
          new THREE.MeshStandardMaterial({ color: 0x4ade80, roughness: 0.9 }),
        );
        lawn.position.set(0, 0.07, 0);
        lawn.receiveShadow = true;
        group.add(lawn);
        for (let z = -12; z <= 12; z += 6) {
          const t1 = createTreeModel(1.05, 0x16a34a);
          t1.position.set(-3.5, 0.14, z);
          group.add(t1);
          const t2 = createTreeModel(0.95, 0x22c55e);
          t2.position.set(3.5, 0.14, z - 2);
          group.add(t2);
        }
      }
    }

    this.scene.add(group);
    this.lotGroups.set(lotId, group);
    this.lotUnlockStates.set(lotId, unlocked);
  }

  private getSpriteMaterial(type: StatusIconType): THREE.SpriteMaterial {
    let mat = this.statusSpriteMats.get(type);
    if (!mat) {
      const tex = createStatusSpriteTexture(type);
      mat = new THREE.SpriteMaterial({
        map: tex,
        transparent: true,
        depthTest: false,
      });
      this.statusSpriteMats.set(type, mat);
    }
    return mat;
  }

  private setBuildingBadge(
    key: string,
    icon: StatusIconType | null,
    x: number,
    y: number,
    z: number,
  ): void {
    let sp = this.buildingSprites.get(key);
    if (!icon) {
      if (sp) sp.visible = false;
      return;
    }
    const mat = this.getSpriteMaterial(icon);
    if (!sp) {
      sp = new THREE.Sprite(mat);
      sp.scale.set(1.65, 1.65, 1);
      sp.renderOrder = 20;
      this.scene.add(sp);
      this.buildingSprites.set(key, sp);
    } else {
      sp.material = mat;
    }
    sp.userData.baseY = y;
    sp.position.set(x, y, z);
    sp.visible = !this.isSetupMode;
  }

  private syncCollectibleBubbles(collectibles: CollectibleBubble[]): void {
    const activeIds = new Set(collectibles.map((c) => c.id));

    // Rimuovi bolle già raccolte
    this.collectibleSprites.forEach((entry, id) => {
      if (!activeIds.has(id)) {
        this.scene.remove(entry.sprite);
        this.collectibleSprites.delete(id);
      }
    });

    // Aggiungi o aggiorna bolle attive
    for (const b of collectibles) {
      const [bx, bz] = this.buildingPositions[b.buildingId];
      const lvl = this.buildingLevels[b.buildingId] || 1;
      const by = 4.9 + lvl * 0.62;
      const matKey = `${b.kind}_${b.label}`;
      let mat = this.collectibleBubbleMats.get(matKey);
      if (!mat) {
        const tex = createCollectibleBubbleTexture(b.kind, b.label);
        mat = new THREE.SpriteMaterial({
          map: tex,
          transparent: true,
          depthTest: false,
        });
        this.collectibleBubbleMats.set(matKey, mat);
      }

      const existing = this.collectibleSprites.get(b.id);
      if (existing) {
        existing.bubble = b;
        existing.sprite.material = mat;
        existing.basePos.set(bx, by, bz);
        existing.sprite.visible = !this.isSetupMode;
      } else {
        const sp = new THREE.Sprite(mat);
        sp.scale.set(2.4, 2.4, 1);
        sp.renderOrder = 32;
        sp.layers.enable(1);
        sp.userData.collectBubbleId = b.id;
        sp.userData.buildingId = b.buildingId;
        sp.position.set(bx, by, bz);
        sp.visible = !this.isSetupMode;
        this.scene.add(sp);
        this.collectibleSprites.set(b.id, {
          sprite: sp,
          bubble: b,
          basePos: new THREE.Vector3(bx, by, bz),
        });
      }
    }
  }

  public spawnParticles(
    x: number,
    y: number,
    z: number,
    colorHex = 0xfbbf24,
    count = 14,
  ): void {
    for (let i = 0; i < count; i++) {
      if (this.sparks.length >= 65) break;
      const mat = new THREE.MeshBasicMaterial({
        color: i % 3 === 0 ? 0xffffff : colorHex,
        transparent: true,
        opacity: 1,
      });
      const mesh = new THREE.Mesh(this.sparkGeo, mat);
      mesh.position.set(x, y, z);
      const angle = (Math.PI * 2 * i) / count + Math.random() * 0.4;
      const spd = 2.6 + Math.random() * 3.4;
      const vel = new THREE.Vector3(
        Math.cos(angle) * spd,
        2.8 + Math.random() * 3.2,
        Math.sin(angle) * spd,
      );
      this.scene.add(mesh);
      this.sparks.push({ mesh, vel, age: 0, life: 0.65 + Math.random() * 0.25 });
    }
  }

  private triggerBuildingBounce(id: BuildingId, withSparks = false): void {
    this.buildingPopAnim.set(id, 1.0);
    if (withSparks) {
      const [bx, bz] = this.buildingPositions[id];
      this.spawnParticles(bx, 2.2, bz, 0xfef08a, 12);
    }
  }

  private attachUpgradeScaffolding(id: BuildingId, level: number): void {
    const existing = this.upgradeScaffolds.get(id);
    if (existing) {
      this.scene.remove(existing.mesh);
      this.upgradeScaffolds.delete(id);
    }
    const [fpW, fpD] = BUILDINGS_CONFIG[id].footprint;
    const scaf = createScaffoldingModel(fpW * 0.72, 2.2 + level * 0.65, fpD * 0.72);
    const [bx, bz] = this.buildingPositions[id];
    scaf.position.set(bx, 0.24, bz);
    this.scene.add(scaf);
    this.upgradeScaffolds.set(id, { mesh: scaf, timer: 2.3 });
  }

  private rebuildWorkers(
    totalHired: number,
    corpColor: string,
    workerIcon: StatusIconType,
  ): void {
    const desired = totalHired === 0 ? 1 : Math.min(14, 1 + totalHired);
    if (this.workers.length === desired) {
      const mat = this.getSpriteMaterial(workerIcon);
      for (const w of this.workers) {
        if (w.moodSprite) {
          w.moodSprite.material = mat;
          w.moodSprite.visible = !this.isSetupMode;
        }
      }
      return;
    }

    for (const w of this.workers) {
      this.scene.remove(w.group);
    }
    this.workers = [];

    const ceoPos = this.buildingPositions.ceo;
    const ceoPath: THREE.Vector3[] = [
      new THREE.Vector3(ceoPos[0] + 0.4, 0.04, ceoPos[1] + 4.1),
      new THREE.Vector3(-2.6, 0.04, -3.2),
      new THREE.Vector3(-2.6, 0.04, 2.4),
      new THREE.Vector3(ceoPos[0] + 0.4, 0.04, ceoPos[1] + 4.1),
    ];

    const paths: THREE.Vector3[][] = [
      [
        new THREE.Vector3(-3.8, 0.04, -2.5),
        new THREE.Vector3(1.5, 0.04, -2.5),
        new THREE.Vector3(1.5, 0.04, 2.8),
        new THREE.Vector3(-3.8, 0.04, 2.8),
      ],
      [
        new THREE.Vector3(2.8, 0.04, -2.2),
        new THREE.Vector3(2.8, 0.04, 2.2),
        new THREE.Vector3(12.2, 0.04, 2.2),
        new THREE.Vector3(12.2, 0.04, -2.2),
      ],
      [
        new THREE.Vector3(-12.2, 0.04, -2.6),
        new THREE.Vector3(-4.2, 0.04, -2.6),
        new THREE.Vector3(-4.2, 0.04, 2.6),
        new THREE.Vector3(-12.2, 0.04, 2.6),
      ],
      [
        new THREE.Vector3(-3.2, 0.04, -10.5),
        new THREE.Vector3(0.4, 0.04, -10.5),
        new THREE.Vector3(0.4, 0.04, -3.5),
        new THREE.Vector3(-3.2, 0.04, -3.5),
      ],
    ];

    const spriteMat = this.getSpriteMaterial(workerIcon);
    for (let i = 0; i < desired; i++) {
      const isCeo = i === 0;
      const path = isCeo ? ceoPath : paths[(i - 1) % paths.length];
      const isCargo = !isCeo && i % 3 === 1;
      const vest = isCeo ? corpColor : i % 2 === 0 ? corpColor : '#f97316';
      const rig = createWorkerModel(vest, path, isCargo, isCeo);

      if (isCeo || i % 2 === 0) {
        const sp = new THREE.Sprite(spriteMat);
        sp.position.set(0, 1.95, 0);
        sp.scale.set(0.74, 0.74, 1);
        sp.renderOrder = 18;
        sp.visible = !this.isSetupMode;
        rig.group.add(sp);
        rig.moodSprite = sp;
      }

      this.scene.add(rig.group);
      this.workers.push(rig);
    }
  }

  private rebuildParkedTrucks(count: number, corpColor: string, corpDark: string): void {
    for (const t of this.parkedTrucks) {
      this.scene.remove(t.group);
    }
    this.parkedTrucks = [];

    const magPos = this.buildingPositions.magazzino;
    const visibleParked = Math.min(4, count);
    for (let i = 0; i < visibleParked; i++) {
      const truck = createTruckModel(corpColor, corpDark);
      truck.group.position.set(magPos[0] - 3.6 + i * 2.2, 0.04, magPos[1] + 5.2);
      truck.group.rotation.y = 0;
      this.scene.add(truck.group);
      this.parkedTrucks.push(truck);
    }
  }

  public triggerTruckDispatch(): void {
    const truck = createTruckModel(this.currentCorpColor, this.currentCorpDark);
    truck.active = true;
    truck.phase = 'loading';
    truck.loadingTimer = 1.35;
    truck.progress = 0;
    truck.speed = 0.095;
    truck.loadingCrates.visible = true;
    truck.loadingCrates.position.y = 0.45;

    const startPos = this.truckRoute.getPointAt(0);
    const aheadPos = this.truckRoute.getPointAt(0.03);
    truck.group.position.set(startPos.x, 0.04, startPos.z);
    _vDir.subVectors(aheadPos, startPos);
    if (_vDir.lengthSq() > 0.001) {
      truck.group.rotation.y = Math.atan2(_vDir.x, _vDir.z);
    }

    this.scene.add(truck.group);
    this.activeDispatches.push(truck);
  }

  public syncState(state: GameState): void {
    this.isSetupMode = !state.initialized;
    this.simSpeed = state.speed;
    this.factoryBuilt = state.buildings.fabbrica.level >= 1;
    this.factoryProducing =
      this.factoryBuilt && state.productionActive && state.rawMaterials >= 1;
    this.currentEmployeeStress = state.employeePsych.stress;
    this.currentShiftRate = state.productionShiftRate;

    this.unlockedLots = {
      nord: state.lots.nord.unlocked,
      est: state.lots.est.unlocked,
      sud: state.lots.sud.unlocked,
      ovest: state.lots.ovest.unlocked,
    };

    const colorChanged =
      this.currentCorpColor !== state.corporateColor ||
      this.currentCorpDark !== state.corporateColorDark;
    this.currentCorpColor = state.corporateColor;
    this.currentCorpDark = state.corporateColorDark;

    // Aggiorna posizioni correnti da state
    this.buildingPositions = { ...state.buildingPositions };
    this.gardenPosition = [...state.gardenPosition];
    this.gardenLevel = state.garden.level;
    this.gardenStructures = [...state.garden.structures];
    this.gardenStructureOffsets = { ...state.gardenStructureOffsets };
    this.truckRoute = this.createTruckRouteFromMagazzino(this.buildingPositions.magazzino);

    let rebuiltAnyBuilding = false;
    // Aggiorna i 6 edifici
    (Object.keys(state.buildings) as BuildingId[]).forEach((id) => {
      const b = state.buildings[id];
      const prevLevel = this.buildingLevels[id];
      this.buildingLevels[id] = b.level;
      const [bx, bz] = this.buildingPositions[id];
      const versionKey = `${b.level}_${state.corporateColor}`;

      if (this.buildingVersions.get(id) !== versionKey) {
        const old = this.buildingGroups.get(id);
        if (old) {
          this.scene.remove(old);
        }
        const model = buildDepartmentModel(
          id,
          b.level,
          state.corporateColor,
          state.corporateColorDark,
          this.textures,
        );
        model.position.set(bx, 0, bz);
        this.scene.add(model);
        this.buildingGroups.set(id, model);
        this.buildingVersions.set(id, versionKey);
        rebuiltAnyBuilding = true;
        if (old) {
          this.triggerBuildingBounce(id, true);
          if (b.level > prevLevel && prevLevel >= 1) {
            this.attachUpgradeScaffolding(id, b.level);
          }
        }
      } else {
        const existingGrp = this.buildingGroups.get(id);
        if (existingGrp && !this.dragActive) {
          existingGrp.position.set(bx, 0, bz);
        }
      }
    });

    if (rebuiltAnyBuilding) {
      this.refreshWindowGlowMaterials();
    }

    // Trofei 3D davanti all'Ufficio CEO
    const msKey = `${state.claimedMilestones.join(',')}_${this.buildingPositions.ceo.join(',')}`;
    if (this.claimedMilestonesKey !== msKey) {
      if (this.trophyGroup) {
        this.scene.remove(this.trophyGroup);
      }
      this.trophyGroup = createTrophyPedestalGroup(state.claimedMilestones);
      const [cx, cz] = this.buildingPositions.ceo;
      this.trophyGroup.position.set(cx, 0, cz + 4.35);
      this.scene.add(this.trophyGroup);
      this.claimedMilestonesKey = msKey;
    }

    // Aggiorna Giardino Interno 3D
    const offsetSig = Object.entries(state.gardenStructureOffsets)
      .sort()
      .map(([k, v]) => `${k}:${v?.join(',')}`)
      .join('|');
    const nextGardenVersion = `${state.garden.level}_${state.garden.structures.join(',')}_${state.corporateColor}_${offsetSig}`;
    if (this.gardenVersion !== nextGardenVersion) {
      const hadGarden = Boolean(this.gardenGroup);
      if (this.gardenGroup) {
        this.scene.remove(this.gardenGroup);
        this.gardenPopAnim = 1.0;
      }
      const gModel = buildGardenAreaModel(
        state.garden,
        state.corporateColor,
        this.textures,
        state.gardenStructureOffsets,
      );
      gModel.position.set(this.gardenPosition[0], 0, this.gardenPosition[1]);
      this.scene.add(gModel);
      this.gardenGroup = gModel;
      this.gardenVersion = nextGardenVersion;
      if (hadGarden) {
        this.spawnParticles(this.gardenPosition[0], 1.5, this.gardenPosition[1], 0x4ade80, 12);
      }
    } else if (this.gardenGroup && !this.dragActive) {
      this.gardenGroup.position.set(this.gardenPosition[0], 0, this.gardenPosition[1]);
    }

    // Uccellini visibili quando giardino costruito
    for (const bird of this.birds) {
      bird.center.set(this.gardenPosition[0], 0, this.gardenPosition[1]);
      bird.group.visible = !this.isSetupMode && state.garden.level >= 1;
    }

    // Aggiorna lotti
    (Object.keys(state.lots) as LotId[]).forEach((lotId) => {
      const unlocked = state.lots[lotId].unlocked;
      if (this.lotUnlockStates.get(lotId) !== unlocked || colorChanged) {
        this.rebuildLot(lotId, unlocked);
      }
    });

    // Omini & Routine
    const mgmt = getManagementStatus(state);
    const workerIcon: StatusIconType = mgmt.overloaded
      ? 'overload'
      : state.employeePsych.stress >= 75
        ? 'burnout'
        : state.employeePsych.stress >= 52 || state.employeePsych.happiness < 48
          ? 'stress'
          : 'happy';

    const totalHired = state.workersCount + state.techniciansCount + state.managersCount;
    const desiredCount = totalHired === 0 ? 1 : Math.min(14, 1 + totalHired);
    if (this.workers.length !== desiredCount || colorChanged) {
      this.rebuildWorkers(totalHired, state.corporateColor, workerIcon);
    }

    if (this.parkedTrucks.length !== Math.min(4, state.trucksCount) || colorChanged) {
      this.rebuildParkedTrucks(
        state.trucksCount,
        state.corporateColor,
        state.corporateColorDark,
      );
    }

    // Icone 3D di stato sopra edifici
    const fabPos = this.buildingPositions.fabbrica;
    const fabLvl = state.buildings.fabbrica.level;
    this.setBuildingBadge(
      'fabbrica',
      fabLvl === 0
        ? 'build'
        : mgmt.overloaded
          ? 'overload'
          : state.employeePsych.stress >= 75
            ? 'burnout'
            : null,
      fabPos[0],
      fabLvl === 0 ? 3.4 : 4.8 + fabLvl * 0.65,
      fabPos[1],
    );

    const hrPos = this.buildingPositions.hr;
    const hrLvl = state.buildings.hr.level;
    this.setBuildingBadge(
      'hr',
      hrLvl === 0
        ? 'build'
        : mgmt.overloaded
          ? 'overload'
          : totalHired > 0 && state.employeePsych.happiness >= 75
            ? 'happy'
            : totalHired > 0
              ? 'stress'
              : null,
      hrPos[0],
      hrLvl === 0 ? 3.2 : 3.4 + hrLvl * 0.55,
      hrPos[1],
    );

    const magPos = this.buildingPositions.magazzino;
    const magLvl = state.buildings.magazzino.level;
    const hasDelayOrOverdue =
      state.pendingRawDeliveries.length > 0 ||
      state.suppliers.some((s) => s.overdueDays > 0);
    this.setBuildingBadge(
      'magazzino',
      magLvl === 0 ? 'build' : hasDelayOrOverdue ? 'delay' : null,
      magPos[0],
      magLvl === 0 ? 3.4 : 4.2 + magLvl * 0.7,
      magPos[1],
    );

    const commPos = this.buildingPositions.commerciale;
    const commLvl = state.buildings.commerciale.level;
    this.setBuildingBadge(
      'commerciale',
      commLvl === 0 ? 'build' : state.customerSatisfaction >= 76 ? 'star' : null,
      commPos[0],
      commLvl === 0 ? 3.2 : 3.8 + commLvl * 0.6,
      commPos[1],
    );

    const rdPos = this.buildingPositions.rd;
    const rdLvl = state.buildings.rd.level;
    this.setBuildingBadge(
      'rd',
      rdLvl === 0 ? 'build' : null,
      rdPos[0],
      3.2,
      rdPos[1],
    );

    this.setBuildingBadge(
      'giardino',
      state.garden.level === 0
        ? 'build'
        : state.garden.structures.length > 0
          ? 'zen'
          : 'happy',
      this.gardenPosition[0],
      state.garden.level === 0 ? 2.6 : 2.9,
      this.gardenPosition[1],
    );

    // Bolle raccolta flottanti stile Hay Day / Clash of Clans
    this.syncCollectibleBubbles(state.collectibles);

    // Aggiorna posizione anello selezione se edificio spostato
    if (this.selectedBuildingId) {
      const [sx, sz] = this.buildingPositions[this.selectedBuildingId];
      this.selectionRing.position.set(sx, 0.08, sz);
    } else if (this.selectedGarden) {
      this.selectionRing.position.set(this.gardenPosition[0], 0.1, this.gardenPosition[1]);
    }
  }

  public setSelectedBuilding(id: BuildingId | null, zoomIn = false): void {
    this.selectedBuildingId = id;
    this.selectedGarden = false;
    if (!id) {
      this.selectionRing.visible = false;
      this.callbacks.onScreenAnchorUpdate?.(null);
      return;
    }
    const cfg = BUILDINGS_CONFIG[id];
    const [bx, bz] = this.buildingPositions[id];
    this.selectionRing.position.set(bx, 0.08, bz);
    const scale = Math.max(cfg.footprint[0], cfg.footprint[1]) / 7.5;
    this.selectionRing.scale.setScalar(scale);
    this.selectionRing.visible = true;

    this.cameraFocusTarget = new THREE.Vector3(bx, 0.5, bz);
    if (zoomIn) {
      this.cameraZoomDesiredDist = 32;
    }
  }

  public setSelectedGarden(zoomIn = false): void {
    this.selectedBuildingId = null;
    this.selectedGarden = true;
    const [gx, gz] = this.gardenPosition;
    this.selectionRing.position.set(gx, 0.1, gz);
    const scale = Math.max(GARDEN_FOOTPRINT[0], GARDEN_FOOTPRINT[1]) / 7.5;
    this.selectionRing.scale.setScalar(scale);
    this.selectionRing.visible = true;
    this.cameraFocusTarget = new THREE.Vector3(gx, 0.5, gz);
    if (zoomIn) {
      this.cameraZoomDesiredDist = 31;
    }
  }

  public focusEntity(target: { type: 'building'; id: BuildingId } | { type: 'garden' }): void {
    if (target.type === 'building') {
      this.setSelectedBuilding(target.id, true);
      this.triggerBuildingBounce(target.id, false);
    } else {
      this.setSelectedGarden(true);
      this.gardenPopAnim = 1.0;
    }
  }

  public resetCamera(): void {
    this.cameraFocusTarget = new THREE.Vector3(0, 0.5, 0);
    this.cameraZoomDesiredDist = 56;
  }

  /**
   * Attiva la Modalità Costruzione & Spostamento per l'edificio o struttura indicata.
   */
  public enterMoveMode(target: MoveTarget): void {
    this.armedMoveTarget = target;
    this.buildGrid.visible = true;
    this.controls.enabled = false;
    this.callbacks.onDragStateChange?.(target.label, true);
  }

  public cancelMoveMode(): void {
    if (this.dragActive) {
      this.restoreDragOriginalPosition();
      this.dragActive = null;
    }
    this.armedMoveTarget = null;
    this.buildGrid.visible = false;
    this.footprintPad.visible = false;
    this.controls.enabled = true;
    this.callbacks.onDragStateChange?.(null, true);
  }

  private restoreDragOriginalPosition(): void {
    if (!this.dragActive) return;
    if (this.dragActive.kind === 'building' && this.dragActive.id) {
      const grp = this.buildingGroups.get(this.dragActive.id as BuildingId);
      if (grp) grp.position.set(this.dragActive.origX, 0, this.dragActive.origZ);
    } else if (this.dragActive.kind === 'garden' && this.gardenGroup) {
      this.gardenGroup.position.set(this.dragActive.origX, 0, this.dragActive.origZ);
    } else if (this.dragActive.kind === 'gardenStructure' && this.gardenGroup && this.dragActive.id) {
      const item = this.gardenGroup.children.find(
        (c) => c.userData.gardenStructureId === this.dragActive?.id,
      );
      if (item) item.position.set(this.dragActive.origX, 0.25, this.dragActive.origZ);
    }
  }

  private beginDrag(target: MoveTarget): void {
    this.armedMoveTarget = null;
    this.controls.enabled = false;
    this.buildGrid.visible = true;
    this.footprintPad.visible = true;

    if (target.kind === 'building') {
      const [bx, bz] = this.buildingPositions[target.id];
      const [fpW, fpD] = BUILDINGS_CONFIG[target.id].footprint;
      this.dragActive = {
        kind: 'building',
        id: target.id,
        label: target.label,
        origX: bx,
        origZ: bz,
        curX: bx,
        curZ: bz,
        valid: true,
        fpW,
        fpD,
      };
      this.footprintPad.scale.set(fpW, fpD, 1);
      this.footprintPad.position.set(bx, 0.12, bz);
    } else if (target.kind === 'garden') {
      const [gx, gz] = this.gardenPosition;
      const scaleBoost = this.gardenLevel <= 0 ? 0.92 : 1 + (this.gardenLevel - 1) * 0.11;
      const fpW = GARDEN_FOOTPRINT[0] * scaleBoost;
      const fpD = GARDEN_FOOTPRINT[1] * scaleBoost;
      this.dragActive = {
        kind: 'garden',
        label: target.label,
        origX: gx,
        origZ: gz,
        curX: gx,
        curZ: gz,
        valid: true,
        fpW,
        fpD,
      };
      this.footprintPad.scale.set(fpW, fpD, 1);
      this.footprintPad.position.set(gx, 0.12, gz);
    } else {
      const sid = target.id;
      const cfg = GARDEN_STRUCTURES.find((s) => s.id === sid);
      const scaleBoost = this.gardenLevel <= 0 ? 0.92 : 1 + (this.gardenLevel - 1) * 0.11;
      const custom = this.gardenStructureOffsets[sid];
      const ox = custom ? custom[0] : (cfg?.slotOffset[0] ?? 0) * scaleBoost;
      const oz = custom ? custom[1] : (cfg?.slotOffset[1] ?? 0) * scaleBoost;
      this.dragActive = {
        kind: 'gardenStructure',
        id: sid,
        label: target.label,
        origX: ox,
        origZ: oz,
        curX: ox,
        curZ: oz,
        valid: true,
        fpW: 2.4,
        fpD: 2.0,
      };
      this.footprintPad.scale.set(2.4, 2.0, 1);
      this.footprintPad.position.set(
        this.gardenPosition[0] + ox,
        0.35,
        this.gardenPosition[1] + oz,
      );
    }
    this.footprintPadMat.color.setHex(0x22c55e);
    this.callbacks.onDragStateChange?.(target.label, true);
  }

  private validatePlacement(
    kind: 'building' | 'garden' | 'gardenStructure',
    id: BuildingId | GardenStructureId | undefined,
    x: number,
    z: number,
    fpW: number,
    fpD: number,
  ): boolean {
    if (kind === 'gardenStructure') {
      const scaleBoost = this.gardenLevel <= 0 ? 0.92 : 1 + (this.gardenLevel - 1) * 0.11;
      const maxX = (GARDEN_FOOTPRINT[0] * scaleBoost) / 2 - 1.2;
      const maxZ = (GARDEN_FOOTPRINT[1] * scaleBoost) / 2 - 1.1;
      return Math.abs(x) <= maxX && Math.abs(z) <= maxZ;
    }

    const hw = fpW / 2;
    const hd = fpD / 2;

    // Dentro piazzale centrale [-19.2..19.0] x [-18.8..14.0] oppure dentro un lotto sbloccato
    const inCentralYard =
      x - hw >= -19.2 && x + hw <= 19.0 && z - hd >= -18.8 && z + hd <= 14.0;

    const inUnlockedLot = (Object.keys(LOTS_CONFIG) as LotId[]).some((lid) => {
      if (!this.unlockedLots[lid]) return false;
      const [lx, lz] = LOTS_CONFIG[lid].position;
      const [lw, ld] = LOTS_CONFIG[lid].size;
      return (
        x - hw >= lx - lw / 2 + 0.8 &&
        x + hw <= lx + lw / 2 - 0.8 &&
        z - hd >= lz - ld / 2 + 0.8 &&
        z + hd <= lz + ld / 2 - 0.8
      );
    });

    if (!inCentralYard && !inUnlockedLot) return false;

    // Non coprire la piazzetta verde centrale [-2.8..2.8]
    if (Math.abs(x) < hw + 2.6 && Math.abs(z) < hd + 2.6) {
      return false;
    }

    // Controlla collisioni con altri edifici e giardino
    const others: Array<{ key: string; cx: number; cz: number; w: number; d: number }> = (
      Object.keys(this.buildingPositions) as BuildingId[]
    ).map((bid) => ({
      key: bid,
      cx: this.buildingPositions[bid][0],
      cz: this.buildingPositions[bid][1],
      w: BUILDINGS_CONFIG[bid].footprint[0],
      d: BUILDINGS_CONFIG[bid].footprint[1],
    }));
    const gScale = this.gardenLevel <= 0 ? 0.92 : 1 + (this.gardenLevel - 1) * 0.11;
    others.push({
      key: 'giardino',
      cx: this.gardenPosition[0],
      cz: this.gardenPosition[1],
      w: GARDEN_FOOTPRINT[0] * gScale,
      d: GARDEN_FOOTPRINT[1] * gScale,
    });

    for (const o of others) {
      if (kind === 'building' && o.key === id) continue;
      if (kind === 'garden' && o.key === 'giardino') continue;
      if (
        Math.abs(x - o.cx) < hw + o.w / 2 - 0.4 &&
        Math.abs(z - o.cz) < hd + o.d / 2 - 0.4
      ) {
        return false;
      }
    }
    return true;
  }

  private bindEvents(): void {
    const dom = this.renderer.domElement;

    const clearLongPress = () => {
      if (this.longPressTimer !== null) {
        window.clearTimeout(this.longPressTimer);
        this.longPressTimer = null;
      }
    };

    const raycastEntityAt = (clientX: number, clientY: number): MoveTarget | null => {
      const rect = dom.getBoundingClientRect();
      _rayMouse.x = ((clientX - rect.left) / rect.width) * 2 - 1;
      _rayMouse.y = -((clientY - rect.top) / rect.height) * 2 + 1;
      this.raycaster.setFromCamera(_rayMouse, this.camera);
      const targets: THREE.Object3D[] = [...Array.from(this.buildingGroups.values())];
      if (this.gardenGroup) targets.push(this.gardenGroup);
      const hits = this.raycaster.intersectObjects(targets, true);
      if (hits.length === 0) return null;
      const hit = hits[0].object;
      if (hit.userData.buildingId) {
        const bid = hit.userData.buildingId as BuildingId;
        return { kind: 'building', id: bid, label: BUILDINGS_CONFIG[bid].shortName };
      }
      if (hit.userData.gardenStructureId) {
        const sid = hit.userData.gardenStructureId as GardenStructureId;
        const scfg = GARDEN_STRUCTURES.find((s) => s.id === sid);
        return { kind: 'gardenStructure', id: sid, label: scfg?.name ?? 'Struttura' };
      }
      if (hit.userData.isGarden) {
        return { kind: 'garden', label: 'Giardino Interno' };
      }
      return null;
    };

    const onPointerDown = (e: PointerEvent) => {
      if (this.pointerDownId !== null) return;
      this.pointerDownId = e.pointerId;
      this.pointerDownPos = {
        x: e.clientX,
        y: e.clientY,
        time: performance.now(),
      };

      if (this.isSetupMode) return;

      if (this.armedMoveTarget) {
        this.beginDrag(this.armedMoveTarget);
        return;
      }

      clearLongPress();
      const cx = e.clientX;
      const cy = e.clientY;
      this.longPressTimer = window.setTimeout(() => {
        if (this.pointerDownId === null || this.isSetupMode) return;
        const target = raycastEntityAt(cx, cy);
        if (target) {
          this.beginDrag(target);
        }
      }, 420);
    };

    const onPointerMove = (e: PointerEvent) => {
      if (e.pointerId !== this.pointerDownId) return;

      if (!this.dragActive) {
        const dist = Math.hypot(
          e.clientX - this.pointerDownPos.x,
          e.clientY - this.pointerDownPos.y,
        );
        if (dist > 8) {
          clearLongPress();
        }
        return;
      }

      const rect = dom.getBoundingClientRect();
      _rayMouse.x = ((e.clientX - rect.left) / rect.width) * 2 - 1;
      _rayMouse.y = -((e.clientY - rect.top) / rect.height) * 2 + 1;
      this.raycaster.setFromCamera(_rayMouse, this.camera);
      if (!this.raycaster.ray.intersectPlane(_groundPlane, _planeHit)) return;

      if (this.dragActive.kind === 'gardenStructure') {
        const ox = Math.round((_planeHit.x - this.gardenPosition[0]) * 2) / 2;
        const oz = Math.round((_planeHit.z - this.gardenPosition[1]) * 2) / 2;
        const valid = this.validatePlacement(
          'gardenStructure',
          this.dragActive.id,
          ox,
          oz,
          this.dragActive.fpW,
          this.dragActive.fpD,
        );
        this.dragActive.curX = ox;
        this.dragActive.curZ = oz;
        this.dragActive.valid = valid;

        const item = this.gardenGroup?.children.find(
          (c) => c.userData.gardenStructureId === this.dragActive?.id,
        );
        if (item) {
          item.position.set(ox, 0.72, oz);
        }
        this.footprintPad.position.set(
          this.gardenPosition[0] + ox,
          0.35,
          this.gardenPosition[1] + oz,
        );
      } else {
        const sx = Math.round(_planeHit.x);
        const sz = Math.round(_planeHit.z);
        const valid = this.validatePlacement(
          this.dragActive.kind,
          this.dragActive.id,
          sx,
          sz,
          this.dragActive.fpW,
          this.dragActive.fpD,
        );
        this.dragActive.curX = sx;
        this.dragActive.curZ = sz;
        this.dragActive.valid = valid;

        if (this.dragActive.kind === 'building' && this.dragActive.id) {
          const grp = this.buildingGroups.get(this.dragActive.id as BuildingId);
          if (grp) grp.position.set(sx, 0.75, sz);
        } else if (this.dragActive.kind === 'garden' && this.gardenGroup) {
          this.gardenGroup.position.set(sx, 0.75, sz);
        }
        this.footprintPad.position.set(sx, 0.12, sz);
      }

      this.footprintPadMat.color.setHex(this.dragActive.valid ? 0x22c55e : 0xef4444);
      this.callbacks.onDragStateChange?.(this.dragActive.label, this.dragActive.valid);
    };

    const onPointerUp = (e: PointerEvent) => {
      if (e.pointerId !== this.pointerDownId) return;
      this.pointerDownId = null;
      clearLongPress();
      if (this.isSetupMode) return;

      if (this.dragActive) {
        const d = this.dragActive;
        this.dragActive = null;
        this.buildGrid.visible = false;
        this.footprintPad.visible = false;
        this.controls.enabled = true;
        this.callbacks.onDragStateChange?.(null, true);

        if (d.valid) {
          if (d.kind === 'building' && d.id) {
            const bid = d.id as BuildingId;
            const grp = this.buildingGroups.get(bid);
            if (grp) grp.position.set(d.curX, 0, d.curZ);
            this.triggerBuildingBounce(bid, true);
            this.callbacks.onMoveEntity?.({ kind: 'building', id: bid, x: d.curX, z: d.curZ });
          } else if (d.kind === 'garden') {
            if (this.gardenGroup) this.gardenGroup.position.set(d.curX, 0, d.curZ);
            this.gardenPopAnim = 1.0;
            this.spawnParticles(d.curX, 1.5, d.curZ, 0x4ade80, 12);
            this.callbacks.onMoveEntity?.({ kind: 'garden', x: d.curX, z: d.curZ });
          } else if (d.kind === 'gardenStructure' && d.id) {
            const sid = d.id as GardenStructureId;
            const item = this.gardenGroup?.children.find(
              (c) => c.userData.gardenStructureId === sid,
            );
            if (item) item.position.set(d.curX, 0.25, d.curZ);
            this.spawnParticles(
              this.gardenPosition[0] + d.curX,
              1.4,
              this.gardenPosition[1] + d.curZ,
              0x38bdf8,
              10,
            );
            this.callbacks.onMoveEntity?.({
              kind: 'gardenStructure',
              id: sid,
              ox: d.curX,
              oz: d.curZ,
            });
          }
        } else {
          if (d.kind === 'building' && d.id) {
            const grp = this.buildingGroups.get(d.id as BuildingId);
            if (grp) grp.position.set(d.origX, 0, d.origZ);
          } else if (d.kind === 'garden' && this.gardenGroup) {
            this.gardenGroup.position.set(d.origX, 0, d.origZ);
          } else if (d.kind === 'gardenStructure' && d.id) {
            const item = this.gardenGroup?.children.find(
              (c) => c.userData.gardenStructureId === d.id,
            );
            if (item) item.position.set(d.origX, 0.25, d.origZ);
          }
        }
        return;
      }

      const dx = e.clientX - this.pointerDownPos.x;
      const dy = e.clientY - this.pointerDownPos.y;
      const dist = Math.hypot(dx, dy);
      const elapsed = performance.now() - this.pointerDownPos.time;

      if (dist < 10 && elapsed < 390) {
        this.handleTap(e.clientX, e.clientY);
      }
    };

    const onPointerCancel = () => {
      this.pointerDownId = null;
      clearLongPress();
      if (this.dragActive) {
        this.cancelMoveMode();
      }
    };

    const onResize = () => {
      if (this.disposed) return;
      const w = this.container.clientWidth || window.innerWidth;
      const h = this.container.clientHeight || window.innerHeight;
      this.camera.aspect = w / h;
      this.camera.updateProjectionMatrix();
      this.renderer.setSize(w, h);
    };

    const onContextLost = (e: Event) => {
      e.preventDefault();
      this.callbacks.onContextLost?.();
    };

    dom.addEventListener('pointerdown', onPointerDown);
    dom.addEventListener('pointermove', onPointerMove);
    dom.addEventListener('pointerup', onPointerUp);
    dom.addEventListener('pointercancel', onPointerCancel);
    dom.addEventListener('webglcontextlost', onContextLost);
    window.addEventListener('resize', onResize);

    (this as unknown as { _cleanupEvents: () => void })._cleanupEvents = () => {
      clearLongPress();
      dom.removeEventListener('pointerdown', onPointerDown);
      dom.removeEventListener('pointermove', onPointerMove);
      dom.removeEventListener('pointerup', onPointerUp);
      dom.removeEventListener('pointercancel', onPointerCancel);
      dom.removeEventListener('webglcontextlost', onContextLost);
      window.removeEventListener('resize', onResize);
    };
  }

  private handleTap(clientX: number, clientY: number): void {
    const rect = this.renderer.domElement.getBoundingClientRect();
    _rayMouse.x = ((clientX - rect.left) / rect.width) * 2 - 1;
    _rayMouse.y = -((clientY - rect.top) / rect.height) * 2 + 1;

    this.raycaster.setFromCamera(_rayMouse, this.camera);

    // 1. Controlla prima le Bolle Raccolta Flottanti!
    const bubbleTargets = Array.from(this.collectibleSprites.values()).map((e) => e.sprite);
    if (bubbleTargets.length > 0) {
      const bHits = this.raycaster.intersectObjects(bubbleTargets, false);
      if (bHits.length > 0) {
        const bid = bHits[0].object.userData.collectBubbleId as string | undefined;
        const deptId = bHits[0].object.userData.buildingId as BuildingId | undefined;
        if (bid) {
          if (deptId) this.triggerBuildingBounce(deptId, true);
          this.callbacks.onCollectBubble?.(bid, clientX, clientY);
          return;
        }
      }
    }

    // 2. Edifici, Lotti, Giardino
    const targets: THREE.Object3D[] = [
      ...Array.from(this.buildingGroups.values()),
      ...this.lotHitMeshes,
    ];
    if (this.gardenGroup) targets.push(this.gardenGroup);

    const intersects = this.raycaster.intersectObjects(targets, true);
    if (intersects.length === 0) return;

    const hit = intersects[0].object;
    if (hit.userData.buildingId) {
      const id = hit.userData.buildingId as BuildingId;
      this.triggerBuildingBounce(id, true);
      this.callbacks.onSelectBuilding(id);
      return;
    }
    if (hit.userData.isGarden) {
      this.gardenPopAnim = 1.0;
      this.spawnParticles(this.gardenPosition[0], 1.5, this.gardenPosition[1], 0x4ade80, 10);
      this.callbacks.onSelectGarden();
      return;
    }
    if (hit.userData.lotId) {
      this.callbacks.onSelectLot(hit.userData.lotId as LotId);
    }
  }

  private startLoop(): void {
    const tick = () => {
      if (this.disposed) return;

      const now = performance.now();
      const rawDt = (now - this.lastTime) / 1000;
      this.lastTime = now;
      const dt = Math.min(rawDt, 0.05);

      this.updateSimulationVisuals(dt);

      if (this.isSetupMode) {
        const t = now * 0.00018;
        this.camera.position.x = Math.cos(t) * 44;
        this.camera.position.z = Math.sin(t) * 44;
        this.camera.position.y = 28;
        this.camera.lookAt(0, 1.2, 0);
      } else {
        if (this.cameraFocusTarget) {
          this.controls.target.x = THREE.MathUtils.damp(
            this.controls.target.x,
            this.cameraFocusTarget.x,
            6.5,
            dt,
          );
          this.controls.target.z = THREE.MathUtils.damp(
            this.controls.target.z,
            this.cameraFocusTarget.z,
            6.5,
            dt,
          );
          if (
            Math.abs(this.controls.target.x - this.cameraFocusTarget.x) < 0.08 &&
            Math.abs(this.controls.target.z - this.cameraFocusTarget.z) < 0.08
          ) {
            this.cameraFocusTarget = null;
          }
        }

        if (this.cameraZoomDesiredDist !== null) {
          _vDir.subVectors(this.camera.position, this.controls.target);
          const curDist = _vDir.length() || 40;
          const nextDist = THREE.MathUtils.damp(curDist, this.cameraZoomDesiredDist, 5.2, dt);
          _vDir.normalize().multiplyScalar(nextDist);
          this.camera.position.copy(this.controls.target).add(_vDir);
          if (Math.abs(nextDist - this.cameraZoomDesiredDist) < 0.25) {
            this.cameraZoomDesiredDist = null;
          }
        }

        this.controls.update();
        this.emitScreenAnchor();
      }

      this.renderer.render(this.scene, this.camera);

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

  private emitScreenAnchor(): void {
    if (!this.callbacks.onScreenAnchorUpdate) return;
    if (!this.selectedBuildingId && !this.selectedGarden) {
      if (this.lastAnchor.x !== -9999) {
        this.lastAnchor.x = -9999;
        this.callbacks.onScreenAnchorUpdate(null);
      }
      return;
    }

    if (this.selectedBuildingId) {
      const [bx, bz] = this.buildingPositions[this.selectedBuildingId];
      _projVec.set(bx, 1.4, bz);
    } else {
      _projVec.set(this.gardenPosition[0], 1.2, this.gardenPosition[1]);
    }
    _projVec.project(this.camera);
    const rect = this.renderer.domElement.getBoundingClientRect();
    const sx = ((_projVec.x + 1) / 2) * rect.width + rect.left;
    const sy = ((-_projVec.y + 1) / 2) * rect.height + rect.top;

    if (Math.hypot(sx - this.lastAnchor.x, sy - this.lastAnchor.y) >= 1.5) {
      this.lastAnchor.x = sx;
      this.lastAnchor.y = sy;
      this.callbacks.onScreenAnchorUpdate({ x: sx, y: sy });
    }
  }

  private afterDraw(cb: () => void): void {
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

  private updateDayNightLighting(dt: number): void {
    if (this.isSetupMode) return;
    const clockSpeed = this.simSpeed === 3 ? 0.045 : this.simSpeed === 1 ? 0.018 : 0.002;
    this.dayClock = (this.dayClock + dt * clockSpeed) % 1;

    const c = this.dayClock;
    let phase: DayPhase = 'mattina';
    let nightMix = 0;

    if (c < 0.34) {
      phase = 'mattina';
      const t = c / 0.34;
      _colWorkSky.copy(_colMorningSky).lerp(_colAfternoonSky, t * 0.45);
      _colSunWork.copy(_colSunDay);
      _colHemiWork.copy(_colHemiDay);
      this.sunLight.intensity = 2.15;
      this.hemiLight.intensity = 1.05;
    } else if (c < 0.54) {
      phase = 'pomeriggio';
      const t = (c - 0.34) / 0.2;
      _colWorkSky.copy(_colAfternoonSky).lerp(_colSunsetSky, t * 0.45);
      _colSunWork.copy(_colSunDay).lerp(_colSunSunset, t * 0.35);
      _colHemiWork.copy(_colHemiDay).lerp(_colHemiSunset, t * 0.4);
      this.sunLight.intensity = 2.05 - t * 0.25;
      this.hemiLight.intensity = 1.0 - t * 0.1;
    } else if (c < 0.72) {
      phase = 'tramonto';
      const t = (c - 0.54) / 0.18;
      if (t < 0.5) {
        const k = t * 2;
        _colWorkSky.copy(_colAfternoonSky).lerp(_colSunsetSky, 0.45 + k * 0.55);
        _colSunWork.copy(_colSunDay).lerp(_colSunSunset, 0.35 + k * 0.65);
        _colHemiWork.copy(_colHemiDay).lerp(_colHemiSunset, 0.4 + k * 0.6);
        this.sunLight.intensity = 1.8 - k * 0.4;
        nightMix = k * 0.3;
      } else {
        const k = (t - 0.5) * 2;
        _colWorkSky.copy(_colSunsetSky).lerp(_colNightSky, k);
        _colSunWork.copy(_colSunSunset).lerp(_colSunNight, k);
        _colHemiWork.copy(_colHemiSunset).lerp(_colHemiNight, k);
        this.sunLight.intensity = 1.4 - k * 0.85;
        this.hemiLight.intensity = 0.9 - k * 0.4;
        nightMix = 0.3 + k * 0.7;
      }
    } else if (c < 0.92) {
      phase = 'notte';
      _colWorkSky.copy(_colNightSky);
      _colSunWork.copy(_colSunNight);
      _colHemiWork.copy(_colHemiNight);
      this.sunLight.intensity = 0.55;
      this.hemiLight.intensity = 0.52;
      nightMix = 1;
    } else {
      phase = 'mattina';
      const t = (c - 0.92) / 0.08;
      _colWorkSky.copy(_colNightSky).lerp(_colMorningSky, t);
      _colSunWork.copy(_colSunNight).lerp(_colSunDay, t);
      _colHemiWork.copy(_colHemiNight).lerp(_colHemiDay, t);
      this.sunLight.intensity = 0.55 + t * 1.6;
      this.hemiLight.intensity = 0.52 + t * 0.53;
      nightMix = 1 - t;
    }

    if (phase !== this.currentDayPhase) {
      this.currentDayPhase = phase;
      this.callbacks.onDayPhaseChange?.(phase);
    }

    // Posizione arco solare
    const sunAngle = c * Math.PI * 2 - Math.PI * 0.15;
    this.sunLight.position.set(
      Math.cos(sunAngle) * 42,
      Math.max(16, Math.abs(Math.sin(sunAngle)) * 48 + 14),
      Math.sin(sunAngle) * 32,
    );
    this.sunLight.color.copy(_colSunWork);
    this.hemiLight.color.copy(_colHemiWork);
    (this.scene.background as THREE.Color).copy(_colWorkSky);
    if (this.scene.fog instanceof THREE.Fog) {
      this.scene.fog.color.copy(_colWorkSky);
    }

    // Accendi lampioni, finestre e fari camioncini di sera/notte!
    const winGlow = 0.32 + nightMix * 1.65;
    for (const mat of this.windowGlowMats) {
      mat.emissiveIntensity = winGlow;
    }
    const bulbGlow = 0.25 + nightMix * 2.1;
    for (const mat of this.lampBulbMats) {
      mat.emissiveIntensity = bulbGlow;
    }
    const haloAlpha = nightMix * 0.42;
    for (const mat of this.lampHaloMats) {
      mat.opacity = haloAlpha;
    }
    for (const pl of this.nightCourtyardLights) {
      pl.intensity = nightMix * 1.65;
    }

    const showHeadlights = nightMix > 0.35;
    for (const tr of this.activeDispatches) {
      tr.headlightMat.emissiveIntensity = 0.45 + nightMix * 1.9;
      for (const cone of tr.lightCones) {
        cone.visible = showHeadlights;
        (cone.material as THREE.MeshBasicMaterial).opacity = nightMix * 0.26;
      }
    }
  }

  private updateSimulationVisuals(dt: number): void {
    const motionFactor = this.isSetupMode
      ? 0.8
      : this.simSpeed === 0
        ? 0.1
        : this.simSpeed === 3
          ? 2.2
          : 1.0;

    this.updateDayNightLighting(dt);

    // 1. Squash & Stretch elastico stile Clash of Clans
    this.buildingPopAnim.forEach((timer, id) => {
      const grp = this.buildingGroups.get(id);
      if (!grp) return;
      const nextT = Math.max(0, timer - dt * 2.7);
      const wave = Math.sin((1 - nextT) * Math.PI * 2.5) * nextT;
      const sy = 1 + wave * 0.18;
      const sxz = 1 - wave * 0.11;
      grp.scale.set(sxz, sy, sxz);
      if (nextT <= 0) {
        grp.scale.set(1, 1, 1);
        this.buildingPopAnim.delete(id);
      } else {
        this.buildingPopAnim.set(id, nextT);
      }
    });

    // Impalcature temporanee post-potenziamento
    this.upgradeScaffolds.forEach((entry, key) => {
      entry.timer -= dt;
      if (entry.timer <= 0) {
        this.scene.remove(entry.mesh);
        this.upgradeScaffolds.delete(key);
      }
    });

    // 2. Omini stilizzati con routine quotidiane (Lavoro -> Pausa Giardino/Mensa!)
    const isBreakTime =
      !this.isSetupMode &&
      this.dayClock >= 0.52 &&
      this.dayClock < 0.72 &&
      this.gardenLevel >= 1;

    for (let wi = 0; wi < this.workers.length; wi++) {
      const w = this.workers[wi];
      if (!w.isCeo && isBreakTime) {
        // Cammina fisicamente verso il Giardino Interno o una struttura relax (Mensa/Piscina/Palestra)
        let targetX = this.gardenPosition[0] + ((wi % 3) - 1) * 1.5;
        let targetZ = this.gardenPosition[1] + ((wi % 2) === 0 ? -1.1 : 1.1);
        if (this.gardenStructures.length > 0) {
          const sid = this.gardenStructures[wi % this.gardenStructures.length];
          const scfg = GARDEN_STRUCTURES.find((s) => s.id === sid);
          const custom = this.gardenStructureOffsets[sid];
          const scaleBoost = this.gardenLevel <= 0 ? 0.92 : 1 + (this.gardenLevel - 1) * 0.11;
          const ox = custom ? custom[0] : (scfg?.slotOffset[0] ?? 0) * scaleBoost;
          const oz = custom ? custom[1] : (scfg?.slotOffset[1] ?? 0) * scaleBoost;
          targetX = this.gardenPosition[0] + ox * 0.85;
          targetZ = this.gardenPosition[1] + oz * 0.85;
        }

        _vA.set(targetX, 0.04, targetZ);
        const dist = w.group.position.distanceTo(_vA);
        if (dist > 0.35) {
          _vDir.subVectors(_vA, w.group.position).normalize();
          w.group.position.addScaledVector(_vDir, Math.min(dist, dt * w.speed * motionFactor));
          w.group.rotation.y = Math.atan2(_vDir.x, _vDir.z);
          const swing = Math.sin(performance.now() * 0.009 + wi) * 0.5;
          w.leftLeg.rotation.x = swing;
          w.rightLeg.rotation.x = -swing;
          w.leftArm.rotation.x = -swing * 0.6;
          w.rightArm.rotation.x = swing * 0.6;
        } else {
          w.leftLeg.rotation.x = 0;
          w.rightLeg.rotation.x = 0;
          w.leftArm.rotation.x = Math.sin(performance.now() * 0.004 + wi) * 0.15;
          w.rightArm.rotation.x = -w.leftArm.rotation.x;
        }

        if (w.moodSprite && w.routineMode !== 'break') {
          w.routineMode = 'break';
          const icon: StatusIconType =
            this.gardenStructures.includes('mensa') && wi % 2 === 0 ? 'coffee' : 'heart';
          w.moodSprite.material = this.getSpriteMaterial(icon);
        }
      } else {
        if (w.moodSprite && w.routineMode !== 'work') {
          w.routineMode = 'work';
          const workIcon: StatusIconType =
            this.currentShiftRate > 1.1 || this.currentEmployeeStress >= 60
              ? 'sweat'
              : 'happy';
          w.moodSprite.material = this.getSpriteMaterial(workIcon);
        }

        const from = w.waypoints[w.segmentIndex];
        const to = w.waypoints[(w.segmentIndex + 1) % w.waypoints.length];
        const segLen = from.distanceTo(to) || 1;
        w.segmentProgress += (dt * w.speed * motionFactor) / segLen;
        if (w.segmentProgress >= 1) {
          w.segmentProgress -= 1;
          w.segmentIndex = (w.segmentIndex + 1) % w.waypoints.length;
        }
        const curFrom = w.waypoints[w.segmentIndex];
        const curTo = w.waypoints[(w.segmentIndex + 1) % w.waypoints.length];
        w.group.position.lerpVectors(curFrom, curTo, w.segmentProgress);

        _vDir.subVectors(curTo, curFrom);
        if (_vDir.lengthSq() > 0.001) {
          w.group.rotation.y = Math.atan2(_vDir.x, _vDir.z);
        }

        const swing = Math.sin(w.segmentProgress * segLen * 3.4) * 0.55;
        w.leftLeg.rotation.x = swing;
        w.rightLeg.rotation.x = -swing;
        w.leftArm.rotation.x = -swing * 0.65;
        w.rightArm.rotation.x = swing * 0.65;
      }
    }

    // 3. Camioncini: prima caricano le casse in baia, poi partono lungo la strada!
    for (let i = this.activeDispatches.length - 1; i >= 0; i--) {
      const t = this.activeDispatches[i];
      if (t.phase === 'loading') {
        t.loadingTimer -= dt * (this.simSpeed === 0 ? 0.3 : motionFactor);
        const loadRatio = Math.max(0, t.loadingTimer / 1.35);
        t.loadingCrates.position.y = loadRatio * 0.6;
        if (t.loadingTimer <= 0) {
          t.phase = 'driving';
          t.loadingCrates.visible = false;
        }
        continue;
      }

      t.progress += dt * t.speed * (this.simSpeed === 0 ? 0.25 : motionFactor);
      if (t.progress >= 1) {
        this.scene.remove(t.group);
        this.activeDispatches.splice(i, 1);
        continue;
      }
      this.truckRoute.getPointAt(t.progress, _vA);
      const ahead = Math.min(1, t.progress + 0.015);
      this.truckRoute.getPointAt(ahead, _vB);
      t.group.position.set(_vA.x, 0.04, _vA.z);
      _vDir.subVectors(_vB, _vA);
      if (_vDir.lengthSq() > 0.0001) {
        t.group.rotation.y = Math.atan2(_vDir.x, _vDir.z);
      }
      for (const wh of t.wheels) {
        wh.rotation.x += dt * 12 * motionFactor;
      }
    }

    // 4. Vapore/fumo da tutti i comignoli attivi della Fabbrica
    if (this.factoryBuilt && this.factoryProducing && this.simSpeed > 0) {
      this.smokeTimer += dt * motionFactor;
      if (this.smokeTimer >= 0.42 && this.smokePuffs.length < 24) {
        this.smokeTimer = 0;
        const fabGrp = this.buildingGroups.get('fabbrica');
        const fabPos = this.buildingPositions.fabbrica;
        const chimneys: [number, number, number][] = (fabGrp?.userData.chimneys as [
          number,
          number,
          number,
        ][]) ?? [[-1.2, 5.6, -1.0]];

        for (const [ox, oy, oz] of chimneys) {
          if (this.smokePuffs.length >= 24) break;
          const puff = new THREE.Mesh(this.smokeGeo, this.smokeMat.clone());
          puff.position.set(
            fabPos[0] + ox + (Math.random() - 0.5) * 0.25,
            oy,
            fabPos[1] + oz + (Math.random() - 0.5) * 0.25,
          );
          this.scene.add(puff);
          this.smokePuffs.push({
            mesh: puff,
            age: 0,
            life: 2.1,
            origin: puff.position.clone(),
          });
        }
      }
    }

    for (let i = this.smokePuffs.length - 1; i >= 0; i--) {
      const sp = this.smokePuffs[i];
      sp.age += dt * motionFactor;
      if (sp.age >= sp.life) {
        this.scene.remove(sp.mesh);
        (sp.mesh.material as THREE.Material).dispose();
        this.smokePuffs.splice(i, 1);
        continue;
      }
      const ratio = sp.age / sp.life;
      sp.mesh.position.y = sp.origin.y + ratio * 3.8;
      sp.mesh.position.x = sp.origin.x + ratio * 1.25;
      sp.mesh.scale.setScalar(0.5 + ratio * 1.45);
      (sp.mesh.material as THREE.MeshStandardMaterial).opacity = (1 - ratio) * 0.45;
    }

    // 4b. Particelle scintille 3D al tocco / upgrade
    for (let i = this.sparks.length - 1; i >= 0; i--) {
      const sp = this.sparks[i];
      sp.age += dt;
      if (sp.age >= sp.life) {
        this.scene.remove(sp.mesh);
        (sp.mesh.material as THREE.Material).dispose();
        this.sparks.splice(i, 1);
        continue;
      }
      sp.vel.y -= 9.5 * dt;
      sp.mesh.position.addScaledVector(sp.vel, dt);
      sp.mesh.rotation.x += dt * 6;
      sp.mesh.rotation.y += dt * 7;
      const ratio = 1 - sp.age / sp.life;
      sp.mesh.scale.setScalar(ratio);
      (sp.mesh.material as THREE.MeshBasicMaterial).opacity = ratio;
    }

    // 5. Nuvole con ombre sincronizzate + uccellini nel giardino
    for (const c of this.clouds) {
      c.mesh.position.x += dt * c.speed;
      if (c.mesh.position.x > 65) c.mesh.position.x = -65;
      c.shadow.position.x = c.mesh.position.x + 3.5;
      c.shadow.position.z = c.mesh.position.z + 2.5;
    }

    const birdTime = performance.now() * 0.001;
    for (const b of this.birds) {
      if (!b.group.visible) continue;
      const ang = birdTime * b.speed + b.phase;
      const nx = b.center.x + Math.cos(ang) * b.radius;
      const nz = b.center.z + Math.sin(ang) * b.radius;
      const ny = b.baseY + Math.sin(ang * 2.2) * 0.35;
      b.group.position.set(nx, ny, nz);
      b.group.rotation.y = Math.atan2(-Math.sin(ang), Math.cos(ang));
      const flap = Math.sin(birdTime * 15 + b.phase) * 0.62;
      b.leftWing.rotation.z = flap;
      b.rightWing.rotation.z = -flap;
    }

    if (this.gardenPopAnim > 0 && this.gardenGroup) {
      this.gardenPopAnim = Math.max(0, this.gardenPopAnim - dt * 2.7);
      const wave = Math.sin((1 - this.gardenPopAnim) * Math.PI * 2.5) * this.gardenPopAnim;
      const sy = 1 + wave * 0.16;
      const sxz = 1 - wave * 0.08;
      this.gardenGroup.scale.set(sxz, sy, sxz);
      if (this.gardenPopAnim <= 0) this.gardenGroup.scale.set(1, 1, 1);
    }

    // 6. Rimbalzo badge di stato e bolle raccolta 3D
    const bobTime = performance.now() * 0.0028;
    this.buildingSprites.forEach((sp, idxKey) => {
      if (sp.visible && typeof sp.userData.baseY === 'number') {
        const phase = idxKey.length * 0.7;
        sp.position.y = sp.userData.baseY + Math.sin(bobTime + phase) * 0.16;
      }
    });

    this.collectibleSprites.forEach((entry, id) => {
      if (!entry.sprite.visible) return;
      const phase = id.charCodeAt(id.length - 1) * 0.4;
      const hop = Math.abs(Math.sin(bobTime * 1.45 + phase)) * 0.42;
      entry.sprite.position.set(entry.basePos.x, entry.basePos.y + hop, entry.basePos.z);
    });

    if (this.selectionRing.visible && (this.selectedBuildingId || this.selectedGarden)) {
      this.selectionRing.rotation.z += dt * 0.6;
    }
  }

  public dispose(): void {
    this.disposed = true;
    cancelAnimationFrame(this.frameId);
    clearTimeout(this.frameId);

    const cleanup = (this as unknown as { _cleanupEvents?: () => void })._cleanupEvents;
    cleanup?.();

    this.controls.dispose();
    this.textures.dispose();
    this.smokeGeo.dispose();
    this.smokeMat.dispose();
    this.sparkGeo.dispose();
    this.statusSpriteMats.forEach((mat) => {
      mat.map?.dispose();
      mat.dispose();
    });
    this.collectibleBubbleMats.forEach((mat) => {
      mat.map?.dispose();
      mat.dispose();
    });

    this.scene.traverse((obj) => {
      if ((obj as THREE.Mesh).isMesh) {
        const m = obj as THREE.Mesh;
        m.geometry?.dispose();
        if (Array.isArray(m.material)) {
          m.material.forEach((mat) => mat.dispose());
        } else {
          m.material?.dispose();
        }
      }
    });

    this.renderer.dispose();
    if (this.renderer.domElement.parentNode === this.container) {
      this.container.removeChild(this.renderer.domElement);
    }
  }
}
