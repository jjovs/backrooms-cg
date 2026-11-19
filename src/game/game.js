// Regras do jogo (Entrega 5): coleta, bateria da lanterna, flash, inimigos, vidas, pontuação,
// chefe final (o Espreitador surge quando o jogador pega o 4º sorvete), condição de vitória (sair pela
// porta com os 5 sorvetes de pistache) e de derrota (perder as 3 vidas).
import * as THREE from 'three';
import { Chaser, cellOf, distanciasBFS } from '../chaser.js';
import { cellCenter } from '../world/map.js';
import { createBattery, createExitDoor } from './objects.js';

// Tabela de pontos (também mostrada no menu e no README)
export const PONTOS = {
  sorvete: 100,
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
const SORVETES_CHEFE = 4;      // o chefe final aparece quando o jogador pega este sorvete
const CHEFE_DISTANCIA = 5;     // células de caminho (BFS) entre o jogador e o lugar onde o chefe surge
const CHEFE_SURGIR = 1.6;      // s que ele leva para sair do chão

export function createGame({ scene, camera, player, level, dog, stalker, flashlight, hud, sfx }) {
  // ---------- coletáveis: sorvetes de pistache (células I) e pilhas (células b) ----------
  const pickups = level.items.map((obj) => ({ obj, kind: 'sorvete', taken: false }));
  for (const c of level.cells.b) {
    const obj = createBattery();
    obj.position.copy(c.pos);
    level.world.add(obj);
    pickups.push({ obj, kind: 'pilha', taken: false });
  }
  const totalSorvetes = pickups.filter((p) => p.kind === 'sorvete').length;

  // ---------- porta de saída (na parede leste da célula E) ----------
  const door = createExitDoor();
  const e = level.markers.E;
  door.position.set(e.x + 1.5 - 0.01, 0, e.z);
  door.rotation.y = -Math.PI / 2;            // frente (+Z local) virada para oeste (-X), para dentro da sala
  level.world.add(door);
  const doorFront = new THREE.Vector3(e.x + 0.6, 0, e.z);

  // ---------- inimigos ----------
  const dogChaser = new Chaser(dog, { speed: 2.3, wakeDistance: 14, catchDistance: 1.1 });
  // Chefe final: o Espreitador fica fora do mapa até o 4º sorvete; aí surge do chão e caça o jogador
  const stalkerChaser = new Chaser(stalker, { speed: 2.0, wakeDistance: 0, catchDistance: 1.3 });
  const inimigos = [
    { nome: 'Cachorro', chaser: dogChaser, obj: dog, altura: 0.6, stun: 4, pontos: PONTOS.atordoarCachorro },
    { nome: 'Espreitador', chaser: stalkerChaser, obj: stalker, altura: 1.7, stun: 3, pontos: PONTOS.atordoarEspreitador },
  ];

  const st = {};
  const baseIntensity = flashlight.intensity;
  let flashPulse = 0, flicker = 0;
  // a lanterna fica sempre na cena: ligar/desligar muda só a intensidade, para o three.js não
  // recompilar os shaders de todos os materiais a cada toque no F (isso travava o jogo)
  let lanternaLigada = true;
  const ray = new THREE.Raycaster();
  const v1 = new THREE.Vector3(), v2 = new THREE.Vector3(), fwd = new THREE.Vector3();

  function reset() {
    Object.assign(st, {
      status: 'jogando', score: 0, lives: VIDAS, sorvetes: 0, batteries: 0, stuns: 0, stunPoints: 0, catches: 0, perdidos: 0,
      time: 0, battery: 100, invuln: 0, flashCooldown: 0, endTimer: 0, chefeAtivo: false, chefeSurgindo: 0,
    });
    for (const p of pickups) { p.taken = false; p.obj.visible = true; }
    dogChaser.reset();
    stalkerChaser.reset();
    stalker.visible = false;
    hud.chefe(null);
    door.userData.reset();
    lanternaLigada = true;
    flashlight.intensity = baseIntensity;
    level.setLights(true);
    flicker = 0;
    player.spawn(level.markers.P, Math.PI);
    hud.hideEnd();
  }

  // a pontuação nunca fica negativa: a penalidade tira só o que o jogador tem (e o placar final
  // mostra o quanto foi tirado de fato)
  function addScore(pts, label) {
    const aplicado = Math.max(pts, -st.score);
    st.score += aplicado;
    if (aplicado < 0) st.perdidos -= aplicado;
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
      if (st.sorvetes < totalSorvetes) {
        sfx.trancada();
        hud.toast(`A porta está trancada: faltam ${totalSorvetes - st.sorvetes} sorvete(s)`, 2.4, 'warn');
        return;
      }
      vencer();
      return;
    }
    alvo.taken = true;
    alvo.obj.visible = false;
    if (alvo.kind === 'sorvete') {
      st.sorvetes++;
      sfx.pegarSorvete();
      addScore(PONTOS.sorvete, 'Sorvete de pistache');
      if (st.sorvetes === SORVETES_CHEFE) {
        surgirChefe();
      } else if (st.sorvetes === totalSorvetes) {
        door.userData.setUnlocked(true);
        sfx.destrancou();
        hud.toast('A porta de SAÍDA destrancou! Fuja do Espreitador', 3.2, 'danger');
      } else {
        hud.toast(`Sorvete de pistache: ${st.sorvetes}/${totalSorvetes}`, 1.8);
      }
    } else {
      st.batteries++;
      st.battery = Math.min(100, st.battery + RECARGA_PILHA);
      if (st.battery > 0) lanternaLigada = true;
      sfx.pegarPilha();
      addScore(PONTOS.pilha, 'Pilha');
      hud.toast(`Lanterna recarregada (+${RECARGA_PILHA}%)`, 1.8);
    }
  }

  // ---------- lanterna ----------
  function toggleFlashlight() {
    if (st.status !== 'jogando') return;
    if (!lanternaLigada && st.battery <= 0) { sfx.falhou(); hud.toast('Sem bateria: procure uma pilha', 2, 'warn'); return; }
    lanternaLigada = !lanternaLigada;
  }

  // ---------- chefe final ----------
  // Surge a algumas células de caminho (BFS) do jogador: de preferência num lugar que o jogador
  // enxerga (sem parede no meio) e a mais de 7 m, para dar tempo de reagir e ver ele saindo do chão.
  const olho = new THREE.Vector3(), alvoChefe = new THREE.Vector3();
  function lugarDoChefe() {
    const dist = distanciasBFS(cellOf(player.position));
    let melhor = null, nota = Infinity;
    olho.set(player.position.x, 1.6, player.position.z);
    for (const [k, d] of dist) {
      if (d < 3 || d > 8) continue;
      const c = cellCenter(k.col, k.row);
      alvoChefe.set(c.x, 1.6, c.z);
      const reta = olho.distanceTo(alvoChefe);
      v2.subVectors(alvoChefe, olho).normalize();
      ray.set(olho, v2); ray.far = reta;
      const visivel = reta > 7 && ray.intersectObjects(level.occluders, false).length === 0;
      const n = Math.abs(d - CHEFE_DISTANCIA) + (visivel ? 0 : 10);
      if (n < nota) { nota = n; melhor = c; }
    }
    return melhor ?? level.markers.B.clone();
  }

  function posicionarChefe() {
    const p = lugarDoChefe();
    stalker.position.set(p.x, -2.8, p.z);           // começa enterrado e sobe (ver update)
    stalker.rotation.y = Math.atan2(player.position.x - p.x, player.position.z - p.z);
    stalkerChaser.path = [];
    stalkerChaser.stunned = 0;
    st.chefeSurgindo = CHEFE_SURGIR;
  }

  function surgirChefe() {
    st.chefeAtivo = true;
    stalker.visible = true;
    stalkerChaser.awake = true;
    posicionarChefe();
    flicker = 2.4;
    sfx.despertar();
    hud.toast(`CHEFE FINAL: o Espreitador apareceu! (${st.sorvetes}/${totalSorvetes} sorvetes)`, 3.4, 'danger');
  }

  // Flash: descarga forte da lanterna. Atordoa os inimigos dentro do cone de luz e com linha de visão.
  function flash() {
    if (st.status !== 'jogando' || st.flashCooldown > 0) return;
    if (st.battery < CUSTO_FLASH) { sfx.falhou(); hud.toast(`Bateria insuficiente para o flash (precisa de ${CUSTO_FLASH}%)`, 2, 'warn'); return; }
    st.battery -= CUSTO_FLASH;
    st.flashCooldown = 1.2;
    flashPulse = 1;
    sfx.flash();
    hud.flash();

    camera.getWorldDirection(fwd);
    for (const en of inimigos) {
      if (!en.obj.visible) continue;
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
    // volta ao início; o Cachorro volta a dormir e o chefe (se já apareceu) surge de novo longe do jogador
    player.spawn(level.markers.P, Math.PI);
    dogChaser.reset();
    if (st.chefeAtivo) posicionarChefe();
    st.invuln = INVULNERAVEL;
    hud.toast(`Você perdeu uma vida (restam ${st.lives})`, 2.6, 'danger');
  }

  function linhasPlacar(vitoria) {
    const l = [
      [`Sorvetes coletados (${st.sorvetes} × ${PONTOS.sorvete})`, `+${st.sorvetes * PONTOS.sorvete}`],
      [`Pilhas coletadas (${st.batteries} × ${PONTOS.pilha})`, `+${st.batteries * PONTOS.pilha}`],
      [`Inimigos atordoados (${st.stuns}×)`, `+${st.stunPoints}`],
      [`Vidas perdidas (${st.catches}×, até ${-PONTOS.perderVida} cada)`, `${st.perdidos ? '−' : ''}${st.perdidos}`],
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
    hud.chefe(null);
    door.userData.open();
    sfx.vitoria();
    const bonusTempo = Math.max(0, Math.round((TEMPO_REFERENCIA - st.time) * PONTOS.bonusTempo));
    st.score += PONTOS.saida + st.lives * PONTOS.bonusPorVida + bonusTempo;
    hud.popup(PONTOS.saida, 'Saída!');
    st.endTimer = 1.4;           // deixa a porta abrir antes da tela final
  }

  function perder() {
    st.status = 'derrota';
    hud.chefe(null);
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
      hud.update(st, player, totalSorvetes);
      return;
    }

    if (playing) {
      st.time += dt;
      st.flashCooldown = Math.max(0, st.flashCooldown - dt);
      st.invuln = Math.max(0, st.invuln - dt);

      // bateria: drena com a lanterna ligada; zerou = apaga
      if (lanternaLigada) {
        st.battery = Math.max(0, st.battery - DRENO_LANTERNA * dt);
        if (st.battery <= 0) { lanternaLigada = false; sfx.falhou(); hud.toast('A lanterna apagou: sem bateria', 2.4, 'warn'); }
      }

      // chefe saindo do chão: fica parado enquanto sobe
      if (st.chefeSurgindo > 0) {
        st.chefeSurgindo = Math.max(0, st.chefeSurgindo - dt);
        const k = 1 - st.chefeSurgindo / CHEFE_SURGIR;
        stalker.position.y = -2.8 * (1 - k) * (1 - k);
      }

      // inimigos: perseguição com BFS; encostou = perde uma vida (fora do tempo de invulnerabilidade)
      for (const en of inimigos) {
        if (en.chaser === stalkerChaser && (!st.chefeAtivo || st.chefeSurgindo > 0)) continue;
        const pegou = en.chaser.update(dt, camera.position);
        if (pegou && st.invuln <= 0) { perderVida(en.nome); break; }
      }
    }

    // lanterna: pulso do flash e piscar com bateria fraca
    flashPulse = Math.max(0, flashPulse - dt * 3.5);
    let k = 1 + flashPulse * 7;
    if (st.battery < 15 && st.battery > 0) k *= 0.55 + 0.45 * (Math.sin(t * 23) * Math.sin(t * 7.3) > -0.3 ? 1 : 0.2);
    flashlight.intensity = lanternaLigada || flashPulse > 0 ? baseIntensity * k : 0;

    // luzes do teto piscam quando o Espreitador desperta
    if (flicker > 0) {
      flicker -= dt;
      level.setLights(flicker <= 0 || Math.sin(t * 31) * Math.sin(t * 11) > 0);
    }

    for (const en of inimigos) if (en.obj.visible) en.obj.userData.update(t, dt, camera.position, playing ? en.chaser.currentSpeed : 0, en.chaser.stunned > 0);

    // faixa do chefe no HUD
    if (st.chefeAtivo) hud.chefe(st.chefeSurgindo > 0 ? 'surgindo…' : stalkerChaser.stunned > 0 ? `atordoado (${Math.ceil(stalkerChaser.stunned)} s)` : 'caçando você');

    // aviso de interação
    const alvo = playing ? interactionTarget() : null;
    if (!alvo) hud.prompt('');
    else if (alvo.kind === 'porta') hud.prompt(st.sorvetes < totalSorvetes
      ? `<kbd>E</kbd> Abrir a porta <span class="warn">(trancada: ${st.sorvetes}/${totalSorvetes} sorvetes)</span>`
      : '<kbd>E</kbd> Abrir a porta de SAÍDA');
    else hud.prompt(alvo.kind === 'sorvete' ? '<kbd>E</kbd> Pegar sorvete de pistache' : '<kbd>E</kbd> Pegar pilha');

    // vinheta vermelha com o inimigo acordado mais próximo
    let dmin = Infinity;
    for (const en of inimigos) if (en.chaser.awake && en.obj.visible) dmin = Math.min(dmin, en.obj.position.distanceTo(v1.set(camera.position.x, 0, camera.position.z)));
    hud.dread(playing ? THREE.MathUtils.clamp(1 - (dmin - 2) / 6, 0, 1) : 0);
    hud.tick(dt);
    hud.update(st, player, totalSorvetes);
  }

  reset();
  return {
    state: st, pickups, door, inimigos, dogChaser, stalkerChaser, totalSorvetes, SORVETES_CHEFE,
    reset, interact, flash, toggleFlashlight, update, interactionTarget,
    get over() { return st.status !== 'jogando'; },
    get lanternaLigada() { return lanternaLigada; },
  };
}
