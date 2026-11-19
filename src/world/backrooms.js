// Monta o nível "Backrooms" a partir da planta em map.js:
// chão, teto, paredes, rodapés, luminárias, luzes, pilares e obstáculos.
// Entrega 5: 5 garrafas (I), pilhas (b) e a porta de saída (E) vêm da planta; obstáculos baixos
// (cadeira tombada e placa) têm altura `h` na colisão, então o jogador pode pular por cima deles.
import * as THREE from 'three';
import { CELL, WALL_H, COLS, ROWS, cellCenter, forEachCell } from './map.js';
import { wallpaperTexture, carpetTexture, ceilingTexture, texture, rng } from './textures.js';
import { createOfficeChair, createBoxStack, createWetSign, createAlmondWater } from './props.js';

// Células que recebem uma luz pontual de verdade (Fonte de Luz 2 — Luminárias do Teto)
const LIGHT_CELLS = [
  [1, 2], [1, 4], [2, 1], [7, 5], [8, 7], [3, 9], [11, 3], [13, 1], [10, 11], [13, 12], [6, 13],
];

export function buildWorld(scene) {
  const colliders = [];
  const occluders = [];
  const props = [];
  const r = rng(5);

  // h = altura do obstáculo (Infinity = não dá para pular por cima)
  const addBox = (minX, maxX, minZ, maxZ, h = Infinity) => colliders.push({ minX, maxX, minZ, maxZ, h });
  const addFromObject = (obj, pad = 0, h = Infinity) => {
    const b = new THREE.Box3().setFromObject(obj);
    addBox(b.min.x - pad, b.max.x + pad, b.min.z - pad, b.max.z + pad, h);
  };

  const W = COLS * CELL, D = ROWS * CELL;
  const world = new THREE.Group();
  world.name = 'Backrooms';
  scene.add(world);

  // ---------- chão ----------
  // carpete.png: 1 repetição a cada 2 m (PlaneGeometry: UV de 0 a 1 no chão inteiro × repeat 24)
  const carpet = carpetTexture();
  carpet.repeat.set(W / 2, D / 2);
  const floor = new THREE.Mesh(
    new THREE.PlaneGeometry(W, D),
    new THREE.MeshStandardMaterial({ map: carpet, bumpMap: texture('carpete', { cor: false, repeat: [W / 2, D / 2] }), bumpScale: 2, roughness: 1 }),
  );
  floor.name = 'Chão';
  floor.rotation.x = -Math.PI / 2;
  floor.receiveShadow = true;
  world.add(floor);

  // ---------- teto ----------
  // forro_teto.png: uma placa de forro de 0,6 m por repetição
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

  // papel_parede.png: 1 repetição a cada 1,5 m. Cada face da caixa (3 × 3 m) tem UV de 0 a 1, então repeat = 2 × 2
  const wallTex = wallpaperTexture();
  wallTex.repeat.set(CELL / 1.5, WALL_H / 1.5);
  const walls = new THREE.InstancedMesh(
    new THREE.BoxGeometry(CELL, WALL_H, CELL),
    new THREE.MeshStandardMaterial({ map: wallTex, bumpMap: texture('papel_parede', { cor: false, repeat: [CELL / 1.5, WALL_H / 1.5] }), bumpScale: 0.6, roughness: 0.9 }),
    wallCells.length,
  );
  walls.name = 'Paredes';
  const boards = new THREE.InstancedMesh(
    new THREE.BoxGeometry(CELL + 0.03, 0.12, CELL + 0.03),
    new THREE.MeshStandardMaterial({ color: 0x6b5a2c, roughness: 0.7 }),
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
  const white = new THREE.Color(0xfffbe6), dead = new THREE.Color(0x3a3830);
  panelCells.forEach(({ col, row }, i) => {
    const c = cellCenter(col, row);
    panels.setMatrixAt(i, m.makeTranslation(c.x, WALL_H - 0.02, c.z));
    panels.setColorAt(i, white);
    panelIndex.set(`${col},${row}`, i);
  });
  world.add(panels);

  // ---------- luzes pontuais do teto (Fonte de Luz 2 — estáticas) ----------
  const lights = [];
  let lightsOn = true;
  for (const [col, row] of LIGHT_CELLS) {
    const key = `${col},${row}`;
    const p = cellCenter(col, row, WALL_H - 0.25);
    const light = new THREE.PointLight(0xfff0c8, 10, 12, 2);
    light.position.copy(p);
    world.add(light);
    const idx = panelIndex.get(key);
    if (idx !== undefined) panels.setColorAt(idx, white);
    lights.push({ light, idx });
  }
  panels.instanceColor.needsUpdate = true;

  // Liga/desliga as luzes do teto (tecla L)
  function setLights(on) {
    lightsOn = on;
    for (let i = 0; i < panelCells.length; i++) {
      panels.setColorAt(i, on ? white : dead);
    }
    for (const L of lights) {
      L.light.visible = on;
    }
    panels.instanceColor.needsUpdate = true;
  }

  // ---------- pilares e obstáculos ----------
  const pillarTex = wallpaperTexture();
  pillarTex.repeat.set(0.7 / 1.5, WALL_H / 1.5);
  const pillarMat = new THREE.MeshStandardMaterial({ map: pillarTex, roughness: 0.9 });
  const pillarGeo = new THREE.BoxGeometry(0.7, WALL_H, 0.7);
  let chairCount = 0;

  for (const { ch, col, row } of openCells) {
    const c = cellCenter(col, row);
    let obj = null, h = Infinity;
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
      const fallen = chairCount++ === 0;
      obj = createOfficeChair({ fallen });
      if (fallen) h = 0.55;                       // tombada: baixa o bastante para pular
      obj.position.set(c.x + (r() - 0.5) * 1.2, 0, c.z + (r() - 0.5) * 1.2);
      obj.rotation.y = r() * Math.PI * 2;
    } else if (ch === 'x') {
      obj = createBoxStack();
      obj.position.set(c.x - 0.6, 0, c.z - 0.6);
      obj.rotation.y = r() * Math.PI;
    } else if (ch === 'w') {
      obj = createWetSign();
      h = 0.62;
      obj.position.set(c.x - 0.5, 0, c.z + 0.4);
      obj.rotation.y = r() * Math.PI;
    }
    if (obj) {
      world.add(obj);
      obj.updateMatrixWorld(true);
      addFromObject(obj, ch === 'w' ? 0.05 : 0, h);
      props.push(obj);
    }
  }

  // ---------- itens coletáveis: uma garrafa de água de amêndoa em cada célula 'I' ----------
  const items = [];
  forEachCell((ch, col, row) => {
    if (ch !== 'I') return;
    const it = createAlmondWater();
    it.position.copy(cellCenter(col, row));
    it.userData.cell = { col, row };
    world.add(it);
    items.push(it);
  });
  const item = items[0];                          // a primeira garrafa é a usada no painel UV

  // posições especiais da planta (P, D, B, E) e listas de células (b = pilhas)
  const markers = {}, cells = { b: [], E: [] };
  forEachCell((ch, col, row) => {
    if ('PDBE'.includes(ch)) markers[ch] = cellCenter(col, row);
    if (cells[ch]) cells[ch].push({ col, row, pos: cellCenter(col, row) });
  });

  return {
    world, colliders, occluders, props, item, items, markers, cells, addBox,
    setLights,
    get lightsOn() { return lightsOn; },
    size: { W, D },
    update: () => {},
    addFromObject,
  };
}
