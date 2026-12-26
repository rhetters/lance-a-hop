"""Makes the app icons from the game's own paintings: Sir Lance-a-Hop before the hills of the menu.
Run from the repo root: python art/tools/make_icons.py (needs Pillow and numpy)."""
from pathlib import Path

import numpy as np
from PIL import Image, ImageDraw, ImageFilter

ART = Path('src/assets/art')
OUT = Path('public/icons')
ANDROID = Path('android/app/src/main/res')
IPHONE = Path('ios/App/App/Assets.xcassets/AppIcon.appiconset/AppIcon-512@2x.png')
S = 1024


def art(name):
    return Image.open(ART / f'{name}.webp').convert('RGBA')


def knight():
    # The menu keeps the plume and pennon apart for the wind; here they go back where they were cut.
    body = art('lance-body')
    for name, at in (('lance-plume', (20, 85)), ('lance-pennon', (252, 64))):
        body.alpha_composite(art(name), at)
    return body


def draw(scale, middle, top):
    """`scale` is the knight's size; `middle` and `top` say where his helm stands, from 0 to 1."""
    hills = art('menu-bg').crop((330, 480, 1030, 1180)).resize((S, S), Image.LANCZOS)
    img = hills.filter(ImageFilter.GaussianBlur(5))
    yy, xx = np.mgrid[0:S, 0:S] / S
    far = np.hypot(xx - 0.5, yy - 0.42)
    glow = np.zeros((S, S, 4), 'uint8')
    glow[..., :3] = (255, 226, 130)
    glow[..., 3] = np.clip(1 - far / 0.62, 0, 1) ** 1.1 * 215
    img.alpha_composite(Image.fromarray(glow))

    k = knight()
    k = k.resize((round(k.width * scale), round(k.height * scale)), Image.LANCZOS)
    k = k.filter(ImageFilter.UnsharpMask(2.2, 70, 2))
    # The middle of the helm and the top of the plume in the painting.
    at = (round(S * middle - 150 * scale), round(S * top - 88 * scale))
    shade = Image.new('RGBA', (S, S))
    shade.paste((70, 40, 10, 150), (at[0] + 6, at[1] + 14), k.getchannel('A'))
    img.alpha_composite(shade.filter(ImageFilter.GaussianBlur(14)))
    over = Image.new('RGBA', (S, S))
    over.paste(k, at)
    img.alpha_composite(over)
    return img.convert('RGB')


if __name__ == '__main__':
    OUT.mkdir(parents=True, exist_ok=True)
    plain = draw(2.25, 0.365, 0.225)
    for size, name in ((180, 'apple-touch-icon'), (192, 'icon-192'), (512, 'icon-512')):
        plain.resize((size, size), Image.LANCZOS).save(OUT / f'{name}.png', optimize=True)
    # The iPhone app wants one large one, and rounds the corners.
    plain.save(IPHONE, optimize=True)
    # Phones cut this one to a circle or a rounded square, so he keeps clear of the edges.
    safe = draw(1.68, 0.405, 0.3)
    safe.resize((512, 512), Image.LANCZOS).save(OUT / 'icon-maskable-512.png', optimize=True)

    # Android's app: the layer that each phone cuts to its own shape, and whole ones for where that is not done. Of the
    # layer, 108 across, only the middle 72 is ever seen, so the picture is drawn into that with its edge carried on outward.
    circle = Image.new('L', (S, S))
    ImageDraw.Draw(circle).ellipse((0, 0, S - 1, S - 1), fill=255)
    rounded = safe.convert('RGBA')
    rounded.putalpha(circle)
    seen = np.asarray(safe.resize((S * 72 // 108,) * 2, Image.LANCZOS))
    rim = S - seen.shape[0]
    layer = Image.fromarray(np.pad(seen, ((rim // 2, rim - rim // 2),) * 2 + ((0, 0),), mode='reflect'))
    for density, unit in (('mdpi', 1), ('hdpi', 1.5), ('xhdpi', 2), ('xxhdpi', 3), ('xxxhdpi', 4)):
        to = ANDROID / f'mipmap-{density}'
        for img, name, size in ((plain, 'ic_launcher', 48), (rounded, 'ic_launcher_round', 48), (layer, 'ic_launcher_foreground', 108)):
            img.resize((round(size * unit),) * 2, Image.LANCZOS).save(to / f'{name}.png', optimize=True)
