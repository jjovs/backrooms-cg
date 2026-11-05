// Ponto de entrada: renderizador, cena, luzes, personagens, modos de câmera e HUD.
import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { buildWorld } from './world/backrooms.js';
import { WALL_H, COLS } from './world/map.js';
import { createStalker } from './characters/stalker.js';
import { createDog } from './characters/dog.js';
import { DOG_GLB } from './characters/dog_asset.js';
import { Chaser } from './chaser.js';
import { createMannequin } from './characters/mannequin.js';
import { Player } from './player.js';
import { Hum } from './audio.js';

// ---------------- renderizador ----------------
const renderer = new THREE.WebGLRenderer({ antialias: true });
renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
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
scene.fog = new THREE.FogExp2(FOG, 0.05);

// ---------------- câmeras e projeção perspectiva (Entrega 3) ----------------
// A matriz de Projeção Perspectiva (camera.projectionMatrix) é definida pelo PerspectiveCamera
// usando FOV de 70°, proporção da tela (aspect) e planos de recorte near (0.05) e far (120).
// Câmera 1: visão em primeira pessoa (olhos do jogador)
const camera = new THREE.PerspectiveCamera(70, innerWidth / innerHeight, 0.05, 120);
scene.add(camera);   // a câmera entra na cena para "carregar" a lanterna

// Câmera 2: visão externa alta acompanhando o corredor (alternada na tecla C)
const cam2 = new THREE.PerspectiveCamera(70, innerWidth / innerHeight, 0.05, 120);
scene.add(cam2);
let usarCam2 = false;

// ---------------- fontes de luz (Entrega 3) ----------------
// Luz ambiente fraca para a cena não ficar 100% preta quando desligar as luzes principais
const hemiLight = new THREE.HemisphereLight(0xfff0c0, 0x4a3c18, 0.35);
scene.add(hemiLight);

// Fonte de Luz 1 (Tecla F): lanterna presa à câmera (SpotLight direcional com sombra)
const flashlight = new THREE.SpotLight(0xfff6e0, 30, 22, 0.48, 0.55, 1.6);
flashlight.position.set(0.15, -0.12, 0);
flashlight.target.position.set(0.05, -0.08, -1);
flashlight.castShadow = true;
flashlight.shadow.mapSize.set(1024, 1024);
flashlight.shadow.camera.near = 0.1;
flashlight.shadow.camera.far = 22;
flashlight.shadow.bias = -0.0005;
camera.add(flashlight, flashlight.target);

// Fonte de Luz 2 (Tecla L): luminárias fluorescentes do teto (PointLights criadas no buildWorld)
// ---------------- nível e personagens ----------------
const level = buildWorld(scene);

// inimigo final: Espreitador, parado no salão do canto do mapa
const stalker = createStalker();
stalker.position.copy(level.markers.B);
stalker.rotation.y = Math.PI;                 // olhando para norte (-Z), entrada do salão
scene.add(stalker);
{
  const p = stalker.position, half = 0.35;     // o Espreitador bloqueia o jogador
  level.colliders.push({ minX: p.x - half, maxX: p.x + half, minZ: p.z - half, maxZ: p.z + half });
}

// inimigo perseguidor: Cachorro (modelo .glb do grupo), acorda quando o jogador chega perto
const dog = await createDog(DOG_GLB);
dog.position.copy(level.markers.D);
dog.rotation.y = -Math.PI / 2;                // olhando para oeste (-X), de frente pro corredor
scene.add(dog);
const chaser = new Chaser(dog, { speed: 2.3, wakeDistance: 14, catchDistance: 1.1 });

const mannequin = createMannequin();
mannequin.visible = false;
scene.add(mannequin);

// Corpo do jogador para aparecer quando estiver na Câmera 2
const playerBody = createMannequin({ showLabel: false });
playerBody.visible = false;
scene.add(playerBody);

// Aplica o Modelo de Iluminação de Phong (MeshPhongMaterial: ambiente + difusa + especular)
scene.traverse((obj) => {
  if (!obj.isMesh || !obj.material || obj.material.isMeshBasicMaterial) return;
  const old = obj.material;
  obj.material = new THREE.MeshPhongMaterial({
    color: old.color,
    map: old.map,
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

// ---------------- jogador ----------------
const player = new Player(camera, renderer.domElement, level.colliders);

// Cálculo explícito da matriz MVP (Model * View * Projection) usada para projetar o 3D no 2D
const matMVP = new THREE.Matrix4();
function calcularMVP(obj, camAtiva) {
  // Model = obj.matrixWorld | View = camAtiva.matrixWorldInverse | Projection = camAtiva.projectionMatrix
  matMVP.multiplyMatrices(camAtiva.projectionMatrix, camAtiva.matrixWorldInverse);
  matMVP.multiply(obj.matrixWorld);
  return matMVP;
}

// Caixa delimitadora só das malhas visíveis do modelo (ignora eixos, sprites e luzes)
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
  for (const obj of [stalker, dog, level.item, ...level.props]) {
    const ax = new THREE.AxesHelper(1);
    ax.position.y = 0.02;
    obj.add(ax);
    helpers.list.push(ax);
  }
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

// ---------------- modo inspeção (OrbitControls) ----------------
const orbit = new OrbitControls(camera, renderer.domElement);
orbit.enabled = false;
orbit.enableDamping = true;
orbit.minDistance = 0.3;
orbit.maxDistance = 14;

// o OrbitControls reorienta a câmera ao ser criado, então o spawn vem depois dele
player.spawn(level.markers.P, Math.PI);       // começa olhando para o sul (+Z)

const inspectables = [
  { obj: dog, name: 'Cachorro', role: 'Inimigo perseguidor', manq: new THREE.Vector3(0.6, 0, -1.6), view: new THREE.Vector3(0.9, 0.25, 1) },
  { obj: stalker, name: 'Espreitador', role: 'Inimigo final', manq: new THREE.Vector3(-0.9, 0, 0.35), view: new THREE.Vector3(0.45, 0.1, 1) },
  { obj: level.item, name: 'Água de amêndoa', role: 'Item coletável', manq: new THREE.Vector3(-1.1, 0, -0.8), view: new THREE.Vector3(0.6, 0.35, 1) },
];
let selected = 0;
const selBoxData = new THREE.Box3();
const selBox = new THREE.Box3Helper(selBoxData, 0x7dffb0);
selBox.visible = false;
scene.add(selBox);

const box3 = new THREE.Box3(), center = new THREE.Vector3(), size = new THREE.Vector3();

function focus(i) {
  selected = i;
  const s = inspectables[i];
  measure(s.obj, box3);
  box3.getCenter(center);
  box3.getSize(size);
  orbit.target.copy(center);
  const dist = Math.max(size.x, size.y, size.z) * 1.1 + 0.8;
  const dir = s.view.clone().normalize().applyQuaternion(s.obj.quaternion);
  camera.position.copy(center).addScaledVector(dir, dist);
  clampInspectCamera();
  orbit.update();

  mannequin.position.copy(s.obj.localToWorld(s.manq.clone()));
  mannequin.position.y = 0;
  mannequin.rotation.y = s.obj.rotation.y;
  mannequin.visible = true;
  selBox.visible = true;
  updateInspectPanel();
}

// Impede que a câmera orbital atravesse paredes/pilares/teto (raycast alvo → câmera)
const ray = new THREE.Raycaster(), rayDir = new THREE.Vector3();
function clampInspectCamera() {
  rayDir.subVectors(camera.position, orbit.target);
  const dist = rayDir.length();
  rayDir.normalize();
  ray.set(orbit.target, rayDir);
  ray.far = dist;
  const hit = ray.intersectObjects(level.occluders, false)[0];
  if (hit) camera.position.copy(orbit.target).addScaledVector(rayDir, Math.max(0.3, hit.distance - 0.25));
  camera.position.y = THREE.MathUtils.clamp(camera.position.y, 0.15, WALL_H - 0.12);
}

// Posiciona a Câmera 2 atrás e acima do jogador (alterando a matriz View com lookAt)
const cam2Alvo = new THREE.Vector3(), dirOlhar = new THREE.Vector3();
function atualizarCam2() {
  camera.getWorldDirection(dirOlhar);
  dirOlhar.y = 0;
  dirOlhar.normalize();

  playerBody.position.set(player.position.x, 0, player.position.z);
  playerBody.rotation.y = Math.atan2(dirOlhar.x, dirOlhar.z);
  playerBody.visible = mode === 'play' && usarCam2;

  cam2Alvo.set(player.position.x, 1.35, player.position.z);
  cam2.position.set(
    player.position.x - dirOlhar.x * 2.4,
    2.45,
    player.position.z - dirOlhar.z * 2.4,
  );

  // Evita que a Câmera 2 fique atrás de uma parede
  rayDir.subVectors(cam2.position, cam2Alvo);
  const dist = rayDir.length();
  rayDir.normalize();
  ray.set(cam2Alvo, rayDir);
  ray.far = dist;
  const hit = ray.intersectObjects(level.occluders, false)[0];
  if (hit) cam2.position.copy(cam2Alvo).addScaledVector(rayDir, Math.max(0.4, hit.distance - 0.2));

  cam2.lookAt(cam2Alvo); // Atualiza a matriz View (cam2.matrixWorldInverse)
}

// ---------------- modos ----------------
let mode = 'menu';
const savedView = { pos: new THREE.Vector3(), quat: new THREE.Quaternion() };
const hum = new Hum();
const $ = (id) => document.getElementById(id);

function enterPlay() {
  hum.start();
  if (mode === 'inspect') {
    camera.position.copy(savedView.pos);
    camera.quaternion.copy(savedView.quat);
  }
  orbit.enabled = false;
  mannequin.visible = selBox.visible = false;
  player.controls.lock();
}

function enterInspect(i = selected) {
  if (mode !== 'inspect') {
    savedView.pos.copy(camera.position);
    savedView.quat.copy(camera.quaternion);
  }
  mode = 'inspect';
  if (player.locked) player.controls.unlock();
  orbit.enabled = true;
  playerBody.visible = false;
  document.body.dataset.mode = 'inspect';
  focus(i);
}

player.controls.addEventListener('lock', () => {
  mode = 'play';
  document.body.dataset.mode = 'play';
});
player.controls.addEventListener('unlock', () => {
  if (mode === 'play') {
    mode = 'menu';
    document.body.dataset.mode = 'menu';
    $('play-btn').textContent = 'Continuar';
  }
});

// Plano B: se o navegador recusar travar o mouse, joga com "clicar e arrastar" para olhar
document.addEventListener('pointerlockerror', () => {
  mode = 'play';
  document.body.dataset.mode = 'play';
  dragLook = true;
});
let dragLook = false;
const euler = new THREE.Euler(0, 0, 0, 'YXZ');
renderer.domElement.addEventListener('pointermove', (e) => {
  if (!dragLook || mode !== 'play' || !(e.buttons & 1)) return;
  euler.setFromQuaternion(camera.quaternion);
  euler.y -= e.movementX * 0.003;
  euler.x = THREE.MathUtils.clamp(euler.x - e.movementY * 0.003, -1.5, 1.5);
  camera.quaternion.setFromEuler(euler);
});
addEventListener('keydown', (e) => {
  if (dragLook && mode === 'play' && e.code === 'Escape') {
    mode = 'menu';
    document.body.dataset.mode = 'menu';
    $('play-btn').textContent = 'Continuar';
  }
});

$('play-btn').addEventListener('click', enterPlay);
$('inspect-btn').addEventListener('click', () => { hum.start(); enterInspect(0); });

addEventListener('keydown', (e) => {
  if (e.repeat) return;
  switch (e.code) {
    case 'KeyV': mode === 'inspect' ? enterPlay() : enterInspect(); break;
    case 'Digit1': case 'Digit2': case 'Digit3': enterInspect(+e.code.slice(-1) - 1); break;
    case 'KeyC': if (mode === 'play') usarCam2 = !usarCam2; break;
    case 'KeyF': flashlight.visible = !flashlight.visible; break;
    case 'KeyL': level.setLights(!level.lightsOn); break;
    case 'KeyH': setHelpers(!helpers.on); break;
    case 'KeyM': hum.toggle(); break;
    case 'KeyP': saveScreenshot(); break;
    case 'Escape': if (mode === 'inspect') { mode = 'menu'; orbit.enabled = false; document.body.dataset.mode = 'menu'; camera.position.copy(savedView.pos); camera.quaternion.copy(savedView.quat); mannequin.visible = selBox.visible = false; } break;
  }
});

function saveScreenshot() {
  const camAtiva = (mode === 'play' && usarCam2) ? cam2 : camera;
  renderer.render(scene, camAtiva);
  renderer.domElement.toBlob((blob) => {
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = `backrooms_${new Date().toISOString().replace(/[:.]/g, '-')}.png`;
    a.click();
    URL.revokeObjectURL(a.href);
  });
}

// ---------------- HUD ----------------
const deg = (r) => Math.round(THREE.MathUtils.radToDeg(r));
const f2 = (v) => v.toFixed(2).replace('.', ',');
function updateInspectPanel() {
  const s = inspectables[selected];
  const o = s.obj;
  measure(o, box3).getSize(size);
  $('inspect-panel').innerHTML = `
    <div class="tag">${selected + 1}/3 · ${s.role}</div>
    <h2>${s.name}</h2>
    <table>
      <tr><th>Posição</th><td>(${f2(o.position.x)}, ${f2(o.position.y)}, ${f2(o.position.z)}) m</td></tr>
      <tr><th>Rotação</th><td>(${deg(o.rotation.x)}°, ${deg(o.rotation.y)}°, ${deg(o.rotation.z)}°)</td></tr>
      <tr><th>Escala</th><td>(${f2(o.scale.x)}, ${f2(o.scale.y)}, ${f2(o.scale.z)})</td></tr>
      <tr><th>Altura</th><td>${f2(size.y)} m</td></tr>
      <tr><th>Largura × prof.</th><td>${f2(size.x)} × ${f2(size.z)} m</td></tr>
      <tr><th>Pé-direito</th><td>${f2(WALL_H)} m</td></tr>
    </table>
    <p class="hint">Manequim cinza = jogador (1,75 m) para comparar a escala.</p>`;
}

let hudTimer = 0, frames = 0;
function updateHud(dt) {
  frames++;
  hudTimer += dt;
  if (hudTimer < 0.25) return;
  const fps = Math.round(frames / hudTimer);
  frames = 0; hudTimer = 0;
  const camAtiva = (mode === 'play' && usarCam2) ? cam2 : camera;
  const p = camAtiva.position;
  const nomeCam = usarCam2 ? 'Câmera 2 (Externa)' : 'Câmera 1 (1ª Pessoa)';
  $('stats').textContent = `${fps} FPS · ${nomeCam} (${f2(p.x)}, ${f2(p.y)}, ${f2(p.z)}) · Lanterna [F]: ${flashlight.visible ? 'ON' : 'OFF'} · Luzes Teto [L]: ${level.lightsOn ? 'ON' : 'OFF'}`;
  $('rec').textContent = usarCam2 ? 'REC · CAM 02' : 'REC · CAM 01';
  if (mode === 'inspect') updateInspectPanel();
}

// vinheta vermelha quando o Cachorro está perto
const tmpV = new THREE.Vector3();
function updateDread() {
  const d = tmpV.copy(dog.position).setY(camera.position.y).distanceTo(camera.position);
  const k = mode === 'play' ? THREE.MathUtils.clamp(1 - (d - 2) / 5, 0, 1) : 0;
  document.body.style.setProperty('--dread', k.toFixed(3));
}

// quando o cachorro alcança o jogador: tela vermelha, todo mundo volta ao início
function caught() {
  const el = $('caught');
  el.classList.remove('show');
  void el.offsetWidth;                           // reinicia a animação CSS
  el.classList.add('show');
  player.spawn(level.markers.P, Math.PI);
  player.velocity.set(0, 0, 0);
  chaser.reset();
}

// ---------------- loop ----------------
function frame(dt, t) {
  if (mode === 'play') player.update(dt);
  if (mode === 'inspect') { orbit.update(dt); clampInspectCamera(); }

  if (mode === 'play' && chaser.update(dt, camera.position)) caught();
  level.update(t);
  atualizarCam2();
  stalker.userData.update(t, dt, camera.position);
  dog.userData.update(t, dt, camera.position, mode === 'play' ? chaser.currentSpeed : 0);
  if (helpers.on) helpers.boxes.forEach((b) => measure(b.obj, b.box));
  if (selBox.visible) measure(inspectables[selected].obj, selBoxData);

  const camAtiva = (mode === 'play' && usarCam2) ? cam2 : camera;
  calcularMVP(dog, camAtiva);

  updateDread();
  updateHud(dt);
  renderer.render(scene, camAtiva);
}

const timer = new THREE.Timer();
renderer.setAnimationLoop((now) => {
  timer.update(now);
  frame(Math.min(timer.getDelta(), 0.05), timer.getElapsed());
});

// Passo manual de tempo fixo (usado para gravar o vídeo quadro a quadro)
let manualTime = 0;
function step(dt) {
  renderer.setAnimationLoop(null);
  manualTime += dt;
  frame(dt, manualTime);
}

addEventListener('resize', () => {
  camera.aspect = innerWidth / innerHeight;
  camera.updateProjectionMatrix();
  cam2.aspect = innerWidth / innerHeight;
  cam2.updateProjectionMatrix();
  renderer.setSize(innerWidth, innerHeight);
});

// acesso pelo console do navegador (útil para depurar e para gerar as capturas)
window.app = { THREE, measure, scene, camera, cam2, calcularMVP, renderer, player, level, stalker, dog, chaser, mannequin, setMode: (m) => { mode = m; document.body.dataset.mode = m; }, flashlight, orbit, focus, enterInspect, setHelpers, step };
