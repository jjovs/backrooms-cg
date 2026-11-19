// HUD da Entrega 5: pontuação, garrafas, vidas, tempo, barras de bateria e fôlego,
// mensagens, "+pontos" flutuantes, aviso de interação e telas de vitória/derrota.
const $ = (id) => document.getElementById(id);

export function formatTime(s) {
  const m = Math.floor(s / 60), r = Math.floor(s % 60);
  return `${m}:${String(r).padStart(2, '0')}`;
}

export function createHud() {
  let toastTimer = 0, lastScore = -1;

  return {
    update(st, player, total) {
      if (st.score !== lastScore) {
        $('score').textContent = st.score;
        if (lastScore >= 0) { $('score').classList.remove('bump'); void $('score').offsetWidth; $('score').classList.add('bump'); }
        lastScore = st.score;
      }
      $('h-garrafas').textContent = `${st.bottles}/${total}`;
      $('h-vidas').innerHTML = '♥'.repeat(st.lives) + '<s>' + '♥'.repeat(Math.max(0, 3 - st.lives)) + '</s>';
      $('h-tempo').textContent = formatTime(st.time);
      $('b-bateria').style.width = `${st.battery.toFixed(1)}%`;
      $('b-bateria').classList.toggle('low', st.battery < 20);
      $('b-folego').style.width = `${player.stamina.toFixed(1)}%`;
      $('b-folego').classList.toggle('low', player.exhausted);
      $('objetivo').textContent = st.bottles < total
        ? `Objetivo: colete as ${total} garrafas de Água de Amêndoa e fuja pela SAÍDA`
        : 'Objetivo: todas as garrafas! Corra para a SAÍDA no salão sudeste';
      $('objetivo').classList.toggle('done', st.bottles >= total);
    },

    prompt(text) {
      $('prompt').innerHTML = text || '';
      $('prompt').style.display = text ? 'block' : 'none';
    },

    toast(text, secs = 2.6, kind = '') {
      const el = $('toast');
      el.textContent = text;
      el.className = `show ${kind}`;
      toastTimer = secs;
    },

    tick(dt) {
      if (toastTimer > 0) { toastTimer -= dt; if (toastTimer <= 0) $('toast').className = ''; }
    },

    // "+100 Água de amêndoa" subindo no centro da tela
    popup(points, label) {
      const el = document.createElement('div');
      el.className = `popup ${points < 0 ? 'neg' : ''}`;
      el.textContent = `${points > 0 ? '+' : ''}${points}  ${label}`;
      $('popups').appendChild(el);
      setTimeout(() => el.remove(), 1600);
    },

    flash() { const el = $('flashfx'); el.classList.remove('on'); void el.offsetWidth; el.classList.add('on'); },

    hurt(text) {
      const el = $('caught');
      el.querySelector('b').textContent = text;
      el.classList.remove('show'); void el.offsetWidth; el.classList.add('show');
    },

    dread(k) { document.body.style.setProperty('--dread', k.toFixed(3)); },

    // tela final com a composição da pontuação
    end(result, st, linhas) {
      $('end-title').textContent = result === 'vitoria' ? 'VOCÊ ESCAPOU' : 'FIM DE JOGO';
      $('end-sub').textContent = result === 'vitoria'
        ? 'Você coletou todas as garrafas e saiu dos Backrooms.'
        : 'Suas vidas acabaram. Os Backrooms venceram desta vez.';
      $('end').dataset.result = result;
      $('end-table').innerHTML = linhas.map(([a, b]) => `<tr><th>${a}</th><td>${b}</td></tr>`).join('')
        + `<tr class="total"><th>PONTUAÇÃO FINAL</th><td>${st.score}</td></tr>`;
      $('end').classList.add('show');
    },
    hideEnd() { $('end').classList.remove('show'); },
  };
}
