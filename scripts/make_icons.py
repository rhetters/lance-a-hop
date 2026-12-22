"""Draws the app icon from code-defined shapes: a knight's bucket helm above a platform.
Flat colours only. Run: python3 scripts/make_icons.py (needs Pillow)."""
from PIL import Image, ImageDraw

SKY = (207, 227, 209)
TOP = (232, 217, 168)
SIDE = (181, 138, 75)
STEEL = (74, 82, 92)
STEEL_LIGHT = (104, 113, 124)
SLIT = (28, 27, 29)
PLUME = (217, 67, 43)


def draw(size, pad=0.0):
    s = 4 * size
    img = Image.new('RGB', (s, s), SKY)
    d = ImageDraw.Draw(img)
    k = s * (1 - 2 * pad)
    o = s * pad

    def X(v):
        return o + v * k

    # platform: drum seen from above at an angle
    d.rectangle([X(0.16), X(0.70), X(0.84), X(0.86)], fill=SIDE)
    d.ellipse([X(0.16), X(0.78), X(0.84), X(0.94)], fill=SIDE)
    d.ellipse([X(0.16), X(0.60), X(0.84), X(0.80)], fill=TOP)
    # helm
    d.rounded_rectangle([X(0.30), X(0.22), X(0.70), X(0.70)], radius=int(k * 0.07), fill=STEEL)
    d.rectangle([X(0.30), X(0.22), X(0.38), X(0.70)], fill=STEEL_LIGHT)
    d.rectangle([X(0.30), X(0.41), X(0.70), X(0.465)], fill=SLIT)
    d.rectangle([X(0.48), X(0.465), X(0.52), X(0.64)], fill=STEEL_LIGHT)
    # worn plume
    d.ellipse([X(0.44), X(0.10), X(0.62), X(0.26)], fill=PLUME)
    d.ellipse([X(0.56), X(0.14), X(0.70), X(0.26)], fill=PLUME)
    return img.resize((size, size), Image.LANCZOS)


if __name__ == '__main__':
    import os
    out = os.path.join(os.path.dirname(__file__), '..', 'public', 'icons')
    os.makedirs(out, exist_ok=True)
    draw(180).save(os.path.join(out, 'apple-touch-icon.png'))
    draw(192).save(os.path.join(out, 'icon-192.png'))
    draw(512).save(os.path.join(out, 'icon-512.png'))
    draw(512, pad=0.1).save(os.path.join(out, 'icon-maskable-512.png'))
