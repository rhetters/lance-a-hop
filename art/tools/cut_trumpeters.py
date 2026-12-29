# Cuts the trumpeters who stand by the road out of the owner's sheet, art/paintings/trumpeters.jpg. The notes and sparks about them are
# left out, as the game makes its own. Run through prepare_art.py: python art/tools/prepare_art.py trumpeters
from pathlib import Path
import numpy as np
from PIL import Image, ImageFilter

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
# `glow` are boxes with something that shines, which has no outline, and `stray` one with a slip of the brush. Without `gaps` nothing in the
# figure is white, and all that is must be paper.
FIGURES = {
    'village': dict(box=(290, 60, 640, 375), gaps=[(502, 164)]),
    'river': dict(box=(820, 60, 1230, 375), gaps=[(1017, 183), (1075, 164)]),
    'fields': dict(box=(1390, 50, 1770, 375), gaps=[(1561, 184), (1620, 164), (1483, 246)], also=[(1627, 309), (1430, 287)]),
    'forest': dict(box=(310, 400, 610, 740), gaps=[(408, 596), (494, 511)]),
    'marsh': dict(box=(870, 465, 1170, 680), gaps=[]),
    'mountain': dict(box=(1395, 400, 1760, 750), gaps=[(1530, 653)]),
    'mine': dict(box=(295, 765, 645, 1090), gaps=[(457, 911)], also=[(532, 1007)], glow=[(350, 765, 460, 804), (350, 804, 399, 815), (415, 804, 460, 815)]),
    'heavens': dict(box=(845, 765, 1210, 1090), gaps=[(950, 796), (1074, 893)], glow=[(890, 765, 1010, 822)], stray=(1031, 860, 1048, 878)),
    'cinder': dict(box=(1405, 770, 1770, 1090), gaps=[]),
}


def cut(sheet, box, gaps, also=(), glow=(), stray=None):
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
    if stray:
        kept[stray[1] - y0:stray[3] - y0, stray[0] - x0:stray[2] - x0] = False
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
    """There is no drawing for the Ramparts. The one of the Village stands in, in blue, on a piece of wall in the moat."""
    a = np.asarray(village).astype(float)
    r, g, b, y = a[..., 0], a[..., 1], a[..., 2], np.arange(village.height)[:, None]
    lum = a[..., :3].mean(-1)
    red = np.clip((r - g - 70) / 60, 0, 1) * np.clip((90 - g) / 30, 0, 1) * (np.arange(village.width)[None] > 150)
    # Leather, which is darker than sleeves and hands.
    grey = np.where(y > 118, np.clip((135 - lum) / 25, 0, 1), 0) * (np.arange(village.width)[None] < 158)
    for much, tint in ((red, np.stack([r * 0.2, r * 0.42, r * 0.86], -1)), (grey, np.stack([lum * 0.8, lum * 0.95, lum * 1.16], -1))):
        a[..., :3] += (tint - a[..., :3]) * much[..., None]
    man = Image.fromarray(np.clip(a, 0, 255).astype('uint8'))
    man = man.resize((round(man.width * 0.85), round(man.height * 0.85)), Image.LANCZOS)
    wall = Image.open(OUT / 'w-wall.webp').convert('RGBA')
    out = Image.new('RGBA', (wall.width, 138 + wall.height))
    # His legs are behind the wall.
    out.alpha_composite(man.crop((0, 0, man.width, 200)), (25, 0))
    out.alpha_composite(wall, (0, 138))
    return out


def main():
    sheet = Image.open(SHEET).convert('RGB')
    cuts = {name: cut(sheet, **how) for name, how in FIGURES.items()}
    cuts['ramparts'] = watchman(cuts['village'])
    for name, img in cuts.items():
        img.save(OUT / f'horn-{name}.webp', quality=88, method=6)


if __name__ == '__main__':
    main()
