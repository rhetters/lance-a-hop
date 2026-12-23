# Cuts the shipped pictures in src/art out of the owner's paintings in art/source.
# Run from the repo root: python scripts/prepare_art.py   (needs Pillow and numpy)
from pathlib import Path
import numpy as np
from PIL import Image, ImageDraw, ImageFilter

SRC = Path('art/source')
OUT = Path('src/art')
OUT.mkdir(parents=True, exist_ok=True)


def load(name):
    return Image.open(SRC / name).convert('RGBA')


def save(img, name, quality=88):
    img.save(OUT / f'{name}.webp', quality=quality, method=4)


def grow(mask, n=1):
    m = mask.copy()
    for _ in range(n):
        p = np.pad(m, 1)
        m = p[1:-1, 1:-1] | p[:-2, 1:-1] | p[2:, 1:-1] | p[1:-1, :-2] | p[1:-1, 2:]
    return m


def flood(cand, seed=None):
    """Part of cand that is connected to the picture's edge, or to seed."""
    if seed is None:
        seed = np.zeros_like(cand)
        seed[0], seed[-1], seed[:, 0], seed[:, -1] = True, True, True, True
    cur = seed & cand
    while True:
        nxt = cur
        for _ in range(8):
            nxt = grow(nxt) & cand
        if (nxt == cur).all():
            return cur
        cur = nxt


def biggest(mask):
    """Largest connected piece, found from a few seeds near the middle."""
    best = mask & False
    ys, xs = np.where(mask)
    left = mask.copy()
    for _ in range(12):
        ys, xs = np.where(left)
        if len(ys) <= best.sum():
            break
        i = np.argmin((ys - mask.shape[0] / 2) ** 2 + (xs - mask.shape[1] / 2) ** 2)
        seed = mask & False
        seed[ys[i], xs[i]] = True
        piece = flood(left, seed)
        left &= ~piece
        if piece.sum() > best.sum():
            best = piece
    return best


def cut(img, background, soft=0.7, trim=True, erode=1, one=False):
    a = np.asarray(img).astype(int)
    solid = ~flood(background(a[..., 0], a[..., 1], a[..., 2]))
    solid = ~grow(~solid, erode)
    # Drop specks: keep only what survives a small erosion, grown back.
    core = grow(~grow(~solid, 2), 4) & solid
    if one:
        core = biggest(core)
    alpha = Image.fromarray((core * 255).astype('uint8')).filter(ImageFilter.GaussianBlur(soft))
    out = img.copy()
    out.putalpha(alpha)
    return out.crop(out.getchannel('A').point(lambda v: 255 if v > 20 else 0).getbbox()) if trim else out


def heal(img, mask, rounds=350):
    """Fills mask by spreading in the colours around it. Good on smooth paint."""
    a = np.asarray(img.convert('RGB')).astype(float)
    ys, xs = np.where(mask)
    y0, y1, x0, x1 = max(0, ys.min() - 2), ys.max() + 3, max(0, xs.min() - 2), xs.max() + 3
    r, m = a[y0:y1, x0:x1].copy(), mask[y0:y1, x0:x1]
    r[m] = r[~m].mean(0)
    for _ in range(rounds):
        p = np.pad(r, ((1, 1), (1, 1), (0, 0)), 'edge')
        r[m] = ((p[:-2, 1:-1] + p[2:, 1:-1] + p[1:-1, :-2] + p[1:-1, 2:]) / 4)[m]
    a[y0:y1, x0:x1] = r
    out = Image.fromarray(a.clip(0, 255).astype('uint8')).convert('RGBA')
    out.putalpha(img.getchannel('A'))
    return out


def lum(a):
    return a[..., 0] * 0.3 + a[..., 1] * 0.59 + a[..., 2] * 0.11


def wipe(img, box, test, pad=3):
    """Removes lettering inside box, where test picks the letter pixels."""
    a = np.asarray(img).astype(int)
    m = np.zeros(a.shape[:2], bool)
    x0, y0, x1, y1 = box
    m[y0:y1, x0:x1] = test(a[y0:y1, x0:x1])
    return heal(img, grow(m, pad))


def stretch(img, x):
    """Three-slice source: left cap up to x, its mirror on the right, plain middle."""
    left = img.crop((0, 0, x, img.height))
    mid = img.crop((x - 2, 0, x, img.height)).resize((40, img.height))
    out = Image.new('RGBA', (x * 2 + 40, img.height))
    out.paste(left, (0, 0))
    out.paste(mid, (x, 0))
    out.paste(left.transpose(Image.FLIP_LEFT_RIGHT), (x + 40, 0))
    return out


def fit(img, size):
    out = img.copy()
    out.thumbnail((size, size), Image.LANCZOS)
    return out


def rg(r, g, b):
    return r - g


# ---------------------------------------------------------------- menu
def menu():
    bg = Image.open(SRC / 'menu-background.jpg').convert('RGB')
    bg.save(OUT / 'menu-bg.webp', quality=84, method=4)
    mock = load('menu-mock.jpg')
    a = np.asarray(mock).astype(float)

    # Stumps. The knight's stump gets a clean top borrowed from the left stump.
    x0, y0, x1, y1 = 150, 1340, 1100, 1575
    stage = (150, 1350, 1100, 1575)
    left = (364, 1637 - 300, 151, 81.5)
    mid = (618, 1451 - 300, 172, 79)
    canvas = mock.copy()
    half_w, half_h = int(left[2] * 1.1), int(left[3] * 1.1)
    patch = mock.crop((left[0] - half_w, left[1] - half_h, left[0] + half_w, left[1] + half_h))
    w2, h2 = int(half_w * 2 * mid[2] / left[2]), int(half_h * 2 * mid[3] / left[3])
    patch = patch.resize((w2, h2), Image.LANCZOS)
    yy, xx = np.mgrid[0:h2, 0:w2]
    rr = np.hypot((xx - w2 / 2) / (w2 / 2), (yy - h2 / 2) / (h2 / 2)) * 1.1
    limit = np.where((yy < h2 * 0.35) & (abs(xx - w2 / 2) < w2 * 0.3), 1.07, 0.985)
    pm = Image.fromarray(((rr < limit) * 255).astype('uint8')).filter(ImageFilter.GaussianBlur(1.5))
    canvas.paste(patch, (int(mid[0] - w2 / 2), int(mid[1] - h2 / 2)), pm)

    H, W = a.shape[:2]
    yy, xx = np.mgrid[0:H, 0:W]
    top = np.hypot((xx - mid[0]) / 195, (yy - 1155) / 90) < 1
    body = (abs(xx - mid[0]) < 194) & (yy > 1155) & (yy < 1330)
    hard = Image.fromarray(((top | body) * 255).astype('uint8')).filter(ImageFilter.GaussianBlur(1))
    soft = np.zeros((H, W), bool)
    for cx, cy, rx, ry, drop in ((364, 1337, 190, 96, 130), (880, 1307, 200, 96, 140), (618, 1290, 235, 60, 100)):
        soft |= np.hypot((xx - cx) / rx, (yy - cy) / ry) < 1
        soft |= np.hypot((xx - cx) / rx, (yy - cy - drop) / ry) < 1
        soft |= (abs(xx - cx) < rx) & (yy > cy) & (yy < cy + drop)
    soft = Image.fromarray((soft * 255).astype('uint8')).filter(ImageFilter.GaussianBlur(14))
    alpha = np.maximum(np.asarray(hard), np.asarray(soft))
    canvas.putalpha(Image.fromarray(alpha))
    box = canvas.getchannel('A').point(lambda v: 255 if v > 4 else 0).getbbox()
    print('stumps box', box, 'hero foot centre', (mid[0], mid[1]))
    save(canvas.crop(box), 'stumps')

    # The painted Sir Lance-a-Hop, with plume and pennon apart so the wind can move them.
    kb = (405, 600, 850, 1185)
    knight = cut(mock.crop(kb), lambda r, g, b: (r * 0.3 + g * 0.59 + b * 0.11 > 112) & (r - g < 60) & (g - b > 26), trim=False, one=True)
    k = np.asarray(knight).copy()
    r, g, b = (k[..., i].astype(int) for i in range(3))
    yy, xx = np.mgrid[0:k.shape[0], 0:k.shape[1]]
    red = (r - b > 45) & (k[..., 3] > 0)
    for name, (bx0, by0, bx1, by1) in {'plume': (20, 85, 192, 212), 'pennon': (252, 64, 375, 150)}.items():
        zone = (xx >= bx0) & (xx < bx1) & (yy >= by0) & (yy < by1)
        zone &= ~((name == 'plume') & (xx > 115) & (yy > 178))
        m = grow(red & zone, 2) & zone & (k[..., 3] > 0)
        part = k.copy()
        part[..., 3] = np.where(m, k[..., 3], 0)
        save(Image.fromarray(part).crop((bx0, by0, bx1, by1)), f'lance-{name}')
        k[..., 3] = np.where(m, 0, k[..., 3])
    save(Image.fromarray(k), 'lance-body')

    flag = cut(mock.crop((960, 625, 1185, 985)), lambda r, g, b: g >= r - 8, trim=False, one=True)
    f = np.asarray(flag).copy()
    cloth = f.copy()
    cloth[:, :82, 3] = 0
    f[:, 82:, 3] = 0
    f[..., 3][f[..., 1].astype(int) >= f[..., 0].astype(int) - 2] = 0
    save(Image.fromarray(f).crop((0, 0, 90, 360)), 'pole')
    save(Image.fromarray(cloth).crop((82, 20, 222, 135)), 'pole-flag')

    save(fit(load('people-badge.webp').crop(load('people-badge.webp').getbbox()), 420), 'badge-people')
    save(fit(load('village-badge.webp').crop(load('village-badge.webp').getbbox()), 420), 'badge-village')

    quest = mock.crop((386, 1767, 854, 1963))
    save(cut(stretch(quest, 56), lambda r, g, b: g > r + 4), 'btn-quest')
    save(cut(stretch(mock.crop((31, 1821, 357, 1959)), 49), lambda r, g, b: g > r + 9), 'btn-plank')
    ribbon = mock.crop((318, 38, 921, 148))
    ribbon = wipe(ribbon, (70, 24, 532, 60), lambda p: lum(p) < 175, 3)
    ribbon = wipe(ribbon, (440, 50, 532, 70), lambda p: lum(p) < 175, 3)
    save(cut(ribbon, lambda r, g, b: r * 0.3 + g * 0.59 + b * 0.11 > 186, one=True), 'ribbon-greet')


# ---------------------------------------------------------------- people
ROWS = {
    'lance': (170, 366), 'galahop': (378, 566), 'percivault': (580, 768), 'bounceivere': (782, 970), 'guinevault': (980, 1168),
    'uther': (1182, 1370), 'lady': (1382, 1572), 'merlin': (1585, 1772), 'arthur': (1784, 1974),
}


def heroes():
    sheet = load('turnaround.jpg')
    for name, (t, b) in ROWS.items():
        big = sheet.crop((596, t, 836, b)).resize((480, (b - t) * 2), Image.LANCZOS)
        # Arthur's blade is painted inside a glow, so its outline is given by hand.
        blade = Image.new('L', big.size, 0)
        ImageDraw.Draw(blade).polygon([(339, 15), (348, 60), (334, 160), (323, 224), (283, 218), (313, 50)], fill=255)
        light, tint = (205, 78) if name == 'arthur' else (178, 26)
        img = cut(big, lambda r, g, b: (r * 0.3 + g * 0.59 + b * 0.11 > light) & (np.maximum(np.maximum(r, g), b) - np.minimum(np.minimum(r, g), b) < tint), soft=0.9, erode=2, trim=False)
        # Paper showing between an arm and a weapon is background too.
        p = np.asarray(img).copy()
        paper = np.abs(p[..., :3].astype(int) - (242, 241, 236)).max(-1) < 14
        xx = np.arange(p.shape[1])[None, :] / p.shape[1]
        paper &= (xx > (0.5 if name == 'merlin' else 0.6)) | (xx < 0.2)
        if name != 'lady':
            p[..., 3][grow(~grow(~paper, 2), 4) & (p[..., :3].min(-1) > 150)] = 0
        if name == 'arthur':
            p[:212, 272:, 3] = np.asarray(blade.filter(ImageFilter.GaussianBlur(0.8)))[:212, 272:]
            p[:212, 272:, :3] = np.asarray(big)[:212, 272:, :3]
        img = Image.fromarray(p)
        save(img.crop(img.getchannel('A').point(lambda v: 255 if v > 20 else 0).getbbox()), f'hero-{name}')


# ---------------------------------------------------------------- shared frame
def frame():
    v = load('village-mock.jpg')
    p = load('people-mock.jpg')
    play = load('play-mock.jpg')

    # Page frame: the clean left half of the Camelot panel, mirrored.
    y0, h = 864, 1136
    f = np.asarray(v.crop((0, y0, 300, y0 + h))).copy()
    navy = f[338:342, 60:200].mean((0, 1)).astype('uint8')
    yy, xx = np.mgrid[0:h, 0:300]
    corner = xx + (h - yy) < 135
    blueish = f[..., 2].astype(int) > f[..., 0].astype(int) + 8
    inner = np.zeros_like(corner)
    inner[132:h - 42, 24:] = True
    f[inner & (~corner | blueish)] = navy
    save(stretch(Image.fromarray(f), 130), 'frame', 90)

    cap = np.asarray(v.crop((1126, 1011, 1212, 1196))).copy()
    plain = np.asarray(v.crop((700, 1080, 760, 1110))).mean((0, 1)).astype('uint8')
    cap[42:145, :58] = plain
    cap[42:145, 58:] = cap[100:101, 58:]
    c = Image.fromarray(cap)
    row = Image.new('RGBA', (86 * 2 + 40, c.height))
    row.paste(c.transpose(Image.FLIP_LEFT_RIGHT), (0, 0))
    row.paste(c.crop((0, 0, 1, c.height)).resize((40, c.height)), (86, 0))
    row.paste(c, (126, 0))
    save(row, 'row', 92)

    save(cut(stretch(v.crop((953, 1256, 1179, 1353)), 40), lambda r, g, b: (b > r - 10), erode=0), 'btn-red', 92)
    save(cut(stretch(v.crop((953, 1637, 1179, 1735)), 40), lambda r, g, b: (b > r + 25), erode=0), 'btn-grey', 92)

    title = v.crop((384, 880, 864, 996))
    title = wipe(title, (125, 12, 350, 70), lambda q: lum(q) < 165, 3)
    save(cut(title, lambda r, g, b: lum(np.stack([r, g, b], -1)) < 118, erode=1), 'ribbon-title')
    tier = v.crop((978, 896, 1206, 976))
    tier = wipe(tier, (44, 12, 184, 54), lambda q: lum(q) < 150, 3)
    save(cut(tier, lambda r, g, b: lum(np.stack([r, g, b], -1)) < 112, erode=1), 'ribbon-tier')

    back = p.crop((38, 36, 282, 126))
    back = wipe(back, (28, 16, 182, 72), lambda q: (lum(q) > 128) | (lum(q) < 52), 4)
    save(cut(back, lambda r, g, b: (r - b > 45) | (r * 0.3 + g * 0.59 + b * 0.11 < 52), one=True), 'btn-back')

    crest = load('menu-mock.jpg').crop((24, 22, 150, 164))
    save(cut(crest, lambda r, g, b: (r - b < 62) & (r > 180)), 'crest')

    save(cut(p.crop((1240, 224, 1352, 316)), lambda r, g, b: (b > r - 30) | (r < 120)), 'riding')
    save(cut(p.crop((143, 511, 188, 570)), lambda r, g, b: b > r + 12, erode=0, one=True), 'lock')
    pale = lambda r, g, b: (np.maximum(np.maximum(r, g), b) - np.minimum(np.minimum(r, g), b) < 62) & (r * 0.3 + g * 0.59 + b * 0.11 > 165)
    save(cut(play.crop((1406, 34, 1470, 102)), pale), 'tok-prestige')
    save(cut(play.crop((1400, 112, 1472, 172)), pale), 'tok-wood')
    save(cut(play.crop((1404, 190, 1470, 246)), lambda r, g, b: (r * 0.3 + g * 0.59 + b * 0.11 > 188) | (g > b + 24)), 'tok-stone')


# ---------------------------------------------------------------- village
def buildings():
    v = load('village-mock.jpg')
    boxes = {'townHall': (62, 1031, 244, 1186), 'tower': (76, 1218, 214, 1388), 'bower': (66, 1424, 214, 1574),
             'tiltyard': (50, 1612, 248, 1762), 'smithy': (62, 1800, 240, 1950)}
    locks = {'bower': (199, 1524), 'tiltyard': (199, 1712), 'smithy': (199, 1900)}
    for name, box in boxes.items():
        img = v.crop(box)
        a = np.asarray(img).astype(int)
        paint = np.median(np.concatenate([a[:, 0], a[-1], a[0]]), 0)
        if name in locks:
            x, y = locks[name][0] - box[0], locks[name][1] - box[1]
            m = a[:, ::-1].copy()
            a[y:, x:] = m[y:, x:]
        img = Image.fromarray(a.astype('uint8')).resize((a.shape[1] * 2, a.shape[0] * 2), Image.LANCZOS)
        near = lambda r, g, b, t=26: np.sqrt((r - paint[0]) ** 2 + (g - paint[1]) ** 2 + (b - paint[2]) ** 2) < t
        out = np.asarray(cut(img, near, soft=0.9, erode=2, trim=False)).copy()
        if name != 'tower':
            o = out.astype(int)
            gaps = near(o[..., 0], o[..., 1], o[..., 2], 15)
            out[..., 3][grow(~grow(~gaps, 2), 2)] = 0
        if name in locks:
            out[..., :3] = (out[..., :3] * 1.22).clip(0, 255)
        out = Image.fromarray(out)
        save(out.crop(out.getchannel('A').getbbox()), f'b-{name}')
    for name, file in {'stables': 'stables', 'keep': 'keep', 'roundTable': 'round-table', 'vault': 'queens-vault'}.items():
        img = load(f'{file}.webp')
        save(fit(img.crop(img.getbbox()), 420), f'b-{name}')


def rocks():
    out = []
    for name, box in (('menu-mock.jpg', (78, 950, 296, 1076)), ('menu-background.jpg', (70, 1445, 250, 1540)), ('menu-background.jpg', (872, 1550, 1050, 1680))):
        img = load(name).crop(box)
        img = img.resize((img.width * 2, img.height * 2), Image.LANCZOS)
        out.append(cut(img, lambda r, g, b: np.maximum(np.maximum(r, g), b) - np.minimum(np.minimum(r, g), b) > 44, soft=0.9, erode=1, one=True))
    return out


def works():
    # Lumbermill: the windmill and waterwheel out of the Village badge.
    badge = load('village-badge.webp')
    k = badge.width / 1932
    shape = [(970, 230), (1790, 230), (1850, 1580), (1000, 1700), (1130, 1500), (1172, 1440), (1172, 1255), (1108, 1230), (1100, 1110), (1160, 1085), (1078, 930), (975, 790)]
    m = Image.new('L', badge.size, 0)
    ImageDraw.Draw(m).polygon([(x * k, y * k) for x, y in shape], fill=255)
    a = np.asarray(badge).copy()
    a[..., 3] = np.minimum(a[..., 3], np.asarray(m))
    mill = Image.fromarray(a)
    save(fit(mill.crop(mill.getbbox()), 420), 'b-lumbermill')

    r = rocks()
    pile = Image.new('RGBA', (420, 300))
    for img, x, y, w, flip in ((r[2], 120, 0, 210, False), (r[0], 0, 70, 240, False), (r[1], 180, 90, 230, True), (r[0], 90, 150, 270, True)):
        t = img.resize((w, int(img.height * w / img.width)), Image.LANCZOS)
        pile.alpha_composite(t.transpose(Image.FLIP_LEFT_RIGHT) if flip else t, (x, y))
    save(pile.crop(pile.getbbox()), 'b-quarry')

    # Stone Works: the open shed beside the Town Hall, with cut stone stacked before it.
    v = load('village-mock.jpg')
    shed = v.crop((636, 322, 776, 484)).resize((420, 486), Image.LANCZOS)
    edge = [(55, 38), (62, 8), (270, 78), (355, 150), (345, 172), (328, 168), (328, 332), (295, 336), (170, 412), (145, 406), (4, 332), (4, 170), (0, 150)]
    m = Image.new('L', shed.size, 0)
    ImageDraw.Draw(m).polygon([(x * 1.157, y * 1.157) for x, y in edge], fill=255)
    shed.putalpha(m.filter(ImageFilter.GaussianBlur(1)))
    yard = Image.new('RGBA', (560, 540))
    yard.alpha_composite(shed, (40, 0))
    for img, x, y, w, flip in ((r[2], 300, 330, 190, False), (r[0], 180, 390, 240, True), (r[1], 360, 420, 190, False)):
        t = img.resize((w, int(img.height * w / img.width)), Image.LANCZOS)
        yard.alpha_composite(t.transpose(Image.FLIP_LEFT_RIGHT) if flip else t, (x, y))
    save(fit(yard.crop(yard.getbbox()), 420), 'b-stoneworks')


def village():
    v = load('village-mock.jpg').crop((0, 0, 1247, 863))
    a = np.asarray(v).astype(int)
    yy, xx = np.mgrid[0:863, 0:1247]
    ui = ((xx > 28) & (xx < 300) & (yy > 22) & (yy < 162)) | ((xx > 1092) & (xx < 1230) & (yy > 22) & (yy < 212))
    # Sky and hill from the same painting go over the drawn-in button and counters.
    soft = Image.fromarray((grow(ui, 16) * 255).astype('uint8')).filter(ImageFilter.GaussianBlur(7))
    v.paste(v.crop((325, 0, 655, 186)), (0, 0), soft.crop((0, 0, 330, 186)))
    v.paste(v.crop((0, 0, 187, 240)).transpose(Image.FLIP_LEFT_RIGHT), (1060, 0), soft.crop((1060, 0, 1247, 240)))
    man = (xx > 418) & (xx < 502) & (yy > 396) & (yy < 504)
    paint = (lum(a) < 118) | (a[..., 0] - a[..., 1] > 48) | (np.ptp(a[..., :3], -1) < 34)
    v = heal(v, grow(man & paint, 4) & man, 500)
    v.convert('RGB').save(OUT / 'village-bg.webp', quality=84, method=4)


# ---------------------------------------------------------------- first world
def noise(size, cells, rng):
    """Smooth noise that wraps, so textures tile."""
    g = rng.random((cells, cells))
    t = np.arange(size) / size * cells
    i = t.astype(int)
    f = t - i
    f = f * f * (3 - 2 * f)
    a, b = i % cells, (i + 1) % cells
    top = g[a][:, a] * (1 - f) + g[a][:, b] * f
    low = g[b][:, a] * (1 - f) + g[b][:, b] * f
    return top * (1 - f[:, None]) + low * f[:, None]


def mixc(c0, c1, t):
    return np.array(c0) * (1 - t[..., None]) + np.array(c1) * t[..., None]


def world():
    rng = np.random.default_rng(7)
    n = 1024
    t = noise(n, 4, rng) * 0.5 + noise(n, 9, rng) * 0.32 + noise(n, 24, rng) * 0.18
    ground = Image.fromarray(mixc((134, 164, 66), (182, 198, 92), np.clip((t - 0.25) / 0.5, 0, 1)).astype('uint8'))
    d = ImageDraw.Draw(ground, 'RGBA')
    for _ in range(230):
        x, y = rng.random(2) * n
        c = [(118, 152, 56, 70), (192, 208, 104, 80), (126, 160, 60, 70)][rng.integers(3)]
        for _ in range(4):
            dx, dy, w = rng.normal(0, 11), -rng.uniform(14, 34), rng.uniform(2.5, 5)
            for ox in (-n, 0, n):
                for oy in (-n, 0, n):
                    d.polygon([(x + ox - w, y + oy), (x + ox + w, y + oy), (x + ox + dx, y + oy + dy)], fill=c)
    ground.save(OUT / 'ground.webp', quality=82, method=4)

    # One sheet per platform kind: the round top on the left, the side wrap on the right.
    s = 1024
    for kind in ('stump', 'banded', 'barrel'):
        yy, xx = np.mgrid[0:s, 0:s]
        x, y = (xx - s / 2) / (s / 2), (yy - s / 2) / (s / 2)
        ang = np.arctan2(y, x)
        r = np.hypot(x, y)
        wob = 0.018 * np.sin(ang * 3 + 1) + 0.012 * np.sin(ang * 7 + 2) + 0.03 * (noise(s, 6, rng) - 0.5)
        rr = r + wob
        top = mixc((236, 200, 134), (224, 180, 110), np.clip(rr * 0.9, 0, 1))
        for q in (0.26, 0.38, 0.5, 0.63, 0.75):
            line = np.exp(-((rr - q) / 0.011) ** 2) * 0.5 + np.exp(-((rr - q - 0.02) / 0.03) ** 2) * 0.14
            top = mixc((0, 0, 0), (0, 0, 0), rr * 0) + top * (1 - line[..., None]) + np.array((196, 142, 78)) * line[..., None]
        bark = np.clip((r + wob * 0.6 - 0.86) / 0.012, 0, 1)
        grain = 0.86 + 0.2 * noise(s, 26, rng)
        top = top * (1 - bark[..., None]) + (np.array((152, 96, 50)) * grain[..., None]) * bark[..., None]
        inner = np.exp(-((r + wob * 0.6 - 0.86) / 0.012) ** 2)[..., None] * 0.75
        top = top * (1 - inner) + np.array((92, 52, 26)) * inner
        img = Image.fromarray(top.clip(0, 255).astype('uint8'))
        d = ImageDraw.Draw(img)
        cuts = 16 if kind == 'barrel' else 9
        for i in range(cuts):
            a0 = i / cuts * 6.283 + rng.uniform(-0.12, 0.12) * (0.2 if kind == 'barrel' else 1)
            deep = 0.86 if kind == 'barrel' or i % 3 else 0.7
            half = 0.012 if deep == 0.86 else 0.03
            pt = lambda rad, an: (s / 2 + np.cos(an) * rad * s / 2, s / 2 + np.sin(an) * rad * s / 2)
            d.polygon([pt(1.02, a0 - half), pt(1.02, a0 + half), pt(deep, a0)], fill=(84, 47, 24))
        # The boss marks the perfect zone, exactly as wide as the old one.
        boss = (112, 112, 116) if kind == 'stump' else (92, 62, 44)
        q = 0.15 * s / 2
        for dy, c, w in ((12, tuple(int(u * 0.45) for u in boss), 1.06), (0, boss, 1), (-5, tuple(int(u * 1.28) for u in boss), 0.72)):
            d.ellipse((s / 2 - q * w, s / 2 - q * w + dy, s / 2 + q * w, s / 2 + q * w + dy), fill=c)
        rim = Image.new('L', (s, s), 0)
        ImageDraw.Draw(rim).ellipse((4, 4, s - 4, s - 4), outline=255, width=9)
        img.paste((84, 47, 24), mask=rim)

        side = np.asarray(Image.fromarray((noise(s, 32, rng) * 255).astype('uint8')).resize((s, s * 6)).crop((0, 0, s, s))).astype(float) / 255
        fall = np.linspace(1.06, 0.72, s)[:, None]
        col = mixc((112, 66, 34), (166, 105, 56), side) * fall[..., None]
        wall = Image.fromarray(col.clip(0, 255).astype('uint8'))
        d = ImageDraw.Draw(wall)
        count = 14 if kind == 'barrel' else 30
        for i in range(count):
            x0 = (i + (0 if kind == 'barrel' else rng.uniform(-0.3, 0.3))) / count * s
            y0, y1 = (0, s) if kind == 'barrel' else sorted(rng.uniform(-0.1, 1.1, 2) * s)
            pts = [(x0 + (0 if kind == 'barrel' else 7 * np.sin(q / 90 + i)), q) for q in np.linspace(y0, y1, 12)]
            d.line(pts, fill=(78, 43, 22), width=7 if kind == 'barrel' else int(rng.integers(4, 10)))
            d.line([(px + 8, q) for px, q in pts], fill=(176, 116, 66), width=3)
        bands = {'stump': [], 'banded': [(0.1, 0.17, (66, 108, 152), (38, 66, 100))], 'barrel': [(0.17, 0.09, (98, 100, 106), (52, 53, 58)), (0.5, 0.09, (98, 100, 106), (52, 53, 58))]}[kind]
        for y0, h, c0, c1 in bands:
            d.rectangle((0, y0 * s, s, (y0 + h) * s), fill=c0)
            d.rectangle((0, (y0 + h * 0.62) * s, s, (y0 + h) * s), fill=tuple(int(u * 0.8) for u in c0))
            for q in (y0, y0 + h):
                d.line((0, q * s, s, q * s), fill=c1, width=12)
        d.rectangle((0, 0, s, 10), fill=(84, 47, 24))
        sheet = Image.new('RGB', (s, s // 2))
        sheet.paste(img.resize((s // 2, s // 2), Image.LANCZOS), (0, 0))
        sheet.paste(wall.resize((s // 2, s // 2), Image.LANCZOS), (s // 2, 0))
        sheet.save(OUT / f'wood-{kind}.webp', quality=86, method=4)

    # Loose scenery that stands on the grass.
    green = lambda r, g, b: (g > r + 6) & (g > b + 30)
    bg = load('menu-background.jpg')
    for name, box in {'daisy': (232, 1735, 326, 1830), 'daisy2': (120, 1600, 192, 1666)}.items():
        save(cut(bg.crop(box), lambda r, g, b: (g > b + 40) & (r < 215), one=True), f'd-{name}')
    r = rocks()
    save(fit(r[0], 220), 'd-rock')
    play = load('play-mock.jpg')
    save(cut(play.crop((228, 1328, 462, 1556)), lambda r, g, b: (g > r - 22) & (g > b + 38), one=True), 'd-hut')
    save(cut(play.crop((1294, 1592, 1442, 1750)), green, one=True), 'd-fence')


if __name__ == '__main__':
    import sys
    from multiprocessing import Pool
    stages = {'menu': menu, 'heroes': heroes, 'frame': frame, 'buildings': buildings, 'works': works, 'village': village, 'world': world}
    picked = [stages[n] for n in sys.argv[1:]] or list(stages.values())
    with Pool(min(6, len(picked))) as pool:
        for job in [pool.apply_async(fn) for fn in picked]:
            job.get()
