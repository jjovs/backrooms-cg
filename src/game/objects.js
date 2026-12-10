// Objetos novos da Entrega 5: pilha (recarrega a lanterna) e porta de saída com placa "SAÍDA".
import * as THREE from 'three';
import { glowTexture } from '../world/textures.js';

// Pilha grande (tamanho D) flutuando, com halo verde. Coletar recarrega a bateria da lanterna.
export function createBattery() {
  const root = new THREE.Group();
  root.name = 'Pilha';
  const pilha = new THREE.Group();
  root.add(pilha);

  const corpo = new THREE.Mesh(
    new THREE.CylinderGeometry(0.034, 0.034, 0.1, 24),
    new THREE.MeshStandardMaterial({ color: 0x1d1d1d, roughness: 0.4, metalness: 0.3 }),
  );
  const faixa = new THREE.Mesh(
    new THREE.CylinderGeometry(0.0345, 0.0345, 0.045, 24),
    new THREE.MeshStandardMaterial({ color: 0x41d36a, emissive: 0x1f9a3e, emissiveIntensity: 0.9, roughness: 0.5 }),
  );
  faixa.position.y = 0.022;
  const cobre = new THREE.Mesh(
    new THREE.CylinderGeometry(0.034, 0.034, 0.018, 24),
    new THREE.MeshStandardMaterial({ color: 0xc8823c, roughness: 0.25, metalness: 0.9 }),
  );
  cobre.position.y = 0.059;
  const polo = new THREE.Mesh(
    new THREE.CylinderGeometry(0.01, 0.01, 0.012, 16),
    new THREE.MeshStandardMaterial({ color: 0xd9d9d9, roughness: 0.2, metalness: 1 }),
  );
  polo.position.y = 0.074;
  pilha.add(corpo, faixa, cobre, polo);
  pilha.rotation.z = 0.5;
  pilha.traverse((o) => { if (o.isMesh) o.castShadow = true; });

  const halo = new THREE.Sprite(new THREE.SpriteMaterial({
    map: glowTexture(), color: 0x7dff9a, blending: THREE.AdditiveBlending, depthWrite: false, transparent: true,
  }));
  halo.scale.set(0.5, 0.5, 1);
  pilha.add(halo);

  const baseY = 0.9;
  pilha.position.y = baseY;
  root.userData.update = (t) => {
    pilha.rotation.y = t * 1.6;
    pilha.position.y = baseY + Math.sin(t * 2.4) * 0.04;
  };
  return root;
}

function signTexture(text, fg, bg) {
  const c = document.createElement('canvas');
  c.width = 512; c.height = 160;
  const ctx = c.getContext('2d');
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, 512, 160);
  ctx.strokeStyle = fg;
  ctx.lineWidth = 10;
  ctx.strokeRect(10, 10, 492, 140);
  ctx.fillStyle = fg;
  ctx.font = 'bold 92px Arial';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(text, 256, 84);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

// Porta de saída: batente, folha com maçaneta e placa luminosa. Trancada = placa vermelha;
// destrancada (todos os sorvetes coletados) = placa verde. abrir() gira a folha na dobradiça.
// O grupo olha para +Z local (a frente da porta).
export function createExitDoor() {
  const root = new THREE.Group();
  root.name = 'Porta de saída';
  const metal = new THREE.MeshStandardMaterial({ color: 0x8a8577, roughness: 0.45, metalness: 0.6 });
  const folhaMat = new THREE.MeshStandardMaterial({ color: 0x6f6a5a, roughness: 0.55, metalness: 0.5 });
  const W = 1.1, H = 2.15;

  // batente
  const ladoGeo = new THREE.BoxGeometry(0.1, H + 0.1, 0.16);
  for (const s of [-1, 1]) {
    const lado = new THREE.Mesh(ladoGeo, metal);
    lado.position.set(s * (W / 2 + 0.05), (H + 0.1) / 2, 0);
    root.add(lado);
  }
  const topo = new THREE.Mesh(new THREE.BoxGeometry(W + 0.2, 0.1, 0.16), metal);
  topo.position.y = H + 0.05;
  root.add(topo);

  // vão escuro atrás da folha (aparece quando a porta abre) com luz branca "do outro lado"
  const vao = new THREE.Mesh(new THREE.PlaneGeometry(W, H), new THREE.MeshBasicMaterial({ color: 0xfffbea }));
  vao.position.set(0, H / 2, -0.06);
  root.add(vao);

  // folha da porta com pivô na dobradiça (lado -X)
  const dobradica = new THREE.Group();
  dobradica.position.set(-W / 2, 0, 0.02);
  root.add(dobradica);
  const folha = new THREE.Mesh(new THREE.BoxGeometry(W, H, 0.05), folhaMat);
  folha.position.set(W / 2, H / 2, 0);
  dobradica.add(folha);
  const barra = new THREE.Mesh(new THREE.BoxGeometry(W * 0.75, 0.06, 0.06), metal);
  barra.position.set(W / 2, 1.0, 0.05);
  dobradica.add(barra);
  const visor = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.4, 0.052), new THREE.MeshStandardMaterial({ color: 0x1a1a14, roughness: 0.1 }));
  visor.position.set(W / 2, 1.6, 0.002);
  dobradica.add(visor);

  // placa luminosa
  const texTrancada = signTexture('SAÍDA', '#ff4636', '#2a0705');
  const texAberta = signTexture('SAÍDA', '#5dff7d', '#06260c');
  const placaMat = new THREE.MeshBasicMaterial({ map: texTrancada, toneMapped: false });
  const placa = new THREE.Mesh(new THREE.PlaneGeometry(0.75, 0.235), placaMat);
  placa.position.set(0, H + 0.32, 0.03);
  const caixa = new THREE.Mesh(new THREE.BoxGeometry(0.8, 0.28, 0.06), metal);
  caixa.position.set(0, H + 0.32, -0.005);
  root.add(caixa, placa);

  const luz = new THREE.PointLight(0xff3b2a, 1.2, 4, 2);
  luz.position.set(0, H + 0.2, 0.5);
  root.add(luz);
  root.traverse((o) => { if (o.isMesh && o !== placa && o !== vao) { o.castShadow = true; o.receiveShadow = true; } });

  let abrindo = 0, alvo = 0;
  root.userData.setUnlocked = (on) => {
    placaMat.map = on ? texAberta : texTrancada;
    luz.color.set(on ? 0x46ff6a : 0xff3b2a);
  };
  root.userData.open = () => { alvo = 1; };
  root.userData.reset = () => { alvo = 0; abrindo = 0; dobradica.rotation.y = 0; root.userData.setUnlocked(false); };
  root.userData.update = (t, dt) => {
    abrindo += (alvo - abrindo) * (1 - Math.exp(-dt * 3));
    dobradica.rotation.y = -abrindo * 1.9;      // abre para dentro da sala (+Z local)
  };
  return root;
}
