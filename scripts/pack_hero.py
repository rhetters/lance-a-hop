# Packs a hero model into the small file the game loads.
# Run from the repo root: python scripts/pack_hero.py lance   (needs Pillow and numpy)
# In:  art/models/<name>.glb, uncompressed, facing +X.   Out: src/models/<name>.bin and .webp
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


def pack(name):
    pos, nor, uv, idx, img = read(f'art/models/{name}.glb')
    s = HEIGHT / np.ptp(pos[:, 1])
    pos = (pos - [0, pos[:, 1].min(), 0]) * s
    feet = pos[pos[:, 1] < 0.08]
    pos -= [(feet[:, 0].min() + feet[:, 0].max()) / 2, 0, (feet[:, 2].min() + feet[:, 2].max()) / 2]

    px = np.asarray(img).astype(int)
    h, w = px.shape[:2]
    c = px[np.clip((uv[:, 1] % 1 * h).astype(int), 0, h - 1), np.clip((uv[:, 0] % 1 * w).astype(int), 0, w - 1)]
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

    # Cloth that was sculpted joined to an arm is cut free there, or it would be dragged along.
    w = np.stack([plume, cape, arm, hand, limb, wrist], 1).astype(float)
    tri = idx.reshape(-1, 3).astype(np.int64)
    cloth = ~metal & (hand == 0) & (y < 0.42) & (y > 0.15)
    pulled = (np.ptp(w[tri][:, :, 2], 1) > 0.35) | ((np.ptp(w[tri][:, :, 4], 1) > 0.35) & cloth[tri].any(1))
    at, n = tri[pulled].ravel(), len(pos)
    still = w[at].reshape(-1, 3, 6).copy()
    still[:, :, 2:] = still[:, :, 2:].min(1, keepdims=True)
    tri[pulled] = np.arange(n, n + len(at)).reshape(-1, 3)
    pos, nor, uv, c = (np.concatenate([v, v[at]]) for v in (pos, nor, uv, c))
    w = np.concatenate([w, still.reshape(-1, 6)])

    n = len(pos)
    q = (np.clip(w, 0, 1) * 255).round().astype(np.uint8)
    limbs = np.concatenate([q[:, 4:], np.zeros((n, 2), np.uint8)], 1)
    norm = np.concatenate([(nor * 127).round().astype(np.int8), np.zeros((n, 1), np.int8)], 1)
    assert n < 65536
    out = struct.pack('<II', n, tri.size) + pos.astype('<f4').tobytes() + norm.tobytes() + q[:, :4].tobytes() + limbs.tobytes() + uv.astype('<f4').tobytes() + tri.astype('<u2').tobytes()
    Path(f'src/models/{name}.bin').write_bytes(out)
    img.resize((1024, 1024), Image.LANCZOS).save(f'src/models/{name}.webp', quality=86, method=5)
    print(name, n, 'points', len(tri), 'faces', int(pulled.sum()), 'cut free', len(out) // 1024, 'KB')
    return pos, c, w, tri


if __name__ == '__main__':
    for hero in sys.argv[1:]:
        pack(hero)
