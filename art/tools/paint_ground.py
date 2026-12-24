"""Paints the ground of the stages after the River. Each is one square that repeats without a seam.

Run through prepare_art.py: python art/tools/prepare_art.py stages
"""
import numpy as np
from PIL import Image, ImageDraw, ImageFilter
from paint_river import curve, mixc, noise, oval

N = 1024


def soft(rng, *layers):
    """Layers of (cells, share), brought out to the full range."""
    t = sum(noise(N, c, rng) * k for c, k in layers)
    return np.clip((t - t.mean()) / (t.std() * 4) + 0.5, 0, 1)


class Tile:
    def __init__(self, seed, dark, light, layers=((3, 0.55), (7, 0.3), (17, 0.15))):
        self.rng = np.random.default_rng(seed)
        self.t = soft(self.rng, *layers)
        self.a = mixc(dark, light, self.t)
        self.lay = None

    def tint(self, amount, colour):
        k = np.clip(amount, 0, 1)[..., None]
        self.a = self.a * (1 - k) + np.array(colour, float) * k

    def draw(self):
        if self.lay is None:
            self.lay = Image.new('RGBA', (N * 2, N * 2))
            self.d = ImageDraw.Draw(self.lay)
        return self.d

    def poly(self, pts, fill):
        """Drawn again on every side it hangs over."""
        d = self.draw()
        xs, ys = [p[0] for p in pts], [p[1] for p in pts]
        for ox in (-N, 0, N):
            for oy in (-N, 0, N):
                if max(xs) + ox < 0 or min(xs) + ox > N or max(ys) + oy < 0 or min(ys) + oy > N:
                    continue
                d.polygon([((x + ox) * 2, (y + oy) * 2) for x, y in pts], fill=fill)

    def spots(self, count):
        return [(self.rng.uniform(0, N), self.rng.uniform(0, N)) for _ in range(count)]

    def blades(self, x, y, colour, tall=(12, 26), n=(3, 6)):
        for _ in range(self.rng.integers(*n)):
            lean, h = self.rng.uniform(-12, 12), self.rng.uniform(*tall)
            q = x + self.rng.uniform(-6, 6)
            self.poly([(q - 2.4, y), (q + 2.4, y), (q + lean, y - h)], colour)

    def stone(self, x, y, r, top, low):
        k = self.rng.uniform(0, 6)
        shape = [(px + 1.5 * np.sin(i * 1.9 + k), py) for i, (px, py) in enumerate(oval(x, y, r, r * 0.68, n=14, wob=0.09))]
        self.poly([(a + 2, b + r * 0.3) for a, b in shape], low)
        self.poly(shape, top)
        self.poly([(x + (a - x) * 0.55 - r * 0.16, y + (b - y) * 0.5 - r * 0.16) for a, b in shape], tuple(min(255, int(c * 1.13)) for c in top[:3]) + (170,))

    def save(self, path, quality=80):
        img = Image.fromarray(self.a.clip(0, 255).astype('uint8'))
        if self.lay is not None:
            top = self.lay.resize((N, N), Image.LANCZOS)
            img.paste(top, mask=top)
        img.save(path, quality=quality, method=6)


def fields(out):
    """Tilled earth in long rows, with a green crop coming up in them."""
    g = Tile(41, (132, 92, 54), (170, 124, 76))
    x = np.arange(N)[None, :] / N
    y = np.arange(N)[:, None] / N
    rows = 8
    wave = 0.1 * np.sin(x * 2 * np.pi * 2 + 1) + 0.05 * np.sin(x * 2 * np.pi * 5)
    v = (y * rows + wave) % 1
    crumb = noise(N, 60, g.rng) - 0.5
    ridge = np.cos((v - 0.4 + crumb * 0.06) * 2 * np.pi)
    g.tint(np.clip(-ridge, 0, 1) ** 1.6 * 0.42, (92, 58, 34))
    g.tint(np.clip(ridge - 0.35, 0, 1) * 0.4, (202, 156, 100))
    for px, py in g.spots(190):
        s = g.rng.uniform(4, 10)
        g.stone(px, py, s, (178, 134, 86, 200), (98, 62, 38, 190))
    for r in range(rows):
        for i in range(17):
            px = (i + g.rng.uniform(-0.25, 0.25)) / 17 * N
            py = (r + 0.42 - (0.1 * np.sin(px / N * 4 * np.pi + 1) + 0.05 * np.sin(px / N * 10 * np.pi))) / rows * N
            if g.rng.random() < 0.2:
                continue
            for lean in (-13, 13, -6, 6, 0):
                h = g.rng.uniform(13, 24) * (1.1 if abs(lean) < 8 else 0.8)
                c = ((112, 150, 58), (146, 182, 78), (172, 202, 98))[g.rng.integers(0, 3)]
                g.poly(curve((px - 3, py), (px + lean * 0.4 - 4, py - h * 0.6), (px + lean, py - h), 5) + curve((px + lean, py - h), (px + lean * 0.4 + 4, py - h * 0.5), (px + 3, py), 5), c + (255,))
    g.save(out / 'g-fields.webp')


def forest(out):
    """Moss and dark turf under a litter of leaves, with the light coming through in pools."""
    g = Tile(52, (70, 96, 48), (116, 140, 66))
    g.tint(np.clip(g.t - 0.62, 0, 1) * 1.5, (176, 186, 96))
    earth = soft(g.rng, (5, 0.6), (13, 0.4))
    g.tint(np.clip((earth - 0.6) * 6, 0, 0.75), (112, 82, 52))
    for px, py in g.spots(120):
        g.blades(px, py, ((92, 124, 54), (142, 168, 78))[g.rng.integers(0, 2)] + (220,))
    kinds = ((198, 122, 52), (214, 160, 66), (164, 84, 44), (138, 98, 56), (178, 176, 78))
    for px, py in g.spots(260):
        c = kinds[g.rng.integers(0, len(kinds))]
        a, long, wide = g.rng.uniform(0, 6.28), g.rng.uniform(8, 15), g.rng.uniform(3, 5.5)
        ux, uy = np.cos(a), np.sin(a) * 0.7
        tip, foot = (px + ux * long, py + uy * long), (px - ux * long, py - uy * long)
        nx, ny = -uy * wide * 2, ux * wide * 2
        leaf = curve(foot, (px + nx, py + ny), tip, 7) + curve(tip, (px - nx, py - ny), foot, 7)
        g.poly([(q + 1.5, w + 3) for q, w in leaf], (48, 58, 32, 130))
        g.poly(leaf, c + (255,))
        g.poly([foot, tip, (tip[0] + 1.2, tip[1] + 1.4), (foot[0] + 1.2, foot[1] + 1.4)], tuple(int(v * 0.66) for v in c) + (200,))
    g.save(out / 'g-forest.webp')


def marsh(out):
    """Bog: sedge and grey mud, broken by puddles no deeper than a hand."""
    g = Tile(63, (108, 122, 82), (152, 160, 108))
    mud = soft(g.rng, (4, 0.6), (9, 0.4))
    g.tint(np.clip((mud - 0.5) * 5, 0, 0.7), (126, 108, 78))
    pool = soft(g.rng, (8, 0.6), (15, 0.4))-0.07
    rim = np.exp(-((pool - 0.66) / 0.02) ** 2)
    g.tint(rim * 0.7, (78, 70, 50))
    wet = np.clip((pool - 0.665) / 0.012, 0, 1)
    glow = soft(g.rng, (4, 1))
    water = mixc((104, 126, 110), (152, 176, 154), glow)
    g.a = g.a * (1 - wet[..., None]) + water * wet[..., None]
    g.tint(np.exp(-((pool - 0.69) / 0.006) ** 2) * 0.45, (206, 222, 200))
    dry = lambda x, y: pool[int(y) % N, int(x) % N] < 0.62
    for px, py in g.spots(210):
        if dry(px, py):
            g.blades(px, py, ((92, 116, 60), (176, 178, 104), (138, 128, 74))[g.rng.integers(0, 3)] + (235,), (14, 34))
    for px, py in g.spots(130):
        if pool[int(py), int(px)] > 0.71:
            r = g.rng.uniform(5, 11)
            g.poly(oval(px, py, r, r * 0.6, 20, 330, 16), (128, 158, 74, 255))
            g.poly(oval(px - 1, py - 1, r * 0.6, r * 0.32, 20, 330, 12), (166, 190, 98, 220))
    g.save(out / 'g-marsh.webp')


def mine(out):
    """The floor of the workings: packed rock, rubble, a seam that glints."""
    g = Tile(74, (52, 45, 49), (88, 76, 76))
    slab = soft(g.rng, (6, 0.6), (12, 0.4))
    for c in (0.3, 0.5, 0.7):
        g.tint(np.exp(-((slab - c) / 0.008) ** 2) * 0.55, (32, 27, 31))
        g.tint(np.exp(-((slab - c - 0.016) / 0.01) ** 2) * 0.22, (132, 116, 110))
    g.tint(np.clip(soft(g.rng, (3, 1)) - 0.66, 0, 1) * 1.2, (134, 96, 66))
    for px, py in g.spots(150):
        k = g.rng.uniform(0.85, 1.2)
        g.stone(px, py, g.rng.uniform(4, 15), (int(108 * k), int(95 * k), int(93 * k), 255), (34, 29, 32, 230))
    for px, py in g.spots(46):
        c = ((244, 186, 82), (255, 222, 132))[g.rng.integers(0, 2)]
        r = g.rng.uniform(3, 7)
        g.poly(oval(px, py, r * 2.6, r * 1.9, n=14), (240, 170, 70, 40))
        g.poly([(px - r, py), (px, py - r * 1.1), (px + r, py - r * 0.1), (px + r * 0.2, py + r * 0.8)], c + (255,))
    g.save(out / 'g-mine.webp')


def mountain(out):
    """Deep snow, blown into drifts, with rock showing through."""
    g = Tile(85, (196, 214, 230), (246, 250, 252), ((3, 0.5), (6, 0.35), (12, 0.15)))
    drift = soft(g.rng, (3, 0.7), (7, 0.3))
    for c in (0.36, 0.66):
        g.tint(np.clip(1 - np.abs(drift - c + 0.03) / 0.035, 0, 1) * 0.42 * (drift < c), (156, 184, 210))
        g.tint(np.clip(1 - np.abs(drift - c - 0.012) / 0.014, 0, 1) * 0.8, (255, 255, 255))
    for px, py in g.spots(34):
        r = g.rng.uniform(7, 19)
        g.stone(px, py, r, (142, 154, 166, 255), (108, 128, 150, 200))
        g.poly(oval(px - 1, py - r * 0.3, r * 0.86, r * 0.38, 175, 365, 12), (250, 252, 254, 255))
    for px, py in g.spots(130):
        r = g.rng.uniform(1.4, 3)
        g.poly([(px - r, py), (px, py - r), (px + r, py), (px, py + r)], (255, 255, 255, 255))
    for px, py in g.spots(26):
        g.blades(px, py, (150, 146, 118, 220), (10, 20), (3, 5))
    g.save(out / 'g-mountain.webp')


def cinder(out):
    """The yard of a burnt keep: scorched setts under ash, and fire still alive in the joints."""
    g = Tile(96, (52, 43, 41), (86, 72, 67))
    heat = soft(g.rng, (3, 0.7), (7, 0.3))
    a = np.asarray(Image.fromarray(g.a.clip(0, 255).astype('uint8'))).astype(float)
    g.a = a * 0.62
    rows, cols = 8, 8
    for r in range(rows):
        for c in range(cols):
            w, h = N / cols, N / rows
            x0, y0 = (c + 0.5 * (r % 2)) * w, r * h
            j = lambda: g.rng.uniform(-9, 9)
            pts = [(x0 + 6 + j(), y0 + 5 + j()), (x0 + w - 6 + j(), y0 + 5 + j()), (x0 + w - 5 + j(), y0 + h - 6 + j()), (x0 + 6 + j(), y0 + h - 6 + j())]
            if g.rng.random() < 0.2:
                continue
            k = g.rng.uniform(0.86, 1.14)
            hot = heat[int(y0 + h / 2) % N, int(x0 + w / 2) % N]
            low = (226, 98, 36, 255) if hot > 0.8 else (138, 56, 30, 255) if hot > 0.7 else (38, 30, 30, 255)
            g.poly([(q + (q - x0 - w / 2) * 0.06, v + 5) for q, v in pts], low)
            g.poly(pts, (int(80 * k), int(67 * k), int(63 * k), 255))
            g.poly([pts[0], pts[1], (pts[1][0] - 9, pts[1][1] + 8), (pts[0][0] + 9, pts[0][1] + 8)], (int(94 * k), int(79 * k), int(74 * k), 120))
    for px, py in g.spots(70):
        r = g.rng.uniform(10, 40)
        g.poly(oval(px, py, r, r * 0.4, wob=0.1, n=24), (132, 122, 116, 40))
    for px, py in g.spots(80):
        r = g.rng.uniform(1.6, 4)
        g.poly(oval(px, py, r * 2.4, r * 2, n=10), (240, 100, 36, 60))
        g.poly(oval(px, py, r, r * 0.8, n=8), (255, 176, 84, 255))
    g.save(out / 'g-cinder.webp')


def sky(out):
    """Looking down on a sea of evening cloud, a long way below."""
    g = Tile(107, (242, 196, 148), (252, 228, 190), ((2, 0.6), (4, 0.4)))
    g.tint(np.clip(0.42 - g.t, 0, 1) * 1.4, (156, 190, 208))
    order = sorted(g.spots(30), key=lambda p: p[1])
    for px, py in order:
        w = g.rng.uniform(60, 170)
        puffs = [(px + q * w, py - (1 - q * q) * w * 0.2 * g.rng.uniform(0.7, 1.2), w * (0.36 - 0.2 * abs(q)) * g.rng.uniform(0.85, 1.2)) for q in np.linspace(-1, 1, 7)]
        for dy, grow, c in ((9, 1.04, (226, 168, 132, 90)), (0, 1, (255, 240, 220, 150)), (-6, 0.8, (255, 252, 244, 170))):
            for x, y, r in puffs:
                g.poly(oval(x, y + dy, r * grow, r * 0.56 * grow, n=26), c)
    g.lay = g.lay.filter(ImageFilter.GaussianBlur(5))
    g.save(out / 'g-sky.webp')


PIECES = [fields, forest, marsh, mine, mountain, cinder, sky]
