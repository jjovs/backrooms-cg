// Texturas procedurais geradas em <canvas> — nenhuma imagem externa é usada.
import * as THREE from 'three';

// Gerador pseudoaleatório com semente (mulberry32): mesma semente => mesma textura.
export function rng(seed) {
  return function () {
    seed |= 0; seed = (seed + 0x6d2b79f5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function makeCanvas(w, h) {
  const c = document.createElement('canvas');
  c.width = w; c.height = h;
  return [c, c.getContext('2d')];
}

function toTexture(canvas, rx = 1, ry = 1) {
  const t = new THREE.CanvasTexture(canvas);
  t.colorSpace = THREE.SRGBColorSpace;
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.repeat.set(rx, ry);
  t.anisotropy = 8;
  return t;
}

// Ruído por pixel (dá a "sujeira" e granulação das superfícies)
function addNoise(ctx, w, h, amount, r) {
  const img = ctx.getImageData(0, 0, w, h);
  const d = img.data;
  for (let i = 0; i < d.length; i += 4) {
    const n = (r() - 0.5) * amount;
    d[i] += n; d[i + 1] += n; d[i + 2] += n * 0.8;
  }
  ctx.putImageData(img, 0, 0);
}

function stain(ctx, x, y, rad, rgba) {
  const g = ctx.createRadialGradient(x, y, rad * 0.15, x, y, rad);
  g.addColorStop(0, rgba);
  g.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.fillStyle = g;
  ctx.fillRect(x - rad, y - rad, rad * 2, rad * 2);
}

// Papel de parede amarelo com listras verticais e losangos (1 repetição = 1,5 m)
export function wallpaperTexture() {
  const S = 512, [c, ctx] = makeCanvas(S, S), r = rng(7);
  ctx.fillStyle = '#c9b45c';
  ctx.fillRect(0, 0, S, S);
  const stripe = S / 8;
  for (let i = 0; i < 8; i++) {
    ctx.fillStyle = i % 2 ? 'rgba(255,240,170,0.12)' : 'rgba(120,95,20,0.08)';
    ctx.fillRect(i * stripe, 0, stripe, S);
    ctx.fillStyle = 'rgba(110,90,30,0.28)';
    ctx.fillRect(i * stripe, 0, 2, S);
  }
  ctx.strokeStyle = 'rgba(120,95,30,0.35)';
  ctx.lineWidth = 2;
  for (let i = 0; i < 8; i += 2) {
    for (let y = 0; y < S; y += 48) {
      const cx = i * stripe + stripe / 2, cy = y + 24;
      ctx.beginPath();
      ctx.moveTo(cx, cy - 12); ctx.lineTo(cx + 9, cy);
      ctx.lineTo(cx, cy + 12); ctx.lineTo(cx - 9, cy);
      ctx.closePath(); ctx.stroke();
    }
  }
  addNoise(ctx, S, S, 18, r);
  for (let i = 0; i < 6; i++) {
    stain(ctx, r() * S, S * 0.4 + r() * S * 0.6, 30 + r() * 90, 'rgba(105,78,20,0.20)');
  }
  return toTexture(c);
}

// Carpete úmido marrom-amarelado (1 repetição = 2 m)
export function carpetTexture() {
  const S = 512, [c, ctx] = makeCanvas(S, S), r = rng(21);
  ctx.fillStyle = '#86743a';
  ctx.fillRect(0, 0, S, S);
  addNoise(ctx, S, S, 46, r);
  for (let i = 0; i < 2500; i++) {
    ctx.fillStyle = r() > 0.5 ? 'rgba(60,48,15,0.25)' : 'rgba(190,170,100,0.18)';
    ctx.fillRect(r() * S, r() * S, 1 + r() * 2, 1 + r() * 2);
  }
  for (let i = 0; i < 5; i++) stain(ctx, r() * S, r() * S, 25 + r() * 70, 'rgba(55,40,12,0.35)');
  return toTexture(c);
}

// Placa de forro de teto (1 repetição = 0,6 m)
export function ceilingTexture() {
  const S = 256, [c, ctx] = makeCanvas(S, S), r = rng(3);
  ctx.fillStyle = '#d8d1b2';
  ctx.fillRect(0, 0, S, S);
  addNoise(ctx, S, S, 14, r);
  for (let i = 0; i < 400; i++) {
    ctx.fillStyle = 'rgba(90,85,60,0.45)';
    ctx.fillRect(r() * S, r() * S, 1.5, 1.5);
  }
  ctx.strokeStyle = '#968e70';
  ctx.lineWidth = 4;
  ctx.strokeRect(0, 0, S, S);
  return toTexture(c);
}

// Papelão das caixas, com fita adesiva
export function cardboardTexture() {
  const S = 256, [c, ctx] = makeCanvas(S, S), r = rng(11);
  ctx.fillStyle = '#a5824f';
  ctx.fillRect(0, 0, S, S);
  addNoise(ctx, S, S, 20, r);
  ctx.fillStyle = 'rgba(210,190,140,0.55)';
  ctx.fillRect(S * 0.42, 0, S * 0.16, S);
  ctx.strokeStyle = 'rgba(60,40,20,0.5)';
  ctx.lineWidth = 2;
  ctx.strokeRect(1, 1, S - 2, S - 2);
  return toTexture(c);
}

// Placa amarela de "piso molhado"
export function wetSignTexture() {
  const W = 256, H = 512, [c, ctx] = makeCanvas(W, H);
  ctx.fillStyle = '#e8c21c';
  ctx.fillRect(0, 0, W, H);
  ctx.fillStyle = '#111';
  ctx.beginPath();
  ctx.moveTo(W / 2, 70); ctx.lineTo(W - 40, 220); ctx.lineTo(40, 220);
  ctx.closePath(); ctx.fill();
  ctx.fillStyle = '#e8c21c';
  ctx.font = 'bold 110px Arial';
  ctx.textAlign = 'center';
  ctx.fillText('!', W / 2, 205);
  ctx.fillStyle = '#111';
  ctx.font = 'bold 40px Arial';
  ctx.fillText('CUIDADO', W / 2, 300);
  ctx.font = 'bold 30px Arial';
  ctx.fillText('PISO', W / 2, 350);
  ctx.fillText('MOLHADO', W / 2, 390);
  return toTexture(c);
}

// Rótulo da garrafa de água de amêndoa (item coletável)
export function bottleLabelTexture() {
  const W = 512, H = 128, [c, ctx] = makeCanvas(W, H);
  ctx.fillStyle = '#f3ecd6';
  ctx.fillRect(0, 0, W, H);
  ctx.fillStyle = '#2a5fa8';
  ctx.fillRect(0, 0, W, 18);
  ctx.fillRect(0, H - 18, W, 18);
  ctx.fillStyle = '#3b2a14';
  ctx.font = 'bold 44px Georgia';
  ctx.textAlign = 'center';
  ctx.fillText('ÁGUA DE', W * 0.25, 62);
  ctx.fillText('AMÊNDOA', W * 0.25, 104);
  ctx.fillText('ÁGUA DE', W * 0.75, 62);
  ctx.fillText('AMÊNDOA', W * 0.75, 104);
  const t = toTexture(c);
  t.wrapT = THREE.ClampToEdgeWrapping;
  return t;
}

// Brilho radial usado em sprites (halo do item)
export function glowTexture(color = '255,236,170') {
  const S = 128, [c, ctx] = makeCanvas(S, S);
  const g = ctx.createRadialGradient(S / 2, S / 2, 0, S / 2, S / 2, S / 2);
  g.addColorStop(0, `rgba(${color},0.9)`);
  g.addColorStop(0.35, `rgba(${color},0.25)`);
  g.addColorStop(1, `rgba(${color},0)`);
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, S, S);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}
