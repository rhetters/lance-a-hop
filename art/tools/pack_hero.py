# Packs a hero model into the small file the game loads.
# Run from the repo root: python art/tools/pack_hero.py lance   (needs Pillow and numpy)
# In:  art/models/<name>.glb, uncompressed, facing +X.   Out: src/assets/models/<name>.bin and .webp
#
# The figure is stood on the ground and scaled to HEIGHT. Every point also
# gets six weights (plume, cape, left arm, forearm, whole lance arm, wrist), so the game can
# move those parts without a skeleton.
import io, json, struct, sys
from pathlib import Path
import numpy as np
from PIL import Image

HEIGHT = 1.02
SHOULDER = np.array([0.012, 0.375, 0.17])
ELBOW = np.array([0.05, 0.325, 0.235])
FOREARM = np.array([0.808, 0.0, 0.589])

# Where the other heroes' arms are. `arm`: shoulder, elbow and fist on the weapon side, then how
# thick the forearm is and how far out it starts. `left`: shoulder and hand of the free arm, its
# thickness, and where the body ends. `crest`: root and strength of whatever blows about on top.
# `glove` and `upper`: clean colours for the forearm and the bit of arm above it, which the
# sculpt left smudged. `cuff`: a band where the forearm begins.
RIGS = {
    'galahop': dict(arm=[(0.03, 0.355, 0.2), (0.08, 0.27, 0.265), (0.245, 0.235, 0.3)], thick=0.062, out=0.2, trim=0.36,
                    left=[(-0.02, 0.36, -0.17), (-0.03, 0.12, -0.215), 0.075, -0.15], crest=(-0.05, 0.84, 1),
                    glove=(98, 116, 112), upper=(66, 92, 80), cuff=(150, 158, 160)),
    'percivault': dict(arm=[(-0.05, 0.39, 0.2), (-0.05, 0.29, 0.25), (-0.05, 0.17, 0.3)], thick=0.085, out=0.19,
                       left=[(-0.05, 0.37, -0.22), (-0.05, 0.15, -0.285), 0.085, -0.18]),
    'bounceivere': dict(arm=[(0.02, 0.36, 0.21), (0.06, 0.27, 0.285), (0.24, 0.24, 0.335)], thick=0.062, out=0.215, trim=0.33,
                        left=[(-0.02, 0.34, -0.2), (-0.02, 0.13, -0.24), 0.075, -0.165], crest=(-0.03, 0.87, 1),
                        glove=(74, 100, 152), upper=(46, 76, 140), cuff=(214, 162, 62)),
    'guinevault': dict(arm=[(0.05, 0.415, 0.18), (0.12, 0.395, 0.245), (0.265, 0.375, 0.34)], thick=0.065, out=0.17,
                       left=[(0.07, 0.41, -0.2), (0.13, 0.28, -0.205), 0.085, -0.155], cape=1, hair=0.4, tail=(0.54, 0.26)),
    'uther': dict(arm=[(0.0, 0.365, 0.2), (0.055, 0.29, 0.25), (0.185, 0.275, 0.32)], thick=0.062, out=0.185, trim=0.345,
                  left=[(0.0, 0.36, -0.2), (0.0, 0.14, -0.245), 0.085, -0.17],
                  glove=(66, 138, 88), upper=(34, 92, 62), cuff=(206, 170, 62)),
    'lady': dict(arm=[(0.03, 0.43, 0.15), (0.09, 0.4, 0.215), (0.185, 0.42, 0.305)], thick=0.07, out=0.165, sleeve=0.24,
                 left=[(0.04, 0.42, -0.15), (0.1, 0.3, -0.28), 0.17, -0.175], hair=0.3),
    'merlin': dict(arm=[(0.02, 0.4, 0.16), (0.075, 0.36, 0.22), (0.17, 0.335, 0.32)], thick=0.075, out=0.175, sleeve=0.18,
                   left=[(0.0, 0.4, -0.16), (0.05, 0.17, -0.225), 0.09, -0.165], crest=(0.02, 0.86, 0.45)),
    'arthur': dict(arm=[(0.03, 0.4, 0.2), (0.09, 0.32, 0.265), (0.26, 0.305, 0.325)], thick=0.07, out=0.19,
                   left=[(0.12, 0.35, -0.23), (0.145, 0.15, -0.25), 0.1, -0.18], cape=1,
                   glove=(128, 131, 136), upper=(84, 86, 92), cuff=(220, 160, 58)),
}
TYPES = {5121: np.uint8, 5123: np.uint16, 5125: np.uint32, 5126: np.float32}
WIDTH = {'SCALAR': 1, 'VEC2': 2, 'VEC3': 3, 'VEC4': 4}


def read(path):
    raw = Path(path).read_bytes()
    n = struct.unpack('<I', raw[12:16])[0]
    doc = json.loads(raw[20:20 + n])
    blob = raw[28 + n:]

    def view(i):
        v = doc['bufferViews'][i]
        o = v.get('byteOffset', 0)
        return blob[o:o + v['byteLength']], v.get('byteStride')

    def accessor(i):
        a = doc['accessors'][i]
        data, stride = view(a['bufferView'])
        kind, w = TYPES[a['componentType']], WIDTH[a['type']]
        size = np.dtype(kind).itemsize * w
        stride = stride or size
        rows = np.frombuffer(data, np.uint8, offset=a.get('byteOffset', 0))
        rows = np.stack([rows[k * stride:k * stride + size] for k in range(a['count'])])
        return rows.copy().view(kind).reshape(a['count'], w)

    prims = [p for m in doc['meshes'] for p in m['primitives']]
    assert len(prims) == 1, 'expected one mesh'
    p = prims[0]
    get = lambda k: accessor(p['attributes'][k]).astype(np.float64)
    img = Image.open(io.BytesIO(view(doc['images'][0]['bufferView'])[0])).convert('RGB')
    return get('POSITION'), get('NORMAL'), get('TEXCOORD_0'), accessor(p['indices']).ravel(), img


def ramp(v, a, b):
    t = np.clip((v - a) / (b - a), 0, 1)
    return t * t * (3 - 2 * t)


def from_line(p, a, b):
    """How far along the line from a to b each point is (0 to 1), and how far off it."""
    a, b = np.array(a), np.array(b)
    t = np.clip((p - a) @ (b - a) / ((b - a) @ (b - a)), 0, 1)
    near = a + t[:, None] * (b - a)
    return t, near, np.linalg.norm(p - near, axis=1)


def rig(name, pos, c):
    r = RIGS[name]
    shoulder, elbow, fist = (np.array(v) for v in r['arm'])
    if 'trim' in r:
        # The drawings disagree on where this hand is, so the sculpt grew a second fist.
        # Anything standing proud of the arm is drawn in to its surface.
        _, n1, d1 = from_line(pos, shoulder, elbow)
        _, n2, d2 = from_line(pos, elbow, fist)
        near, d = np.where((d1 < d2)[:, None], n1, n2), np.minimum(d1, d2)
        out = (pos[:, 2] > r['out'] + 0.03) & (pos[:, 1] < r['trim']) & (pos[:, 1] > 0.15) & (d > r['thick'])
        pos[out] = near[out] + (pos[out] - near[out]) * (r['thick'] / d[out])[:, None]
    x, y, z = pos.T
    zero = np.zeros(len(pos))

    plume = zero
    if 'crest' in r:
        rx, ry, k = r['crest']
        plume = k * ramp(np.hypot(x - rx, y - ry), 0.03, 0.36) * ((y > ry) | ((x < -0.2) & (y > ry - 0.16)))
    cape = zero
    if 'cape' in r:
        cape = ramp(-x, 0.09, 0.2) * ramp(0.38 - y, 0, 0.3)
    if 'hair' in r:
        brown = (c[:, 0] - c[:, 2] > 40) & (x < -0.06) & (y > 0.24) & (y < 0.68)
        cape = np.where(brown, r['hair'] * ramp(0.68 - y, 0, 0.36) * ramp(-x, 0.06, 0.2), cape)

    arm = zero
    if 'left' in r:
        s, h, thick, edge = r['left']
        t, _, d = from_line(pos, s, h)
        arm = ramp(s[1] + 0.01 - y, 0, 0.07) * (d < thick) * (z < edge)

    ahead = (fist - elbow) / np.linalg.norm(fist - elbow)
    along = (pos - elbow) @ ahead
    _, _, d = from_line(pos, elbow, fist + ahead * 0.06)
    hand = ramp(along, -0.022, 0.03) * (z > r['out']) * (d < r['thick'] + 0.03)
    if 'sleeve' in r:
        # A wide sleeve hangs from the forearm and follows it less the lower it hangs.
        t = np.clip(along / np.linalg.norm(fist - elbow), 0, 1)
        below = elbow[1] + (fist[1] - elbow[1]) * t - y
        hangs = (below > 0) & (below < r['sleeve']) & (z > r['out'] + 0.1 * np.clip(0.3 - y, 0, 1)) & (x > elbow[0] - 0.07) & (x < fist[0] + 0.05)
        hand = np.maximum(hand, hangs * ramp(along, -0.07, 0.03) * (1 - 0.55 * ramp(below, 0.05, r['sleeve'])))
    down = (elbow - shoulder) / np.linalg.norm(elbow - shoulder)
    reach = (pos - shoulder) @ down
    side = np.linalg.norm(pos - shoulder - reach[:, None] * down, axis=1)
    near = (side < 0.1) & (z > r['out'] - 0.02) & (reach < 0.2)
    plate = near & (y > shoulder[1] - 0.045) & (hand == 0)
    limb = np.where(hand > 0, np.where(hand > 0.99, 1, np.maximum(hand, 0.5 if 'sleeve' in r else 1)), np.where(plate, 0.3 * ramp(z, r['out'] - 0.02, r['out'] + 0.03), ramp(reach, -0.02, 0.03) * near))
    wrist = ramp(along, 0.42 * np.linalg.norm(fist - elbow), 0.75 * np.linalg.norm(fist - elbow)) * (hand > 0.99)
    return plume, cape, arm, hand, limb, wrist, zero < 1


def spread(size, uv, tri, faces, value):
    """Lays the chosen faces out on the texture, with `value` blended across each of them."""
    w, h = size
    out = np.full((h, w), np.nan)
    for f in tri[faces]:
        q = uv[f] * [w, h] - 0.5
        lo = np.maximum(np.floor(q.min(0)).astype(int) - 1, 0)
        hi = np.minimum(np.ceil(q.max(0)).astype(int) + 2, [w, h])
        (ax, ay), (bx, by), (cx, cy) = q
        area = (by - cy) * (ax - cx) + (cx - bx) * (ay - cy)
        if abs(area) < 1e-9:
            continue
        gx, gy = np.meshgrid(np.arange(lo[0], hi[0]), np.arange(lo[1], hi[1]))
        i = ((by - cy) * (gx - cx) + (cx - bx) * (gy - cy)) / area
        j = ((cy - ay) * (gx - cx) + (ax - cx) * (gy - cy)) / area
        # A little past the edge as well, so no seam shows.
        slack = 0.8 * max(np.ptp(q[:, 0]), np.ptp(q[:, 1])) / abs(area)
        inside = np.minimum(np.minimum(i, j), 1 - i - j) > -slack
        v = i * value[f[0]] + j * value[f[1]] + (1 - i - j) * value[f[2]]
        out[gy[inside], gx[inside]] = v[inside]
    return out


def repaint(img, where, shade):
    """One clean colour over the marked texels, keeping a little of the painted light and dark."""
    px = np.asarray(img).astype(float)
    if where.any():
        light = px[where].mean(1)
        px[where] = np.array(shade) * np.clip(1 + 0.25 * (light - light.mean()) / (light.mean() + 1), 0.85, 1.15)[:, None]
    return Image.fromarray(px.clip(0, 255).astype(np.uint8))


def touch_up(name, img, pos, nor, uv, c, tri, hand, limb):
    r = RIGS[name]
    at, up, col = pos[tri].mean(1), nor[tri].mean(1)[:, 1], c[tri].mean(1)
    lay = lambda faces, value=pos[:, 0]: spread(img.size, uv, tri, faces, value)
    if 'glove' in r:
        shoulder, elbow, fist = (np.array(v) for v in r['arm'])
        along = (pos - elbow) @ ((fist - elbow) / np.linalg.norm(fist - elbow))
        fore = hand[tri].max(1) > 0.3
        above = (limb[tri].min(1) > 0.35) & ~fore & (at[:, 1] < shoulder[1] - 0.03)
        far = lay(fore | above, along)
        img = repaint(img, far < 0.008, r['upper'])
        img = repaint(img, (far >= 0.008) & (far < 0.036), r['cuff'])
        img = repaint(img, far >= 0.036, r['glove'])
    if name == 'arthur':
        inside = (up > 0.6) & (at[:, 1] > 0.76) & (np.hypot(at[:, 0] - 0.02, at[:, 2]) < 0.17)
        img = repaint(img, np.isfinite(lay(inside)), (92, 95, 102))
    if name == 'merlin':
        fleck = (at[:, 1] > 0.6) & (at[:, 1] < 0.8) & (at[:, 0] > 0.17) & (col[:, 0] > col[:, 2] - 15) & (col.mean(1) < 120)
        img = repaint(img, np.isfinite(lay(fleck)), (62, 84, 176))
    if name == 'lady':
        px = np.asarray(img).astype(int)
        skirt = np.isfinite(lay((at[:, 1] < 0.37) & (at[:, 1] > 0.06)))
        light = px.mean(2)
        # Only the greys are lifted, and gently, so the folds stay.
        grey = skirt & (np.ptp(px, axis=2) < 46) & (light < 222)
        out = px.astype(float)
        out[grey] += (196 + light[grey] * (26 / 222) - light[grey])[:, None]
        img = Image.fromarray(out.clip(0, 255).astype(np.uint8))
    return img


def soften(w, pos, tri, rounds=5):
    """Shares each point's weights with its neighbours, so no edge has a sudden step."""
    _, one = np.unique(pos.round(5), axis=0, return_inverse=True)
    one = one.ravel()
    e = one[np.concatenate([tri[:, [0, 1]], tri[:, [1, 2]], tri[:, [2, 0]]])]
    e = np.concatenate([e, e[:, ::-1]])
    n = one.max() + 1
    v = np.zeros((n, w.shape[1]))
    v[one] = w
    count = np.bincount(e[:, 0], minlength=n)[:, None] + 1e-9
    for _ in range(rounds):
        near = np.stack([np.bincount(e[:, 0], v[e[:, 1], k], n) for k in range(w.shape[1])], 1) / count
        v = 0.4 * v + 0.6 * near
    return v[one]


def rig_lance(pos, c):
    x, y, z = pos.T
    helm = HEIGHT * 0.79
    plume = ramp(np.hypot(x, y - helm), 0.03, 0.36) * (y > helm)
    # The tail of the plume hangs behind the helmet, lower than its root.
    behind = (y > helm * 0.86) & (x < -0.2) & (c[:, 0] - c[:, 1] > 40)
    plume = np.maximum(plume, behind * ramp(-x, 0.0, 0.36))
    red = c[:, 0] - c[:, 1] > 30
    cape = ramp(-x, 0.09, 0.2) * ramp(HEIGHT * 0.37 - y, 0, HEIGHT * 0.3) * red * (y < HEIGHT * 0.4)

    # Bare metal only, so the cape behind the arm and the tunic beside it stay put.
    metal = c[:, 0] - c[:, 1] < 34
    arm = ramp(0.385 - y, 0, 0.07) * metal * (z < -0.1) * (y > 0.13) * (x > -0.04)
    # Everything past the elbow, measured along the forearm, moves as one stiff piece.
    along = (pos - ELBOW) @ FOREARM
    off = np.linalg.norm(pos - ELBOW - along[:, None] * FOREARM, axis=1)
    hand = ramp(along, -0.022, 0.03) * (z > 0.17) * (off < 0.085) * (y < 0.398)

    # The whole lance arm hangs from the shoulder. The plate on top follows only part of the way.
    down = (ELBOW - SHOULDER) / np.linalg.norm(ELBOW - SHOULDER)
    reach = (pos - SHOULDER) @ down
    side = np.linalg.norm(pos - SHOULDER - reach[:, None] * down, axis=1)
    near = (side < 0.095) & (z > 0.14) & (y > 0.24) & (y < 0.42) & (metal | (along > -0.06))
    plate = near & (y > 0.335) & (x < 0.035)
    limb = np.where(hand > 0, 1, np.where(plate, 0.35, ramp(reach, -0.02, 0.03) * near))
    wrist = ramp(along, 0.07, 0.125) * hand

    cloth = ~metal & (hand == 0) & (y < 0.42) & (y > 0.15)
    return plume, cape, arm, hand, limb, wrist, cloth


def pack(name):
    pos, nor, uv, idx, img = read(f'art/models/{name}.glb')
    s = HEIGHT / np.ptp(pos[:, 1])
    pos = (pos - [0, pos[:, 1].min(), 0]) * s
    feet = pos[pos[:, 1] < 0.08]
    pos -= [(feet[:, 0].min() + feet[:, 0].max()) / 2, 0, (feet[:, 2].min() + feet[:, 2].max()) / 2]

    px = np.asarray(img).astype(int)
    h, w = px.shape[:2]
    c = px[np.clip((uv[:, 1] % 1 * h).astype(int), 0, h - 1), np.clip((uv[:, 0] % 1 * w).astype(int), 0, w - 1)]
    *w, cloth = rig_lance(pos, c) if name == 'lance' else rig(name, pos, c)

    # Cloth that was sculpted joined to an arm is cut free there, or it would be dragged along.
    w = np.stack(w, 1).astype(float)
    tri = idx.reshape(-1, 3).astype(np.int64)
    pulled = (np.ptp(w[tri][:, :, 2], 1) > 0.35) | ((np.ptp(w[tri][:, :, 4], 1) > 0.35) & cloth[tri].any(1))
    if name != 'lance':
        img = touch_up(name, img, pos, nor, uv, c, tri, w[:, 3], w[:, 4])
        w = np.concatenate([w[:, :2], soften(w[:, 2:], pos, tri)], 1)
        pulled[:] = False
    at, n = tri[pulled].ravel(), len(pos)
    still = w[at].reshape(-1, 3, 6).copy()
    still[:, :, 2:] = still[:, :, 2:].min(1, keepdims=True)
    tri[pulled] = np.arange(n, n + len(at)).reshape(-1, 3)
    pos, nor, uv, c = (np.concatenate([v, v[at]]) for v in (pos, nor, uv, c))
    w = np.concatenate([w, still.reshape(-1, 6)])

    n = len(pos)
    q = (np.clip(w, 0, 1) * 255).round().astype(np.uint8)
    tail = np.zeros(n)
    if 'tail' in RIGS.get(name, {}):
        # A plait: 0 at its root, 1 at its end.
        top, length = RIGS[name]['tail']
        x, y, z = pos.T
        tail = np.clip((top - y) / length, 0, 1) * (x < -0.09) * (abs(z) < 0.1) * (c[:, 0] > c[:, 2] + 12)
    limbs = np.concatenate([q[:, 4:], (tail * 255).round().astype(np.uint8)[:, None], np.zeros((n, 1), np.uint8)], 1)
    norm = np.concatenate([(nor * 127).round().astype(np.int8), np.zeros((n, 1), np.int8)], 1)
    assert n < 65536
    out = struct.pack('<II', n, tri.size) + pos.astype('<f4').tobytes() + norm.tobytes() + q[:, :4].tobytes() + limbs.tobytes() + uv.astype('<f4').tobytes() + tri.astype('<u2').tobytes()
    Path(f'src/assets/models/{name}.bin').write_bytes(out)
    img.resize((1024, 1024), Image.LANCZOS).save(f'src/assets/models/{name}.webp', quality=86, method=5)
    print(name, n, 'points', len(tri), 'faces', int(pulled.sum()), 'cut free', len(out) // 1024, 'KB')
    return pos, c, w, tri


if __name__ == '__main__':
    for hero in sys.argv[1:]:
        pack(hero)
