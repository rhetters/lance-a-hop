# Lance-a-Hop: working here

A free iPhone and Android game in the making (three.js, plain JavaScript, Vite). Until the apps are out it is
hosted on the web for the owner's testers only. All code,
docs and most assets are made by AI. **The owner dictates and does not write code**: decide the technical
questions yourself, keep replies short and plain, and ask only about taste, money or going live.

**Starting a new session, or asked to "work on Lance-a-Hop"? Read `docs/pick-up.md` first.** It says where things stand and what is next.

## Rules that must hold

1. **`main` is live.** A push to it reaches the testers in a minute or two. Work on another branch, and merge or
   push to `main` only when the owner says so.
2. **Never change how the jumping feels** unasked: `JUMP`, `GEN`, `SCORE`, `RALLY`, `CAMERA` and `POSE` in
   `src/data/config.js`, and `src/sim/jump.js`.
3. **Players' saves must keep working.** The key `lance-a-hop.v2` and the meaning of its fields stay. A new
   field gets a default in `src/platform/save.js`; an old one is converted in `clean()` there.
4. **Songs keep their web addresses** (`SONG_FILES` in `vite.config.js`). Phones run a saved copy of the
   game for one visit after an update, and it still asks for the old ones.
5. **The game is whole without a connection**, songs and leaderboard aside. Nothing is loaded from another site.
6. **Anything that depends on the device goes in `src/platform/`**, nowhere else. See `docs/phone-apps.md`.
7. **The store apps** are begun, and how to build them is in that document. Never upload one, or choose a price or an account setting, unasked.
8. **A change to the rules (`src/sim`, `config.js`) must also be deployed to the leaderboard's server**
   (`docs/leaderboard.md`).
9. **Words in the game** are short and easy to read, with a touch of the medieval but no thou, thy or -eth, and with no exclamation marks, emoji or em
   dashes (`docs/game-design.md`). `tests/review.test.js` checks all of `src/`, comments too.
10. **The coin and chain recordings may ship inside the game but not be handed out as sounds** (`docs/art-and-sound.md`).

## Folders

```
index.html            every screen's markup
src/main.js           joins everything: the loop, what each button does, what each event sets off
src/side-quest.js     the same for the side quests; side-games.js lists them
src/tutorial.js       How to Play, run as a side quest
src/race.js           the same for a race among friends (docs/races.md)
src/kingdom.js        gifts to Expand the Kingdom, between the page and the server
src/badge.js          the badge for a gift to the maker, the same way (docs/badge.md)
src/roads.js          the roads for quests that the leaderboard's server hands out
src/data/             numbers, prices, heroes, buildings, stages, notices. Most changes start here
src/sim/              the rules. No screen, no sound; runs in tests
src/render/           the 3D picture
src/ui/               menus, pages, counters. styles/ has one file to a screen
src/audio/            effects, songs
src/platform/         the device: input, saving, leaving and returning, offline
src/assets/           what ships: art, models, fonts, sounds, music
server/               the leaderboard's server
android/, ios/        the store apps around the game (docs/phone-apps.md)
public/               app icons and the web manifest
art/                  what does NOT ship: paintings and models as delivered, and tools/ that turn them into src/assets
tests/                unit tests
docs/                 the guides listed in README.md
```

## Checking a change

- `npm test`, then `npm run build`. Both take seconds, and the deploy runs them again.
- Then look at it in a browser at phone size (375 x 812, and 320 x 568 for tight layouts). Tests do not see looks.
- On the dev server, `?debug` shows frame time and opens `window.lah`; with it, `&world=7` starts in stage 7,
  `&trumpet` a hop before its first trumpeter, `&gate` at its first platform (alone, a quest from the very start), `&world=10&last` three hops from the Grail, `&world=11` and up Endless Mode (`docs/endless.md`), `&seed=42` fixes the road, and
  `&deeds` gives a new profile fifteen achievements that wait to pay in (use a private window). `?sides` is a newcomer with a full purse, for whom
  the side quests open one after another, and saves nothing. `?kingdom` shows a finished Camelot
  with Expand the Kingdom and pretend totals, and saves nothing. `?badge` shows a board with the Contributor badge, and with `&pay` the gift page with a pretend shop, and saves nothing.
- Pictures in `src/assets/art` are mostly made by scripts. Change the script or the painting, not the output.

## Keeping it tidy

- Delete what a change leaves unused: code, styles, pictures, tests. Git remembers it.
- One home for each fact. Numbers live in `src/data`; docs name the constant and do not copy a list of values.
- When the owner changes a rule, rewrite the passage in `docs/game-design.md`. Do not add a dated section that
  overrides an older one.
- Comments say why, not what. Split a file when it covers two subjects.
