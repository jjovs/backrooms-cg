// Monta o nível "Backrooms" a partir da planta em map.js:
// chão, teto, paredes, rodapés, luminárias, luzes, pilares e obstáculos.
import * as THREE from 'three';
import { CELL, WALL_H, COLS, ROWS, cellCenter, forEachCell } from './map.js';
import { wallpaperTexture, carpetTexture, ceilingTexture, rng } from './textures.js';
import { createOfficeChair, createBoxStack, createWetSign, createAlmondWater } from './props.js';

// Células que recebem uma luz pontual de verdade (as demais luminárias só "brilham")
const LIGHT_CELLS = [
  [2, 1], [1, 4], [7, 5], [8, 7], [3, 9], [11, 3], [13, 1], [10, 11], [13, 12], [6, 13],
];
const FLICKER_CELLS = ['7,5', '6,13'];

export function buildWorld(scene) {
  const colliders = [];   // caixas (AABB) no plano XZ usadas na colisão do jogador
  const occluders = [];   // malhas que bloqueiam a câmera do modo inspeção e linha de visão CCTV
  const props = [];       // objetos do cenário (para os helpers de eixos)
  const updaters = [];
  const r = rng(5);

  const addBox = (minX, maxX, minZ, maxZ) => colliders.push({ minX, maxX, minZ, maxZ });
  const addFromObject = (obj, pad = 0) => {
    const b = new THREE.Box3().setFromObject(obj);
    addBox(b.min.x - pad, b.max.x + pad, b.min.z - pad, b.max.z + pad);
  };

  const W = COLS * CELL, D = ROWS * CELL;
  const world = new THREE.Group();
  world.name = 'Backrooms';
  scene.add(world);

  // ---------- chão ----------
  const carpet = carpetTexture();
  carpet.repeat.set(W / 2, D / 2);
  const floor = new THREE.Mesh(
    new THREE.PlaneGeometry(W, D),
    new THREE.MeshStandardMaterial({ map: carpet, roughness: 0.85 }),
  );
  floor.name = 'Chão';
  floor.rotation.x = -Math.PI / 2;
  floor.receiveShadow = true;
  world.add(floor);

  // ---------- teto ----------
  const ceilTex = ceilingTexture();
  ceilTex.repeat.set(W / 0.6, D / 0.6);
  const ceiling = new THREE.Mesh(
    new THREE.PlaneGeometry(W, D),
    new THREE.MeshStandardMaterial({ map: ceilTex, roughness: 0.95 }),
  );
  ceiling.name = 'Teto';
  ceiling.rotation.x = Math.PI / 2;
  ceiling.position.y = WALL_H;
  world.add(ceiling);

  // ---------- paredes + rodapés (InstancedMesh: 1 draw call para todas) ----------
  const wallCells = [], openCells = [];
  forEachCell((ch, col, row) => (ch === '#' ? wallCells : openCells).push({ ch, col, row }));

  const wallTex = wallpaperTexture();
  wallTex.repeat.set(CELL / 1.5, WALL_H / 1.5);
  const walls = new THREE.InstancedMesh(
    new THREE.BoxGeometry(CELL, WALL_H, CELL),
    new THREE.MeshStandardMaterial({ map: wallTex, roughness: 0.82 }),
    wallCells.length,
  );
  walls.name = 'Paredes';
  const boards = new THREE.InstancedMesh(
    new THREE.BoxGeometry(CELL + 0.03, 0.12, CELL + 0.03),
    new THREE.MeshStandardMaterial({ color: 0x6b5a2c, roughness: 0.65 }),
    wallCells.length,
  );
  boards.name = 'Rodapés';
  const m = new THREE.Matrix4();
  wallCells.forEach(({ col, row }, i) => {
    const c = cellCenter(col, row);
    walls.setMatrixAt(i, m.makeTranslation(c.x, WALL_H / 2, c.z));
    boards.setMatrixAt(i, m.makeTranslation(c.x, 0.06, c.z));
    addBox(c.x - CELL / 2, c.x + CELL / 2, c.z - CELL / 2, c.z + CELL / 2);
  });
  walls.castShadow = walls.receiveShadow = true;
  boards.receiveShadow = true;
  walls.computeBoundingSphere();
  world.add(walls, boards);
  occluders.push(walls);

  // ---------- luminárias fluorescentes no teto ----------
  const panelCells = openCells.filter((c) => c.ch !== 'C');
  const panels = new THREE.InstancedMesh(
    new THREE.BoxGeometry(1.2, 0.04, 0.6),
    new THREE.MeshBasicMaterial({ color: 0xffffff, toneMapped: false }),
    panelCells.length,
  );
  panels.name = 'Luminárias';
  const panelIndex = new Map();
  const panelBaseColors = [];
  const white = new THREE.Color(0xfffbe6), dead = new THREE.Color(0x28261f);
  panelCells.forEach(({ col, row }, i) => {
    const c = cellCenter(col, row);
    panels.setMatrixAt(i, m.makeTranslation(c.x, WALL_H - 0.02, c.z));
    const broken = r() < 0.12;
    const baseCol = broken ? dead : white;
    panels.setColorAt(i, baseCol);
    panelBaseColors.push(baseCol);
    panelIndex.set(`${col},${row}`, i);
  });
  world.add(panels);

  // ---------- luzes pontuais do teto (Luz 2 da Entrega 3 — algumas piscam) ----------
  const lights = [];
  let ceilingLightsOn = true;
  for (const [col, row] of LIGHT_CELLS) {
    const key = `${col},${row}`;
    const p = cellCenter(col, row, WALL_H - 0.25);
    const light = new THREE.PointLight(0xfff0c8, 9, 11, 2);
    light.name = `PointLight_Teto_${col}_${row}`;
    light.position.copy(p);
    world.add(light);
    const idx = panelIndex.get(key);
    if (idx !== undefined) {
      panels.setColorAt(idx, white);
      panelBaseColors[idx] = white;
    }
    lights.push({ light, idx, base: light.intensity, flicker: FLICKER_CELLS.includes(key), seed: r() * 10 });
  }
  panels.instanceColor.needsUpdate = true;

  // ---------- pilares e obstáculos ----------
  const pillarTex = wallpaperTexture();
  pillarTex.repeat.set(0.7 / 1.5, WALL_H / 1.5);
  const pillarMat = new THREE.MeshStandardMaterial({ map: pillarTex, roughness: 0.85 });
  const pillarGeo = new THREE.BoxGeometry(0.7, WALL_H, 0.7);
  let chairCount = 0;

  for (const { ch, col, row } of openCells) {
    const c = cellCenter(col, row);
    let obj = null;
    if (ch === 'C') {
      obj = new THREE.Mesh(pillarGeo, pillarMat);
      obj.name = 'Pilar';
      obj.position.set(c.x, WALL_H / 2, c.z);
      obj.castShadow = obj.receiveShadow = true;
      const board = new THREE.Mesh(new THREE.BoxGeometry(0.73, 0.12, 0.73), boards.material);
      board.position.y = -WALL_H / 2 + 0.06;
      obj.add(board);
      occluders.push(obj);
    } else if (ch === 'o') {
      obj = createOfficeChair({ fallen: chairCount++ === 0 });
      obj.position.set(c.x + (r() - 0.5) * 1.2, 0, c.z + (r() - 0.5) * 1.2);
      obj.rotation.y = r() * Math.PI * 2;
    } else if (ch === 'x') {
      obj = createBoxStack();
      obj.position.set(c.x - 0.6, 0, c.z - 0.6);
      obj.rotation.y = r() * Math.PI;
    } else if (ch === 'w') {
      obj = createWetSign();
      obj.position.set(c.x - 0.5, 0, c.z + 0.4);
      obj.rotation.y = r() * Math.PI;
    }
    if (obj) {
      world.add(obj);
      obj.updateMatrixWorld(true);
      addFromObject(obj, ch === 'w' ? 0.05 : 0);
      props.push(obj);
    }
  }

  // ---------- item coletável ----------
  const item = createAlmondWater();
  forEachCell((ch, col, row) => { if (ch === 'I') item.position.copy(cellCenter(col, row)); });
  world.add(item);
  updaters.push((t) => item.userData.update(t));

  // Permite ativar/desativar individualmente as Luminárias do Teto (Luz 2 — Tecla L)
  function setCeilingLights(on) {
    ceilingLightsOn = Boolean(on);
    for (let i = 0; i < panelCells.length; i++) {
      panels.setColorAt(i, ceilingLightsOn ? panelBaseColors[i] : dead);
    }
    for (const L of lights) {
      L.light.visible = ceilingLightsOn;
      L.light.intensity = ceilingLightsOn ? L.base : 0;
    }
    panels.instanceColor.needsUpdate = true;
  }

  const tmpColor = new THREE.Color();
  updaters.push((t) => {
    if (!ceilingLightsOn) return;
    let changed = false;
    for (const L of lights) {
      if (!L.flicker) continue;
      const tt = t + L.seed;
      const buzz = Math.sin(tt * 23) * Math.sin(tt * 7.3 + 1) * Math.sin(tt * 3.1);
      const blackout = tt % 7 > 6.2;
      const k = blackout ? 0.03 : buzz < -0.3 ? 0.25 : 1;
      L.light.intensity = L.base * k;
      if (L.idx !== undefined) {
        panels.setColorAt(L.idx, tmpColor.copy(white).multiplyScalar(0.15 + 0.85 * k));
        changed = true;
      }
    }
    if (changed) panels.instanceColor.needsUpdate = true;
  });

  // posições especiais da planta
  const markers = {};
  forEachCell((ch, col, row) => { if ('PDB'.includes(ch)) markers[ch] = cellCenter(col, row); });

  // nós abertos no teto para posicionamento da Câmera 2 (CCTV de Segurança)
  const cctvNodes = openCells
    .filter((c) => c.ch !== 'C')
    .map(({ col, row }) => ({ col, row, pos: cellCenter(col, row, WALL_H - 0.28) }));

  return {
    world, colliders, occluders, props, item, markers,
    lights, cctvNodes,
    setCeilingLights,
    isCeilingLightsOn: () => ceilingLightsOn,
    size: { W, D },
    update: (t) => updaters.forEach((fn) => fn(t)),
    addFromObject,
  };
}
