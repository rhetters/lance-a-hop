# The leaderboard

One board for everyone, on the "Champions" page of the Hear ye scroll: this week, and all time.

**State:** built and tested here, not yet online. `LIVE` in `src/platform/board.js` is empty, so the live game shows
no Champions page. See "Putting it online".

## How it works

1. The game notes how long each hop of a quest was held (`sim.holds`).
2. When a quest ends, it sends the seed, the party, the checkpoints and the holds. It never sends a score that counts.
3. The server tells the quest again with the game's own rules (`src/sim/replay.js`) and works out the score itself. A
   made-up number is impossible. A program that plays perfectly is not stopped by this.
4. Only a player's best is kept, for all time and for the week. Weeks begin on Monday, midnight UTC.

- **Names** are picked from lists (`src/data/names.js`), never typed: nothing rude, nothing private, nothing to police.
  Two players may pick the same one. Lists only grow at the end, because a name is saved as three numbers.
- **Joining is a choice.** Until a player takes a name, nothing leaves the phone. "Strike my name" wipes their line.
- **Offline**, the best unsent quest waits in the save.
- **What is kept:** a hash of a random secret made on the device, the picked name, the hero, scores, platforms. No email,
  address or account. A player who loses their save starts a new line.

## Files

| File | What |
|---|---|
| `server/board.js` | The whole server, a Cloudflare Worker |
| `server/schema.sql` | Its one table (Cloudflare D1) |
| `server/local.js` | The same server on this computer: `npm run board` beside `npm run dev`. Forgets all when stopped |
| `src/platform/board.js` | The game's side |
| `src/ui/scroll.js` | The page |
| `tests/board.test.js` | Plays quests tick by tick and checks that the replay agrees |

## Changing the rules

The server runs a copy of `src/sim`, `src/data/config.js` and `src/data/heroes.js`. **After changing anything there,
deploy the server again.** If old quests would now score differently, also raise `RULES` in `src/sim/replay.js`; quests from
the old rules are then turned away.

## Putting it online

The owner opens a free Cloudflare account, with nothing personal in its `workers.dev` name (players could see it), and signs in once in the browser window that `login` opens. Then, in `server/`:

1. `npx wrangler login`
2. `npx wrangler d1 create lance-a-hop-board`, and put the id it gives in `wrangler.toml`
3. `npx wrangler d1 execute lance-a-hop-board --remote --file schema.sql`
4. `npx wrangler deploy`, and put the address it gives in `LIVE` in `src/platform/board.js`
5. Play a quest on the built game, take a name, and see it on the board. Add a line to `TIDINGS`.

The free plan allows 100,000 requests a day and 10 ms of work for each; telling a whole quest again takes about 2 ms.
Beyond that the board stops until the next day, and the game goes on without it.
