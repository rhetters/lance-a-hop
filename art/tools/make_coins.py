"""Strikes the game's gold coins: src/assets/art/tok-gold.webp, and the bag they spill from (gold-bag.svg).

Each coin is a relief lit from the upper left, like a real hammered one: worn, a little uneven, with
a beaded rim and a crowned head's cross. Needs Pillow and numpy.
"""
import base64, io, pathlib
import numpy as np
from PIL import Image, ImageDraw, ImageFilter

ART = pathlib.Path(__file__).resolve().parents[2] / 'src' / 'assets' / 'art'
N = 512
RAMP = [(0, (52, 24, 6)), (.2, (112, 60, 12)), (.42, (176, 112, 26)), (.6, (216, 158, 48)), (.78, (240, 200, 92)), (.92, (253, 233, 160)), (1, (255, 249, 220))]


def ramp(t):
    t = np.clip(t, 0, 1)
    x = [p for p, _ in RAMP]
    return np.stack([np.interp(t, x, [c[i] for _, c in RAMP]) for i in range(3)], -1)


def blur(a, r):
    f = np.fft.fftfreq(N)
    k = np.exp(-2 * (np.pi * r) ** 2 * (f[:, None] ** 2 + f[None] ** 2))
    return np.fft.ifft2(np.fft.fft2(a) * k).real


def smooth(rng, cells):
    g = Image.fromarray(rng.random((cells, cells)).astype(np.float32), 'F')
    return np.asarray(g.resize((N, N), Image.BICUBIC)) - 0.5


def face(seed):
    """The struck side, seen straight on: colour and where the metal is."""
    rng = np.random.default_rng(seed)
    y, x = np.mgrid[0:N, 0:N] / (N / 2) - 1
    r, a = np.hypot(x, y), np.arctan2(y, x)
    p = rng.random(4) * 6.28
    edge = 0.93 + 0.012 * np.sin(2 * a + p[0]) + 0.010 * np.sin(3 * a + p[1]) + 0.007 * np.sin(5 * a + p[2]) + 0.004 * np.sin(11 * a + p[3])
    inside = r < edge
    mark = Image.new('L', (N, N), 0)
    d = ImageDraw.Draw(mark)
    c = N / 2
    turn = rng.uniform(-0.25, 0.25)
    at = lambda q, s: (c + q * c * np.cos(s + turn), c + q * c * np.sin(s + turn))
    for k in range(34):
        bx, by = at(0.77, k * 2 * np.pi / 34)
        d.ellipse((bx - 10, by - 10, bx + 10, by + 10), fill=235)
    # A cross with flared arms, a pellet in each quarter.
    for k in range(4):
        s = k * np.pi / 2
        d.polygon([at(0.07, s - 1.2), at(0.6, s - 0.36), at(0.54, s), at(0.6, s + 0.36), at(0.07, s + 1.2)], fill=255)
        bx, by = at(0.43, s + np.pi / 4)
        d.ellipse((bx - 21, by - 21, bx + 21, by + 21), fill=230)
    d.ellipse((c - 34, c - 34, c + 34, c + 34), fill=255)
    m = np.asarray(mark) / 255
    wear = smooth(rng, 7)
    rim = np.clip((r - (edge - 0.085)) / 0.03, 0, 1)
    h = blur(m, 5) * (17 + 8 * wear) + blur(rim, 4) * 17 + smooth(rng, 9) * 13 + smooth(rng, 40) * 2.4
    gy, gx = np.gradient(h)
    lit = 0.61 - (gx + gy) * 0.30 - (x + y) * 0.13 + wear * 0.1
    # Dirt lies where the metal is low.
    lit -= np.clip(blur(h, 14) - h, 0, 9) * 0.03
    lit = np.where(r > edge - 0.022, lit * 0.62, lit)
    return ramp(lit), inside


def coin(seed, size, squash=1.0, turn=0.0, thick=0.0):
    """One coin of `size` pixels, leaning away by `squash` and standing `thick` of its width high."""
    rgb, inside = face(seed)
    big = Image.fromarray(np.dstack([rgb, inside * 255.0]).astype(np.uint8), 'RGBA').rotate(turn, Image.BICUBIC)
    w = size * 4
    top = big.resize((w, max(2, int(w * squash))), Image.LANCZOS)
    t = int(w * thick)
    out = Image.new('RGBA', (w + 24, top.height + t + 24))
    a = np.asarray(top.getchannel('A')) > 128
    # The edge: the outline again and again downwards, bright toward the light and reeded.
    x = np.linspace(-1, 1, w)
    side = ramp(0.40 + 0.34 * np.exp(-((x + 0.45) / 0.26) ** 2) - 0.26 * np.clip(x, 0, 1) + 0.07 * np.sin(np.arcsin(np.clip(x, -1, 1)) * 46))
    band = Image.fromarray(np.dstack([np.broadcast_to(side, (*a.shape, 3)), a * 255.0]).astype(np.uint8), 'RGBA')
    for k in range(t, 0, -1):
        out.alpha_composite(band, (12, 12 + k))
    out.alpha_composite(top, (12, 12))
    alpha = out.getchannel('A').point(lambda v: 255 if v > 128 else 0)
    line = Image.new('RGBA', out.size, (66, 32, 8, 0))
    line.putalpha(alpha.filter(ImageFilter.MaxFilter(2 * max(2, round(w * 0.012)) + 1)).filter(ImageFilter.GaussianBlur(1)))
    line.alpha_composite(out)
    return line.resize((line.width // 4, line.height // 4), Image.LANCZOS)


def uri(img):
    b = io.BytesIO()
    img.save(b, 'WEBP', quality=88)
    return 'data:image/webp;base64,' + base64.b64encode(b.getvalue()).decode()


def token():
    c = coin(5, 120, 0.94, -12, 0.065)
    out = Image.new('RGBA', (128, 128))
    out.alpha_composite(c, ((128 - c.width) // 2, (128 - c.height) // 2))
    out.save(ART / 'tok-gold.webp', quality=92, method=6)


def bag():
    p = ART / 'gold-bag.svg'
    s = p.read_text(encoding='utf-8')
    # The cloth stays as drawn. Everything after the cord is coins.
    cut = s.index('<!--coins-->') if '<!--coins-->' in s else s.index('<g transform="translate(150 196)')
    flat = [coin(k, 76, 0.44, 40 * k, 0.12) for k in range(1, 5)]
    lean = [coin(7, 62, 0.86, 20, 0.08), coin(8, 58, 0.8, -30, 0.09)]
    laid = [(flat[0], 2, 262), (flat[1], 9, 249), (flat[2], 60, 279), (flat[3], 224, 262), (flat[0], 230, 247), (flat[2], 222, 233), (flat[1], 168, 278), (lean[0], 270, 232), (lean[1], 118, 254)]
    names = {id(i): f'c{n}' for n, i in enumerate(flat + lean)}
    defs = ''.join(f'<image id="{names[id(i)]}" width="{i.width}" height="{i.height}" href="{uri(i)}"/>' for i in flat + lean)
    uses = ''.join(f'<use href="#{names[id(i)]}" x="{x}" y="{y}"/>' for i, x, y in laid)
    p.write_text(s[:cut] + f'<!--coins--><defs>{defs}</defs>{uses}</svg>\n', encoding='utf-8', newline='\n')


if __name__ == '__main__':
    token()
    bag()
