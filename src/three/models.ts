import * as THREE from 'three';
import {
  BUILDINGS_CONFIG,
  GARDEN_FOOTPRINT,
  GARDEN_STRUCTURES,
} from '../data/gameConfig';
import { BuildingId, GardenState } from '../types/game';
import { ProceduralTextures } from './textures';

export interface WorkerRig {
  group: THREE.Group;
  leftLeg: THREE.Mesh;
  rightLeg: THREE.Mesh;
  leftArm: THREE.Mesh;
  rightArm: THREE.Mesh;
  moodSprite?: THREE.Sprite;
  waypoints: THREE.Vector3[];
  segmentIndex: number;
  segmentProgress: number;
  speed: number;
  isCeo: boolean;
  routineMode: 'work' | 'break' | 'evening';
}

export interface TruckRig {
  group: THREE.Group;
  wheels: THREE.Mesh[];
  cargoMesh: THREE.Mesh;
  loadingCrates: THREE.Group;
  lightCones: THREE.Mesh[];
  headlightMat: THREE.MeshStandardMaterial;
  active: boolean;
  phase: 'loading' | 'driving';
  loadingTimer: number;
  progress: number;
  speed: number;
}

export interface BirdRig {
  group: THREE.Group;
  leftWing: THREE.Mesh;
  rightWing: THREE.Mesh;
  center: THREE.Vector3;
  radius: number;
  speed: number;
  phase: number;
  baseY: number;
}

function makeMat(
  color: THREE.ColorRepresentation,
  roughness = 0.7,
  metalness = 0.08,
  map?: THREE.Texture,
): THREE.MeshStandardMaterial {
  return new THREE.MeshStandardMaterial({
    color,
    roughness,
    metalness,
    map: map ?? null,
  });
}

function addShadowMesh(
  parent: THREE.Object3D,
  geo: THREE.BufferGeometry,
  mat: THREE.Material,
  x: number,
  y: number,
  z: number,
  rx = 0,
  ry = 0,
  rz = 0,
  cast = true,
  receive = true,
): THREE.Mesh {
  const m = new THREE.Mesh(geo, mat);
  m.position.set(x, y, z);
  if (rx || ry || rz) m.rotation.set(rx, ry, rz);
  m.castShadow = cast;
  m.receiveShadow = receive;
  parent.add(m);
  return m;
}

/**
 * Crea un blocco arrotondato e smussato (stile giocattolo / Clash of Clans) centrato in (0,0,0).
 */
function makeBeveledBlock(
  w: number,
  h: number,
  d: number,
  cornerRadius = 0.22,
  bevel = 0.07,
): THREE.BufferGeometry {
  const innerW = Math.max(0.2, w - bevel * 2);
  const innerD = Math.max(0.2, d - bevel * 2);
  const innerH = Math.max(0.1, h - bevel * 2);
  const r = Math.min(cornerRadius, innerW * 0.42, innerD * 0.42);
  const hw = innerW / 2;
  const hd = innerD / 2;

  const shape = new THREE.Shape();
  shape.moveTo(-hw + r, -hd);
  shape.lineTo(hw - r, -hd);
  shape.quadraticCurveTo(hw, -hd, hw, -hd + r);
  shape.lineTo(hw, hd - r);
  shape.quadraticCurveTo(hw, hd, hw - r, hd);
  shape.lineTo(-hw + r, hd);
  shape.quadraticCurveTo(-hw, hd, -hw, hd - r);
  shape.lineTo(-hw, -hd + r);
  shape.quadraticCurveTo(-hw, -hd, -hw + r, -hd);

  const geo = new THREE.ExtrudeGeometry(shape, {
    depth: innerH,
    bevelEnabled: true,
    bevelThickness: bevel,
    bevelSize: bevel,
    bevelSegments: 2,
    curveSegments: 4,
  });
  geo.rotateX(-Math.PI / 2);
  geo.center();
  return geo;
}

/**
 * Crea un tetto a capanna chunky stile Clash of Clans poggiato a y=0 fino a y=roofH.
 */
function makeGableRoof(
  w: number,
  roofH: number,
  d: number,
  bevel = 0.08,
): THREE.BufferGeometry {
  const hw = w / 2;
  const shape = new THREE.Shape();
  shape.moveTo(-hw, 0);
  shape.lineTo(hw, 0);
  shape.lineTo(0, roofH);
  shape.closePath();

  const geo = new THREE.ExtrudeGeometry(shape, {
    depth: Math.max(0.4, d - bevel * 2),
    bevelEnabled: true,
    bevelThickness: bevel,
    bevelSize: bevel,
    bevelSegments: 2,
  });
  geo.translate(0, 0, -(d - bevel * 2) / 2);
  return geo;
}

/**
 * Aggiunge travi angolari in legno massiccio attorno a una facciata (look artigianale Clash-style).
 */
function addTimberFrame(
  parent: THREE.Object3D,
  w: number,
  h: number,
  d: number,
  yBase: number,
  matTimber: THREE.Material,
): void {
  const postGeo = new THREE.BoxGeometry(0.24, h + 0.04, 0.24);
  const corners: [number, number][] = [
    [-w / 2 + 0.08, -d / 2 + 0.08],
    [w / 2 - 0.08, -d / 2 + 0.08],
    [-w / 2 + 0.08, d / 2 - 0.08],
    [w / 2 - 0.08, d / 2 - 0.08],
  ];
  for (const [cx, cz] of corners) {
    addShadowMesh(parent, postGeo, matTimber, cx, yBase + h / 2, cz);
  }
}

/**
 * Cassa in legno stilizzata + barile decorativo per cantieri, officine e depositi.
 */
function addPropCrate(
  parent: THREE.Object3D,
  x: number,
  y: number,
  z: number,
  scale = 1,
  matWood: THREE.Material,
  matTrim: THREE.Material,
): void {
  const s = 0.56 * scale;
  addShadowMesh(
    parent,
    makeBeveledBlock(s, s, s, 0.06, 0.03),
    matWood,
    x,
    y + s / 2,
    z,
    0,
    0.2,
    0,
  );
  addShadowMesh(
    parent,
    new THREE.BoxGeometry(s + 0.03, 0.08 * scale, s + 0.03),
    matTrim,
    x,
    y + s * 0.5,
    z,
    0,
    0.2,
    0,
  );
}

/**
 * Costruisce un Cantiere / Area Libera (Livello 0) cliccabile in stile Clash of Clans.
 */
function buildConstructionPlotModel(
  id: BuildingId,
  fpW: number,
  fpD: number,
  textures: ProceduralTextures,
): THREE.Group {
  const root = new THREE.Group();
  root.userData.buildingId = id;

  const matDirt = makeMat(0xd6b992, 0.94, 0.02);
  const matStoneEdge = makeMat(0xcbd5e1, 0.85, 0.05, textures.concrete);
  const matTimber = makeMat(0x9a5b25, 0.82, 0.03, textures.woodPlanks);
  const matRope = makeMat(0xf59e0b, 0.7, 0.05);
  const matSign = makeMat(0xffffff, 0.55, 0.05, textures.buildPlotSign);
  const matBlueprint = makeMat(0x2563eb, 0.45, 0.1);
  const matCrate = makeMat(0xc07a3e, 0.8, 0.04, textures.woodPlanks);

  // Piazzola terra battuta arrotondata + cordolo
  addShadowMesh(
    root,
    makeBeveledBlock(fpW * 0.92, 0.16, fpD * 0.92, 0.55, 0.06),
    matStoneEdge,
    0,
    0.08,
    0,
    0,
    0,
    0,
    false,
    true,
  );
  addShadowMesh(
    root,
    makeBeveledBlock(fpW * 0.82, 0.12, fpD * 0.82, 0.45, 0.04),
    matDirt,
    0,
    0.15,
    0,
    0,
    0,
    0,
    false,
    true,
  );

  // Paletti angolari e corde cantiere
  const hw = fpW * 0.4;
  const hd = fpD * 0.4;
  const postGeo = new THREE.CylinderGeometry(0.14, 0.17, 1.05, 8);
  const corners: [number, number][] = [
    [-hw, -hd],
    [hw, -hd],
    [-hw, hd],
    [hw, hd],
  ];
  for (const [cx, cz] of corners) {
    addShadowMesh(root, postGeo, matTimber, cx, 0.6, cz);
  }
  addShadowMesh(root, new THREE.CylinderGeometry(0.05, 0.05, hw * 2, 6), matRope, 0, 0.88, hd, 0, 0, Math.PI / 2);
  addShadowMesh(root, new THREE.CylinderGeometry(0.05, 0.05, hw * 2, 6), matRope, 0, 0.88, -hd, 0, 0, Math.PI / 2);
  addShadowMesh(root, new THREE.CylinderGeometry(0.05, 0.05, hd * 2, 6), matRope, -hw, 0.88, 0, Math.PI / 2, 0, 0);
  addShadowMesh(root, new THREE.CylinderGeometry(0.05, 0.05, hd * 2, 6), matRope, hw, 0.88, 0, Math.PI / 2, 0, 0);

  // Tavolino con progetto blu arrotolato e casse di legno
  addShadowMesh(root, makeBeveledBlock(1.4, 0.65, 0.85, 0.1, 0.03), matTimber, -0.9, 0.52, -0.4, 0, 0.25, 0);
  addShadowMesh(
    root,
    new THREE.CylinderGeometry(0.11, 0.11, 0.9, 10),
    matBlueprint,
    -0.88,
    0.94,
    -0.4,
    0,
    0.25,
    Math.PI / 2,
  );
  addPropCrate(root, 1.05, 0.2, 0.55, 1.0, matCrate, matTimber);
  addPropCrate(root, 1.55, 0.2, 0.2, 0.78, matCrate, matTimber);

  // Cartello di legno "COSTRUISCI" ben visibile
  addShadowMesh(root, new THREE.CylinderGeometry(0.12, 0.14, 1.65, 8), matTimber, 0, 0.9, hd * 0.45);
  addShadowMesh(
    root,
    makeBeveledBlock(2.8, 1.45, 0.18, 0.14, 0.04),
    matSign,
    0,
    1.85,
    hd * 0.45,
    -0.12,
    0,
    0,
  );

  // Hit-box generosa per tap su iPad
  const hitBox = new THREE.Mesh(
    new THREE.BoxGeometry(fpW + 0.4, 2.8, fpD + 0.4),
    new THREE.MeshBasicMaterial({ visible: false }),
  );
  hitBox.position.set(0, 1.4, 0);
  hitBox.userData.buildingId = id;
  hitBox.layers.enable(1);
  root.add(hitBox);

  return root;
}

/**
 * Costruisce uno dei 6 edifici industriali in stile Clash of Clans procedurale:
 * - Livello 0: Cantiere / Area libera cliccabile
 * - Livelli 1-2: Botteghe/capanni artigianali caldi in legno, mattoni e tegole
 * - Livelli 3-5: Strutture industriali e quartier generali avanzati con dettagli ricchi
 */
export function buildDepartmentModel(
  id: BuildingId,
  level: number,
  corpHex: string,
  corpDarkHex: string,
  textures: ProceduralTextures,
): THREE.Group {
  const cfg = BUILDINGS_CONFIG[id];
  const [fpW, fpD] = cfg.footprint;

  if (level <= 0) {
    return buildConstructionPlotModel(id, fpW, fpD, textures);
  }

  const root = new THREE.Group();
  root.userData.buildingId = id;

  // Palette calda Clash-of-Clans / Two Point Campus
  const matCorpRoof = makeMat(corpHex, 0.55, 0.1, textures.roofShingles);
  const matCorpSolid = makeMat(corpHex, 0.42, 0.18);
  const matCorpDark = makeMat(corpDarkHex, 0.48, 0.2);
  const matCreamWall = makeMat(0xffffff, 0.78, 0.03, textures.plasterWarm);
  const matBrickWall = makeMat(0xffffff, 0.82, 0.03, textures.brickCartoon);
  const matWoodWall = makeMat(0xffffff, 0.82, 0.02, textures.woodPlanks);
  const matTimberTrim = makeMat(0x7c4518, 0.84, 0.03);
  const matStonePad = makeMat(0xe5dfd5, 0.88, 0.04, textures.concrete);
  const matDarkIron = makeMat(0x334155, 0.42, 0.65);
  const matBrass = makeMat(0xf59e0b, 0.3, 0.7);
  const matChrome = makeMat(0xe2e8f0, 0.2, 0.82);
  const matMetalSheet = makeMat(0xe2e8f0, 0.5, 0.4, textures.corrugatedMetal);
  const matSolar = makeMat(0xffffff, 0.22, 0.45, textures.solarPanel);
  const matWarmWindow = new THREE.MeshStandardMaterial({
    color: 0xfef08a,
    emissive: 0xfbbf24,
    emissiveIntensity: 0.35,
    roughness: 0.25,
  });
  matWarmWindow.userData.isWindowGlow = true;
  const matGlass = new THREE.MeshPhysicalMaterial({
    color: 0xbae6fd,
    roughness: 0.12,
    metalness: 0.1,
    clearcoat: 1.0,
    map: textures.glassFacade,
  });

  // Basamento comune arrotondato in pietra chiara
  const padH = 0.24;
  addShadowMesh(
    root,
    makeBeveledBlock(fpW, padH, fpD, 0.5, 0.06),
    matStonePad,
    0,
    padH / 2,
    0,
    0,
    0,
    0,
    false,
    true,
  );

  // Hit-box invisibile per tap rapido iPad
  const hitH = 2.8 + level * 1.15;
  const hitBox = new THREE.Mesh(
    new THREE.BoxGeometry(fpW + 0.5, hitH, fpD + 0.5),
    new THREE.MeshBasicMaterial({ visible: false }),
  );
  hitBox.position.set(0, hitH / 2, 0);
  hitBox.userData.buildingId = id;
  hitBox.layers.enable(1);
  root.add(hitBox);

  const y0 = padH;

  if (id === 'ceo') {
    // UFFICIO CEO: Edificio Istituzionale classico (gradinata, colonne, timpano, finestre simmetriche, cupola ai livelli alti)
    const w = 4.2 + level * 0.5;
    const d = 3.6 + level * 0.36;
    const h = 2.3 + level * 0.58;

    // Gradinata d'ingresso in pietra chiara
    addShadowMesh(root, makeBeveledBlock(w * 0.64, 0.16, 0.9, 0.08, 0.03), matStonePad, 0, y0 + 0.08, d / 2 + 0.38);
    addShadowMesh(root, makeBeveledBlock(w * 0.54, 0.14, 0.58, 0.06, 0.02), matStonePad, 0, y0 + 0.22, d / 2 + 0.24);

    // Corpo principale istituzionale in travertino/pietra chiara con lesene d'angolo
    addShadowMesh(root, makeBeveledBlock(w, h, d, 0.16, 0.05), matCreamWall, 0, y0 + h / 2, 0);
    const pilasterGeo = makeBeveledBlock(0.32, h + 0.06, 0.32, 0.06, 0.02);
    for (const [px, pz] of [
      [-w / 2 + 0.12, -d / 2 + 0.12],
      [w / 2 - 0.12, -d / 2 + 0.12],
      [-w / 2 + 0.12, d / 2 - 0.12],
      [w / 2 - 0.12, d / 2 - 0.12],
    ]) {
      addShadowMesh(root, pilasterGeo, matStonePad, px, y0 + h / 2, pz);
    }

    // Cornicione superiore istituzionale
    addShadowMesh(root, makeBeveledBlock(w + 0.34, 0.26, d + 0.34, 0.1, 0.04), matStonePad, 0, y0 + h + 0.1, 0);

    // Portico colonnato frontale + timpano triangolare con stemma dorato
    const colCount = level <= 2 ? 2 : level <= 4 ? 4 : 6;
    const porticoW = Math.min(w * 0.72, 1.55 + colCount * 0.45);
    const porticoH = Math.min(h * 0.88, 2.55);
    const colGeo = new THREE.CylinderGeometry(0.13, 0.16, porticoH, 12);
    for (let c = 0; c < colCount; c++) {
      const cx = -porticoW * 0.42 + (c * porticoW * 0.84) / (colCount - 1);
      addShadowMesh(root, colGeo, matStonePad, cx, y0 + 0.28 + porticoH / 2, d / 2 + 0.26);
    }
    // Architrave e timpano classico
    addShadowMesh(
      root,
      makeBeveledBlock(porticoW + 0.36, 0.22, 0.75, 0.08, 0.03),
      matStonePad,
      0,
      y0 + 0.28 + porticoH + 0.08,
      d / 2 + 0.22,
    );
    addShadowMesh(
      root,
      makeGableRoof(porticoW + 0.44, 0.72 + level * 0.08, 0.82, 0.05),
      matCorpDark,
      0,
      y0 + 0.28 + porticoH + 0.16,
      d / 2 + 0.22,
    );
    // Medaglione istituzionale sul timpano
    addShadowMesh(
      root,
      new THREE.CylinderGeometry(0.24, 0.24, 0.1, 14),
      matBrass,
      0,
      y0 + 0.28 + porticoH + 0.44,
      d / 2 + 0.63,
      Math.PI / 2,
      0,
      0,
    );

    // Portone centrale solenne
    addShadowMesh(root, makeBeveledBlock(0.95, 1.48, 0.18, 0.1, 0.03), matDarkIron, 0, y0 + 0.9, d / 2 + 0.04);

    // Finestre istituzionali simmetriche (1 o 2 piani)
    const floors = level >= 3 ? 2 : 1;
    for (let fl = 0; fl < floors; fl++) {
      const wy = y0 + 1.05 + fl * 1.45;
      if (wy > y0 + h - 0.55) continue;
      for (const side of [-1, 1]) {
        const wx = side * (w * 0.34);
        addShadowMesh(root, makeBeveledBlock(0.54, 0.78, 0.14, 0.06, 0.02), matWarmWindow, wx, wy, d / 2 + 0.04);
        addShadowMesh(root, makeBeveledBlock(0.66, 0.1, 0.2, 0.04, 0.02), matStonePad, wx, wy - 0.42, d / 2 + 0.06);
      }
    }

    // Tetto a padiglione istituzionale (Lv 1-3) + Cupola/Pennone (Lv 4-5)
    addShadowMesh(
      root,
      makeGableRoof(w + 0.42, 0.85 + level * 0.12, d + 0.42, 0.06),
      matCorpRoof,
      0,
      y0 + h + 0.2,
      0,
    );

    // Pennone con bandiera sociale davanti all'ingresso
    addShadowMesh(root, new THREE.CylinderGeometry(0.06, 0.08, 2.8, 8), matChrome, -w * 0.44, y0 + 1.4, d / 2 + 0.45);
    addShadowMesh(root, makeBeveledBlock(0.78, 0.46, 0.08, 0.04, 0.02), matCorpSolid, -w * 0.44 + 0.42, y0 + 2.5, d / 2 + 0.45);

    if (level >= 3) {
      // Ali laterali simmetriche istituzionali
      const wingH = h * 0.66;
      for (const side of [-1, 1]) {
        addShadowMesh(
          root,
          makeBeveledBlock(w * 0.28, wingH, d * 0.76, 0.12, 0.04),
          matCreamWall,
          side * (w * 0.56),
          y0 + wingH / 2,
          0,
        );
        addShadowMesh(
          root,
          makeBeveledBlock(w * 0.32, 0.22, d * 0.8, 0.08, 0.03),
          matCorpDark,
          side * (w * 0.56),
          y0 + wingH + 0.08,
          0,
        );
      }
    }
    if (level >= 4) {
      // Cupola istituzionale centrale con lanterna dorata
      const domeY = y0 + h + 1.05;
      addShadowMesh(root, new THREE.CylinderGeometry(0.92, 1.02, 0.75, 16), matStonePad, 0, domeY, 0);
      addShadowMesh(
        root,
        new THREE.SphereGeometry(0.92, 18, 12, 0, Math.PI * 2, 0, Math.PI / 2),
        matCorpSolid,
        0,
        domeY + 0.35,
        0,
      );
      addShadowMesh(root, new THREE.CylinderGeometry(0.08, 0.16, 0.65, 8), matBrass, 0, domeY + 1.4, 0);
    }
  } else if (id === 'fabbrica') {
    // FABBRICA: Sempre il corpo rettangolare nettamente più grande e allungato di tutto il complesso!
    const w = 7.6 + level * 1.1;
    const d = 4.2 + level * 0.48;
    const h = 2.4 + level * 0.52;

    const wallMat =
      level === 1 ? matBrickWall : level === 2 ? matCreamWall : level <= 4 ? matMetalSheet : matCreamWall;
    addShadowMesh(root, makeBeveledBlock(w, h, d, 0.22, 0.06), wallMat, 0, y0 + h / 2, 0);

    // Zoccolatura strutturale industriale lungo tutto il perimetro rettangolare
    addShadowMesh(root, makeBeveledBlock(w + 0.18, 0.55, d + 0.18, 0.16, 0.04), matDarkIron, 0, y0 + 0.28, 0);
    // Pilastri strutturali verticali lungo il fronte lungo
    const ribCount = 4 + level;
    for (let r = 0; r < ribCount; r++) {
      const rx = -w * 0.46 + (r * w * 0.92) / (ribCount - 1);
      addShadowMesh(root, makeBeveledBlock(0.24, h + 0.04, d + 0.16, 0.06, 0.02), matCorpDark, rx, y0 + h / 2, 0);
    }

    // Copertura industriale a campate rettangolari (Lv 1-2 spiovente allungato; Lv 3-5 dente di sega / capannone industriale multi-campata)
    if (level <= 2) {
      const roofPeak = 1.05 + level * 0.18;
      addShadowMesh(
        root,
        makeGableRoof(w + 0.65, roofPeak, d + 0.55, 0.07),
        matCorpRoof,
        0,
        y0 + h - 0.02,
        0,
      );
      addShadowMesh(
        root,
        makeBeveledBlock(w * 0.72, 0.35, 0.9, 0.08, 0.03),
        matGlass,
        0,
        y0 + h + roofPeak * 0.72,
        0,
      );
    } else {
      addShadowMesh(root, makeBeveledBlock(w + 0.4, 0.34, d + 0.4, 0.18, 0.05), matCorpSolid, 0, y0 + h + 0.16, 0);
      const bays = level === 3 ? 3 : level === 4 ? 4 : 5;
      for (let i = 0; i < bays; i++) {
        const bx = -w * 0.37 + (i * w * 0.74) / (bays - 1);
        addShadowMesh(
          root,
          makeBeveledBlock(w / (bays + 1.15), 0.72, d * 0.78, 0.12, 0.04),
          matGlass,
          bx,
          y0 + h + 0.58,
          0,
        );
        addShadowMesh(
          root,
          makeBeveledBlock(w / (bays + 1.05), 0.18, d * 0.82, 0.08, 0.03),
          matSolar,
          bx,
          y0 + h + 0.98,
          0,
        );
      }
    }

    // Grande portone industriale scorrevole + fascia insegna colore sociale
    addShadowMesh(root, makeBeveledBlock(2.4, 1.95, 0.24, 0.12, 0.04), matDarkIron, -w * 0.24, y0 + 0.98, d / 2 + 0.05);
    addShadowMesh(root, makeBeveledBlock(2.7, 0.26, 0.85, 0.1, 0.03), matCorpSolid, -w * 0.24, y0 + 2.08, d / 2 + 0.36, 0.12, 0, 0);

    // Lunghe finestrature industriali luminose lungo il rettangolo
    const winPanels = 2 + level;
    for (let wi = 0; wi < winPanels; wi++) {
      const wx = -w * 0.02 + (wi * w * 0.42) / Math.max(1, winPanels - 1);
      addShadowMesh(root, makeBeveledBlock(0.95, 0.72, 0.14, 0.08, 0.02), matWarmWindow, wx, y0 + h * 0.62, d / 2 + 0.04);
    }

    // Camini industriali (popolano root.userData.chimneys per il fumo vivo!)
    const chimneyOffsets: [number, number, number][] = [];
    const numChimneys = level === 1 ? 1 : level <= 3 ? 2 : 3;
    for (let c = 0; c < numChimneys; c++) {
      const cx = -w * 0.32 + c * 1.95;
      const ch = 2.05 + level * 0.48;
      const cz = -d * 0.26;
      chimneyOffsets.push([cx, y0 + h + ch + 0.18, cz]);
      addShadowMesh(
        root,
        new THREE.CylinderGeometry(0.32, 0.46, ch, 12),
        level === 1 ? matBrickWall : matDarkIron,
        cx,
        y0 + h + ch / 2 - 0.1,
        cz,
      );
      addShadowMesh(
        root,
        new THREE.TorusGeometry(0.36, 0.1, 8, 16),
        matCorpSolid,
        cx,
        y0 + h + ch - 0.15,
        cz,
        Math.PI / 2,
        0,
        0,
      );
    }
    root.userData.chimneys = chimneyOffsets;

    // Ingranaggio sul fianco sinistro
    const gear = new THREE.Mesh(new THREE.TorusGeometry(0.52, 0.15, 8, 10), matBrass);
    gear.position.set(-w / 2 - 0.1, y0 + h * 0.6, 0);
    gear.rotation.y = Math.PI / 2;
    gear.castShadow = true;
    root.add(gear);

    // Silos laterali dal Lv 2+
    if (level >= 2) {
      const siloCount = level >= 4 ? 2 : 1;
      for (let s = 0; s < siloCount; s++) {
        const sh = 2.7 + level * 0.35;
        addShadowMesh(root, new THREE.CylinderGeometry(0.68, 0.72, sh, 16), matChrome, w / 2 + 0.75, y0 + sh / 2, -0.95 + s * 1.85);
        addShadowMesh(
          root,
          new THREE.SphereGeometry(0.7, 16, 10, 0, Math.PI * 2, 0, Math.PI / 2),
          matCorpSolid,
          w / 2 + 0.75,
          y0 + sh,
          -0.95 + s * 1.85,
        );
      }
    }
  } else if (id === 'magazzino') {
    // MAGAZZINO: Vero Capannone industriale con lamiera/prefabbricato, serrande e pensiline di carico!
    const w = 6.0 + level * 0.78;
    const d = 4.2 + level * 0.42;
    const h = 2.2 + level * 0.45;

    const wallMat = level <= 2 ? matMetalSheet : level <= 4 ? matCreamWall : matMetalSheet;
    addShadowMesh(root, makeBeveledBlock(w, h, d, 0.18, 0.05), wallMat, 0, y0 + h / 2, 0);
    // Zoccolo in cemento prefabbricato
    addShadowMesh(root, makeBeveledBlock(w + 0.14, 0.48, d + 0.14, 0.12, 0.03), matStonePad, 0, y0 + 0.24, 0);

    // Copertura classica da capannone a bassa pendenza + fascia colore sociale
    const roofPeak = 0.85 + level * 0.12;
    addShadowMesh(root, makeGableRoof(w + 0.56, roofPeak, d + 0.56, 0.07), matCorpRoof, 0, y0 + h - 0.03, 0);
    if (level >= 4) {
      addShadowMesh(root, makeBeveledBlock(w * 0.68, 0.16, d * 0.55, 0.08, 0.03), matSolar, 0, y0 + h + roofPeak * 0.85, 0);
    }

    // Serrande di carico scure con pensilina protettiva
    const bays = level === 1 ? 1 : level === 2 ? 2 : 3;
    for (let b = 0; b < bays; b++) {
      const bx =
        bays === 1 ? -w * 0.12 : -w * 0.3 + (b * w * 0.6) / (bays - 1);
      addShadowMesh(root, makeBeveledBlock(1.48, 1.75, 0.22, 0.12, 0.03), matDarkIron, bx, y0 + 0.88, d / 2 + 0.05);
      // Strisce orizzontali stile serranda avvolgibile
      addShadowMesh(root, makeBeveledBlock(1.32, 0.1, 0.25, 0.03, 0.01), matChrome, bx, y0 + 1.35, d / 2 + 0.06);
      addShadowMesh(root, makeBeveledBlock(1.32, 0.1, 0.25, 0.03, 0.01), matChrome, bx, y0 + 0.9, d / 2 + 0.06);
      // Pensilina sopra la serranda
      addShadowMesh(root, makeBeveledBlock(1.82, 0.22, 0.9, 0.08, 0.03), matCorpSolid, bx, y0 + 1.94, d / 2 + 0.38, 0.14, 0, 0);
    }

    // Finestrature alte di capannone sopra le serrande
    addShadowMesh(root, makeBeveledBlock(w * 0.65, 0.32, 0.14, 0.06, 0.02), matWarmWindow, 0, y0 + h - 0.36, d / 2 + 0.04);

    // Torre automatizzata scaffalature dal Lv 3+
    if (level >= 3) {
      addShadowMesh(root, makeBeveledBlock(1.75, h + 1.35, 1.95, 0.16, 0.04), matDarkIron, w * 0.34, y0 + (h + 1.35) / 2, -d * 0.22);
      addShadowMesh(root, makeBeveledBlock(1.92, 0.28, 2.12, 0.12, 0.03), matCorpSolid, w * 0.34, y0 + h + 1.48, -d * 0.22);
    }

    // Bancali e casse esterne lungo il capannone
    addPropCrate(root, -w / 2 - 0.55, y0, d * 0.22, 1.0, matWoodWall, matTimberTrim);
    addPropCrate(root, -w / 2 - 0.55, y0 + 0.56, d * 0.22, 0.72, matBrass, matTimberTrim);
  } else if (id === 'commerciale') {
    // COMMERCIALE: Edificio Moderno contemporaneo (vetrate continue, tetti piani aggettanti, frangisole)
    const w = 4.2 + level * 0.52;
    const d = 3.4 + level * 0.36;
    const h = 2.2 + level * 0.56;

    // Volume principale con cornice bianca moderna e grande facciata vetrata
    addShadowMesh(root, makeBeveledBlock(w, h, d, 0.14, 0.04), matCreamWall, 0, y0 + h / 2, 0);
    // Facciata continua vetrata frontale e laterale
    addShadowMesh(root, makeBeveledBlock(w * 0.84, h * 0.76, d + 0.08, 0.1, 0.03), matGlass, 0, y0 + h * 0.48, 0.04);
    addShadowMesh(root, makeBeveledBlock(w * 0.78, h * 0.62, 0.16, 0.06, 0.02), matWarmWindow, 0, y0 + h * 0.48, d / 2 - 0.02);

    // Tetto piano moderno aggettante con fascia nel colore sociale
    addShadowMesh(root, makeBeveledBlock(w + 0.75, 0.26, d + 0.75, 0.14, 0.04), matCreamWall, 0, y0 + h + 0.12, 0.1);
    addShadowMesh(root, makeBeveledBlock(w + 0.78, 0.14, d + 0.78, 0.1, 0.03), matCorpSolid, 0, y0 + h + 0.26, 0.1);

    // Pensilina moderna d'ingresso + porta a vetri
    addShadowMesh(root, makeBeveledBlock(1.75, 0.16, 0.95, 0.08, 0.02), matCorpDark, 0, y0 + 1.55, d / 2 + 0.45);
    addShadowMesh(root, makeBeveledBlock(1.15, 1.38, 0.14, 0.06, 0.02), matDarkIron, 0, y0 + 0.7, d / 2 + 0.06);

    // Frangisole verticali moderni sul lato sinistro
    for (let f = 0; f < 4; f++) {
      addShadowMesh(
        root,
        makeBeveledBlock(0.1, h * 0.85, 0.28, 0.03, 0.01),
        matDarkIron,
        -w * 0.4 + f * 0.24,
        y0 + h * 0.48,
        d / 2 + 0.12,
      );
    }

    // Piano superiore moderno arretrato dal Lv 3+
    if (level >= 3) {
      const topH = 1.15 + (level - 3) * 0.35;
      addShadowMesh(root, makeBeveledBlock(w * 0.68, topH, d * 0.7, 0.12, 0.03), matGlass, 0.2, y0 + h + 0.32 + topH / 2, -0.15);
      addShadowMesh(root, makeBeveledBlock(w * 0.78, 0.22, d * 0.8, 0.1, 0.03), matCorpSolid, 0.2, y0 + h + 0.36 + topH, -0.15);
    }
    if (level >= 4) {
      // Totem insegna moderna vetrata all'ingresso
      addShadowMesh(root, makeBeveledBlock(0.65, 2.5, 0.22, 0.08, 0.02), matCorpDark, w * 0.48, y0 + 1.25, d / 2 + 0.4);
      addShadowMesh(root, makeBeveledBlock(0.45, 0.55, 0.25, 0.05, 0.02), matBrass, w * 0.48, y0 + 2.1, d / 2 + 0.4);
    }
  } else if (id === 'hr') {
    // RISORSE UMANE (HR): Edificio Moderno gemello al Commerciale (tetti piani aggettanti, ampie vetrate, frangisole, fioriere)
    const w = 3.8 + level * 0.46;
    const d = 3.2 + level * 0.34;
    const h = 2.1 + level * 0.52;

    const matLeaf = makeMat(0x22c55e, 0.82, 0.02);

    // Cornice bianca moderna + blocco vetro continuo gemello del Commerciale
    addShadowMesh(root, makeBeveledBlock(w, h, d, 0.14, 0.04), matCreamWall, 0, y0 + h / 2, 0);
    addShadowMesh(root, makeBeveledBlock(w + 0.08, h * 0.74, d * 0.78, 0.1, 0.03), matGlass, 0, y0 + h * 0.48, 0);
    addShadowMesh(root, makeBeveledBlock(w * 0.78, h * 0.58, d * 0.74, 0.06, 0.02), matWarmWindow, 0, y0 + h * 0.48, 0);

    // Tetto piano aggettante con fascia colore sociale coordinata
    addShadowMesh(root, makeBeveledBlock(w + 0.68, 0.24, d + 0.68, 0.14, 0.04), matCreamWall, 0, y0 + h + 0.11, 0);
    addShadowMesh(root, makeBeveledBlock(w + 0.72, 0.14, d + 0.72, 0.1, 0.03), matCorpSolid, 0, y0 + h + 0.24, 0);

    // Ingresso rivolto verso il piazzale (lato destro +X) con pensilina moderna e fioriere verdi
    addShadowMesh(root, makeBeveledBlock(0.9, 0.15, 1.6, 0.08, 0.02), matCorpDark, w / 2 + 0.4, y0 + 1.48, 0);
    addShadowMesh(root, makeBeveledBlock(0.14, 1.32, 1.05, 0.06, 0.02), matDarkIron, w / 2 + 0.05, y0 + 0.68, 0);
    addShadowMesh(root, makeBeveledBlock(0.55, 0.32, 0.65, 0.06, 0.02), matStonePad, w / 2 + 0.45, y0 + 0.16, -0.95);
    addShadowMesh(root, new THREE.IcosahedronGeometry(0.28, 1), matLeaf, w / 2 + 0.45, y0 + 0.42, -0.95);
    addShadowMesh(root, makeBeveledBlock(0.55, 0.32, 0.65, 0.06, 0.02), matStonePad, w / 2 + 0.45, y0 + 0.16, 0.95);
    addShadowMesh(root, new THREE.IcosahedronGeometry(0.28, 1), matLeaf, w / 2 + 0.45, y0 + 0.42, 0.95);

    // Frangisole verticali moderni coordinati col Commerciale
    for (let f = 0; f < 3; f++) {
      addShadowMesh(
        root,
        makeBeveledBlock(0.24, h * 0.82, 0.1, 0.03, 0.01),
        matDarkIron,
        w / 2 + 0.1,
        y0 + h * 0.48,
        d * 0.25 + f * 0.22,
      );
    }

    // Piano superiore vetrato + terrazzo verde dal Lv 3+
    if (level >= 3) {
      const topH = 1.05 + (level - 3) * 0.32;
      addShadowMesh(root, makeBeveledBlock(w * 0.62, 0.18, d * 0.62, 0.1, 0.03), matLeaf, -0.25, y0 + h + 0.32, 0);
      addShadowMesh(root, makeBeveledBlock(w * 0.64, topH, d * 0.64, 0.12, 0.03), matGlass, 0.1, y0 + h + 0.35 + topH / 2, 0);
      addShadowMesh(root, makeBeveledBlock(w * 0.72, 0.2, d * 0.72, 0.1, 0.03), matCorpSolid, 0.1, y0 + h + 0.38 + topH, 0);
    }
  } else if (id === 'rd') {
    const w = 3.4 + level * 0.62;
    const d = 2.8 + level * 0.48;
    const h = 1.8 + level * 0.58;

    const wallMat = level === 1 ? matWoodWall : level <= 3 ? matCreamWall : matMetalSheet;
    addShadowMesh(root, makeBeveledBlock(w, h, d, 0.28, 0.07), wallMat, 0, y0 + h / 2, 0);
    if (level <= 2) {
      addTimberFrame(root, w, h, d, y0, matTimberTrim);
    }

    if (level <= 2) {
      addShadowMesh(root, makeGableRoof(w + 0.68, 1.0 + level * 0.15, d + 0.65, 0.08), matCorpRoof, 0, y0 + h - 0.04, 0);
      // Grande lente / telescopio da inventore sul tetto!
      addShadowMesh(root, new THREE.CylinderGeometry(0.14, 0.18, 0.9, 10), matBrass, w * 0.22, y0 + h + 0.62, 0);
      addShadowMesh(
        root,
        new THREE.CylinderGeometry(0.24, 0.18, 1.1, 12),
        matChrome,
        w * 0.35,
        y0 + h + 1.05,
        0,
        0,
        0,
        -0.75,
      );
    } else {
      addShadowMesh(root, makeBeveledBlock(w + 0.4, 0.34, d + 0.4, 0.24, 0.06), matCorpSolid, 0, y0 + h + 0.16, 0);
      addShadowMesh(root, makeBeveledBlock(w * 0.85, 0.65, d + 0.08, 0.14, 0.04), matGlass, 0, y0 + h * 0.54, 0);

      // Parabola / antenna
      addShadowMesh(root, new THREE.CylinderGeometry(0.12, 0.18, 0.85, 8), matChrome, -w * 0.28, y0 + h + 0.65, 0);
      addShadowMesh(
        root,
        new THREE.SphereGeometry(0.55, 14, 10, 0, Math.PI * 2, 0, Math.PI * 0.45),
        matBrass,
        -w * 0.28,
        y0 + h + 1.12,
        0,
        Math.PI * 0.78,
        0,
        0,
      );

      // Cupola geodetica R&D
      const domeRadius = level === 3 ? 1.0 : level === 4 ? 1.25 : 1.5;
      addShadowMesh(root, new THREE.IcosahedronGeometry(domeRadius, 1), matGlass, w * 0.16, y0 + h + 0.3, 0);

      if (level === 5) {
        const matGlow = new THREE.MeshStandardMaterial({
          color: 0x38bdf8,
          emissive: 0x0ea5e9,
          emissiveIntensity: 0.75,
          roughness: 0.2,
        });
        addShadowMesh(
          root,
          new THREE.TorusGeometry(1.65, 0.12, 10, 28),
          matGlow,
          w * 0.16,
          y0 + h + 0.42,
          0,
          Math.PI / 2,
          0,
          0,
        );
      }
    }
  }

  return root;
}

/**
 * Crea un camioncino delle consegne chunky stile Clash of Clans / giocattolo in colore sociale.
 */
export function createTruckModel(corpHex: string, corpDarkHex: string): TruckRig {
  const group = new THREE.Group();
  const wheels: THREE.Mesh[] = [];
  const lightCones: THREE.Mesh[] = [];

  const matChassis = makeMat(0x334155, 0.65, 0.35);
  const matCab = makeMat(0xfffbeb, 0.45, 0.1);
  const matCargo = makeMat(corpHex, 0.45, 0.15);
  const matStripe = makeMat(corpDarkHex, 0.5, 0.2);
  const matWindshield = makeMat(0x38bdf8, 0.18, 0.25);
  const matTire = makeMat(0x1e293b, 0.88, 0.05);
  const matHub = makeMat(0xfde68a, 0.3, 0.6);
  const headlightMat = new THREE.MeshStandardMaterial({
    color: 0xfef08a,
    emissive: 0xfacc15,
    emissiveIntensity: 0.45,
  });

  // Telaio arrotondato
  addShadowMesh(group, makeBeveledBlock(1.42, 0.26, 3.3, 0.14, 0.04), matChassis, 0, 0.42, 0);

  // Cassone merci bombato colorato
  const cargoMesh = addShadowMesh(
    group,
    makeBeveledBlock(1.52, 1.32, 2.25, 0.26, 0.08),
    matCargo,
    0,
    1.16,
    -0.46,
  );
  addShadowMesh(
    group,
    makeBeveledBlock(1.56, 0.28, 2.28, 0.12, 0.04),
    matStripe,
    0,
    0.88,
    -0.46,
  );

  // Casse che si caricano visivamente sopra/retro durante la sosta in baia
  const loadingCrates = new THREE.Group();
  const matCrate = makeMat(0xd97706, 0.78, 0.05);
  addShadowMesh(loadingCrates, makeBeveledBlock(0.55, 0.48, 0.55, 0.06, 0.03), matCrate, -0.3, 1.98, -0.55);
  addShadowMesh(loadingCrates, makeBeveledBlock(0.5, 0.44, 0.5, 0.06, 0.03), matCrate, 0.32, 1.96, -0.45);
  loadingCrates.visible = false;
  group.add(loadingCrates);

  // Cabina paffuta con parabrezza
  addShadowMesh(group, makeBeveledBlock(1.38, 1.08, 1.05, 0.24, 0.07), matCab, 0, 1.04, 1.12);
  addShadowMesh(group, makeBeveledBlock(1.18, 0.46, 0.18, 0.1, 0.03), matWindshield, 0, 1.2, 1.6);

  // Fari tondi + coni luce notturni sul terreno
  addShadowMesh(group, new THREE.CylinderGeometry(0.13, 0.13, 0.1, 10), headlightMat, -0.42, 0.72, 1.64, Math.PI / 2, 0, 0);
  addShadowMesh(group, new THREE.CylinderGeometry(0.13, 0.13, 0.1, 10), headlightMat, 0.42, 0.72, 1.64, Math.PI / 2, 0, 0);

  const coneGeo = new THREE.ConeGeometry(0.85, 3.2, 12, 1, true);
  coneGeo.rotateX(Math.PI / 2);
  const coneMat = new THREE.MeshBasicMaterial({
    color: 0xfef08a,
    transparent: true,
    opacity: 0.0,
    depthWrite: false,
    side: THREE.DoubleSide,
  });
  for (const fx of [-0.42, 0.42]) {
    const cone = new THREE.Mesh(coneGeo, coneMat);
    cone.position.set(fx, 0.42, 3.2);
    cone.visible = false;
    group.add(cone);
    lightCones.push(cone);
  }

  // 4 Ruote grosse stile cartoon
  const wheelGeo = new THREE.CylinderGeometry(0.38, 0.38, 0.28, 14);
  wheelGeo.rotateZ(Math.PI / 2);
  const hubGeo = new THREE.CylinderGeometry(0.18, 0.18, 0.3, 10);
  hubGeo.rotateZ(Math.PI / 2);

  const wheelCoords: [number, number][] = [
    [-0.76, 1.06],
    [0.76, 1.06],
    [-0.76, -1.0],
    [0.76, -1.0],
  ];
  for (const [wx, wz] of wheelCoords) {
    const w = addShadowMesh(group, wheelGeo, matTire, wx, 0.38, wz);
    addShadowMesh(w, hubGeo, matHub, 0, 0, 0, 0, 0, 0, false, false);
    wheels.push(w);
  }

  return {
    group,
    wheels,
    cargoMesh,
    loadingCrates,
    lightCones,
    headlightMat,
    active: false,
    phase: 'loading',
    loadingTimer: 0,
    progress: 0,
    speed: 0.09,
  };
}

/**
 * Crea un personaggio chunky stile Costruttore di Clash of Clans (CEO o operaio).
 */
export function createWorkerModel(
  vestHex: string,
  waypoints: THREE.Vector3[],
  carryCrate = false,
  isCeo = false,
): WorkerRig {
  const group = new THREE.Group();

  const matSkin = makeMat(0xfcd3b5, 0.72, 0.02);
  const matPants = makeMat(isCeo ? 0x1e293b : 0x334155, 0.82, 0.05);
  const matVest = makeMat(vestHex, 0.62, 0.08);
  const matHat = makeMat(isCeo ? 0xf59e0b : 0xfacc15, 0.38, 0.15);
  const matBeard = makeMat(0x78350f, 0.85, 0.02);

  const legGeo = new THREE.CapsuleGeometry(0.095, 0.24, 4, 8);
  const armGeo = new THREE.CapsuleGeometry(0.085, 0.24, 4, 8);

  const leftLeg = addShadowMesh(group, legGeo, matPants, -0.13, 0.22, 0);
  const rightLeg = addShadowMesh(group, legGeo, matPants, 0.13, 0.22, 0);

  // Busto paffuto arrotondato
  addShadowMesh(group, makeBeveledBlock(0.5, 0.52, 0.32, 0.12, 0.05), matVest, 0, 0.68, 0);

  // Braccia morbide
  const leftArm = addShadowMesh(group, armGeo, matVest, -0.34, 0.68, 0);
  const rightArm = addShadowMesh(group, armGeo, matVest, 0.34, 0.68, 0);

  // Testa espressiva leggermente più grande (proporzioni cartoon Clash of Clans)
  addShadowMesh(group, new THREE.SphereGeometry(0.24, 14, 12), matSkin, 0, 1.15, 0);
  // Caschetto costruttore con tesa
  addShadowMesh(
    group,
    new THREE.SphereGeometry(0.26, 14, 10, 0, Math.PI * 2, 0, Math.PI * 0.56),
    matHat,
    0,
    1.19,
    0,
  );
  addShadowMesh(group, new THREE.CylinderGeometry(0.28, 0.28, 0.05, 14), matHat, 0, 1.2, 0);

  if (isCeo) {
    // Baffetti simpatici da capo costruttore + valigetta/progetto!
    addShadowMesh(group, makeBeveledBlock(0.22, 0.07, 0.08, 0.02, 0.01), matBeard, 0, 1.07, 0.22);
    addShadowMesh(
      group,
      makeBeveledBlock(0.32, 0.24, 0.12, 0.04, 0.02),
      makeMat(0x92400e, 0.7, 0.05),
      0.38,
      0.5,
      0.1,
    );
  } else if (carryCrate) {
    const matCrate = makeMat(0xd97706, 0.78, 0.05);
    addShadowMesh(group, makeBeveledBlock(0.4, 0.34, 0.34, 0.06, 0.03), matCrate, 0, 0.74, 0.35);
  }

  group.position.copy(waypoints[0]);

  return {
    group,
    leftLeg,
    rightLeg,
    leftArm,
    rightArm,
    waypoints,
    segmentIndex: 0,
    segmentProgress: Math.random(),
    speed: isCeo ? 2.4 : 2.1 + Math.random() * 0.65,
    isCeo,
    routineMode: 'work',
  };
}

/**
 * Crea un alberello paffuto e colorato stile Clash of Clans poggiato a y=0.
 */
export function createTreeModel(scale = 1, tint = 0x22c55e): THREE.Group {
  const g = new THREE.Group();
  const matTrunk = makeMat(0x854d0e, 0.9, 0.02);
  const matLeaf1 = makeMat(tint, 0.78, 0.02);
  const matLeaf2 = makeMat(new THREE.Color(tint).offsetHSL(0.02, 0.05, 0.08), 0.78, 0.02);

  addShadowMesh(g, new THREE.CylinderGeometry(0.18, 0.28, 1.15, 8), matTrunk, 0, 0.56, 0);
  // Chioma paffuta a batuffoli
  addShadowMesh(g, new THREE.IcosahedronGeometry(0.95, 1), matLeaf1, 0, 1.75, 0);
  addShadowMesh(g, new THREE.IcosahedronGeometry(0.65, 1), matLeaf2, -0.45, 1.55, 0.32);
  addShadowMesh(g, new THREE.IcosahedronGeometry(0.62, 1), matLeaf2, 0.45, 1.62, -0.24);
  addShadowMesh(g, new THREE.IcosahedronGeometry(0.6, 1), matLeaf2, 0, 2.38, 0);

  g.scale.setScalar(scale);
  return g;
}

/**
 * Crea una nuvoletta stilizzata che fluttua nel cielo.
 */
export function createCloudModel(scale = 1): THREE.Group {
  const g = new THREE.Group();
  const matCloud = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    roughness: 0.95,
    metalness: 0,
  });
  addShadowMesh(g, new THREE.SphereGeometry(1.6, 10, 8), matCloud, 0, 0, 0, 0, 0, 0, false, false);
  addShadowMesh(g, new THREE.SphereGeometry(1.15, 10, 8), matCloud, -1.35, -0.2, 0.2, 0, 0, 0, false, false);
  addShadowMesh(g, new THREE.SphereGeometry(1.25, 10, 8), matCloud, 1.35, -0.15, -0.15, 0, 0, 0, false, false);
  g.scale.set(scale * 1.35, scale * 0.72, scale * 0.9);
  return g;
}

/**
 * Crea un lampione stradale arrotondato stile villaggio con bulbo e alone notturno.
 */
export function createStreetlightModel(): THREE.Group {
  const g = new THREE.Group();
  const matPole = makeMat(0x334155, 0.45, 0.65);
  const matLamp = new THREE.MeshStandardMaterial({
    color: 0xfef08a,
    emissive: 0xfde047,
    emissiveIntensity: 0.25,
  });
  matLamp.userData.isLampBulb = true;

  const matHalo = new THREE.MeshBasicMaterial({
    color: 0xfde68a,
    transparent: true,
    opacity: 0.0,
    depthWrite: false,
  });
  matHalo.userData.isLampGlow = true;

  addShadowMesh(g, new THREE.CylinderGeometry(0.08, 0.13, 3.6, 8), matPole, 0, 1.8, 0);
  addShadowMesh(g, makeBeveledBlock(0.75, 0.14, 0.16, 0.05, 0.02), matPole, 0.34, 3.6, 0);
  addShadowMesh(g, new THREE.SphereGeometry(0.22, 10, 8), matLamp, 0.62, 3.45, 0, 0, 0, 0, false, false);

  const haloGeo = new THREE.CircleGeometry(2.4, 20);
  haloGeo.rotateX(-Math.PI / 2);
  const halo = new THREE.Mesh(haloGeo, matHalo);
  halo.position.set(0.62, 0.05, 0);
  g.add(halo);
  return g;
}

/**
 * Uccellino stilizzato che svolazza nel parco / giardino.
 */
export function createBirdModel(
  center: THREE.Vector3,
  radius: number,
  speed: number,
  phase: number,
  baseY: number,
  tintHex = 0x38bdf8,
): BirdRig {
  const group = new THREE.Group();
  const matBody = makeMat(tintHex, 0.55, 0.05);
  const matWing = makeMat(0xffffff, 0.6, 0.05);
  const matBeak = makeMat(0xf59e0b, 0.5, 0.05);

  addShadowMesh(group, new THREE.SphereGeometry(0.14, 8, 8), matBody, 0, 0, 0, 0, 0, 0, false, false);
  addShadowMesh(group, new THREE.ConeGeometry(0.05, 0.12, 6), matBeak, 0, 0, 0.17, Math.PI / 2, 0, 0, false, false);

  const wingGeo = new THREE.BoxGeometry(0.24, 0.03, 0.12);
  const leftWing = addShadowMesh(group, wingGeo, matWing, -0.15, 0.03, 0, 0, 0, 0, false, false);
  const rightWing = addShadowMesh(group, wingGeo, matWing, 0.15, 0.03, 0, 0, 0, 0, false, false);

  return {
    group,
    leftWing,
    rightWing,
    center,
    radius,
    speed,
    phase,
    baseY,
  };
}

/**
 * Impalcatura temporanea in legno stile Clash of Clans durante un potenziamento.
 */
export function createScaffoldingModel(w: number, h: number, d: number): THREE.Group {
  const g = new THREE.Group();
  const matWood = makeMat(0xd97706, 0.85, 0.02);
  const matPlank = makeMat(0xfbbf24, 0.78, 0.04);
  const hw = w * 0.55;
  const hd = d * 0.55;
  const postH = Math.max(2.6, h * 0.85);
  const postGeo = new THREE.CylinderGeometry(0.09, 0.11, postH, 6);

  for (const [cx, cz] of [
    [-hw, -hd],
    [hw, -hd],
    [-hw, hd],
    [hw, hd],
  ]) {
    addShadowMesh(g, postGeo, matWood, cx, postH / 2, cz, 0, 0, 0, true, false);
  }
  // Traversi e passerelle
  addShadowMesh(g, new THREE.BoxGeometry(hw * 2.05, 0.1, 0.45), matPlank, 0, postH * 0.55, hd);
  addShadowMesh(g, new THREE.BoxGeometry(hw * 2.05, 0.1, 0.45), matPlank, 0, postH * 0.55, -hd);
  addShadowMesh(g, new THREE.BoxGeometry(0.45, 0.1, hd * 2.05), matPlank, -hw, postH * 0.72, 0);
  addShadowMesh(g, new THREE.BoxGeometry(0.45, 0.1, hd * 2.05), matPlank, hw, postH * 0.72, 0);
  return g;
}

/**
 * Trofei 3D fisici posizionati davanti all'Ufficio CEO per i traguardi Pass sbloccati.
 */
export function createTrophyPedestalGroup(claimedIds: string[]): THREE.Group {
  const g = new THREE.Group();
  if (claimedIds.length === 0) return g;

  const matPedestal = makeMat(0xf1f5f9, 0.55, 0.15);
  const matGold = makeMat(0xfacc15, 0.22, 0.82);
  const matSilver = makeMat(0xe2e8f0, 0.2, 0.85);
  const matEmerald = makeMat(0x10b981, 0.25, 0.4);
  const matBronze = makeMat(0xd97706, 0.3, 0.7);

  claimedIds.forEach((id, idx) => {
    const slot = new THREE.Group();
    const ox = -2.4 + (idx % 3) * 2.4;
    const oz = idx < 3 ? 0 : 1.7;
    slot.position.set(ox, 0, oz);

    addShadowMesh(slot, makeBeveledBlock(0.9, 0.55, 0.9, 0.14, 0.04), matPedestal, 0, 0.28, 0);

    if (id === 'ms_garage_srl') {
      addShadowMesh(slot, makeBeveledBlock(0.58, 0.34, 0.32, 0.08, 0.03), matGold, 0, 0.72, 0);
    } else if (id === 'ms_bottega') {
      addShadowMesh(slot, new THREE.TorusGeometry(0.28, 0.09, 8, 12), matSilver, 0, 0.88, 0);
    } else if (id === 'ms_srl_spa') {
      addShadowMesh(slot, new THREE.ConeGeometry(0.24, 0.95, 4), matBronze, 0, 1.02, 0, 0, Math.PI / 4, 0);
    } else if (id === 'ms_leader') {
      addShadowMesh(slot, new THREE.CylinderGeometry(0.14, 0.2, 0.6, 8), matGold, 0, 0.85, 0);
      addShadowMesh(slot, new THREE.OctahedronGeometry(0.32, 0), matGold, 0, 1.25, 0);
    } else if (id === 'ms_impero') {
      addShadowMesh(slot, new THREE.TorusGeometry(0.38, 0.11, 8, 16, Math.PI), matEmerald, 0, 0.7, 0);
    } else {
      // Unicorno d'oro!
      addShadowMesh(slot, makeBeveledBlock(0.42, 0.4, 0.62, 0.12, 0.03), matGold, 0, 0.82, 0);
      addShadowMesh(slot, new THREE.ConeGeometry(0.08, 0.48, 8), matGold, 0, 1.32, 0.25, 0.45, 0, 0);
    }

    g.add(slot);
  });

  return g;
}

/**
 * Costruisce il Giardino Interno / Area Relax & Welfare personalizzabile in 3D (Lv 0..4).
 */
export function buildGardenAreaModel(
  garden: GardenState,
  corpHex: string,
  textures: ProceduralTextures,
  customOffsets?: Partial<Record<GardenState['structures'][number], [number, number]>>,
): THREE.Group {
  const root = new THREE.Group();
  root.userData.isGarden = true;

  const scaleBoost = garden.level <= 0 ? 0.92 : 1 + (garden.level - 1) * 0.11;
  const w = GARDEN_FOOTPRINT[0] * scaleBoost;
  const d = GARDEN_FOOTPRINT[1] * scaleBoost;

  const matStone = makeMat(0xe5dfd5, 0.85, 0.04, textures.concrete);
  const matGrass = makeMat(0x4ade80, 0.88, 0.02);
  const matGrassRich = makeMat(0x22c55e, 0.86, 0.02);
  const matWood = makeMat(0x9a5b25, 0.82, 0.03, textures.woodPlanks);
  const matCorp = makeMat(corpHex, 0.45, 0.18);
  const matGlass = new THREE.MeshPhysicalMaterial({
    color: 0xbae6fd,
    roughness: 0.12,
    metalness: 0.1,
    clearcoat: 1.0,
  });
  const matWater = new THREE.MeshPhysicalMaterial({
    color: 0x38bdf8,
    roughness: 0.08,
    metalness: 0.1,
    clearcoat: 1.0,
  });
  const matWhite = makeMat(0xfffbeb, 0.72, 0.04);

  // Basamento pietra arrotondato + prato verde
  addShadowMesh(root, makeBeveledBlock(w, 0.18, d, 0.45, 0.05), matStone, 0, 0.09, 0, 0, 0, 0, false, true);
  addShadowMesh(
    root,
    makeBeveledBlock(w - 0.55, 0.12, d - 0.55, 0.35, 0.04),
    garden.level >= 3 ? matGrassRich : matGrass,
    0,
    0.2,
    0,
    0,
    0,
    0,
    false,
    true,
  );

  // Hit-box tappabile
  const hitBox = new THREE.Mesh(
    new THREE.BoxGeometry(w + 0.4, 2.4, d + 0.4),
    new THREE.MeshBasicMaterial({ visible: false }),
  );
  hitBox.position.set(0, 1.2, 0);
  hitBox.userData.isGarden = true;
  hitBox.layers.enable(1);
  root.add(hitBox);

  if (garden.level <= 0) {
    // Area verde recintata pronta da costruire
    const postGeo = new THREE.CylinderGeometry(0.11, 0.13, 0.75, 6);
    for (const [cx, cz] of [
      [-w * 0.42, -d * 0.42],
      [w * 0.42, -d * 0.42],
      [-w * 0.42, d * 0.42],
      [w * 0.42, d * 0.42],
    ]) {
      addShadowMesh(root, postGeo, matWood, cx, 0.45, cz);
    }
    const bush = new THREE.IcosahedronGeometry(0.45, 1);
    addShadowMesh(root, bush, matGrassRich, -1.2, 0.45, -0.8);
    addShadowMesh(root, bush, matGrassRich, 1.3, 0.42, 0.9);
    addShadowMesh(
      root,
      makeBeveledBlock(2.2, 1.1, 0.16, 0.1, 0.03),
      makeMat(0xffffff, 0.55, 0.05, textures.buildPlotSign),
      0,
      1.15,
      0,
      -0.12,
      0,
      0,
    );
    return root;
  }

  // Vialetto in pietra
  addShadowMesh(root, makeBeveledBlock(0.95, 0.06, d - 0.8, 0.2, 0.02), matStone, 0, 0.26, 0, 0, 0, 0, false, true);

  if (garden.level >= 2) {
    addShadowMesh(root, makeBeveledBlock(w - 0.5, 0.36, 0.3, 0.12, 0.04), matGrassRich, 0, 0.38, -d / 2 + 0.28);
    addShadowMesh(root, makeBeveledBlock(0.3, 0.36, d - 0.5, 0.12, 0.04), matGrassRich, -w / 2 + 0.28, 0.38, 0);
    addShadowMesh(root, makeBeveledBlock(0.3, 0.36, d - 0.5, 0.12, 0.04), matGrassRich, w / 2 - 0.28, 0.38, 0);
  }
  if (garden.level >= 3) {
    addShadowMesh(root, new THREE.CylinderGeometry(0.14, 0.16, 1.8, 8), matCorp, -0.78, 1.05, d / 2 - 0.3);
    addShadowMesh(root, new THREE.CylinderGeometry(0.14, 0.16, 1.8, 8), matCorp, 0.78, 1.05, d / 2 - 0.3);
    addShadowMesh(root, makeBeveledBlock(2.0, 0.26, 0.36, 0.12, 0.04), matCorp, 0, 2.0, d / 2 - 0.3);
  }

  const y0 = 0.25;

  for (const sid of garden.structures) {
    const cfg = GARDEN_STRUCTURES.find((g) => g.id === sid);
    if (!cfg) continue;
    const customPos = customOffsets?.[sid];
    const [sx, sz] = customPos ?? cfg.slotOffset;
    const ox = customPos ? sx : sx * scaleBoost;
    const oz = customPos ? sz : sz * scaleBoost;

    const itemGroup = new THREE.Group();
    itemGroup.userData.gardenStructureId = sid;
    itemGroup.position.set(ox, y0, oz);
    root.add(itemGroup);

    const itemHit = new THREE.Mesh(
      new THREE.BoxGeometry(2.3, 1.6, 2.0),
      new THREE.MeshBasicMaterial({ visible: false }),
    );
    itemHit.position.set(0, 0.8, 0);
    itemHit.userData.gardenStructureId = sid;
    itemHit.userData.isGarden = true;
    itemHit.layers.enable(1);
    itemGroup.add(itemHit);

    if (sid === 'alberi') {
      const t1 = createTreeModel(0.75, 0x16a34a);
      t1.position.set(-0.45, 0, -0.25);
      itemGroup.add(t1);
      const t2 = createTreeModel(0.62, 0x22c55e);
      t2.position.set(0.55, 0, 0.35);
      itemGroup.add(t2);
      addShadowMesh(itemGroup, makeBeveledBlock(0.95, 0.24, 0.38, 0.08, 0.03), matWood, 0, 0.14, 0.55);
    } else if (sid === 'mensa') {
      addShadowMesh(itemGroup, makeBeveledBlock(2.1, 1.32, 1.7, 0.22, 0.05), matWhite, 0, 0.66, 0);
      addShadowMesh(itemGroup, makeBeveledBlock(1.7, 0.8, 1.74, 0.14, 0.04), matGlass, 0, 0.68, 0);
      addShadowMesh(itemGroup, makeGableRoof(2.45, 0.72, 2.05, 0.06), matCorp, 0, 1.3, 0);
      addShadowMesh(itemGroup, new THREE.CylinderGeometry(0.34, 0.34, 0.09, 10), matWood, -0.7, 0.4, 1.15);
      addShadowMesh(itemGroup, new THREE.ConeGeometry(0.64, 0.38, 8), matCorp, -0.7, 1.05, 1.15);
    } else if (sid === 'palestra') {
      addShadowMesh(itemGroup, makeBeveledBlock(2.0, 1.4, 1.65, 0.22, 0.05), makeMat(0x334155, 0.55, 0.3), 0, 0.7, 0);
      addShadowMesh(itemGroup, makeBeveledBlock(1.65, 0.85, 1.69, 0.14, 0.04), matGlass, 0, 0.7, 0);
      addShadowMesh(itemGroup, makeBeveledBlock(2.2, 0.24, 1.85, 0.12, 0.04), matCorp, 0, 1.48, 0);
    } else if (sid === 'laghetto') {
      addShadowMesh(itemGroup, new THREE.CylinderGeometry(1.15, 1.25, 0.18, 16), matStone, 0, 0.07, 0);
      addShadowMesh(itemGroup, new THREE.CylinderGeometry(0.96, 0.96, 0.2, 16), matWater, 0, 0.09, 0);
      addShadowMesh(itemGroup, makeBeveledBlock(1.75, 0.14, 0.52, 0.08, 0.03), matWood, 0, 0.24, 0, 0, 0.3, 0);
    } else if (sid === 'piscina') {
      addShadowMesh(itemGroup, makeBeveledBlock(2.3, 0.22, 1.65, 0.22, 0.05), matWhite, 0, 0.11, 0);
      addShadowMesh(itemGroup, makeBeveledBlock(1.9, 0.24, 1.25, 0.16, 0.04), matWater, 0, 0.12, 0);
      addShadowMesh(itemGroup, makeBeveledBlock(0.4, 0.14, 0.8, 0.06, 0.02), matCorp, -0.65, 0.25, 0.92);
      addShadowMesh(itemGroup, makeBeveledBlock(0.4, 0.14, 0.8, 0.06, 0.02), matCorp, 0.15, 0.25, 0.92);
    } else if (sid === 'campo') {
      addShadowMesh(itemGroup, makeBeveledBlock(2.8, 0.14, 1.55, 0.16, 0.04), makeMat(0x0284c7, 0.75, 0.05), 0, 0.07, 0);
      addShadowMesh(itemGroup, makeBeveledBlock(2.6, 0.15, 1.38, 0.14, 0.03), makeMat(0x16a34a, 0.8, 0.02), 0, 0.08, 0);
      addShadowMesh(itemGroup, new THREE.BoxGeometry(0.06, 0.42, 1.38), matWhite, 0, 0.3, 0);
    }
  }

  return root;
}

export type StatusIconType =
  | 'happy'
  | 'stress'
  | 'burnout'
  | 'overload'
  | 'delay'
  | 'star'
  | 'zen'
  | 'build'
  | 'heart'
  | 'coffee'
  | 'sweat';

export function createStatusSpriteTexture(type: StatusIconType): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 128;
  canvas.height = 128;
  const ctx = canvas.getContext('2d')!;

  const palette: Record<StatusIconType, { bg: string; border: string; fg: string }> = {
    happy: { bg: '#ecfdf5', border: '#10b981', fg: '#047857' },
    stress: { bg: '#fffbeb', border: '#f59e0b', fg: '#b45309' },
    burnout: { bg: '#fef2f2', border: '#ef4444', fg: '#b91c1c' },
    overload: { bg: '#fef2f2', border: '#dc2626', fg: '#dc2626' },
    delay: { bg: '#fff7ed', border: '#ea580c', fg: '#c2410c' },
    star: { bg: '#eff6ff', border: '#2563eb', fg: '#1d4ed8' },
    zen: { bg: '#ecfdf5', border: '#059669', fg: '#047857' },
    build: { bg: '#fef3c7', border: '#d97706', fg: '#b45309' },
    heart: { bg: '#fff1f2', border: '#f43f5e', fg: '#e11d48' },
    coffee: { bg: '#fef3c7', border: '#b45309', fg: '#78350f' },
    sweat: { bg: '#eff6ff', border: '#0284c7', fg: '#0369a1' },
  };
  const pal = palette[type];

  ctx.save();
  ctx.beginPath();
  ctx.arc(64, 60, 48, 0, Math.PI * 2);
  ctx.fillStyle = pal.bg;
  ctx.fill();
  ctx.lineWidth = 8;
  ctx.strokeStyle = pal.border;
  ctx.stroke();
  ctx.restore();

  ctx.strokeStyle = pal.fg;
  ctx.fillStyle = pal.fg;
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';

  if (type === 'happy') {
    ctx.beginPath();
    ctx.arc(48, 52, 5, 0, Math.PI * 2);
    ctx.arc(80, 52, 5, 0, Math.PI * 2);
    ctx.fill();
    ctx.lineWidth = 6;
    ctx.beginPath();
    ctx.arc(64, 60, 20, 0.2 * Math.PI, 0.8 * Math.PI);
    ctx.stroke();
  } else if (type === 'stress') {
    ctx.beginPath();
    ctx.arc(48, 52, 5, 0, Math.PI * 2);
    ctx.arc(80, 52, 5, 0, Math.PI * 2);
    ctx.fill();
    ctx.lineWidth = 6;
    ctx.beginPath();
    ctx.moveTo(46, 76);
    ctx.lineTo(82, 76);
    ctx.stroke();
  } else if (type === 'burnout' || type === 'overload') {
    ctx.lineWidth = 10;
    ctx.beginPath();
    ctx.moveTo(64, 34);
    ctx.lineTo(64, 66);
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(64, 83, 5.5, 0, Math.PI * 2);
    ctx.fill();
  } else if (type === 'delay') {
    ctx.lineWidth = 6;
    ctx.beginPath();
    ctx.arc(64, 60, 22, 0, Math.PI * 2);
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(64, 46);
    ctx.lineTo(64, 60);
    ctx.lineTo(75, 67);
    ctx.stroke();
  } else if (type === 'star') {
    ctx.beginPath();
    for (let i = 0; i < 5; i++) {
      const a1 = (i * 2 * Math.PI) / 5 - Math.PI / 2;
      const a2 = a1 + Math.PI / 5;
      const r1 = 24;
      const r2 = 11;
      if (i === 0) ctx.moveTo(64 + Math.cos(a1) * r1, 60 + Math.sin(a1) * r1);
      else ctx.lineTo(64 + Math.cos(a1) * r1, 60 + Math.sin(a1) * r1);
      ctx.lineTo(64 + Math.cos(a2) * r2, 60 + Math.sin(a2) * r2);
    }
    ctx.closePath();
    ctx.fill();
  } else if (type === 'zen') {
    ctx.lineWidth = 6;
    ctx.beginPath();
    ctx.moveTo(64, 34);
    ctx.quadraticCurveTo(86, 52, 64, 82);
    ctx.quadraticCurveTo(42, 52, 64, 34);
    ctx.stroke();
  } else if (type === 'build') {
    ctx.lineWidth = 11;
    ctx.beginPath();
    ctx.moveTo(64, 38);
    ctx.lineTo(64, 82);
    ctx.moveTo(42, 60);
    ctx.lineTo(86, 60);
    ctx.stroke();
  } else if (type === 'heart') {
    ctx.beginPath();
    ctx.moveTo(64, 84);
    ctx.bezierCurveTo(34, 66, 36, 36, 54, 40);
    ctx.bezierCurveTo(60, 42, 64, 48, 64, 48);
    ctx.bezierCurveTo(64, 48, 68, 42, 74, 40);
    ctx.bezierCurveTo(92, 36, 94, 66, 64, 84);
    ctx.fill();
  } else if (type === 'coffee') {
    // Tazzina di caffè fumante
    ctx.beginPath();
    ctx.roundRect(42, 52, 36, 28, 8);
    ctx.fill();
    ctx.lineWidth = 5;
    ctx.beginPath();
    ctx.arc(80, 64, 8, -Math.PI / 2, Math.PI / 2);
    ctx.stroke();
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.moveTo(52, 42);
    ctx.lineTo(54, 34);
    ctx.moveTo(64, 42);
    ctx.lineTo(66, 34);
    ctx.stroke();
  } else if (type === 'sweat') {
    // Goccia di sudore blu
    ctx.beginPath();
    ctx.moveTo(64, 30);
    ctx.quadraticCurveTo(86, 62, 64, 86);
    ctx.quadraticCurveTo(42, 62, 64, 30);
    ctx.fill();
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}

/**
 * Crea la bolla 3D flottante cliccabile stile Hay Day / Clash of Clans (Moneta o Pacco).
 */
export function createCollectibleBubbleTexture(
  kind: 'goods' | 'coins',
  label: string,
): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 192;
  canvas.height = 192;
  const ctx = canvas.getContext('2d')!;

  // Bagliore esterno morbido
  const cx = 96;
  const cy = 84;
  ctx.save();
  ctx.beginPath();
  ctx.arc(cx, cy, 62, 0, Math.PI * 2);
  ctx.fillStyle = kind === 'coins' ? '#fef3c7' : '#e0f2fe';
  ctx.fill();
  ctx.lineWidth = 9;
  ctx.strokeStyle = kind === 'coins' ? '#f59e0b' : '#0284c7';
  ctx.stroke();
  ctx.restore();

  if (kind === 'coins') {
    // Moneta d'oro brillante
    ctx.fillStyle = '#fbbf24';
    ctx.strokeStyle = '#b45309';
    ctx.lineWidth = 5;
    ctx.beginPath();
    ctx.arc(cx, cy, 34, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#92400e';
    ctx.font = '900 36px sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('€', cx, cy + 2);
  } else {
    // Pacco / Cassa prodotto finito
    ctx.fillStyle = '#d97706';
    ctx.strokeStyle = '#78350f';
    ctx.lineWidth = 5;
    ctx.beginPath();
    ctx.roundRect(cx - 28, cy - 26, 56, 52, 8);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#fef3c7';
    ctx.fillRect(cx - 28, cy - 6, 56, 12);
    ctx.fillRect(cx - 6, cy - 26, 12, 52);
  }

  // Etichetta valore sotto la bolla
  ctx.fillStyle = '#0f172a';
  ctx.beginPath();
  ctx.roundRect(16, 144, 160, 38, 14);
  ctx.fill();
  ctx.strokeStyle = '#ffffff';
  ctx.lineWidth = 3;
  ctx.stroke();
  ctx.fillStyle = '#fde047';
  ctx.font = '800 22px sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(label, cx, 164);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}
