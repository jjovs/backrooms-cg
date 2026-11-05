// ============================================================================
// Ponto de entrada principal (Entrega 3):
// Renderizador WebGL2, Pipeline MVP (Model-View-Projection), Múltiplas Câmeras,
// Projeção Perspectiva, Modelo de Iluminação de Phong e Múltiplas Fontes de Luz.
// ============================================================================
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
import { setupSceneMaterials } from './materials.js';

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

// ============================================================================
// 1. PROJEÇÃO PERSPECTIVA E MÚLTIPLAS CÂMERAS (Matrizes Projection e View)
// ============================================================================
// A projeção perspectiva utiliza um frustum piramidal definido por:
//   - fov (Field of View vertical em graus)
//   - aspect (razão largura / altura da tela)
//   - near e far (planos de recorte frontal e traseiro)
// A matriz Projection (P) achata as coordenadas 3D para o espaço de recorte
// homogêneo (Clip Space), onde w_clip = -z_view. Após a divisão perspectiva
// (x_ndc = x_clip / w_clip, y_ndc = y_clip / w_clip), objetos mais distantes
// (maior |z_view|) sofrem encurtamento perspectivo e convergem para o ponto de fuga.

// Câmera 1: Primeira Pessoa (visão subjetiva ao nível dos olhos do jogador: y = 1,65 m)
const camera = new THREE.PerspectiveCamera(70, innerWidth / innerHeight, 0.05, 120);
camera.name = 'Cam01_PrimeiraPessoa';
scene.add(camera);   // adicionada à cena para carregar a lanterna (SpotLight)

// Câmera 2: Câmera de Segurança CCTV (instalada no alto do teto: y = 2,72 m)
// Possui matriz View (camCCTV.matrixWorldInverse) e Projection próprias.
const camCCTV = new THREE.PerspectiveCamera(65, innerWidth / innerHeight, 0.1, 120);
camCCTV.name = 'Cam02_CCTV_Teto';
scene.add(camCCTV);

// Estado de seleção entre as câmeras de jogo ('fp' = Câmera 1 | 'cctv' = Câmera 2)
let activeCamMode = 'fp';
function getActivePlayCamera() {
  return activeCamMode === 'cctv' ? camCCTV : camera;
}

// Atualiza explicitamente a Matriz de Projeção Perspectiva (P) ao alterar o FOV (teclas [ e ])
function adjustPerspectiveFOV(deltaDeg) {
  const cam = mode === 'inspect' ? camera : getActivePlayCamera();
  cam.fov = THREE.MathUtils.clamp(cam.fov + deltaDeg, 35, 105);
  cam.updateProjectionMatrix(); // Recalcula a matriz 4x4 cam.projectionMatrix (P)
}

// ============================================================================
// 2. MÚLTIPLAS FONTES DE LUZ (Ativação/Desativação Individual: F, L, K)
// ============================================================================
// Luz 3 (Tecla K): Iluminação Ambiente global (HemisphereLight) — garante a
// componente ambiente (I_a * k_a) nas superfícies não atingidas diretamente.
const ambientLight = new THREE.HemisphereLight(0xfff0c0, 0x4a3c18, 0.9);
ambientLight.name = 'Luz3_Ambiente_Hemisphere';
scene.add(ambientLight);

// Luz 1 (Tecla F): Lanterna Tática presa à câmera do jogador (SpotLight) —
// fonte cônica direcional com sombras dinâmicas e forte brilho especular.
const flashlight = new THREE.SpotLight(0xfff6e0, 30, 22, 0.48, 0.55, 1.6);
flashlight.name = 'Luz1_Lanterna_SpotLight';
flashlight.position.set(0.15, -0.12, 0);
flashlight.target.position.set(0.05, -0.08, -1);
flashlight.castShadow = true;
flashlight.shadow.mapSize.set(1024, 1024);
flashlight.shadow.camera.near = 0.1;
flashlight.shadow.camera.far = 22;
flashlight.shadow.bias = -0.0005;
camera.add(flashlight, flashlight.target);

// Luz 2 (Tecla L): Luminárias Fluorescentes do Teto (10 PointLights criadas em buildWorld)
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

// Manequim de referência do modo inspeção (com placa de 1,75 m)
const mannequin = createMannequin({ showLabel: true });
mannequin.visible = false;
scene.add(mannequin);

// Avatar 3D do jogador (visível na Câmera 2 - CCTV para enxergar o jogador no corredor)
const playerAvatar = createMannequin({ showLabel: false, color: 0x8b7e58 });
playerAvatar.visible = false;
scene.add(playerAvatar);

// Modelo físico da câmera de segurança CCTV presa no teto
const cctvFixture = new THREE.Group();
cctvFixture.name = 'Câmera CCTV Física';
{
  const bodyMat = new THREE.MeshStandardMaterial({ color: 0x22252a, roughness: 0.4, metalness: 0.6 });
  const lensMat = new THREE.MeshStandardMaterial({ color: 0x050505, roughness: 0.1, metalness: 0.9 });
  const ledMat = new THREE.MeshBasicMaterial({ color: 0xff2222, toneMapped: false });
  const mount = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.04, 0.18, 10), bodyMat);
  mount.position.y = 0.12;
  const housing = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.1, 0.24), bodyMat);
  const lens = new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.035, 0.05, 14), lensMat);
  lens.rotation.x = Math.PI / 2;
  lens.position.z = 0.13;
  const led = new THREE.Mesh(new THREE.SphereGeometry(0.012, 8, 8), ledMat);
  led.position.set(0.045, 0.03, 0.125);
  cctvFixture.add(mount, housing, lens, led);
  scene.add(cctvFixture);
}

// ============================================================================
// 3. APLICAÇÃO DO MODELO DE ILUMINAÇÃO DE PHONG (Entrega 3 — Tecla N)
// ============================================================================
// Converte e prepara todos os materiais da cena para THREE.MeshPhongMaterial
// (Luz Ambiente + Difusa de Lambert + Especular de Blinn-Phong via vetores normais),
// permitindo alternar em tempo real com PBR (MeshStandardMaterial) na tecla N.
let shadingMode = 'phong';
setupSceneMaterials(scene, shadingMode);

function toggleShadingModel() {
  shadingMode = shadingMode === 'phong' ? 'pbr' : 'phong';
  setupSceneMaterials(scene, shadingMode);
}

// ---------------- jogador ----------------
const player = new Player(camera, renderer.domElement, level.colliders);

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

// ============================================================================
// 4. LÓGICA DA CÂMERA 2 (CCTV DE SEGURANÇA) — ATUALIZAÇÃO DA MATRIZ VIEW
// ============================================================================
const cctvRay = new THREE.Raycaster();
const cctvDir = new THREE.Vector3();
const cctvTarget = new THREE.Vector3();
const lookDir = new THREE.Vector3();
let currentCCTVNode = null;

function hasLineOfSight(fromPos, toPos) {
  cctvDir.subVectors(toPos, fromPos);
  const dist = cctvDir.length();
  if (dist < 0.2) return true;
  cctvDir.normalize();
  cctvRay.set(fromPos, cctvDir);
  cctvRay.far = Math.max(0.1, dist - 0.35);
  return cctvRay.intersectObjects(level.occluders, false).length === 0;
}

function updateCCTVCamera(dt) {
  const playerTorso = cctvTarget.set(player.position.x, 1.15, player.position.z);

  // Mantém a câmera CCTV fixa no nó de teto atual enquanto houver linha de visão no corredor;
  // quando o jogador dobra uma esquina, comuta automaticamente para a câmera CCTV do novo corredor.
  const distCurrent = currentCCTVNode ? currentCCTVNode.pos.distanceTo(playerTorso) : Infinity;
  const validCurrent = currentCCTVNode
    && distCurrent >= 1.1
    && distCurrent <= 10.5
    && hasLineOfSight(currentCCTVNode.pos, playerTorso);

  if (!validCurrent) {
    let bestNode = null;
    let bestScore = Infinity;
    for (const node of level.cctvNodes) {
      const d = node.pos.distanceTo(playerTorso);
      if (d < 1.2 || d > 11.5) continue;
      if (!hasLineOfSight(node.pos, playerTorso)) continue;
      // Prefere um nó no teto a ~4,5 m de distância do jogador para enquadrar bem o corredor
      const score = Math.abs(d - 4.5);
      if (score < bestScore) {
        bestScore = score;
        bestNode = node;
      }
    }
    currentCCTVNode = bestNode || currentCCTVNode || level.cctvNodes[0];
  }

  if (currentCCTVNode) {
    camCCTV.position.copy(currentCCTVNode.pos);
    // Estabelece o ponto de observação e recalcula a Matriz View (camCCTV.matrixWorldInverse)
    camCCTV.lookAt(playerTorso);
    camCCTV.updateMatrixWorld();

    // Posiciona e orienta o modelo 3D físico da câmera CCTV no teto
    cctvFixture.position.copy(currentCCTVNode.pos);
    cctvFixture.lookAt(playerTorso);
  }

  // Atualiza a posição e rotação (Matriz Model) do avatar do jogador para ser visto pela Câmera 2
  playerAvatar.position.set(player.position.x, 0, player.position.z);
  camera.getWorldDirection(lookDir);
  playerAvatar.rotation.y = Math.atan2(lookDir.x, lookDir.z);
  playerAvatar.visible = mode === 'play' && activeCamMode === 'cctv';
  cctvFixture.visible = !(mode === 'play' && activeCamMode === 'cctv');
}

function togglePlayCamera() {
  activeCamMode = activeCamMode === 'fp' ? 'cctv' : 'fp';
  document.body.dataset.cam = activeCamMode;
  $('rec').textContent = activeCamMode === 'cctv'
    ? `REC · CAM 02 [CCTV SETOR ${currentCCTVNode ? `${currentCCTVNode.col},${currentCCTVNode.row}` : '01'}]`
    : 'REC · CAM 01 [1ª PESSOA]';
}

// ============================================================================
// 5. PIPELINE GRÁFICO: CÁLCULO EXPLÍCITO DA MATRIZ MVP (Model, View, Projection)
// ============================================================================
// No pipeline de renderização 3D:
//   v_clip = P * V * M * v_local = MVP * v_local
// Onde:
//   - M (Model Matrix = obj.matrixWorld): transforma do espaço local do objeto para o Mundo.
//   - V (View Matrix = cam.matrixWorldInverse): transforma do Mundo para o espaço da Câmera.
//   - P (Projection Matrix = cam.projectionMatrix): projeta do espaço da Câmera para Clip Space.
const _matMV = new THREE.Matrix4();
const _matMVP = new THREE.Matrix4();
const _vec4 = new THREE.Vector4();

function computeMVPForObject(targetObj, activeCam) {
  targetObj.updateMatrixWorld(true);
  activeCam.updateMatrixWorld(true);

  const modelMatrix = targetObj.matrixWorld;             // Matriz M (4x4)
  const viewMatrix = activeCam.matrixWorldInverse;       // Matriz V = M_cam^-1 (4x4)
  const projectionMatrix = activeCam.projectionMatrix;   // Matriz P (4x4)

  // MV = V * M (transformação composta Model-View)
  _matMV.multiplyMatrices(viewMatrix, modelMatrix);

  // MVP = P * (V * M) (transformação completa Model-View-Projection)
  _matMVP.multiplyMatrices(projectionMatrix, _matMV);

  // Projeta um ponto 3D do objeto (centro local y = 0.5 m) na tela plana 2D:
  _vec4.set(0, 0.5, 0, 1).applyMatrix4(_matMVP);
  const wClip = _vec4.w !== 0 ? _vec4.w : 1e-6;
  // Divisão perspectiva: converte Clip Space (x_c, y_c, z_c, w_c) para NDC [-1, 1]
  const ndcX = _vec4.x / wClip;
  const ndcY = _vec4.y / wClip;
  const ndcZ = _vec4.z / wClip;
  // Mapeamento de Viewport (NDC [-1, 1] -> coordenadas de pixel 2D na tela)
  const screenX = Math.round((ndcX * 0.5 + 0.5) * innerWidth);
  const screenY = Math.round((-ndcY * 0.5 + 0.5) * innerHeight);

  return {
    modelMatrix,
    viewMatrix,
    projectionMatrix,
    mvpMatrix: _matMVP,
    ndc: { x: ndcX, y: ndcY, z: ndcZ, w: wClip },
    screen: { x: screenX, y: screenY, inFront: wClip > 0 },
  };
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

// ---------------- modos ----------------
let mode = 'menu';
let techPanelOn = true;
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
  playerAvatar.visible = false;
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
    case 'KeyC': if (mode === 'play') togglePlayCamera(); break;
    case 'BracketLeft': adjustPerspectiveFOV(-5); break;
    case 'BracketRight': adjustPerspectiveFOV(5); break;
    case 'KeyF': flashlight.visible = !flashlight.visible; break;
    case 'KeyL': level.setCeilingLights(!level.isCeilingLightsOn()); break;
    case 'KeyK': ambientLight.visible = !ambientLight.visible; break;
    case 'KeyN': toggleShadingModel(); break;
    case 'KeyT':
      techPanelOn = !techPanelOn;
      document.body.dataset.tech = techPanelOn ? 'on' : 'off';
      break;
    case 'KeyH': setHelpers(!helpers.on); break;
    case 'KeyM': hum.toggle(); break;
    case 'KeyP': saveScreenshot(); break;
    case 'Escape': if (mode === 'inspect') { mode = 'menu'; orbit.enabled = false; document.body.dataset.mode = 'menu'; camera.position.copy(savedView.pos); camera.quaternion.copy(savedView.quat); mannequin.visible = selBox.visible = false; } break;
  }
});

function saveScreenshot() {
  const activeCam = mode === 'inspect' ? camera : getActivePlayCamera();
  renderer.render(scene, activeCam);
  renderer.domElement.toBlob((blob) => {
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = `backrooms_${new Date().toISOString().replace(/[:.]/g, '-')}.png`;
    a.click();
    URL.revokeObjectURL(a.href);
  });
}

// ---------------- HUD e Painel de Demonstração Técnica (Entrega 3) ----------------
const deg = (r) => Math.round(THREE.MathUtils.radToDeg(r));
const f2 = (v) => v.toFixed(2).replace('.', ',');

// Formata uma matriz 4x4 (armazenada em coluna-maior no Three.js) em 4 linhas legíveis
function formatMatrix4(mat) {
  const e = mat.elements;
  const fmt = (n) => (Math.abs(n) < 1e-4 ? ' 0.00' : (n >= 0 ? ' ' : '') + n.toFixed(2)).padStart(6, ' ');
  return [
    `[${fmt(e[0])} ${fmt(e[4])} ${fmt(e[8])} ${fmt(e[12])}]`,
    `[${fmt(e[1])} ${fmt(e[5])} ${fmt(e[9])} ${fmt(e[13])}]`,
    `[${fmt(e[2])} ${fmt(e[6])} ${fmt(e[10])} ${fmt(e[14])}]`,
    `[${fmt(e[3])} ${fmt(e[7])} ${fmt(e[11])} ${fmt(e[15])}]`,
  ].join('\n');
}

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

function updateTechPanel() {
  if (!techPanelOn || mode !== 'play') return;
  const activeCam = getActivePlayCamera();
  const mvpData = computeMVPForObject(dog, activeCam);
  const badge = (on) => `<span class="val ${on ? 'on' : 'off'}">${on ? 'ON' : 'OFF'}</span>`;
  const camLabel = activeCamMode === 'cctv'
    ? `Câmera 2: CCTV Teto (${currentCCTVNode ? `Setor ${currentCCTVNode.col},${currentCCTVNode.row}` : ''})`
    : 'Câmera 1: 1ª Pessoa (Jogador)';

  $('tech-panel').innerHTML = `
    <h3>Entrega 3 · Pipeline MVP & Iluminação</h3>
    <div class="row"><span class="lbl">[C] Câmera Ativa:</span><span class="val">${camLabel}</span></div>
    <div class="row"><span class="lbl">Posição Câmera (Olho):</span><span class="val">(${f2(activeCam.position.x)}, ${f2(activeCam.position.y)}, ${f2(activeCam.position.z)}) m</span></div>
    <div class="row"><span class="lbl">[ / ] Projeção Perspectiva:</span><span class="val">FOV ${Math.round(activeCam.fov)}° · aspect ${activeCam.aspect.toFixed(2)}</span></div>
    <div class="row"><span class="lbl">[N] Modelo Sombreamento:</span><span class="val">${shadingMode === 'phong' ? 'Phong (Amb+Dif+Esp)' : 'PBR (Standard)'}</span></div>
    <div class="row"><span class="lbl">[F] Luz 1 · Lanterna (Spot):</span>${badge(flashlight.visible)}</div>
    <div class="row"><span class="lbl">[L] Luz 2 · Teto (10 PointLights):</span>${badge(level.isCeilingLightsOn())}</div>
    <div class="row"><span class="lbl">[K] Luz 3 · Ambiente (Hemisphere):</span>${badge(ambientLight.visible)}</div>
    <div class="mat-title">Matriz View (V = M_cam⁻¹) · Espaço do Observador</div>
    <pre>${formatMatrix4(mvpData.viewMatrix)}</pre>
    <div class="mat-title">Matriz Projection (P) · Frustum Perspectivo</div>
    <pre>${formatMatrix4(mvpData.projectionMatrix)}</pre>
    <div class="mat-title">Matriz MVP (P × V × M) · Alvo: Cachorro → Tela (${mvpData.screen.x}, ${mvpData.screen.y}) px</div>
    <pre>${formatMatrix4(mvpData.mvpMatrix)}</pre>
  `;
}

let hudTimer = 0, frames = 0;
function updateHud(dt) {
  frames++;
  hudTimer += dt;
  if (hudTimer < 0.25) return;
  const fps = Math.round(frames / hudTimer);
  frames = 0; hudTimer = 0;
  const activeCam = mode === 'inspect' ? camera : getActivePlayCamera();
  const p = activeCam.position;
  $('stats').textContent = `${fps} FPS · ${activeCam.name} (${f2(p.x)}, ${f2(p.y)}, ${f2(p.z)}) · FOV ${Math.round(activeCam.fov)}°`;
  if (mode === 'inspect') updateInspectPanel();
  if (mode === 'play') updateTechPanel();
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
  updateCCTVCamera(dt);
  stalker.userData.update(t, dt, camera.position);
  dog.userData.update(t, dt, camera.position, mode === 'play' ? chaser.currentSpeed : 0);
  if (helpers.on) helpers.boxes.forEach((b) => measure(b.obj, b.box));
  if (selBox.visible) measure(inspectables[selected].obj, selBoxData);

  updateDread();
  updateHud(dt);

  const activeCam = mode === 'inspect' ? camera : getActivePlayCamera();
  renderer.render(scene, activeCam);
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
  const aspect = innerWidth / innerHeight;
  camera.aspect = aspect;
  camera.updateProjectionMatrix();
  camCCTV.aspect = aspect;
  camCCTV.updateProjectionMatrix();
  renderer.setSize(innerWidth, innerHeight);
});

// acesso pelo console do navegador (útil para depurar e para gerar as capturas)
window.app = {
  THREE, measure, scene, camera, camCCTV, getActivePlayCamera, computeMVPForObject,
  renderer, player, playerAvatar, level, stalker, dog, chaser, mannequin,
  setMode: (m) => { mode = m; document.body.dataset.mode = m; },
  togglePlayCamera, adjustPerspectiveFOV, toggleShadingModel,
  ambientLight, flashlight, orbit, focus, enterInspect, setHelpers, step,
};
