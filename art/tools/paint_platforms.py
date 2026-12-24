"""Paints the platforms of the stages after the River: a top and a side to each, on one sheet.

Run through prepare_art.py: python art/tools/prepare_art.py stages
"""

import numpy as np
from PIL import Image, ImageDraw
from paint_river import mixc, noise, polar, sheet

S = 1024
C = S / 2


def pt(q, a):
    return (C + np.cos(a) * q * C, C + np.sin(a) * q * C)


def img(a):
    return Image.fromarray(np.asarray(a).clip(0, 255).astype('uint8'))


def ring(d, q, colour, width):
    d.ellipse((C - q * C, C - q * C, C + q * C, C + q * C), outline=colour, width=width)


def dim(c, k):
    return tuple(int(min(255, v * k)) for v in c)


def patches(im, seed, amount, dark, light, line, rim=0.0, top=False):
    """Moss, snow or ash lying in patches. `rim` keeps them to the outside; `top` to the upper side."""
    s = im.width
    rng = np.random.default_rng(seed)
    n = noise(s, 5, rng, 7) * 0.6 + noise(s, 15, rng, 19) * 0.28 + noise(s, 40, rng, 44) * 0.12
    if rim:
        n = n * np.clip((polar(s)[2] - rim) / 0.34, 0, 1.12)
    if top:
        n = n + np.linspace(0.42, -0.5, s)[:, None]
    cut = 1 - amount
    e = np.clip((n - cut) / 0.012, 0, 1)[..., None]
    col = mixc(dark, light, np.clip((n - cut) / 0.13 * 0.8 + (noise(s, 90, rng) - 0.5) * 0.4, 0, 1))
    k = np.clip(1 - np.abs(n - cut - 0.006) / 0.01, 0, 1)[..., None] * 0.7
    a = np.asarray(im).astype(float)
    a = a * (1 - e) + col * e
    return img(a * (1 - k) + np.array(line, float) * k)


# ---------------------------------------------------------------- tops
def wood(seed, light, dark, line, bark, rings=(0.24, 0.35, 0.46, 0.58, 0.69, 0.78)):
    rng = np.random.default_rng(seed)
    x, y, r, a = polar(S)
    wob = 0.02 * np.sin(a * 3 + seed) + 0.012 * np.sin(a * 8) + 0.03 * (noise(S, 6, rng) - 0.5)
    rr = r + wob
    top = mixc(light, dark, np.clip(rr, 0, 1))
    for q in rings:
        k = (np.exp(-((rr - q) / 0.011) ** 2) * 0.55 + np.exp(-((rr - q - 0.02) / 0.03) ** 2) * 0.16)[..., None]
        top = top * (1 - k) + np.array(line) * k
    k = np.clip((r + wob * 0.6 - 0.86) / 0.012, 0, 1)[..., None]
    top = top * (1 - k) + np.array(bark) * (0.84 + 0.3 * noise(S, 26, rng))[..., None] * k
    k = np.exp(-((r + wob * 0.6 - 0.86) / 0.012) ** 2)[..., None] * 0.8
    im = img(top * (1 - k) + np.array(dim(bark, 0.6)) * k)
    d = ImageDraw.Draw(im)
    for i in range(6):
        q = i / 6 * 6.283 + rng.uniform(-0.3, 0.3)
        d.polygon([pt(1.02, q - 0.03), pt(1.02, q + 0.03), pt(0.62 if i % 3 == 0 else 0.84, q)], fill=dim(line, 0.6))
    return im


def boards(seed, light, dark, gap, count=6, nails=None):
    rng = np.random.default_rng(seed)
    a = np.zeros((S, S, 3))
    for i in range(count):
        y0, y1 = int(i / count * S), int((i + 1) / count * S)
        a[y0:y1] = mixc(dark, light, noise(S, 40, np.random.default_rng(seed * 50 + i), 5)[y0:y1]) * rng.uniform(0.92, 1.07)
    im = img(a)
    d = ImageDraw.Draw(im)
    for i in range(count):
        y0 = i / count * S
        d.line((0, y0, S, y0), fill=gap, width=13)
        d.line((0, y0 + 11, S, y0 + 11), fill=dim(light, 1.08), width=5)
        for _ in range(3):
            q, w = rng.uniform(0.05, 0.8) * S, rng.uniform(80, 210)
            yy = y0 + rng.uniform(0.2, 0.8) * S / count
            d.line([(q + k * w, yy + 5 * np.sin(k * 6)) for k in np.linspace(0, 1, 10)], fill=dim(dark, 0.86), width=5)
        half = np.sqrt(max(0, 0.72 ** 2 - ((i + 0.5) / count * 2 - 1) ** 2)) * C
        if nails and half > 60:
            for q in (C - half, C + half):
                yy = y0 + S / count / 2
                d.ellipse((q - 11, yy - 11, q + 11, yy + 11), fill=nails)
    return im


def slabs(seed, light, dark, gap, rings=((0.2, 0.58, 6), (0.58, 1.0, 11))):
    """Cut stones laid in rings."""
    rng = np.random.default_rng(seed)
    x, y, r, a = polar(S)
    n = noise(S, 7, rng) * 0.5 + noise(S, 22, rng) * 0.3 + noise(S, 60, rng) * 0.2
    top = mixc(dark, light, np.clip((n - 0.25) * 2 - (x + y) * 0.06, 0, 1))
    for lo, hi, count in rings:
        turn = rng.uniform(0, 6)
        for i in range(count):
            m = (r >= lo) & (r < hi) & (np.floor(((a + turn) % 6.2832) / 6.2832 * count) == i)
            top[m] *= rng.uniform(0.9, 1.08)
        im = img(top)
        d = ImageDraw.Draw(im)
        for i in range(count):
            q = i / count * 6.2832 - turn + rng.uniform(-0.03, 0.03)
            line = [pt(lo, q), pt((lo + hi) / 2, q + rng.uniform(-0.02, 0.02)), pt(hi, q)]
            d.line([(u + 7, v + 7) for u, v in line], fill=dim(light, 1.07), width=5)
            d.line(line, fill=gap, width=12)
        for q in (lo, hi):
            ring(d, q, gap, 11)
        top = np.asarray(im).astype(float)
    return img(top)


def flags(seed, light, dark, gap, cuts=(0, 0.3, 0.68, 1)):
    """Square flagstones in rows."""
    rng = np.random.default_rng(seed)
    n = noise(S, 7, rng) * 0.5 + noise(S, 24, rng) * 0.3 + noise(S, 60, rng) * 0.2
    a = mixc(dark, light, np.clip((n - 0.2) * 1.7, 0, 1))
    lines = []
    for i in range(len(cuts) - 1):
        y0, y1 = int(cuts[i] * S), int(cuts[i + 1] * S)
        xs = [0] + [int((k + (0.5 if i % 2 else 0.15) + rng.uniform(-0.08, 0.08)) / 2.6 * S) for k in range(3)] + [S]
        for x0, x1 in zip(xs, xs[1:]):
            a[y0:y1, x0:x1] *= rng.uniform(0.9, 1.08)
            lines.append((x1, y0, x1 + rng.uniform(-9, 9), y1))
        lines.append((0, y1, S, y1 + rng.uniform(-6, 6)))
    im = img(a)
    d = ImageDraw.Draw(im)
    for x0, y0, x1, y1 in lines:
        d.line((x0 + 8, y0 + 8, x1 + 8, y1 + 8), fill=dim(light, 1.07), width=5)
        d.line((x0, y0, x1, y1), fill=gap, width=13)
    return im


def band(im, lo, colour, edge, marks=0):
    """A hoop or a kerb round the rim."""
    x, y, r, a = polar(S)
    k = np.clip((r - lo) / 0.01, 0, 1)[..., None]
    n = 0.88 + 0.26 * np.clip(0.5 - (x + y) * 0.4, 0, 1)
    im = img(np.asarray(im).astype(float) * (1 - k) + np.array(colour) * n[..., None] * k)
    d = ImageDraw.Draw(im)
    ring(d, lo, edge, 10)
    for i in range(marks):
        u, v = pt((lo + 1) / 2, i / marks * 6.283 + 0.2)
        d.ellipse((u - 14, v - 14, u + 14, v + 14), fill=edge)
        d.ellipse((u - 11, v - 13, u + 7, v + 5), fill=dim(colour, 1.35))
    return im


# ---------------------------------------------------------------- sides
def grainy(rng, light, dark):
    n = np.asarray(img(noise(S, 32, rng) * 255).resize((S, S * 6)).crop((0, 0, S, S))).astype(float)[..., None] / 255
    return np.array(dark) * (1 - n) + np.array(light) * n


def bark(seed, light, dark, line, count=32):
    rng = np.random.default_rng(seed)
    im = img(grainy(rng, light, dark))
    d = ImageDraw.Draw(im)
    for i in range(count):
        x0 = (i + rng.uniform(-0.3, 0.3)) / count * S
        y0, y1 = sorted(rng.uniform(-0.1, 1.1, 2) * S)
        pts = [(x0 + 8 * np.sin(q / 80 + i), q) for q in np.linspace(y0, y1, 12)]
        d.line(pts, fill=line, width=int(rng.integers(5, 11)))
        d.line([(u + 8, v) for u, v in pts], fill=dim(light, 1.18), width=3)
    return im


def staves(seed, light, dark, line, hoops=(), hoop=(96, 92, 92), count=18):
    rng = np.random.default_rng(seed)
    im = img(grainy(rng, light, dark))
    d = ImageDraw.Draw(im)
    for i in range(count):
        q = i / count * S
        d.line((q, 0, q, S), fill=line, width=12)
        d.line((q + 10, 0, q + 10, S), fill=dim(light, 1.12), width=4)
    for y0, h in hoops:
        y0, h = y0 * S, h * S
        d.rectangle((0, y0, S, y0 + h), fill=hoop)
        d.rectangle((0, y0 + h * 0.18, S, y0 + h * 0.36), fill=dim(hoop, 1.36))
        for q in (y0, y0 + h):
            d.line((0, q, S, q), fill=dim(hoop, 0.42), width=9)
        for i in range(12):
            q = (i + 0.5) / 12 * S
            d.ellipse((q - 11, y0 + h / 2 - 11, q + 11, y0 + h / 2 + 11), fill=dim(hoop, 0.55))
            d.ellipse((q - 9, y0 + h / 2 - 11, q + 5, y0 + h / 2 + 3), fill=dim(hoop, 1.5))
    return im


def courses(seed, light, dark, gap, rows=5, count=9):
    rng = np.random.default_rng(seed)
    n = noise(S, 9, rng, 16) * 0.6 + noise(S, 50, rng) * 0.4
    a = mixc(dark, light, n)
    ys = [int(i / rows * S) for i in range(rows + 1)]
    cuts = []
    for k in range(rows):
        xs = [(i + 0.5 * (k % 2) + rng.uniform(-0.12, 0.12)) / count * S for i in range(count)]
        for i, x0 in enumerate(xs):
            x1 = xs[(i + 1) % count]
            t = rng.uniform(0.86, 1.1)
            for lo, hi in (((x0, x1),) if x1 > x0 else ((x0, S), (0, x1))):
                a[ys[k]:ys[k + 1], int(max(0, lo)):int(hi)] *= t
            cuts.append((x0, ys[k], ys[k + 1]))
    im = img(a)
    d = ImageDraw.Draw(im)
    for y in ys:
        d.line([(q, y + 5 * np.sin(q / S * 6.283 * 4 + y)) for q in range(0, S + 1, 16)], fill=gap, width=12)
        d.line([(q, y + 10 + 5 * np.sin(q / S * 6.283 * 4 + y)) for q in range(0, S + 1, 16)], fill=dim(light, 1.08), width=4)
    for x0, y0, y1 in cuts:
        d.line((x0, y0, x0 + 4, y1), fill=gap, width=11)
        d.line((x0 + 9, y0 + 8, x0 + 13, y1 - 6), fill=dim(light, 1.05), width=4)
    return im


def finish(top, side, boss, ink, foot=(40, 30, 24), hold=0.5):
    """The boss that marks the perfect zone, the rim line, and shade where the side meets the ground."""
    d = ImageDraw.Draw(top)
    q = 0.15 * C
    for dy, c, w in ((12, dim(boss, 0.42), 1.08), (0, boss, 1), (-5, dim(boss, 1.28), 0.72)):
        d.ellipse((C - q * w, C - q * w + dy, C + q * w, C + q * w + dy), fill=c)
    ring(d, 0.995, ink, 9)
    a = np.asarray(side).astype(float)
    v = np.linspace(0, 1, S)[:, None, None]
    a = a * (1.05 - 0.2 * v)
    # The ground is at 0.77 of the way down.
    k = np.clip((v - 0.5) / 0.27, 0, 1) ** 2 * hold
    a = a * (1 - k) + np.array(foot) * k
    side = img(a)
    d = ImageDraw.Draw(side)
    d.rectangle((0, 0, S, 10), fill=ink)
    d.rectangle((0, 11, S, 20), fill=dim(np.asarray(side)[40].mean(0), 1.22))
    return top, side


def cracks(im, seed, count, side=False):
    """Fire showing through the breaks."""
    rng = np.random.default_rng(seed)
    d = ImageDraw.Draw(im)
    for _ in range(count):
        a = rng.uniform(0, 6.283)
        q = (rng.uniform(0, S), rng.uniform(0.1, 0.7) * S) if side else pt(rng.uniform(0.3, 0.95), a)
        turn = rng.uniform(0, 6.283)
        line = [q]
        for _ in range(rng.integers(4, 8)):
            turn += rng.uniform(-0.9, 0.9)
            line.append((line[-1][0] + np.cos(turn) * 42, line[-1][1] + np.sin(turn) * 42))
        for w, c in ((22, (74, 32, 22)), (12, (206, 82, 30)), (5, (255, 190, 92))):
            d.line(line, fill=c, width=w, joint='curve')
    return im


SNOW = dict(dark=(206, 222, 236), light=(252, 254, 255), line=(140, 164, 188))
MOSS = dict(dark=(84, 116, 48), light=(158, 186, 82), line=(58, 74, 34))
SLIME = dict(dark=(78, 98, 62), light=(136, 150, 90), line=(52, 62, 42))
IRON = (112, 108, 108)


# ---------------------------------------------------------------- Fields
def cask(out):
    top = boards(3, (232, 196, 128), (204, 160, 94), (112, 70, 38), 6)
    top = band(top, 0.87, (190, 132, 74), (92, 54, 30))
    side = staves(4, (190, 128, 70), (146, 92, 50), (84, 50, 28), ((0.09, 0.1), (0.42, 0.1)))
    sheet(out, 'fields-cask', *finish(top, side, (150, 84, 48), (82, 48, 28)))


def kiln(out):
    top = slabs(6, (222, 142, 98), (188, 104, 68), (120, 62, 44), ((0.2, 0.55, 8), (0.55, 0.86, 14), (0.86, 1.0, 22)))
    side = courses(7, (204, 118, 80), (164, 84, 56), (104, 54, 40), 7, 12)
    sheet(out, 'fields-kiln', *finish(top, side, (240, 206, 146), (96, 48, 34)))


def bushel(out):
    """A great basket with its lid on, woven round and round."""
    x, y, r, a = polar(S)
    spokes = 26
    ringn = np.floor(r * 13)
    over = np.sin(a * spokes / 2 + ringn * np.pi)
    deep = np.abs(np.sin(r * 13 * np.pi))
    top = mixc((176, 122, 62), (238, 198, 122), np.clip(0.5 + 0.34 * over + 0.4 * (deep - 0.5), 0, 1))
    k = np.clip(1 - deep / 0.22, 0, 1)[..., None] * 0.75
    top = band(img(top * (1 - k) + np.array((108, 68, 34)) * k), 0.88, (212, 162, 92), (102, 64, 34))
    u = np.arange(S)[None, :] / S
    v = np.arange(S)[:, None] / S
    row = np.floor(v * 12)
    deep = np.abs(np.sin(v * 12 * np.pi))
    over = np.sin(u * 2 * np.pi * 22 + row * np.pi)
    side = mixc((146, 96, 48), (218, 172, 100), np.clip(0.5 + 0.34 * over + 0.4 * (deep - 0.5), 0, 1))
    k = np.clip(1 - deep / 0.22, 0, 1)[..., None] * 0.75
    side = img(side * (1 - k) + np.array((92, 56, 30)) * k)
    d = ImageDraw.Draw(side)
    for q in (0.02, 0.4):
        d.rectangle((0, q * S, S, q * S + 74), fill=(204, 68, 48) if q > 0.1 else (222, 176, 104))
        for w in (q * S, q * S + 74):
            d.line((0, w, S, w), fill=(96, 48, 30), width=8)
    sheet(out, 'fields-bushel', *finish(top, side, (196, 64, 46), (92, 56, 30)))


# ---------------------------------------------------------------- Ramparts
WALL = dict(light=(208, 202, 188), dark=(170, 163, 149), gap=(104, 97, 88))


def turret(out):
    top = slabs(11, **WALL)
    side = courses(12, (190, 183, 168), (146, 139, 126), (88, 81, 73), 5, 9)
    d = ImageDraw.Draw(side)
    # Arrow slits.
    for i in range(6):
        q = (i + 0.5) / 6 * S
        d.rounded_rectangle((q - 15, 250, q + 15, 470), 15, fill=(52, 46, 44))
        d.rounded_rectangle((q - 34, 340, q + 34, 368), 12, fill=(52, 46, 44))
    sheet(out, 'wall-turret', *finish(patches(top, 13, 0.27, **MOSS, rim=0.6), patches(side, 14, 0.24, **MOSS), (208, 162, 54), (78, 71, 64), (44, 62, 50), 0.72))


def walk(out):
    top = flags(15, **WALL)
    side = courses(16, (184, 177, 163), (140, 133, 121), (84, 77, 70), 6, 8)
    d = ImageDraw.Draw(side)
    d.rectangle((0, 0, S, 118), fill=(200, 193, 178))
    d.line((0, 118, S, 118), fill=(84, 77, 70), width=12)
    for i in range(14):
        q = i / 14 * S
        d.line((q, 0, q, 118), fill=(98, 91, 82), width=10)
    sheet(out, 'wall-walk', *finish(patches(band(top, 0.89, (188, 180, 165), (96, 89, 80)), 17, 0.24, **MOSS, rim=0.6), patches(side, 18, 0.28, **MOSS), (108, 104, 104), (78, 71, 64), (44, 62, 50), 0.72))


def postern(out):
    """An oak door laid flat in a ring of stone."""
    top = np.asarray(slabs(19, **WALL, rings=((0.66, 1.0, 12),))).astype(float)
    door = np.asarray(boards(20, (206, 156, 98), (166, 116, 68), (84, 50, 30), 7)).astype(float)
    x, y, r, a = polar(S)
    k = np.clip((0.66 - r) / 0.01, 0, 1)[..., None]
    im = img(top * (1 - k) + door * k)
    d = ImageDraw.Draw(im)
    for q in (0.34, 0.66):
        w = np.sqrt(0.66 ** 2 - (q * 2 - 1) ** 2) * C - 6
        d.rectangle((C - w, q * S - 27, C + w, q * S + 27), fill=(94, 91, 93))
        d.rectangle((C - w, q * S - 27, C + w, q * S - 16), fill=(142, 140, 142))
        for i in range(5):
            u = C + (i / 4 * 2 - 1) * (w - 34)
            d.ellipse((u - 11, q * S - 11, u + 11, q * S + 11), fill=(56, 52, 54))
    ring(d, 0.66, (70, 58, 50), 14)
    side = courses(21, (190, 183, 168), (146, 139, 126), (88, 81, 73), 5, 7)
    sheet(out, 'wall-postern', *finish(im, patches(side, 22, 0.3, **MOSS), (100, 97, 99), (78, 71, 64), (44, 62, 50), 0.72))


# ---------------------------------------------------------------- Forest
def stump(out):
    top = wood(24, (232, 192, 128), (202, 156, 94), (160, 108, 58), (110, 74, 46))
    side = bark(25, (140, 98, 62), (92, 62, 40), (58, 38, 26))
    sheet(out, 'forest-stump', *finish(patches(top, 26, 0.5, **MOSS, rim=0.5), patches(side, 27, 0.42, **MOSS, top=True), (120, 76, 44), (62, 42, 26)))


def cap(out):
    """A toadstool from above, spots and all."""
    rng = np.random.default_rng(28)
    x, y, r, a = polar(S)
    im = img(mixc((226, 84, 58), (180, 44, 38), np.clip(r * 0.85 + (x + y) * 0.14 + (noise(S, 8, rng) - 0.5) * 0.2, 0, 1)))
    d = ImageDraw.Draw(im)
    for count, q, size in ((5, 0.47, 62), (9, 0.79, 48)):
        for i in range(count):
            u, v = pt(q + rng.uniform(-0.03, 0.03), (i + rng.uniform(-0.16, 0.16)) / count * 6.283 + q)
            w = size * rng.uniform(0.75, 1.15)
            d.ellipse((u - w, v - w + 8, u + w, v + w + 8), fill=(138, 34, 32))
            d.ellipse((u - w, v - w, u + w, v + w), fill=(238, 220, 190))
            d.ellipse((u - w * 0.8, v - w * 0.9, u + w * 0.6, v + w * 0.5), fill=(255, 246, 226))
    # The side runs down over the lip of the cap, in under it by the gills, and down the stalk.
    v = np.arange(S)[:, None] / S * np.ones((1, S))
    u = np.arange(S)[None, :] / S * np.ones((S, 1))
    side = mixc((206, 64, 48), (156, 36, 34), np.clip(v / 0.3, 0, 1))
    gill = mixc((222, 192, 150), (150, 112, 80), np.clip(0.5 + 0.5 * np.sin(u * 6.283 * 46), 0, 1))
    stalk = mixc((246, 232, 204), (206, 184, 150), np.clip(noise(S, 40, rng, 60) * 0.6 + (v - 0.5), 0, 1))
    side = np.where((v > 0.3)[..., None], gill, side)
    side = np.where((v > 0.42)[..., None], stalk, side)
    side = img(side)
    d2 = ImageDraw.Draw(side)
    for i in range(12):
        q = (i + rng.uniform(-0.2, 0.2)) / 12 * S
        w = rng.uniform(24, 40)
        d2.ellipse((q - w, 120 - w * 1.4, q + w, 120 + w * 1.4), fill=(250, 238, 214))
    for q in (0.3, 0.42):
        d2.line((0, q * S, S, q * S), fill=(108, 40, 34), width=9)
    sheet(out, 'forest-cap', *finish(im, side, (252, 236, 206), (112, 28, 28)))


def trunk(out):
    top = wood(30, (240, 206, 146), (214, 170, 106), (176, 122, 66), (128, 90, 58), (0.2, 0.3, 0.4, 0.5, 0.6, 0.7, 0.79))
    side = bark(31, (156, 116, 78), (108, 76, 50), (68, 46, 32), 26)
    d = ImageDraw.Draw(side)
    rng = np.random.default_rng(32)
    # Ivy hangs down the bark.
    for i in range(9):
        q = (i + rng.uniform(-0.3, 0.3)) / 9 * S
        for k in range(int(rng.integers(5, 13))):
            u, v = q + 34 * np.sin(k * 0.8 + i), k * 58 + 20
            w = rng.uniform(26, 38)
            leaf = [(u, v + w), (u - w, v + w * 0.1), (u - w * 0.5, v - w * 0.7), (u, v - w * 0.3), (u + w * 0.5, v - w * 0.7), (u + w, v + w * 0.1)]
            d.polygon([(p, o + 8) for p, o in leaf], fill=(38, 58, 30))
            d.polygon(leaf, fill=((84, 134, 58), (110, 160, 74))[k % 2])
            d.line((u, v - w * 0.3, u, v + w * 0.8), fill=(158, 194, 112), width=4)
    sheet(out, 'forest-trunk', *finish(patches(top, 33, 0.3, **MOSS, rim=0.6), side, (132, 86, 50), (70, 46, 30)))


# ---------------------------------------------------------------- Marsh
def reed(out):
    """Bundles of cut reed, lashed flat."""
    rng = np.random.default_rng(35)
    im = Image.new('RGB', (S, S), (150, 124, 72))
    d = ImageDraw.Draw(im)
    y = 0
    while y < S:
        w = rng.uniform(13, 22)
        k = rng.uniform(0.86, 1.1)
        d.line((0, y, S, y + rng.uniform(-8, 8)), fill=dim((222, 198, 134), k), width=int(w))
        d.line((0, y + w / 2, S, y + w / 2), fill=(150, 118, 68), width=4)
        y += w
    for q in (0.26, 0.74):
        for i in range(24):
            v = i / 24 * S
            d.polygon([(q * S - 30, v), (q * S + 30, v + 16), (q * S + 30, v + 52), (q * S - 30, v + 36)], fill=(196, 104, 72) if i % 2 else (216, 126, 88))
        d.line((q * S - 31, 0, q * S - 31, S), fill=(108, 60, 42), width=8)
        d.line((q * S + 31, 0, q * S + 31, S), fill=(108, 60, 42), width=8)
    side = img(grainy(rng, (206, 180, 116), (156, 128, 76)))
    d = ImageDraw.Draw(side)
    for i in range(58):
        q = i / 58 * S
        d.line((q, 0, q, S), fill=(122, 96, 56), width=5)
    for q in (0.12, 0.46):
        d.rectangle((0, q * S, S, q * S + 66), fill=(204, 114, 78))
        for i in range(36):
            u = i / 36 * S
            d.line((u, q * S + 66, u + 20, q * S), fill=(140, 72, 50), width=6)
        for w in (q * S, q * S + 66):
            d.line((0, w, S, w), fill=(104, 58, 42), width=8)
    sheet(out, 'marsh-reed', *finish(im, side, (178, 90, 62), (104, 80, 46), (62, 60, 42), 0.8))


def drowned(out):
    top = wood(37, (206, 192, 158), (174, 158, 124), (132, 116, 86), (112, 102, 80))
    side = bark(38, (142, 130, 104), (98, 90, 72), (62, 56, 44), 28)
    sheet(out, 'marsh-stump', *finish(patches(top, 39, 0.34, **SLIME, rim=0.55), patches(side, 40, 0.36, **SLIME), (112, 94, 66), (66, 58, 44), (56, 58, 42), 0.85))


def coracle(out):
    """A round hide boat, bottom up: laths under stretched skin."""
    rng = np.random.default_rng(42)
    x, y, r, a = polar(S)
    n = noise(S, 6, rng) * 0.6 + noise(S, 26, rng) * 0.4
    im = img(mixc((190, 158, 108), (228, 204, 154), np.clip((n - 0.2) * 1.6 - (x + y) * 0.08, 0, 1)))
    d = ImageDraw.Draw(im)
    for k in (-0.62, -0.31, 0.31, 0.62):
        for flip in (False, True):
            line = [(C + q * C, C + (k + 0.1 * k * (1 - q * q)) * C) for q in np.linspace(-1, 1, 20)]
            line = [(v, u) for u, v in line] if flip else line
            d.line([(u + 8, v + 10) for u, v in line], fill=(242, 224, 180), width=8)
            d.line(line, fill=(160, 124, 80), width=13, joint='curve')
    im = band(im, 0.89, (206, 112, 78), (104, 56, 40))
    d = ImageDraw.Draw(im)
    for i in range(36):
        q = i / 36 * 6.283
        d.line([pt(0.86, q), pt(0.93, q + 0.05)], fill=(250, 232, 196), width=9)
    side = img(mixc((176, 142, 94), (218, 190, 138), noise(S, 8, rng, 14)))
    d = ImageDraw.Draw(side)
    for i in range(14):
        q = i / 14 * S
        d.line((q, 0, q, S), fill=(146, 110, 70), width=13)
        d.line((q + 11, 0, q + 11, S), fill=(234, 212, 164), width=5)
    d.rectangle((0, 0, S, 104), fill=(206, 112, 78))
    d.line((0, 104, S, 104), fill=(104, 56, 40), width=10)
    for i in range(30):
        q = i / 30 * S
        d.line((q, 128, q + 16, 70), fill=(250, 232, 196), width=9)
    sheet(out, 'marsh-coracle', *finish(im, side, (132, 88, 56), (96, 54, 38), (62, 60, 42), 0.8))


# ---------------------------------------------------------------- Mine
def wheel(out):
    """A cart wheel, planked over, with an iron tyre."""
    im = boards(45, (186, 154, 122), (148, 118, 92), (70, 52, 42), 7)
    d = ImageDraw.Draw(im)
    for i in range(6):
        q = i / 6 * 6.283 + 0.3
        nx, ny = -np.sin(q) * 40, np.cos(q) * 40
        (x0, y0), (x1, y1) = pt(0.18, q), pt(0.86, q)
        d.polygon([(x0 + nx, y0 + ny + 10), (x1 + nx, y1 + ny + 10), (x1 - nx, y1 - ny + 10), (x0 - nx, y0 - ny + 10)], fill=(66, 48, 40))
        d.polygon([(x0 + nx, y0 + ny), (x1 + nx, y1 + ny), (x1 - nx, y1 - ny), (x0 - nx, y0 - ny)], fill=(208, 172, 134))
        d.line((x0, y0, x1, y1), fill=(162, 126, 94), width=7)
    im = band(im, 0.86, (118, 110, 110), (46, 40, 42), 12)
    side = staves(46, (138, 106, 84), (96, 72, 58), (52, 38, 32), ((0.0, 0.13), (0.44, 0.07)), IRON, 16)
    sheet(out, 'mine-wheel', *finish(im, side, (232, 172, 78), (42, 34, 34), (30, 25, 28), 0.7))


def props(out):
    """Pit props stood on end and chained together."""
    rng = np.random.default_rng(48)
    im = Image.new('RGB', (S, S), (44, 34, 32))
    d = ImageDraw.Draw(im)
    spots = [(0.66, i / 6 * 6.283) for i in range(6)] + [(0, 0)]
    for i in range(12):
        u, v = pt(0.93, (i + 0.5) / 12 * 6.283)
        d.ellipse((u - 78, v - 78, u + 78, v + 78), fill=(116, 86, 64), outline=(52, 36, 30), width=9)
    for q, a in spots:
        u, v = pt(q, a)
        w = 0.345 * C
        k = rng.uniform(0.94, 1.08)
        d.ellipse((u - w, v - w, u + w, v + w), fill=(102, 74, 56), outline=(46, 32, 28), width=10)
        for j, c in enumerate(((202, 166, 124), (182, 142, 100), (206, 172, 130), (186, 146, 104))):
            r = w * (0.86 - j * 0.2)
            d.ellipse((u - r, v - r, u + r, v + r), fill=dim(c, k), outline=(138, 100, 68), width=5)
    side = bark(49, (136, 102, 78), (92, 68, 54), (54, 38, 32), 20)
    d = ImageDraw.Draw(side)
    for i in range(12):
        q = i / 12 * S
        d.line((q, 0, q, S), fill=(38, 28, 28), width=24)
        d.line((q + 22, 0, q + 22, S), fill=(166, 128, 98), width=6)
    for i in range(24):
        q = i / 24 * S
        d.ellipse((q - 30, 210, q + 30, 256), outline=(58, 52, 54), width=17)
        d.ellipse((q - 28, 208, q + 28, 250), outline=(146, 140, 142), width=7)
    sheet(out, 'mine-props', *finish(im, side, (232, 172, 78), (40, 30, 30), (30, 25, 28), 0.7))


def lamps(out):
    im = boards(51, (176, 144, 114), (136, 108, 86), (62, 46, 40), 5, (54, 48, 50))
    im = band(im, 0.87, (112, 104, 104), (44, 38, 40), 8)
    side = staves(52, (124, 94, 76), (84, 62, 52), (46, 34, 30), ((0.0, 0.08), (0.56, 0.08)), IRON, 14)
    a = np.asarray(side).astype(float)
    u = np.arange(S)[None, :]
    v = np.arange(S)[:, None]
    for i in range(6):
        q = (i + 0.5) / 6 * S
        g = np.exp(-(((u - q) / 90) ** 2 + ((v - 330) / 130) ** 2))[..., None] * 0.7
        a = a * (1 - g) + np.array((255, 178, 78)) * g
    side = img(a)
    d = ImageDraw.Draw(side)
    for i in range(6):
        q = (i + 0.5) / 6 * S
        d.rounded_rectangle((q - 34, 250, q + 34, 420), 16, fill=(255, 224, 142), outline=(52, 42, 40), width=12)
        d.ellipse((q - 13, 312, q + 13, 392), fill=(255, 252, 226))
        d.rectangle((q - 44, 232, q + 44, 258), fill=(74, 64, 62))
        d.rectangle((q - 44, 412, q + 44, 436), fill=(74, 64, 62))
    sheet(out, 'mine-lamps', *finish(im, side, (232, 172, 78), (40, 32, 32), (30, 25, 28), 0.7))


# ---------------------------------------------------------------- Mountain
def snowtop(seed, under):
    rng = np.random.default_rng(seed)
    x, y, r, a = polar(S)
    n = noise(S, 4, rng) * 0.65 + noise(S, 11, rng) * 0.35
    top = mixc((214, 228, 240), (254, 254, 255), np.clip((n - 0.25) * 2 - (x + y) * 0.12, 0, 1))
    k = np.exp(-((n - 0.5) / 0.012) ** 2)[..., None] * 0.35
    top = top * (1 - k) + np.array((170, 192, 214)) * k
    # What is under the snow shows here and there at the rim.
    bare = np.clip((r + 0.07 * np.sin(a * 5 + seed) + 0.05 * np.sin(a * 11 + 1) - 0.93) / 0.012, 0, 1)[..., None]
    top = top * (1 - bare) + np.array(under) * bare
    k = np.exp(-((r + 0.07 * np.sin(a * 5 + seed) + 0.05 * np.sin(a * 11 + 1) - 0.93) / 0.012) ** 2)[..., None] * 0.7
    return img(top * (1 - k) + np.array((126, 150, 174)) * k)


def crag(out):
    rng = np.random.default_rng(55)
    im = Image.new('RGB', (S, S), (134, 148, 162))
    d = ImageDraw.Draw(im)
    # Broken faces of rock, lit from the left.
    for _ in range(190):
        u, v = rng.uniform(0, S), rng.uniform(0, S)
        w, h = rng.uniform(50, 130), rng.uniform(70, 190)
        pts = [(u - w * 0.6, v), (u - w * 0.1, v - h * 0.5), (u + w * 0.6, v - h * 0.2), (u + w * 0.4, v + h * 0.5), (u - w * 0.3, v + h * 0.5)]
        c = ((160, 174, 186), (118, 132, 148), (142, 156, 170))[rng.integers(0, 3)]
        for o in (-S, 0, S):
            d.polygon([(p + o, q) for p, q in pts], fill=c)
            d.line([(p + o, q) for p, q in pts[1:4]], fill=(84, 98, 114), width=7)
    sheet(out, 'snow-crag', *finish(snowtop(56, (142, 156, 170)), patches(im, 57, 0.44, **SNOW, top=True), (118, 134, 150), (92, 108, 126), (176, 198, 218), 0.6))


def pine(out):
    side = bark(59, (132, 104, 82), (92, 72, 60), (58, 46, 40))
    sheet(out, 'snow-stump', *finish(snowtop(60, (122, 94, 72)), patches(side, 61, 0.42, **SNOW, top=True), (150, 104, 66), (96, 100, 112), (176, 198, 218), 0.6))


def frozen(out):
    rng = np.random.default_rng(63)
    x, y, r, a = polar(S)
    n = noise(S, 5, rng) * 0.6 + noise(S, 14, rng) * 0.4
    top = img(mixc((176, 214, 234), (232, 247, 252), np.clip((n - 0.25) * 2 - (x + y) * 0.1, 0, 1)))
    d = ImageDraw.Draw(top)
    for i in range(9):
        q = rng.uniform(0, 6.283)
        line = [pt(0.25, q)]
        for k in (0.42, 0.6, 0.78, 0.9):
            q += rng.uniform(-0.2, 0.2)
            line.append(pt(k, q))
        d.line([(u + 5, v + 6) for u, v in line], fill=(150, 192, 216), width=6)
        d.line(line, fill=(255, 255, 255), width=6)
    top = patches(band(top, 0.88, (150, 122, 98), (84, 74, 72)), 64, 0.42, **SNOW, rim=0.6)
    side = staves(65, (152, 126, 104), (112, 92, 80), (68, 56, 52), ((0.12, 0.09), (0.46, 0.09)), (120, 134, 148))
    side = patches(side, 66, 0.4, **SNOW, top=True)
    d = ImageDraw.Draw(side)
    for i in range(26):
        q = (i + rng.uniform(-0.3, 0.3)) / 26 * S
        h = rng.uniform(70, 230)
        d.polygon([(q - 17, 0), (q + 17, 0), (q, h)], fill=(186, 220, 238))
        d.polygon([(q - 13, 0), (q - 1, 0), (q - 2, h * 0.8)], fill=(246, 253, 255))
    sheet(out, 'snow-cask', *finish(top, side, (196, 90, 66), (104, 126, 148), (176, 198, 218), 0.6))


# ---------------------------------------------------------------- Cinder Keep
BURNT = dict(light=(142, 122, 112), dark=(104, 88, 81), gap=(44, 34, 33))


def beams(out):
    top = cracks(boards(68, (128, 104, 92), (90, 72, 65), (36, 27, 27), 6, (44, 38, 40)), 69, 6)
    side = cracks(bark(70, (94, 75, 67), (58, 46, 43), (30, 23, 24), 26), 71, 8, True)
    sheet(out, 'cinder-beams', *finish(band(top, 0.9, (84, 68, 62), (34, 26, 26)), side, (238, 124, 52), (32, 24, 25), (24, 18, 19), 0.7))


def tower(out):
    top = cracks(slabs(73, **BURNT), 74, 5)
    side = cracks(courses(75, (120, 102, 94), (82, 69, 64), (36, 28, 28), 5, 8), 76, 7, True)
    sheet(out, 'cinder-tower', *finish(top, side, (238, 124, 52), (36, 28, 28), (24, 18, 19), 0.7))


def arch(out):
    top = cracks(band(flags(78, **BURNT), 0.88, (122, 104, 96), (40, 31, 31)), 79, 4)
    side = courses(80, (116, 97, 90), (78, 65, 61), (34, 27, 27), 6, 9)
    d = ImageDraw.Draw(side)
    for i in range(5):
        q = (i + 0.5) / 5 * S
        d.pieslice((q - 74, 230, q + 74, 400), 180, 360, fill=(30, 20, 20))
        d.rectangle((q - 74, 314, q + 74, S), fill=(30, 20, 20))
        for k in range(8):
            w = 74 * (1 - k / 9)
            y = 780 - k * 38
            d.ellipse((q - w, y - 60, q + w, y + 90), fill=(int(70 + k * 24), int(26 + k * 14), int(20 + k * 5)))
        d.arc((q - 86, 218, q + 86, 412), 180, 360, fill=(150, 128, 118), width=18)
    sheet(out, 'cinder-arch', *finish(top, side, (238, 124, 52), (36, 28, 28), (24, 18, 19), 0.7))


# ---------------------------------------------------------------- Heavens
MARBLE = dict(light=(252, 246, 234), dark=(228, 216, 198), gap=(178, 158, 134))
GOLD = (232, 182, 84)


def rocky(seed):
    """Pale rock that breaks away underneath, for whatever hangs in the air."""
    rng = np.random.default_rng(seed)
    im = Image.new('RGB', (S, S), (206, 186, 164))
    d = ImageDraw.Draw(im)
    for _ in range(170):
        u, v = rng.uniform(0, S), rng.uniform(0, S)
        w, h = rng.uniform(50, 120), rng.uniform(80, 200)
        pts = [(u - w * 0.6, v), (u - w * 0.1, v - h * 0.5), (u + w * 0.6, v - h * 0.2), (u + w * 0.4, v + h * 0.5), (u - w * 0.3, v + h * 0.5)]
        c = ((226, 208, 186), (184, 162, 144), (208, 188, 166))[rng.integers(0, 3)]
        for o in (-S, 0, S):
            d.polygon([(p + o, q) for p, q in pts], fill=c)
            d.line([(p + o, q) for p, q in pts[1:4]], fill=(148, 126, 112), width=7)
    return im


def lip(side, colour, h, edge):
    d = ImageDraw.Draw(side)
    d.rectangle((0, 0, S, h), fill=colour)
    d.rectangle((0, h * 0.2, S, h * 0.36), fill=dim(colour, 1.2))
    d.line((0, h, S, h), fill=edge, width=9)
    return side


def isle(out):
    top = band(slabs(83, **MARBLE), 0.9, GOLD, (150, 104, 44))
    sheet(out, 'sky-stone', *finish(top, lip(rocky(84), GOLD, 90, (132, 90, 44)), GOLD, (150, 110, 60), (232, 196, 162), 0.5))


def banner(out):
    top = flags(86, **MARBLE)
    x, y, r, a = polar(S)
    k = (np.abs(r - 0.68) < 0.075)[..., None] * 0.95
    top = img(np.asarray(top).astype(float) * (1 - k) + np.array((66, 128, 160)) * k)
    d = ImageDraw.Draw(top)
    for q in (0.605, 0.755):
        ring(d, q, GOLD, 13)
    side = lip(rocky(87), (244, 236, 222), 100, (150, 126, 104))
    d = ImageDraw.Draw(side)
    for i in range(6):
        q = (i + 0.5) / 6 * S
        for grow, c in ((9, (38, 74, 100)), (0, (66, 128, 160))):
            d.polygon([(q - 52 - grow, 96), (q + 52 + grow, 96), (q + 52 + grow, 440 + grow), (q, 380 + grow), (q - 52 - grow, 440 + grow)], fill=c)
        d.rectangle((q - 52, 110, q + 52, 136), fill=GOLD)
        d.ellipse((q - 24, 210, q + 24, 258), fill=GOLD)
    sheet(out, 'sky-banner', *finish(top, side, GOLD, (150, 126, 104), (232, 196, 162), 0.5))


def bell(out):
    rng = np.random.default_rng(89)
    x, y, r, a = polar(S)
    n = noise(S, 5, rng)
    top = img(mixc((214, 158, 70), (252, 218, 132), np.clip(0.55 - (x + y) * 0.35 + (n - 0.5) * 0.3, 0, 1)))
    d = ImageDraw.Draw(top)
    for q in (0.34, 0.62, 0.9):
        ring(d, q, (164, 108, 44), 13)
        ring(d, q - 0.022, (255, 236, 170), 7)
    for i in range(12):
        u, v = pt(0.76, i / 12 * 6.283)
        d.polygon([(u, v - 30), (u + 22, v), (u, v + 30), (u - 22, v)], fill=(176, 118, 48))
        d.polygon([(u, v - 26), (u + 9, v - 2), (u, v + 12), (u - 18, v)], fill=(255, 232, 158))
    u = np.arange(S)[None, :] / S
    v = np.arange(S)[:, None] / S * np.ones((1, S))
    side = img(mixc((184, 126, 54), (240, 196, 108), np.clip(0.6 - v * 0.5 + 0.2 * np.sin(u * 6.283 * 3), 0, 1)))
    d = ImageDraw.Draw(side)
    for q in (0.1, 0.16, 0.7, 0.8):
        d.line((0, q * S, S, q * S), fill=(142, 92, 40), width=12)
        d.line((0, q * S + 12, S, q * S + 12), fill=(255, 228, 154), width=6)
    for i in range(9):
        w = (i + 0.5) / 9 * S
        d.polygon([(w, 330), (w + 44, 420), (w, 510), (w - 44, 420)], fill=(160, 106, 44))
        d.polygon([(w, 342), (w + 16, 410), (w, 452), (w - 36, 420)], fill=(255, 230, 156))
    sheet(out, 'sky-bell', *finish(top, side, (190, 74, 52), (142, 92, 40), (150, 96, 52), 0.45))


PIECES = [cask, kiln, bushel, turret, walk, postern, stump, cap, trunk, reed, drowned, coracle, wheel, props, lamps, crag, pine, frozen, beams, tower, arch, isle, banner, bell]
