// Objetos de cenário (obstáculos e item), todos montados com primitivas do three.js.
import * as THREE from 'three';
import { cardboardTexture, wetSignTexture, bottleLabelTexture, glowTexture } from './textures.js';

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

// Item coletável: garrafa de água de amêndoa (superfície de revolução com LatheGeometry)
export function createAlmondWater() {
  const root = new THREE.Group();
  root.name = 'Água de amêndoa';
  const bottle = new THREE.Group();
  root.add(bottle);

  // perfil (raio, altura) girado em torno do eixo Y
  const profile = [
    [0.0, 0.0], [0.04, 0.0], [0.045, 0.01], [0.045, 0.13],
    [0.036, 0.16], [0.016, 0.19], [0.016, 0.215], [0.0, 0.215],
  ].map(([x, y]) => new THREE.Vector2(x, y));
  const glass = new THREE.MeshStandardMaterial({
    color: 0xf6f0de, roughness: 0.08, metalness: 0, transparent: true, opacity: 0.45,
  });
  const shell = new THREE.Mesh(new THREE.LatheGeometry(profile, 32), glass);

  const liquidProfile = profile.slice(0, 4).map((v) => new THREE.Vector2(v.x * 0.92, v.y * 0.95));
  liquidProfile.push(new THREE.Vector2(0, liquidProfile[3].y));
  const liquid = new THREE.Mesh(
    new THREE.LatheGeometry(liquidProfile, 32),
    new THREE.MeshStandardMaterial({ color: 0xe9ddb8, roughness: 0.3, emissive: 0x3a2e10, emissiveIntensity: 0.4 }),
  );

  const cap = new THREE.Mesh(
    new THREE.CylinderGeometry(0.018, 0.018, 0.022, 20),
    new THREE.MeshStandardMaterial({ color: 0x2a5fa8, roughness: 0.4 }),
  );
  cap.position.y = 0.225;

  const label = new THREE.Mesh(
    new THREE.CylinderGeometry(0.0458, 0.0458, 0.065, 32, 1, true),
    new THREE.MeshStandardMaterial({ map: bottleLabelTexture(), roughness: 0.7 }),
  );
  label.name = 'Rótulo';
  label.position.y = 0.07;
  bottle.add(liquid, shell, cap, label);
  bottle.traverse((o) => { if (o.isMesh) o.castShadow = true; });

  // halo luminoso + luz pontual fraca para chamar a atenção do jogador
  const halo = new THREE.Sprite(new THREE.SpriteMaterial({
    map: glowTexture(), blending: THREE.AdditiveBlending, depthWrite: false, transparent: true,
  }));
  halo.scale.set(0.7, 0.7, 1);
  halo.position.y = 0.11;
  const light = new THREE.PointLight(0xffe7a8, 1.5, 4, 2);
  light.position.y = 0.3;
  bottle.add(halo, light);

  const baseY = 0.95;
  bottle.position.y = baseY;
  root.userData.update = (t) => {
    bottle.rotation.y = t * 0.9;
    bottle.position.y = baseY + Math.sin(t * 2) * 0.05;
  };
  return root;
}
