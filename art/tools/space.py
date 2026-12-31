"""Paints what Endless Mode passes in space: the sky, the Moon, the planets and small drifting things.
Run from the repo's root: python art/tools/space.py"""
import numpy as np
from PIL import Image, ImageDraw, ImageFilter

OUT = 'src/assets/art/'
rng = np.random.default_rng(520)


def noise(n, cells, octaves=4, tile=True):
    """Soft noise from 0 to 1 that repeats at its edges."""
    total, amp, out = 0, 1.0, np.zeros((n, n))
    for o in range(octaves):
        c = cells * 2 ** o
        g = rng.random((c, c))
        t = np.arange(n) / n * c
        i = t.astype(int)
        f = t - i
        f = f * f * (3 - 2 * f)
        a, b = i % c, (i + 1) % c
        top = g[a][:, a] * (1 - f) + g[a][:, b] * f
        low = g[b][:, a] * (1 - f) + g[b][:, b] * f
        out += amp * (top * (1 - f[:, None]) + low * f[:, None])
        total += amp
        amp *= 0.5
    return out / total


def mix(a, b, k):
    return np.asarray(a, float) * (1 - k[..., None]) + np.asarray(b, float) * k[..., None]


def save(name, rgb, alpha=None):
    px = np.clip(rgb, 0, 255).astype('uint8')
    if alpha is not None:
        px = np.dstack([px, np.clip(alpha * 255, 0, 255).astype('uint8')])
    Image.fromarray(px).save(f'{OUT}{name}.webp', quality=88, method=6)


def sky():
    n = 1024
    a, b = noise(n, 3), noise(n, 4)
    col = mix([17, 24, 52], [34, 50, 92], np.clip((a - 0.35) * 2, 0, 1))
    col = mix(col, [38, 92, 112], np.clip((b - 0.55) * 2.2, 0, 0.55))
    col = mix(col, [120, 84, 96], np.clip((noise(n, 3) - 0.62) * 2.4, 0, 0.4))
    y, x = np.mgrid[0:n, 0:n]
    for k in range(230):
        r = rng.choice([1.1, 1.5, 2.2, 3.4], p=[0.5, 0.3, 0.15, 0.05])
        cx, cy = rng.random(2) * n
        dx, dy = (x - cx + n / 2) % n - n / 2, (y - cy + n / 2) % n - n / 2
        glow = np.exp(-(dx ** 2 + dy ** 2) / (2 * r * r)) * rng.uniform(0.35, 0.95)
        col = mix(col, [255, 240, 205] if k % 3 else [205, 228, 255], glow)
    save('g-space', col)


def ball(name, paint, n=512, ring=None):
    wide = int(n * (1.9 if ring else 1))
    y, x = np.mgrid[0:n, 0:wide]
    r = n * (0.36 if ring else 0.47)
    u, v = (x - wide / 2) / r, (y - n / 2) / r
    d = np.hypot(u, v)
    z = np.sqrt(np.clip(1 - d * d, 0, 1))
    lat = np.arcsin(np.clip(v * 0.96 + u * 0.22, -1, 1))
    tex = noise(1024, 5)
    here = tex[(y * 1024 // n) % 1024, (x * 1024 // n) % 1024]
    col = paint(u, v, lat, here, z)
    light = np.clip(-0.55 * u - 0.6 * v + 0.62 * z, 0, 1)
    col = col * (0.42 + 0.72 * light)[..., None]
    col = mix(col, [255, 244, 214], np.clip(light - 0.86, 0, 1) * 1.6)
    # A soft rim of light, as on the painted things of the quest.
    col = mix(col, [250, 232, 196], np.clip((d - 0.9) * 5, 0, 0.35) * (u + v < 0.2))
    alpha = np.clip((1 - d) * r / 1.5, 0, 1)
    if ring:
        t = -0.3
        p, q = u * np.cos(t) - v * np.sin(t), (u * np.sin(t) + v * np.cos(t)) / 0.27
        e = np.hypot(p, q)
        band = np.clip((e - 1.3) * 24, 0, 1) * np.clip((2.2 - e) * 24, 0, 1)
        gap = 1 - 0.8 * np.exp(-((e - 1.85) / 0.035) ** 2)
        a2 = band * gap * np.where((q < 0) & (d < 1), 0, 1)
        rc = mix(ring[0], ring[1], 0.5 + 0.5 * np.sin(e * 34))
        col = mix(col * alpha[..., None], rc, a2) / np.maximum(1 - (1 - alpha) * (1 - a2), 1e-3)[..., None]
        alpha = 1 - (1 - alpha) * (1 - a2)
    save(name, col, alpha)


def moon(u, v, lat, here, z):
    col = mix([214, 208, 192], [168, 164, 158], np.clip((here - 0.4) * 2.4, 0, 1))
    for _ in range(26):
        a, far, r = rng.random() * 6.28, rng.random() ** 0.6 * 0.88, rng.choice([0.05, 0.08, 0.13, 0.19], p=[0.45, 0.3, 0.17, 0.08])
        cu, cv = np.cos(a) * far, np.sin(a) * far
        e = np.hypot(u - cu, v - cv) / r
        col = mix(col, [142, 138, 136], np.clip((1 - e) * 5, 0, 0.65))
        lip = np.exp(-((e - 1.05) / 0.13) ** 2) * ((u - cu) + (v - cv) > 0)
        col = mix(col, [240, 234, 216], lip * 0.6)
    return col


def banded(colours, wobble, many):
    def paint(u, v, lat, here, z):
        t = (lat * many + (here - 0.5) * wobble) / np.pi + 0.5
        t = np.clip(t % 1, 0, 0.999) * len(colours)
        i = t.astype(int)
        k = np.clip((t - i - 0.7) / 0.3, 0, 1)
        c = np.asarray(colours, float)
        return c[i] * (1 - k[..., None]) + c[(i + 1) % len(colours)] * k[..., None]
    return paint


def mars(u, v, lat, here, z):
    col = mix([214, 116, 70], [158, 72, 46], np.clip((here - 0.42) * 3, 0, 1))
    return mix(col, [246, 232, 214], np.clip((-v - 0.84 + here * 0.12) * 12, 0, 1))


def jupiter(u, v, lat, here, z):
    col = banded([[236, 212, 172], [204, 146, 100], [242, 226, 196], [186, 120, 82], [230, 196, 150]], 0.7, 2)(u, v, lat, here, z)
    e = np.hypot((u - 0.32) / 0.24, (v - 0.3) / 0.13)
    return mix(col, [196, 84, 58], np.clip((1 - e) * 4, 0, 0.9))


def rock():
    n = 256
    y, x = np.mgrid[0:n, 0:n]
    u, v = (x - n / 2) / (n * 0.42), (y - n / 2) / (n * 0.34)
    a = np.arctan2(v, u)
    edge = 0.9 + 0.07 * np.sin(3 * a + 1) + 0.05 * np.sin(5 * a)
    d = np.hypot(u, v) / edge
    z = np.sqrt(np.clip(1 - d * d, 0, 1))
    here = noise(n, 5)
    col = mix([164, 142, 124], [116, 98, 92], np.clip((here - 0.4) * 3, 0, 1))
    for cu, cv, r in [(-0.3, -0.1, 0.2), (0.35, 0.25, 0.26), (0.2, -0.45, 0.13), (-0.45, 0.4, 0.14)]:
        col = mix(col, [88, 74, 74], np.clip((1 - np.hypot(u - cu, v - cv) / r) * 4, 0, 0.7))
    col = col * (0.5 + 0.75 * np.clip(-0.5 * u - 0.6 * v + 0.6 * z, 0, 1))[..., None]
    save('h-asteroid', col, np.clip((1 - d) * 60, 0, 1))


def twinkle():
    n = 128
    y, x = np.mgrid[0:n, 0:n]
    u, v = np.abs(x - n / 2 + 0.5) / (n / 2), np.abs(y - n / 2 + 0.5) / (n / 2)
    d = u ** 0.55 + v ** 0.55
    save('h-twinkle', mix([255, 214, 92], [255, 250, 226], np.clip((1 - d) * 2.4, 0, 1)), np.clip((1 - d) * 14, 0, 1))



# The star the hero lands on, the same as in src/render/star.js: how far out its points and its dips are, and which way it is turned.
OUTER, INNER, TURN = 1.26, 0.8, -np.pi / 4 + 0.2


def star(k, n, far=1.3):
    out = []
    for i in range(10):
        a = TURN + i * np.pi / 5
        r = (INNER if i % 2 else OUTER) * k
        out.append(((np.cos(a) * r / far + 1) * n / 2, (np.sin(a) * r / far + 1) * n / 2))
    return out


def carved():
    """Top on the left half and one of its ten sides on the right, carved gold."""
    n = 1024
    brown, deep, pale = (128, 66, 14), (176, 104, 22), (255, 232, 132)
    y, x = np.mgrid[0:n, 0:n]
    d = np.hypot(x - n / 2, y - n / 2) / (n / 2)
    grain = noise(n, 8)
    col = mix([255, 214, 84], [236, 160, 36], np.clip(d * 1.05, 0, 1))
    col = mix(col, [255, 226, 118], np.clip((grain - 0.5) * 1.6, 0, 0.5))
    top = Image.fromarray(np.clip(col, 0, 255).astype('uint8'))
    g = ImageDraw.Draw(top)

    def line(k, wide, tint):
        p = star(k, n)
        g.line(p + p[:2], fill=tint, width=wide, joint='curve')

    line(1.0, 40, deep)
    line(0.955, 8, pale)
    line(0.86, 11, brown)
    line(0.835, 5, pale)
    g.polygon(star(0.5, n), fill=(255, 224, 104))
    line(0.5, 11, brown)
    line(0.465, 5, (255, 246, 190))
    for i in range(5):
        a = TURN + i * 2 * np.pi / 5
        for far, r, tint in [(0.76, 0.075, brown), (0.76, 0.05, (255, 238, 150))]:
            pts = [((np.cos(a) * far + np.cos(a + t) * r * s + 0) / 1.3, (np.sin(a) * far + np.sin(a + t) * r * s) / 1.3) for t, s in ((0, 1.5), (np.pi / 2, 0.8), (np.pi, 1.5), (-np.pi / 2, 0.8))]
            g.polygon([((u + 1) * n / 2, (v + 1) * n / 2) for u, v in pts], fill=tint)
        for off in (-0.16, 0.16):
            p, q = [((np.cos(a + np.pi / 5 + off) * r / 1.3 + 1) * n / 2, (np.sin(a + np.pi / 5 + off) * r / 1.3 + 1) * n / 2) for r in (0.46, 0.57)]
            g.line([p, q], fill=deep, width=9)
    top = np.asarray(top.filter(ImageFilter.GaussianBlur(1.2)), float)
    top = mix(top, [255, 252, 222], np.exp(-(d / 0.2) ** 2) * 0.9)

    side = Image.fromarray(np.clip(mix([240, 170, 46], [188, 108, 26], y / n) + (grain - 0.5)[..., None] * 34, 0, 255).astype('uint8'))
    g = ImageDraw.Draw(side)
    for y0, y1, tint in ((0, 60, pale), (60, 84, brown), (n - 110, n - 88, brown), (n - 88, n, deep)):
        g.rectangle([0, y0, n, y1], fill=tint)
    for tint, wide, off in ((brown, 44, 0), ((255, 214, 100), 16, -10)):
        for mirror in (1, -1):
            pts = []
            for t in np.linspace(0, 1, 90):
                a = t * 2.6 * np.pi
                r = 178 * (1 - 0.86 * t)
                pts.append((n / 2 + mirror * (250 - np.cos(a) * r), 470 + off + np.sin(a) * r * 1.15))
            g.line([(n / 2, 740 + off)] + pts, fill=tint, width=wide, joint='curve')
        g.ellipse([n / 2 - 34, 300 + off, n / 2 + 34, 368 + off], fill=tint)
    side = np.asarray(side.filter(ImageFilter.GaussianBlur(2)), float)
    save('space-star', np.asarray(Image.fromarray(np.clip(np.hstack([top, side]), 0, 255).astype('uint8')).resize((1024, 512), Image.LANCZOS), float))


def glow():
    n = 512
    y, x = np.mgrid[0:n, 0:n]
    u, v = (x - n / 2) / (n / 2), (y - n / 2) / (n / 2)
    alpha = 0.62 * np.exp(-((np.hypot(u, v * 1.25)) / 0.52) ** 2) * np.clip((1 - np.hypot(u, v)) * 5, 0, 1)
    col = np.full((n, n, 3), [255, 196, 84], float)
    for cu, cv, r in [(-0.72, -0.4, 0.12), (0.7, -0.52, 0.15), (0.82, 0.2, 0.08), (-0.6, 0.55, 0.1), (0.42, 0.72, 0.13), (-0.3, -0.78, 0.07), (-0.85, 0.12, 0.06)]:
        k = np.clip((1 - (np.abs(u - cu) / r) ** 0.55 - (np.abs(v - cv) / r) ** 0.55) * 5, 0, 1)
        col, alpha = mix(col, [255, 246, 206], k), np.maximum(alpha, k)
    save('space-glow', col, alpha)


def port():
    """Heaven's last platform: night-blue enamel in gold, round, with a star to stand on."""
    n = 1024
    y, x = np.mgrid[0:n, 0:n]
    d = np.hypot(x - n / 2, y - n / 2) / (n / 2)
    col = mix([52, 84, 150], [26, 40, 88], np.clip(d, 0, 1)) + (noise(n, 8) - 0.5)[..., None] * 26
    for at, wide, tint in ((0.93, 0.075, [240, 190, 84]), (0.985, 0.02, [150, 92, 30]), (0.85, 0.012, [150, 92, 30]), (0.7, 0.012, [240, 206, 120])):
        col = mix(col, tint, np.clip((wide - np.abs(d - at)) * 160, 0, 1))
    top = Image.fromarray(np.clip(col, 0, 255).astype('uint8'))
    g = ImageDraw.Draw(top)
    g.polygon(star(0.56, n), fill=(255, 212, 92))
    p = star(0.56, n)
    g.line(p + p[:2], fill=(140, 82, 22), width=10, joint='curve')
    for i in range(12):
        a = i * np.pi / 6
        cx, cy = n / 2 + np.cos(a) * n * 0.39, n / 2 + np.sin(a) * n * 0.39
        g.ellipse([cx - 11, cy - 11, cx + 11, cy + 11], fill=(255, 240, 190))
    top = top.filter(ImageFilter.GaussianBlur(1.2)).resize((512, 512), Image.LANCZOS)
    stone = Image.open(OUT + 'sky-stone.webp').convert('RGB').crop((512, 0, 1024, 512))
    s = np.asarray(stone, float)
    grey = s.mean(axis=2, keepdims=True) / 255
    y = np.mgrid[0:512, 0:512][0] / 512
    side = mix(grey * np.array([120, 150, 226]) * 1.05, grey * np.array([255, 206, 110]) * 1.15, np.clip((0.16 - y) * 40, 0, 1))
    save('space-port', np.hstack([np.asarray(top, float), side]))


sky()
carved()
glow()
port()
ball('space-moon', moon)
ball('space-mars', mars)
ball('space-jupiter', jupiter)
ball('space-saturn', banded([[238, 214, 160], [216, 178, 118], [246, 228, 184], [206, 166, 112]], 0.25, 2), ring=([232, 206, 156], [178, 142, 104]))
ball('space-uranus', banded([[160, 220, 218], [138, 204, 208], [176, 230, 224]], 0.2, 1))
ball('space-neptune', banded([[70, 118, 200], [54, 92, 176], [92, 146, 216], [60, 104, 188]], 0.6, 1.6))
rock()
twinkle()
