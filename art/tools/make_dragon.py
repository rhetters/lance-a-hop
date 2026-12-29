# Sculpts the dragon of Slay a Dragon and packs it into the file the game loads.
# Run from the repo root: python art/tools/make_dragon.py [preview.png]   (needs numpy and Pillow)
# Out: src/assets/models/dragon.bin, and its face for the list of side quests: src/assets/art/side-dragon.webp
#
# Every part is a soft shape worked out from round pieces that melt into one another, then skinned, painted and shaded
# here. x is to the side, y up, and the dragon faces +z. The head, the jaw and each wing are parts of their own, with
# the joint they turn about at their origin. The fourth colour byte of the body says how far a point goes along when
# the neck bends.
import struct, sys
from pathlib import Path
import numpy as np

rng = np.random.default_rng(5)
RED, DEEP, BACK = (206, 52, 38), (150, 28, 30), (104, 18, 28)
BELLY, SEAM = (250, 214, 140), (196, 132, 66)
HORN, HORN_TIP = (238, 214, 168), (120, 84, 56)
SKIN, SKIN_EDGE, BONE = (246, 142, 52), (206, 74, 34), (168, 34, 32)
MOUTH, TOOTH = (120, 22, 34), (255, 247, 224)


def ball(p, c, r):
    """An egg: centre and three radii."""
    q = (p - np.array(c)) / np.array(r)
    k = np.linalg.norm(q, axis=1)
    g = np.linalg.norm(q / np.array(r), axis=1) + 1e-9
    return k * (k - 1) / g


def rod(p, a, b, ra, rb):
    a, b = np.array(a, float), np.array(b, float)
    t = np.clip((p - a) @ (b - a) / ((b - a) @ (b - a)), 0, 1)
    return np.linalg.norm(p - a - t[:, None] * (b - a), axis=1) - (ra + (rb - ra) * t)


def chain(p, pts, radii):
    return np.min([rod(p, pts[i], pts[i + 1], radii[i], radii[i + 1]) for i in range(len(pts) - 1)], axis=0)


def melt(a, b, k):
    h = np.clip(0.5 + 0.5 * (b - a) / k, 0, 1)
    return b + (a - b) * h - k * h * (1 - h)


def curve(pts, n):
    """A smooth line through the points."""
    pts = np.array(pts, float)
    ext = np.vstack([2 * pts[0] - pts[1], pts, 2 * pts[-1] - pts[-2]])
    out = []
    for t in np.linspace(0, len(pts) - 1, n):
        i = min(int(t), len(pts) - 2)
        u, (a, b, c, d) = t - i, ext[i:i + 4]
        out.append(0.5 * (2 * b + (c - a) * u + (2 * a - 5 * b + 4 * c - d) * u * u + (3 * b - a - 3 * c + d) * u ** 3))
    return np.array(out)


both = lambda p: np.column_stack([np.abs(p[:, 0]), p[:, 1:]])
TAIL = curve([(0.2, 1.0, -0.9), (1.7, 0.55, -1.5), (3.1, 0.42, -0.9), (3.75, 0.42, 0.35), (3.3, 0.5, 1.5)], 14)
TAIL_R = np.linspace(0.85, 0.16, 14)
NECK = curve([(0, 3.0, -0.15), (0, 3.9, -0.25), (0, 4.75, 0.1)], 6)


def body_parts(p):
    m = both(p)
    flesh = melt(ball(p, (0, 1.85, 0), (1.62, 1.8, 1.4)), ball(p, (0, 3.0, 0.0), (1.2, 1.15, 1.0)), 0.5)
    flesh = melt(flesh, chain(p, NECK, np.linspace(0.95, 0.62, 6)), 0.4)
    flesh = melt(flesh, chain(p, TAIL, TAIL_R), 0.35)
    leg = melt(ball(m, (1.42, 1.0, 0.35), (0.78, 1.05, 1.0)), ball(m, (1.55, 0.3, 1.25), (0.52, 0.32, 0.72)), 0.25)
    for dx in (-0.32, 0.02, 0.36):
        leg = melt(leg, ball(m, (1.55 + dx, 0.24, 1.85), (0.2, 0.23, 0.28)), 0.1)
    arm = melt(rod(m, (1.05, 3.1, 0.35), (1.62, 2.4, 0.85), 0.42, 0.28), rod(m, (1.62, 2.4, 0.85), (1.15, 2.2, 1.5), 0.27, 0.25), 0.12)
    for dx in (-0.2, 0.0, 0.2):
        arm = melt(arm, ball(m, (1.12 + dx, 2.1, 1.68), (0.11, 0.13, 0.2)), 0.06)
    claws = np.full(len(p), 9.0)
    for dx in (-0.32, 0.02, 0.36):
        claws = np.minimum(claws, rod(m, (1.55 + dx, 0.22, 2.02), (1.57 + dx * 1.1, 0.1, 2.36), 0.13, 0.03))
    for dx in (-0.2, 0.0, 0.2):
        claws = np.minimum(claws, rod(m, (1.12 + dx, 2.08, 1.82), (1.1 + dx, 1.9, 2.08), 0.085, 0.02))
    spikes = np.full(len(p), 9.0)
    for i in (1, 3, 5):
        spikes = np.minimum(spikes, rod(p, NECK[i] + (0, 0.05, -0.55), NECK[i] + (0, 0.55, -1.25), 0.24, 0.03))
    for i in range(3, 12, 2):
        spikes = np.minimum(spikes, rod(p, TAIL[i] + (0, TAIL_R[i] * 0.7, 0), TAIL[i] + (0, TAIL_R[i] + 0.42 - i * 0.02, 0), 0.17, 0.03))
    # A spade at the end of the tail.
    e = TAIL[-1]
    on = np.array((-0.4, 0.06, 0.92))
    out = np.array((0.92, 0.0, 0.4))
    tip = rod(p, e - on * 0.1, e + on * 1.05, 0.2, 0.02)
    for side in (-1, 1):
        tip = melt(tip, rod(p, e + on * 0.3, e + on * 0.02 + out * 0.62 * side, 0.2, 0.03), 0.12)
    limbs = melt(leg, arm, 0.05)
    return flesh, limbs, claws, np.minimum(spikes, tip)


def body(p):
    flesh, limbs, claws, spikes = body_parts(p)
    return np.minimum(np.minimum(melt(flesh, limbs, 0.12), claws), melt(flesh, spikes, 0.04))


EYE = np.array((0.47, 0.88, 0.72))


def head_parts(p):
    m = both(p)
    skull = melt(ball(p, (0, 0.62, 0.15), (0.92, 0.78, 0.86)), ball(p, (0, 0.38, 1.05), (0.66, 0.4, 0.86)), 0.35)
    skull = melt(skull, ball(m, (0.34, 0.62, 1.62), (0.2, 0.18, 0.22)), 0.16)
    skull = melt(skull, ball(m, (0.72, 0.42, 0.35), (0.34, 0.36, 0.42)), 0.2)
    # The brow, drawn down to the middle, makes it cross.
    skull = melt(skull, rod(m, (0.16, 0.98, 1.02), (0.86, 1.32, 0.5), 0.13, 0.15), 0.09)
    skull = np.maximum(skull, -(ball(m, (0.34, 0.72, 1.84), (0.075, 0.07, 0.12))))
    eye = ball(m, EYE, (0.27, 0.29, 0.27))
    horns = chain(m, curve([(0.5, 1.15, -0.1), (0.85, 1.75, -0.35), (1.02, 2.3, -0.2), (0.95, 2.75, 0.15)], 9), np.linspace(0.27, 0.04, 9))
    for a, b, r in (((0.8, 0.75, -0.2), (1.62, 1.12, -0.55), 0.2), ((0.8, 0.45, -0.15), (1.5, 0.45, -0.5), 0.17)):
        horns = np.minimum(horns, rod(m, a, b, r, 0.03))
    ridge = np.full(len(p), 9.0)
    for y, z in ((1.3, 0.1), (1.12, -0.45)):
        ridge = np.minimum(ridge, rod(p, (0, y, z), (0, y + 0.5, z - 0.35), 0.17, 0.03))
    teeth = np.full(len(p), 9.0)
    for x, z, l in ((0.52, 1.3, 0.3), (0.43, 1.62, 0.22), (0.56, 0.98, 0.2), (0.18, 1.82, 0.17)):
        teeth = np.minimum(teeth, rod(m, (x, 0.12, z), (x * 1.02, 0.12 - l, z + 0.02), 0.085, 0.015))
    return skull, eye, np.minimum(horns, ridge), teeth


def head(p):
    skull, eye, horns, teeth = head_parts(p)
    return np.minimum(np.minimum(np.minimum(skull, eye), horns), teeth)


def jaw_parts(p):
    m = both(p)
    bone = melt(ball(p, (0, 0.0, 0.85), (0.56, 0.24, 0.84)), ball(p, (0, -0.02, 1.35), (0.42, 0.2, 0.4)), 0.15)
    tongue = ball(p, (0, 0.17, 0.95), (0.26, 0.12, 0.62))
    teeth = np.full(len(p), 9.0)
    for x, z in ((0.4, 1.4), (0.47, 1.05), (0.16, 1.66)):
        teeth = np.minimum(teeth, rod(m, (x, 0.08, z), (x, 0.32, z), 0.07, 0.015))
    return bone, tongue, teeth


def jaw(p):
    return np.min(jaw_parts(p), axis=0)


def slope(f, p, h=0.012):
    g = np.column_stack([f(p + np.eye(3)[i] * h) - f(p - np.eye(3)[i] * h) for i in range(3)])
    return g / (np.linalg.norm(g, axis=1)[:, None] + 1e-9)


def skin(f, lo, hi, step):
    """A net of even squares over the surface of f."""
    lo, hi = np.array(lo, float), np.array(hi, float)
    n = np.ceil((hi - lo) / step).astype(int) + 1
    ax = [lo[i] + np.arange(n[i]) * step for i in range(3)]
    grid = np.stack(np.meshgrid(*ax, indexing='ij'), -1).reshape(-1, 3)
    v = np.concatenate([f(part) for part in np.array_split(grid, 12)]).reshape(n)
    s = v < 0
    corner = [(i, j, k) for i in (0, 1) for j in (0, 1) for k in (0, 1)]
    at = lambda a, c: a[c[0]:n[0] - 1 + c[0], c[1]:n[1] - 1 + c[1], c[2]:n[2] - 1 + c[2]]
    inside = sum(at(s, c).astype(int) for c in corner)
    cell = (inside > 0) & (inside < 8)
    idx = np.argwhere(cell)
    total, count = np.zeros((len(idx), 3)), np.zeros(len(idx))
    for a in corner:
        for d in range(3):
            if a[d]:
                continue
            b = list(a)
            b[d] = 1
            va, vb = at(v, a)[cell], at(v, b)[cell]
            hit = (va < 0) != (vb < 0)
            t = np.where(hit, va / np.where(hit, va - vb, 1), 0)
            q = np.tile(np.array(a, float), (len(idx), 1))
            q[:, d] += t
            total[hit] += q[hit]
            count += hit
    pos = lo + (idx + total / count[:, None]) * step
    for _ in range(2):
        pos -= slope(f, pos) * np.clip(f(pos), -step / 2, step / 2)[:, None]
    number = np.full(cell.shape, -1)
    number[cell] = np.arange(len(idx))
    tris = []
    for d in range(3):
        u, w = (d + 1) % 3, (d + 2) % 3
        a = [slice(0, None)] * 3
        b = [slice(0, None)] * 3
        a[d], b[d] = slice(0, n[d] - 1), slice(1, None)
        e = np.argwhere(s[tuple(a)] != s[tuple(b)])
        e = e[(e[:, u] > 0) & (e[:, w] > 0) & (e[:, u] < n[u] - 1) & (e[:, w] < n[w] - 1)]
        q = []
        for du, dw in ((1, 1), (0, 1), (0, 0), (1, 0)):
            c = e.copy()
            c[:, u] -= du
            c[:, w] -= dw
            q.append(number[tuple(c.T)])
        q = np.stack(q, 1)
        flip = ~s[tuple(e.T)]
        q[flip] = q[flip][:, ::-1]
        tris += [q[:, [0, 1, 2]], q[:, [0, 2, 3]]]
    return pos, np.vstack(tris)


def shade(f, p, n):
    """How open to the light each point is, from 0 deep in a fold to 1."""
    dark = np.zeros(len(p))
    for k, d in enumerate((0.09, 0.2, 0.42, 0.8)):
        dark += np.clip(d - f(p + n * d), 0, None) / d * 0.5 ** k
    return np.clip(1 - 0.62 * dark, 0.25, 1)


def noise(p, size):
    """Soft blotches, about `size` across."""
    out = np.zeros(len(p))
    for _ in range(9):
        w = rng.normal(size=3)
        out += np.sin(p @ w / np.linalg.norm(w) * 6.28 / size * rng.uniform(0.6, 1.4) + rng.uniform(0, 6.28))
    return out / 9


def ramp(v, a, b):
    t = np.clip((v - a) / (b - a), 0, 1)
    return t * t * (3 - 2 * t)


def mix(a, b, u):
    a, b = np.atleast_2d(np.array(a, float)), np.atleast_2d(np.array(b, float))
    return a + (b - a) * np.asarray(u)[:, None]


def scales(p, n):
    """Rows of little scallops, stronger to the back."""
    a = np.arctan2(p[:, 0], p[:, 2] + 0.3) * 1.7
    row = p[:, 1] / 0.3
    k = np.floor(row)
    x = (a / 0.32 + 0.5 * (k % 2)) % 1 - 0.5
    y = row - k
    edge = np.abs(np.hypot(x * 1.15, (y - 1) * 0.9) - 0.62)
    return 1 - ramp(edge, 0.02, 0.15)


def flesh_colour(p, n):
    c = mix(RED, DEEP, 0.5 + 0.5 * noise(p, 1.1))
    c = mix(c, BACK, ramp(-n[:, 2], -0.1, 0.9) * 0.75)
    c = mix(c, DEEP, scales(p, n) * 0.8)
    return mix(c, (240, 96, 58), ramp(n[:, 1], 0.35, 1) * 0.4)


def paint_body(p, n):
    flesh, limbs, claws, spikes = body_parts(p)
    c = flesh_colour(p, n)
    # The belly: broad plates, one over the other.
    wide = np.interp(p[:, 1], [0.2, 1.2, 2.2, 3.2, 4.2, 5], [0.7, 1.12, 1.05, 0.78, 0.5, 0.42])
    front = ramp(wide - np.abs(p[:, 0]), -0.03, 0.05) * (n[:, 2] > 0.05) * (flesh < limbs - 0.02) * (np.abs(p[:, 0]) < 1.4) * (p[:, 2] > -0.1)
    part = ((p[:, 1] + 0.16 * (p[:, 0] / wide) ** 2) / 0.43) % 1
    plate = mix(BELLY, (255, 234, 178), ramp(part, 0.2, 0.8))
    plate = mix(plate, SEAM, 1 - ramp(np.minimum(part, 1 - part), 0.05, 0.13))
    c = mix(c, plate, front)
    c = mix(c, SEAM, ramp(0.07 - np.abs(wide - np.abs(p[:, 0])), 0, 0.05) * (front > 0) * 0.8)
    horn = np.minimum(claws, spikes) < np.minimum(flesh, limbs) - 0.005
    c[horn] = mix(HORN, HORN_TIP, 0.25 + 0.25 * noise(p[horn], 0.3))
    spine = (spikes < claws) & horn
    c[spine] = mix(SKIN, SKIN_EDGE, 0.5 + 0.5 * noise(p[spine], 0.5))
    return c


def paint_head(p, n):
    skull, eye, horns, teeth = head_parts(p)
    c = flesh_colour(p + (0, 4.6, 0), n)
    c = mix(c, DEEP, ramp(0.1 - np.linalg.norm(both(p) - (0.34, 0.72, 1.8), axis=1), 0, 0.06))
    # The roof of the mouth.
    c = mix(c, MOUTH, ramp(-n[:, 1], 0.55, 0.8) * (p[:, 1] < 0.3) * (p[:, 2] > 0.2))
    m = both(p)
    white = eye < skull
    look = (m - EYE)[:, :2] + np.array([0.09, 0.02])
    iris = np.hypot(*look.T)
    e = mix((255, 236, 120), (255, 176, 28), ramp(iris, 0.02, 0.22))
    e = mix(e, (30, 14, 10), ramp(0.055 - np.abs(look[:, 0]) - 0.12 * np.abs(look[:, 1]), 0, 0.02))
    e = mix(e, (255, 255, 255), ramp(0.06 - np.hypot(look[:, 0] - 0.07, look[:, 1] - 0.1), 0, 0.02))
    c[white] = e[white]
    c = mix(c, (60, 10, 14), ramp(0.05 - np.abs(eye - skull), 0, 0.03) * (np.minimum(eye, skull) > -0.03) * (np.linalg.norm(m - EYE, axis=1) < 0.4) * ~white * 0.85)
    horn = horns < np.minimum(skull, eye) - 0.005
    rings = 0.5 + 0.5 * np.sin(np.linalg.norm(m - (0.5, 1.1, -0.1), axis=1) * 26)
    c[horn] = mix(mix(HORN, HORN_TIP, ramp(np.linalg.norm(m - (0.5, 1.1, -0.1), axis=1), 0.9, 1.9)), HORN_TIP, rings * 0.3)[horn]
    c[teeth < np.minimum(skull, horns) - 0.003] = TOOTH
    return c


def paint_jaw(p, n):
    bone, tongue, teeth = jaw_parts(p)
    c = mix(flesh_colour(p + (0, 4.4, 0), n), BELLY, ramp(-n[:, 1], 0.1, 0.7))
    c = mix(c, MOUTH, ramp(n[:, 1], 0.45, 0.75) * (np.abs(p[:, 0]) < 0.46))
    c[tongue < bone] = (222, 84, 88)
    c[teeth < np.minimum(bone, tongue) - 0.003] = TOOTH
    return c


# The wing, as it is seen from the front, held up and open. The shoulder is at the origin.
WRIST = np.array((1.45, 1.75, -0.35))
TIPS = [np.array(t) for t in ((3.95, 2.75, -0.55), (4.35, 0.95, -0.2), (3.55, -0.65, 0.1), (2.05, -1.45, 0.05))]
ROOT = np.array((0.15, -1.25, -0.1))


def arm_line(a, b, bow, n=9):
    return curve([a, (a + b) / 2 + bow, b], n)


FINGERS = [arm_line(WRIST, t, np.array(b)) for t, b in zip(TIPS, ((-0.1, 0.42, 0), (0, 0.28, 0), (0.22, 0.1, 0), (0.3, 0, 0)))]


def wing_bones(p):
    d = chain(p, curve([(0, 0, 0), (0.75, 0.75, -0.25), WRIST], 7), np.linspace(0.36, 0.2, 7))
    for f in FINGERS:
        d = melt(d, chain(p, f, np.linspace(0.15, 0.05, len(f))), 0.08)
    return d


def wing_thumb(p):
    return rod(p, WRIST + (0, 0.1, 0.02), WRIST + (-0.28, 0.72, 0.15), 0.14, 0.02)


def wing_cloth():
    """The skin between the fingers, sagging back a little and cut in a bow at its edge."""
    lines = FINGERS + [arm_line(WRIST, ROOT, np.array((-0.35, 0.1, 0)))]
    verts, tris, cols = [], [], []
    nu, nv = 9, 11
    for k in range(len(lines) - 1):
        a, b = curve(lines[k], nv), curve(lines[k + 1], nv)
        base = sum(len(v) for v in verts)
        u, v = np.meshgrid(np.linspace(0, 1, nu), np.linspace(0, 1, nv), indexing='ij')
        reach = v * (1 - 0.24 * np.sin(u * np.pi) * v)
        sample = lambda line: np.stack([np.interp(reach, np.linspace(0, 1, nv), line[:, i]) for i in range(3)], -1)
        q = sample(a) * (1 - u[..., None]) + sample(b) * u[..., None]
        q[..., 2] -= 0.3 * np.sin(u * np.pi) * np.sin(v * np.pi * 0.7)
        q = q.reshape(-1, 3)
        verts.append(q)
        uu, vv = u.ravel(), v.ravel()
        c = mix(SKIN, SKIN_EDGE, 0.2 + 0.8 * ramp(vv, 0.55, 1))
        c = mix(c, (255, 188, 92), np.sin(uu * np.pi) * ramp(1 - vv, 0.1, 0.8) * 0.55)
        c = mix(c, DEEP, ramp(0.1 - np.minimum(uu, 1 - uu), 0, 0.1) * 0.6)
        cols.append(np.clip(c + 9 * noise(q, 0.5)[:, None], 0, 255))
        for i in range(nu - 1):
            for j in range(nv - 1):
                o = base + i * nv + j
                tris += [(o, o + 1, o + nv), (o + 1, o + nv + 1, o + nv)]
    p, t = np.vstack(verts), np.array(tris)
    face = np.cross(p[t[:, 1]] - p[t[:, 0]], p[t[:, 2]] - p[t[:, 0]])
    if face[:, 2].sum() < 0:
        t = t[:, ::-1]
        face = -face
    n = np.zeros_like(p)
    for i in range(3):
        np.add.at(n, t[:, i], face)
    return p, t, n / (np.linalg.norm(n, axis=1)[:, None] + 1e-9), np.vstack(cols)


def solid(f, lo, hi, step, paint, open_to=None):
    p, t = skin(f, lo, hi, step)
    n = slope(f, p)
    c = paint(p, n) * shade(open_to or f, p, n)[:, None]
    print(paint.__name__, len(p), 'points')
    return p, t, n, c


def join(*parts):
    at = np.cumsum([0] + [len(q[0]) for q in parts])
    return (np.vstack([q[0] for q in parts]), np.vstack([q[1] + o for q, o in zip(parts, at)]), *(np.vstack([q[i] for q in parts]) for i in (2, 3)))


def paint_bones(p, n):
    c = mix(BONE, DEEP, 0.5 + 0.5 * noise(p, 0.6))
    c = mix(c, RED, ramp(n[:, 1], 0.2, 1) * 0.7)
    c[wing_thumb(p) < wing_bones(p)] = HORN
    return c


def build():
    whole_wing = lambda p: np.minimum(wing_bones(p), wing_thumb(p))
    wing = join(solid(whole_wing, (-0.6, -2.0, -1.2), (4.8, 3.4, 0.8), 0.075, paint_bones), wing_cloth())
    return {
        'body': solid(body, (-2.7, -0.25, -2.7), (4.6, 5.9, 2.7), 0.1, paint_body),
        'head': solid(head, (-1.9, -0.5, -1.2), (1.9, 3.1, 2.2), 0.07, paint_head),
        'jaw': solid(jaw, (-0.8, -0.5, -0.3), (0.8, 0.55, 2.0), 0.065, paint_jaw),
        'wing': wing,
    }


def pack(parts):
    out = [struct.pack('<I', len(parts))]
    for name, (p, t, n, c) in parts.items():
        assert len(p) < 65536
        bend = ramp(p[:, 1], 2.7, 4.6) if name == 'body' else np.zeros(len(p))
        if name == 'body':
            bend[p[:, 0] > 1.4] = 0
        four = lambda a, last, kind: np.column_stack([a, last]).round().astype(kind).tobytes()
        out += [struct.pack('<II', len(p), t.size), (p * 4096).round().astype('<i2').tobytes(), b'\0' * (len(p) * 6 % 4),
                four(n * 127, np.zeros(len(p)), np.int8), four(c.clip(0, 255), bend * 255, np.uint8),
                t.astype('<u2').tobytes(), b'\0' * (t.size * 2 % 4)]
    raw = b''.join(out)
    Path('src/assets/models/dragon.bin').write_bytes(raw)
    print(len(raw) // 1024, 'KB')


def picture(parts, size):
    """A plain look at it from where the game's eye is: the colours, and where there is anything."""
    tris = []
    place = {'body': [((0, 0, 0), 1)], 'head': [((0, 4.75, 0.1), 1)], 'jaw': [((0, 4.7, 0.2), 1)], 'wing': [((0.75, 3.5, -0.6), 1), ((-0.75, 3.5, -0.6), -1)]}
    a = np.radians(35)
    img, depth = np.full((size, size, 3), (150, 176, 84), float), np.full((size, size), -1e9)
    scale = size / 10.5
    for name, (p, t, n, c) in parts.items():
        for o, side in place[name]:
            q, m = p * (side, 1, 1) + o, n * (side, 1, 1)
            if name == 'jaw':
                q[:, 1] -= 0.3 * (p[:, 2])
            x, y = q[:, 0], q[:, 1] * np.cos(a) - q[:, 2] * np.sin(a)
            z = q[:, 1] * np.sin(a) + q[:, 2] * np.cos(a)
            light = np.clip(0.62 + 0.45 * np.abs(m @ np.array((-0.4, 0.75, 0.5))), 0, 1.15)
            col = np.clip(c * light[:, None], 0, 255)
            sx, sy = size / 2 + x * scale, size * 0.8 - y * scale
            for f in t:
                X, Y = sx[f], sy[f]
                x0, x1, y0, y1 = int(max(X.min(), 0)), int(min(X.max() + 1, size - 1)), int(max(Y.min(), 0)), int(min(Y.max() + 1, size - 1))
                if x1 <= x0 or y1 <= y0:
                    continue
                gx, gy = np.meshgrid(np.arange(x0, x1 + 1), np.arange(y0, y1 + 1))
                area = (X[1] - X[0]) * (Y[2] - Y[0]) - (X[2] - X[0]) * (Y[1] - Y[0])
                if abs(area) < 1e-9:
                    continue
                w1 = ((gx - X[0]) * (Y[2] - Y[0]) - (X[2] - X[0]) * (gy - Y[0])) / area
                w2 = ((X[1] - X[0]) * (gy - Y[0]) - (gx - X[0]) * (Y[1] - Y[0])) / area
                w0 = 1 - w1 - w2
                zz = w0 * z[f[0]] + w1 * z[f[1]] + w2 * z[f[2]]
                hit = (w0 >= -0.01) & (w1 >= -0.01) & (w2 >= -0.01) & (zz > depth[gy, gx])
                img[gy[hit], gx[hit]] = (w0[..., None] * col[f[0]] + w1[..., None] * col[f[1]] + w2[..., None] * col[f[2]])[hit]
                depth[gy[hit], gx[hit]] = zz[hit]
    return img.clip(0, 255).astype(np.uint8), depth > -1e8


def icon(parts, path, size=200):
    """The head alone, with a dark line round it, for the list of the side quests."""
    from PIL import Image, ImageFilter
    img, there = picture({k: parts[k] for k in ('head', 'jaw')}, 2400)
    ys, xs = np.nonzero(there)
    edge = 60
    box = (xs.min() - edge, ys.min() - edge, xs.max() + edge, ys.max() + edge)
    face = Image.fromarray(np.dstack((img, there * np.uint8(255)))).crop(box)
    wide = max(face.size)
    whole = Image.new('RGBA', (wide, wide))
    whole.paste(face, ((wide - face.width) // 2, (wide - face.height) // 2))
    line = Image.new('RGBA', whole.size, (42, 14, 7, 255))
    line.putalpha(whole.getchannel('A').filter(ImageFilter.MaxFilter(35)).filter(ImageFilter.GaussianBlur(3)))
    line.alpha_composite(whole)
    line.resize((size, size), Image.LANCZOS).save(path, quality=88)


if __name__ == '__main__':
    made = build()
    pack(made)
    icon(made, 'src/assets/art/side-dragon.webp')
    if len(sys.argv) > 1:
        from PIL import Image
        Image.fromarray(picture(made, 900)[0]).save(sys.argv[1])
