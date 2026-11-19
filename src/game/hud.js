// HUD da Entrega 5: pontuação, sorvetes, vidas, tempo, barras de bateria e fôlego, faixa do chefe,
// mensagens, "+pontos" flutuantes, aviso de interação e telas de vitória/derrota.
const $ = (id) => document.getElementById(id);

export function formatTime(s) {
  const m = Math.floor(s / 60), r = Math.floor(s % 60);
  return `${m}:${String(r).padStart(2, '0')}`;
}

// escreve no DOM só quando o valor muda (mexer no DOM todo quadro custa desempenho)
const cache = new Map();
function set(id, prop, value) {
  const k = id + prop;
  if (cache.get(k) === value) return;
  cache.set(k, value);
  if (prop === 'width') $(id).style.width = value;
  else $(id)[prop] = value;
}

export function createHud() {
  let toastTimer = 0, lastScore = null, lastDread = -1;

  return {
    update(st, player, total) {
      if (st.score !== lastScore) {
        $('score').textContent = st.score;
        if (lastScore !== null) { $('score').classList.remove('bump'); void $('score').offsetWidth; $('score').classList.add('bump'); }
        lastScore = st.score;
      }
      set('h-sorvetes', 'textContent', `${st.sorvetes}/${total}`);
      set('h-vidas', 'innerHTML', '♥'.repeat(Math.max(0, st.lives)) + '<s>' + '♥'.repeat(Math.max(0, 3 - st.lives)) + '</s>');
      set('h-tempo', 'textContent', formatTime(st.time));
      set('b-bateria', 'width', `${st.battery.toFixed(0)}%`);
      set('b-bateria', 'className', st.battery < 20 ? 'low' : '');
      set('b-folego', 'width', `${player.stamina.toFixed(0)}%`);
      set('b-folego', 'className', player.exhausted ? 'low' : '');
      set('objetivo', 'textContent', st.sorvetes < total
        ? `Objetivo: colete os ${total} sorvetes de pistache e fuja pela SAÍDA`
        : 'Objetivo: todos os sorvetes! Corra para a SAÍDA no salão sudeste');
      set('objetivo', 'className', st.sorvetes >= total ? 'done' : '');
    },

    prompt(text) {
      set('prompt', 'innerHTML', text || '');
      if (cache.get('prompt-show') !== !!text) { cache.set('prompt-show', !!text); $('prompt').style.display = text ? 'block' : 'none'; }
    },

    // faixa do chefe final (null = esconde)
    chefe(estado) {
      set('chefe', 'className', estado ? 'show' : '');
      set('chefe-estado', 'textContent', estado || '');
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

    // "+100 Sorvete de pistache" subindo no centro da tela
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

    dread(k) {
      const v = Math.round(k * 50) / 50;
      if (v !== lastDread) { lastDread = v; document.body.style.setProperty('--dread', v.toFixed(2)); }
    },

    // tela final com a composição da pontuação
    end(result, st, linhas) {
      $('end-title').textContent = result === 'vitoria' ? 'VOCÊ ESCAPOU' : 'FIM DE JOGO';
      $('end-sub').textContent = result === 'vitoria'
        ? 'Você pegou todos os sorvetes de pistache, fugiu do Espreitador e saiu dos Backrooms.'
        : 'Suas vidas acabaram. Os Backrooms venceram desta vez.';
      $('end').dataset.result = result;
      $('end-table').innerHTML = linhas.map(([a, b]) => `<tr><th>${a}</th><td>${b}</td></tr>`).join('')
        + `<tr class="total"><th>PONTUAÇÃO FINAL</th><td>${st.score}</td></tr>`;
      $('end').classList.add('show');
    },
    hideEnd() { $('end').classList.remove('show'); },
  };
}
