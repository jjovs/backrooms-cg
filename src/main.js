// Ponto de entrada (Entrega 5 — Jogabilidade, interação e pontuação):
// o jogo completo. O jogador anda em 1ª pessoa (ou com a câmera externa), coleta 5 sorvetes de
// pistache e pilhas, foge do Cachorro e do chefe final, o Espreitador, que surge no 4º sorvete (ou os
// atordoa com o flash da lanterna) e escapa pela porta de SAÍDA. Pontuação, vidas, bateria e fôlego aparecem no HUD.
// Mantém as 2 câmeras e as 2 fontes de luz da Entrega 3 e as texturas da Entrega 4.
import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { buildWorld } from './world/backrooms.js';
import { WALL_H, COLS, cellCenter } from './world/map.js';
import { createStalker } from './characters/stalker.js';
import { createDog } from './characters/dog.js';
import { DOG_GLB } from './characters/dog_asset.js';
import { createMannequin } from './characters/mannequin.js';
import { texturesReady } from './world/textures.js';
import { criarModosDeTextura } from './textures/uv.js';
import { criarPainelUV } from './textures/uvPanel.js';
import { Player } from './player.js';
import { bfs, cellOf } from './chaser.js';
import { Hum } from './audio.js';
import { createGame, PONTOS } from './game/game.js';
import { createHud } from './game/hud.js';
import { Sfx } from './game/sfx.js';

// ---------------- renderizador ----------------
// Desempenho (Entrega 5): resolução de no máximo 1 pixel por pixel de tela (em telas de alta densidade
// isso já corta até 4× o trabalho) e resolução dinâmica: se o FPS cair abaixo de ~50, a resolução
// interna desce em degraus até 60%; quando sobra folga, ela volta a subir.
// Modo apresentação: sem antialias (o MSAA pesa muito em placa de vídeo integrada).
const renderer = new THREE.WebGLRenderer({ antialias: false, powerPreference: 'high-performance' });
const RES_MAX = Math.min(devicePixelRatio, 1);
let resEscala = 0.85;
renderer.setPixelRatio(RES_MAX * resEscala);
renderer.setSize(innerWidth, innerHeight);
renderer.outputColorSpace = THREE.SRGBColorSpace;
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.15;
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFShadowMap;
document.getElementById('app').appendChild(renderer.domElement);

// ---------------- cena ----------------
const scene = new THREE.Scene();
const FOG = 0x2e2612;
scene.background = new THREE.Color(FOG);
scene.fog = new THREE.FogExp2(FOG, 0.045);

// ---------------- câmeras (Entrega 3) ----------------
// Câmera 1: 1ª pessoa, nos olhos do jogador (1,65 m). É ela que o mouse gira.
const camera = new THREE.PerspectiveCamera(70, innerWidth / innerHeight, 0.05, 120);
scene.add(camera);
// Câmera 2: câmera externa que acompanha o jogador por trás e por cima (3ª pessoa)
const cam2 = new THREE.PerspectiveCamera(70, innerWidth / innerHeight, 0.05, 120);
scene.add(cam2);
let usarCam2 = false;

// ---------------- 2 fontes de luz (Entrega 3) ----------------
const hemiLight = new THREE.HemisphereLight(0xfff0c0, 0x4a3c18, 0.25);
scene.add(hemiLight);
// Fonte de Luz 1 (F): lanterna do jogador. Na Entrega 5 ela tem bateria e dispara o flash (Q / botão direito).
const flashlight = new THREE.SpotLight(0xfff6e0, 32, 22, 0.5, 0.55, 1.5);
flashlight.position.set(0.15, -0.15, 0);
flashlight.target.position.set(0, -0.1, -1);
flashlight.castShadow = true;
flashlight.shadow.mapSize.set(512, 512);
flashlight.shadow.camera.near = 0.1;
flashlight.shadow.camera.far = 22;
flashlight.shadow.bias = -0.0005;
camera.add(flashlight, flashlight.target);
// Fonte de Luz 2 (L): luminárias do teto (PointLights criadas no buildWorld)

// ---------------- nível e personagens ----------------
const level = buildWorld(scene);

// avatar do jogador (aparece na câmera externa)
const playerBody = createMannequin({ showLabel: false });
playerBody.visible = false;
scene.add(playerBody);

const dog = await createDog(DOG_GLB);
dog.position.copy(level.markers.D);
dog.rotation.y = -Math.PI / 2;              // olhando para oeste, de frente para o corredor
scene.add(dog);

const stalker = createStalker();
stalker.position.copy(level.markers.B);
stalker.rotation.y = Math.PI;               // olhando para a entrada do salão (norte)
scene.add(stalker);

// ---------------- jogador e regras ----------------
const player = new Player(camera, renderer.domElement, level.colliders);
const hud = createHud();
const sfx = new Sfx();
const game = createGame({ scene, camera, player, level, dog, stalker, flashlight, hud, sfx });

// Modelo de Iluminação de Phong (MeshPhongMaterial: ambiente + difusa + especular) — Entrega 3
scene.traverse((obj) => {
  if (!obj.isMesh || !obj.material || obj.material.isMeshBasicMaterial) return;
  const old = obj.material;
  obj.material = new THREE.MeshPhongMaterial({
    color: old.color,
    map: old.map,
    bumpMap: old.bumpMap,
    bumpScale: old.bumpScale ?? 1,
    emissive: old.emissive || new THREE.Color(0x000000),
    emissiveIntensity: old.emissiveIntensity ?? 1,
    specular: new THREE.Color(0x444444),
    shininess: 30,
    transparent: old.transparent,
    opacity: old.opacity,
    side: old.side,
    vertexColors: old.vertexColors,
  });
});

// Compila os shaders de tudo antes de começar (inclusive do chefe, que fica escondido até o 4º sorvete),
// para não travar o jogo na hora em que ele aparece
stalker.visible = true;
renderer.compile(scene, camera);
stalker.visible = false;

// ---------------- texturas e coordenadas UV (Entrega 4) ----------------
const modosTextura = criarModosDeTextura(scene);
const painelUV = criarPainelUV(document.body, [
  { nome: 'Cachorro · corpo', mesh: dog.getObjectByName('Dog_Body'), geometria: 'malha do Blender (.glb), 2.600 triângulos', mapeamento: 'projeção cúbica (box mapping) gerada no código; 1 repetição = 0,3 m' },
  { nome: 'Espreitador · tronco', mesh: stalker.getObjectByName('Tronco'), geometria: 'LatheGeometry (revolução de um perfil)', mapeamento: 'u = ângulo da volta, v = posição ao longo do perfil' },
  { nome: 'Espreitador · crânio', mesh: stalker.getObjectByName('Crânio'), geometria: 'SphereGeometry esticada (0,85 × 1,3 × 1)', mapeamento: 'esférico: u = longitude, v = latitude' },
  { nome: 'Espreitador · crachá', mesh: stalker.getObjectByName('Crachá'), geometria: 'BoxGeometry fina', mapeamento: 'cada face recebe a imagem inteira (0 a 1)' },
  { nome: 'Paredes', mesh: level.world.getObjectByName('Paredes'), geometria: 'BoxGeometry 3 × 3 × 3 m (instanciada)', mapeamento: 'cada face 0 a 1 × repeat 2 = 1 repetição a cada 1,5 m' },
  { nome: 'Sorvete · casquinha', mesh: level.item.getObjectByName('Casquinha'), geometria: 'ConeGeometry aberto', mapeamento: 'cônico: u = volta, v = altura; 1 losango do waffle a cada 7 cm' },
  { nome: 'Sorvete · bola de pistache', mesh: level.item.getObjectByName('Bola de sorvete'), geometria: 'SphereGeometry achatada', mapeamento: 'esférico: u = longitude, v = latitude' },
]);

// Cálculo explícito da matriz MVP (Model * View * Projection) — Entrega 3
const matMVP = new THREE.Matrix4();
function calcularMVP(obj, camAtiva) {
  obj.updateMatrixWorld(true);
  camAtiva.updateMatrixWorld(true);
  matMVP.multiplyMatrices(camAtiva.projectionMatrix, camAtiva.matrixWorldInverse);
  matMVP.multiply(obj.matrixWorld);
  return matMVP;
}

// Caixa delimitadora das malhas visíveis do modelo
const _b = new THREE.Box3();
function measure(obj, target) {
  target.makeEmpty();
  obj.updateWorldMatrix(true, true);
  obj.traverse((o) => {
    if (!o.isMesh) return;
    if (!o.geometry.boundingBox) o.geometry.computeBoundingBox();
    target.union(_b.copy(o.geometry.boundingBox).applyMatrix4(o.matrixWorld));
  });
  return target;
}

// ---------------- helpers de depuração (tecla H) ----------------
const helpers = { on: false, list: [], boxes: [] };
{
  const grid = new THREE.GridHelper(level.size.W, COLS, 0x00e5ff, 0x2a6f78);
  grid.position.y = 0.012;
  const origin = new THREE.AxesHelper(2);
  origin.position.y = 0.02;
  scene.add(grid, origin);
  helpers.list.push(grid, origin);
  for (const obj of [stalker, dog]) {
    const box = new THREE.Box3();
    const bh = new THREE.Box3Helper(box, 0xff3df0);
    scene.add(bh);
    helpers.boxes.push({ obj, box });
    helpers.list.push(bh);
  }
  helpers.list.forEach((h) => (h.visible = false));
}
function setHelpers(on) {
  helpers.on = on;
  helpers.list.forEach((h) => (h.visible = on));
}

// ---------------- câmera orbital livre (tecla V, pausa o jogo) ----------------
const camOrbit = new THREE.PerspectiveCamera(70, innerWidth / innerHeight, 0.05, 120);
const orbit = new OrbitControls(camOrbit, renderer.domElement);
orbit.enabled = false;
orbit.enableDamping = true;
orbit.minDistance = 0.4;
orbit.maxDistance = 12;

const ray = new THREE.Raycaster(), rayDir = new THREE.Vector3();
// afasta a câmera de `from` até `to`, parando antes de paredes e pilares
function clampAgainstWalls(from, to, target) {
  rayDir.subVectors(to, from);
  const dist = rayDir.length();
  rayDir.normalize();
  ray.set(from, rayDir);
  ray.far = dist;
  const hit = ray.intersectObjects(level.occluders, false)[0];
  target.copy(hit ? from.clone().addScaledVector(rayDir, Math.max(0.3, hit.distance - 0.25)) : to);
  target.y = THREE.MathUtils.clamp(target.y, 0.15, WALL_H - 0.12);
}

// Câmera 2 (externa): atrás e acima do jogador, olhando para frente dele
const c2Head = new THREE.Vector3(), c2Want = new THREE.Vector3(), c2Look = new THREE.Vector3(), c2Fwd = new THREE.Vector3();
function updateCam2(dt, snap = false) {
  camera.getWorldDirection(c2Fwd); c2Fwd.y = 0; c2Fwd.normalize();
  const p = player.position;
  c2Head.set(p.x, p.y + 1.6, p.z);
  c2Want.set(p.x - c2Fwd.x * 2.9, p.y + 2.45, p.z - c2Fwd.z * 2.9);
  clampAgainstWalls(c2Head, c2Want, c2Want);
  cam2.position.lerp(c2Want, snap ? 1 : 1 - Math.exp(-dt * 10));
  c2Look.set(p.x + c2Fwd.x * 1.6, p.y + 1.1, p.z + c2Fwd.z * 1.6);
  cam2.lookAt(c2Look);
  // avatar acompanha o jogador
  playerBody.position.copy(p);
  playerBody.rotation.y = player.yaw;
}

// ---------------- modos ----------------
// 'menu' (pausa) · 'play' (jogando) · 'inspect' (câmera livre) · 'fim' (vitória ou derrota)
let mode = 'menu';
const $ = (id) => document.getElementById(id);
const hum = new Hum();
let dragLook = false;
let started = false;

function setMode(m) {
  mode = m;
  document.body.dataset.mode = m;
  orbit.enabled = m === 'inspect';
  playerBody.visible = (m === 'play' || m === 'fim') && usarCam2;
}

function startPlay() {
  if (game.over) game.reset();
  hum.start();
  started = true;
  $('play-btn').textContent = 'Continuar';
  if (dragLook) { setMode('play'); return; }
  try {
    const r = player.controls.domElement.requestPointerLock?.();
    if (r && r.catch) r.catch(() => { dragLook = true; setMode('play'); });
  } catch { dragLook = true; setMode('play'); }
}

function restart() {
  game.reset();
  updateCam2(0, true);
  startPlay();
}

function setCamera(useSecond) {
  usarCam2 = useSecond;
  if (usarCam2) updateCam2(0, true);
  playerBody.visible = (mode === 'play' || mode === 'fim') && usarCam2;
}

player.controls.addEventListener('lock', () => setMode('play'));
player.controls.addEventListener('unlock', () => { if (mode === 'play') setMode('menu'); });
// Plano B: se o navegador recusar travar o mouse, olha com "clicar e arrastar"
document.addEventListener('pointerlockerror', () => { dragLook = true; setMode('play'); });
const euler = new THREE.Euler(0, 0, 0, 'YXZ');
renderer.domElement.addEventListener('pointermove', (e) => {
  if (!dragLook || mode !== 'play' || !(e.buttons & 1)) return;
  euler.setFromQuaternion(camera.quaternion);
  euler.y -= e.movementX * 0.003;
  euler.x = THREE.MathUtils.clamp(euler.x - e.movementY * 0.003, -1.5, 1.5);
  camera.quaternion.setFromEuler(euler);
});
// botão direito do mouse = flash
renderer.domElement.addEventListener('contextmenu', (e) => e.preventDefault());
renderer.domElement.addEventListener('mousedown', (e) => { if (e.button === 2 && mode === 'play') game.flash(); });

$('play-btn').addEventListener('click', startPlay);
$('restart-btn').addEventListener('click', restart);
$('again-btn').addEventListener('click', restart);

addEventListener('keydown', (e) => {
  if (e.code === 'Space' && mode === 'play') e.preventDefault();
  if (e.repeat) return;
  switch (e.code) {
    case 'Space': if (mode === 'play' && !game.over && player.jump()) sfx.pulo(); break;
    case 'KeyE': if (mode === 'play') game.interact(); break;
    case 'KeyQ': if (mode === 'play') game.flash(); break;
    case 'KeyF': game.toggleFlashlight(); break;
    case 'KeyR': if (started) restart(); break;
    case 'KeyC': setCamera(!usarCam2); break;
    case 'Digit1': setCamera(false); break;
    case 'Digit2': setCamera(true); break;
    case 'KeyV':
      if (mode === 'inspect') { setMode('menu'); break; }
      if (player.locked) player.controls.unlock();
      setMode('inspect');
      orbit.target.set(player.position.x, 1.1, player.position.z);
      camOrbit.position.copy(camera.position).add(new THREE.Vector3(1.2, 0.5, 1.2));
      orbit.update();
      break;
    case 'KeyL': level.setLights(!level.lightsOn); break;
    case 'KeyM': hum.toggle(); sfx.on = !sfx.on; break;
    case 'KeyH': setHelpers(!helpers.on); break;
    case 'KeyT': modosTextura.alternarTexturas(); break;
    case 'KeyU': modosTextura.alternarGradeUV(); painelUV.atualizar(); break;
    case 'KeyG': painelUV.proximo(); break;
    case 'KeyP': saveScreenshot(); break;
    case 'KeyK': setSombra(!flashlight.castShadow); sombraAuto = false; break;
    case 'Escape':
      if (dragLook && mode === 'play') setMode('menu');
      else if (mode === 'inspect') setMode('menu');
      break;
  }
});

function getActiveCamera() {
  if (mode === 'inspect') return camOrbit;
  return usarCam2 ? cam2 : camera;
}

function saveScreenshot() {
  renderer.render(scene, getActiveCamera());
  renderer.domElement.toBlob((blob) => {
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = `backrooms_${new Date().toISOString().replace(/[:.]/g, '-')}.png`;
    a.click();
    URL.revokeObjectURL(a.href);
  });
}

// tabela de pontos no menu (vem das regras, para nunca ficar desatualizada)
$('pontos-tabela').innerHTML = [
  ['Sorvete de pistache', `+${PONTOS.sorvete}`], ['Pilha', `+${PONTOS.pilha}`],
  ['Atordoar o Cachorro', `+${PONTOS.atordoarCachorro}`], ['Atordoar o Espreitador', `+${PONTOS.atordoarEspreitador}`],
  ['Perder uma vida', `${PONTOS.perderVida}`], ['Escapar pela SAÍDA', `+${PONTOS.saida}`],
  ['Bônus por vida restante', `+${PONTOS.bonusPorVida}`], ['Bônus de tempo', `+${PONTOS.bonusTempo}/s abaixo de 5:00`],
].map(([a, b]) => `<span>${a}</span><b>${b}</b>`).join('');

// ---------------- HUD técnico (canto superior direito) ----------------
let hudTimer = 0, frames = 0;
const f2 = (v) => v.toFixed(2).replace('.', ',');
function updateStats(dt) {
  frames++;
  hudTimer += dt;
  if (hudTimer < 0.25) return;
  const fps = Math.round(frames / hudTimer);
  frames = 0; hudTimer = 0;
  const p = player.position;
  if (!manual) ajustarResolucao(fps);
  $('stats').textContent = `${fps} FPS · res ${Math.round(resEscala * 100)}%${flashlight.castShadow ? '' : ' · sem sombra'} · ${usarCam2 ? 'Câmera 2 (externa)' : 'Câmera 1 (1ª pessoa)'} · (${f2(p.x)}, ${f2(p.z)})`;
  $('rec').textContent = usarCam2 ? 'REC · CAM 02' : 'REC · CAM 01';
}

// resolução dinâmica: cai rápido quando o FPS despenca, sobe devagar quando há folga
let folga = 0, lento = 0, sombraAuto = true;
const RES_MIN = 0.5;
// K liga/desliga a sombra da lanterna (o three.js recompila os shaders uma vez na troca)
function setSombra(on) { flashlight.castShadow = on; }
function ajustarResolucao(fps) {
  if (mode !== 'play') return;
  let nova = resEscala;
  if (fps < 50 && resEscala > RES_MIN) { nova = Math.max(RES_MIN, resEscala - 0.1); folga = 0; lento = 0; }
  else if (fps >= 58 && resEscala < 1) { if (++folga >= 8) { nova = Math.min(1, resEscala + 0.1); folga = 0; } lento = 0; }
  else { folga = 0; lento = fps < 45 ? lento + 1 : 0; }
  // já na resolução mínima e ainda abaixo de 45 FPS por ~2 s: desliga a sombra da lanterna (K religa)
  if (lento >= 8 && sombraAuto && flashlight.castShadow) { setSombra(false); sombraAuto = false; }
  if (nova !== resEscala) { resEscala = nova; renderer.setPixelRatio(RES_MAX * resEscala); renderer.setSize(innerWidth, innerHeight); }
}

// ---------------- loop ----------------
function frame(dt, t, render = true) {
  const playing = mode === 'play' && !game.over;
  if (playing) player.update(dt);
  game.update(dt, t, playing);
  level.update(dt, mode === 'inspect' ? camOrbit.position : camera.position);   // luzes do teto mais próximas
  if (game.over && mode === 'play' && game.state.endTimer <= 0) {
    setMode('fim');
    if (player.locked) player.controls.unlock();
  }
  if (usarCam2 && mode !== 'inspect') updateCam2(dt);
  if (mode === 'inspect') {
    orbit.update();
    clampAgainstWalls(orbit.target, camOrbit.position, camOrbit.position);
  }
  if (helpers.on) helpers.boxes.forEach((b) => measure(b.obj, b.box));
  updateStats(dt);
  if (render) renderer.render(scene, getActiveCamera());
}

const timer = new THREE.Timer();
renderer.setAnimationLoop((now) => {
  timer.update(now);
  frame(Math.min(timer.getDelta(), 0.05), timer.getElapsed());
});

// Passo manual de tempo fixo (usado para gravar o vídeo quadro a quadro)
let manualTime = 0, manual = false;
function step(dt, render = true) {
  manual = true;
  renderer.setAnimationLoop(null);
  manualTime += dt;
  frame(dt, manualTime, render);
}

addEventListener('resize', () => {
  const aspect = innerWidth / innerHeight;
  for (const c of [camera, cam2, camOrbit]) { c.aspect = aspect; c.updateProjectionMatrix(); }
  renderer.setSize(innerWidth, innerHeight);
});

updateCam2(0, true);
window.app = {
  THREE, scene, camera, cam2, camOrbit, renderer, player, level, stalker, dog, playerBody, flashlight, game, hud, sfx,
  measure, calcularMVP, texturesReady, modosTextura, painelUV, setHelpers, setCamera, setMode, startPlay, restart, step,
  bfs, cellOf, cellCenter, get mode() { return mode; },
};
