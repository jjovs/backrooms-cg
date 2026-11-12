// Manequim de referência de escala (modo inspeção) e avatar do jogador (visível na Câmera 2 - CCTV).
import * as THREE from 'three';
import { texture } from '../world/textures.js';
import { repetirPorTamanho } from '../textures/uv.js';

function labelSprite(text) {
  const c = document.createElement('canvas');
  c.width = 512; c.height = 96;
  const ctx = c.getContext('2d');
  ctx.fillStyle = 'rgba(10,12,16,0.75)';
  ctx.beginPath();
  ctx.roundRect(4, 4, 504, 88, 18);
  ctx.fill();
  ctx.fillStyle = '#e8eef7';
  ctx.font = 'bold 44px Arial';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(text, 256, 50);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: tex, depthTest: false, transparent: true }));
  s.scale.set(0.9, 0.17, 1);
  s.renderOrder = 10;
  return s;
}

export function createMannequin({ showLabel = true, color = 0x7f8fa6 } = {}) {
  const root = new THREE.Group();
  root.name = showLabel ? 'Referência: jogador (1,75 m)' : 'Avatar do Jogador';
  // Entrega 4: o avatar veste um moletom de tecido (textura com trama), 1 repetição a cada 0,25 m
  const mat = new THREE.MeshStandardMaterial({ map: texture('tecido_jogador'), roughness: 0.85 });
  mat.userData.metrosPorRepeticao = 0.25;

  for (const s of [1, -1]) {
    const leg = new THREE.Mesh(new THREE.CapsuleGeometry(0.075, 0.72, 6, 12), mat);
    leg.position.set(s * 0.1, 0.435, 0);
    const arm = new THREE.Mesh(new THREE.CapsuleGeometry(0.05, 0.55, 6, 12), mat);
    arm.position.set(s * 0.25, 1.2, 0);
    arm.rotation.z = s * 0.08;
    root.add(leg, arm);
  }
  const torso = new THREE.Mesh(new THREE.CapsuleGeometry(0.17, 0.38, 8, 16), mat);
  torso.position.y = 1.23;
  torso.scale.z = 0.65;
  const head = new THREE.Mesh(new THREE.SphereGeometry(0.11, 20, 14), mat);
  head.position.y = 1.64;
  root.add(torso, head);
  root.traverse((o) => { if (o.isMesh) { o.castShadow = true; o.receiveShadow = true; } });

  repetirPorTamanho(root);
  if (showLabel) {
    const label = labelSprite('Jogador · 1,75 m');
    label.position.y = 1.95;
    root.add(label);
  }
  return root;
}
