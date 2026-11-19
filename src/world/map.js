// Planta do nível. Cada caractere = uma célula de CELL x CELL metros.
//  #  parede            .  chão livre        P  início do jogador
//  D  Cachorro (nasce)   B  Espreitador (chefe final: aparece no 4º sorvete)   I  sorvete de pistache
//  C  pilar              o  cadeira de escritório
//  x  pilha de caixas    w  placa "piso molhado"
//  b  pilha (recarrega a lanterna)            E  porta de saída (Entrega 5)
//  I  aparece 5 vezes: são os 5 sorvetes que o jogador precisa coletar
import * as THREE from 'three';

export const CELL = 3;        // metros por célula
export const WALL_H = 3;      // pé-direito (altura do teto)

export const MAP = [
  '################',
  '#P...#....x..I.#',
  '#.##.#.##.##.#.#',
  '#.#..ob.#.....w#',
  '#.#.#####.####.#',
  '#...#...D.#....#',
  '##.##.###.#.####',
  '#.....#I..#...I#',
  '#.###.#####.##.#',
  '#b#.....#......#',
  '#.#.C..C#.C..C.#',
  '#.x..I..#......#',
  '###.#.###...B..#',
  '#...#....I.C..C#',
  '#b..#.w.......E#',
  '################',
];

export const COLS = MAP[0].length;
export const ROWS = MAP.length;

// Centro da célula (col, row) em coordenadas de mundo. O mapa fica centrado na origem.
export function cellCenter(col, row, y = 0) {
  return new THREE.Vector3(
    (col + 0.5) * CELL - (COLS * CELL) / 2,
    y,
    (row + 0.5) * CELL - (ROWS * CELL) / 2,
  );
}

export function forEachCell(fn) {
  for (let row = 0; row < ROWS; row++) {
    for (let col = 0; col < COLS; col++) fn(MAP[row][col], col, row);
  }
}

export function findCell(ch) {
  for (let row = 0; row < ROWS; row++) {
    const col = MAP[row].indexOf(ch);
    if (col >= 0) return { col, row };
  }
  return null;
}
