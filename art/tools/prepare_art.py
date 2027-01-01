# Cuts the shipped pictures in src/assets/art out of the owner's paintings in art/paintings.
# Run from the repo root: python art/tools/prepare_art.py   (needs Pillow and numpy)
import re
from pathlib import Path
import numpy as np
from PIL import Image, ImageChops, ImageColor, ImageDraw, ImageFilter, ImageOps

SRC = Path('art/paintings')
OUT = Path('src/assets/art')
OUT.mkdir(parents=True, exist_ok=True)


def load(name):
    return Image.open(SRC / name).convert('RGBA')


def save(img, name, quality=88):
    img.save(OUT / f'{name}.webp', quality=quality, method=4)


def tinted_buttons():
    """The red button with the same gold rim and another face: blue for a trade, green for joining the party."""
    p = np.asarray(Image.open(OUT / 'btn-red.webp').convert('RGBA')).astype(float)
    r, g, b = p[..., 0], p[..., 1], p[..., 2]
    # In the gold of the rim, green is well above blue.
    red = np.clip((r - g - 1.1 * np.maximum(0, g - b)) / np.maximum(1, 0.35 * r), 0, 1)[..., None]
    faces = {
        'btn-blue': [0.2 * r + 0.4 * b, 0.5 * r + 0.4 * g, 1.12 * r],
        'btn-green': [0.25 * r + 0.4 * b, 0.72 * r + 0.4 * g, 0.2 * r + 0.3 * b],
    }
    for name, face in faces.items():
        q = p.copy()
        q[..., :3] += (np.stack(face, -1) - p[..., :3]) * red
        save(Image.fromarray(np.clip(q, 0, 255).round().astype('uint8')), name, 92)


def daily_challenge():
    """The button of the Daily on the quest map. Its words are written by the game."""
    img = load('daily-challenge.webp')
    img = img.crop(img.getchannel('A').point(lambda a: 255 * (a > 20)).getbbox())
    save(img.resize((360, round(360 * img.height / img.width)), Image.LANCZOS), 'daily-challenge')


def load_out(name):
    return Image.open(OUT / f'{name}.webp').convert('RGBA')


def trim(img):
    return img.crop(img.getchannel('A').point(lambda a: 255 * (a > 20)).getbbox())


def cloud_on(img, k, name, at, width, flip=False):
    """Lays a cloud into `img`, which is `k` times as large as what is measured here, with a rim to match the outlines."""
    cloud = load_out(name)
    cloud = cloud.resize((width * k, round(width * k * cloud.height / cloud.width)), Image.LANCZOS)
    rim = Image.new('RGBA', cloud.size, (150, 98, 66, 255))
    rim.putalpha(cloud.getchannel('A').filter(ImageFilter.MaxFilter(7)))
    img.alpha_composite(rim, (at[0] * k, at[1] * k))
    img.alpha_composite(ImageOps.mirror(cloud) if flip else cloud, (at[0] * k, at[1] * k))


def long_plank(k):
    """The Daily's own plank, longer."""
    plank = load('daily-challenge.webp')
    plank = trim(plank)
    plank = plank.crop((0, round(plank.height * 0.8), plank.width, plank.height))
    # Only the wood between the irons is stretched.
    size = (round(plank.width * 108 * k / plank.height), 108 * k)
    plank = plank.resize(size, Image.LANCZOS)
    end, full = 90 * k, 440 * k
    long = Image.new('RGBA', (full, size[1]))
    long.paste(plank.crop((end, 0, size[0] - end, size[1])).resize((full - 2 * end, size[1]), Image.LANCZOS), (end, 0))
    long.paste(plank.crop((0, 0, end, size[1])), (0, 0))
    long.paste(plank.crop((size[0] - end, 0, size[0], size[1])), (full - end, 0))
    return long


def ringed_planet(img, k, px, py, size):
    """Paints a planet with rings into `img`, which is `k` times as large as what is measured here."""
    # The planet: a round of bands and craters, lit from the upper left like all the rest.
    yy, xx = np.mgrid[0:img.height, 0:img.width] / k
    ink = (62, 32, 12)
    long, thick = size * 200 / 94, size * 54 / 94
    u, v = (xx - px) / size, (yy - py) / size
    far = np.hypot(u, v)
    tilt = v * 0.94 + u * 0.34 + 0.05 * np.sin(u * 5 + 1)
    face = np.zeros((*far.shape, 3)) + (104, 92, 190)
    for low, high, color in ((-0.95, -0.66, (142, 122, 220)), (-0.42, -0.2, (150, 130, 226)), (-0.2, -0.1, (82, 70, 164)), (0.2, 0.46, (140, 120, 218)), (0.66, 0.76, (80, 68, 160))):
        face[(tilt > low) & (tilt < high)] = color
    for cx, cy, wide_as in ((-0.42, -0.6, 0.15), (0.34, -0.66, 0.1), (0.05, -0.82, 0.07), (0.62, -0.3, 0.12), (-0.72, -0.18, 0.1)):
        pit = np.hypot(u - cx, v - cy)
        face[pit < wide_as] = (184, 168, 244)
        face[np.hypot(u - cx + 0.02, v - cy + 0.025) < wide_as * 0.8] = (74, 62, 150)
    # Dark towards the lower right in two soft steps, and a rim of light on the other side.
    deep = np.hypot(u + 0.3, v + 0.34)
    face *= (1 - 0.3 * np.clip((deep - 0.92) * 9, 0, 1) - 0.18 * np.clip((deep - 1.14) * 9, 0, 1))[..., None]
    glow = (np.clip((far - 0.86) * 14, 0, 1) * np.clip((-u - v - 0.55) * 4, 0, 1) * 0.55)[..., None]
    face = face * (1 - glow) + np.array((226, 218, 255)) * glow
    face[far > 0.955] = ink
    # The rings rise from the lower left to the upper right: the far half goes behind the planet, the near half before it.
    lean = np.radians(21)
    across = (xx - px) * np.cos(lean) - (yy - py) * np.sin(lean)
    down = (xx - px) * np.sin(lean) + (yy - py) * np.cos(lean)
    out = np.hypot(across / long, down / thick)
    rings = np.zeros((*far.shape, 4)) + (*ink, 0)
    rings[(out > 0.62) & (out < 1), 3] = 255
    for low, high, color in ((0.66, 0.74, (214, 142, 48)), (0.74, 0.81, (250, 200, 92)), (0.845, 0.93, (255, 224, 142)), (0.93, 0.975, (226, 158, 60))):
        rings[(out > low) & (out < high), :3] = color
    # Their shadow on the planet.
    shade = np.hypot(across / long, (down - size * 13 / 94) / thick)
    face[(shade > 0.62) & (shade < 1) & (down > 0) & (far < 0.955)] *= 0.68
    rings = Image.fromarray(rings.round().astype('uint8'))
    near = Image.fromarray(np.where(down > 0, 255, 0).astype('uint8'))
    img.alpha_composite(rings)
    img.alpha_composite(Image.fromarray(np.dstack([face, 255 * (far <= 1)]).round().astype('uint8')))
    img.paste(Image.alpha_composite(img, rings), (0, 0), near)


def endless_mode():
    """The button of Endless Mode on the quest map: a planet with rings behind the clouds, on the Daily's own plank. Its
    words are written by the game."""
    k, wide, tall = 3, 480, 346
    ink = (62, 32, 12, 255)
    img = Image.new('RGBA', (wide * k, tall * k))

    ringed_planet(img, k, wide / 2, 104, 94)
    # A few stars about it.
    d = ImageDraw.Draw(img)
    for sx, sy, big in ((66, 66, 19), (428, 128, 17), (118, 24, 12)):
        points = [(sx + (big if i % 2 == 0 else big * 0.34) * np.sin(i * np.pi / 4), sy - (big if i % 2 == 0 else big * 0.34) * np.cos(i * np.pi / 4)) for i in range(8)]
        d.polygon([(a * k, b * k) for a, b in points], fill=(255, 222, 116, 255), outline=ink, width=round(2.4 * k))

    cloud_on(img, k, 'h-cloud2', (4, 156), 228)
    cloud_on(img, k, 'h-cloud', (204, 160), 268, True)

    img.alpha_composite(long_plank(k), (20 * k, 232 * k))
    img = img.resize((wide, tall), Image.LANCZOS)
    save(trim(img), 'endless-mode', 90)


def kingdom():
    """Expand the Kingdom: its button on the menu, and a round picture for each of the three things that wait to be opened."""
    k, ink = 3, (62, 32, 12, 255)

    def rays(size, inner, outer, beam, count):
        yy, xx = np.mgrid[0:size, 0:size] / (size - 1) * 2 - 1
        far = np.hypot(xx, yy)[..., None]
        base = np.array(inner) * (1 - np.clip(far, 0, 1)) + np.array(outer) * np.clip(far, 0, 1)
        lit = (np.sin(np.arctan2(yy, xx) * count) > 0)[..., None] * np.clip(far * 1.6 - 0.2, 0, 1) * 0.55
        return Image.fromarray((base * (1 - lit) + np.array(beam) * lit).round().astype('uint8')).convert('RGBA')

    def disc(size, inset=0):
        mask = Image.new('L', (size, size))
        ImageDraw.Draw(mask).ellipse((inset, inset, size - 1 - inset, size - 1 - inset), fill=255)
        return mask

    def ringed(face, name):
        """Sets a square picture in a ring of gold."""
        size = face.width
        out = Image.new('RGBA', face.size)
        for inset, color in ((0, ink), (4, (250, 206, 96, 255)), (13, (196, 128, 36, 255)), (17, ink)):
            out.paste(Image.new('RGBA', face.size, color), (0, 0), disc(size, inset * size // 200))
        out.paste(face, (0, 0), disc(size, 21 * size // 200))
        save(out.resize((200, 200), Image.LANCZOS), name, 90)

    # A new Daily: the target from its button, without the plank.
    face = rays(600, (255, 240, 180), (96, 158, 206), (255, 236, 170), 9)
    target = load_out('daily-challenge')
    target = trim(target.crop((0, 0, target.width, round(target.height * 0.78))))
    target = target.resize((430, round(430 * target.height / target.width)), Image.LANCZOS)
    face.alpha_composite(target, (85, 84))
    ringed(face, 'grows-daily')

    # A new person: only their shape is known.
    face = rays(600, (255, 236, 160), (226, 138, 46), (255, 222, 120), 9)
    who = ImageOps.mirror(load_out('hero-uther'))
    who = who.resize((430, round(430 * who.height / who.width)), Image.LANCZOS)
    for color, wide in (((255, 246, 200, 255), 13), ((38, 34, 66, 255), 1)):
        shape = Image.new('RGBA', who.size, color)
        alpha = who.getchannel('A').point(lambda a: 255 * (a > 110))
        shape.putalpha(alpha.filter(ImageFilter.MaxFilter(wide)).filter(ImageFilter.GaussianBlur(1)))
        face.alpha_composite(shape, (85, 78))
    ringed(face, 'grows-person')

    # A new quest, far from here.
    yy, xx = np.mgrid[0:600, 0:600] / 599
    night = np.array((26, 26, 74)) * (1 - yy[..., None]) + np.array((92, 58, 140)) * yy[..., None]
    face = Image.fromarray(night.round().astype('uint8')).convert('RGBA')
    d = ImageDraw.Draw(face)
    for x, y, r in ((130, 160, 7), (200, 96, 5), (330, 78, 7), (470, 180, 5), (510, 330, 7), (440, 470, 6), (300, 520, 5), (110, 330, 5), (160, 450, 7), (400, 120, 4)):
        d.ellipse((x - r, y - r, x + r, y + r), fill=(255, 238, 180, 255))
    ringed_planet(face, 3, 100, 100, 40)
    ringed(face, 'grows-quest')

    # The button: Camelot before a rising sun, on the plank of the map's own buttons.
    wide, tall = 480, 400
    img = Image.new('RGBA', (wide * k, tall * k))
    size = 340 * k
    img.paste(Image.new('RGBA', (size, size), ink), (70 * k, 4 * k), disc(size))
    img.paste(rays(size, (255, 248, 200), (246, 170, 50), (255, 226, 130), 11), (70 * k, 4 * k), disc(size, 5 * k))
    hall = load_out('hall-4')
    hall = hall.resize((300 * k, round(300 * k * hall.height / hall.width)), Image.LANCZOS)
    img.alpha_composite(hall, (90 * k, 12 * k))
    for name, at, across, flip in (('h-cloud2', (4, 214), 228, False), ('h-cloud', (204, 218), 268, True)):
        cloud_on(img, k, name, at, across, flip)
    img.alpha_composite(long_plank(k), (20 * k, 286 * k))
    save(trim(img.resize((wide, tall), Image.LANCZOS)), 'to-kingdom', 90)


def social():
    """The button beside the shield on the menu. The word on its ribbon is written by the game."""
    img = load('social.webp')
    img = img.crop(img.getchannel('A').point(lambda a: 255 * (a > 20)).getbbox())
    save(img.resize((240, round(240 * img.height / img.width)), Image.LANCZOS), 'social', 90)


def menu_signs():
    """The leaderboard's notice board and the gift, out of the owner's second picture of the menu. Their words are
    written by the game. The outlines were read off enlargements, so their points are in those."""
    mock = load('menu-mock-2.jpg')

    def outlined(corner, k, size, points):
        """What lies within `points`."""
        img = mock.crop((*corner, corner[0] + size[0], corner[1] + size[1]))
        hard = Image.new('L', (size[0] * k, size[1] * k))
        ImageDraw.Draw(hard).polygon(points, fill=255)
        img.putalpha(hard.resize(size, Image.LANCZOS))
        return img

    # The wizard's hat stands before the lowest beam, which is made whole from what is left of it.
    a = np.asarray(mock).copy()
    for x in range(40 + 425 // 3, 40 + 705 // 3):
        y0, y1 = (round(610 + (y - (x * 3 - 120 - 285) * 0.111) / 3) for y in (948, 1012))
        over = 93 if x < 40 + 565 // 3 else 47
        up = round(over * 0.111)
        a[y0:y1, x] = a[y0 - up:y1 - up, x + over]
    mock = Image.fromarray(a)

    board = outlined((40, 610), 3, (380, 430), [
        (113, 197), (160, 183), (394, 202), (398, 168), (420, 130), (460, 95), (520, 70), (590, 62), (660, 72), (715, 97), (757, 130), (782, 165),
        (793, 195), (975, 174), (989, 190), (991, 238), (980, 254), (1003, 290), (1029, 320), (1026, 332), (1086, 405), (1079, 433), (1031, 438),
        (989, 505), (989, 866), (1016, 866), (1018, 930), (989, 940), (989, 1120), (886, 1120), (886, 938), (287, 1009), (287, 1215), (174, 1215),
        (172, 1016), (141, 1008), (139, 942), (166, 932), (162, 525), (119, 441), (114, 453), (49, 448), (42, 425), (87, 355), (84, 345), (129, 285), (117, 268),
    ])
    board = wipe(board, (130, 170, 268, 199), lambda p: lum(p) < 150, 2)
    # Longer posts: its feet stand low on the hill while its paper is seen over the second rider. From where to where
    # there is nothing but wood on each, and where it is to end.
    tall = Image.new('RGBA', (board.width, board.height + 60))
    tall.paste(board)
    for left, right, top, end, foot in ((54, 100, 342, 374, 445), (292, 334, 318, 346, 413)):
        tall.paste((0, 0, 0, 0), (left, top, right, tall.height))
        tall.paste(board.crop((left, top, right, end)).resize((right - left, foot - top), Image.LANCZOS), (left, top))
    save(trim(tall), 'menu-board', 90)

    # The painted grass at its feet, moved down with them, with a soft edge that goes over into the menu's own. Apart
    # from the board, which glows and pulses.
    turf = mock.crop((40, 610, 420, 1040))
    soft = Image.new('L', turf.size)
    for x, y, rx, ry in ((76, 397, 33, 15), (313, 368, 30, 13)):
        ImageDraw.Draw(soft).ellipse((x - rx, y - ry, x + rx, y + ry), fill=255)
    turf.putalpha(soft.filter(ImageFilter.GaussianBlur(3)))
    grass = Image.new('RGBA', tall.size)
    grass.paste(turf, (0, 40))
    left, _, right, _ = tall.getchannel('A').point(lambda a: 255 * (a > 20)).getbbox()
    save(grass.crop((left, 384, right, 464)), 'menu-tufts', 90)

    # The rocks of the valley, to lie before the board. Read off an enlargement of (60, 1040) to (280, 1180).
    valley = Image.open(SRC / 'menu-background.jpg').convert('RGB')
    shape = Image.new('L', (220 * 6, 140 * 6))
    draw = ImageDraw.Draw(shape)
    for points in (
        [(94, 665), (140, 595), (165, 550), (205, 525), (285, 520), (312, 498), (345, 420), (410, 292), (455, 250), (560, 212), (640, 176), (690, 166), (740, 182),
         (870, 224), (905, 250), (960, 340), (1006, 438), (965, 478), (920, 512), (884, 600), (780, 650), (700, 662), (620, 650), (470, 622), (412, 596), (434, 662), (380, 695), (280, 736), (225, 728), (120, 690)],
        [(884, 598), (920, 505), (970, 465), (1030, 437), (1090, 438), (1132, 462), (1204, 590), (1180, 612), (1075, 652), (985, 650), (900, 612)],
        [(490, 525), (525, 550), (558, 625), (590, 550), (642, 518), (625, 590), (600, 660), (510, 660), (505, 590)],
    ):
        draw.polygon(points, fill=255)
    rocks = valley.crop((60, 1040, 280, 1180)).convert('RGBA')
    rocks.putalpha(shape.resize(rocks.size, Image.LANCZOS).filter(ImageFilter.GaussianBlur(0.6)))
    save(rocks.crop((14, 24, 202, 126)), 'menu-rocks', 90)

    gift = outlined((930, 430), 4, (290, 240), [
        (102, 565), (200, 584), (290, 588), (305, 604), (307, 655), (324, 664), (316, 434), (298, 421), (294, 318), (305, 308), (403, 282), (381, 264),
        (371, 232), (384, 195), (420, 150), (455, 133), (495, 142), (532, 175), (560, 218), (574, 236), (598, 235), (614, 220), (650, 177), (690, 147),
        (740, 139), (777, 150), (797, 190), (805, 235), (797, 275), (789, 291), (872, 312), (874, 330), (868, 420), (857, 432), (910, 560), (910, 580),
        (892, 597), (950, 592), (1066, 565), (1032, 645), (1082, 708), (958, 741), (957, 802), (925, 828), (850, 847), (700, 860), (590, 864), (450, 857), (300, 837),
        (213, 807), (210, 741), (87, 709), (152, 650),
    ])
    gift = wipe(gift, (68, 174, 224, 208), lambda p: lum(p) < 150, 2)
    save(trim(gift), 'menu-gift', 90)


def signpost():
    """The signpost for Hear ye and the chains of the side quests, out of the owner's third picture of the menu. That is a
    small one, so both are drawn large with their edges cut anew, and the parchment is the finer one there is already.
    Outlines were read off enlargements, so their points are in those."""
    mock = load('menu-mock-3.png')
    k = 6

    def large(box, sharp):
        img = mock.crop(box)
        return img.resize((img.width * k, img.height * k), Image.BICUBIC).filter(ImageFilter.UnsharpMask(7, sharp, 0))

    post = large((515, 55, 643, 235), 120)
    shape = Image.new('L', post.size)
    draw = ImageDraw.Draw(shape)
    draw.polygon([
        (142, 124), (352, 150), (354, 92), (382, 63), (494, 78), (503, 92), (499, 163), (660, 184), (669, 196), (648, 336), (632, 356), (648, 370), (628, 518), (612, 528),
        (630, 542), (614, 672), (580, 689), (96, 604), (86, 590), (99, 472), (112, 460), (109, 440), (118, 288), (134, 278), (124, 258), (134, 134),
    ], fill=255)
    draw.polygon([(304, 630), (432, 650), (412, 905), (350, 935), (286, 905)], fill=255)
    post.putalpha(shape.filter(ImageFilter.GaussianBlur(1.6)))
    # Wood over the painted pin, which would show above the finer parchment.
    post.paste(post.crop((236, 172, 318, 208)), (330, 183))
    paper = load_out('notice')
    paper = paper.resize((474, round(474 * paper.height / paper.width)), Image.LANCZOS)
    shade = Image.new('RGBA', paper.size, (50, 22, 6, 255))
    shade.putalpha(paper.getchannel('A').filter(ImageFilter.GaussianBlur(5)).point(lambda a: a * 6 // 10))
    post.alpha_composite(shade, (120, 172))
    post.alpha_composite(paper, (112, 162))
    box = (80, 56, 680, 936)
    save(post.crop(box).resize((300, 440), Image.LANCZOS), 'menu-post', 90)

    # The painted grass at its foot, apart from it as with the notice board.
    turf = large((515, 55, 643, 235), 60)
    soft = Image.new('L', turf.size)
    ImageDraw.Draw(soft).ellipse((150, 760, 560, 950), fill=255)
    # Not the flag of the town below.
    ImageDraw.Draw(soft).rectangle((0, 905, 250, 1080), fill=0)
    turf.putalpha(soft.filter(ImageFilter.GaussianBlur(16)))
    save(turf.crop((100, 720, 610, 990)).resize((255, 135), Image.LANCZOS), 'menu-post-grass', 90)

    # One chain: half a link behind the button above, a link seen from the side, a whole one, and the last through the wood.
    chain = large((378, 272, 404, 330), 120)
    shape = Image.new('L', chain.size)
    draw = ImageDraw.Draw(shape)
    at = lambda *box: [v * k / 14 for v in box]
    draw.rounded_rectangle(at(58, -110, 275, 240), 105 * k / 14, fill=255)
    draw.rounded_rectangle(at(140, -20, 195, 130), 20 * k / 14, fill=0)
    draw.rounded_rectangle(at(60, 246, 272, 526), 100 * k / 14, fill=255)
    draw.rounded_rectangle(at(136, 352, 198, 424), 22 * k / 14, fill=0)
    draw.rounded_rectangle(at(118, 126, 220, 352), 44 * k / 14, fill=255)
    draw.rounded_rectangle(at(118, 424, 224, 728), 50 * k / 14, fill=255)
    chain.putalpha(shape.filter(ImageFilter.GaussianBlur(0.9)))
    save(chain.crop((22, 30, 122, 316)).resize((50, 143), Image.LANCZOS), 'menu-chain', 92)


def flame(tall):
    """flame.svg as a picture, `tall` pixels high."""
    svg = (OUT / 'flame.svg').read_text(encoding='utf-8')
    k, out = tall / 36, Image.new('RGBA', (tall * 8 // 3, tall * 4))
    for (top, low), path in zip((('#d92a10', '#ff7a1c'), ('#ff7a1a', '#ffb52e'), ('#ffc53a', '#fff0a0')), re.findall(r'd="(M[^"]+)"', svg)):
        n = [float(v) for v in re.findall(r'-?[\d.]+', path)]
        at, line = np.array(n[:2]), []
        for c in np.array(n[2:]).reshape(-1, 3, 2):
            for u in np.linspace(0, 1, 24):
                line.append(tuple(k * ((1 - u) ** 3 * at + 3 * u * (1 - u) ** 2 * c[0] + 3 * u * u * (1 - u) * c[1] + u ** 3 * c[2])))
            at = c[2]
        mask = Image.new('L', out.size)
        ImageDraw.Draw(mask).polygon(line, fill=255)
        a, b = (np.array(ImageColor.getrgb(v)) for v in (top, low))
        rows = np.linspace(0, 1, out.height)[:, None]
        shade = np.broadcast_to((a * (1 - rows) + b * rows)[:, None, :], (out.height, out.width, 3)).astype(np.uint8)
        out.paste(Image.fromarray(shade), (0, 0), mask)
    return out.resize((tall * 2 // 3, tall), Image.LANCZOS)


def side_village():
    """The badge of Save the Village: a hut, and a burning log rolling down on it."""
    art = lambda name: Image.open(OUT / f'{name}.webp').convert('RGBA')
    out = Image.new('RGBA', (240, 240))
    hut, log = art('d-hut'), art('tok-wood')
    hut = hut.resize((round(hut.width * 204 / hut.height), 204), Image.LANCZOS)
    log = log.resize((124, round(log.height * 124 / log.width)), Image.LANCZOS)
    out.alpha_composite(hut, (0, 4))
    for x, tall in ((116, 92), (184, 84), (146, 122)):
        out.alpha_composite(flame(tall), (x, 192 - tall))
    out.alpha_composite(log, (112, 236 - log.height))
    save(out, 'side-village')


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


# ---------------------------------------------------------------- menu
def menu():
    bg = Image.open(SRC / 'menu-background.jpg').convert('RGB')
    bg.save(OUT / 'menu-bg.webp', quality=84, method=4)
    mock = load('menu-mock.jpg')
    a = np.asarray(mock).astype(float)

    # Stumps. The knight's stump gets a clean top borrowed from the left stump.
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
    tinted_buttons()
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
# The Tiltyard's gate has grass across it. That goes, so the road can run straight in.
def open_gate(img):
    a = np.asarray(img).astype(int).copy()
    h, w = a.shape[:2]
    way = Image.new('L', (w, h), 0)
    ImageDraw.Draw(way).polygon([(w * x, h * y) for x, y in ((0.306, 0.9), (0.306, 0.945), (0.27, 1), (0.48, 1), (0.445, 0.965), (0.445, 0.9))], fill=255)
    grass = (a[..., 1] > a[..., 0] - 14) & (np.asarray(way) > 0)
    grass = grow(~grow(~grow(grass, 3), 2), 1) & (np.asarray(way) > 0)
    soft = np.asarray(Image.fromarray((grass * 255).astype('uint8')).filter(ImageFilter.GaussianBlur(2))).astype(float) / 255
    a[..., 3] = (a[..., 3] * (1 - np.where(grass, 1, soft))).astype(int)
    return Image.fromarray(a.astype('uint8'), 'RGBA')


def buildings():
    files = {'townHall': 'town-hall', 'lumbermill': 'lumbermill', 'stoneworks': 'stone-works', 'quarry': 'quarry', 'tower': 'mage-tower',
             'bower': 'rose-bower', 'tiltyard': 'tiltyard', 'smithy': 'smithy', 'stables': 'stables', 'keep': 'keep', 'roundTable': 'round-table', 'vault': 'queens-vault'}
    for name, file in files.items():
        img = load(f'{file}.webp')
        # The faint end of the chimney smoke is left outside the frame.
        box = img.getchannel('A').point(lambda v: 255 if v > 30 else 0).getbbox()
        img = img.crop(box)
        if name == 'tiltyard':
            img = open_gate(img)
        save(fit(img, 480), f'b-{name}')
    # The great building in the middle, one for each rank after the Hamlet.
    for tier, file in enumerate(('village', 'town', 'city', 'kingdom'), 1):
        img = load(f'hall-{file}.webp')
        box = img.getchannel('A').point(lambda v: 255 if v > 30 else 0).getbbox()
        save(fit(img.crop(box), 680), f'hall-{tier}')


# The Woodworks is what stood there before the mill: the saw shed and the yard out of the
# Lumbermill's own painting, with the firewood brought round to where the wheel was.
YARD = [(852, 986), (1245, 812), (1300, 850), (1448, 985), (1436, 1020), (1500, 1006), (1504, 860), (1650, 700), (1950, 760), (1950, 1900),
        (400, 1900), (440, 1560), (486, 1498), (578, 1498), (578, 1410), (622, 1410), (640, 1462), (716, 1440), (740, 1376), (786, 1420),
        (799, 1412), (799, 1310), (830, 1298), (866, 1300), (872, 1120), (860, 1040)]
FIREWOOD = [(60, 1330), (110, 1190), (260, 1190), (345, 1290), (330, 1322), (392, 1352), (382, 1392), (300, 1402), (230, 1470), (60, 1420)]


def woodworks():
    img = load('lumbermill.webp')

    def part(points):
        mask = Image.new('L', (img.width * 2, img.height * 2))
        ImageDraw.Draw(mask).polygon([(x * 2, y * 2) for x, y in points], fill=255)
        out = Image.new('RGBA', img.size)
        out.paste(img, mask=ImageChops.multiply(mask.resize(img.size, Image.LANCZOS), img.getchannel('A')))
        return out

    yard = Image.new('RGBA', img.size)
    yard.alpha_composite(part(FIREWOOD), (430, 100))
    yard.alpha_composite(part(YARD))
    save(fit(yard.crop(yard.getbbox()), 480), 'b-woodworks')


# The Market: the stall out of the Tiltyard's painting under a red awning, with the masons' stone and
# the mill's logs for sale. Outlines are in the pixels of each painting.
STALL = [(516, 612), (526, 486), (524, 462), (538, 462), (548, 480), (600, 484), (694, 512), (640, 530), (604, 556), (552, 552), (550, 612), (700, 570), (820, 515), (896, 470),
         (898, 372), (892, 356), (908, 348), (920, 366), (980, 386), (1036, 400), (980, 414), (950, 426), (920, 420), (918, 470), (985, 535), (1078, 594), (1080, 650), (1066, 668), (1066, 760), (1120, 768), (1136, 800),
         (1132, 890), (1100, 902), (1066, 898), (1072, 940), (960, 990), (830, 1030), (706, 1080), (690, 1098), (672, 1092), (560, 1032), (546, 990), (512, 900)]
AWNING = [(512, 604), (700, 560), (905, 466), (985, 530), (1080, 590), (1080, 668), (1045, 676), (985, 700), (930, 730), (850, 752), (790, 760), (738, 800), (690, 798), (600, 720), (540, 640)]
ARMS = [[(698, 840), (735, 800), (790, 782), (850, 758), (958, 732), (964, 748), (925, 780), (962, 776), (952, 812), (912, 852), (895, 864), (845, 870), (830, 892), (800, 884), (778, 916), (706, 914), (696, 880)],
        [(616, 878), (656, 856), (657, 870), (624, 886)]]
LOGS = [(1424, 1092), (1556, 1130), (1560, 1108), (1572, 1092), (1590, 1090), (1597, 1108), (1624, 1118), (1628, 1140), (1650, 1150), (1655, 1175), (1640, 1199), (1610, 1199), (1590, 1221), (1565, 1221), (1548, 1241), (1520, 1247),
        (1500, 1237), (1463, 1220), (1443, 1148), (1434, 1142), (1424, 1145)]
BLOCKS = [(804, 1520), (806, 1512), (845, 1500), (856, 1502), (857, 1498), (890, 1481), (932, 1502), (942, 1504), (985, 1525), (987, 1584), (945, 1597), (945, 1604), (902, 1620), (855, 1596), (850, 1593), (804, 1577)]
BARROW = [(984, 1640), (990, 1632), (1088, 1584), (1120, 1600), (1160, 1573), (1168, 1578), (1167, 1590), (1134, 1609), (1152, 1618), (1164, 1622), (1160, 1651), (1185, 1626), (1222, 1610), (1228, 1616), (1227, 1626), (1200, 1640), (1156, 1688), (1148, 1698),
          (1149, 1728), (1140, 1734), (1130, 1728), (1128, 1706), (1110, 1704), (1080, 1721), (1042, 1741), (1035, 1752), (1020, 1771), (1005, 1777), (985, 1773), (974, 1755), (975, 1725), (985, 1708), (1002, 1694), (996, 1675), (985, 1645)]


def market():
    def part(file, points, size=1.0):
        img = load(f'{file}.webp')
        mask = Image.new('L', (img.width * 2, img.height * 2))
        ImageDraw.Draw(mask).polygon([(x * 2, y * 2) for x, y in points], fill=255)
        out = Image.new('RGBA', img.size)
        out.paste(img, mask=ImageChops.multiply(mask.resize(img.size, Image.LANCZOS), img.getchannel('A')))
        out = out.crop(out.getbbox())
        return out.resize((round(out.width * size), round(out.height * size)), Image.LANCZOS)

    stall = Image.new('RGBA', (2000, 2000))
    cut_out = part('tiltyard', STALL)
    stall.paste(cut_out, (min(x for x, _ in STALL), min(y for _, y in STALL)))
    a = np.asarray(stall).astype(float)
    # Green cloth turns red. The awning's cream and its dark outline stay.
    cloth = Image.new('L', stall.size)
    ImageDraw.Draw(cloth).polygon(AWNING, fill=255)
    green = np.clip((a[..., 1] - a[..., 0] - 8) / 22, 0, 1) * (np.asarray(cloth) > 0)
    red = np.stack([a[..., 1] * 1.32, a[..., 0] * 0.8, a[..., 0] * 0.55], -1)
    a[..., :3] = a[..., :3] * (1 - green[..., None]) + red * green[..., None]
    stall = Image.fromarray(a.clip(0, 255).astype('uint8'))
    # The lances and shields come down, and wood and stone lie on the counter.
    arms = Image.new('L', stall.size)
    for line in ARMS:
        ImageDraw.Draw(arms).polygon(line, fill=255)
    top = stall.copy()
    stall = heal(stall, np.asarray(arms) > 0)
    stall.alpha_composite(part('lumbermill', LOGS, 0.86), (826, 728))
    stall.alpha_composite(part('stone-works', BLOCKS, 0.86), (700, 778))
    # The awning hangs in front of all that is for sale.
    stall.paste(top, mask=ImageChops.multiply(cloth, top.getchannel('A')))

    # Trodden earth with a ragged edge of grass.
    rng = np.random.default_rng(8)
    rough = lambda n: np.asarray(Image.fromarray(rng.random((n, n)).astype('float32')).resize(stall.size, Image.BICUBIC)) - 0.5
    yy, xx = np.mgrid[0:2000, 0:2000]
    edge = np.hypot((xx - 835) / 385, (yy - 1010) / 165) + rough(90) * 0.16 + rough(34) * 0.12
    light = (rough(60) * 26 + rough(160) * 22)[..., None]
    sand = np.clip((0.8 - edge) / 0.05, 0, 1)[..., None]
    paint = np.array([122, 146, 52.]) * (1 - sand) + np.array([208, 166, 102.]) * sand + light
    ground = Image.fromarray(np.concatenate([paint, np.clip((1 - edge) / 0.07, 0, 1)[..., None] * 255], -1).clip(0, 255).astype('uint8'), 'RGBA')
    shade = Image.new('L', stall.size)
    ImageDraw.Draw(shade).polygon([(560, 1040), (700, 1105), (1090, 960), (1150, 900), (1190, 925), (1120, 1000), (730, 1135)], fill=90)
    ImageDraw.Draw(shade).ellipse((930, 1085, 1130, 1150), fill=90)
    ground.alpha_composite(Image.merge('RGBA', [Image.new('L', stall.size, v) for v in (70, 44, 20)] + [shade.filter(ImageFilter.GaussianBlur(7))]))
    ground.alpha_composite(stall)
    ground.alpha_composite(part('stone-works', BARROW), (900, 945))
    save(fit(ground.crop(ground.getchannel('A').point(lambda v: 255 if v > 30 else 0).getbbox()), 480), 'b-market')


def rocks():
    out = []
    for name, box in (('menu-mock.jpg', (78, 950, 296, 1076)), ('menu-background.jpg', (70, 1445, 250, 1540)), ('menu-background.jpg', (872, 1550, 1050, 1680))):
        img = load(name).crop(box)
        img = img.resize((img.width * 2, img.height * 2), Image.LANCZOS)
        out.append(cut(img, lambda r, g, b: np.maximum(np.maximum(r, g), b) - np.minimum(np.minimum(r, g), b) > 44, soft=0.9, erode=1, one=True))
    return out


def fill(a, mask):
    """Like heal, but coarse to fine, so it also closes wide holes."""
    if min(mask.shape) > 24:
        h, w = mask.shape[0] // 2 * 2, mask.shape[1] // 2 * 2
        keep = (~mask[:h, :w]).astype(float)
        quad = lambda v: v[0::2, 0::2] + v[1::2, 0::2] + v[0::2, 1::2] + v[1::2, 1::2]
        n = quad(keep)
        small = quad(a[:h, :w] * keep[..., None]) / np.maximum(n, 1)[..., None]
        small = fill(small, n == 0)
        up = np.asarray([np.asarray(Image.fromarray(small[..., i].astype('float32')).resize((a.shape[1], a.shape[0]), Image.BILINEAR)) for i in range(3)])
        a = np.where(mask[..., None], up.transpose(1, 2, 0), a)
    else:
        a = np.where(mask[..., None], a[~mask].mean(0) if (~mask).any() else 128, a)
    for _ in range(24):
        q = np.pad(a, ((1, 1), (1, 1), (0, 0)), 'edge')
        a = np.where(mask[..., None], (q[:-2, 1:-1] + q[2:, 1:-1] + q[1:-1, :-2] + q[1:-1, 2:]) / 4, a)
    return a


# Everything that stands on the painted hill, as ellipses (centre, radii). It is lifted off so
# that the game can place buildings and trees where they do not cover one another.
STANDING = [
    (350, 236, 34, 58), (392, 272, 44, 28), (322, 290, 24, 14), (472, 250, 34, 18), (155, 296, 44, 62), (205, 342, 46, 20),
    (132, 408, 60, 26), (30, 490, 58, 74), (92, 545, 56, 26), (279, 482, 74, 50), (105, 617, 60, 54), (110, 382, 40, 30), (160, 652, 62, 44), (282, 636, 60, 84), (350, 700, 76, 34),
    (436, 610, 42, 24), (425, 744, 66, 46), (396, 365, 22, 68), (430, 335, 34, 26), (625, 370, 186, 150), (780, 430, 52, 62), (585, 480, 130, 22), (795, 345, 50, 36),
    (865, 218, 48, 62), (950, 266, 60, 42), (900, 312, 34, 24), (850, 420, 24, 72), (884, 392, 40, 28), (890, 472, 58, 20), (815, 590, 172, 104),
    (740, 718, 48, 68), (800, 768, 60, 26), (1000, 518, 44, 34), (995, 438, 34, 20), (1088, 384, 40, 18), (1175, 446, 56, 78), (1220, 502, 40, 24),
    (1165, 562, 48, 34), (1100, 645, 68, 56), (1030, 684, 100, 52), (1010, 566, 84, 52), (918, 734, 50, 36), (795, 252, 16, 10), (668, 196, 44, 40),
]
PATHS = [([(262, 338), (330, 360), (430, 400)], 74), ([(1040, 340), (960, 356), (820, 400)], 74), ([(430, 400), (440, 500), (620, 540), (800, 500), (820, 400)], 120),
         ([(620, 420), (620, 540)], 300), ([(440, 500), (330, 545), (190, 575)], 84), ([(600, 540), (604, 640), (600, 742)], 112), ([(800, 500), (940, 540), (1070, 590)], 100)]
STRETCH = (330, 640, 200)


TREE = [(120, 172), (150, 118), (205, 76), (283, 57), (375, 66), (442, 122), (473, 188), (472, 218), (505, 244), (550, 362), (540, 470), (452, 578), (352, 620),
        (356, 700), (368, 762), (342, 768), (286, 798), (238, 768), (250, 700), (253, 616), (210, 606), (98, 532), (54, 425), (60, 312), (120, 244)]


def tree(v):
    """One painted tree without its ground, from an outline traced at five times its size."""
    img = v.crop((222, 550, 342, 716)).resize((600, 830), Image.LANCZOS)
    m = Image.new('L', img.size, 0)
    ImageDraw.Draw(m).polygon(TREE, fill=255)
    img.putalpha(m.filter(ImageFilter.GaussianBlur(2)))
    return fit(img.crop(img.getbbox()), 330)


def village():
    v = load('village-mock.jpg').crop((0, 0, 1247, 863))
    a = np.asarray(v).astype(int)
    yy, xx = np.mgrid[0:863, 0:1247]
    save(tree(v), 'd-tree')
    a = np.asarray(v.convert('RGB')).astype(float)
    # The drawn-in button and counters. Sky closes over them above the far hills, field below.
    ui = ((xx < 316) & (yy < 176)) | ((xx > 1077) & (yy < 226))
    far = np.where(xx < 600, 152 + 7 * np.sin(xx / 31) + 4 * np.sin(xx / 13), 178 - 5 * np.sin(xx / 40))
    field = yy > far
    town = (xx > 900) & (xx < 1077) & (yy < 190)
    sky, field_fill = fill(a, ui | field | town), fill(a, ui | ~field | town)
    side = np.clip((yy - far) / 7 + 0.5, 0, 1)[..., None]
    rim = np.asarray(Image.fromarray((ui * 255).astype('uint8')).filter(ImageFilter.GaussianBlur(3))).astype(float)[..., None] / 255
    rim = np.where(town[..., None], 0, np.maximum(rim, ui[..., None]))
    a = (field_fill * side + sky * (1 - side)) * rim + a * (1 - rim)
    hole = (xx > 418) & (xx < 502) & (yy > 396) & (yy < 504)
    for cx, cy, rx, ry in STANDING:
        hole |= np.hypot((xx - cx) / rx, (yy - cy) / ry) < 1
    # The painted paths go as well: the game lays its own to whatever has been built.
    for line, wide in PATHS:
        m = Image.new('L', (1247, 863), 0)
        ImageDraw.Draw(m).line(line, fill=255, width=wide, joint='curve')
        for x, y in line:
            ImageDraw.Draw(m).ellipse((x - wide / 2, y - wide / 2, x + wide / 2, y + wide / 2), fill=255)
        hole |= np.asarray(m) > 0
    # The brow of the hill keeps its line: what is above it and below it are filled apart.
    brow = np.interp(np.arange(1247), *np.array([(0, 420), (60, 345), (120, 312), (200, 285), (300, 250), (400, 230), (500, 221), (590, 216), (750, 220), (830, 230), (930, 252), (1010, 266), (1247, 420)]).T)
    hill = yy >= brow
    low, high = fill(a, hole | ~hill), fill(a, hole | hill)
    side = np.clip((yy - brow) / 3 + 0.5, 0, 1)[..., None]
    a = np.where(hole[..., None], low * side + high * (1 - side), a)
    # A few tufts from the open grass, so that the cleared ground is not bare.
    rng = np.random.default_rng(4)
    soft = np.asarray(Image.fromarray(a.clip(0, 255).astype('uint8')).filter(ImageFilter.GaussianBlur(14))).astype(float)
    tufts = [(a[y - 24:y + 24, x - 34:x + 34] - soft[y - 24:y + 24, x - 34:x + 34]).copy() for x, y in ((235, 410), (1060, 405), (505, 645), (120, 497), (470, 560))]
    fy, fx = np.mgrid[-24:24, -34:34]
    fade = np.clip(1.6 - 1.6 * np.hypot(fx / 34, fy / 24), 0, 1)[..., None]
    for _ in range(46):
        x, y = int(rng.integers(90, 1150)), int(rng.integers(300, 760))
        if hole[y - 20:y + 20, x - 30:x + 30].all():
            t = tufts[rng.integers(len(tufts))]
            a[y - 24:y + 24, x - 34:x + 34] += fade * (t if rng.random() < 0.5 else t[:, ::-1])
    # More room to build: the middle of the hill is drawn out downwards.
    y0, y1, more = STRETCH
    img = Image.fromarray(a.clip(0, 255).astype('uint8'))
    out = Image.new('RGB', (1247, 863 + more))
    out.paste(img.crop((0, 0, 1247, y0)), (0, 0))
    out.paste(img.crop((0, y0, 1247, y1)).resize((1247, y1 - y0 + more), Image.LANCZOS), (0, y0))
    out.paste(img.crop((0, y1, 1247, 863)), (0, y1 + more))
    out.save(OUT / 'village-bg.webp', quality=84, method=4)


# ---------------------------------------------------------------- results
def results():
    """The pieces of the results panel, so it can be laid out for a narrow screen."""
    p = load('results-panel.webp')
    a = np.asarray(p).astype(int)

    # The bare panel: its corners and plain edges, without the parts drawn in the middle.
    def join(parts, axis, over=24):
        out = parts[0].astype(float)
        for q in parts[1:]:
            q = q.astype(float)
            t = np.linspace(0, 1, over).reshape((over, 1, 1) if axis == 0 else (1, over, 1))
            if axis == 0:
                out = np.concatenate([out[:-over], out[-over:] * (1 - t) + q[:over] * t, q[over:]])
            else:
                out = np.concatenate([out[:, :-over], out[:, -over:] * (1 - t) + q[:, :over] * t, q[:, over:]], 1)
        return out
    rows = join([a[318:800], a[1052:1238]], 0)
    bare = join([rows[:, 48:474], rows[:, 1526:1952]], 1)
    img = Image.fromarray(bare.clip(0, 255).astype('uint8'))
    save(img.resize((img.width // 2, img.height // 2), Image.LANCZOS), 'panel', 90)

    def piece(name, box, outline=None, test=None, width=None):
        img = p.crop(box)
        q = np.asarray(img).astype(int)
        m = np.asarray(img)[..., 3] > 200
        if outline:
            shape = Image.new('L', img.size, 0)
            ImageDraw.Draw(shape).polygon([(x - box[0], y - box[1]) for x, y in outline], fill=255)
            m &= np.asarray(shape) > 0
        if test:
            m &= test(q[..., 0], q[..., 1], q[..., 2])
        m = grow(~grow(~m, 1), 1)
        img.putalpha(Image.fromarray(((~grow(~m, 1)) * 255).astype('uint8')).filter(ImageFilter.GaussianBlur(0.9)))
        save(img.resize((width, round(img.height * width / img.width)), Image.LANCZOS), name, 90)

    warm = lambda r, g, b: r > b + 14
    half = [(1000, 240), (800, 246), (645, 263), (632, 282), (620, 266), (570, 288), (560, 304), (567, 330), (520, 322), (480, 332), (528, 392), (486, 478), (600, 468), (640, 466), (664, 452), (664, 400), (700, 404), (707, 390), (722, 398), (860, 388), (1000, 386)]
    piece('r-ribbon', (476, 236, 1524, 480), half + [(2000 - x, y) for x, y in half[::-1]], warm, 700)
    piece('r-shield', (756, 444, 1244, 812), None, warm, 488)
    piece('r-best', (300, 842, 574, 934), None, warm, 274)
    piece('r-streak', (644, 834, 980, 928), None, warm, 336)
    half = [(1000, 1090), (712, 1090), (690, 1124), (668, 1136), (664, 1156), (646, 1180), (648, 1200), (666, 1222), (670, 1242), (690, 1252), (710, 1283), (1000, 1283)]
    piece('r-again', (642, 1086, 1358, 1287), half + [(2000 - x, y) for x, y in half[::-1]], None, 600)
    # The plank, bare, and the arrow from it turned to point left.
    piece('plank', (1532, 1274, 1942, 1380), None, None, 330)
    wood = Image.open(OUT / 'plank.webp').convert('RGBA')
    q = np.asarray(wood.crop((248, 14, 312, 66))).astype(int)
    dark = np.clip((330 - q[..., 0] - q[..., 1]) / 60, 0, 1)
    arrow = Image.fromarray(np.dstack([np.full(q.shape[:2] + (3,), (92, 52, 22), int), dark * 255]).astype('uint8'), 'RGBA').transpose(Image.FLIP_LEFT_RIGHT)
    save(arrow.crop(arrow.getchannel('A').point(lambda v: 255 if v > 90 else 0).getbbox()), 'plank-arrow')
    left = wood.crop((0, 0, 165, wood.height))
    wood.paste(left.transpose(Image.FLIP_LEFT_RIGHT), (165, 0))
    save(wood, 'plank', 90)

    # The pause and settings panels share all that, and add their own switches and a second plank.
    p = load('pause-panel.jpg')
    piece('switch-cream', (1208, 542, 1570, 690), None, lambda r, g, b: r > b + 22, 300)
    piece('r-anew', (188, 1316, 610, 1422), None, lambda r, g, b: r > 40, 330)
    p = load('settings-panel.jpg')
    piece('switch-gold', (1222, 558, 1500, 696), None, lambda r, g, b: r > b + 22, 260)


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


def golden_stone(full):
    """The Village's stone off the map, gilded, to lie over the stone of any stage that can be paid for."""
    k, (x, y) = full.width / 980, (304, 1566)
    box = [round(k * v) for v in (x - 45, y - 28, x + 45, y + 36)]
    cut = full.convert('RGB').crop(box).resize((360, 256), Image.LANCZOS)

    def shape(over):
        mask = Image.new('L', (1440, 1024))
        draw = ImageDraw.Draw(mask)
        # From the round top down to its wider foot.
        for u in np.linspace(0, 1, 40):
            at, wide, high = 24.6 + 9.2 * u, 36.2 + 3.4 * u + over, 19 + u + over
            draw.ellipse([16 * v for v in (44.2 - wide, at - high, 44.2 + wide, at + high)], fill=255)
        return mask.resize((360, 256), Image.LANCZOS)

    light = np.asarray(cut.convert('L')).astype(float)
    ramp = ([0, 45, 95, 130, 165, 185, 215], [(58, 26, 6), (92, 44, 8), (196, 120, 20), (232, 160, 32), (255, 208, 70), (255, 226, 112), (255, 246, 190)])
    gold = np.stack([np.interp(light, ramp[0], [c[i] for c in ramp[1]]) for i in range(3)], -1)
    out = Image.fromarray(gold.round().astype('uint8')).convert('RGBA')
    # Its dark edge is laid a little wider, so that no grey shows round it.
    edge = Image.new('RGBA', out.size, (58, 26, 6, 255))
    edge.paste(out, mask=shape(-0.6))
    edge.putalpha(shape(1.4))
    out = edge
    save(out.resize((180, 128), Image.LANCZOS), 'map-gold', 92)


def stage_map():
    """The map of the ten stages, off its white sheet, and the two icons."""
    sheet = load('stage-map.jpg')
    full = cut(sheet, lambda r, g, b: (r > 232) & (g > 228) & (b > 218), one=True)
    print('map', full.size, 'from', sheet.size)
    save(full, 'map', 86)
    golden_stone(full)
    icons = load('map-icons.webp')
    for name, box in {'map-button': (0, 0, 1050, 1125), 'notice': (1050, 0, 2000, 1125)}.items():
        img = icons.crop(box)
        save(fit(img.crop(img.getchannel('A').point(lambda v: 255 if v > 8 else 0).getbbox()), 220), name, 92)


def river_rock():
    import paint_river
    paint_river.rock(OUT, rocks())


def hear_ye():
    import cut_scroll
    cut_scroll.scroll()


def badge():
    import cut_badge
    cut_badge.main()


def trumpeters():
    import cut_trumpeters
    cut_trumpeters.main()


def dragon():
    import cut_dragon_bars
    cut_dragon_bars.dragon_bars(save)


def piece(module, i):
    from importlib import import_module
    import_module(module).PIECES[i](OUT)


if __name__ == '__main__':
    import sys
    from functools import partial
    from multiprocessing import Pool
    from importlib import import_module
    stages = {'menu': menu, 'heroes': heroes, 'frame': frame, 'buildings': buildings, 'woodworks': woodworks, 'market': market, 'village': village, 'results': results, 'world': world, 'map': stage_map, 'buttons': tinted_buttons, 'side': side_village, 'daily': daily_challenge, 'endless': endless_mode, 'kingdom': kingdom, 'social': social, 'signs': menu_signs, 'post': signpost, 'scroll': hear_ye, 'badge': badge, 'dragon': dragon, 'trumpeters': trumpeters}
    # A painted stage is many separate pieces, done side by side.
    pieces = lambda *modules: [partial(piece, m, i) for m in modules for i in range(len(import_module(m).PIECES))]
    painted = {'river': [river_rock] + pieces('paint_river'), 'stages': pieces('paint_ground', 'paint_platforms', 'paint_scenery')}
    picked = []
    for n in sys.argv[1:] or [*stages, *painted]:
        picked += painted.get(n) or [stages[n]]
    with Pool(min(6, len(picked))) as pool:
        for job in [pool.apply_async(fn) for fn in picked]:
            job.get()
