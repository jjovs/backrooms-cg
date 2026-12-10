// ESPREITADOR — inimigo perseguidor.
// Humanoide esquelético de ~2,6 m, curvado para frente, braços que chegam aos joelhos,
// garras nos dedos, mandíbula aberta e olhos vermelhos. Modelo 100% hierárquico:
// raiz → quadril → coluna → (tórax, pescoço → cabeça, ombros → braço → antebraço → mão → dedos)
//                       → pernas (coxa → canela → pé)
import * as THREE from 'three';
import { limb, enableShadows, clamp, lerpAngle } from './parts.js';
import { texture } from '../world/textures.js';
import { repetirPorTamanho } from '../textures/uv.js';

const TORSO_PROFILE = [
  [0.0, -0.02], [0.12, 0.0], [0.11, 0.12], [0.14, 0.25], [0.21, 0.42], [0.235, 0.55],
  [0.225, 0.68], [0.185, 0.8], [0.1, 0.88], [0.055, 0.93], [0.0, 0.935],
];

function torsoRadiusAt(y) {
  for (let i = 1; i < TORSO_PROFILE.length; i++) {
    const [x0, y0] = TORSO_PROFILE[i - 1], [x1, y1] = TORSO_PROFILE[i];
    if (y <= y1) return x0 + ((x1 - x0) * (y - y0)) / (y1 - y0);
  }
  return 0;
}

// Mão com palma, 4 dedos de 2 falanges com garra e polegar
function makeHand(skin, claw, side) {
  const group = new THREE.Group();
  const palm = new THREE.Mesh(new THREE.BoxGeometry(0.085, 0.12, 0.03), skin);
  palm.position.y = -0.06;
  group.add(palm);
  const fingers = [];
  for (let i = 0; i < 4; i++) {
    const f1 = limb(0.12 - Math.abs(i - 1.5) * 0.014, 0.011, 0.009, skin, { radial: 8 });
    f1.pivot.position.set((i - 1.5) * 0.021, -0.12, 0);
    group.add(f1.pivot);
    const f2 = limb(0.1, 0.009, 0.007, skin, { radial: 8 });
    f1.end.add(f2.pivot);
    const c = new THREE.Mesh(new THREE.ConeGeometry(0.0075, 0.065, 6), claw);
    c.rotation.x = Math.PI;
    c.position.y = -0.03;
    f2.end.add(c);
    fingers.push(f1, f2);
  }
  const thumb = limb(0.09, 0.011, 0.009, skin, { radial: 8 });
  thumb.pivot.position.set(-side * 0.045, -0.04, 0.005);
  thumb.pivot.rotation.set(0.3, 0, -side * 0.5);
  group.add(thumb.pivot);
  const tc = new THREE.Mesh(new THREE.ConeGeometry(0.0075, 0.05, 6), claw);
  tc.rotation.x = Math.PI;
  tc.position.y = -0.02;
  thumb.end.add(tc);
  return { group, fingers };
}

export function createStalker() {
  // Entrega 4: pele e osso com textura (a cor do material vira branca para não tingir a imagem).
  // metrosPorRepeticao: tamanho real de uma repetição da textura; repetirPorTamanho() ajusta cada peça.
  const skin = new THREE.MeshStandardMaterial({ map: texture('pele_espreitador'), bumpMap: texture('pele_espreitador', { cor: false }), bumpScale: 1.2, roughness: 0.78 });
  skin.userData.metrosPorRepeticao = 0.45;
  const bone = new THREE.MeshStandardMaterial({ map: texture('osso'), roughness: 0.6 });
  bone.userData.metrosPorRepeticao = 0.2;
  const voidMat = new THREE.MeshStandardMaterial({ color: 0x050303, roughness: 1 });
  const gumMat = new THREE.MeshStandardMaterial({ color: 0x3a0d0d, roughness: 0.45 });
  const eyeMat = new THREE.MeshStandardMaterial({ color: 0x200000, emissive: 0xff2a14, emissiveIntensity: 4 });
  const clawMat = new THREE.MeshStandardMaterial({ color: 0x2a2219, roughness: 0.35 });
  const teethMat = new THREE.MeshStandardMaterial({ map: texture('osso'), color: 0xfff8e8, roughness: 0.3 });
  teethMat.userData.metrosPorRepeticao = 0.2;

  const root = new THREE.Group();
  root.name = 'Espreitador';

  // ---------- quadril e coluna ----------
  const hips = new THREE.Group();
  hips.position.y = 1.295;
  root.add(hips);
  const pelvis = new THREE.Mesh(new THREE.SphereGeometry(0.17, 20, 14), skin);
  pelvis.scale.set(1.25, 0.75, 0.85);
  hips.add(pelvis);

  const spine = new THREE.Group();          // inclinação para frente (corcunda)
  spine.position.y = 0.05;
  spine.rotation.x = 0.35;
  hips.add(spine);

  // ---------- tórax: superfície de revolução achatada no eixo Z ----------
  const chest = new THREE.Group();
  chest.scale.z = 0.72;
  spine.add(chest);
  const torso = new THREE.Mesh(
    new THREE.LatheGeometry(TORSO_PROFILE.map(([x, y]) => new THREE.Vector2(x, y)), 28),
    skin,
  );
  torso.name = 'Tronco';
  chest.add(torso);

  // costelas salientes (arcos de toro só na frente)
  for (let i = 0; i < 5; i++) {
    const y = 0.36 + i * 0.075;
    const rib = new THREE.Mesh(new THREE.TorusGeometry(torsoRadiusAt(y) + 0.002, 0.009, 6, 24, Math.PI * 1.1), bone);
    rib.position.y = y;
    rib.rotation.set(Math.PI / 2, 0, -0.05 * Math.PI);
    chest.add(rib);
  }
  // vértebras aparentes nas costas
  for (let i = 0; i < 9; i++) {
    const y = 0.08 + i * 0.095;
    const v = new THREE.Mesh(new THREE.SphereGeometry(0.03, 10, 8), bone);
    v.position.set(0, y, -torsoRadiusAt(y) + 0.008);
    chest.add(v);
  }

  // crachá de "funcionário" pendurado (detalhe narrativo do jogo)
  const cord = new THREE.Mesh(
    new THREE.TubeGeometry(new THREE.CatmullRomCurve3([
      new THREE.Vector3(-0.07, 0.9, 0.05), new THREE.Vector3(-0.06, 0.7, 0.175),
      new THREE.Vector3(0, 0.57, 0.195), new THREE.Vector3(0.06, 0.7, 0.175),
      new THREE.Vector3(0.07, 0.9, 0.05),
    ]), 24, 0.004, 5),
    new THREE.MeshStandardMaterial({ color: 0x1d3f7a, roughness: 0.6 }),
  );
  const badge = new THREE.Group();
  badge.position.set(0, 0.53, 0.2);
  badge.rotation.x = -0.3;
  // crachá: caixa fina cuja face da frente recebe a imagem inteira (u de 0 a 1 na largura, v na altura);
  // proporção da caixa (0,055 × 0,0825) = proporção da imagem (256 × 384), então nada fica esticado
  const card = new THREE.Mesh(new THREE.BoxGeometry(0.055, 0.0825, 0.004), new THREE.MeshStandardMaterial({ map: texture('cracha', { wrap: false }), roughness: 0.4 }));
  card.name = 'Crachá';
  badge.add(card);
  spine.add(cord, badge);

  // ---------- pescoço e cabeça ----------
  const neck = new THREE.Group();
  neck.position.set(0, 0.9, 0);
  neck.rotation.x = 0.3;                    // pescoço esticado para frente
  spine.add(neck);
  const neckMesh = new THREE.Mesh(new THREE.CylinderGeometry(0.045, 0.06, 0.2, 12), skin);
  neckMesh.position.y = 0.1;
  neck.add(neckMesh);

  const head = new THREE.Group();
  head.position.y = 0.19;
  head.rotation.order = 'YXZ';              // yaw (seguir o jogador) aplicado antes do pitch
  head.rotation.x = -0.6;                   // compensa a inclinação: rosto olha para frente
  neck.add(head);

  const skull = new THREE.Mesh(new THREE.SphereGeometry(0.15, 28, 20), skin);
  skull.name = 'Crânio';
  skull.scale.set(0.85, 1.3, 1.0);
  skull.position.y = 0.17;
  head.add(skull);

  for (const s of [-1, 1]) {
    const socket = new THREE.Mesh(new THREE.SphereGeometry(0.042, 16, 12), voidMat);
    socket.scale.set(1, 0.75, 0.5);
    socket.position.set(s * 0.055, 0.2, 0.128);
    const pupil = new THREE.Mesh(new THREE.SphereGeometry(0.011, 10, 8), eyeMat);
    pupil.position.set(s * 0.055, 0.198, 0.142);
    head.add(socket, pupil);
  }

  // boca: cavidade escura + dentes superiores
  const cavity = new THREE.Mesh(new THREE.SphereGeometry(0.06, 16, 12), gumMat);
  cavity.scale.set(1, 0.9, 0.7);
  cavity.position.set(0, 0.06, 0.1);
  head.add(cavity);
  for (let i = 0; i < 9; i++) {
    const a = Math.PI * (0.18 + (0.64 * i) / 8);
    const tooth = new THREE.Mesh(new THREE.ConeGeometry(0.008, 0.04, 6), teethMat);
    tooth.position.set(Math.cos(a) * 0.065, 0.068, Math.sin(a) * 0.115 + 0.005);
    tooth.rotation.x = Math.PI;
    head.add(tooth);
  }

  // mandíbula articulada, caída (boca aberta)
  const jaw = new THREE.Group();
  jaw.position.set(0, 0.085, 0.0);
  jaw.rotation.x = 0.32;
  head.add(jaw);
  const jawMesh = new THREE.Mesh(new THREE.SphereGeometry(0.1, 20, 12, 0, Math.PI * 2, Math.PI / 2, Math.PI / 2), skin);
  jawMesh.scale.set(0.72, 1.5, 0.95);
  jawMesh.position.z = 0.03;
  const tongue = new THREE.Mesh(new THREE.CircleGeometry(0.1, 20), gumMat);
  tongue.rotation.x = -Math.PI / 2;
  tongue.scale.set(0.7, 0.92, 1);
  tongue.position.set(0, 0.001, 0.03);
  jaw.add(jawMesh, tongue);
  for (let i = 0; i < 9; i++) {
    const a = Math.PI * (0.18 + (0.64 * i) / 8);
    const tooth = new THREE.Mesh(new THREE.ConeGeometry(0.008, 0.04, 6), teethMat);
    tooth.position.set(Math.cos(a) * 0.062, 0.015, Math.sin(a) * 0.088 + 0.03);
    jaw.add(tooth);
  }

  // ---------- braços (longos, chegam abaixo dos joelhos) ----------
  const arms = [];
  for (const s of [1, -1]) {               // s = +1 → lado esquerdo do personagem (+X)
    const shoulder = new THREE.Group();
    shoulder.position.set(s * 0.23, 0.79, 0);
    spine.add(shoulder);
    shoulder.add(new THREE.Mesh(new THREE.SphereGeometry(0.06, 14, 10), skin));

    const upper = limb(0.64, 0.05, 0.038, skin);
    upper.pivot.rotation.set(-0.5, 0, s * 0.14);
    shoulder.add(upper.pivot);
    const fore = limb(0.62, 0.04, 0.028, skin);
    fore.pivot.rotation.x = -0.28;           // cotovelo levemente dobrado
    upper.end.add(fore.pivot);
    const wrist = new THREE.Group();
    wrist.rotation.y = (s * Math.PI) / 2;    // palma voltada para o corpo
    fore.end.add(wrist);
    const hand = makeHand(skin, clawMat, s);
    wrist.add(hand.group);
    arms.push({ s, upper, fore, fingers: hand.fingers });
  }

  // ---------- pernas ----------
  const legs = [];
  for (const s of [1, -1]) {
    const thigh = limb(0.62, 0.075, 0.05, skin);
    thigh.pivot.position.set(s * 0.12, -0.02, 0);
    thigh.pivot.rotation.set(-0.18, 0, s * 0.03);
    hips.add(thigh.pivot);
    const shin = limb(0.62, 0.05, 0.035, skin);
    shin.pivot.rotation.x = 0.3;
    thigh.end.add(shin.pivot);
    legs.push({ s, thigh, shin });
    const ankle = new THREE.Group();
    ankle.rotation.x = -0.12;
    shin.end.add(ankle);
    const foot = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.045, 0.24), skin);
    foot.position.set(0, -0.022, 0.08);
    ankle.add(foot);
    for (let i = -1; i <= 1; i++) {
      const toe = new THREE.Mesh(new THREE.ConeGeometry(0.009, 0.05, 6), clawMat);
      toe.rotation.x = Math.PI / 2;
      toe.position.set(i * 0.025, -0.03, 0.215);
      ankle.add(toe);
    }
  }

  enableShadows(root);
  repetirPorTamanho(root);

  // ---------- animação "idle" (respiração, braços, dedos, cabeça seguindo o jogador) ----------
  const tmp = new THREE.Vector3();
  // Entrega 5: ciclo de caminhada quando persegue o jogador (speed em m/s) e tremor quando atordoado
  let gait = 0;
  root.userData.update = (t, dt, target, speed = 0, stunned = false) => {
    const w = THREE.MathUtils.clamp(speed / 1.8, 0, 1);       // 0 = parado, 1 = andando
    gait += dt * speed * 3.4;
    for (const L of legs) {
      const ph = Math.sin(gait + (L.s > 0 ? 0 : Math.PI));
      L.thigh.pivot.rotation.x = -0.18 + ph * 0.55 * w;
      L.shin.pivot.rotation.x = 0.3 + Math.max(0, -Math.cos(gait + (L.s > 0 ? 0 : Math.PI))) * 0.75 * w;
    }
    hips.position.y = 1.295 - Math.abs(Math.cos(gait)) * 0.05 * w;
    const b = Math.sin(t * 1.6);
    chest.scale.set(1 + b * 0.025, 1 + b * 0.01, 0.72 * (1 + b * 0.04));
    spine.rotation.x = 0.35 + b * 0.02;
    hips.position.x = Math.sin(t * 0.5) * 0.012;

    for (const a of arms) {
      // andando: braços estendidos para frente, tentando agarrar
      a.upper.pivot.rotation.x = -0.5 - w * 0.75 + Math.sin(t * 0.9 + a.s) * 0.06 + Math.sin(gait + (a.s > 0 ? Math.PI : 0)) * 0.12 * w;
      a.upper.pivot.rotation.z = a.s * (0.14 + Math.sin(t * 0.7 + a.s * 2) * 0.03);
      a.fore.pivot.rotation.x = -0.28 + Math.sin(t * 1.1 + a.s) * 0.08;
      a.fingers.forEach((f, i) => {
        f.pivot.rotation.x = (i % 2 ? 0.35 : 0.2) + Math.sin(t * 3 + i * 0.7 + a.s) * 0.18;
      });
    }

    jaw.rotation.x = 0.32 + Math.sin(t * 0.8) * 0.06;

    if (target) {
      root.updateMatrixWorld();
      root.worldToLocal(tmp.copy(target));
      const yaw = clamp(Math.atan2(tmp.x, tmp.z), -1.1, 1.1);
      head.rotation.y = lerpAngle(head.rotation.y, yaw, 1 - Math.exp(-dt * 3));
    }
    const tw = Math.sin(t * 13.7) * Math.sin(t * 0.9);       // espasmos ocasionais
    head.rotation.z = (tw > 0.85 ? (tw - 0.85) * 3 : 0) + Math.sin(t * 0.5) * 0.05;
    if (stunned) { head.rotation.z += Math.sin(t * 40) * 0.12; spine.rotation.x = 0.55; jaw.rotation.x = 0.6; }
  };

  root.userData.description = 'Inimigo perseguidor';
  return root;
}
