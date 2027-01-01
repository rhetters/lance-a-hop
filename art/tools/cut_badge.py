# Cuts the Contributor badge and the plates of the gift page out of the owner's two pictures, docs/badge-mockup.jpg and
# docs/gift-mockup.jpg. Run through prepare_art.py: python art/tools/prepare_art.py badge
import numpy as np
from PIL import Image, ImageDraw, ImageFilter

from cut_scroll import cut, joined, outside, save

HEART = [(78, 170), (90, 120), (130, 82), (180, 72), (225, 84), (258, 118), (300, 80), (350, 70), (400, 88), (432, 130), (437, 180), (428, 212), (470, 218), (502, 245), (510, 290), (520, 320), (508, 370),
         (470, 420), (420, 438), (340, 446), (285, 430), (265, 400), (235, 388), (160, 325), (100, 240)]
QUILL = [(384, 52), (376, 110), (350, 165), (325, 205), (300, 245), (258, 292), (200, 338), (140, 350), (118, 372), (80, 442), (62, 430), (90, 362), (92, 290), (112, 225), (145, 170), (190, 122), (250, 84), (310, 62)]


def traced(img, box, points, scale):
    """A piece cut along a line drawn by hand. `points` are in a view of `box` that is `scale` times as large."""
    piece = img.crop(box)
    line = Image.new('L', (piece.width * 4, piece.height * 4))
    ImageDraw.Draw(line).polygon([(x * 4 / scale, y * 4 / scale) for x, y in points], fill=255)
    piece.putalpha(line.resize(piece.size, Image.LANCZOS))
    return piece


def large(img):
    """The one with its ribbon. Another ribbon runs behind it, so what the paper does not reach is also held to a line about it."""
    half = [(363, 52), (335, 74), (285, 98), (190, 112), (190, 236), (172, 196), (150, 176), (130, 206), (138, 246), (114, 256), (120, 290), (136, 312), (126, 330), (134, 356), (172, 384), (178, 406),
            (108, 418), (106, 446), (48, 458), (92, 515), (60, 582), (194, 572), (198, 546), (270, 532), (363, 526)]
    line = half + [(726 - x, y) for x, y in reversed(half)]
    box = (755, 1470, 935, 1625)
    piece = traced(img, box, line, 4)
    big = img.crop(box).resize((720, 620), Image.LANCZOS)
    g = np.asarray(big.convert('RGB')).astype(int)[..., 1]
    solid = joined(~outside(g > 150))
    own = Image.fromarray((solid * 255).astype('uint8')).filter(ImageFilter.MinFilter(3)).resize(piece.size, Image.LANCZOS)
    piece.putalpha(Image.fromarray(np.minimum(np.asarray(own), np.asarray(piece.getchannel('A')))))
    return piece.crop(piece.getbbox())


def plate(img, box, end):
    """A plate without its words: its left end, the plain wood or metal after it, and the same end turned about."""
    whole = cut(img, box)
    left = whole.crop((0, 0, end, whole.height))
    plain = whole.crop((end - 4, 0, end, whole.height)).resize((1, whole.height), Image.BOX).resize((20, whole.height))
    out = Image.new('RGBA', (2 * end + 20, whole.height))
    out.paste(left, (0, 0))
    out.paste(plain, (end, 0))
    out.paste(left.transpose(Image.FLIP_LEFT_RIGHT), (end + 20, 0))
    return out


def main():
    gift, badge = (Image.open(f'docs/{n}-mockup.jpg').convert('RGBA') for n in ('gift', 'badge'))
    save(large(badge), 'contributor')
    small = cut(badge, (740, 890, 800, 944), 185)
    save(small.crop(small.getchannel('A').point(lambda v: 255 if v > 40 else 0).getbbox()), 'contributor-small')
    save(plate(gift, (422, 1474, 822, 1588), 76), 'plate-gold')
    save(plate(gift, (272, 1656, 615, 1768), 74), 'plate-wood')
    # Both lie on a plate of their own kind, so a little of it may come along.
    save(traced(gift, (495, 1500, 570, 1565), HEART, 8), 'heart-coin')
    save(traced(gift, (665, 1680, 720, 1740), QUILL, 8), 'quill')


if __name__ == '__main__':
    main()
