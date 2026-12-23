# Packs a hero model into the small file the game loads.
# Run from the repo root: python scripts/pack_hero.py lance   (needs Pillow and numpy)
# In:  art/models/<name>.glb, uncompressed, facing +X.   Out: src/models/<name>.bin and .webp
#
# The figure is stood on the ground and scaled to HEIGHT. Every point also
# gets four weights (plume, cape, left arm, forearm), so the game can move those parts
# without a skeleton.
import io, json, struct, sys
from pathlib import Path
import numpy as np
from PIL import Image

HEIGHT = 1.02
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

    n = len(pos)
    q = lambda v: (np.clip(v, 0, 1) * 255).round().astype(np.uint8)
    soft = np.stack([q(plume), q(cape), q(arm), q(hand)], 1)
    norm = np.concatenate([(nor * 127).round().astype(np.int8), np.zeros((n, 1), np.int8)], 1)
    assert n < 65536
    out = struct.pack('<II', n, len(idx)) + pos.astype('<f4').tobytes() + norm.tobytes() + soft.tobytes() + uv.astype('<f4').tobytes() + idx.astype('<u2').tobytes()
    Path(f'src/models/{name}.bin').write_bytes(out)
    img.resize((1024, 1024), Image.LANCZOS).save(f'src/models/{name}.webp', quality=86, method=5)
    print(name, n, 'points', len(idx) // 3, 'faces', len(out) // 1024, 'KB, x', pos[:, 0].min().round(2), pos[:, 0].max().round(2), 'z', pos[:, 2].min().round(2), pos[:, 2].max().round(2))
    # A tear shows up as one edge whose two ends move very differently.
    tri = idx.reshape(-1, 3)
    print('  largest weight step on an edge: arm', np.ptp(arm[tri], 1).max().round(2), 'over', int((np.ptp(arm[tri], 1) > 0.5).sum()), 'faces, hand', np.ptp(hand[tri], 1).max().round(2))
    return pos, c, plume, cape, arm, hand, tri


if __name__ == '__main__':
    for hero in sys.argv[1:]:
        pack(hero)
