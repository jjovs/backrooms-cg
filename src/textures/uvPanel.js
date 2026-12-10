// Painel das coordenadas UV (tecla G): desenha, por cima da imagem da textura, os triângulos da malha
// escolhida no espaço da textura (UV × repeat + offset). Cada triângulo branco é uma face do modelo
// "planificada": é exatamente o pedaço da imagem que vai cobrir aquela face.
export function criarPainelUV(container, entradas) {
  const W = 360;
  const box = document.createElement('div');
  box.id = 'uv-panel';
  box.innerHTML = '<div class="uv-tag"></div><h3></h3><canvas width="360" height="360"></canvas><table></table>';
  container.appendChild(box);
  const cv = box.querySelector('canvas'), ctx = cv.getContext('2d');
  let atual = -1;

  function desenhar() {
    const e = entradas[atual];
    const mesh = e.mesh, map = e.map ?? mesh.material.map, geo = mesh.geometry;
    const uv = geo.attributes.uv, idx = geo.index;
    const rep = map ? map.repeat : { x: 1, y: 1 }, off = map ? map.offset : { x: 0, y: 0 };
    const pts = new Float32Array(uv.count * 2);
    let u0 = Infinity, v0 = Infinity, u1 = -Infinity, v1 = -Infinity;
    for (let i = 0; i < uv.count; i++) {
      const u = uv.getX(i) * rep.x + off.x, v = uv.getY(i) * rep.y + off.y;
      pts[i * 2] = u; pts[i * 2 + 1] = v;
      u0 = Math.min(u0, u); u1 = Math.max(u1, u); v0 = Math.min(v0, v); v1 = Math.max(v1, v);
    }
    // enquadra a área usada, alinhada a repetições inteiras da imagem
    const a0 = Math.floor(u0), a1 = Math.max(a0 + 1, Math.ceil(u1)), b0 = Math.floor(v0), b1 = Math.max(b0 + 1, Math.ceil(v1));
    const span = Math.max(a1 - a0, b1 - b0), px = W / span;
    const X = (u) => (u - a0) * px, Y = (v) => W - (v - b0) * px;
    ctx.fillStyle = '#111'; ctx.fillRect(0, 0, W, W);
    const img = map?.image;
    if (img && img.width) {
      ctx.globalAlpha = 0.9;
      for (let a = a0; a < a0 + span; a++) for (let b = b0; b < b0 + span; b++) ctx.drawImage(img, X(a), Y(b + 1), px, px);
      ctx.globalAlpha = 1;
    }
    ctx.strokeStyle = 'rgba(255,255,255,0.18)'; ctx.lineWidth = 1;
    for (let a = 0; a <= span; a++) { ctx.beginPath(); ctx.moveTo(a * px, 0); ctx.lineTo(a * px, W); ctx.moveTo(0, a * px); ctx.lineTo(W, a * px); ctx.stroke(); }
    ctx.strokeStyle = e.cor || 'rgba(255,255,255,0.85)'; ctx.lineWidth = 0.8;
    ctx.beginPath();
    const tri = idx ? idx.count / 3 : uv.count / 3;
    for (let t = 0; t < tri; t++) {
      const i0 = idx ? idx.getX(t * 3) : t * 3, i1 = idx ? idx.getX(t * 3 + 1) : t * 3 + 1, i2 = idx ? idx.getX(t * 3 + 2) : t * 3 + 2;
      ctx.moveTo(X(pts[i0 * 2]), Y(pts[i0 * 2 + 1]));
      ctx.lineTo(X(pts[i1 * 2]), Y(pts[i1 * 2 + 1]));
      ctx.lineTo(X(pts[i2 * 2]), Y(pts[i2 * 2 + 1]));
      ctx.closePath();
    }
    ctx.stroke();
    const f = (v) => v.toFixed(2).replace('.', ',');
    box.querySelector('.uv-tag').textContent = `Coordenadas UV · ${atual + 1}/${entradas.length} · tecla G`;
    box.querySelector('h3').textContent = e.nome;
    box.querySelector('table').innerHTML = `
      <tr><th>Geometria</th><td>${e.geometria}</td></tr>
      <tr><th>Textura</th><td>${map ? map.name + '.png' : '—'} · repeat ${f(rep.x)} × ${f(rep.y)}</td></tr>
      <tr><th>Vértices / triângulos</th><td>${uv.count} / ${tri}</td></tr>
      <tr><th>Faixa (u, v) na textura</th><td>u ${f(u0)} a ${f(u1)} · v ${f(v0)} a ${f(v1)}</td></tr>
      <tr><th>Mapeamento</th><td>${e.mapeamento}</td></tr>`;
  }

  return {
    get aberto() { return atual >= 0; },
    proximo() {
      atual = atual + 1 >= entradas.length ? -1 : atual + 1;
      box.classList.toggle('show', atual >= 0);
      if (atual >= 0) desenhar();
      return atual >= 0 ? entradas[atual] : null;
    },
    mostrar(i) { atual = i; box.classList.toggle('show', i >= 0); if (i >= 0) desenhar(); return entradas[i]; },
    atualizar() { if (atual >= 0) desenhar(); },
  };
}
