"""Paints what stands about in the stages after the River.

Run through prepare_art.py: python art/tools/prepare_art.py stages
"""
import numpy as np
from PIL import ImageFilter
from paint_river import SS, Sheet, curve, foam, oval


def shade(s, cx, cy, rx, ry, colour=(30, 26, 20), a=0.34):
    """The dark under something that stands on the ground."""
    s.wash(s.mask(ellipse=(cx - rx, cy - ry, cx + rx, cy + ry)).filter(ImageFilter.GaussianBlur(4 * SS)), colour, a)


def blade(s, x, y, lean, tall, wide, light, dark, inkc):
    tip = (x + lean, y - tall)
    s.shape(s.mask(curve((x - wide, y), (x - wide * 0.8 + lean * 0.12, y - tall * 0.6), tip) + curve(tip, (x + wide * 0.8 + lean * 0.12, y - tall * 0.6), (x + wide, y))), light, dark, ink=1.3, inkc=inkc, turn=(0.1, 1), lift=False)


def boulder(s, pts, light, dark, inkc, cap=None):
    """A rock with a lit top face, and snow on it if there is any."""
    m = s.mask(pts)
    s.shape(m, light, dark, ink=2, inkc=inkc)
    xs, ys = [p[0] for p in pts], [p[1] for p in pts]
    x0, x1, y0, y1 = min(xs), max(xs), min(ys), max(ys)
    w, h = x1 - x0, y1 - y0
    s.wash(s.clip(s.mask([(x0 + w * 0.55, y0 + h * 0.2), (x1 + 4, y0 + h * 0.3), (x1 + 4, y1 + 4), (x0 + w * 0.42, y1 + 4)]), m), dark, 0.55)
    for a, b in (((0.3, 0.5), (0.5, 0.9)), ((0.6, 0.35), (0.74, 0.62))):
        s.wash(s.clip(s.mask(line=[(x0 + w * a[0], y0 + h * a[1]), (x0 + w * b[0], y0 + h * b[1])], width=1.8), m), inkc, 0.7)
    if cap:
        cx = x0 + w / 2
        snow(s, [(x, y) for x, y in pts if y < y0 + h * 0.5] or pts, cx, m)


def snow(s, ridge, cx, by, deep=13):
    """Snow along the top of a shape, with a soft hem."""
    ridge = sorted(ridge)
    hem = [(x, y + deep + 5 * np.sin(i * 2.1)) for i, (x, y) in enumerate(ridge)]
    s.shape(s.mask([(x, y - 4) for x, y in ridge] + hem[::-1]), (255, 255, 255), (206, 224, 240), ink=1.5, inkc=(116, 140, 166), lift=False)


# ---------------------------------------------------------------- Fields
def wheat(out):
    s = Sheet(250, 230, 3)
    shade(s, 125, 206, 92, 13)
    ears = []
    for i in range(26):
        x = 125 + (i / 25 - 0.5) * 132 + s.rng.uniform(-4, 4)
        ears.append((s.rng.uniform(0, 1), x, (x - 125) * s.rng.uniform(0.25, 0.6) + s.rng.uniform(-7, 7), s.rng.uniform(118, 168)))
    for order, x, lean, tall in sorted(ears):
        y = 206 + order * 8
        path = curve((x, y), (x + lean * 0.1, y - tall * 0.6), (x + lean, y - tall))
        s.shape(s.mask(line=path, width=2.8), (222, 186, 92), (172, 128, 54), ink=1.2, inkc=(116, 78, 36), lift=False)
        tx, ty = path[-1]
        dx, dy = np.array(path[-1]) - np.array(path[-4])
        q = np.hypot(dx, dy)
        dx, dy = dx / q, dy / q
        for k in range(5):
            for side in (-1, 1):
                gx, gy = tx + dx * (k * 6 - 4) - dy * side * 4, ty + dy * (k * 6 - 4) + dx * side * 4
                s.shape(s.mask(ellipse=(gx - 4, gy - 5, gx + 4, gy + 5)), (250, 214, 112), (218, 162, 62), ink=1, inkc=(136, 88, 36), lift=False)
        s.wash(s.mask(line=[(tx + dx * 26, ty + dy * 26), (tx + dx * 40, ty + dy * 40)], width=1.6), (190, 140, 60), 0.9)
    s.save(out / 'f-wheat.webp')


def hay(out):
    """A stook of hay, tied round the middle."""
    s = Sheet(260, 290, 4)
    shade(s, 130, 262, 98, 15)
    body = curve((40, 262), (62, 150), (104, 66)) + curve((104, 66), (130, 34), (156, 66)) + curve((156, 66), (198, 150), (220, 262)) + curve((220, 262), (130, 284), (40, 262))
    m = s.mask(body)
    s.shape(m, (250, 214, 122), (204, 150, 66), ink=2.2, inkc=(112, 74, 34))
    for i in range(38):
        k = i / 37 * 2 - 1
        line = curve((130 + k * 26 + s.rng.uniform(-4, 4), 62 + abs(k) * 12), (130 + k * 50, 150), (130 + k * 90, 268))
        s.wash(s.clip(s.mask(line=line, width=s.rng.uniform(1.4, 2.6)), m), ((170, 116, 48), (255, 236, 164))[i % 2], 0.65)
    for i in range(15):
        x = 48 + i * 11.6
        blade(s, x, 270, s.rng.uniform(-9, 9), s.rng.uniform(16, 30), 3.4, (246, 206, 112), (206, 154, 70), (122, 82, 38))
    for i in range(8):
        blade(s, 108 + i * 6.4, 62, (i - 3.5) * 7, s.rng.uniform(28, 44), 3.2, (250, 214, 122), (212, 160, 74), (122, 82, 38))
    s.shape(s.clip(s.mask(line=curve((70, 128), (130, 146), (190, 128)), width=11), m), (206, 74, 52), (150, 44, 36), ink=1.8)
    s.save(out / 'f-hay.webp')


def scarecrow(out):
    s = Sheet(270, 360, 5)
    shade(s, 135, 336, 44, 10)
    pole = lambda a, b, w: s.shape(s.mask(line=[a, b], width=w), (178, 124, 74), (118, 76, 44), ink=2)
    pole((135, 338), (135, 110), 11)
    pole((34, 158), (236, 150), 9)
    for x, side in ((38, -1), (232, 1)):
        for k in range(6):
            blade(s, x, 160, side * (8 + k * 2) - 4, -s.rng.uniform(14, 30), 3, (246, 206, 112), (206, 154, 70), (122, 82, 38))
    coat = [(60, 140), (112, 126), (158, 126), (212, 134), (214, 172), (176, 172), (184, 262), (160, 254), (146, 272), (128, 254), (108, 270), (90, 256), (96, 176), (60, 176)]
    m = s.mask(coat)
    s.shape(m, (96, 134, 176), (58, 88, 128), ink=2.3)
    for q in ([(108, 200), (132, 200), (132, 226), (108, 226)], [(146, 158), (166, 156), (168, 178), (148, 180)]):
        s.shape(s.mask(q), (226, 164, 74), (190, 122, 52), ink=1.6)
    s.shape(s.mask(line=curve((94, 236), (136, 246), (180, 234)), width=6), (222, 184, 108), (170, 126, 66), ink=1.5)
    s.shape(s.mask(ellipse=(102, 62, 168, 132)), (244, 214, 150), (208, 164, 98), ink=2.2)
    for x in (122, 148):
        s.wash(s.mask(line=[(x - 5, 88), (x + 5, 98)], width=3), (58, 38, 26), 1)
        s.wash(s.mask(line=[(x + 5, 88), (x - 5, 98)], width=3), (58, 38, 26), 1)
    s.wash(s.mask(line=curve((118, 112), (135, 122), (152, 112)), width=3), (58, 38, 26), 1)
    s.shape(s.mask(ellipse=(74, 58, 196, 86)), (214, 166, 92), (164, 114, 58), ink=2.2)
    s.shape(s.mask(curve((102, 72), (108, 24), (140, 14)) + curve((140, 14), (166, 26), (168, 70)) + curve((168, 70), (135, 80), (102, 72))), (226, 180, 104), (174, 124, 64), ink=2.2)
    s.shape(s.mask(line=curve((104, 66), (135, 76), (167, 64)), width=8), (206, 74, 52), (150, 44, 36), ink=1.5)
    s.save(out / 'f-scarecrow.webp')


def cabbage(out):
    s = Sheet(200, 140, 6)
    for cx, cy, r in ((60, 84, 42), (142, 90, 46)):
        shade(s, cx, cy + r * 0.62, r * 1.05, 9)
        for k, (g, n) in enumerate(((1.12, 7), (0.8, 6))):
            for i in range(n):
                a = i / n * 6.283 + k * 0.5
                x, y = cx + np.cos(a) * r * 0.48 * g, cy + np.sin(a) * r * 0.32 * g
                w = r * 0.56 * g
                m = s.mask(ellipse=(x - w, y - w * 0.8, x + w, y + w * 0.74))
                s.shape(m, ((158, 196, 92), (186, 218, 118))[k], ((86, 134, 62), (112, 162, 72))[k], ink=1.6, inkc=(54, 84, 42), lift=False)
                s.wash(s.clip(s.mask(line=[(cx, cy), (x + np.cos(a) * w, y + np.sin(a) * w * 0.7)], width=1.8), m), (222, 240, 170), 0.8)
        s.shape(s.mask(ellipse=(cx - r * 0.46, cy - r * 0.62, cx + r * 0.46, cy + r * 0.24)), (222, 240, 156), (152, 196, 96), ink=1.7, inkc=(64, 98, 46))
        s.wash(s.mask(line=curve((cx - r * 0.3, cy - r * 0.3), (cx, cy - r * 0.1), (cx + r * 0.32, cy - r * 0.36)), width=1.8), (92, 140, 64), 0.8)
    s.save(out / 'f-cabbage.webp')


# ---------------------------------------------------------------- Ramparts
def stonework(s, m, x0, x1, y0, y1, seed=0, line=(104, 97, 88), bow=0):
    rng = np.random.default_rng(seed)
    row = 0
    y = y0
    while y < y1:
        s.wash(s.clip(s.mask(line=curve((x0, y), ((x0 + x1) / 2, y + bow * 2), (x1, y)), width=2), m), line, 0.75)
        x = x0 + (row % 2) * 14 + rng.uniform(4, 16)
        while x < x1:
            k = 1 - ((x - x0) / (x1 - x0) * 2 - 1) ** 2
            s.wash(s.clip(s.mask(line=[(x, y + bow * k), (x, y + 22 + bow * k)], width=2), m), line, 0.7)
            if rng.random() < 0.22:
                s.wash(s.clip(s.mask([(x + 2, y + 2 + bow * k), (x + 25, y + 2 + bow * k), (x + 25, y + 20 + bow * k), (x + 2, y + 20 + bow * k)]), m), ((120, 112, 100), (236, 230, 216))[rng.integers(0, 2)], 0.3)
            x += rng.uniform(26, 36)
        y += 22
        row += 1


def keep(out):
    """A corner tower standing in the moat, flag up."""
    s = Sheet(250, 480, 7)
    foam(s, 125, 424, 92, 25, 0.7)
    s.shape(s.mask(line=[(125, 110), (125, 14)], width=4), (178, 124, 74), (118, 76, 44), ink=1.6)
    s.shape(s.mask(curve((127, 18), (164, 10), (208, 34)) + [(184, 44), (204, 62)] + curve((204, 62), (164, 44), (127, 58))), (222, 76, 54), (164, 42, 36), ink=2)
    body = [(62, 170), (188, 170)] + [(194, 420)] + oval(125, 420, 69, 20, 0, 180, 24) + [(56, 420)]
    m = s.mask(body)
    s.shape(m, (212, 205, 190), (134, 127, 116), ink=2.3, turn=(1, 0.1))
    stonework(s, m, 54, 196, 182, 446, 3, bow=17)
    head = [(44, 108), (206, 108), (206, 158)] + oval(125, 158, 81, 24, 0, 180, 24) + [(44, 158)]
    h = s.mask(head)
    s.shape(h, (224, 217, 202), (148, 141, 129), ink=2.3, turn=(1, 0.1))
    stonework(s, h, 44, 206, 124, 176, 5, bow=20)
    s.shape(s.mask(ellipse=(44, 84, 206, 132)), (150, 143, 131), (112, 105, 96), ink=2.2)
    for a in range(20, 161, 28):
        x, y = 125 + np.cos(np.radians(a)) * 78, 108 + np.sin(np.radians(a)) * 23
        s.shape(s.mask([(x - 14, y - 30), (x + 14, y - 30), (x + 14, y + 4), (x - 14, y + 4)]), (230, 223, 208), (164, 157, 144), ink=2)
    for x, y in ((104, 238), (150, 318)):
        s.shape(s.mask([(x - 6, y - 24), (x, y - 32), (x + 6, y - 24), (x + 6, y + 18), (x - 6, y + 18)]), (62, 54, 52), (40, 34, 34), ink=1.6, lift=False)
    for x, y, r in ((66, 398, 15), (84, 414, 11), (182, 392, 12), (170, 176, 11)):
        s.wash(s.clip(s.mask(oval(x, y, r * 1.5, r, wob=0.16)), m), (108, 146, 62), 0.95)
    s.wash(s.mask(line=oval(125, 424, 74, 22, 4, 176, 24), width=4), (232, 246, 236), 0.85)
    s.save(out / 'w-keep.webp')


def rampart(out):
    """A length of broken wall with the water at its foot."""
    s = Sheet(380, 250, 8)
    foam(s, 190, 206, 158, 23, 0.7)
    top = [(34, 128), (34, 76), (76, 76), (76, 98), (108, 98), (108, 66), (152, 66), (152, 90), (186, 90), (186, 60), (232, 60), (232, 92), (262, 104), (270, 132), (306, 146), (318, 176), (346, 184)]
    m = s.mask(top + [(346, 206)] + curve((346, 206), (190, 226), (34, 206)))
    s.shape(m, (216, 209, 194), (138, 131, 120), ink=2.4)
    stonework(s, m, 30, 350, 88, 216, 9)
    for x in (55, 130, 209):
        s.wash(s.clip(s.mask([(x - 23, 58), (x + 23, 58), (x + 23, 74 + (12 if x < 60 else 0)), (x - 23, 74 + (12 if x < 60 else 0))]), m), (244, 238, 226), 0.6)
    for x, y, r in ((50, 190, 16), (84, 200, 13), (232, 108, 15), (296, 190, 14), (150, 82, 10)):
        s.wash(s.clip(s.mask(oval(x, y, r * 1.6, r, wob=0.16)), m), (108, 146, 62), 0.95)
    s.wash(s.mask(line=curve((32, 207), (190, 229), (348, 207)), width=4), (232, 246, 236), 0.85)
    s.save(out / 'w-wall.webp')


# ---------------------------------------------------------------- Forest
def fir(s, cx, foot, tall, wide, light, dark, inkc, white=False):
    s.shape(s.mask([(cx - 9, foot - 34), (cx + 9, foot - 34), (cx + 12, foot), (cx - 12, foot)]), (146, 98, 62), (92, 58, 38), ink=2)
    tiers = 4
    for i in range(tiers):
        k = i / tiers
        y = foot - 26 - k * (tall - 40) * 0.86
        w = wide / 2 * (1 - k * 0.68)
        h = (tall - 26) * 0.42 * (1 - k * 0.22)
        hem = [(cx - w + j / 8 * 2 * w, y + (9 if j % 2 else -5) - 9 * (abs(j - 4) / 4) ** 2) for j in range(9)]
        m = s.mask([(cx, y - h)] + curve((cx, y - h), (cx + w * 0.42, y - h * 0.4), hem[-1])[1:] + hem[::-1][1:] + curve(hem[0], (cx - w * 0.42, y - h * 0.4), (cx, y - h))[1:])
        s.shape(m, light, dark, ink=2.2, inkc=inkc, turn=(0.8, 0.5))
        for j in range(5):
            u = cx + (j / 4 - 0.5) * w * 1.3
            s.wash(s.clip(s.mask(line=[(cx + (u - cx) * 0.5, y - h * 0.4), (u, y - 8)], width=2), m), dark, 0.6)
        if white:
            lay = [(cx, y - h - 4)] + curve((cx, y - h - 4), (cx + w * 0.4, y - h * 0.45), (cx + w * 0.78, y - h * 0.16)) + [(cx + w * (0.6 - 0.2 * j), y - h * (0.24 if j % 2 else 0.06)) for j in range(1, 7)] + curve((cx - w * 0.78, y - h * 0.16), (cx - w * 0.4, y - h * 0.45), (cx, y - h - 4))
            s.shape(s.clip(s.mask(lay), s.mask([(cx, y - h - 6), (cx + w * 1.1, y + 4), (cx - w * 1.1, y + 4)])), (255, 255, 255), (206, 224, 240), ink=1.4, inkc=(116, 140, 166), lift=False)


def tall_fir(out):
    s = Sheet(240, 370, 9)
    shade(s, 120, 346, 74, 13)
    fir(s, 120, 350, 330, 196, (116, 160, 76), (48, 86, 50), (30, 52, 34))
    s.save(out / 'o-fir.webp')


def oak(out):
    s = Sheet(330, 350, 10)
    shade(s, 165, 326, 80, 14)
    s.shape(s.mask(curve((132, 330), (152, 280), (144, 190)) + [(188, 190)] + curve((188, 190), (182, 280), (204, 330)) + curve((204, 330), (168, 318), (132, 330))), (158, 108, 68), (96, 62, 40), ink=2.3)
    for q in ([(152, 216), (156, 262), (150, 306)], [(172, 206), (172, 266), (182, 312)]):
        s.wash(s.mask(line=q, width=2.6), (72, 44, 28), 0.7)
    leaf = [(84, 164, 58), (246, 164, 58), (166, 178, 64), (118, 98, 60), (214, 98, 60), (166, 62, 54), (166, 124, 70)]
    for grow, light, dark, ink in ((1.0, (92, 132, 58), (52, 88, 44), 2.4), (0.86, (134, 172, 74), (76, 120, 54), 0), (0.5, (184, 206, 98), (130, 168, 74), 0)):
        for x, y, r in leaf:
            q = r * grow
            dx = dy = -(1 - grow) * r * 0.55
            s.shape(s.mask(oval(x + dx, y + dy, q, q * 0.9, wob=0.045)), light, dark, ink=ink, inkc=(36, 58, 32), lift=False)
    for _ in range(70):
        x, y, r = leaf[s.rng.integers(0, 7)]
        a, q = s.rng.uniform(0, 6.283), s.rng.uniform(0.2, 0.85) * r
        u, v = x + np.cos(a) * q, y + np.sin(a) * q * 0.9
        s.wash(s.mask(line=curve((u - 6, v + 3), (u, v - 4), (u + 6, v + 3)), width=2.2), ((66, 104, 48), (208, 224, 122))[s.rng.integers(0, 2)], 0.6)
    s.save(out / 'o-oak.webp')


def fern(out):
    s = Sheet(250, 170, 11)
    shade(s, 125, 150, 66, 10)
    for lean, tall in ((-104, 62), (104, 58), (-78, 104), (80, 100), (-34, 128), (38, 124), (2, 116)):
        path = curve((125, 152), (125 + lean * 0.35, 152 - tall * 1.05), (125 + lean, 152 - tall * 0.8), 15)
        for i in range(2, 15):
            x, y = path[i]
            dx, dy = path[i][0] - path[i - 1][0], path[i][1] - path[i - 1][1]
            q = np.hypot(dx, dy)
            w = 21 * np.sin((i - 0.6) / 15 * 3.14) ** 0.8 + 4
            for side in (-1, 1):
                tip = (x + (-dy * side + dx * 0.7) / q * w, y + (dx * side + dy * 0.7) / q * w)
                s.shape(s.mask(line=[(x, y), tip], width=5), (152, 194, 84), (92, 140, 58), ink=1, inkc=(52, 84, 40), lift=False)
        s.wash(s.mask(line=path, width=2.4), (66, 104, 46), 1)
    s.save(out / 'o-fern.webp')


def toadstools(out):
    s = Sheet(170, 150, 12)
    shade(s, 86, 132, 60, 9)
    for x, y, r, tall in ((50, 128, 25, 40), (128, 130, 21, 30), (88, 134, 38, 70)):
        s.shape(s.mask(curve((x - r * 0.3, y - tall), (x - r * 0.24, y - tall * 0.4), (x - r * 0.4, y)) + curve((x - r * 0.4, y), (x, y + 6), (x + r * 0.4, y)) + curve((x + r * 0.4, y), (x + r * 0.24, y - tall * 0.4), (x + r * 0.3, y - tall))), (252, 240, 214), (206, 184, 148), ink=1.8)
        cap = curve((x - r, y - tall + 3), (x - r * 0.9, y - tall - r * 1.1), (x, y - tall - r * 1.05)) + curve((x, y - tall - r * 1.05), (x + r * 0.9, y - tall - r * 1.1), (x + r, y - tall + 3)) + curve((x + r, y - tall + 3), (x, y - tall + r * 0.42), (x - r, y - tall + 3))
        m = s.mask(cap)
        s.shape(m, (232, 88, 60), (172, 40, 38), ink=2)
        for u, v, q in ((-0.42, -0.42, 0.2), (0.18, -0.68, 0.22), (0.5, -0.2, 0.17), (-0.05, -0.12, 0.15)):
            s.wash(s.clip(s.mask(ellipse=(x + (u - q) * r, y - tall + (v - q * 0.85) * r, x + (u + q) * r, y - tall + (v + q * 0.85) * r)), m), (255, 246, 226), 1)
    s.save(out / 'o-toadstools.webp')


def log(out):
    s = Sheet(320, 170, 13)
    shade(s, 160, 138, 132, 15)
    body = [(58, 62)] + curve((58, 62), (180, 46), (284, 74)) + curve((284, 74), (300, 100), (284, 132)) + curve((284, 132), (170, 146), (62, 140))
    m = s.mask(body)
    s.shape(m, (158, 112, 72), (92, 62, 42), ink=2.3, turn=(0.1, 1))
    for i in range(9):
        y = 66 + i * 8
        s.wash(s.clip(s.mask(line=curve((70 + s.rng.uniform(0, 60), y), (180, y - 8), (230 + s.rng.uniform(0, 50), y + 6)), width=2.4), m), (66, 42, 28), 0.6)
    s.wash(s.clip(s.mask(curve((86, 40), (120, 86), (160, 66)) + curve((160, 66), (206, 92), (240, 60)) + [(240, 30), (86, 30)]), m), (120, 158, 66), 1)
    s.wash(s.clip(s.mask(line=curve((96, 60), (150, 52), (228, 62)), width=6), m), (178, 204, 96), 0.8)
    s.shape(s.mask(ellipse=(34, 60, 90, 142)), (238, 200, 140), (202, 154, 94), ink=2.2)
    for r in (0.7, 0.42, 0.16):
        s.wash(s.mask(line=oval(62, 101, 28 * r, 41 * r), width=2.2), (150, 102, 58), 0.9)
    s.save(out / 'o-log.webp')


# ---------------------------------------------------------------- Marsh
def dead_tree(s, foot, light, dark, inkc):
    def limb(pts, w0, w1):
        n = len(pts)
        left, right = [], []
        for i, (x, y) in enumerate(pts):
            a, b = pts[max(0, i - 1)], pts[min(n - 1, i + 1)]
            q = np.hypot(b[0] - a[0], b[1] - a[1]) or 1
            w = w0 + (w1 - w0) * i / (n - 1)
            left.append((x - (b[1] - a[1]) / q * w, y + (b[0] - a[0]) / q * w))
            right.append((x + (b[1] - a[1]) / q * w, y - (b[0] - a[0]) / q * w))
        s.shape(s.mask(left + right[::-1]), light, dark, ink=2, inkc=inkc)
    for p, w in ((((140, 170), (196, 140), (214, 74)), 8), (((132, 210), (84, 176), (58, 116)), 8), (((196, 128), (226, 112), (240, 84)), 4.5), (((84, 166), (56, 160), (34, 142)), 4.5), (((138, 130), (118, 84), (128, 34)), 6), (((128, 84), (104, 64), (92, 34)), 4)):
        limb(curve(*p), w, 1.4)
    limb(curve((132, foot), (118, 220), (142, 116)), 19, 6)
    for lean in (-46, 44, -18, 22):
        limb(curve((132 + lean * 0.2, foot - 24), (132 + lean * 0.7, foot - 14), (132 + lean, foot + 4)), 9, 2)


def snag(out):
    s = Sheet(270, 350, 14)
    shade(s, 134, 326, 66, 13, (40, 44, 32))
    dead_tree(s, 322, (176, 164, 136), (112, 102, 82), (58, 52, 42))
    for x, y, h in ((62, 122, 46), (82, 178, 34), (196, 142, 52), (212, 84, 34), (116, 94, 40)):
        for k in range(4):
            u = x + k * 5 - 7
            s.wash(s.mask(line=curve((u, y), (u + 3, y + h * 0.5), (u - 2, y + h * (0.6 + 0.4 * np.sin(k * 2 + x) ** 2))), width=2.6), (124, 142, 84), 0.95)
    s.save(out / 'm-snag.webp')


def cattails(out):
    s = Sheet(220, 280, 15)
    shade(s, 110, 258, 66, 12, (40, 44, 32), 0.45)
    for i in range(22):
        x = 110 + (i / 21 - 0.5) * 104
        k = i % 2
        blade(s, x, 260 + s.rng.uniform(-4, 5), (x - 110) * s.rng.uniform(0.4, 1.1) + s.rng.uniform(-12, 12), s.rng.uniform(100, 190), 4.4, ((190, 194, 106), (148, 160, 84))[k], ((116, 128, 64), (88, 104, 56))[k], (60, 66, 40))
    for x, lean, tall in ((82, -16, 196), (112, 4, 230), (142, 18, 206)):
        path = curve((x, 260), (x, 150), (x + lean, 260 - tall))
        s.shape(s.mask(line=path, width=3.4), (176, 178, 98), (112, 120, 60), ink=1.3, inkc=(60, 66, 40), lift=False)
        tx, ty = path[-1]
        s.shape(s.mask(line=[(tx, ty - 12), (tx, ty)], width=2), (196, 172, 104), (160, 130, 72), ink=1, lift=False)
        s.shape(s.mask(line=[(tx, ty), (tx - lean * 0.12, ty + 38)], width=13), (156, 98, 58), (92, 56, 34), ink=1.7)
    s.save(out / 'm-cattails.webp')


def mooring(out):
    """A mooring post with a lantern left burning."""
    s = Sheet(200, 300, 16)
    shade(s, 88, 278, 48, 11, (40, 44, 32), 0.45)
    glow = s.mask(ellipse=(92, 76, 192, 188)).filter(ImageFilter.GaussianBlur(12 * SS))
    s.wash(glow, (255, 206, 112), 0.5)
    post = [(70, 60), (100, 56), (104, 278), (68, 280)]
    m = s.mask(post)
    s.shape(m, (178, 160, 124), (112, 98, 76), ink=2.3, turn=(1, 0.2))
    for q in ([(80, 80), (78, 160), (82, 262)], [(92, 100), (94, 200)]):
        s.wash(s.clip(s.mask(line=q, width=2.4), m), (72, 60, 46), 0.7)
    s.shape(s.mask(ellipse=(69, 50, 101, 66)), (216, 200, 162), (172, 154, 118), ink=2)
    s.shape(s.mask(line=[(84, 82), (146, 74)], width=7), (178, 160, 124), (112, 98, 76), ink=2)
    s.wash(s.mask(line=[(142, 78), (142, 98)], width=2.6), (60, 52, 46), 1)
    s.shape(s.mask([(122, 108), (142, 94), (162, 108)]), (108, 100, 96), (62, 56, 56), ink=1.8)
    s.shape(s.mask([(126, 108), (158, 108), (155, 152), (129, 152)]), (255, 238, 170), (250, 178, 78), ink=2)
    s.wash(s.mask(ellipse=(135, 118, 149, 146)), (255, 255, 236), 0.95)
    s.shape(s.mask([(122, 151), (162, 151), (162, 160), (122, 160)]), (108, 100, 96), (62, 56, 56), ink=1.8)
    for y in (196, 206, 216):
        s.shape(s.mask(line=curve((68, y), (86, y + 9), (104, y - 1)), width=7), (224, 196, 138), (172, 138, 86), ink=1.4)
    s.shape(s.mask(line=curve((102, 214), (134, 226), (124, 274)), width=5), (224, 196, 138), (172, 138, 86), ink=1.4)
    s.save(out / 'm-mooring.webp')


def bogrock(out):
    s = Sheet(210, 140, 17)
    shade(s, 104, 118, 88, 13, (40, 44, 32), 0.45)
    boulder(s, [(26, 114), (30, 72), (62, 38), (104, 34), (132, 62), (138, 118)], (176, 172, 150), (116, 112, 96), (62, 60, 50))
    boulder(s, [(112, 118), (120, 86), (148, 72), (176, 82), (188, 116)], (186, 182, 160), (122, 118, 102), (62, 60, 50))
    for x, y, r in ((62, 50, 20), (92, 44, 17), (150, 82, 14), (42, 102, 12)):
        s.wash(s.mask(oval(x, y, r * 1.35, r * 0.62, wob=0.13)), (118, 142, 72), 1)
        s.wash(s.mask(oval(x - 2, y - 2, r * 0.9, r * 0.32, wob=0.13)), (166, 184, 100), 0.9)
    s.save(out / 'm-rock.webp')


# ---------------------------------------------------------------- Mine
def crystal(out):
    s = Sheet(230, 230, 18)
    s.wash(s.mask(ellipse=(24, 40, 206, 222)).filter(ImageFilter.GaussianBlur(16 * SS)), (255, 178, 74), 0.42)
    shade(s, 115, 206, 82, 12, (18, 14, 16), 0.6)
    for x, lean, tall, w in ((66, -34, 92, 17), (166, 34, 84, 17), (94, -14, 142, 22), (140, 16, 118, 20), (116, 2, 172, 24)):
        y = 204
        tip, l, r = (x + lean, y - tall), (x + lean * 0.8 - w, y - tall + w * 1.5), (x + lean * 0.8 + w, y - tall + w * 1.3)
        s.shape(s.mask([tip, r, (x + w * 0.8, y), (x - w * 0.8, y), l]), (255, 206, 104), (224, 124, 44), ink=2.1, inkc=(112, 56, 28))
        mid = (x + lean * 0.8 - w * 0.1, y - tall + w * 1.9)
        s.wash(s.mask([tip, mid, (x - w * 0.1, y), (x - w * 0.8, y), l]), (255, 240, 178), 0.8)
        s.wash(s.mask([tip, r, mid]), (255, 226, 146), 0.8)
        s.wash(s.mask(line=[tip, mid, (x - w * 0.1, y - 4)], width=1.6), (188, 98, 40), 0.7)
    for x, r in ((40, 18), (76, 15), (122, 20), (168, 17), (194, 12)):
        boulder(s, [(x - r, 212), (x - r * 0.7, 212 - r), (x + r * 0.2, 212 - r * 1.2), (x + r, 212 - r * 0.4), (x + r, 214)], (136, 120, 118), (78, 67, 68), (34, 28, 30))
    s.save(out / 'n-crystal.webp')


def cart(out):
    s = Sheet(280, 230, 19)
    shade(s, 140, 204, 112, 14, (18, 14, 16), 0.6)
    for x, y, r in ((74, 66, 24), (112, 54, 28), (156, 52, 28), (196, 62, 26), (134, 40, 22)):
        boulder(s, [(x - r, y + r), (x - r * 0.9, y - r * 0.2), (x - r * 0.2, y - r), (x + r * 0.7, y - r * 0.7), (x + r, y + r)], (150, 134, 130), (88, 76, 76), (36, 30, 32))
    for x, y in ((104, 44), (160, 38), (188, 56)):
        s.shape(s.mask([(x - 9, y), (x - 1, y - 10), (x + 9, y - 2), (x + 3, y + 8)]), (255, 226, 132), (236, 156, 56), ink=1.5, inkc=(120, 66, 28))
    body = [(36, 70), (244, 70), (220, 168), (60, 168)]
    m = s.mask(body)
    s.shape(m, (178, 128, 86), (108, 74, 52), ink=2.5)
    for k in (0.33, 0.66):
        y = 70 + 98 * k
        s.wash(s.clip(s.mask(line=[(30, y), (250, y)], width=3), m), (62, 42, 32), 0.9)
        s.wash(s.clip(s.mask(line=[(30, y + 3.5), (250, y + 3.5)], width=2), m), (214, 166, 118), 0.6)
    iron = ((150, 142, 142), (92, 86, 88))
    s.shape(s.mask([(30, 62), (250, 62), (248, 80), (32, 80)]), *iron, ink=2.2)
    for x0, x1 in ((84, 92), (196, 188)):
        s.shape(s.mask([(x0 - 7, 80), (x0 + 7, 80), (x1 + 7, 166), (x1 - 7, 166)]), *iron, ink=1.9)
    for x in (88, 192):
        s.shape(s.mask(ellipse=(x - 30, 148, x + 30, 208)), *iron, ink=2.4)
        s.shape(s.mask(ellipse=(x - 20, 158, x + 20, 198)), (120, 86, 62), (78, 54, 42), ink=1.8)
        for a in range(0, 180, 45):
            c, q = np.cos(np.radians(a)) * 21, np.sin(np.radians(a)) * 21
            s.wash(s.mask(line=[(x - c, 178 - q), (x + c, 178 + q)], width=4), (92, 86, 88), 1)
        s.shape(s.mask(ellipse=(x - 7, 171, x + 7, 185)), (240, 188, 92), (188, 130, 54), ink=1.6)
    s.save(out / 'n-cart.webp')


def frame(out):
    """Two props and a beam, with a lamp hung from it."""
    s = Sheet(280, 320, 20)
    shade(s, 62, 296, 34, 9, (18, 14, 16), 0.6)
    shade(s, 218, 296, 34, 9, (18, 14, 16), 0.6)
    s.wash(s.mask(ellipse=(72, 76, 208, 216)).filter(ImageFilter.GaussianBlur(15 * SS)), (255, 190, 92), 0.5)
    wood = ((184, 138, 98), (108, 76, 56))
    for x, lean in ((62, 6), (218, -6)):
        m = s.mask([(x - 15 + lean, 54), (x + 15 + lean, 54), (x + 17, 298), (x - 17, 298)])
        s.shape(m, *wood, ink=2.4, turn=(1, 0.2))
        for k in (-6, 5):
            s.wash(s.clip(s.mask(line=[(x + k + lean, 60), (x + k + 2, 180), (x + k, 290)], width=2.3), m), (70, 46, 34), 0.65)
    for a, b in (((82, 122), (118, 66)), ((198, 122), (162, 66))):
        s.shape(s.mask(line=[a, b], width=12), *wood, ink=2)
    m = s.mask([(22, 32), (258, 24), (260, 58), (24, 66)])
    s.shape(m, (198, 152, 108), (124, 88, 64), ink=2.4)
    for y in (42, 52):
        s.wash(s.clip(s.mask(line=[(30, y), (250, y - 7)], width=2.2), m), (76, 50, 36), 0.65)
    for x in (68, 212):
        s.wash(s.mask(ellipse=(x - 5, 40, x + 5, 50)), (56, 48, 50), 1)
    s.wash(s.mask(line=[(140, 60), (140, 98)], width=2.8), (46, 38, 40), 1)
    s.shape(s.mask([(118, 112), (140, 94), (162, 112)]), (118, 108, 106), (64, 56, 58), ink=2)
    s.shape(s.mask([(122, 112), (158, 112), (154, 160), (126, 160)]), (255, 240, 176), (250, 178, 78), ink=2.1)
    s.wash(s.mask(ellipse=(132, 122, 148, 154)), (255, 255, 238), 0.95)
    s.shape(s.mask([(118, 158), (162, 158), (162, 169), (118, 169)]), (118, 108, 106), (64, 56, 58), ink=2)
    s.save(out / 'n-frame.webp')


def stalagmite(out):
    s = Sheet(210, 230, 21)
    shade(s, 105, 208, 84, 12, (18, 14, 16), 0.6)
    for x, tall, w in ((58, 104, 25), (156, 82, 24), (104, 176, 34)):
        body = [(x - w, 208)] + curve((x - w, 208), (x - w * 0.35, 208 - tall * 0.4), (x - 2, 208 - tall)) + curve((x + 3, 208 - tall), (x + w * 0.4, 208 - tall * 0.4), (x + w, 208)) + curve((x + w, 208), (x, 218), (x - w, 208))
        m = s.mask(body)
        s.shape(m, (150, 132, 128), (76, 65, 66), ink=2.2, inkc=(34, 28, 30), turn=(1, 0.2))
        for k in (0.24, 0.42, 0.6, 0.78):
            y = 208 - tall * (1 - k)
            q = w * k * 0.9
            s.wash(s.clip(s.mask(line=curve((x - q, y), (x, y + 9), (x + q, y - 1)), width=2.4), m), (52, 43, 45), 0.7)
            s.wash(s.clip(s.mask(line=curve((x - q, y + 4), (x - q * 0.3, y + 11), (x + q * 0.2, y + 9)), width=2.2), m), (190, 170, 162), 0.6)
    s.save(out / 'n-stalagmite.webp')


def rubble(out):
    s = Sheet(180, 100, 22)
    shade(s, 90, 82, 74, 9, (18, 14, 16), 0.55)
    for x, r in ((44, 25), (134, 23), (88, 31)):
        boulder(s, [(x - r, 84), (x - r * 0.8, 84 - r * 0.8), (x, 84 - r * 1.35), (x + r * 0.8, 84 - r * 0.7), (x + r, 85)], (142, 126, 122), (80, 69, 70), (34, 28, 30))
    s.shape(s.mask([(104, 70), (112, 60), (122, 68), (116, 78)]), (255, 226, 132), (236, 156, 56), ink=1.5, inkc=(120, 66, 28))
    s.save(out / 'n-rubble.webp')


# ---------------------------------------------------------------- Mountain
def white_fir(out):
    s = Sheet(240, 370, 23)
    shade(s, 120, 346, 76, 13, (96, 124, 156), 0.5)
    fir(s, 120, 350, 330, 190, (104, 146, 122), (48, 88, 86), (36, 60, 66), True)
    s.save(out / 's-fir.webp')


def white_rock(out):
    s = Sheet(250, 200, 24)
    shade(s, 124, 176, 104, 14, (96, 124, 156), 0.5)
    ink = (78, 92, 110)
    boulder(s, [(30, 174), (34, 112), (74, 52), (112, 38), (148, 82), (162, 176)], (178, 190, 202), (112, 126, 144), ink)
    snow(s, [(38, 104), (56, 78), (74, 52), (94, 42), (112, 38), (130, 58), (148, 82)], 90, None, 17)
    boulder(s, [(134, 176), (144, 126), (176, 98), (208, 116), (222, 176)], (186, 198, 210), (118, 132, 150), ink)
    snow(s, [(146, 122), (160, 108), (176, 98), (192, 104), (208, 116)], 176, None, 14)
    s.wash(s.mask(curve((20, 178), (60, 160), (110, 174)) + curve((110, 174), (170, 162), (232, 180)) + [(232, 190), (20, 190)]), (248, 252, 255), 1)
    s.save(out / 's-rock.webp')


def ice(out):
    s = Sheet(210, 220, 25)
    shade(s, 105, 198, 80, 12, (96, 124, 156), 0.5)
    for x, lean, tall, w in ((60, -24, 82, 19), (152, 26, 92, 19), (88, -8, 136, 24), (122, 10, 166, 25)):
        y = 198
        tip, l, r = (x + lean, y - tall), (x + lean * 0.75 - w, y - tall + w * 1.7), (x + lean * 0.75 + w, y - tall + w * 1.3)
        s.shape(s.mask([tip, r, (x + w * 0.9, y), (x - w * 0.9, y), l]), (206, 238, 250), (118, 180, 216), ink=2.1, inkc=(70, 118, 154))
        mid = (x + lean * 0.75 - w * 0.15, y - tall + w * 2)
        s.wash(s.mask([tip, mid, (x - w * 0.1, y), (x - w * 0.9, y), l]), (248, 254, 255), 0.8)
        s.wash(s.mask([tip, r, mid]), (226, 246, 254), 0.8)
    s.wash(s.mask(curve((18, 200), (60, 182), (106, 197)) + curve((106, 197), (150, 184), (192, 202)) + [(192, 210), (18, 210)]), (248, 252, 255), 1)
    s.save(out / 's-ice.webp')


def cairn(out):
    """Stacked stones with a strip of red cloth, to mark the way over."""
    s = Sheet(190, 300, 26)
    shade(s, 94, 276, 66, 12, (96, 124, 156), 0.5)
    s.shape(s.mask(line=[(100, 170), (104, 24)], width=6), (178, 134, 94), (112, 80, 58), ink=1.9)
    s.shape(s.mask(curve((106, 30), (140, 20), (178, 48)) + [(158, 56), (174, 76)] + curve((174, 76), (138, 54), (106, 72))), (222, 84, 60), (164, 46, 40), ink=2)
    ink = (78, 92, 110)
    for y, w, h, dx in ((262, 60, 24, 0), (226, 48, 22, 4), (194, 38, 19, -4), (166, 27, 16, 3)):
        pts = oval(94 + dx, y, w, h, wob=0.05)
        s.shape(s.mask(pts), (190, 200, 212), (116, 130, 148), ink=2.1, inkc=ink)
        snow(s, [(94 + dx + np.cos(a) * w * 0.9, y - np.sin(a) * h) for a in np.linspace(0.35, 2.8, 9)], 94, None, 8)
    s.wash(s.mask(curve((20, 280), (60, 266), (96, 279)) + curve((96, 279), (134, 266), (172, 282)) + [(172, 290), (20, 290)]), (248, 252, 255), 1)
    s.save(out / 's-cairn.webp')


def drift(out):
    s = Sheet(220, 90, 27)
    s.wash(s.mask(ellipse=(14, 46, 206, 84)).filter(ImageFilter.GaussianBlur(4 * SS)), (120, 150, 182), 0.45)
    s.shape(s.mask(curve((14, 72), (44, 18), (92, 34)) + curve((92, 34), (142, 10), (206, 72)) + curve((206, 72), (110, 84), (14, 72))), (255, 255, 255), (204, 222, 238), ink=1.6, inkc=(140, 164, 190), lift=False)
    s.wash(s.mask(line=curve((70, 62), (112, 40), (152, 50)), width=3), (178, 202, 224), 0.8)
    s.save(out / 's-drift.webp')


# ---------------------------------------------------------------- Cinder Keep
def embers(s, spots):
    for x, y, r in spots:
        s.wash(s.mask(ellipse=(x - r * 3, y - r * 3, x + r * 3, y + r * 3)).filter(ImageFilter.GaussianBlur(3 * SS)), (255, 112, 36), 0.6)
        s.wash(s.mask(ellipse=(x - r, y - r, x + r, y + r)), (255, 206, 110), 1)


def ruin(out):
    """What is left of a wall, with a window burnt out of it."""
    s = Sheet(330, 310, 28)
    shade(s, 165, 284, 132, 15, (14, 9, 9), 0.7)
    outline = [(34, 284), (34, 132), (54, 118), (62, 70), (96, 58), (104, 34), (150, 26), (164, 52), (206, 50), (220, 94), (244, 104), (252, 168), (286, 184), (296, 284)]
    m = s.mask(outline)
    s.shape(m, (146, 124, 114), (76, 62, 58), ink=2.5, inkc=(28, 20, 20))
    stonework(s, m, 30, 300, 40, 290, 11, (42, 31, 31))
    hole = [(110, 196), (110, 132)] + curve((110, 132), (138, 82), (166, 132)) + [(166, 196)]
    s.wash(s.mask([(x + (x - 138) * 0.2, y + (y - 150) * 0.12) for x, y in hole]), (170, 146, 134), 1)
    s.shape(s.mask(hole), (60, 26, 20), (206, 82, 32), ink=2.2, inkc=(28, 20, 20), turn=(0, 1), lift=False)
    for x, h in ((122, 34), (138, 52), (153, 30)):
        s.wash(s.mask(curve((x - 10, 196), (x - 8, 196 - h * 0.5), (x + 2, 196 - h)) + curve((x + 2, 196 - h), (x + 11, 196 - h * 0.4), (x + 10, 196))), (255, 158, 58), 0.95)
        s.wash(s.mask(curve((x - 5, 196), (x - 3, 196 - h * 0.3), (x + 1, 196 - h * 0.6)) + curve((x + 1, 196 - h * 0.6), (x + 6, 196 - h * 0.2), (x + 5, 196))), (255, 226, 132), 0.95)
    s.wash(s.clip(s.mask([(94, 20), (182, 20), (170, 108), (138, 76), (106, 110)]).filter(ImageFilter.GaussianBlur(6 * SS)), m), (26, 17, 17), 0.62)
    embers(s, ((62, 206, 3), (214, 146, 3.4), (252, 236, 3), (88, 262, 3.4)))
    s.save(out / 'c-ruin.webp')


def charred(out):
    s = Sheet(290, 230, 29)
    shade(s, 145, 206, 112, 14, (14, 9, 9), 0.7)
    s.wash(s.mask(ellipse=(64, 132, 226, 218)).filter(ImageFilter.GaussianBlur(10 * SS)), (255, 104, 34), 0.55)
    for a, b, w in (((52, 200), (206, 60), 20), ((238, 204), (96, 46), 20), ((30, 176), (256, 158), 17), ((118, 212), (158, 28), 18)):
        m = s.mask(line=[a, b], width=w)
        s.shape(m, (108, 86, 78), (52, 40, 39), ink=2.4, inkc=(24, 16, 17))
        for k in np.linspace(0.12, 0.86, 7):
            x, y = a[0] + (b[0] - a[0]) * k, a[1] + (b[1] - a[1]) * k
            s.wash(s.clip(s.mask(line=[(x - 8, y - 5), (x + 7, y + 6)], width=2.4), m), (26, 18, 19), 0.85)
        x, y = b
        s.wash(s.clip(s.mask(ellipse=(x - w, y - w, x + w, y + w)), m), (238, 104, 38), 0.7)
        s.wash(s.clip(s.mask(ellipse=(x - w * 0.5, y - w * 0.5, x + w * 0.5, y + w * 0.5)), m), (255, 206, 110), 0.8)
    embers(s, ((108, 188, 4), (146, 196, 5), (184, 186, 4), (74, 200, 3), (218, 196, 3)))
    s.save(out / 'c-beams.webp')


def burnt_tree(out):
    s = Sheet(270, 350, 30)
    shade(s, 134, 326, 66, 13, (14, 9, 9), 0.7)
    dead_tree(s, 322, (96, 78, 73), (44, 34, 35), (22, 15, 16))
    embers(s, ((126, 250, 3.6), (134, 210, 3), (214, 78, 3), (58, 120, 3), (128, 38, 3), (120, 296, 4)))
    s.save(out / 'c-tree.webp')


def slag(out):
    s = Sheet(220, 150, 31)
    shade(s, 110, 128, 92, 13, (14, 9, 9), 0.7)
    s.wash(s.mask(ellipse=(30, 72, 190, 144)).filter(ImageFilter.GaussianBlur(8 * SS)), (255, 104, 34), 0.45)
    pts = [(24, 126), (34, 78), (72, 40), (116, 34), (150, 62), (188, 88), (198, 128)]
    m = s.mask(pts)
    s.shape(m, (116, 97, 90), (54, 42, 41), ink=2.4, inkc=(24, 16, 17))
    for w, c in ((9, (150, 46, 22)), (5.4, (240, 106, 38)), (2.2, (255, 214, 122))):
        for q in ([(40, 100), (68, 86), (92, 104), (124, 84), (150, 100), (188, 98)], [(92, 104), (100, 126)], [(124, 84), (112, 60), (124, 38)], [(68, 86), (64, 60)]):
            s.wash(s.clip(s.mask(line=q, width=w), m), c, 1)
    s.save(out / 'c-slag.webp')


def ash(out):
    s = Sheet(180, 90, 32)
    shade(s, 90, 74, 74, 9, (14, 9, 9), 0.6)
    s.shape(s.mask(curve((18, 76), (60, 22), (98, 34)) + curve((98, 34), (134, 40), (162, 76)) + curve((162, 76), (90, 86), (18, 76))), (142, 130, 124), (82, 71, 68), ink=1.9, inkc=(34, 25, 25))
    embers(s, ((64, 62, 3), (94, 54, 3.6), (120, 68, 2.8)))
    s.save(out / 'c-ash.webp')


# ---------------------------------------------------------------- Heavens
def cloud(out, name, seed, w, h, count):
    s = Sheet(w, h, seed)
    cx, cy = w / 2, h * 0.62
    puffs = [(cx + q * w * 0.36, cy - (1 - q * q) * h * 0.17 * s.rng.uniform(0.7, 1.2), h * (0.31 - 0.13 * abs(q)) * s.rng.uniform(0.9, 1.1)) for q in np.linspace(-1, 1, count)]
    for x, y, r in puffs:
        s.wash(s.mask(ellipse=(x - r - 3, y - r * 0.84 - 3, x + r + 3, y + r * 0.84 + 3)), (214, 158, 128), 1)
    for x, y, r in puffs:
        s.wash(s.mask(ellipse=(x - r, y - r * 0.84, x + r, y + r * 0.84)), (244, 208, 178), 1)
    for x, y, r in puffs:
        s.wash(s.mask(ellipse=(x - r * 0.94, y - r * 0.82, x + r * 0.86, y + r * 0.52)), (255, 236, 214), 1)
    for x, y, r in puffs:
        s.wash(s.mask(ellipse=(x - r * 0.8, y - r * 0.76, x + r * 0.56, y + r * 0.16)), (255, 252, 244), 1)
    s.save(out / f'{name}.webp')


def cloud_big(out):
    cloud(out, 'h-cloud', 33, 380, 180, 7)


def cloud_small(out):
    cloud(out, 'h-cloud2', 34, 240, 130, 5)


def holm(s, cx, y, w, deep):
    """A piece of land hung in the air: turf above, rock below."""
    rng = s.rng
    low = [(cx - w, y)] + [(cx - w * (1 - k) + rng.uniform(-5, 5), y + deep * k ** 0.7 + (9 if i % 2 else -7)) for i, k in enumerate(np.linspace(0.12, 0.92, 7))] + [(cx + 4, y + deep)] + [(cx + w * (1 - k) + rng.uniform(-5, 5), y + deep * k ** 0.7 + (9 if i % 2 else -7)) for i, k in enumerate(np.linspace(0.92, 0.12, 7))] + [(cx + w, y)]
    m = s.mask(low)
    s.shape(m, (226, 202, 174), (150, 122, 108), ink=2.3, inkc=(104, 78, 68), turn=(1, 0.5))
    for k in (-0.5, -0.12, 0.3):
        s.wash(s.clip(s.mask(line=[(cx + k * w, y + 14), (cx + k * w * 0.7 + 6, y + deep * 0.4), (cx + k * w * 0.4, y + deep * 0.75)], width=3), m), (128, 100, 88), 0.75)
    s.shape(s.mask(ellipse=(cx - w - 3, y - w * 0.3, cx + w + 3, y + w * 0.3)), (190, 212, 118), (124, 164, 78), ink=2.2, inkc=(72, 96, 52))


def chapel(out):
    """A white tower with a gold roof on a holm of its own."""
    s = Sheet(290, 420, 35)
    holm(s, 145, 264, 108, 128)
    wall = [(108, 254), (108, 142), (182, 142), (182, 254)] + curve((182, 254), (145, 270), (108, 254))
    m = s.mask(wall)
    s.shape(m, (255, 250, 240), (212, 194, 174), ink=2.3, inkc=(118, 92, 78), turn=(1, 0.1))
    stonework(s, m, 106, 184, 160, 262, 13, (196, 174, 152), 5)
    s.shape(s.mask([(98, 146), (145, 38), (192, 146)] + curve((192, 146), (145, 160), (98, 146))), (252, 212, 116), (202, 138, 58), ink=2.3, inkc=(118, 76, 36), turn=(1, 0.1))
    for k in (-0.5, 0, 0.5):
        s.wash(s.mask(line=[(145 + k * 10, 62), (145 + k * 74, 146)], width=2.2), (164, 106, 44), 0.7)
    s.shape(s.mask(line=[(145, 40), (145, 12)], width=3.6), (252, 212, 116), (202, 138, 58), ink=1.5)
    s.shape(s.mask([(147, 13), (180, 20), (147, 32)]), (86, 146, 176), (50, 100, 132), ink=1.7)
    s.shape(s.mask([(134, 262), (134, 226)] + curve((134, 226), (145, 204), (156, 226)) + [(156, 262)]), (96, 152, 180), (52, 98, 130), ink=2)
    s.shape(s.mask([(138, 188), (138, 174)] + curve((138, 174), (145, 162), (152, 174)) + [(152, 188)]), (255, 230, 150), (240, 176, 84), ink=1.8)
    for x, y, r in ((82, 262, 18), (212, 260, 20), (66, 272, 12)):
        s.shape(s.mask(ellipse=(x - r, y - r * 1.2, x + r, y + r * 0.7)), (166, 200, 100), (92, 142, 70), ink=1.9, inkc=(58, 84, 46))
    s.save(out / 'h-chapel.webp')


def garden(out):
    s = Sheet(250, 260, 36)
    holm(s, 125, 146, 98, 94)
    s.shape(s.mask(curve((116, 146), (124, 116), (118, 88)) + [(134, 88)] + curve((134, 88), (132, 116), (142, 146))), (166, 118, 78), (104, 70, 48), ink=2)
    for grow, a, b, ink in ((1, (236, 156, 172), (198, 104, 132), 2.2), (0.8, (252, 194, 200), (228, 142, 160), 0), (0.44, (255, 232, 230), (250, 190, 198), 0)):
        for x, y, r in ((94, 84, 29), (158, 82, 30), (126, 92, 32), (126, 50, 36)):
            q = r * grow
            o = (1 - grow) * r * 0.5
            s.shape(s.mask(oval(x - o, y - o, q, q * 0.88, wob=0.05)), a, b, ink=ink, inkc=(128, 60, 82), lift=False)
    for x, y in ((62, 146), (76, 156), (176, 152), (194, 142), (158, 162)):
        s.wash(s.mask(ellipse=(x - 5, y - 4, x + 5, y + 4)), (255, 250, 240), 1)
        s.wash(s.mask(ellipse=(x - 2, y - 2, x + 2, y + 2)), (246, 190, 80), 1)
    s.save(out / 'h-garden.webp')


PIECES = [wheat, hay, scarecrow, cabbage, keep, rampart, tall_fir, oak, fern, toadstools, log, snag, cattails, mooring, bogrock, crystal, cart, frame, stalagmite, rubble,
          white_fir, white_rock, ice, cairn, drift, ruin, charred, burnt_tree, slag, ash, cloud_big, cloud_small, chapel, garden]
