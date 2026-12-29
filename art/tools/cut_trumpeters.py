# Cuts the trumpeters who stand by the road out of the owner's sheet, art/paintings/trumpeters.jpg. The notes and sparks about them are
# left out, as the game makes its own. Run through prepare_art.py: python art/tools/prepare_art.py trumpeters
from pathlib import Path
import numpy as np
from PIL import Image, ImageChops, ImageDraw, ImageFilter, ImageOps
from paint_river import SS, Sheet, curve, oval

SHEET = Path('art/paintings/trumpeters.jpg')
OUT = Path('src/assets/art')
# As bright as this in its darkest colour, a spot may be paper.
PAPER = 236


def parts(mask):
    """Numbers the pieces of a mask, by the runs in each row. 0 is what is not in it."""
    up = []

    def root(i):
        while up[i] != i:
            up[i] = up[up[i]]
            i = up[i]
        return i

    out = np.zeros(mask.shape, int)
    last = []
    for y, row in enumerate(mask):
        edges = np.flatnonzero(np.diff(np.concatenate([[0], row.astype(int), [0]])))
        runs = []
        for a, b in edges.reshape(-1, 2):
            n = len(up)
            up.append(n)
            for c, d, m in last:
                if c < b and a < d:
                    up[root(n)] = root(m)
            runs.append((a, b, n))
            out[y, a:b] = n + 1
        last = runs
    return np.array([0] + [root(i) + 1 for i in range(len(up))])[out]


def about(a, k, most=False):
    """The darkest, or lightest, there is within `k` pixels."""
    return np.asarray(Image.fromarray(a.astype('uint8')).filter((ImageFilter.MaxFilter if most else ImageFilter.MinFilter)(2 * k + 1))).astype(float)


# Where each is on the sheet, then the spots where paper shows through, and what else belongs to them though it lies apart.
# `glow` are boxes with something that shines, which has no outline. Without `gaps` nothing in the
# figure is white, and all that is must be paper.
FIGURES = {
    'village': dict(box=(290, 60, 640, 375), gaps=[(502, 164)]),
    'river': dict(box=(820, 60, 1230, 375), gaps=[(1017, 183), (1075, 164)]),
    'fields': dict(box=(1390, 50, 1770, 375), gaps=[(1561, 184), (1620, 164), (1483, 246)], also=[(1627, 309), (1430, 287)]),
    'forest': dict(box=(310, 400, 610, 740), gaps=[(408, 596), (494, 511)]),
    'marsh': dict(box=(870, 465, 1170, 680), gaps=[]),
    'mountain': dict(box=(1395, 400, 1760, 750), gaps=[(1530, 653)]),
    'mine': dict(box=(295, 765, 645, 1090), gaps=[(457, 911)], also=[(532, 1007)], glow=[(350, 765, 460, 804), (350, 804, 399, 815), (415, 804, 460, 815)]),
    'heavens': dict(box=(822, 765, 1210, 1090), gaps=[(950, 796), (1074, 893)], glow=[(890, 765, 1010, 822)]),
    'cinder': dict(box=(1405, 770, 1770, 1090), gaps=[]),
}


def cut(sheet, box, gaps, also=(), glow=()):
    a = np.asarray(sheet.crop(box)).astype(float)
    x0, y0 = box[:2]
    dark = a.min(-1)
    light = parts(dark > PAPER)
    ink = parts(dark <= PAPER)

    def near(pieces, x, y):
        """The piece whose middle is nearest to a spot."""
        ids, first = np.unique(pieces[pieces > 0], return_inverse=True)
        ys, xs = np.nonzero(pieces)
        n = np.bincount(first)
        far = np.hypot(np.bincount(first, xs) / n - (x - x0), np.bincount(first, ys) / n - (y - y0)) + 99 * (n < 25)
        return ids[far.argmin()]

    ids, sizes = np.unique(ink[ink > 0], return_counts=True)
    keep = [ids[sizes.argmax()]] + [near(ink, *spot) for spot in also]
    # All that lies about the figure, and what shows through it. Specks within the white of a cloud or a beard stay.
    kept = np.isin(ink, keep)
    rest = parts(~kept)
    paper = np.isin(rest, [rest[0, 0]] + [rest[light == near(light, *spot)][0] for spot in gaps]) if gaps else rest > 0
    # Along the paper the outline runs out into white. There it is as solid as it is dark, and the white is taken out of its colour.
    edge = about(paper * 255, 2, True) > 0
    solid = np.clip((250 - dark) / np.maximum(40, 250 - about(dark, 2)), 0, 1)
    alpha = np.where(paper, 0, np.where(edge, solid, 1))
    for box in glow:
        spot = np.zeros(alpha.shape, bool)
        spot[box[1] - y0:box[3] - y0, box[0] - x0:box[2] - x0] = True
        # As solid as it is unlike the paper.
        alpha = np.where(spot, np.clip((232 - dark) / 80, 0, 1), alpha)
    alpha = np.where(alpha < 0.06, 0, alpha)[..., None]
    colour = np.clip((a - 250 * (1 - alpha)) / np.maximum(alpha, 0.06), 0, 255)
    img = Image.fromarray(np.concatenate([np.where(alpha < 1, colour, a), alpha * 255], -1).astype('uint8'))
    return img.crop(img.getchannel('A').point(lambda v: 255 * (v > 20)).getbbox())


def watchman(village):
    """There is no drawing for the Ramparts. The one of the Village stands in, in blue."""
    a = np.asarray(village).astype(float)
    r, g, b, y = a[..., 0], a[..., 1], a[..., 2], np.arange(village.height)[:, None]
    lum = a[..., :3].mean(-1)
    red = np.clip((r - g - 70) / 60, 0, 1) * np.clip((90 - g) / 30, 0, 1) * (np.arange(village.width)[None] > 150)
    # Leather, which is darker than sleeves and hands.
    grey = np.where(y > 101, np.clip((135 - lum) / 25, 0, 1), 0) * (np.arange(village.width)[None] < 158)
    for much, tint in ((red, np.stack([r * 0.2, r * 0.42, r * 0.86], -1)), (grey, np.stack([lum * 0.8, lum * 0.95, lum * 1.16], -1))):
        a[..., :3] += (tint - a[..., :3]) * much[..., None]
    # His legs are behind the wall, which the game sets before him (`w-wall`).
    return Image.fromarray(np.clip(a, 0, 255).astype('uint8')).crop((0, 0, village.width, 235))


def snowed_in(man):
    """The rock of the Mountain, with snow blown up against its foot."""
    drift = Image.open(OUT / 's-drift.webp').convert('RGBA')
    out = Image.new('RGBA', (man.width + 16, man.height + 12))
    out.alpha_composite(man, (16, 0))
    for x, wide, flip in ((178, 112, False), (0, 136, True), (90, 122, False)):
        d = drift.resize((wide, round(drift.height * wide / drift.width * 1.3)), Image.LANCZOS)
        out.alpha_composite(ImageOps.mirror(d) if flip else d, (x, out.height - d.height))
    # It runs out into the snow that lies there, without an edge.
    a = np.asarray(out).astype(float)
    a[..., 3] *= np.clip((out.height - 3 - np.arange(out.height)) / 16, 0, 1)[:, None]
    return Image.fromarray(a.astype('uint8'))


def ripples():
    """White water along the hull of the boat and about its oar. Measured on the picture of the River man, from 30 to the left and 215 down."""
    s = Sheet(405, 90, 5)
    hull = lambda dx, dy: curve((36 + dx, 14 + dy), (185, 76 + dy), (352 - dx, 28 + dy))
    s.wash(s.mask(line=hull(14, 2), width=13).filter(ImageFilter.GaussianBlur(4 * SS)), (22, 74, 92), 0.6)
    for a, b, down, width, strong in ((0.02, 0.42, 3, 7, 1), (0.47, 0.72, 3, 7, 1), (0.77, 1, 3, 6.5, 1), (0.16, 0.36, 14, 4, 0.8), (0.48, 0.88, 14, 4, 0.8)):
        line = hull(6, down)
        s.wash(s.mask(line=line[round(a * (len(line) - 1)):round(b * (len(line) - 1)) + 1], width=width), (240, 252, 250), strong)
    for rx, ry, a0, a1, width, strong in ((33, 7, 10, 170, 5.5, 1), (44, 13, 35, 100, 3.5, 0.75), (44, 13, 125, 175, 3.5, 0.75)):
        s.wash(s.mask(line=oval(63, 58, rx, ry, a0, a1, 20), width=width), (240, 252, 250), strong)
    return s


def oar(man):
    """The oar as far as it is in the water, to lie before the ripples: 90 wide, from 226 down the picture of the River man."""
    reach = Image.new('L', man.size, 0)
    ImageDraw.Draw(reach).polygon([(62, 226), (80, 226), (61, 247), (61, 257), (56, 268), (48, man.height), (5, man.height), (8, 270), (20, 255), (31, 245), (41, 240), (51, 240)], fill=255)
    out = man.copy()
    out.putalpha(ImageChops.multiply(man.getchannel('A'), reach))
    return out.crop((0, 226, 90, man.height))


def mud(front):
    """Where the Marsh has hold of its man: the pool behind him, and what closes round him in front."""
    s = Sheet(260, 100, 6)
    cx, cy = 130, 42
    pool = s.mask(oval(cx, cy + 4, 112, 34, wob=0.05, rng=s.rng)).filter(ImageFilter.GaussianBlur(5 * SS))
    # He stands in a hollow that dips towards the eye.
    rim = [(cx - 72 * np.cos(t), cy + 15 * np.sin(t)) for t in np.linspace(0, np.pi, 30)]
    below = s.mask([(0, cy)] + rim + [(260, cy), (260, 100), (0, 100)])
    if front:
        pool = ImageChops.multiply(pool, below)
    s.wash(pool, (99, 96, 66), 0.97)
    if front:
        s.wash(s.clip(s.mask(line=[(x, y + 5) for x, y in rim], width=9), below), (124, 122, 86), 0.8)
        s.wash(s.clip(s.mask(line=rim, width=4), below), (62, 56, 36), 0.85)
    arcs = ((84, 21, 12, 78), (84, 21, 96, 160), (98, 27, 35, 62), (98, 27, 112, 140)) if front else ((84, 21, 196, 250), (84, 21, 290, 345), (98, 27, 215, 238))
    for rx, ry, a0, a1 in arcs:
        s.wash(s.mask(line=oval(cx, cy, rx, ry, a0, a1, 20), width=2.4), (176, 184, 152), 0.75)
    if front:
        for x, y, r in ((58, 62, 4), (68, 67, 2.6), (196, 60, 3.4)):
            s.shape(s.mask(ellipse=(x - r, y - r, x + r, y + r)), (190, 196, 164), (120, 120, 86), ink=1)
    return s


def main():
    sheet = Image.open(SHEET).convert('RGB')
    cuts = {name: cut(sheet, **how) for name, how in FIGURES.items()}
    cuts['ramparts'] = watchman(cuts['village'])
    cuts['oar'] = oar(cuts['river'])
    cuts['mountain'] = snowed_in(cuts['mountain'])
    for name, img in cuts.items():
        img.save(OUT / f'horn-{name}.webp', quality=88, method=6)
    # Not trimmed, as the game lays them against a figure by their full size.
    for name, s in (('ripples', ripples()), ('mud-back', mud(False)), ('mud', mud(True))):
        s.img.resize((s.w, s.h), Image.LANCZOS).save(OUT / f'horn-{name}.webp', quality=90, method=6)


if __name__ == '__main__':
    main()
