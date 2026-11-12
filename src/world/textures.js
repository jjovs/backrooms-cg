// Texturas do jogo (Entrega 4): todas são arquivos PNG em assets/textures/, carregados com THREE.TextureLoader.
import * as THREE from 'three';
import { TEXTURE_URLS } from '../textures/texture_assets.js';

// Gerador pseudoaleatório com semente (mulberry32): mesma semente => mesmo sorteio (posição dos objetos).
export function rng(seed) {
  return function () {
    seed |= 0; seed = (seed + 0x6d2b79f5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

// O LoadingManager avisa quando todas as imagens terminaram de carregar (usado no HUD e nas capturas).
export const loadingManager = new THREE.LoadingManager();
export const texturesReady = new Promise((resolve) => { loadingManager.onLoad = resolve; });
const loader = new THREE.TextureLoader(loadingManager);
const base = new Map();
const aguardando = new Map();   // Source -> texturas que usam essa imagem e esperam o fim do carregamento

// Marca a textura para envio à GPU quando (ou se já) a imagem estiver pronta
function quandoCarregar(t) {
  const img = t.source.data;
  if (img && (img.complete ?? true) && img.width) { t.needsUpdate = true; return; }
  if (!aguardando.has(t.source)) aguardando.set(t.source, new Set());
  aguardando.get(t.source).add(t);
}

// Retorna uma textura do arquivo `nome`. Cada chamada devolve um clone que compartilha a mesma imagem
// (a GPU recebe a imagem uma vez só), mas com a sua própria repetição (repeat) e deslocamento (offset).
export function texture(nome, { repeat = [1, 1], cor = true, wrap = true } = {}) {
  if (!base.has(nome)) {
    const url = TEXTURE_URLS[nome];
    if (!url) throw new Error(`Textura desconhecida: ${nome}`);
    const t = loader.load(url, (carregada) => {
      for (const c of aguardando.get(carregada.source) ?? []) c.needsUpdate = true;
      aguardando.delete(carregada.source);
    });
    t.name = nome;
    t.anisotropy = 8;                                   // nitidez em superfícies vistas de lado (chão, paredes)
    base.set(nome, t);
  }
  // Texture nova apontando para a MESMA Source (imagem) da textura base: quando a imagem termina de
  // carregar, a versão da Source sobe e todas as texturas que a usam são enviadas à GPU (uma vez só).
  const t = new THREE.Texture();
  t.source = base.get(nome).source;
  t.anisotropy = 8;
  t.name = nome;
  t.colorSpace = cor ? THREE.SRGBColorSpace : THREE.NoColorSpace;
  t.wrapS = t.wrapT = wrap ? THREE.RepeatWrapping : THREE.ClampToEdgeWrapping;
  t.repeat.set(repeat[0], repeat[1]);
  quandoCarregar(t);
  return t;
}

// Cópia de uma textura (mesma imagem, repetição própria). Diferente de Texture.clone(), não marca a
// imagem para reenvio à GPU antes de ela terminar de carregar.
export function copiarTextura(orig) {
  const t = new THREE.Texture();
  t.source = orig.source;
  for (const k of ['name', 'anisotropy', 'colorSpace', 'wrapS', 'wrapT', 'flipY']) t[k] = orig[k];
  t.repeat.copy(orig.repeat);
  t.offset.copy(orig.offset);
  quandoCarregar(t);
  return t;
}

// Atalhos usados pelo cenário e pelos objetos
export const wallpaperTexture = () => texture('papel_parede');
export const carpetTexture = () => texture('carpete');
export const ceilingTexture = () => texture('forro_teto');
export const cardboardTexture = () => texture('papelao', { wrap: false });
export const wetSignTexture = () => texture('placa_piso_molhado', { wrap: false });
export function bottleLabelTexture() {
  const t = texture('rotulo_agua');
  t.wrapT = THREE.ClampToEdgeWrapping;
  return t;
}
export const glowTexture = () => texture('brilho', { wrap: false });
