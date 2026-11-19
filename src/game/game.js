// Regras do jogo (Entrega 5): coleta, bateria da lanterna, flash, inimigos, vidas, pontuação,
// condição de vitória (sair pela porta com as 5 garrafas) e de derrota (perder as 3 vidas).
import * as THREE from 'three';
import { Chaser } from '../chaser.js';
import { createBattery, createExitDoor } from './objects.js';

// Tabela de pontos (também mostrada no menu e no README)
export const PONTOS = {
  garrafa: 100,
  pilha: 25,
  atordoarCachorro: 50,
  atordoarEspreitador: 75,
  perderVida: -150,
  saida: 500,
  bonusPorVida: 200,
  bonusTempo: 2,        // por segundo abaixo de TEMPO_REFERENCIA
};
const TEMPO_REFERENCIA = 300;  // 5 minutos

const VIDAS = 3;
const ALCANCE_COLETA = 1.6;    // m (distância no plano XZ até o item)
const ALCANCE_PORTA = 2.2;
const DRENO_LANTERNA = 1.0;    // % por segundo com a lanterna ligada
const CUSTO_FLASH = 20;        // % de bateria por flash
const RECARGA_PILHA = 45;      // % por pilha
const FLASH_ALCANCE = 10;      // m
const FLASH_ANGULO = 0.42;     // rad (meia abertura do cone que atordoa)
const INVULNERAVEL = 2.5;      // s depois de perder uma vida

export function createGame({ scene, camera, player, level, dog, stalker, flashlight, hud, sfx }) {
  // ---------- coletáveis ----------
  // cada garrafa tinha uma PointLight (Entrega 1); com 5 garrafas isso pesa no shader de todas as
  // superfícies, então no jogo fica só o halo luminoso
  for (const it of level.items) {
    const luzes = [];
    it.traverse((o) => { if (o.isPointLight) luzes.push(o); });
    luzes.forEach((l) => l.removeFromParent());
  }
  const pickups = level.items.map((obj) => ({ obj, kind: 'garrafa', taken: false }));
  for (const c of level.cells.b) {
    const obj = createBattery();
    obj.position.copy(c.pos);
    level.world.add(obj);
    pickups.push({ obj, kind: 'pilha', taken: false });
  }
  const totalGarrafas = pickups.filter((p) => p.kind === 'garrafa').length;

  // ---------- porta de saída (na parede leste da célula E) ----------
  const door = createExitDoor();
  const e = level.markers.E;
  door.position.set(e.x + 1.5 - 0.01, 0, e.z);
  door.rotation.y = -Math.PI / 2;            // frente (+Z local) virada para oeste (-X), para dentro da sala
  level.world.add(door);
  const doorFront = new THREE.Vector3(e.x + 0.6, 0, e.z);

  // ---------- inimigos ----------
  const dogChaser = new Chaser(dog, { speed: 2.3, wakeDistance: 14, catchDistance: 1.1 });
  // o Espreitador é mais lento, mas só acorda quando o jogador chega perto ou pega todas as garrafas
  const stalkerChaser = new Chaser(stalker, { speed: 1.75, wakeDistance: 4.5, catchDistance: 1.3 });
  const inimigos = [
    { nome: 'Cachorro', chaser: dogChaser, obj: dog, altura: 0.6, stun: 4, pontos: PONTOS.atordoarCachorro },
    { nome: 'Espreitador', chaser: stalkerChaser, obj: stalker, altura: 1.7, stun: 3, pontos: PONTOS.atordoarEspreitador },
  ];

  const st = {};
  const baseIntensity = flashlight.intensity;
  let flashPulse = 0, flicker = 0;
  const ray = new THREE.Raycaster();
  const v1 = new THREE.Vector3(), v2 = new THREE.Vector3(), fwd = new THREE.Vector3();

  function reset() {
    Object.assign(st, {
      status: 'jogando', score: 0, lives: VIDAS, bottles: 0, batteries: 0, stuns: 0, stunPoints: 0, catches: 0,
      time: 0, battery: 100, invuln: 0, flashCooldown: 0, endTimer: 0, stalkerAlerted: false,
    });
    for (const p of pickups) { p.taken = false; p.obj.visible = true; }
    dogChaser.reset();
    stalkerChaser.reset();
    door.userData.reset();
    flashlight.visible = true;
    flashlight.intensity = baseIntensity;
    level.setLights(true);
    flicker = 0;
    player.spawn(level.markers.P, Math.PI);
    hud.hideEnd();
  }

  function addScore(pts, label) {
    st.score += pts;               // pode ficar negativa se o jogador perder vidas cedo
    hud.popup(pts, label);
  }

  // ---------- alvo de interação (tecla E): item mais próximo à frente, ou a porta ----------
  function interactionTarget() {
    camera.getWorldDirection(fwd); fwd.y = 0; fwd.normalize();
    let best = null, bestD = Infinity;
    for (const p of pickups) {
      if (p.taken) continue;
      const dx = p.obj.position.x - player.position.x, dz = p.obj.position.z - player.position.z;
      const d = Math.hypot(dx, dz);
      if (d > ALCANCE_COLETA) continue;
      const facing = d < 0.8 || (dx * fwd.x + dz * fwd.z) / d > 0.35;
      if (facing && d < bestD) { best = p; bestD = d; }
    }
    if (best) return best;
    if (Math.hypot(doorFront.x - player.position.x, doorFront.z - player.position.z) < ALCANCE_PORTA) return { kind: 'porta' };
    return null;
  }

  function interact() {
    if (st.status !== 'jogando') return;
    const alvo = interactionTarget();
    if (!alvo) return;
    if (alvo.kind === 'porta') {
      if (st.bottles < totalGarrafas) {
        sfx.trancada();
        hud.toast(`A porta está trancada: faltam ${totalGarrafas - st.bottles} garrafa(s)`, 2.4, 'warn');
        return;
      }
      vencer();
      return;
    }
    alvo.taken = true;
    alvo.obj.visible = false;
    if (alvo.kind === 'garrafa') {
      st.bottles++;
      sfx.pegarGarrafa();
      addScore(PONTOS.garrafa, 'Água de amêndoa');
      if (st.bottles === totalGarrafas) {
        door.userData.setUnlocked(true);
        sfx.destrancou();
        sfx.despertar();
        stalkerChaser.awake = true;
        st.stalkerAlerted = true;
        flicker = 2.2;
        hud.toast('A porta destrancou... e algo acordou no salão sudeste', 3.5, 'danger');
      } else {
        hud.toast(`Água de amêndoa: ${st.bottles}/${totalGarrafas}`, 1.8);
      }
    } else {
      st.batteries++;
      st.battery = Math.min(100, st.battery + RECARGA_PILHA);
      if (!flashlight.visible && st.battery > 0) flashlight.visible = true;
      sfx.pegarPilha();
      addScore(PONTOS.pilha, 'Pilha');
      hud.toast(`Lanterna recarregada (+${RECARGA_PILHA}%)`, 1.8);
    }
  }

  // ---------- lanterna ----------
  function toggleFlashlight() {
    if (st.status !== 'jogando') return;
    if (!flashlight.visible && st.battery <= 0) { sfx.falhou(); hud.toast('Sem bateria: procure uma pilha', 2, 'warn'); return; }
    flashlight.visible = !flashlight.visible;
  }

  // Flash: descarga forte da lanterna. Atordoa os inimigos dentro do cone de luz e com linha de visão.
  function flash() {
    if (st.status !== 'jogando' || st.flashCooldown > 0) return;
    if (st.battery < CUSTO_FLASH) { sfx.falhou(); hud.toast(`Bateria insuficiente para o flash (precisa de ${CUSTO_FLASH}%)`, 2, 'warn'); return; }
    st.battery -= CUSTO_FLASH;
    st.flashCooldown = 1.2;
    flashlight.visible = true;
    flashPulse = 1;
    sfx.flash();
    hud.flash();

    camera.getWorldDirection(fwd);
    for (const en of inimigos) {
      v1.copy(en.obj.position); v1.y += en.altura;
      v2.subVectors(v1, camera.position);
      const dist = v2.length();
      v2.normalize();
      if (dist > FLASH_ALCANCE || fwd.angleTo(v2) > FLASH_ANGULO) continue;
      ray.set(camera.position, v2);
      ray.far = dist;
      if (ray.intersectObjects(level.occluders, false).length) continue;   // atrás de parede ou pilar
      const valePonto = en.chaser.awake && en.chaser.stunned <= 0;
      en.chaser.stun(en.stun);
      st.stuns++;
      sfx.atordoou();
      if (valePonto) { st.stunPoints += en.pontos; addScore(en.pontos, `${en.nome} atordoado`); }
      hud.toast(`${en.nome} atordoado por ${en.stun} s`, 2);
    }
  }

  function perderVida(quem) {
    st.lives--;
    st.catches++;
    sfx.dano();
    hud.hurt(`${quem} pegou você`);
    addScore(PONTOS.perderVida, 'Vida perdida');
    if (st.lives <= 0) { perder(); return; }
    // volta ao início; o Cachorro volta a dormir e o Espreitador volta ao salão (acordado se já estava)
    player.spawn(level.markers.P, Math.PI);
    const acordado = stalkerChaser.awake && st.stalkerAlerted;
    dogChaser.reset();
    stalkerChaser.reset();
    stalkerChaser.awake = acordado;
    st.invuln = INVULNERAVEL;
    hud.toast(`Você perdeu uma vida (restam ${st.lives})`, 2.6, 'danger');
  }

  function linhasPlacar(vitoria) {
    const l = [
      [`Garrafas coletadas (${st.bottles} × ${PONTOS.garrafa})`, `+${st.bottles * PONTOS.garrafa}`],
      [`Pilhas coletadas (${st.batteries} × ${PONTOS.pilha})`, `+${st.batteries * PONTOS.pilha}`],
      [`Inimigos atordoados (${st.stuns}×)`, `+${st.stunPoints}`],
      [`Vidas perdidas (${st.catches} × ${-PONTOS.perderVida})`, `${st.catches ? '−' : ''}${st.catches * -PONTOS.perderVida}`],
    ];
    if (vitoria) {
      l.push([`Saída alcançada`, `+${PONTOS.saida}`]);
      l.push([`Bônus de vidas (${st.lives} × ${PONTOS.bonusPorVida})`, `+${st.lives * PONTOS.bonusPorVida}`]);
      l.push([`Bônus de tempo (${Math.floor(st.time)} s)`, `+${Math.max(0, Math.round((TEMPO_REFERENCIA - st.time) * PONTOS.bonusTempo))}`]);
    }
    l.push([`Tempo de partida`, `${Math.floor(st.time / 60)}:${String(Math.floor(st.time % 60)).padStart(2, '0')}`]);
    return l;
  }

  function vencer() {
    st.status = 'vitoria';
    door.userData.open();
    sfx.vitoria();
    const bonusTempo = Math.max(0, Math.round((TEMPO_REFERENCIA - st.time) * PONTOS.bonusTempo));
    st.score += PONTOS.saida + st.lives * PONTOS.bonusPorVida + bonusTempo;
    hud.popup(PONTOS.saida, 'Saída!');
    st.endTimer = 1.4;           // deixa a porta abrir antes da tela final
  }

  function perder() {
    st.status = 'derrota';
    sfx.derrota();
    st.endTimer = 1.0;
  }

  // ---------- atualização por quadro ----------
  function update(dt, t, playing) {
    for (const p of pickups) if (!p.taken) p.obj.userData.update(t);
    door.userData.update(t, dt);

    // fim de partida: espera a animação e mostra o placar
    if (st.status !== 'jogando') {
      if (st.endTimer > 0) {
        st.endTimer -= dt;
        if (st.endTimer <= 0) hud.end(st.status, st, linhasPlacar(st.status === 'vitoria'));
      }
      for (const en of inimigos) en.obj.userData.update(t, dt, camera.position, 0, en.chaser.stunned > 0);
      hud.update(st, player, totalGarrafas);
      return;
    }

    if (playing) {
      st.time += dt;
      st.flashCooldown = Math.max(0, st.flashCooldown - dt);
      st.invuln = Math.max(0, st.invuln - dt);

      // bateria: drena com a lanterna ligada; zerou = apaga
      if (flashlight.visible) {
        st.battery = Math.max(0, st.battery - DRENO_LANTERNA * dt);
        if (st.battery <= 0) { flashlight.visible = false; sfx.falhou(); hud.toast('A lanterna apagou: sem bateria', 2.4, 'warn'); }
      }

      // inimigos: perseguição com BFS; encostou = perde uma vida (fora do tempo de invulnerabilidade)
      for (const en of inimigos) {
        const pegou = en.chaser.update(dt, camera.position);
        if (en === inimigos[1] && en.chaser.awake && !st.stalkerAlerted) {
          st.stalkerAlerted = true;
          sfx.despertar();
          hud.toast('O Espreitador notou você!', 2.4, 'danger');
        }
        if (pegou && st.invuln <= 0) { perderVida(en.nome); break; }
      }
    }

    // lanterna: pulso do flash e piscar com bateria fraca
    flashPulse = Math.max(0, flashPulse - dt * 3.5);
    let k = 1 + flashPulse * 7;
    if (st.battery < 15 && st.battery > 0) k *= 0.55 + 0.45 * (Math.sin(t * 23) * Math.sin(t * 7.3) > -0.3 ? 1 : 0.2);
    flashlight.intensity = baseIntensity * k;

    // luzes do teto piscam quando o Espreitador desperta
    if (flicker > 0) {
      flicker -= dt;
      level.setLights(flicker <= 0 || Math.sin(t * 31) * Math.sin(t * 11) > 0);
    }

    for (const en of inimigos) en.obj.userData.update(t, dt, camera.position, playing ? en.chaser.currentSpeed : 0, en.chaser.stunned > 0);

    // aviso de interação
    const alvo = playing ? interactionTarget() : null;
    if (!alvo) hud.prompt('');
    else if (alvo.kind === 'porta') hud.prompt(st.bottles < totalGarrafas
      ? `<kbd>E</kbd> Abrir a porta <span class="warn">(trancada: ${st.bottles}/${totalGarrafas} garrafas)</span>`
      : '<kbd>E</kbd> Abrir a porta de SAÍDA');
    else hud.prompt(alvo.kind === 'garrafa' ? '<kbd>E</kbd> Pegar Água de Amêndoa' : '<kbd>E</kbd> Pegar pilha');

    // vinheta vermelha com o inimigo acordado mais próximo
    let dmin = Infinity;
    for (const en of inimigos) if (en.chaser.awake) dmin = Math.min(dmin, en.obj.position.distanceTo(v1.set(camera.position.x, 0, camera.position.z)));
    hud.dread(playing ? THREE.MathUtils.clamp(1 - (dmin - 2) / 6, 0, 1) : 0);
    hud.tick(dt);
    hud.update(st, player, totalGarrafas);
  }

  reset();
  return {
    state: st, pickups, door, inimigos, dogChaser, stalkerChaser, totalGarrafas,
    reset, interact, flash, toggleFlashlight, update, interactionTarget,
    get over() { return st.status !== 'jogando'; },
  };
}
