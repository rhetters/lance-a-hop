# Art and sound

`src/assets` is what ships. `art/` is what it is made from, and never ships. Most files in `src/assets/art` are
written by a script: change the painting or the script and run it again, not the output.

The tools need Python 3 with Pillow and numpy. Run them from the root of the repo.

## Pictures

| Made by | What |
|---|---|
| `python art/tools/prepare_art.py` | Everything cut or painted for `src/assets/art`. Add names to do only part: `menu signs heroes frame buildings woodworks market village results world map signs post dragon trumpeters river stages` |
| `python art/tools/make_coins.py` | The gold coin and the bag |
| `python art/tools/make_dragon.py` | The dragon of Slay a Dragon, sculpted and painted in code, and its face for the list |
| `node art/tools/store/play.mjs`, then `frame.mjs` | Pictures of the game for the store page |
| `node art/tools/video/film.mjs <name>` | The upright videos for the pages, from real play (`docs/marketing.md`) |
| `python art/tools/store/pages.py` | The profile picture and headers for the pages, in `art/social` |
| `python art/tools/make_icons.py` | The app icons for the web, iPhone and Android, from `art/paintings/app-icon.jpg` |

- `art/paintings` holds the owner's paintings as delivered. `*-mock.jpg` are pictures of whole screens, and pieces
  are cut from them too.
- `paint_river.py`, `paint_ground.py`, `paint_platforms.py` and `paint_scenery.py` paint stages 2 to 10 in the same
  manner. `prepare_art.py` runs them.
- The code finds a picture by its file name through `src/assets/art.js`. Starts of names: `hero-` portraits, `b-`
  buildings and `hall-` the great hall, `btn-` buttons, `r-` the end panel, `tok-` counters, `g-` ground. Scenery has a
  letter for its stage, listed in `src/render/stages.js` (`d-` Village, `w-` River, `f-` Fields and so on).
- Running a script on another computer can change a few files by a hair, because Pillow versions differ. Commit
  only the pictures you meant to change.

- `horn-` are the trumpeters beside the road, cut from the owner's sheet `art/paintings/trumpeters.jpg` (made with Gemini) by `cut_trumpeters.py`.
  The sheet has none for the Ramparts: the one of the Village stands in, in blue on a piece of wall. The same script paints the ripples about the boat, the mud
  round the man in the Marsh and the snow on the rock. The notes are drawn by the game.

## Heroes

`art/models/<id>.glb` is the sculpted figure, uncompressed and facing +X.
`python art/tools/pack_hero.py <id>` packs it into `src/assets/models`. The joints are in `RIGS` in that script and in
`skin` in `src/data/heroes.js`. Weapons are built in code (`src/render/weapons.js`).

## Sounds

| File in `src/assets/sounds` | From |
|---|---|
| `coin-1`, `coin-2`, `coins-few`, `coins-bag`, `coins-spend` | Recordings by CB Sound Design, "Essential Sounds Vol.01 Coins", in the Sonniss GDC 2023 bundle. Cut by `art/tools/make_coin_sounds.py` from the originals, which are not in the repo |
| `gift` (a gift has been paid; the music fades away under it) | Pixabay, chosen by the owner |
| `chains` (the locked plank of the side quests swings) | A recording by InspectorJ, "Essentials 04 Chains", `CHAINMvmt_InsJ_Chains_Metal_Movement_Distant_Very-Short_03-01`, in the same bundle. Cut by `art/tools/make_chain_sound.py` |
| `long-fall`, `chime`, `tada`, `big-bubble` | Pixabay, chosen by the owner |

All other effects are made in code in `src/audio/audio.js`. Songs were chosen by the owner on Pixabay; how to name and add one is in
`src/assets/music/README.md`.

## Licences

- **Coin and chain recordings:** free to use inside a game, also a paid one. They may not be handed out as sounds by themselves,
  so never offer them as downloads or in a sound pack. The repo is public while testers
  play on the web; it goes private when the apps are out (`docs/phone-apps.md`).
- **Fonts:** Grenze, Grenze Gotisch and Alegreya Sans, all SIL Open Font License 1.1. The texts are beside them in
  `src/assets/fonts` and stay there.
- **three.js** and Capacitor: MIT. The gift plugin `@capgo/native-purchases`: MPL 2.0, used unchanged.
- **Songs and the five other sounds:** from Pixabay, found by its search, as the owner said on 2026-12-24 and 26. Their pages and authors
  are not known. Its licence allows use inside a game without naming the author, but not handing a song out by itself.
