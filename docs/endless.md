# Endless Mode and the Moon

The owner's plan, taken down on 2026-12-31. **Endless is built before launch, even if launch waits a little for it.** The Moon quest comes later.
Lines under "Advice" are Claude's, not yet decided.

## Before launch: Endless (built on 2026-12-31, on `painted-look`)

To look at it: `?debug&world=10&last`, three hops from the Grail. Numbers from 11 on begin a little before each new thing (`TRY` in `src/data/endless.js`): 11 the
helmet and space, 12 shooting stars, 13 the comet, 14 the Moon, 15 Mars, 16 the Asteroid Belt, 17 Jupiter, 18 Saturn, 19 Uranus, 20 Neptune, 21 the
Ice Belt, 22 Pluto, 23 the Nearest Star, 24 the Orion Nebula, 25 a Black Hole, 26 Andromeda. Pictures: `art/tools/space.py`. Not built: friends together, a prize for the Moon.
The server takes `MAX_ENDLESS` platforms in one ride. Telling 5,000 again took 15 ms on the owner's PC, and the free plan allows 10 ms, so very long rides may need the paid plan.

- When the player finds the Holy Grail, a second button stands **below Return to the Kingdom: Continue in Endless**.
- The road goes on from the Grail **into space**. Space is the one new stage, and it must carry a very large number of platforms.
- Every 40 platforms (the size of a stage) one more **quiet** thing comes into the sky: shooting stars, cosmic dust and the like.
- After 120 platforms, three stages of space, the player **reaches the Moon**.
- Until the Moon quest is out, the road leaves the Moon and goes back into space.
- On the map a planet opens Endless Mode for whoever has found the Grail. Until then it is grey and locked.
- Whoever misses in space does not fall: the hero slowly spins and floats away.
- The platforms are rocks between Mars and Jupiter, and ice in Saturn's rings and round Pluto (`STRETCHES`). Everywhere else they are stars.
- **Prestige flags** stand on the outer corner of a platform every so often (`FLAGS`). Landing there plays the trumpet and the flag flies to its counter. Trumpeters in space may come later.
- The Moon's song plays again at every planet and every later sight (`songAt`).
- After Pluto come a star, a nebula, a black hole and Andromeda, and then space without end.
- From there they **pass each planet**, with a massive stretch of space between one and the next. The planets are only to look at.
- **Who has reached the Moon is kept from the first day**, so that the Moon quest is open to them at once when it comes.

## Later: a larger map

Asked for by the owner on 2026-12-31. The map ends at the Grail. In Endless Mode the hero only stands by the planet in its corner, and the board tells the platform and what comes next.

- A map of space: the brink, the Moon, the belts, each planet and the far sights (`TOLD`), with the hero where the ride is and what has been reached marked.
- Room for what is added after that, such as the Moon quest's own map.

## Later: the Moon, the second quest

- It begins on the Moon, with a whole new kingdom to build: a space elevator and more, all part of the play.
- Its last stage has a song already, from the owner: `Moon final stage.mp3`, kept in `art/songs/`. It does not ship yet.
- It ends with a **wheel of cheese** in place of the Grail, and has things of the Moon in it.
- New players do not see the Moon quest until they have reached the Moon by the platforms.
- A **trophies button** takes the place of showing the Grail and the cheese.
- Expand the Kingdom brings something every month.

## Leaderboards (settled by the owner, 2026-12-31)

- **Quests:** one board for each quest, the Grail now, the Moon and others later. Every quest has the same number of platforms as the Grail's, 400, so that
  the scores can be compared.
- **Daily Challenge:** as it is.
- **Endless:** only the platforms reached. Gold does not count.
- Keep which quest a score is from on the server from launch on, so that the Moon's board needs no moving of old scores.

## What the game has now

- A stage is 40 platforms and there are 10, so the Grail is on platform 399 (counted from 0). The Heavens go on to 407, space begins at 408, and the Moon is 520.
- The road is made as the player goes and forgotten behind them (`createGenerator`), so its length costs no memory.
- What had to change: `worldOf` started again at the Village after the Heavens; the scene stopped drawing at `QUEST.last`; the server took 5,000 hops at most for one ride (`MAX_HOPS` in `server/board.js`) and 10 ms of work for each request on the free plan. Measure that with a very long ride.
- The road gets no harder after `GEN.plateauIndex`. Look whether Endless needs more than that.
- The map button is `src/assets/art/endless-mode.webp`, a planet with rings.
- Raise `RULES` if any ride comes out differently.

## Advice

- **The Grail's gold and score are settled first,** 1.5 and all, before Endless begins. Nobody can lose them by going on.
- **Alone at launch,** not in races or quests with friends.
- **One space stage and a list of sights** (`from` which platform, what, how often). A new planet or sight is then one line and one picture.
- **Reached the Moon** is a mark of its own, in the save and in the server's tally, not worked out from another number later.
- **A break in a long ride:** a call or a closed app must not lose it. Look at what happens now.
- Nothing in the game says "coming soon". Apple turns down what is not finished.
- App Attest matters most here, as a machine can ride for ever.
