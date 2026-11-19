"""Gera todas as texturas do jogo como arquivos PNG em assets/textures/.

Uso:  python tools/gerar_texturas.py
Requer: Python 3, Pillow e NumPy  (pip install pillow numpy)

As texturas que se repetem na superfície (parede, carpete, pele, pelagem...) são "tileable":
o ruído é filtrado no domínio da frequência (FFT), que é periódico por construção, e os traços
(veias, rachaduras, fios) são desenhados com "wrap", então a borda direita encaixa na esquerda
e a de cima na de baixo, sem emenda visível quando a textura é repetida (RepeatWrapping).
"""
import os
import numpy as np
from PIL import Image, ImageDraw, ImageFilter, ImageFont

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
OUT = os.path.join(ROOT, 'assets', 'textures')
os.makedirs(OUT, exist_ok=True)

FONT_DIRS = ['/usr/share/fonts/truetype/dejavu/', 'C:/Windows/Fonts/', '/Library/Fonts/']


def font(size, bold=True):
    names = ['DejaVuSans-Bold.ttf', 'arialbd.ttf', 'Arial Bold.ttf'] if bold else ['DejaVuSans.ttf', 'arial.ttf', 'Arial.ttf']
    for d in FONT_DIRS:
        for n in names:
            p = os.path.join(d, n)
            if os.path.exists(p):
                return ImageFont.truetype(p, size)
    return ImageFont.load_default()


def noise(size, scale, seed, octaves=4):
    """Ruído periódico (tileable) em [0,1]: soma de oitavas de ruído branco filtrado por FFT."""
    rng = np.random.default_rng(seed)
    h, w = size if isinstance(size, tuple) else (size, size)
    fy = np.fft.fftfreq(h)[:, None]
    fx = np.fft.fftfreq(w)[None, :]
    f = np.sqrt(fx * fx + fy * fy)
    out = np.zeros((h, w))
    amp = 1.0
    for o in range(octaves):
        cutoff = (2 ** o) / scale
        spec = np.fft.fft2(rng.standard_normal((h, w))) * np.exp(-(f / cutoff) ** 2)
        layer = np.real(np.fft.ifft2(spec))
        layer = (layer - layer.mean()) / (layer.std() + 1e-9)
        out += amp * layer
        amp *= 0.5
    out = (out - out.min()) / (out.max() - out.min())
    return out


def tint(n, dark, light):
    """Mapeia um campo [0,1] num degradê entre duas cores RGB."""
    d, l = np.array(dark, float), np.array(light, float)
    return d + (l - d) * n[..., None]


def to_img(a):
    return Image.fromarray(np.clip(a, 0, 255).astype(np.uint8))


def wrapped(draw_fn, size):
    """Executa draw_fn(dx, dy) em 9 deslocamentos, para traços que cruzam a borda reaparecerem do outro lado."""
    for dx in (-size, 0, size):
        for dy in (-size, 0, size):
            draw_fn(dx, dy)


def random_walk(rng, x, y, steps, step_len, turn):
    pts, ang = [(x, y)], rng.uniform(0, 2 * np.pi)
    for _ in range(steps):
        ang += rng.normal(0, turn)
        x += np.cos(ang) * step_len
        y += np.sin(ang) * step_len
        pts.append((x, y))
    return pts


def save(img, name):
    path = os.path.join(OUT, name)
    img.save(path, optimize=True)
    print(f'{name:28s} {img.size[0]}x{img.size[1]}')


# ---------------------------------------------------------------- cenário
def papel_parede():
    """Papel de parede amarelo das Backrooms: listras verticais, losangos e manchas de umidade. Tileable, 1 repetição = 1,5 m."""
    S = 512
    base = tint(noise(S, 40, 1), (178, 156, 72), (214, 194, 110))
    x = np.arange(S)[None, :].repeat(S, 0)
    stripe = ((x // (S // 8)) % 2 == 1)
    base[stripe] *= 1.07
    base[(x % (S // 8)) < 2] *= 0.72
    stains = noise(S, 90, 2, 3)
    damp = np.clip((stains - 0.62) * 3.2, 0, 1)
    base = base * (1 - 0.32 * damp[..., None]) + np.array([90, 70, 20]) * 0.32 * damp[..., None]
    img = to_img(base)
    d = ImageDraw.Draw(img)
    for i in range(0, 8, 2):
        cx0 = i * (S // 8) + S // 16
        for y in range(0, S, 48):
            cy = y + 24
            d.polygon([(cx0, cy - 12), (cx0 + 9, cy), (cx0, cy + 12), (cx0 - 9, cy)], outline=(128, 104, 38))
    return img


def carpete():
    """Carpete úmido marrom-amarelado com fibras e manchas. 1 repetição = 2 m."""
    S = 512
    rng = np.random.default_rng(3)
    n = noise(S, 6, 4, 3) * 0.55 + noise(S, 60, 5, 2) * 0.45
    fib = rng.random((S, S))
    a = tint(n, (96, 80, 36), (156, 136, 72))
    a *= (0.86 + 0.28 * fib)[..., None]
    st = np.clip((noise(S, 70, 6, 2) - 0.66) * 3.5, 0, 1)
    a *= (1 - 0.45 * st)[..., None]
    return to_img(a).filter(ImageFilter.SMOOTH)


def forro_teto():
    """Placa de forro mineral com furinhos e moldura metálica. 1 repetição = 0,6 m (uma placa)."""
    S = 256
    rng = np.random.default_rng(7)
    a = tint(noise(S, 20, 8, 3), (200, 192, 160), (226, 219, 192))
    img = to_img(a)
    d = ImageDraw.Draw(img)
    for _ in range(420):
        x, y = rng.integers(8, S - 8, 2)
        d.ellipse((x, y, x + 2, y + 2), fill=(120, 114, 90))
    d.rectangle((0, 0, S - 1, S - 1), outline=(150, 142, 112), width=5)
    return img


def papelao():
    """Face de caixa de papelão com fita adesiva (mapeada inteira em cada face da caixa)."""
    S = 256
    a = tint(noise(S, 10, 9, 3), (150, 112, 66), (178, 138, 86))
    img = to_img(a)
    d = ImageDraw.Draw(img, 'RGBA')
    d.rectangle((int(S * 0.42), 0, int(S * 0.58), S), fill=(215, 196, 150, 150))
    for y in range(0, S, 9):
        d.line((int(S * 0.42), y, int(S * 0.58), y + 3), fill=(255, 255, 255, 18))
    d.rectangle((1, 1, S - 2, S - 2), outline=(70, 46, 22, 160), width=3)
    d.text((20, S - 40), '↑ ESTE LADO PARA CIMA', font=font(13), fill=(50, 32, 16, 170))
    return img


def placa_piso_molhado():
    """Placa amarela "CUIDADO PISO MOLHADO" (UV ocupa a placa inteira)."""
    W, H = 256, 512
    img = Image.new('RGB', (W, H), (232, 194, 28))
    d = ImageDraw.Draw(img)
    d.polygon([(W / 2, 70), (W - 40, 220), (40, 220)], fill=(17, 17, 17))
    d.text((W / 2, 150), '!', font=font(110), fill=(232, 194, 28), anchor='mm')
    d.text((W / 2, 290), 'CUIDADO', font=font(40), fill=(17, 17, 17), anchor='mm')
    d.text((W / 2, 345), 'PISO', font=font(30), fill=(17, 17, 17), anchor='mm')
    d.text((W / 2, 385), 'MOLHADO', font=font(30), fill=(17, 17, 17), anchor='mm')
    a = np.array(img, float) * (0.9 + 0.1 * noise((H, W), 30, 10, 2))[..., None]
    return to_img(a)


def sorvete_pistache():
    """Sorvete de pistache: massa verde-clara com variação suave, pedaços de pistache e furinhos. Tileable."""
    S = 512
    rng = np.random.default_rng(31)
    n = noise(S, 40, 32, 4)
    a = tint(n, (150, 178, 104), (196, 214, 150))
    # "cremosidade": faixas claras de onde a colher raspou
    swirl = np.clip((noise(S, 70, 33, 2) - 0.6) * 3, 0, 1)
    a = a * (1 - 0.35 * swirl[..., None]) + np.array([226, 232, 196]) * 0.35 * swirl[..., None]
    holes = rng.random((S, S)) < 0.004
    a[holes] *= 0.78
    img = to_img(a)
    d = ImageDraw.Draw(img)
    for _ in range(70):                                   # pedaços de pistache (verde escuro e casca marrom)
        x, y, r = rng.uniform(0, S), rng.uniform(0, S), rng.uniform(3, 8)
        col = [(92, 128, 52), (76, 110, 40), (128, 92, 58)][int(rng.integers(0, 3))]
        ang = rng.uniform(0, np.pi)
        pts = [(np.cos(ang + k * np.pi / 3) * r * rng.uniform(0.6, 1.1), np.sin(ang + k * np.pi / 3) * r * rng.uniform(0.6, 1.1)) for k in range(6)]
        wrapped(lambda dx, dy: d.polygon([(x + px + dx, y + py + dy) for px, py in pts], fill=col), S)
    return img.filter(ImageFilter.GaussianBlur(0.6))


def casquinha():
    """Casquinha de waffle: grade diagonal em baixo-relevo, cor de biscoito tostado. Tileable."""
    S = 256
    y, x = np.mgrid[0:S, 0:S].astype(float)
    per = S / 4                                           # 4 losangos por repetição (fecha sem emenda)
    u = ((x + y) % per) / per
    v = ((x - y) % per) / per
    groove = np.minimum(np.minimum(u, 1 - u), np.minimum(v, 1 - v))   # 0 na linha da grade
    relevo = np.clip(groove / 0.12, 0, 1)
    n = noise(S, 18, 41, 3)
    base = tint(n, (176, 118, 58), (214, 160, 92))
    a = base * (0.62 + 0.38 * relevo[..., None])
    return to_img(a)


def brilho():
    """Halo radial do item (sprite com mistura aditiva)."""
    S = 128
    y, x = np.mgrid[0:S, 0:S]
    r = np.hypot(x - S / 2 + 0.5, y - S / 2 + 0.5) / (S / 2)
    alpha = np.clip(np.where(r < 0.35, 0.9 - (0.9 - 0.25) * r / 0.35, 0.25 * (1 - (r - 0.35) / 0.65)), 0, 1)
    rgba = np.zeros((S, S, 4))
    rgba[..., :3] = (255, 236, 170)
    rgba[..., 3] = alpha * 255
    return Image.fromarray(rgba.astype(np.uint8), 'RGBA')


# ---------------------------------------------------------------- personagens
def pele_espreitador():
    """Pele pálida, manchada, com veias arroxeadas e poros. Tileable, 1 repetição ≈ 0,45 m."""
    S = 512
    rng = np.random.default_rng(11)
    n = noise(S, 26, 12, 4)
    a = tint(n, (176, 166, 150), (222, 214, 198))
    blot = np.clip((noise(S, 55, 13, 2) - 0.55) * 2.5, 0, 1)
    a = a * (1 - 0.25 * blot[..., None]) + np.array([150, 120, 120]) * 0.25 * blot[..., None]
    pores = rng.random((S, S)) < 0.012
    a[pores] *= 0.82
    img = to_img(a)
    veins = Image.new('L', (S, S), 0)
    dv = ImageDraw.Draw(veins)
    for _ in range(26):
        pts = random_walk(rng, rng.uniform(0, S), rng.uniform(0, S), int(rng.integers(20, 50)), 6, 0.35)
        wdt = int(rng.integers(1, 3))
        wrapped(lambda dx, dy: dv.line([(x + dx, y + dy) for x, y in pts], fill=200, width=wdt), S)
        for _ in range(2):                               # ramificações
            k = int(rng.integers(0, len(pts)))
            br = random_walk(rng, pts[k][0], pts[k][1], int(rng.integers(6, 18)), 5, 0.5)
            wrapped(lambda dx, dy: dv.line([(x + dx, y + dy) for x, y in br], fill=140, width=1), S)
    veins = veins.filter(ImageFilter.GaussianBlur(1.1))
    vein_col = Image.new('RGB', (S, S), (112, 72, 98))
    return Image.composite(vein_col, img, veins.point(lambda v: int(v * 0.8)))


def osso():
    """Osso marfim com veio longitudinal e rachaduras finas (costelas, vértebras, dentes). Tileable."""
    S = 256
    rng = np.random.default_rng(21)
    grain = noise((S, S), 6, 22, 2)
    grain = (grain + np.roll(grain, 1, 0) + np.roll(grain, 2, 0) + np.roll(grain, 3, 0)) / 4   # veio ao longo de v
    a = tint(noise(S, 30, 23, 3) * 0.6 + grain * 0.4, (176, 162, 128), (226, 214, 182))
    img = to_img(a)
    d = ImageDraw.Draw(img)
    for _ in range(9):
        pts = random_walk(rng, rng.uniform(0, S), rng.uniform(0, S), int(rng.integers(6, 16)), 5, 0.6)
        wrapped(lambda dx, dy: d.line([(x + dx, y + dy) for x, y in pts], fill=(120, 104, 76), width=1), S)
    return img


def cracha():
    """Crachá de funcionário pendurado no pescoço do Espreitador (mapeado na face da frente da caixa)."""
    W, H = 256, 384
    img = Image.new('RGB', (W, H), (238, 236, 228))
    d = ImageDraw.Draw(img)
    d.rectangle((0, 0, W, 64), fill=(29, 63, 122))
    d.text((W / 2, 32), 'NÍVEL 0 LTDA.', font=font(26), fill=(240, 240, 240), anchor='mm')
    d.rectangle((58, 86, W - 58, 226), fill=(70, 70, 70))
    d.ellipse((98, 106, W - 98, 166), fill=(40, 40, 40))           # foto apagada: só a silhueta
    d.rectangle((88, 168, W - 88, 226), fill=(40, 40, 40))
    d.text((W / 2, 254), 'FUNCIONÁRIO', font=font(22), fill=(30, 30, 30), anchor='mm')
    d.text((W / 2, 284), 'Nº 0047', font=font(20, bold=False), fill=(60, 60, 60), anchor='mm')
    rng = np.random.default_rng(31)
    x = 40
    while x < W - 40:
        w = int(rng.integers(1, 5))
        d.rectangle((x, 310, x + w, 360), fill=(20, 20, 20))
        x += w + int(rng.integers(1, 4))
    a = np.array(img, float) * (0.86 + 0.14 * noise((H, W), 40, 32, 2))[..., None]   # crachá sujo
    return to_img(a)


def pelagem_cachorro():
    """Detalhe de pelagem em tons claros: é MULTIPLICADA pelas cores por vértice do modelo (rajado preto e
    caramelo vem do Blender). Fios curtos e direcionais, tileable, 1 repetição = 0,3 m."""
    S = 512
    rng = np.random.default_rng(41)
    a = np.full((S, S), 0.66) + (noise(S, 20, 42, 3) - 0.5) * 0.22
    img = Image.fromarray((np.clip(a, 0, 1) * 255).astype(np.uint8), 'L')
    d = ImageDraw.Draw(img)
    for _ in range(9000):
        x, y = rng.uniform(0, S, 2)
        ang = np.pi / 2 + rng.normal(0, 0.35)              # fios apontando "para baixo" no UV
        ln = rng.uniform(6, 14)
        x2, y2 = x + np.cos(ang) * ln, y + np.sin(ang) * ln
        tone = int(rng.choice([95, 115, 210, 245, 255]))
        wrapped(lambda dx, dy: d.line((x + dx, y + dy, x2 + dx, y2 + dy), fill=tone, width=1), S)
    img = img.filter(ImageFilter.GaussianBlur(0.5))
    return Image.merge('RGB', [img.point(lambda v: min(255, int(v * 1.02))), img, img.point(lambda v: int(v * 0.96))])


def tecido_jogador():
    """Moletom azul (jeans) do avatar do jogador: trama de tecido. Tileable, 1 repetição = 0,25 m."""
    S = 256
    y, x = np.mgrid[0:S, 0:S]
    weave = 0.5 + 0.25 * np.sin(x * 2 * np.pi / 8) * np.sin(y * 2 * np.pi / 8) + 0.25 * np.sin((x + y) * 2 * np.pi / 16)
    n = noise(S, 18, 51, 3)
    a = tint(np.clip(0.55 * weave + 0.45 * n, 0, 1), (78, 96, 136), (142, 160, 198))
    return to_img(a)


# ---------------------------------------------------------------- textura de teste de UV
def grade_uv():
    """Grade de teste de mapeamento: 8×8 casas rotuladas (A1…H8). A cor de fundo cresce em vermelho com u e em
    verde com v, e as setas mostram as direções +u e +v. Revela distorção, esticamento, rotação e emendas."""
    S, N = 512, 8
    c = S // N
    y, x = np.mgrid[0:S, 0:S]
    u, v = x / (S - 1), 1 - y / (S - 1)                 # v cresce para cima, como em OpenGL
    a = np.zeros((S, S, 3))
    a[..., 0] = 60 + 170 * u
    a[..., 1] = 60 + 170 * v
    a[..., 2] = 150
    dark = ((x // c + y // c) % 2 == 0)
    a[dark] *= 0.55
    img = to_img(a)
    d = ImageDraw.Draw(img)
    f = font(18)
    for i in range(N):
        for j in range(N):
            label = f"{'ABCDEFGH'[i]}{N - j}"
            d.text((i * c + c / 2, j * c + c / 2), label, font=f, fill=(255, 255, 255), anchor='mm')
    for k in range(N + 1):
        d.line((k * c, 0, k * c, S), fill=(255, 255, 255), width=1)
        d.line((0, k * c, S, k * c), fill=(255, 255, 255), width=1)
    d.line((8, S - 10, 120, S - 10), fill=(255, 60, 60), width=4)
    d.polygon([(120, S - 18), (136, S - 10), (120, S - 2)], fill=(255, 60, 60))
    d.text((140, S - 22), '+u', font=font(16), fill=(255, 90, 90))
    d.line((10, S - 8, 10, S - 120), fill=(60, 255, 60), width=4)
    d.polygon([(2, S - 120), (10, S - 136), (18, S - 120)], fill=(60, 255, 60))
    d.text((18, S - 150), '+v', font=font(16), fill=(90, 255, 90))
    return img


if __name__ == '__main__':
    for fn, name in [
        (papel_parede, 'papel_parede.png'), (carpete, 'carpete.png'), (forro_teto, 'forro_teto.png'),
        (papelao, 'papelao.png'), (placa_piso_molhado, 'placa_piso_molhado.png'),
        (sorvete_pistache, 'sorvete_pistache.png'), (casquinha, 'casquinha.png'),
        (brilho, 'brilho.png'), (pele_espreitador, 'pele_espreitador.png'), (osso, 'osso.png'),
        (cracha, 'cracha.png'), (pelagem_cachorro, 'pelagem_cachorro.png'), (tecido_jogador, 'tecido_jogador.png'),
        (grade_uv, 'grade_uv.png'),
    ]:
        save(fn(), name)
