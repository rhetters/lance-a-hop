# Lance-a-Hop

*A Most Bouncing Tale of Camelot.* Hold to gather thy courage, release to leap, and build Camelot from a muddy hamlet into a kingdom.

**No build step.** The repository root is the website: plain ES modules, with three.js and the fonts bundled in `vendor/` and `fonts/`. There is nothing to `npm install`.

## Put it on GitHub Pages

1. **Clear out the old repo first.** The previous version used Vite (`vite.config.js`, `package-lock.json`, `public/`, `dist/`, the old `src/` files). Delete them all so stale files don't linger.
2. Unzip `lance-a-hop.zip` and upload **the contents** of the `lance-a-hop/` folder so that `index.html`, `src/` and `.github/` sit at the **top** of the repository, not inside a subfolder.
   - Hidden folders such as `.github` are easy to miss. If you upload through the web UI, drag the folder contents in, or create `.github/workflows/deploy.yml` by hand by pasting in the file contents.
3. **Settings → Pages → Source: GitHub Actions.**
4. Push to `main`. The **Test and deploy** workflow runs the tests (no installs) and then publishes the site. Both jobs should turn green.
5. Open `https://<you>.github.io/<repo>/` and hard-refresh.

*Fallback:* because there's no build, you can also use **Source: Deploy from a branch → `main` / root**. If you do, delete `.github/workflows/deploy.yml` so a failing deploy job doesn't run alongside it.

## Run locally

```bash
node tools/serve.mjs      # http://localhost:5173
npm test                  # 15 dependency-free tests (node:test)
npm run sw                # regenerate sw.js after adding/removing files
```

Opening `index.html` straight from disk (`file://`) will **not** work, because browsers block ES modules there. Use the little server above, or any static server.

## The game loop

| Screen | What it does |
|---|---|
| **Quest** | Pick thy champion, read the three **Royal Decrees**, then *Venture Forth!* |
| **People** | Recruit heroes with **Prestige**. Locked heroes appear as silhouettes with their requirement. |
| **Village** | Spend materials on buildings and **Town Hall** upgrades: Hamlet → Village → Town → City → Kingdom. |

**Materials:**
- **Wood** comes from Sir Lance-a-Hop's runs.
- **Stone** comes from Mini Merlin's runs.
- **Gold** comes from Princess Pounce's runs.
- King Arthur gathers all three.

**Prestige** comes from landing under **Royal Arches** (banners unfurl, trumpets sound) and from fulfilling decrees.

| Hero | Gathers | To recruit |
|---|---|---|
| Sir Lance-a-Hop | Wood | Starting hero |
| Mini Merlin | Stone | Build a Mage Tower + 8 Prestige |
| Princess Pounce | Gold | Plant the Rose Bower + 20 Prestige |
| King Arthur | All three, and double arch Prestige | Proclaim the Kingdom (Hall Lv 5) + 50 Prestige |
| Sir Gallop-ahad, Sir Perci-vault, Lady of the Leap, Uther Bouncedragon, Morgan le Leap | — | Rumoured (silhouette teasers for later) |

All costs, perks and tiers live in `src/data.js`. Jump feel, squish, gaps and arch frequency live in `src/config.js`.

## Debug URL flags

- `?auto`: the game plays itself.
- `?seed=7`: a fixed level layout.
- `?rich`: 999 of everything.
- `?screen=village|people|quest|game`: jump straight to a screen.
- `?world=0-9`: the menu backdrop palette.
- `?nosw`: skip the service worker.

## Project layout

```
index.html, css/, fonts/, icons/, manifest.webmanifest, sw.js
vendor/three/            three.js r187 (MIT), minified
src/main.js              boot, navigation, input, render loop
src/game.js              run controller: jumps, landings, pickups, arches, decrees
src/sim/                 pure simulation (rng, platform generation, scoring), unit tested
src/state.js             save data + economy rules, unit tested
src/data.js              heroes, buildings, tiers, worlds, decrees, Elizabethan text
src/render/              hero builder, platforms & arch, effects, game view, village diorama, portraits
src/platform/audio.js    fully synthesised Web Audio SFX + lute music
src/ui/                  DOM screens, HUD, fly-to-counter animations, icons
tests/                   node:test suites
```

## Known limits

- Not yet tested on a real iPhone (frame rate, audio with the silent switch, home-screen install).
- iOS Safari ignores the vibration API, so **Haptics** only does something on Android.
- The service worker (offline play) only registers over HTTPS, which GitHub Pages provides.
