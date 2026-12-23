"""Paints the River stage in the manner of the Village: water, three platforms and what floats by.

Run through prepare_art.py: python scripts/prepare_art.py river
"""
import numpy as np
from PIL import Image, ImageChops, ImageDraw, ImageFilter

SS = 4
INK = (52, 34, 24)


def noise(size, cells, rng, across=None):
    across = across or cells
    g = rng.random((cells, across))
    def axis(n, c):
        t = np.arange(n) / n * c
        i = t.astype(int)
        f = t - i
        return i % c, (i + 1) % c, f * f * (3 - 2 * f)
    (a, b, f), (p, q, h) = axis(size, cells), axis(size, across)
    top = g[a][:, p] * (1 - h) + g[a][:, q] * h
    low = g[b][:, p] * (1 - h) + g[b][:, q] * h
    return top * (1 - f[:, None]) + low * f[:, None]


def mixc(c0, c1, t):
    return np.array(c0, float) * (1 - t[..., None]) + np.array(c1, float) * t[..., None]


class Sheet:
    """A clear sheet to build a picture on, shape by shape, each lit from the upper left."""

    def __init__(self, w, h, seed=1):
        self.w, self.h = w, h
        self.img = Image.new('RGBA', (w * SS, h * SS))
        self.rng = np.random.default_rng(seed)

    def mask(self, pts=None, ellipse=None, line=None, width=0):
        m = Image.new('L', self.img.size)
        d = ImageDraw.Draw(m)
        s = lambda q: [(x * SS, y * SS) for x, y in q]
        if pts:
            d.polygon(s(pts), fill=255)
        if ellipse:
            d.ellipse([v * SS for v in ellipse], fill=255)
        if line:
            d.line(s(line), fill=255, width=max(1, int(width * SS)), joint='curve')
            for x, y in s(line):
                r = width * SS / 2
                d.ellipse((x - r, y - r, x + r, y + r), fill=255)
        return m

    def shape(self, mask, light, dark, ink=1.6, turn=(0.45, 0.9), grain=0.05, inkc=INK, lift=True):
        box = mask.getbbox()
        if not box:
            return
        if ink:
            wide = self.round(box, ink * SS * 3)
            fat = mask.crop(wide).filter(ImageFilter.GaussianBlur(ink * SS * 0.55)).point(lambda v: min(255, max(0, (v - 26) * 9)))
            self.img.paste(inkc + (255,), wide, fat)
        yy, xx = np.mgrid[box[1]:box[3], box[0]:box[2]]
        u = ((xx - box[0]) / max(1, box[2] - box[0]) * turn[0] + (yy - box[1]) / max(1, box[3] - box[1]) * turn[1]) / (sum(turn))
        n = Image.fromarray((self.rng.random((24, 24)) * 255).astype('uint8')).resize((box[2] - box[0], box[3] - box[1]), Image.BICUBIC, box=tuple(v / q * 24 for v, q in zip(box, self.img.size * 2)))
        u = np.clip(u + (np.asarray(n) / 255 - 0.5) * grain * 4, 0, 1)
        fill = Image.fromarray(mixc(light, dark, u).clip(0, 255).astype('uint8')).convert('RGBA')
        self.img.paste(fill, box[:2], mask.crop(box))
        if lift:
            # A soft light along the upper left edge.
            wide = self.round(box, SS * 6)
            near = mask.crop(wide)
            edge = ImageChops.subtract(near, ImageChops.offset(near, int(2.2 * SS), int(2.6 * SS))).filter(ImageFilter.GaussianBlur(SS * 0.8))
            edge = ImageChops.multiply(edge, near).point(lambda v: int(v * 0.42))
            self.img.paste((255, 250, 220, 255), wide, edge)

    def round(self, box, by):
        by = int(by) + 1
        return max(0, box[0] - by), max(0, box[1] - by), min(self.img.width, box[2] + by), min(self.img.height, box[3] + by)

    def wash(self, mask, colour, alpha):
        """Lays a see-through colour over what is there, or on the clear sheet."""
        box = mask.getbbox()
        if not box:
            return
        lay = Image.new('RGBA', (box[2] - box[0], box[3] - box[1]), colour + (0,))
        lay.putalpha(mask.crop(box).point(lambda v: int(v * alpha)))
        self.img.alpha_composite(lay, box[:2])

    def clip(self, mask, by):
        return ImageChops.multiply(mask, by)

    def save(self, path, quality=90):
        out = self.img.resize((self.w, self.h), Image.LANCZOS)
        out = out.crop(out.getchannel('A').point(lambda v: 255 if v > 6 else 0).getbbox())
        out.save(path, quality=quality, method=6, exact=False)
        return out


def curve(p0, p1, p2, n=18):
    t = np.linspace(0, 1, n)
    return [((1 - q) ** 2 * p0[0] + 2 * (1 - q) * q * p1[0] + q * q * p2[0], (1 - q) ** 2 * p0[1] + 2 * (1 - q) * q * p1[1] + q * q * p2[1]) for q in t]


def oval(cx, cy, rx, ry, a0=0, a1=360, n=60, wob=0, rng=None):
    a = np.radians(np.linspace(a0, a1, n))
    k = 1 + (np.array([wob * np.sin(3 * q + 1) + wob * 0.6 * np.sin(5 * q + 2) for q in a]) if wob else 0)
    return list(zip(cx + np.cos(a) * rx * k, cy + np.sin(a) * ry * k))


def foam(s, cx, cy, rx, ry, strong=0.8):
    """Broken white water where something sits in the river, with a darker pool under it."""
    s.wash(s.mask(ellipse=(cx - rx, cy - ry, cx + rx, cy + ry)).filter(ImageFilter.GaussianBlur(5 * SS)), (22, 74, 92), 0.5)
    for k, (grow, w, a) in enumerate(((0.95, 3.4, strong), (1.12, 1.8, strong * 0.55))):
        for _ in range(7 - k):
            a0 = s.rng.uniform(0, 360)
            s.wash(s.mask(line=oval(cx, cy, rx * grow, ry * grow, a0, a0 + s.rng.uniform(22, 62), 16), width=w), (236, 250, 248), a)


# ---------------------------------------------------------------- water
def water(out):
    n = 1024
    rng = np.random.default_rng(21)
    # u runs with the current, v across it, so everything is long and low.
    t = noise(n, 6, rng, 3) * 0.5 + noise(n, 13, rng, 5) * 0.32 + noise(n, 30, rng, 9) * 0.18
    t = np.clip((t - 0.27) / 0.46, 0, 1)
    img = Image.fromarray(mixc((58, 134, 158), (112, 188, 194), t).astype('uint8'))
    big = Image.new('RGBA', (n * 2, n * 2))
    d = ImageDraw.Draw(big, 'RGBA')

    def stroke(x, y, long, thick, bend, colour):
        """A brush mark: pointed at both ends, bowed in the middle."""
        q = np.linspace(-1, 1, 26)
        px = x + q * long
        mid = y + bend * (1 - q * q) + 3 * np.sin(q * 5 + x)
        w = thick * (1 - q * q) ** 0.8
        pts = list(zip(px, mid - w)) + list(zip(px[::-1], (mid + w * 0.7)[::-1]))
        for ox in (-n * 2, 0, n * 2):
            for oy in (-n * 2, 0, n * 2):
                d.polygon([(a + ox, b + oy) for a, b in pts], fill=colour)

    for count, colour, longs, thick in (
        (90, (38, 108, 136, 70), (70, 190), (6, 13)),
        (110, (150, 214, 212, 74), (60, 190), (4, 10)),
        (70, (206, 240, 234, 105), (36, 120), (2.5, 5.5)),
        (34, (246, 255, 250, 175), (18, 60), (2, 4)),
    ):
        for _ in range(count):
            stroke(rng.uniform(0, n * 2), rng.uniform(0, n * 2), rng.uniform(*longs), rng.uniform(*thick), rng.uniform(-16, 16), colour)
    big = big.filter(ImageFilter.GaussianBlur(1.2)).resize((n, n), Image.LANCZOS)
    img.paste(big, mask=big)
    img.save(out / 'water.webp', quality=80, method=6)


def ring(out):
    """The wash round a platform, seen from straight above."""
    n = 512
    rng = np.random.default_rng(4)
    yy, xx = np.mgrid[0:n, 0:n]
    x, y = (xx - n / 2) / (n / 2), (yy - n / 2) / (n / 2)
    r, a = np.hypot(x, y), np.arctan2(y, x)
    wob = 0.012 * np.sin(a * 5 + 1) + 0.01 * np.sin(a * 9 + 2.2) + 0.007 * np.sin(a * 17)
    q = r + wob
    # Broken here and there, never evenly.
    gap = lambda k, s: np.clip(0.55 + 0.75 * np.sin(a * k + s) * np.sin(a * (k + 2) - s * 2), 0, 1)
    band = lambda c, w: np.clip(1.5 - np.abs(q - c) / w, 0, 1)
    white = np.maximum.reduce([band(0.735, 0.024), band(0.835, 0.011) * gap(4, 0.7) * 0.8, band(0.93, 0.008) * gap(3, 2.1) * 0.55])
    pool = np.clip((0.95 - q) / 0.26, 0, 1) * 0.42 * (r < 1)
    alpha = np.maximum(white * 0.92, pool)
    k = np.clip(white / np.maximum(alpha, 1e-3), 0, 1)
    rgb = mixc((20, 72, 92), (240, 252, 250), k)
    img = Image.fromarray(np.dstack([rgb, alpha * 255]).clip(0, 255).astype('uint8'), 'RGBA')
    img.save(out / 'w-ring.webp', quality=88, method=6)


# ---------------------------------------------------------------- platforms
def sheet(out, name, top, side):
    s = 1024
    both = Image.new('RGB', (s, s // 2))
    both.paste(top.resize((s // 2, s // 2), Image.LANCZOS), (0, 0))
    both.paste(side.resize((s // 2, s // 2), Image.LANCZOS), (s // 2, 0))
    both.save(out / f'{name}.webp', quality=88, method=6)


def polar(s=1024):
    yy, xx = np.mgrid[0:s, 0:s]
    x, y = (xx - s / 2) / (s / 2), (yy - s / 2) / (s / 2)
    return x, y, np.hypot(x, y), np.arctan2(y, x)


def finish(top, side, boss, ink):
    """The boss that marks the perfect zone, the rim line, and the wet foot of the side."""
    s = 1024
    d = ImageDraw.Draw(top)
    q = 0.15 * s / 2
    for dy, c, w in ((12, tuple(int(u * 0.45) for u in boss), 1.06), (0, boss, 1), (-5, tuple(min(255, int(u * 1.28)) for u in boss), 0.72)):
        d.ellipse((s / 2 - q * w, s / 2 - q * w + dy, s / 2 + q * w, s / 2 + q * w + dy), fill=c)
    rim = Image.new('L', (s, s), 0)
    ImageDraw.Draw(rim).ellipse((4, 4, s - 4, s - 4), outline=255, width=9)
    top.paste(ink, mask=rim)
    a = np.asarray(side).astype(float)
    v = np.linspace(0, 1, s)[:, None]
    rng = np.random.default_rng(9)
    # The sheet runs on under the surface: the waterline is at 1.35 of 1.75.
    wave = 0.6 + (noise(s, 4, rng, 14) - 0.5) * 0.1
    wet = np.clip((v - wave) / 0.03, 0, 1)
    slime = np.clip((v - wave) / 0.03, 0, 1) * np.clip((wave + 0.1 - v) / 0.05, 0, 1)
    a = a * (1 - wet[..., None] * 0.42)
    a = a * (1 - slime[..., None] * 0.5) + np.array((84, 112, 52)) * slime[..., None] * 0.5
    side = Image.fromarray(a.clip(0, 255).astype('uint8'))
    ImageDraw.Draw(side).rectangle((0, 0, s, 10), fill=ink)
    return top, side


def mossy(img, seed, amount, rim=False):
    """Patches of moss: dark edge, bright crown."""
    s = img.width
    rng = np.random.default_rng(seed)
    n = noise(s, 5, rng, 7) * 0.6 + noise(s, 15, rng, 19) * 0.28 + noise(s, 40, rng, 44) * 0.12
    if rim:
        _, _, r, _ = polar(s)
        n = n * np.clip((r - 0.52) / 0.34, 0, 1.12)
    else:
        n = n + np.linspace(0.16, -0.16, s)[:, None]
    e = np.clip((n - (1 - amount)) / 0.012, 0, 1)
    body = np.clip((n - (1 - amount)) / 0.13, 0, 1)
    speck = noise(s, 90, rng)
    col = mixc((84, 116, 48), (158, 186, 82), np.clip(body * 0.8 + (speck - 0.5) * 0.5, 0, 1))
    line = np.clip(1 - np.abs(n - (1 - amount) - 0.006) / 0.01, 0, 1)[..., None] * 0.7
    a = np.asarray(img).astype(float)
    a = a * (1 - e[..., None]) + col * e[..., None]
    a = a * (1 - line) + np.array((58, 74, 34)) * line
    return Image.fromarray(a.clip(0, 255).astype('uint8'))


def stone(out):
    """A millstone laid in the river: grooves cut from the eye, moss on the rim."""
    s = 1024
    rng = np.random.default_rng(31)
    x, y, r, a = polar(s)
    n = noise(s, 7, rng) * 0.55 + noise(s, 22, rng) * 0.3 + noise(s, 60, rng) * 0.15
    top = mixc((176, 168, 150), (216, 208, 188), np.clip((n - 0.25) * 2 - (x + y) * 0.08, 0, 1))
    outer = np.clip((r - 0.86) / 0.012, 0, 1)
    top = top * (1 - outer[..., None]) + mixc((140, 132, 116), (172, 164, 146), n) * outer[..., None]
    img = Image.fromarray(top.clip(0, 255).astype('uint8'))
    d = ImageDraw.Draw(img)
    pt = lambda q, an: (s / 2 + np.cos(an) * q * s / 2, s / 2 + np.sin(an) * q * s / 2)
    for i in range(12):
        a0 = i / 12 * 2 * np.pi + rng.uniform(-0.03, 0.03)
        line = [pt(q, a0 + (q - 0.27) * 0.55) for q in np.linspace(0.27, 0.83, 14)]
        d.line([(px + 5, py + 6) for px, py in line], fill=(232, 226, 208), width=9, joint='curve')
        d.line(line, fill=(122, 112, 98), width=13, joint='curve')
    for q, w, c in ((0.86, 9, (104, 95, 82)), (0.245, 9, (112, 103, 90))):
        d.ellipse((s / 2 - q * s / 2, s / 2 - q * s / 2, s / 2 + q * s / 2, s / 2 + q * s / 2), outline=c, width=w)
    for _ in range(9):
        a0 = rng.uniform(0, 6.28)
        d.polygon([pt(1.02, a0 - 0.05), pt(1.02, a0 + 0.06), pt(0.9, a0 + 0.02), pt(0.91, a0 - 0.025)], fill=(120, 111, 97))
    img = mossy(img, 5, 0.4, rim=True)

    side = np.asarray(Image.fromarray((noise(s, 9, rng, 16) * 200 + noise(s, 50, rng) * 55).astype('uint8'))).astype(float) / 255
    wall = Image.fromarray((mixc((132, 124, 110), (184, 175, 156), side) * np.linspace(1.05, 0.76, s)[:, None, None]).clip(0, 255).astype('uint8'))
    d = ImageDraw.Draw(wall)
    # Rough courses of stone.
    ys = [0, 300, 560, 800, 1024]
    for k in range(4):
        d.line([(q, ys[k] + 7 * np.sin(q / 70 + k)) for q in range(0, s + 1, 16)], fill=(88, 79, 68), width=11)
        d.line([(q, ys[k] + 11 + 7 * np.sin(q / 70 + k)) for q in range(0, s + 1, 16)], fill=(206, 198, 180), width=4)
        for i in range(7):
            q = (i + 0.5 * (k % 2) + rng.uniform(-0.14, 0.14)) / 7 * s
            d.line([(q, ys[k]), (q + rng.uniform(-9, 9), ys[k + 1])], fill=(88, 79, 68), width=10)
    wall = mossy(wall, 6, 0.33)
    sheet(out, 'river-stone', *finish(img, wall, (112, 104, 96), (74, 66, 56)))


def log(out):
    """A great log stood on end, wet through, green at the edges."""
    s = 1024
    rng = np.random.default_rng(12)
    x, y, r, a = polar(s)
    wob = 0.02 * np.sin(a * 3 + 2) + 0.012 * np.sin(a * 8) + 0.03 * (noise(s, 6, rng) - 0.5)
    rr = r + wob
    top = mixc((224, 178, 112), (196, 146, 84), np.clip(rr, 0, 1))
    for q in (0.24, 0.35, 0.46, 0.58, 0.69, 0.78):
        k = (np.exp(-((rr - q) / 0.011) ** 2) * 0.55 + np.exp(-((rr - q - 0.02) / 0.03) ** 2) * 0.16)[..., None]
        top = top * (1 - k) + np.array((158, 104, 54)) * k
    bark = np.clip((r + wob * 0.6 - 0.85) / 0.012, 0, 1)[..., None]
    top = top * (1 - bark) + np.array((116, 74, 44)) * (0.84 + 0.3 * noise(s, 26, rng))[..., None] * bark
    line = np.exp(-((r + wob * 0.6 - 0.85) / 0.012) ** 2)[..., None] * 0.8
    top = top * (1 - line) + np.array((74, 42, 22)) * line
    img = Image.fromarray(top.clip(0, 255).astype('uint8'))
    d = ImageDraw.Draw(img)
    pt = lambda q, an: (s / 2 + np.cos(an) * q * s / 2, s / 2 + np.sin(an) * q * s / 2)
    for i in range(8):
        a0 = i / 8 * 6.283 + rng.uniform(-0.2, 0.2)
        d.polygon([pt(1.02, a0 - 0.03), pt(1.02, a0 + 0.03), pt(0.62 if i % 3 == 0 else 0.85, a0)], fill=(70, 40, 22))
    img = mossy(img, 14, 0.42, rim=True)

    side = np.asarray(Image.fromarray((noise(s, 32, rng) * 255).astype('uint8')).resize((s, s * 6)).crop((0, 0, s, s))).astype(float) / 255
    wall = Image.fromarray((mixc((92, 58, 36), (142, 92, 54), side) * np.linspace(1.08, 0.74, s)[:, None, None]).clip(0, 255).astype('uint8'))
    d = ImageDraw.Draw(wall)
    for i in range(32):
        x0 = (i + rng.uniform(-0.3, 0.3)) / 32 * s
        y0, y1 = sorted(rng.uniform(-0.1, 1.1, 2) * s)
        pts = [(x0 + 8 * np.sin(q / 80 + i), q) for q in np.linspace(y0, y1, 12)]
        d.line(pts, fill=(62, 36, 22), width=int(rng.integers(5, 11)))
        d.line([(px + 8, q) for px, q in pts], fill=(166, 112, 68), width=3)
    wall = mossy(wall, 15, 0.37)
    sheet(out, 'river-log', *finish(img, wall, (92, 62, 44), (66, 38, 22)))


def deck(out):
    """A round landing stage: boards across, rope about the rim, posts down into the water."""
    s = 1024
    rng = np.random.default_rng(44)
    x, y, r, a = polar(s)
    top = np.zeros((s, s, 3))
    boards = 7
    for i in range(boards):
        y0, y1 = int(i / boards * s), int((i + 1) / boards * s)
        grain = noise(s, 40, np.random.default_rng(100 + i), 5)[y0:y1]
        tone = rng.uniform(0.92, 1.07)
        top[y0:y1] = mixc((190, 138, 82), (226, 178, 114), grain) * tone
    img = Image.fromarray(top.clip(0, 255).astype('uint8'))
    d = ImageDraw.Draw(img)
    for i in range(boards):
        y0 = i / boards * s
        d.line((0, y0, s, y0), fill=(86, 50, 28), width=13)
        d.line((0, y0 + 11, s, y0 + 11), fill=(240, 202, 144), width=5)
        for _ in range(3):
            q, w = rng.uniform(0.05, 0.8) * s, rng.uniform(80, 210)
            yy = y0 + rng.uniform(40, 120)
            d.line([(q + k * w, yy + 5 * np.sin(k * 6)) for k in np.linspace(0, 1, 10)], fill=(164, 112, 64), width=5)
        half = np.sqrt(max(0, 0.74 ** 2 - ((i + 0.5) / boards * 2 - 1) ** 2)) * s / 2
        for q in (s / 2 - half, s / 2 + half):
            if half > 60:
                d.ellipse((q - 10, y0 + s / boards / 2 - 10, q + 10, y0 + s / boards / 2 + 10), fill=(82, 62, 52))
    # The rope: twisted strands all the way round.
    for i in range(64):
        a0 = i / 64 * 6.283
        pt = lambda q, an: (s / 2 + np.cos(an) * q * s / 2, s / 2 + np.sin(an) * q * s / 2)
        w = 6.283 / 64
        d.polygon([pt(0.875, a0), pt(0.875, a0 + w), pt(1.0, a0 + w * 1.9), pt(1.0, a0 + w * 0.9)], fill=(222, 190, 128) if i % 2 else (198, 162, 100))
        d.line([pt(0.875, a0), pt(1.0, a0 + w * 0.9)], fill=(122, 86, 48), width=6)
    for q in (0.875, 0.995):
        d.ellipse((s / 2 - q * s / 2, s / 2 - q * s / 2, s / 2 + q * s / 2, s / 2 + q * s / 2), outline=(92, 60, 34), width=9)

    side = np.asarray(Image.fromarray((noise(s, 32, rng) * 255).astype('uint8')).resize((s, s * 6)).crop((0, 0, s, s))).astype(float) / 255
    wall = Image.fromarray((mixc((128, 82, 46), (178, 122, 72), side) * np.linspace(1.04, 0.72, s)[:, None, None]).clip(0, 255).astype('uint8'))
    d = ImageDraw.Draw(wall)
    for i in range(18):
        q = i / 18 * s
        d.line((q, 0, q, s), fill=(80, 46, 26), width=12)
        d.line((q + 10, 0, q + 10, s), fill=(198, 144, 90), width=4)
    # Two turns of rope.
    for y0, h in ((40, 84), (124, 84)):
        d.rectangle((0, y0, s, y0 + h), fill=(208, 174, 112))
        for i in range(-1, 49):
            q = i / 48 * s
            d.polygon([(q, y0 + h), (q + 11, y0 + h), (q + 33, y0), (q + 21, y0)], fill=(232, 204, 146))
            d.line((q, y0 + h, q + 22, y0), fill=(136, 98, 56), width=5)
        for q in (y0, y0 + h):
            d.line((0, q, s, q), fill=(86, 54, 30), width=9)
    sheet(out, 'river-deck', *finish(img, wall, (92, 62, 44), (82, 48, 26)))


# ---------------------------------------------------------------- what floats by
def pads(out):
    s = Sheet(300, 190, 3)
    spots = [(196, 62, 66, 200), (92, 96, 84, 320), (214, 128, 60, 80)]
    for cx, cy, rx, cut in spots:
        ry = rx * 0.56
        s.wash(s.mask(ellipse=(cx - rx - 5, cy - ry + 4, cx + rx + 5, cy + ry + 12)).filter(ImageFilter.GaussianBlur(3 * SS)), (18, 66, 82), 0.55)
        edge = [(cx, cy)] + oval(cx, cy, rx, ry, cut + 15, cut + 345, 60, 0.02)
        low = [(px, py + 4) for px, py in edge]
        s.shape(s.mask(low), (70, 116, 50), (52, 92, 44), ink=1.7, inkc=(34, 58, 34), lift=False)
        m = s.mask(edge)
        s.shape(m, (164, 204, 92), (92, 150, 62), ink=0)
        for k in range(9):
            an = np.radians(cut + 36 + k * 36)
            v = s.mask(line=[(cx, cy), (cx + np.cos(an) * rx * 0.86, cy + np.sin(an) * ry * 0.86)], width=1.7)
            s.wash(s.clip(v, m), (70, 124, 52), 0.75)
        s.wash(s.clip(s.mask(ellipse=(cx - rx * 0.62, cy - ry * 0.8, cx + rx * 0.1, cy - ry * 0.1)).filter(ImageFilter.GaussianBlur(5 * SS)), m), (222, 240, 150), 0.42)
    # A flower on the largest.
    fx, fy = 104, 80
    for lay, (n, long, wide, c0, c1) in enumerate(((9, 34, 9, (255, 226, 232), (238, 164, 188)), (7, 24, 8, (255, 244, 246), (250, 200, 214)))):
        for i in sorted(range(n), key=lambda k: np.sin(2 * np.pi * k / n)):
            an = 2 * np.pi * i / n + lay * 0.4
            tip = (fx + np.cos(an) * long, fy - 5 * lay - 6 + np.sin(an) * long * 0.52 - 7)
            nx, ny = -np.sin(an) * wide, np.cos(an) * wide * 0.6
            mid = ((fx + tip[0]) / 2, (fy - 5 * lay + tip[1]) / 2)
            petal = curve((fx, fy - 5 * lay), (mid[0] + nx * 1.5, mid[1] + ny * 1.5), tip) + curve(tip, (mid[0] - nx * 1.5, mid[1] - ny * 1.5), (fx, fy - 5 * lay))
            s.shape(s.mask(petal), c0, c1, ink=1.2, inkc=(134, 70, 92), lift=False)
    s.shape(s.mask(ellipse=(fx - 8, fy - 20, fx + 8, fy - 9)), (255, 222, 96), (232, 164, 48), ink=1.1, inkc=(140, 84, 30))
    s.save(out / 'w-pads.webp')


def reeds(out, name, seed, cattails, wide):
    s = Sheet(wide, 300, seed)
    cx, foot = wide / 2, 268
    foam(s, cx, foot, wide * 0.34, 15, 0.7)
    blades = []
    count = int(wide / 9)
    for i in range(count):
        x0 = cx + (i / (count - 1) - 0.5) * wide * 0.46 + s.rng.uniform(-4, 4)
        lean = (x0 - cx) * s.rng.uniform(0.5, 1.15) + s.rng.uniform(-14, 14)
        blades.append((s.rng.uniform(0, 1), x0, lean, s.rng.uniform(110, 215)))
    stalks = [(1.2 + 0.1 * k, cx + (k - (cattails - 1) / 2) * wide * 0.13 + s.rng.uniform(-5, 5), None, s.rng.uniform(178, 236)) for k in range(cattails)]
    for order, x0, lean, tall in sorted(blades + stalks, key=lambda b: (b[0] > 0.62, b[2] is None and b[0] < 1.25, b[0])):
        base = foot + s.rng.uniform(-6, 8)
        if lean is None:
            tip = (x0 + (x0 - cx) * 0.55, base - tall)
            path = curve((x0, base), (x0, base - tall * 0.5), tip)
            s.shape(s.mask(line=path, width=3.4), (150, 170, 82), (92, 116, 52), ink=1.4, inkc=(48, 62, 34), lift=False)
            dx, dy = tip[0] - path[-5][0], tip[1] - path[-5][1]
            q = np.hypot(dx, dy)
            dx, dy = dx / q, dy / q
            s.shape(s.mask(line=[(tip[0], tip[1]), (tip[0] + dx * 15, tip[1] + dy * 15)], width=2), (196, 172, 104), (160, 130, 72), ink=1, lift=False)
            s.shape(s.mask(line=[(tip[0] - dx * 40, tip[1] - dy * 40), tip], width=12.5), (166, 104, 58), (96, 56, 32), ink=1.6)
            continue
        tip = (x0 + lean, base - tall)
        bend = (x0 + lean * 0.12, base - tall * 0.62)
        left, right = curve((x0 - 4.6, base), (bend[0] - 4.4, bend[1]), tip), curve((x0 + 4.6, base), (bend[0] + 4.4, bend[1]), tip)
        back = order <= 0.62
        s.shape(s.mask(left + right[::-1]), (124, 158, 70) if back else (182, 208, 96), (70, 104, 50) if back else (92, 134, 58), ink=1.3, inkc=(44, 66, 34), turn=(0.1, 1), lift=False)
    s.save(out / f'{name}.webp')


def boat(out):
    """A small rowing boat, drifting, with its oars shipped."""
    s = Sheet(420, 280, 8)
    # Along the boat, across it, and up; the picture is seen from above and a little to one side.
    L, W, U = np.array((150, -62)), np.array((58, 40)), np.array((0, -1.0))
    c = np.array((204, 172))
    at = lambda l, w, u=0: tuple(c + L * l + W * w + U * u)
    foam(s, 206, 202, 158, 50, 0.75)
    shape = lambda k: 1 - np.abs(k) ** 2.6 * (0.98 if k > 0 else 0.42)
    ks = np.linspace(-1, 1, 40)
    sheer = lambda k: 34 + 15 * max(0, k) ** 2 + 5 * max(0, -k) ** 2
    near = [at(k, shape(k), sheer(k)) for k in ks]
    far = [at(k, -shape(k), sheer(k)) for k in ks]
    foot = [at(k * 0.9, shape(k) * 0.74, 0) for k in ks]
    # Inside first, then the near side in front of it.
    s.shape(s.mask(far + near[::-1]), (142, 92, 52), (96, 58, 34), ink=2.2)
    inside = s.mask(far + near[::-1])
    for w in (-0.62, -0.3, 0.04, 0.4):
        s.wash(s.clip(s.mask(line=[at(k, shape(k) * w, 10) for k in ks], width=2), inside), (66, 38, 22), 0.8)
    for k in (-0.52, 0.02, 0.5):
        w = shape(k) * 0.98
        seat = [at(k - 0.09, -w, sheer(k) - 9), at(k + 0.09, -w, sheer(k) - 9), at(k + 0.09, w, sheer(k) - 9), at(k - 0.09, w, sheer(k) - 9)]
        s.shape(s.clip(s.mask(seat), inside), (222, 170, 104), (178, 122, 68), ink=1.7)
    hull = near + foot[::-1]
    s.shape(s.mask(hull), (196, 134, 78), (118, 70, 40), ink=2.2)
    hm = s.mask(hull)
    for q in (0.36, 0.68):
        s.wash(s.clip(s.mask(line=[tuple(np.array(a) * (1 - q) + np.array(b) * q) for a, b in zip(near, foot)], width=2.2), hm), (78, 44, 26), 0.85)
        s.wash(s.clip(s.mask(line=[tuple(np.array(a) * (1 - q) + np.array(b) * q + (0, 3)) for a, b in zip(near, foot)], width=1.6), hm), (232, 176, 112), 0.6)
    band = near + [tuple(np.array(a) * 0.84 + np.array(b) * 0.16) for a, b in zip(near, foot)][::-1]
    s.shape(s.mask(band), (206, 68, 48), (150, 42, 34), ink=1.6)
    for rail in (far, near):
        s.shape(s.mask(line=rail, width=5.5), (238, 192, 124), (190, 134, 76), ink=1.6)
    s.shape(s.mask(line=[at(1, -0.1, sheer(1) - 6), at(1, 0.05, sheer(1) + 9)], width=8), (226, 176, 110), (150, 98, 56), ink=1.7)
    # One oar laid across.
    s.shape(s.mask(line=[at(-0.5, 0.5, 42), at(0.62, -0.5, 52)], width=4.6), (232, 190, 126), (176, 124, 72), ink=1.6)
    s.shape(s.mask([at(0.6, -0.4, 54), at(0.66, -0.64, 54), at(0.98, -0.86, 58), at(0.96, -0.66, 56)]), (222, 92, 66), (168, 54, 42), ink=1.6)
    # Water laps over the foot of the hull.
    lap = [at(k * 0.93, shape(k) * 0.78, 1 + 2 * np.sin(k * 14)) for k in ks]
    s.wash(s.mask(line=lap, width=4), (236, 250, 248), 0.85)
    s.save(out / 'w-boat.webp')


def duck(out):
    s = Sheet(190, 160, 5)
    foam(s, 92, 122, 66, 19, 0.7)
    body = curve((22, 88), (30, 128), (92, 128)) + curve((92, 128), (150, 126), (150, 92)) + curve((150, 92), (118, 74), (76, 84)) + curve((76, 84), (44, 92), (22, 70))
    s.shape(s.mask(body), (236, 226, 206), (158, 138, 116), ink=2)
    s.shape(s.mask(curve((120, 100), (150, 108), (148, 76)) + curve((148, 76), (128, 78), (108, 90))), (176, 116, 74), (128, 76, 48), ink=1.7)
    wing = curve((46, 88), (74, 74), (112, 94)) + curve((112, 94), (88, 120), (46, 88))
    s.shape(s.mask(wing), (196, 176, 150), (134, 112, 92), ink=1.8)
    s.shape(s.mask(curve((62, 100), (78, 112), (98, 102)) + curve((98, 102), (80, 104), (62, 100))), (74, 118, 176), (48, 84, 140), ink=1.2)
    s.shape(s.mask(line=[(124, 84), (145, 80)], width=6), (250, 246, 236), (222, 212, 198), ink=1.3)
    s.shape(s.mask(ellipse=(112, 32, 158, 80)), (76, 156, 104), (28, 92, 74), ink=2)
    s.shape(s.mask(curve((152, 54), (172, 48), (180, 62)) + curve((180, 62), (168, 72), (151, 68))), (250, 190, 74), (222, 138, 44), ink=1.7)
    s.shape(s.mask(ellipse=(138, 47, 146, 56)), (30, 26, 28), (30, 26, 28), ink=0, lift=False)
    s.wash(s.mask(ellipse=(139.5, 48, 142.5, 51)), (255, 255, 255), 0.95)
    s.wash(s.mask(line=curve((30, 118), (88, 138), (146, 116)), width=3.4), (236, 250, 248), 0.85)
    s.save(out / 'w-duck.webp')


def rock(out, stones):
    """The Village rocks, standing in the river."""
    r = stones[0].convert('RGBA')
    r = r.resize((210, int(r.height * 210 / r.width)), Image.LANCZOS)
    s = Sheet(280, r.height + 70, 6)
    foot = int(r.height * 0.7) + 14
    foam(s, 140, foot, 122, 26, 0.85)
    # Cut off level with the water, bowed a little toward the eye.
    dry = Image.new('L', r.size)
    ImageDraw.Draw(dry).polygon([(0, 0), (r.width, 0)] + [(q, foot - 14 + 15 * (1 - (q / r.width * 2 - 1) ** 2)) for q in range(r.width, -1, -5)], fill=255)
    r.putalpha(ImageChops.multiply(r.getchannel('A'), dry))
    big = r.resize((r.width * SS, r.height * SS), Image.LANCZOS)
    line = ImageChops.subtract(ImageChops.offset(big.getchannel('A'), 0, 5 * SS), big.getchannel('A'))
    s.img.alpha_composite(big, (35 * SS, 14 * SS))
    lap = Image.new('L', s.img.size)
    lap.paste(line.crop((0, int(r.height * 0.4) * SS, big.width, big.height)), (35 * SS, (14 + int(r.height * 0.4)) * SS))
    s.wash(lap.filter(ImageFilter.GaussianBlur(SS * 0.7)), (240, 252, 250), 0.9)
    s.save(out / 'w-rock.webp')


def tuft(out):
    """Long grass that hangs over the edge of the bank."""
    s = Sheet(230, 120, 17)
    for i in range(30):
        x0 = 28 + i * 5.9 + s.rng.uniform(-3, 3)
        lean, tall = s.rng.uniform(-22, 22), s.rng.uniform(36, 82) * (1 - 0.35 * abs(i / 29 * 2 - 1))
        tip = (x0 + lean, 104 - tall)
        blade = curve((x0 - 4, 106), (x0 - 3 + lean * 0.1, 104 - tall * 0.6), tip) + curve(tip, (x0 + 4 + lean * 0.1, 104 - tall * 0.6), (x0 + 4, 106))
        light = i % 3
        s.shape(s.mask(blade), ((146, 178, 74), (184, 206, 96), (124, 160, 64))[light], (98, 138, 54), ink=1.1, inkc=(74, 104, 44), turn=(0.1, 1), lift=False)
    s.save(out / 'd-tuft.webp')


def reeds_tall(out):
    reeds(out, 'w-reeds', 2, 3, 230)


def reeds_small(out):
    reeds(out, 'w-reeds2', 11, 1, 170)


DEEP = (46, 108, 136)


def drop(out):
    s = Sheet(64, 84, 3)
    body = curve((32, 4), (36, 30), (52, 50)) + oval(32, 56, 21, 21, -12, 192, 30) + curve((12, 50), (28, 30), (32, 4))
    s.shape(s.mask(body), (238, 252, 252), (112, 188, 204), ink=2, inkc=DEEP, lift=False)
    s.wash(s.mask(ellipse=(19, 46, 29, 62)), (255, 255, 255), 0.95)
    s.save(out / 'w-drop.webp')


def bubble(out):
    s = Sheet(72, 72, 3)
    m = s.mask(ellipse=(5, 5, 67, 67))
    s.wash(m, (206, 240, 242), 0.55)
    s.wash(ImageChops.subtract(m, s.mask(ellipse=(9.5, 9.5, 62.5, 62.5))), (244, 255, 255), 0.95)
    s.wash(s.mask(line=oval(36, 36, 20, 20, 190, 250, 14), width=6), (255, 255, 255), 0.95)
    s.wash(s.mask(ellipse=(44, 46, 51, 53)), (255, 255, 255), 0.8)
    s.save(out / 'w-bubble.webp')


def crown(out):
    """Water thrown up all round: tall tongues behind, short ones in front, a tall one between."""
    s = Sheet(340, 260, 12)
    cx, foot = 170, 212
    def tongue(x0, lean, tall, wide, light, dark):
        tip = (x0 + lean, foot - tall)
        left = curve((x0 - wide, foot + 6), (x0 - wide * 0.35 + lean * 0.15, foot - tall * 0.5), tip)
        right = curve(tip, (x0 + wide * 0.35 + lean * 0.35, foot - tall * 0.5), (x0 + wide, foot + 6))
        s.shape(s.mask(left + right), light, dark, ink=2, inkc=DEEP, turn=(0.15, 1), lift=False)
        s.shape(s.mask(ellipse=(tip[0] - 7, tip[1] - 7, tip[0] + 7, tip[1] + 7)), light, dark, ink=1.8, inkc=DEEP, lift=False)
    for k in np.linspace(-1, 1, 7):
        tongue(cx + k * 78, k * 62, 118 - 38 * abs(k) + s.rng.uniform(-14, 14), 22, (206, 238, 242), (102, 178, 196))
    tongue(cx, 6, 196, 27, (250, 255, 255), (146, 208, 218))
    for k in (-0.82, -0.42, 0.05, 0.46, 0.84):
        tongue(cx + k * 100, k * 66, 74 - 20 * abs(k) + s.rng.uniform(-8, 10), 25, (252, 255, 255), (150, 210, 220))
    base = s.mask(oval(cx, foot + 6, 122, 26, 0, 360, 70, 0.03))
    s.shape(base, (246, 255, 254), (140, 204, 216), ink=2, inkc=DEEP, lift=False)
    s.wash(s.mask(oval(cx, foot + 3, 84, 13)), (74, 146, 170), 0.75)
    s.save(out / 'w-crown.webp')


PIECES = [drop, bubble, crown, water, ring, stone, log, deck, pads, reeds_tall, reeds_small, boat, duck, tuft]
