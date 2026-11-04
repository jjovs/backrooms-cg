// Peças reutilizáveis para montar personagens hierárquicos (modelagem por primitivas).
import * as THREE from 'three';

// Segmento de membro: cilindro afunilado cujo PIVÔ fica na articulação de cima.
// O segmento cresce no sentido -Y local; `end` é um grupo na ponta, onde o próximo
// segmento é encaixado. Girar `pivot` gira tudo que vem depois (cinemática direta).
export function limb(length, rTop, rBottom, material, { joint = true, radial = 12 } = {}) {
  const pivot = new THREE.Group();
  const mesh = new THREE.Mesh(new THREE.CylinderGeometry(rTop, rBottom, length, radial, 1), material);
  mesh.position.y = -length / 2;
  pivot.add(mesh);
  if (joint) {
    const j = new THREE.Mesh(new THREE.SphereGeometry(rTop * 1.1, radial, 8), material);
    pivot.add(j);
  }
  const end = new THREE.Group();
  end.position.y = -length;
  pivot.add(end);
  return { pivot, mesh, end };
}

// Aplica sombra em todas as malhas de um objeto
export function enableShadows(obj) {
  obj.traverse((o) => { if (o.isMesh) { o.castShadow = true; o.receiveShadow = true; } });
}

// Orienta um objeto (eixo +Y local) ao longo de uma direção
export function alignY(obj, dir) {
  obj.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), dir.clone().normalize());
}

// Ângulo de rotação no eixo Y para o objeto "olhar" para um ponto (só no plano XZ)
export function yawTo(fromWorld, toWorld) {
  return Math.atan2(toWorld.x - fromWorld.x, toWorld.z - fromWorld.z);
}

export function clamp(v, a, b) { return Math.max(a, Math.min(b, v)); }

// Interpola ângulo pelo menor caminho
export function lerpAngle(a, b, t) {
  let d = ((b - a + Math.PI) % (Math.PI * 2)) - Math.PI;
  if (d < -Math.PI) d += Math.PI * 2;
  return a + d * t;
}
