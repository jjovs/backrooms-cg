// Ponto de entrada (Entrega 4 — Texturas e materiais):
// Cena 3D estática com 2 câmeras (1ª Pessoa e Externa), projeção perspectiva (MVP), 2 fontes de luz
// e todos os personagens, objetos e cenário texturizados a partir de arquivos PNG (assets/textures/).
import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { buildWorld } from './world/backrooms.js';
import { WALL_H, COLS } from './world/map.js';
import { createStalker } from './characters/stalker.js';
import { createDog } from './characters/dog.js';
import { DOG_GLB } from './characters/dog_asset.js';
import { createMannequin } from './characters/mannequin.js';
import { texturesReady } from './world/textures.js';
import { criarModosDeTextura } from './textures/uv.js';
import { criarPainelUV } from './textures/uvPanel.js';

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
scene.fog = new THREE.FogExp2(FOG, 0.045);

// ---------------- câmeras e projeção perspectiva (Entrega 3) ----------------
// A matriz de Projeção Perspectiva (projectionMatrix) é definida pelo THREE.PerspectiveCamera
// com FOV = 70°, proporção da tela (aspect), plano próximo (near = 0.05) e distante (far = 120).

// Câmera 1: Visão em 1ª Pessoa (posicionada nos olhos do personagem parado: y = 1.65 m)
const camera = new THREE.PerspectiveCamera(70, innerWidth / innerHeight, 0.05, 120);
camera.position.set(-19.5, 1.65, -16.8);
camera.lookAt(-19.5, 1.35, -10.0); // Define a matriz View (camera.matrixWorldInverse)
scene.add(camera);

// Câmera 2: Visão da Câmera Externa no alto do corredor (mostra o personagem parado e a cena)
const cam2 = new THREE.PerspectiveCamera(70, innerWidth / innerHeight, 0.05, 120);
cam2.position.set(-18.75, 2.45, -19.8);
cam2.lookAt(-19.45, 1.2, -13.0);   // Define a matriz View (cam2.matrixWorldInverse)
scene.add(cam2);

let usarCam2 = false;

// ---------------- 2 fontes de luz (Entrega 3) ----------------
// Luz ambiente fraca apenas para não deixar as sombras 100% pretas
const hemiLight = new THREE.HemisphereLight(0xfff0c0, 0x4a3c18, 0.25);
scene.add(hemiLight);

// Fonte de Luz 1 (Tecla F): Lanterna do personagem (SpotLight direcional com sombra)
const flashlight = new THREE.SpotLight(0xfff6e0, 32, 22, 0.5, 0.55, 1.5);
flashlight.position.set(0.15, -0.15, 0);
flashlight.target.position.set(0, -0.1, -1);
flashlight.castShadow = true;
flashlight.shadow.mapSize.set(1024, 1024);
flashlight.shadow.camera.near = 0.1;
flashlight.shadow.camera.far = 22;
flashlight.shadow.bias = -0.0005;
camera.add(flashlight, flashlight.target);

// Fonte de Luz 2 (Tecla L): Luminárias do teto (PointLights criadas no buildWorld)
// ---------------- nível e personagens estáticos ----------------
const level = buildWorld(scene);

// Personagem do jogador parado no corredor
const playerBody = createMannequin({ showLabel: false });
playerBody.position.set(-19.5, 0, -16.8);
playerBody.rotation.y = 0; // Olhando para o sul (+Z), ao longo do corredor
playerBody.visible = false; // Oculto na 1ª pessoa; visível na Câmera 2
scene.add(playerBody);

// Objeto próximo (a 3,0 m do personagem): Cachorro parado
const dog = await createDog(DOG_GLB);
dog.position.set(-19.2, 0, -13.8);
dog.rotation.y = Math.PI; // Virado de frente para o personagem (-Z)
scene.add(dog);

// Objeto médio (a 4,8 m do personagem): Garrafa de Água de Amêndoa parada
level.item.position.set(-19.85, 0, -12.0);

// Objeto distante (a 8,6 m no fundo do corredor): Espreitador parado
const stalker = createStalker();
stalker.position.set(-19.5, 0, -8.2);
stalker.rotation.y = Math.PI; // Virado de frente para o personagem (-Z)
scene.add(stalker);

// Aplica o Modelo de Iluminação de Phong (MeshPhongMaterial: ambiente + difusa + especular)
scene.traverse((obj) => {
  if (!obj.isMesh || !obj.material || obj.material.isMeshBasicMaterial) return;
  const old = obj.material;
  obj.material = new THREE.MeshPhongMaterial({
    color: old.color,
    map: old.map,
    bumpMap: old.bumpMap,          // Entrega 4: relevo a partir da textura (a luz "pega" nas fibras e veias)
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

// ---------------- texturas e coordenadas UV (Entrega 4) ----------------
// T: liga/desliga as texturas · U: grade de teste UV no lugar das texturas · G: painel com o mapa UV
const modosTextura = criarModosDeTextura(scene);
const dogBody = dog.getObjectByName('Dog_Body');
const painelUV = criarPainelUV(document.body, [
  { nome: 'Cachorro · corpo', mesh: dogBody, geometria: 'malha do Blender (.glb), 2.600 triângulos', mapeamento: 'projeção cúbica (box mapping) gerada no código; 1 repetição = 0,3 m' },
  { nome: 'Espreitador · tronco', mesh: stalker.getObjectByName('Tronco'), geometria: 'LatheGeometry (revolução de um perfil)', mapeamento: 'u = ângulo da volta, v = posição ao longo do perfil' },
  { nome: 'Espreitador · crânio', mesh: stalker.getObjectByName('Crânio'), geometria: 'SphereGeometry esticada (0,85 × 1,3 × 1)', mapeamento: 'esférico: u = longitude, v = latitude' },
  { nome: 'Espreitador · crachá', mesh: stalker.getObjectByName('Crachá'), geometria: 'BoxGeometry fina', mapeamento: 'cada face recebe a imagem inteira (0 a 1)' },
  { nome: 'Paredes', mesh: level.world.getObjectByName('Paredes'), geometria: 'BoxGeometry 3 × 3 × 3 m (instanciada)', mapeamento: 'cada face 0 a 1 × repeat 2 = 1 repetição a cada 1,5 m' },
  { nome: 'Garrafa · rótulo', mesh: level.item.getObjectByName('Rótulo') ?? level.item, geometria: 'CylinderGeometry aberto', mapeamento: 'cilíndrico: u = volta, v = altura' },
]);

// Cálculo explícito da matriz MVP (Model * View * Projection) usada para projetar o 3D no 2D
const matMVP = new THREE.Matrix4();
function calcularMVP(obj, camAtiva) {
  obj.updateMatrixWorld(true);
  camAtiva.updateMatrixWorld(true);
  // Model = obj.matrixWorld | View = camAtiva.matrixWorldInverse | Projection = camAtiva.projectionMatrix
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
  for (const obj of [playerBody, stalker, dog, level.item, ...level.props]) {
    const ax = new THREE.AxesHelper(1);
    ax.position.y = 0.02;
    obj.add(ax);
    helpers.list.push(ax);
  }
  for (const obj of [playerBody, stalker, dog]) {
    const box = new THREE.Box3();
    measure(obj, box);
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

// ---------------- câmera orbital opcional (OrbitControls na tecla V) ----------------
const camOrbit = new THREE.PerspectiveCamera(70, innerWidth / innerHeight, 0.05, 120);
const orbit = new OrbitControls(camOrbit, renderer.domElement);
orbit.enabled = false;
orbit.enableDamping = true;
orbit.minDistance = 0.4;
orbit.maxDistance = 12;

const ray = new THREE.Raycaster(), rayDir = new THREE.Vector3();
function clampOrbitCamera() {
  rayDir.subVectors(camOrbit.position, orbit.target);
  const dist = rayDir.length();
  rayDir.normalize();
  ray.set(orbit.target, rayDir);
  ray.far = dist;
  const hit = ray.intersectObjects(level.occluders, false)[0];
  if (hit) camOrbit.position.copy(orbit.target).addScaledVector(rayDir, Math.max(0.3, hit.distance - 0.25));
  camOrbit.position.y = THREE.MathUtils.clamp(camOrbit.position.y, 0.15, WALL_H - 0.12);
}

// ---------------- modos e seleção de câmera ----------------
let mode = 'menu';
const $ = (id) => document.getElementById(id);

function setStaticCamera(useSecondCam) {
  usarCam2 = useSecondCam;
  mode = 'play';
  orbit.enabled = false;
  document.body.dataset.mode = 'play';
  playerBody.visible = usarCam2;
  updateHud();
}

function toggleOrbitMode() {
  if (mode === 'inspect') {
    setStaticCamera(usarCam2);
  } else {
    mode = 'inspect';
    document.body.dataset.mode = 'inspect';
    playerBody.visible = true;
    orbit.target.set(-19.4, 1.1, -13.8);
    camOrbit.position.set(-18.6, 1.9, -16.2);
    orbit.enabled = true;
    orbit.update();
    updateHud();
  }
}

$('play-btn').addEventListener('click', () => setStaticCamera(false));
$('inspect-btn').addEventListener('click', () => setStaticCamera(true));

addEventListener('keydown', (e) => {
  if (e.repeat) return;
  switch (e.code) {
    case 'KeyC':
      setStaticCamera(!usarCam2);
      break;
    case 'Digit1':
      setStaticCamera(false);
      break;
    case 'Digit2':
      setStaticCamera(true);
      break;
    case 'KeyV':
      toggleOrbitMode();
      break;
    case 'KeyF':
      flashlight.visible = !flashlight.visible;
      updateHud();
      break;
    case 'KeyL':
      level.setLights(!level.lightsOn);
      updateHud();
      break;
    case 'KeyH':
      setHelpers(!helpers.on);
      break;
    case 'KeyT':
      modosTextura.alternarTexturas();
      updateHud();
      break;
    case 'KeyU':
      modosTextura.alternarGradeUV();
      painelUV.atualizar();
      updateHud();
      break;
    case 'KeyG':
      painelUV.proximo();
      break;
    case 'KeyP':
      saveScreenshot();
      break;
    case 'Escape':
      mode = mode === 'menu' ? 'play' : 'menu';
      orbit.enabled = false;
      document.body.dataset.mode = mode;
      playerBody.visible = mode === 'play' && usarCam2;
      $('play-btn').textContent = 'Visão 1ª Pessoa (Tecla 1)';
      break;
  }
});

function getActiveCamera() {
  if (mode === 'inspect') return camOrbit;
  return usarCam2 ? cam2 : camera;
}

function saveScreenshot() {
  const camAtiva = getActiveCamera();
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
const f2 = (v) => v.toFixed(2).replace('.', ',');
function updateHud() {
  const camAtiva = getActiveCamera();
  const p = camAtiva.position;
  const nomeCam = mode === 'inspect'
    ? 'Câmera Livre (Mouse)'
    : usarCam2
      ? 'Câmera 2: Visão Externa (Personagem Parado)'
      : 'Câmera 1: Visão 1ª Pessoa';
  $('stats').textContent = `${nomeCam} · pos (${f2(p.x)}, ${f2(p.y)}, ${f2(p.z)}) · Lanterna [F]: ${flashlight.visible ? 'ON' : 'OFF'} · Luz Teto [L]: ${level.lightsOn ? 'ON' : 'OFF'} · Texturas [T/U]: ${{ textura: 'ON', sem: 'OFF', uv: 'GRADE UV' }[modosTextura.modo]}`;
  $('rec').textContent = usarCam2 ? 'REC · CAM 02' : 'REC · CAM 01';
}
updateHud();

// ---------------- loop de renderização (cena estática, sem animações) ----------------
renderer.setAnimationLoop(() => {
  if (mode === 'inspect') {
    orbit.update();
    clampOrbitCamera();
  }
  const camAtiva = getActiveCamera();
  calcularMVP(dog, camAtiva);
  renderer.render(scene, camAtiva);
});

addEventListener('resize', () => {
  const aspect = innerWidth / innerHeight;
  camera.aspect = cam2.aspect = camOrbit.aspect = aspect;
  camera.updateProjectionMatrix();
  cam2.updateProjectionMatrix();
  camOrbit.updateProjectionMatrix();
  renderer.setSize(innerWidth, innerHeight);
});

window.app = { texturesReady, modosTextura, painelUV, THREE, measure, scene, camera, cam2, camOrbit, calcularMVP, renderer, playerBody, level, stalker, dog, flashlight, setStaticCamera, setHelpers };
