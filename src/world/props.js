// Objetos de cenário (obstáculos e item), todos montados com primitivas do three.js.
import * as THREE from 'three';
import { cardboardTexture, wetSignTexture, glowTexture, texture } from './textures.js';
import { repetirPorTamanho } from '../textures/uv.js';

const shadow = (obj) => obj.traverse((o) => { if (o.isMesh) { o.castShadow = true; o.receiveShadow = true; } });

// Cadeira de escritório: assento, encosto, coluna a gás, base em estrela com 5 rodízios
export function createOfficeChair({ fallen = false } = {}) {
  const chair = new THREE.Group();
  chair.name = 'Cadeira de escritório';
  const fabric = new THREE.MeshStandardMaterial({ color: 0x2b3446, roughness: 0.9 });
  const metal = new THREE.MeshStandardMaterial({ color: 0x5c5c5c, roughness: 0.35, metalness: 0.8 });
  const plastic = new THREE.MeshStandardMaterial({ color: 0x151515, roughness: 0.6 });

  const seat = new THREE.Mesh(new THREE.BoxGeometry(0.48, 0.07, 0.46), fabric);
  seat.position.y = 0.47;
  const back = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.5, 0.06), fabric);
  back.position.set(0, 0.8, -0.22);
  back.rotation.x = -0.1;
  const gas = new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.025, 0.32, 12), metal);
  gas.position.y = 0.28;
  const support = new THREE.Mesh(new THREE.BoxGeometry(0.04, 0.3, 0.03), metal);
  support.position.set(0, 0.6, -0.2);
  chair.add(seat, back, gas, support);

  for (let i = 0; i < 5; i++) {
    const a = (i / 5) * Math.PI * 2;
    const arm = new THREE.Mesh(new THREE.BoxGeometry(0.3, 0.03, 0.05), plastic);
    arm.position.set(Math.cos(a) * 0.15, 0.09, Math.sin(a) * 0.15);
    arm.rotation.y = -a;
    const wheel = new THREE.Mesh(new THREE.SphereGeometry(0.035, 10, 8), plastic);
    wheel.position.set(Math.cos(a) * 0.29, 0.035, Math.sin(a) * 0.29);
    chair.add(arm, wheel);
  }

  if (fallen) {
    // tombada de lado: gira 90° no eixo Z e apoia o encosto no chão
    chair.rotation.z = Math.PI / 2;
    chair.position.y = 0.33;
  }
  shadow(chair);
  const root = new THREE.Group();
  root.name = chair.name;
  root.add(chair);
  return root;
}

// Pilha de três caixas de papelão com tamanhos e rotações diferentes
export function createBoxStack() {
  const g = new THREE.Group();
  g.name = 'Pilha de caixas';
  const tex = cardboardTexture();
  const mat = new THREE.MeshStandardMaterial({ map: tex, roughness: 0.95 });
  const sizes = [[0.6, 0.45, 0.5], [0.5, 0.4, 0.45], [0.42, 0.34, 0.4]];
  let y = 0;
  sizes.forEach(([w, h, d], i) => {
    const b = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat);
    b.position.set(i === 2 ? 0.05 : 0, y + h / 2, i === 1 ? 0.04 : 0);
    b.rotation.y = [0, 0.3, -0.2][i];
    y += h;
    g.add(b);
  });
  const lone = new THREE.Mesh(new THREE.BoxGeometry(0.5, 0.4, 0.4), mat);
  lone.position.set(0.7, 0.2, 0.3);
  lone.rotation.y = 0.8;
  g.add(lone);
  shadow(g);
  return g;
}

// Placa "piso molhado" em formato de A (dois planos inclinados)
export function createWetSign() {
  const g = new THREE.Group();
  g.name = 'Placa piso molhado';
  const mat = new THREE.MeshStandardMaterial({ map: wetSignTexture(), roughness: 0.5, side: THREE.DoubleSide });
  for (const s of [1, -1]) {
    const p = new THREE.Mesh(new THREE.PlaneGeometry(0.3, 0.6), mat);
    p.position.set(0, 0.29, s * 0.075);
    p.rotation.x = s * 0.25;
    if (s < 0) p.rotation.y = Math.PI;
    g.add(p);
  }
  shadow(g);
  return g;
}

// Item coletável (Entrega 5): sorvete de pistache na casquinha. Casquinha = cone aberto com textura de
// waffle; duas bolas de sorvete (esferas achatadas) com textura de pistache; borda e uma gota escorrendo.
export function createPistachioIceCream() {
  const root = new THREE.Group();
  root.name = 'Sorvete de pistache';
  const sorvete = new THREE.Group();
  root.add(sorvete);

  const waffle = new THREE.MeshStandardMaterial({ map: texture('casquinha'), roughness: 0.85, side: THREE.DoubleSide });
  waffle.userData.metrosPorRepeticao = 0.07;
  const massa = new THREE.MeshStandardMaterial({ map: texture('sorvete_pistache'), color: 0x8fca5c, roughness: 0.6, emissive: 0x0d1804, emissiveIntensity: 0.5 });
  massa.userData.metrosPorRepeticao = 0.14;

  // casquinha: cone de ponta para baixo (ConeGeometry aberto: u = volta, v = altura)
  const cone = new THREE.Mesh(new THREE.ConeGeometry(0.05, 0.18, 28, 1, true), waffle);
  cone.name = 'Casquinha';
  cone.rotation.x = Math.PI;
  cone.position.y = 0.09;
  const borda = new THREE.Mesh(new THREE.TorusGeometry(0.05, 0.008, 8, 28), waffle);
  borda.rotation.x = Math.PI / 2;
  borda.position.y = 0.18;

  const bola1 = new THREE.Mesh(new THREE.SphereGeometry(0.056, 24, 16), massa);
  bola1.name = 'Bola de sorvete';
  bola1.scale.y = 0.85;
  bola1.position.y = 0.205;
  const bola2 = new THREE.Mesh(new THREE.SphereGeometry(0.046, 24, 16), massa);
  bola2.scale.y = 0.85;
  bola2.position.set(0.004, 0.27, 0.003);
  const gota = new THREE.Mesh(new THREE.CapsuleGeometry(0.009, 0.03, 4, 8), massa);
  gota.position.set(0.045, 0.165, 0.012);
  sorvete.add(cone, borda, bola1, bola2, gota);
  sorvete.traverse((o) => { if (o.isMesh) o.castShadow = true; });
  repetirPorTamanho(sorvete);

  // halo luminoso esverdeado para o jogador achar o item no escuro
  const halo = new THREE.Sprite(new THREE.SpriteMaterial({
    map: glowTexture(), color: 0x9fe070, blending: THREE.AdditiveBlending, depthWrite: false, transparent: true, opacity: 0.45,
  }));
  halo.scale.set(0.7, 0.7, 1);
  halo.position.y = 0.17;
  halo.renderOrder = -1;
  sorvete.add(halo);

  const baseY = 0.85;
  sorvete.position.y = baseY;
  root.userData.update = (t) => {
    sorvete.rotation.y = t * 0.9;
    sorvete.position.y = baseY + Math.sin(t * 2) * 0.05;
  };
  return root;
}
