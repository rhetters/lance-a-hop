"""Makes the app icons from the owner's painting of Sir Lance-a-Hop in the middle of a hop.
Run from the repo root: python art/tools/make_icons.py (needs Pillow and numpy)."""
from pathlib import Path

import numpy as np
from PIL import Image, ImageDraw

PAINTING = Path('art/paintings/app-icon.jpg')
OUT = Path('public/icons')
ANDROID = Path('android/app/src/main/res')
IPHONE = Path('ios/App/App/Assets.xcassets/AppIcon.appiconset/AppIcon-512@2x.png')
S = 1024


def cut(left, top, side):
    """A square of the painting, in its own pixels."""
    whole = Image.open(PAINTING).convert('RGB')
    return whole.crop((left, top, left + side, top + side)).resize((S, S), Image.LANCZOS)


if __name__ == '__main__':
    OUT.mkdir(parents=True, exist_ok=True)
    plain = cut(135, 192, 1439)
    for size, name in ((180, 'apple-touch-icon'), (192, 'icon-192'), (512, 'icon-512')):
        plain.resize((size, size), Image.LANCZOS).save(OUT / f'{name}.png', optimize=True)
    # The iPhone app wants one large one, and rounds the corners.
    plain.save(IPHONE, optimize=True)
    # Phones cut this one to a circle or a rounded square, so he keeps clear of the edges, and the dragon stays out of it.
    safe = cut(0, 100, 1620)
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
