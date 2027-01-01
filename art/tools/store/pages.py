"""The pictures for the game's pages, from the owner's paintings, into art/social. From the root of the repo:
    python art/tools/store/pages.py
"""
import pathlib
from PIL import Image, ImageFilter, ImageOps

ART = pathlib.Path(__file__).resolve().parents[2]
OUT = ART / 'social'
OUT.mkdir(exist_ok=True)


def save(im, name):
    im.convert('RGB').save(OUT / name, quality=92)


# Every site cuts it to a circle, so the helmet and its plume sit in the middle.
icon = Image.open(ART / 'paintings' / 'app-icon.jpg')
k = icon.width / 2000
save(icon.crop([round(v * k) for v in (150, 130, 1230, 1210)]).resize((800, 800), Image.LANCZOS), 'profile.jpg')

wide = Image.open(ART / 'store' / 'header.jpg').convert('RGB')  # 3840 x 1646

# Facebook: a phone shows only the middle, a computer all of it.
save(wide.crop((114, 210, 3726, 1547)).resize((1702, 630), Image.LANCZOS), 'facebook-cover.jpg')

# YouTube: 2560 x 1440, of which a phone shows 1235 x 338 in the middle, a computer a strip 423 high, and only a
# television the rest. The heroes stand in the strip; below the painting the grass runs on into the shade.
W, H, up = 2560, 1440, 84
p = wide.resize((W, round(wide.height * W / wide.width)), Image.LANCZOS)
c = Image.new('RGB', (W, H))
c.paste(p, (0, -up))
edge = p.height - up
foot = ImageOps.flip(p).crop((0, 0, W, 90)).resize((W, H - edge)).filter(ImageFilter.GaussianBlur(28))
dark = Image.linear_gradient('L').resize(foot.size).point(lambda v: round(v * 0.75))
c.paste(Image.composite(Image.new('RGB', foot.size, (38, 62, 22)), foot, dark), (0, edge))
save(c, 'youtube-banner.jpg')
