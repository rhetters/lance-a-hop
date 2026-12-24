# Lance-a-Hop

One-thumb endless precision jumper for iPhone, shipped as an installable web app.
Hold to charge, release to hop, and gather wood, stone and Prestige to raise a hamlet into a kingdom. The full design spec, including the Camelot phase (Section 22), is in [`docs/Lance-a-Hop_Game_Design.md`](docs/Lance-a-Hop_Game_Design.md).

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
| `?debug` | Shows frame time, seed, and platform index. All of these work only on the local dev server |
| `?debug&world=7` | Starts in world 7, 6 platforms past its gate (palette fully faded in) |
| `?debug&world=7&gate` | Starts on world 7's gate platform |
| `?debug&world=10&last` | Starts three hops from the Grail |
| `?debug&seed=42` | Fixed seed, for reproducing a layout |
| `?debug&gate&seed=13` | World 1 from platform 0, with a bundle on platform 4 and a Royal Arch on platform 6 |

## Project layout

```
src/
  config.js            every tuning value (spec Section 18), plus arch, pickup and squish values
  heroes.js            the 9 heroes, the buildings and 5 Town Hall tiers, with their costs
  worlds.js            the 10 worlds: palettes, platform object names, audio base notes, contrast helpers
  sim/                 pure simulation, no DOM, testable with a seed
    rng.js             mulberry32 and hashing
    jump.js            charge, hop, arc, landing resolution
    generation.js      seeded endless platform sequence
    scoring.js         score, streak, Rally
    simulation.js      run state machine (idle, charging, flying, landing, falling, results)
    tumble.js          where and how a missed hop ends
    progress.js        building, recruiting and Town Hall upgrades (pure, tested)
  render/              Three.js
    kit.js             geometry helpers, merges each object into one draw call
    stages.js          what each of the ten stages is painted with: ground, platforms, gateway, scenery
    knight.js          the knight, poses, lance planting
    effects.js         landing puffs, perfect ring, Rally ribbon, fall splash and stars
    props.js           Royal Arch with unrolling banners, wood and stone bundles
    painted.js         painted platforms, gateways and scenery; ground.js draws the ground under them
    hero-model.js      sculpted heroes: loading, plume and cape sway, painted lance
    weapons.js         what each hero carries, where it is held and how it is aimed
    scene.js           camera, lights, palette cross-fade, pooling, platform squish
  audio/audio.js       effects made with Web Audio, coin samples from src/sounds, and the songs
  ui/                  menu, People, Village, HUD, map, notices, pause, settings, results
    notices.js         the scroll on the menu: tidings, and the gift link once there is one
    map-spots.js       where each stage lies on the painted map (src/art/map.webp)
  platform/            input, persistence, service worker template
  fonts/               bundled woff2 files and their OFL licences
public/                manifest and app icons
scripts/make_icons.py  regenerates the app icons from code-drawn shapes
tests/                 unit tests
docs/                  design spec
```

## Camelot phase

Built on the first build without changing the jump, camera, spacing, worlds or knight. Details are in spec Section 22.

- **Main menu**: the painted valley with your hero on the stumps, and People, Quest and Village signs. The Village sign shows your current tier.
- **Platform squish.** The platform sinks a little as you brace and rings after each landing.
- **Royal Arches** every 9 to 14 platforms, always lined up with the hop in and the hop out. Landing beneath one unrolls two banners, sounds the trumpets and pays Prestige (more for a perfect landing).
- **Wood and stone** bundles on about a third of platforms. Each one flies to its counter at the top right.
- **Gold.** Every point of a run is paid out as gold at its end, and spent on the village and the first two recruits.
- **People.** Nine heroes who differ only in looks. Each needs a building first, then costs gold or Prestige.
- **Party.** Up to three ride together, and the next takes over when one falls. Spec Section 28 has the details.
- **Gathering.** The Woodworks lets wood appear and grows into the Lumbermill (+1 wood). The Stone Works lets stone appear and grows into the Quarry (+1 stone).
- **Village.** The Town Hall grows Hamlet, Village, Town, City, Kingdom, and each tier opens more buildings.
- **HUD.** Score top centre, a shield-shaped pause control top left that also holds settings (Sound, Music, Motion, Reset).

## Changing the art

The paintings live in `art/source`. Replace one, then run `python scripts/prepare_art.py` (needs Pillow and numpy) to cut the pieces again into `src/art`. Spec Section 23 has the details.

Sculpted heroes live in `art/models` as uncompressed GLB files facing +X. `python scripts/pack_hero.py lance` packs one into `src/models`; the joints of each hero's arms are in `RIGS` there and in `src/heroes.js`. A hero with no model there uses the plain code-built figure.

## Where this build departs from the spec

These were judgment calls. Each one is easy to revert in `src/config.js` or the noted file.

1. **Platform gaps.** The spec's formulas made platforms overlap. Its centre-to-centre ceiling starts at 2.0, but two radius-1 platforms plus the 0.45 minimum need at least 2.45. The soft-entry gaps (1.9 to 2.3) were also smaller than two 1.15 radii (2.3). Gaps are now generated rim to rim (0.8 to 1.3, growing 0.02 per platform) and then converted to centre distances, capped at Dmax minus 0.4. Breathers and long spans work as specified.
2. **Visible platforms.** Generation still runs 8 ahead, but only the next 2 are drawn, and each new one drops in. Your Leaplet screenshots only show the next one or two. Change `GEN.visibleAhead` to go back.
3. **Camera framing.** The view is sized by width (9.6 units across) instead of a fixed 10-unit height, so platforms fill the screen about the way they do in the screenshots. Yaw and pitch stay at 45 and 35 degrees. The top-face ellipse in the screenshots measures about 0.58, which matches a 35 degree pitch.
4. **Tall columns.** Platforms are columns standing in the hazard surface, like the reference. The hazard sits 1.35 units below the landing tops.
5. **Knight contrast.** No single armour tone can hold 3:1 against both the Mountain's near-white tops and the Mine or Cinder Keep's dark tops. The armour switches between a light steel and a dark steel per world. `tests/worlds.test.js` checks all 10 worlds.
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

- 74 unit tests pass. They cover jump math, landing resolution, reachability across 10,000 platforms from 24 seeds, scoring, Rally (fires on 5 and never on 4), backgrounding in every state, knight contrast, arch placement and payouts, pickups and what each building adds, building, recruiting and Town Hall tiers, save data, and a text scan for Section 3 (emoji, em dashes, banned words, exclamation marks, glyph count, CDN references, default fonts).
- Production build verified in headless Chromium: menu, play, pickups flying to their counters, an arch landing with banners and Prestige, the People page with portraits and silhouettes, the Village from Hamlet to Kingdom, pause, settings, results, and hero skins.
- **Not yet verified on a real iPhone:** 60 fps on iPhone 12 class hardware, audio output and silent-switch behaviour, home screen install, and rotation. Run those on a device before calling Section 19 done.
