// Coordenadas de textura (UV): geração, ajuste de repetição e modos de visualização (Entrega 4).
import * as THREE from 'three';
import { texture, copiarTextura } from '../world/textures.js';

// ------------------------------------------------------------------------------------------------
// Projeção cúbica (box mapping): gera UVs novas para uma malha cujo UV original não serve.
// Cada triângulo é projetado no plano do eixo para onde a sua normal mais aponta (X, Y ou Z),
// usando as próprias coordenadas do vértice em metros divididas pelo tamanho de uma repetição
// da textura. Assim a textura fica na mesma escala em todo o modelo, sem esticar.
// A geometria vira "não indexada" para que vértices compartilhados por faces projetadas em
// planos diferentes possam ter UVs diferentes.
export function boxProjectUV(geometry, metrosPorRepeticao) {
  const g = geometry.index ? geometry.toNonIndexed() : geometry;
  const pos = g.attributes.position;
  const uv = new Float32Array(pos.count * 2);
  const a = new THREE.Vector3(), b = new THREE.Vector3(), c = new THREE.Vector3();
  const n = new THREE.Vector3(), e1 = new THREE.Vector3(), e2 = new THREE.Vector3();
  const k = 1 / metrosPorRepeticao;
  for (let i = 0; i < pos.count; i += 3) {
    a.fromBufferAttribute(pos, i); b.fromBufferAttribute(pos, i + 1); c.fromBufferAttribute(pos, i + 2);
    n.crossVectors(e1.subVectors(b, a), e2.subVectors(c, a));
    const ax = Math.abs(n.x), ay = Math.abs(n.y), az = Math.abs(n.z);
    for (let j = 0; j < 3; j++) {
      const p = [a, b, c][j];
      let u, v;
      if (ax >= ay && ax >= az) { u = p.z * Math.sign(n.x || 1); v = p.y; }      // face lateral: plano ZY
      else if (ay >= az) { u = p.x; v = p.z * Math.sign(n.y || 1); }             // topo/fundo: plano XZ
      else { u = -p.x * Math.sign(n.z || 1); v = p.y; }                          // frente/trás: plano XY
      uv[(i + j) * 2] = u * k;
      uv[(i + j) * 2 + 1] = v * k;
    }
  }
  g.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
  return g;
}

// ------------------------------------------------------------------------------------------------
// Repetição proporcional ao tamanho real da peça. Um material compartilhado por peças de tamanhos
// diferentes (o crânio e um dedo do Espreitador, por exemplo) deixaria os detalhes da textura enormes
// numa e minúsculos na outra. Aqui cada malha ganha o seu próprio material e a sua repetição:
//   u (volta em torno da peça) = perímetro / tamanho da repetição, arredondado para inteiro, para a
//                                textura fechar sem emenda onde u = 0 encontra u = 1;
//   v (ao longo da peça)        = comprimento / tamanho da repetição.
function medidas(mesh) {
  const g = mesh.geometry, p = g.parameters || {};
  const s = new THREE.Vector3(); mesh.getWorldScale(s);
  const sh = (s.x + s.z) / 2;
  switch (g.type) {
    case 'CylinderGeometry': return { volta: Math.PI * (p.radiusTop + p.radiusBottom) * sh, comp: p.height * s.y, fecha: true };
    case 'ConeGeometry': return { volta: 2 * Math.PI * p.radius * sh, comp: Math.hypot(p.height, p.radius) * s.y, fecha: true };
    case 'SphereGeometry': return { volta: 2 * Math.PI * p.radius * sh * (p.phiLength / (2 * Math.PI)), comp: p.radius * p.thetaLength * s.y, fecha: p.phiLength >= 2 * Math.PI - 1e-3 };
    case 'IcosahedronGeometry': return { volta: 2 * Math.PI * p.radius * sh, comp: Math.PI * p.radius * s.y, fecha: true };
    case 'CapsuleGeometry': return { volta: 2 * Math.PI * p.radius * sh, comp: (p.height ?? p.length) * s.y + Math.PI * p.radius * s.y, fecha: true };
    case 'LatheGeometry': {
      let comp = 0, rmax = 0;
      for (let i = 0; i < p.points.length; i++) {
        rmax = Math.max(rmax, p.points[i].x);
        if (i) comp += p.points[i].distanceTo(p.points[i - 1]);
      }
      return { volta: 2 * Math.PI * rmax * sh, comp: comp * s.y, fecha: true };
    }
    case 'TorusGeometry': return { volta: p.radius * p.arc * sh, comp: 2 * Math.PI * p.tube * s.y, fecha: false, fechaV: true };
    default: return null;
  }
}

export function repetirPorTamanho(root) {
  root.updateMatrixWorld(true);
  root.traverse((mesh) => {
    const mat = mesh.material;
    if (!mesh.isMesh || !mat?.map || !mat.userData.metrosPorRepeticao) return;
    const m = medidas(mesh);
    if (!m) return;
    const tam = mat.userData.metrosPorRepeticao;
    let ru = m.volta / tam, rv = m.comp / tam;
    if (m.fecha) ru = Math.max(1, Math.round(ru));
    if (m.fechaV) rv = Math.max(1, Math.round(rv));
    mesh.material = mat.clone();
    mesh.material.map = copiarTextura(mat.map);
    mesh.material.map.repeat.set(ru, Math.max(rv, 0.25));
    if (mat.bumpMap) {
      mesh.material.bumpMap = copiarTextura(mat.bumpMap);
      mesh.material.bumpMap.repeat.copy(mesh.material.map.repeat);
    }
  });
}

// ------------------------------------------------------------------------------------------------
// Modos de visualização das texturas (tecla T e tecla U)
//   'textura' : texturas normais;
//   'sem'     : só a cor de cada material (para comparar com e sem textura sob as mesmas luzes);
//   'uv'      : troca toda textura pela grade de teste (grade_uv.png) com a MESMA repetição da textura
//               original, mostrando exatamente como as coordenadas UV caem em cada superfície.
export function criarModosDeTextura(scene) {
  const itens = [];
  scene.traverse((o) => {
    if (!o.isMesh || !o.material || o.material.isMeshBasicMaterial) return;
    const mat = o.material;
    if (!o.geometry.attributes.uv) return;
    const grade = texture('grade_uv');
    if (mat.map) { grade.repeat.copy(mat.map.repeat); grade.offset.copy(mat.map.offset); }
    itens.push({ mat, map: mat.map, bump: mat.bumpMap, cor: mat.color.clone(), vc: mat.vertexColors, grade });
  });
  let modo = 'textura';
  function aplicar(novo) {
    modo = novo;
    for (const it of itens) {
      if (modo === 'textura') { it.mat.map = it.map; it.mat.bumpMap = it.bump; it.mat.color.copy(it.cor); it.mat.vertexColors = it.vc; }
      if (modo === 'sem') { it.mat.map = null; it.mat.bumpMap = null; it.mat.color.copy(it.cor); it.mat.vertexColors = it.vc; }
      // na grade, as cores por vértice (rajado do Cachorro) são desligadas para a grade aparecer pura
      if (modo === 'uv') { it.mat.map = it.grade; it.mat.bumpMap = null; it.mat.color.set(0xffffff); it.mat.vertexColors = false; }
      it.mat.needsUpdate = true;                     // o shader muda quando o material ganha/perde textura
    }
  }
  return {
    get modo() { return modo; },
    alternarTexturas() { aplicar(modo === 'sem' ? 'textura' : 'sem'); },
    alternarGradeUV() { aplicar(modo === 'uv' ? 'textura' : 'uv'); },
    aplicar,
    total: itens.length,
  };
}
