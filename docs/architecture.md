# How the code fits together

Plain JavaScript modules, three.js for the 3D picture, ordinary HTML and CSS for everything laid over it.
Vite builds it. There is no framework. The only server is the leaderboard's.

## The layers

```
data  <-  sim  <-  render, ui, audio, platform  <-  main.js
```

- **`data`** holds facts and imports nothing outside itself.
- **`sim`** holds the rules. It never touches the page, the clock or `Math.random` (except to pick a seed), so
  tests can play whole quests.
- **`render`**, **`ui`** and **`audio`** show what happened. They change neither the run nor the save. `ui` is told
  what to show and calls back through the handlers given to `createUI`.
- **`platform`** is everything that depends on the device.
- **`main.js`** is the only file that knows all of them. A new button or event is joined up there.

## One frame

1. `main.js` steps the simulation in fixed ticks of 1/60 s, so the game is the same on every screen.
2. The simulation puts what happened in `sim.events` (`land`, `fall`, `arch` and so on).
3. `drainEvents` in `main.js` passes each on to the picture, the sound, the counters and the save.
4. `GameRenderer` draws, sliding between the last two ticks.

Modes of a run (`sim.mode`): `idle`, `charging`, `flying`, `landing`, `falling`, `joining` (the next of the party hops in), `asking` (all have fallen; waits for `goOn` or
`giveUp`), then `results` or `grail`.

Two things flow the other way: the picture tells the simulation where solid things, rivers and open sky are
(`sim.solids`, `sim.river`, `sim.sky`), so a fallen hero lies somewhere sensible.

## Where to make a change

| To change | Go to |
|---|---|
| A price, a hero, a building, a rank | `src/data/heroes.js`; a plot on the hill in `src/ui/plots.js` |
| Tidings on the scroll, what tips are called | `src/data/notices.js` |
| The Hear ye scroll and its pages | `src/ui/scroll.js`; the leaderboard has its own guide, `leaderboard.md` |
| What a stage is painted with | `src/render/stages.js` |
| How a stage meets the next | `src/render/ground.js` |
| What building, trading or recruiting does | `src/sim/progress.js` |
| Falls | `src/sim/tumble.js`, `src/sim/hole.js` |
| What a page shows | `src/ui/models.js` decides, `people-page.js` and `town-page.js` draw |
| The menu's moving picture | `src/ui/menu-stage.js` |
| Flying coins and counters | `src/ui/coins.js` |
| How a screen looks | its file in `src/ui/styles/` |
| The map and the coach | `src/ui/map-page.js`; fares in `src/data/heroes.js`, rules in `src/sim/progress.js` |
| How to Play | `src/tutorial.js` is run by `src/side-quest.js`; words, cards and numbers `src/data/tutorial.js`, rules `src/sim/tutorial.js`, picture `src/render/tutorial-field.js` |
| Red counts | `src/sim/news.js` adds them up, `beckons.css` makes them pulse |
| Side quests | `src/side-quest.js` runs them and `src/side-games.js` lists them; numbers `src/data/side-quests.js`, rules `src/sim/save-village.js`, `joust.js`, `bucket-brigade.js` and `dragon.js`, pictures `src/render/village-field.js`, `joust-field.js`, `brigade-field.js` and `dragon-field.js` (with `castle.js` and `dragon.js`) on the shared `field.js`. The dragon's strength on the screen is `setFoe` in `ui.js` and `foe.css` |
| The Daily | `src/daily.js` is run by `src/side-quest.js`; numbers and order `src/data/dailies.js`, rules `src/sim/course.js` and `range.js` (The Targets), pictures `src/render/range-field.js` and `src/render/course-field.js` with `course-tower.js`, `course-river.js`, `course-road.js` and `lanterns.js`. `?debug&daily=0` to `4` opens any of them |
| A song's volume or key | `src/audio/tunes.js` |
| A sound effect | `src/audio/audio.js` |
| What sinks, breaks, crumbles or drifts | `src/sim/twists.js`, drawn by `src/render/twisting.js`; numbers `TWIST` |
| Deeds and the player's level | `src/data/deeds.js`, `src/sim/record.js` |
| The picture to share | `src/ui/quest-picture.js` |
| A race or a quest among friends | `docs/races.md`: `src/race.js` in the game, `server/race.js` on the server, what can be raced on and numbers `src/data/race.js` |
| Anything saved | `DEFAULTS` and `clean` in `src/platform/save.js`, with a test |

## Things that are easy to break

- **Every ride is told again** by the server, and a quest also after the game was closed (`src/sim/replay.js`): quests from
  their seed, holds and waits, the Daily and side quests from the ticks on which the finger did something.
  Whatever changes how one goes must follow from those alone.
- **Order of the styles.** `styles/index.css` loads them in an order that counts: later wins, and `fit.css` (small
  and wide screens) stays last.
- **Hero models** come from `art/tools/pack_hero.py`, which stores weights for plume, cape and arms. The joints
  are in `RIGS` there and in `skin` in `heroes.js`, and must agree. Until a model has loaded, or if it never
  does, `plain-figure.js` stands in.
- **Pictures load a stage ahead** (`src/render/painted.js`). Only the first two are fetched at the start.
- **The service worker** is written at build time from `src/platform/sw-template.js` with a list of every file but
  the songs. Players get a new version on the visit after the one that fetched it.
- **Sound needs a tap** on iPhones. `openDoor` in `main.js` handles the browsers that insist.
