# Lance-a-Hop

One-thumb endless precision jumper for iPhone, shipped as an installable web app.
Hold to charge, release to hop. The full design spec is in [`docs/Lance-a-Hop_Game_Design.md`](docs/Lance-a-Hop_Game_Design.md).

## Run it

Requires Node 20 or newer.

```bash
npm install
npm run dev        # local dev server, also reachable from your phone on the same Wi-Fi
npm test           # unit tests (Node's built-in runner, no extra dependencies)
npm run build      # production build in dist/, including the offline service worker
npm run preview    # serve the production build
```

The service worker only registers in production builds. To test offline play, use `npm run build && npm run preview`.

## Deploy to GitHub Pages

The workflow in `.github/workflows/deploy.yml` runs the tests, builds, and publishes `dist/` on every push to `main`.

1. Push the repo to GitHub.
2. Go to **Settings > Pages** and set **Source** to **GitHub Actions**.
3. Push to `main`. The URL shows up on the workflow run.

The build uses relative paths (`base: './'`), so it works under `https://<user>.github.io/<repo>/` with no config changes.

On iPhone: open the URL in Safari, tap Share, then **Add to Home Screen**. It launches fullscreen and plays offline after the first load.

## Debug flags

Not reachable from the normal UI.

| URL | Effect |
| --- | --- |
| `?debug` | Shows frame time, seed, and platform index |
| `?debug&world=7` | Starts in world 7, 6 platforms past its gate (palette fully faded in) |
| `?debug&world=7&gate` | Starts on world 7's gate platform |
| `?debug&seed=42` | Fixed seed, for reproducing a layout |

## Project layout

```
src/
  config.js            every tuning value (spec Section 18), one place
  worlds.js            the 10 worlds: palettes, platform object names, audio base notes, contrast helpers
  sim/                 pure simulation, no DOM, testable with a seed
    rng.js             mulberry32 and hashing
    jump.js            charge, hop, arc, landing resolution
    generation.js      seeded endless platform sequence
    scoring.js         score, streak, Rally
    simulation.js      run state machine (idle, charging, flying, landing, falling, results)
  render/              Three.js
    kit.js             geometry helpers, merges each object into one draw call
    objects.js         30 platform objects (3 per world), gate frames, background silhouettes
    knight.js          the knight, poses, lance planting
    effects.js         landing puffs, perfect ring, Rally ribbon, fall splash
    scene.js           camera, lights, palette cross-fade, pooling
  audio/audio.js       all sound synthesised with Web Audio, no sample files
  ui/                  TEMPORARY layout (see below)
  platform/            input, persistence, service worker template
  fonts/               bundled woff2 files and their OFL licences
public/                manifest and app icons
scripts/make_icons.py  regenerates the app icons from code-drawn shapes
tests/                 unit tests
docs/                  design spec
```

## UI is temporary

Spec Section 16 says you are designing the UI layout. `src/ui/ui.js`, `src/ui/styles.css`, and the markup in `index.html` are a minimal stand-in, marked TEMPORARY in the code. They cover the required data and behaviour: score, streak (shown at 2 or more), pause, results, settings, and reset with a confirm step. Replace them freely. The game only talks to the UI through the small API returned by `createUI()`.

## Where this build departs from the spec

These were judgment calls. Each one is easy to revert in `src/config.js` or the noted file.

1. **Platform gaps.** The spec's formulas made platforms overlap. Its centre-to-centre ceiling starts at 2.0, but two radius-1 platforms plus the 0.45 minimum need at least 2.45. The soft-entry gaps (1.9 to 2.3) were also smaller than two 1.15 radii (2.3). Gaps are now generated rim to rim (0.8 to 1.3, growing 0.02 per platform) and then converted to centre distances, capped at Dmax minus 0.4. Breathers and long spans work as specified.
2. **Visible platforms.** Generation still runs 8 ahead, but only the next 2 are drawn, and each new one drops in. Your Leaplet screenshots only show the next one or two. Change `GEN.visibleAhead` to go back.
3. **Camera framing.** The view is sized by width (9.6 units across) instead of a fixed 10-unit height, so platforms fill the screen about the way they do in the screenshots. Yaw and pitch stay at 45 and 35 degrees. The top-face ellipse in the screenshots measures about 0.58, which matches a 35 degree pitch.
4. **Tall columns.** Platforms are columns standing in the hazard surface, like the reference. The hazard sits 1.35 units below the landing tops.
5. **Knight contrast.** No single armour tone can hold 3:1 against both Frostmere's near-white tops and Candlemine or Cinder Keep's dark tops. The armour switches between a light steel and a dark steel per world. `tests/worlds.test.js` checks all 10 worlds.
6. **Display font.** Spec candidates were tested. Almendra's zero reads like an eye glyph at score size, so the display face is **Grenze Gotisch**. Text is **Alegreya Sans**, which reads better than Alegreya at small sizes. Both are SIL OFL 1.1, and the licences are in `src/fonts/`.
7. **Hop direction.** The knight aims at the next platform's centre from wherever it actually stands, so an off-centre landing does not also add a sideways miss.
8. **Rally start.** Rally begins after the fifth perfect landing resolves. That landing is not doubled. The next 8 landings are.
9. **Instancing.** Platform objects share cached geometry across pooled meshes, one draw call each, because every platform has its own tilt and tone. Shadows and effect puffs use `InstancedMesh`. A frame stays well under 100 draw calls.
10. **Hold timing.** Hold time is measured on the simulation clock, but with sub-tick precision. Otherwise the 60 Hz step would round every hold to 16.7 ms, which is too coarse for the smallest perfect zones.

## Still to calibrate on a phone

These are spec Section 2 items that cannot be checked from text or screenshots. Play Leaplet and this build side by side on the same phone, then adjust `src/config.js`:

- `JUMP.chargeTime`, `Dmin`, `Dmax`, flight time, and apex height (hop feel)
- `JUMP.perfectRadius` and `edgeForgiveness`
- `CAMERA.responseTime`, `followFraction`, `releaseBias`, and `viewWidth`
- What the bonus state actually does in the reference (Rally is currently: 8 landings, double score, wider edge forgiveness)

## Checked so far

- 33 unit tests pass. They cover jump math, landing resolution, reachability across 10,000 platforms from 24 seeds, scoring, Rally (fires on 5 and never on 4), backgrounding in every state, knight contrast, and a text scan for Section 3 (emoji, em dashes, banned words, exclamation marks, glyph count, CDN references, default fonts).
- Production build verified in headless Chromium. All 10 worlds render, and charge, hop, perfect landing, fall, results, settings, and pause all work.
- **Not yet verified on a real iPhone:** 60 fps on iPhone 12 class hardware, audio output and silent-switch behaviour, home screen install, and rotation. Run those on a device before calling Section 19 done.
