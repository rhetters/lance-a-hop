# Ironstride Sound Replacement Guide

Put your files in a folder called `sounds` next to `index.html`:

```
your-repo/
├── index.html
└── sounds/
    ├── jump.mp3
    ├── coin.wav
    └── ...
```

- Name each file exactly as listed below. Use lowercase letters.
- Supported formats: `.mp3`, `.ogg`, `.wav`, `.m4a`
- You can replace as many or as few sounds as you want. Any sound without a file uses the built-in version.

> **Note:** Replacements only work once the game is on GitHub Pages. If you open `index.html` straight from your computer, it uses the built-in sounds.

## Sound effects (23)

| File name | When it plays |
|---|---|
| `jump` | Releasing a charged jump |
| `double-jump` | Tapping in mid-air to jump again |
| `land` | Landing on any platform |
| `coin` | Landing on a platform's centre coin. The game raises the pitch with each perfect landing in a row, so one plain coin chime is all you need. |
| `crack` | Landing on a crumbling platform as it starts to shake |
| `crumble` | A crumbling platform falling away |
| `wobble` | Teetering on a platform's edge before falling |
| `splash` | Falling into water (Graveyard, Harbor, Emberwood, Crystal Hollow, Frostfang) |
| `lava` | Falling into lava (Molten Keep) |
| `fall-void` | Falling off into the sky (Clockwork Spire, Nightfall Throne) |
| `armor-break` | Armor shattering when you fall |
| `platform-rise` | The next platform rising into view, and a crumbled platform coming back |
| `bounce` | Bounce-pad launch |
| `chest-appear` | A hidden chest appearing |
| `chest-open` | Landing on a chest to open it and get the armor upgrade |
| `gems` | Collecting the hidden gem treasure |
| `extra-life` | Collecting the hidden gold cup (extra life) |
| `life-lost` | Losing a life after falling with no armor |
| `bonk` | Hitting the side of a platform |
| `scan` | Pressing the gold eye button |
| `treasure-reveal` | A hidden treasure being revealed while scanning |
| `menu` | Taps on the title, map and pause screens |
| `thunder` | Lightning (Graveyard and Nightfall Throne) |

## Music (12)

These tracks loop:

| File name | Where it plays |
|---|---|
| `music-title` | Title screen |
| `music-map` | Quest map |
| `music-stage1` | Moonlit Graveyard |
| `music-stage2` | Sunken Harbor |
| `music-stage3` | Emberwood |
| `music-stage4` | Crystal Hollow |
| `music-stage5` | Frostfang Pass |
| `music-stage6` | Clockwork Spire |
| `music-stage7` | Molten Keep |
| `music-stage8` | Nightfall Throne |

These two play once:

| File name | When it plays |
|---|---|
| `jingle-clear` | Reaching the gate at the end of a stage |
| `jingle-gameover` | Losing your last life |
