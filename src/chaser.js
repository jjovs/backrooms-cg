// IA de perseguição: busca em largura (BFS) na grade do mapa até a célula do jogador
// e movimento suave de centro em centro de célula. Recalcula o caminho a cada 0,25 s.
// Entrega 5: o mesmo perseguidor serve para o Cachorro e o Espreitador, e pode ser atordoado (stun)
// pelo flash da lanterna; enquanto atordoado ele fica parado e não pega o jogador.
import * as THREE from 'three';
import { MAP, COLS, ROWS, CELL } from './world/map.js';

const BLOCKED = new Set(['#', 'C', 'x']);     // paredes, pilares e pilhas de caixas

export function cellOf(p) {
  return {
    col: Math.floor((p.x + (COLS * CELL) / 2) / CELL),
    row: Math.floor((p.z + (ROWS * CELL) / 2) / CELL),
  };
}
const center = (col, row) => new THREE.Vector3(
  (col + 0.5) * CELL - (COLS * CELL) / 2, 0, (row + 0.5) * CELL - (ROWS * CELL) / 2,
);
const free = (c, r) => r >= 0 && r < ROWS && c >= 0 && c < COLS && !BLOCKED.has(MAP[r][c]);

// caminho em células, da origem (exclusive) ao destino (inclusive)
// distância em passos (células) de `from` até todas as células livres alcançáveis
export function distanciasBFS(from) {
  const out = new Map();
  const seen = new Set([from.row * COLS + from.col]);
  const queue = [[from.col, from.row, 0]];
  while (queue.length) {
    const [c, r, d] = queue.shift();
    out.set({ col: c, row: r }, d);
    for (const [dc, dr] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
      const nc = c + dc, nr = r + dr, k = nr * COLS + nc;
      if (!free(nc, nr) || seen.has(k)) continue;
      seen.add(k);
      queue.push([nc, nr, d + 1]);
    }
  }
  return out;
}

export function bfs(from, to) {
  const key = (c, r) => r * COLS + c;
  const prev = new Map([[key(from.col, from.row), -1]]);
  const queue = [[from.col, from.row]];
  while (queue.length) {
    const [c, r] = queue.shift();
    if (c === to.col && r === to.row) break;
    for (const [dc, dr] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
      const nc = c + dc, nr = r + dr;
      if (!free(nc, nr) || prev.has(key(nc, nr))) continue;
      prev.set(key(nc, nr), key(c, r));
      queue.push([nc, nr]);
    }
  }
  const end = key(to.col, to.row);
  if (!prev.has(end)) return [];
  const path = [];
  for (let k = end; k !== key(from.col, from.row); k = prev.get(k)) path.push([k % COLS, Math.floor(k / COLS)]);
  return path.reverse();
}

export class Chaser {
  constructor(obj, { speed = 2.3, wakeDistance = 14, catchDistance = 1.1 } = {}) {
    this.obj = obj;
    this.home = obj.position.clone();
    this.homeYaw = obj.rotation.y;
    this.speed = speed;
    this.wakeDistance = wakeDistance;
    this.catchDistance = catchDistance;
    this.reset();
  }

  reset() {
    this.obj.position.copy(this.home);
    this.obj.rotation.y = this.homeYaw;
    this.awake = false;
    this.path = [];
    this.repath = 0;
    this.currentSpeed = 0;
    this.stunned = 0;            // segundos restantes de atordoamento
  }

  stun(seconds) {
    this.awake = true;
    this.stunned = Math.max(this.stunned, seconds);
    this.currentSpeed = 0;
  }

  // retorna true quando alcança o jogador
  update(dt, playerPos) {
    const pos = this.obj.position;
    const flatDist = Math.hypot(playerPos.x - pos.x, playerPos.z - pos.z);
    if (!this.awake && flatDist < this.wakeDistance) this.awake = true;
    if (!this.awake) { this.currentSpeed = 0; return false; }
    if (this.stunned > 0) { this.stunned -= dt; this.currentSpeed = 0; return false; }
    if (flatDist < this.catchDistance) return true;

    this.repath -= dt;
    if (this.repath <= 0) {
      this.repath = 0.25;
      this.path = bfs(cellOf(pos), cellOf(playerPos));
    }

    // alvo: próximo centro de célula; na mesma célula (ou na vizinha final) vai direto no jogador
    let target;
    if (this.path.length <= 1) target = new THREE.Vector3(playerPos.x, 0, playerPos.z);
    else {
      target = center(...this.path[0]);
      if (Math.hypot(target.x - pos.x, target.z - pos.z) < 0.25) { this.path.shift(); target = center(...this.path[0]); }
    }

    const dx = target.x - pos.x, dz = target.z - pos.z, d = Math.hypot(dx, dz);
    const step = Math.min(d, this.speed * dt);
    if (d > 1e-4) {
      pos.x += (dx / d) * step;
      pos.z += (dz / d) * step;
      const yaw = Math.atan2(dx, dz);                      // o modelo olha para +Z
      let diff = ((yaw - this.obj.rotation.y + Math.PI) % (Math.PI * 2)) - Math.PI;
      if (diff < -Math.PI) diff += Math.PI * 2;
      this.obj.rotation.y += diff * (1 - Math.exp(-dt * 8));
    }
    this.currentSpeed = step / Math.max(dt, 1e-4);
    return false;
  }
}
