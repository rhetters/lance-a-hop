"""Paints what Endless Mode passes in space: the sky, the Moon, the planets and small drifting things.
Run from the repo's root: python art/tools/space.py"""
import numpy as np
from PIL import Image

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


sky()
ball('space-moon', moon)
ball('space-mars', mars)
ball('space-jupiter', jupiter)
ball('space-saturn', banded([[238, 214, 160], [216, 178, 118], [246, 228, 184], [206, 166, 112]], 0.25, 2), ring=([232, 206, 156], [178, 142, 104]))
ball('space-uranus', banded([[160, 220, 218], [138, 204, 208], [176, 230, 224]], 0.2, 1))
ball('space-neptune', banded([[70, 118, 200], [54, 92, 176], [92, 146, 216], [60, 104, 188]], 0.6, 1.6))
rock()
twinkle()
