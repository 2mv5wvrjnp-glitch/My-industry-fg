import * as THREE from 'three';

export interface ProceduralTextures {
  asphalt: THREE.CanvasTexture;
  courtyardTiles: THREE.CanvasTexture;
  concrete: THREE.CanvasTexture;
  plasterWarm: THREE.CanvasTexture;
  brickCartoon: THREE.CanvasTexture;
  woodPlanks: THREE.CanvasTexture;
  roofShingles: THREE.CanvasTexture;
  corrugatedMetal: THREE.CanvasTexture;
  solarPanel: THREE.CanvasTexture;
  glassFacade: THREE.CanvasTexture;
  forSaleSign: THREE.CanvasTexture;
  buildPlotSign: THREE.CanvasTexture;
  industrialZoneGround: THREE.CanvasTexture;
  dispose: () => void;
}

function makeCanvas(w: number, h: number): [HTMLCanvasElement, CanvasRenderingContext2D] {
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d')!;
  return [canvas, ctx];
}

function finalizeTexture(
  canvas: HTMLCanvasElement,
  maxAnisotropy: number,
  repeatX = 1,
  repeatY = 1,
  isColor = true,
): THREE.CanvasTexture {
  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(repeatX, repeatY);
  if (isColor) {
    tex.colorSpace = THREE.SRGBColorSpace;
  }
  tex.anisotropy = Math.min(8, maxAnisotropy);
  tex.needsUpdate = true;
  return tex;
}

export function createProceduralTextures(maxAnisotropy: number): ProceduralTextures {
  // 1. Asfalto stilizzato morbido e luminoso (stile diorama cartone animato)
  const [asphC, asphCtx] = makeCanvas(256, 256);
  asphCtx.fillStyle = '#475569';
  asphCtx.fillRect(0, 0, 256, 256);
  for (let i = 0; i < 2400; i++) {
    const x = Math.random() * 256;
    const y = Math.random() * 256;
    asphCtx.fillStyle =
      Math.random() > 0.5 ? 'rgba(255,255,255,0.08)' : 'rgba(15,23,42,0.12)';
    asphCtx.fillRect(x, y, 3, 3);
  }
  const asphalt = finalizeTexture(asphC, maxAnisotropy, 5, 5);

  // 2. Pavimentazione centrale calda (lastricato cortile industriale Clash-style)
  const [tileC, tileCtx] = makeCanvas(256, 256);
  tileCtx.fillStyle = '#e7d9c4';
  tileCtx.fillRect(0, 0, 256, 256);
  const tilePalette = ['#efe3d0', '#e3d2ba', '#eadac4', '#dcc8ae'];
  for (let row = 0; row < 4; row++) {
    for (let col = 0; col < 4; col++) {
      const tx = col * 64 + (row % 2 === 1 ? 32 : 0);
      const ty = row * 64;
      tileCtx.fillStyle = tilePalette[(row * 3 + col) % tilePalette.length];
      tileCtx.fillRect((tx % 256) + 3, ty + 3, 58, 58);
      tileCtx.strokeStyle = 'rgba(146,120,92,0.28)';
      tileCtx.lineWidth = 3;
      tileCtx.strokeRect((tx % 256) + 3, ty + 3, 58, 58);
    }
  }
  for (let i = 0; i < 900; i++) {
    tileCtx.fillStyle =
      Math.random() > 0.5 ? 'rgba(255,255,255,0.1)' : 'rgba(120,90,60,0.08)';
    tileCtx.fillRect(Math.random() * 256, Math.random() * 256, 2, 2);
  }
  const courtyardTiles = finalizeTexture(tileC, maxAnisotropy, 8, 8);

  // 3. Basamento pietra chiara stilizzata
  const [concC, concCtx] = makeCanvas(256, 256);
  concCtx.fillStyle = '#e2dcd3';
  concCtx.fillRect(0, 0, 256, 256);
  concCtx.strokeStyle = 'rgba(120,113,108,0.25)';
  concCtx.lineWidth = 4;
  for (let x = 0; x <= 256; x += 64) {
    concCtx.beginPath();
    concCtx.moveTo(x, 0);
    concCtx.lineTo(x, 256);
    concCtx.stroke();
  }
  for (let y = 0; y <= 256; y += 64) {
    concCtx.beginPath();
    concCtx.moveTo(0, y);
    concCtx.lineTo(256, y);
    concCtx.stroke();
  }
  const concrete = finalizeTexture(concC, maxAnisotropy, 3, 3);

  // 4. Intonaco caldo stile villaggio Clash of Clans
  const [plsC, plsCtx] = makeCanvas(128, 128);
  plsCtx.fillStyle = '#fef6e4';
  plsCtx.fillRect(0, 0, 128, 128);
  for (let i = 0; i < 600; i++) {
    plsCtx.fillStyle =
      Math.random() > 0.5 ? 'rgba(255,255,255,0.22)' : 'rgba(217,170,118,0.12)';
    plsCtx.fillRect(Math.random() * 128, Math.random() * 128, 4, 3);
  }
  const plasterWarm = finalizeTexture(plsC, maxAnisotropy, 2, 2);

  // 5. Mattoni terracotta cartoon
  const [brkC, brkCtx] = makeCanvas(128, 128);
  brkCtx.fillStyle = '#e7d5c3'; // malta
  brkCtx.fillRect(0, 0, 128, 128);
  const brickCols = ['#d96b43', '#c85a34', '#e07a54', '#bf522e'];
  for (let r = 0; r < 4; r++) {
    const offset = r % 2 === 0 ? 0 : 16;
    for (let c = -1; c < 4; c++) {
      brkCtx.fillStyle = brickCols[(r * 2 + Math.abs(c)) % brickCols.length];
      brkCtx.beginPath();
      brkCtx.roundRect(c * 32 + offset + 2, r * 32 + 2, 28, 26, 4);
      brkCtx.fill();
    }
  }
  const brickCartoon = finalizeTexture(brkC, maxAnisotropy, 2, 2);

  // 6. Legno caldo tavole spesse (capanni & cantieri)
  const [wdC, wdCtx] = makeCanvas(128, 128);
  wdCtx.fillStyle = '#b97435';
  wdCtx.fillRect(0, 0, 128, 128);
  const plankShades = ['#c6803e', '#b36e30', '#cf8a48', '#a86429'];
  for (let y = 0; y < 4; y++) {
    wdCtx.fillStyle = plankShades[y];
    wdCtx.fillRect(0, y * 32 + 2, 128, 28);
    wdCtx.fillStyle = '#5c3312';
    wdCtx.fillRect(0, y * 32 + 30, 128, 2);
    // Chiodi cartoon
    wdCtx.fillStyle = '#475569';
    wdCtx.beginPath();
    wdCtx.arc(10, y * 32 + 16, 2.5, 0, Math.PI * 2);
    wdCtx.arc(118, y * 32 + 16, 2.5, 0, Math.PI * 2);
    wdCtx.fill();
  }
  const woodPlanks = finalizeTexture(wdC, maxAnisotropy, 2, 2);

  // 7. Tegole smerlate per tetti colorati (base bianca per tinting con Colore Sociale)
  const [rfC, rfCtx] = makeCanvas(128, 128);
  rfCtx.fillStyle = '#f8fafc';
  rfCtx.fillRect(0, 0, 128, 128);
  for (let row = 0; row < 4; row++) {
    const y = row * 32;
    const xShift = row % 2 === 0 ? 0 : 16;
    for (let col = -1; col < 5; col++) {
      const x = col * 32 + xShift;
      rfCtx.fillStyle = (row + col) % 2 === 0 ? '#ffffff' : '#e2e8f0';
      rfCtx.beginPath();
      rfCtx.roundRect(x + 2, y + 2, 28, 28, 7);
      rfCtx.fill();
      rfCtx.strokeStyle = 'rgba(15,23,42,0.16)';
      rfCtx.lineWidth = 2;
      rfCtx.stroke();
    }
  }
  const roofShingles = finalizeTexture(rfC, maxAnisotropy, 3, 2);

  // 8. Lamiera stilizzata morbida
  const [corrC, corrCtx] = makeCanvas(128, 128);
  corrCtx.fillStyle = '#dbe4ee';
  corrCtx.fillRect(0, 0, 128, 128);
  for (let x = 0; x < 128; x += 12) {
    corrCtx.fillStyle = '#b8c5d6';
    corrCtx.fillRect(x, 0, 4, 128);
    corrCtx.fillStyle = '#eef4fa';
    corrCtx.fillRect(x + 4, 0, 4, 128);
  }
  const corrugatedMetal = finalizeTexture(corrC, maxAnisotropy, 3, 1);

  // 9. Pannelli solari vivaci
  const [solC, solCtx] = makeCanvas(128, 128);
  solCtx.fillStyle = '#1d4ed8';
  solCtx.fillRect(0, 0, 128, 128);
  solCtx.strokeStyle = '#93c5fd';
  solCtx.lineWidth = 3;
  for (let i = 0; i <= 128; i += 32) {
    solCtx.beginPath();
    solCtx.moveTo(i, 0);
    solCtx.lineTo(i, 128);
    solCtx.stroke();
    solCtx.beginPath();
    solCtx.moveTo(0, i);
    solCtx.lineTo(128, i);
    solCtx.stroke();
  }
  const solarPanel = finalizeTexture(solC, maxAnisotropy, 2, 2);

  // 10. Vetri cartoon luminosi
  const [glsC, glsCtx] = makeCanvas(128, 128);
  const grad = glsCtx.createLinearGradient(0, 0, 128, 128);
  grad.addColorStop(0, '#bae6fd');
  grad.addColorStop(0.55, '#38bdf8');
  grad.addColorStop(1, '#0284c7');
  glsCtx.fillStyle = grad;
  glsCtx.fillRect(0, 0, 128, 128);
  // Riflesso obliquo cartoon
  glsCtx.fillStyle = 'rgba(255,255,255,0.45)';
  glsCtx.beginPath();
  glsCtx.moveTo(14, 0);
  glsCtx.lineTo(44, 0);
  glsCtx.lineTo(0, 74);
  glsCtx.lineTo(0, 38);
  glsCtx.closePath();
  glsCtx.fill();
  glsCtx.strokeStyle = '#f8fafc';
  glsCtx.lineWidth = 5;
  glsCtx.strokeRect(4, 4, 120, 120);
  const glassFacade = finalizeTexture(glsC, maxAnisotropy, 2, 2);

  // 11. Cartello legno "LOTTO IN VENDITA"
  const [signC, signCtx] = makeCanvas(256, 128);
  signCtx.fillStyle = '#fffbeb';
  signCtx.fillRect(0, 0, 256, 128);
  signCtx.strokeStyle = '#92400e';
  signCtx.lineWidth = 10;
  signCtx.strokeRect(5, 5, 246, 118);
  signCtx.fillStyle = '#059669';
  signCtx.fillRect(10, 10, 236, 36);
  signCtx.fillStyle = '#ffffff';
  signCtx.font = 'bold 20px sans-serif';
  signCtx.textAlign = 'center';
  signCtx.fillText('TERRENO ADIACENTE', 128, 35);
  signCtx.fillStyle = '#1e293b';
  signCtx.font = 'bold 34px sans-serif';
  signCtx.fillText('IN VENDITA', 128, 86);
  signCtx.fillStyle = '#d97706';
  signCtx.font = 'bold 16px sans-serif';
  signCtx.fillText('TOCCA PER ACQUISTARE', 128, 112);
  const forSaleSign = finalizeTexture(signC, maxAnisotropy, 1, 1);

  // 12. Cartello cantiere reparto "COSTRUISCI!"
  const [bldC, bldCtx] = makeCanvas(256, 128);
  bldCtx.fillStyle = '#fef3c7';
  bldCtx.fillRect(0, 0, 256, 128);
  bldCtx.strokeStyle = '#b45309';
  bldCtx.lineWidth = 10;
  bldCtx.strokeRect(5, 5, 246, 118);
  bldCtx.fillStyle = '#f59e0b';
  bldCtx.fillRect(10, 10, 236, 36);
  bldCtx.fillStyle = '#1e293b';
  bldCtx.font = 'bold 20px sans-serif';
  bldCtx.textAlign = 'center';
  bldCtx.fillText('AREA DISPONIBILE', 128, 35);
  bldCtx.fillStyle = '#0f172a';
  bldCtx.font = 'bold 33px sans-serif';
  bldCtx.fillText('COSTRUISCI', 128, 84);
  bldCtx.fillStyle = '#059669';
  bldCtx.font = 'bold 17px sans-serif';
  bldCtx.fillText('TOCCA PER AVVIARE', 128, 111);
  const buildPlotSign = finalizeTexture(bldC, maxAnisotropy, 1, 1);

  // 13. Terreno esterno distretto industriale (lotti sabbia calda / pietra chiara stile diorama soleggiato)
  const [indC, indCtx] = makeCanvas(256, 256);
  indCtx.fillStyle = '#cbbba3';
  indCtx.fillRect(0, 0, 256, 256);
  indCtx.fillStyle = '#d8cbb5';
  indCtx.beginPath();
  indCtx.roundRect(12, 12, 108, 108, 12);
  indCtx.roundRect(136, 12, 108, 108, 12);
  indCtx.roundRect(12, 136, 108, 108, 12);
  indCtx.roundRect(136, 136, 108, 108, 12);
  indCtx.fill();
  for (let i = 0; i < 1400; i++) {
    indCtx.fillStyle =
      Math.random() > 0.5 ? 'rgba(255,255,255,0.1)' : 'rgba(120,90,60,0.08)';
    indCtx.fillRect(Math.random() * 256, Math.random() * 256, 3, 3);
  }
  const industrialZoneGround = finalizeTexture(indC, maxAnisotropy, 16, 16);

  return {
    asphalt,
    courtyardTiles,
    concrete,
    plasterWarm,
    brickCartoon,
    woodPlanks,
    roofShingles,
    corrugatedMetal,
    solarPanel,
    glassFacade,
    forSaleSign,
    buildPlotSign,
    industrialZoneGround,
    dispose: () => {
      asphalt.dispose();
      courtyardTiles.dispose();
      concrete.dispose();
      plasterWarm.dispose();
      brickCartoon.dispose();
      woodPlanks.dispose();
      roofShingles.dispose();
      corrugatedMetal.dispose();
      solarPanel.dispose();
      glassFacade.dispose();
      forSaleSign.dispose();
      buildPlotSign.dispose();
      industrialZoneGround.dispose();
    },
  };
}
