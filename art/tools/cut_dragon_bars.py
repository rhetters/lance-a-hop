"""Cuts the bars of Slay a Dragon out of the owner's painting of them, art/paintings/dragon-bars.jpg.

Run through prepare_art.py: python art/tools/prepare_art.py dragon

The frame keeps its two slots open. What moves in them lies behind it: the wood, the red of the dragon's strength, and
the flame, which is a strip that repeats without a seam. The number of the gold is written by the game.
"""
from pathlib import Path

import numpy as np
from PIL import Image, ImageDraw, ImageFilter

SRC = Path('art/paintings/dragon-bars.jpg')
# What is cut out of the painting. The rest is measured in the painting too.
BOX = (190, 190, 1700, 510)
K = 4


def shape(size, *polygons, soft=0.7):
    """A mask of polygons, smooth at the edge."""
    m = Image.new('L', (size[0] * K, size[1] * K))
    d = ImageDraw.Draw(m)
    for p in polygons:
        d.polygon([(x * K, y * K) for x, y in p], fill=255)
    return np.asarray(m.resize(size, Image.LANCZOS).filter(ImageFilter.GaussianBlur(soft))).astype(float) / 255


def outside(rgb):
    """The meadow round the frame: all that is reached from the border without crossing the dark outline."""
    light = rgb @ (0.3, 0.59, 0.11)
    open_ = Image.fromarray(np.where((light > 78) | (rgb[..., 1] > rgb[..., 0] + 6), 255, 0).astype('uint8')).convert('L')
    open_ = open_.crop((BOX[0] - 1, BOX[1] - 1, BOX[2] + 1, BOX[3] + 1))
    ImageDraw.Draw(open_).rectangle((0, 0, open_.width - 1, open_.height - 1), outline=255)
    # The count of the gold is no part of it.
    ImageDraw.Draw(open_).rectangle((580, 0, 990, 52), fill=255)
    ImageDraw.floodfill(open_, (0, 0), 128)
    return np.asarray(open_.crop((1, 1, open_.width - 1, open_.height - 1))) == 128


def seamless(img, lap):
    """A strip whose end runs into its beginning."""
    p = np.asarray(img).astype(float)
    u = np.linspace(0, 1, lap)[None, :, None]
    p[:, :lap] = p[:, :lap] * u + p[:, -lap:] * (1 - u)
    return Image.fromarray(p[:, :-lap].round().astype('uint8'))


def dragon_bars(save):
    img = Image.open(SRC).convert('RGB')
    size = img.size
    rgb = np.asarray(img).astype(float)

    # The strips behind the frame.
    red = img.crop((350, 300, 742, 356))
    red = np.asarray(red).astype(float)
    # The tips of the iron in it give way to the red beside them.
    a, b = 538 - 350 - 14, 538 - 350 + 14
    u = np.linspace(0, 1, b - a)[None, :, None]
    red[:, a:b] = red[:, a - 28:a] * (1 - u) + red[:, b:b + 28] * u
    save(seamless(Image.fromarray(red.round().astype('uint8')), 60), 'dragon-red', 86)
    save(seamless(img.crop((775, 306, 1180, 354)), 60), 'dragon-wood', 80)
    save(seamless(img.crop((640, 426, 892, 472)), 50), 'dragon-fire', 88)
    # The flames that lick ahead of it, light alone, so that they can be laid over the wood.
    lick = np.asarray(img.crop((899, 425, 1165, 473))).astype(float)
    far = np.linspace(0, 1, lick.shape[1])[None, :]
    glow = np.clip((lick[..., 0] - 88) / 110, 0, 1) * np.clip(far * 40, 0, 1)
    save(Image.fromarray(np.dstack([np.clip(lick * 1.08, 0, 255), 255 * glow]).round().astype('uint8')), 'dragon-lick', 86)

    # The three fires, as large as their sockets.
    yy, xx = np.mgrid[0:84, 0:84] - 41.5
    round_ = np.clip((41 - np.hypot(xx, yy)) / 3, 0, 1)
    ball = lambda x: np.asarray(img.crop((x - 42, 407, x + 42, 491))).astype(float)
    both = np.hstack([np.dstack([ball(x), 255 * round_]) for x in (362, 451)])
    save(Image.fromarray(both.round().astype('uint8')), 'dragon-balls', 88)
    frame = rgb.copy()
    cold = ball(541)
    for x in (362, 451):
        at = frame[407:491, x - 42:x + 42]
        at[:] = at * (1 - round_[..., None]) + cold * round_[..., None]

    # And the link between the first two.
    frame[438:460, 401:413] = frame[438:460, 490:502]

    # The plank without its number: from one side of it to the other, with the grain of the dark wood.
    x0, x1, y0, y1 = 1436, 1529, 414, 482
    left, right = frame[y0:y1, x0 - 8:x0].mean(1), frame[y0:y1, x1:x1 + 3].mean(1)
    u = np.linspace(0, 1, x1 - x0)[None, :, None]
    grain = np.asarray(img.crop((800, 303, 800 + x1 - x0, 303 + 51)).resize((x1 - x0, y1 - y0))).astype(float)
    grain -= grain.mean((0, 1))
    frame[y0:y1, x0:x1] = left[:, None] * (1 - u) + (left * 0.7 + right * 0.3)[:, None] * u + grain * 0.8

    # The slots. In the upper one the tips of the irons and the two gold rods stay.
    long = shape(size, [(336, 300.5), (1583, 300.5), (1607, 305), (1622, 322), (1622, 333), (1610, 350), (1583, 355.5), (336, 355.5), (326, 340), (326, 326)])
    keep = shape(size, *[[(x - w, 299), (x + w, 299), (x, 299 + t)] for x, w, t in ((538.5, 11, 11), (1411.5, 11, 7), (760.5, 14, 6), (1192.5, 14, 6))],
                 *[[(x - w, 357), (x + w, 357), (x, 357 - t)] for x, w, t in ((538.5, 11, 11), (1411.5, 11, 9), (760.5, 14, 9), (1192.5, 14, 9))],
                 *[[(x - 3, 300), (x + 3, 300), (x + 3, 356), (x - 3, 356)] for x in (760.5, 1192.5)],
                 [(870, 299), (1090, 299), (1086, 302.5), (874, 302.5)])
    # The dragon's own cheek is where the red stops.
    r, g = rgb[..., 0], rgb[..., 1]
    cheek = Image.fromarray(np.where((r - g > 62) & (g < 130), 255, 0).astype('uint8')).filter(ImageFilter.MedianFilter(5))
    cheek = np.asarray(cheek.filter(ImageFilter.GaussianBlur(0.8))).astype(float) / 255
    long[:, :352] *= cheek[:, :352]
    low = shape(size, [(632, 424.5), (1370, 424), (1382, 432), (1388.5, 448), (1382, 465), (1370, 474), (632, 474), (621, 466), (616, 456), (616, 442), (621, 432)])
    hole = np.maximum(long * (1 - keep), low)
    # The frame throws a shade into them.
    deep = Image.fromarray((hole * 255).astype('uint8')).filter(ImageFilter.GaussianBlur(5))
    deep = np.roll(np.asarray(deep).astype(float) / 255, 3, 0)
    shade = 0.75 * np.clip(1.15 - deep, 0, 1) * hole
    alpha = (1 - hole) + shade
    frame = (frame * (1 - hole)[..., None] + np.array((20, 6, 2)) * shade[..., None]) / np.maximum(alpha, 1e-3)[..., None]

    cut = np.dstack([np.clip(frame, 0, 255), alpha * 255]).round().astype('uint8')
    cut = Image.fromarray(cut).crop(BOX)
    solid = Image.fromarray(np.where(outside(rgb), 0, 255).astype('uint8')).filter(ImageFilter.MedianFilter(3)).filter(ImageFilter.GaussianBlur(0.8))
    a = np.asarray(cut.getchannel('A')).astype(float) * np.clip(np.asarray(solid).astype(float) / 255 * 1.6 - 0.6, 0, 1)
    cut.putalpha(Image.fromarray(a.round().astype('uint8')))
    save(cut, 'dragon-bars', 88)
