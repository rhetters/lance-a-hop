# Cuts the pieces of the Hear ye scroll out of the owner's templates in art/paintings/scroll-*. Every word in them is
# written by the game. Run through prepare_art.py: python art/tools/prepare_art.py scroll
from pathlib import Path
import numpy as np
from PIL import Image, ImageDraw, ImageFilter

SRC = Path('art/paintings')
OUT = Path('src/assets/art')


def load(name):
    return Image.open(next(SRC.glob(f'scroll-{name}.*'))).convert('RGBA')


def save(img, name, wide=None):
    if wide and img.width > wide:
        img = img.resize((wide, round(img.height * wide / img.width)), Image.LANCZOS)
    img.save(OUT / f'scroll-{name}.webp', quality=88, method=6)


def outside(open_):
    """What can be reached from the edge of the picture over the pixels of `open_`."""
    h, w = open_.shape
    im = Image.fromarray((open_ * 255).astype('uint8')).convert('L')
    framed = Image.new('L', (w + 2, h + 2), 255)
    framed.paste(im, (1, 1))
    ImageDraw.floodfill(framed, (0, 0), 128)
    return np.asarray(framed)[1:-1, 1:-1] == 128


def soften(img, solid, blur=0.7, thin=1):
    mask = Image.fromarray((solid * 255).astype('uint8'))
    if thin:
        mask = mask.filter(ImageFilter.MinFilter(2 * thin + 1))
    out = img.copy()
    out.putalpha(mask.filter(ImageFilter.GaussianBlur(blur)))
    return out


def joined(solid):
    """Only what hangs together with the middle of the picture."""
    im = Image.fromarray((solid * 255).astype('uint8')).copy()
    ImageDraw.floodfill(im, (im.width // 2, im.height // 2), 128)
    return np.asarray(im) == 128


def cut(img, box, light=150, thin=0, one=False):
    """Something with a dark outline that lies on paper: all that the paper does not reach is kept. `light` is how
    bright, in green, a pixel must be to count as paper."""
    piece = img.crop(box)
    a = np.asarray(piece.convert('RGB')).astype(int)
    solid = ~outside(a[..., 1] > light)
    return soften(piece, joined(solid) if one else solid, thin=thin)


def lift(img, box, full=46, least=5):
    """Something drawn on the paper without an outline: as solid as it differs from the paper about it."""
    a = np.asarray(img.crop(box).convert('RGB')).astype(float)
    paper = np.median(np.concatenate([a[:3].reshape(-1, 3), a[-3:].reshape(-1, 3)]), axis=0)
    alpha = np.clip((np.abs(a - paper).max(-1) - least) / full, 0, 1)[..., None]
    colour = np.where(alpha > 0.05, (a - paper * (1 - alpha)) / np.maximum(alpha, 0.05), a)
    return Image.fromarray(np.concatenate([np.clip(colour, 0, 255), alpha * 255], -1).astype('uint8'))


def mirrored(img, x0, x1, middle, y1):
    """A frame to be stretched. Its lower part is clean from `middle` on down, and the upper part is that turned over."""
    low = img.crop((x0, middle, x1, y1))
    out = Image.new('RGBA', (low.width, 2 * low.height))
    out.paste(low.transpose(Image.FLIP_TOP_BOTTOM), (0, 0))
    out.paste(low, (0, low.height))
    return out


def smooth(a, x0, x1, y0, y1):
    """Paper laid over whatever lies there, shaded from the one side to the other."""
    u = np.linspace(0, 1, x1 - x0)[None, :, None]
    a[y0:y1, x0:x1] = a[y0:y1, x0 - 4:x0].mean(1, keepdims=True) * (1 - u) + a[y0:y1, x1:x1 + 4].mean(1, keepdims=True) * u


def wooden(img):
    """The frame of the scroll with its irons, and dark wood inside."""
    a = np.asarray(img).copy()
    a[368:1746, 306:926] = a[1500, 302]
    f = Image.fromarray(a)
    out = Image.new('RGBA', (240, 500))
    for y, top, tall in ((295, 0, 100), (1300, 100, 300), (1704, 400, 100)):
        end = y + tall
        out.paste(f.crop((261, y, 361, end)), (0, top))
        out.paste(f.crop((870, y, 970, end)), (140, top))
        clean = (362, 371) if top == 0 else (370, 475)
        out.paste(f.crop((clean[0], y, clean[1], end)).resize((40, tall), Image.LANCZOS), (100, top))
    return out


def banner(img, box):
    """The ribbon with the name of the scroll. It hangs half over the wood, so it is known by its colour."""
    piece = img.crop(box)
    a = np.asarray(piece).astype(int)
    ribbon = (a[..., 1] > 112) & (a[..., 0] > 150) & (a[..., 3] > 200)
    im = Image.fromarray((ribbon * 255).astype('uint8')).filter(ImageFilter.MaxFilter(7))
    solid = ~outside(np.asarray(im) < 128)
    # Not the light on the wood.
    alone = joined(solid)
    out = soften(piece, alone, thin=0)
    out.putalpha(Image.fromarray(np.minimum(np.asarray(out.getchannel('A')), a[..., 3].astype('uint8'))))
    return out


def scroll():
    tidings, deeds, board, none, gift = (load(n) for n in ('tidings', 'achievements', 'leaderboard', 'no-scores', 'gift'))

    save(wooden(tidings), 'frame')
    save(mirrored(tidings, 309, 922, 1250, 1739), 'paper')
    save(board.crop((126, 420, 1000, 452)), 'shelf', 500)
    title = banner(board, (284, 184, 841, 348))
    # The fold on the left is as dark as the wood, so that half is the right one turned about.
    half = title.crop((title.width // 2, 0, title.width, title.height))
    title.paste(half.transpose(Image.FLIP_LEFT_RIGHT), (0, 0))
    save(title, 'title', 480)
    save(board.crop((575, 351, 792, 420)), 'tab-on')
    save(board.crop((331, 356, 562, 420)), 'tab-off')
    hexagon = Image.new('L', (4 * 310, 4 * 94))
    ImageDraw.Draw(hexagon).polygon([(4 * x, 4 * y) for x, y in ((1, 44), (28, 1), (280, 1), (308, 44), (281, 91), (27, 91))], fill=255)
    close = board.crop((408, 1759, 718, 1853))
    close.putalpha(hexagon.resize(close.size, Image.LANCZOS))
    save(close, 'close')
    save(cut(board, (394, 1624, 731, 1714)), 'button')

    # Ribbons and lines on the paper.
    save(cut(tidings, (418, 496, 812, 602), one=True), 'ribbon')
    save(cut(board, (276, 482, 848, 612), one=True), 'ribbon-cups', 480)
    save(cut(none, (366, 1539, 966, 1622), one=True), 'ribbon-long', 480)
    save(lift(tidings, (373, 530, 422, 578)), 'leaf')
    # The feet of the ribbon above hang down into both.
    for name, img, box, own in (('line', tidings, (424, 592, 808, 626), (130, 250)), ('line-heart', gift, (325, 650, 800, 694), (160, 320))):
        a = np.asarray(lift(img, box)).copy()
        a[:22, :own[0], 3] = a[:22, own[1]:, 3] = 0
        save(Image.fromarray(a), name)
    a = np.asarray(lift(board, (176, 1586, 386, 1610), 40, 10)).copy()
    a[:9, :185, 3] = a[15:, :185, 3] = 0
    save(Image.fromarray(a), 'line-end')
    save(lift(board, (212, 718, 913, 774), 30), 'strip', 500)

    # The tidings.
    save(mirrored(tidings, 340, 891, 782, 887), 'card')
    save(cut(tidings, (376, 662, 860, 778), one=True), 'ribbon-seal')
    save(cut(tidings, (367, 942, 865, 1042), one=True), 'ribbon-star')

    # The achievements.
    save(cut(deeds, (517, 472, 739, 628), one=True), 'badge')
    box = mirrored(deeds, 346, 910, 979, 1013)
    save(cut(box, (0, 0, box.width, box.height), 175), 'box')
    save(cut(deeds, (372, 1093, 438, 1158), one=True), 'gem')
    a = np.asarray(deeds).copy()
    a[640:690, 430:842] = a[640:690, 760:761]
    save(cut(Image.fromarray(a), (356, 621, 907, 708), one=True), 'bar')
    save(deeds.crop((440, 648, 671, 680)), 'bar-fill')

    # The leaderboard.
    save(cut(board, (238, 618, 446, 699)), 'pick-on')
    save(cut(board, (458, 618, 667, 699)), 'pick-off')
    for i, box in enumerate(((176, 812, 281, 914), (188, 966, 271, 1062), (188, 1118, 271, 1214), (188, 1270, 271, 1366))):
        save(cut(board, box, 200 if i == 1 else 185), f'rank-{i + 1}')
    a = np.asarray(none).copy()
    smooth(a, 455, 924, 1380, 1428)
    smooth(a, 455, 900, 1428, 1447)
    smooth(a, 455, 868, 1447, 1452)
    box = mirrored(Image.fromarray(a), 367, 966, 1382, 1517)
    save(cut(box, (0, 0, box.width, box.height), 175), 'box-fine')
    save(cut(none, (478, 792, 855, 1122)), 'empty')
    save(lift(none, (464, 1152, 922, 1252), 36, 14), 'empty-row')

    # The gift.
    save(mirrored(gift, 187, 426, 1390, 1547), 'card-gold')
    for name, box in {'crust': (212, 1244, 400, 1386), 'pie': (474, 1258, 652, 1390), 'feast': (720, 1238, 914, 1390)}.items():
        save(cut(gift, box, 175 if name != 'crust' else 160), f'gift-{name}')
    save(cut(gift, (472, 908, 654, 1028), 200), 'gift-hands')


if __name__ == '__main__':
    scroll()
