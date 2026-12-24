# The leaderboard

One board for everyone, on the "Leaderboard" page of the Hear ye scroll: this week, and all time.

**State:** the server is online since 2026-12-24, on the owner's free Cloudflare account.

## How it works

1. The game notes how long each hop of a quest was held (`sim.holds`).
2. When a quest ends, it sends the seed, the party, the free continues and the holds. A hop after
   the whole party fell means the player rode on, and the server takes the price off. It never sends a score that counts.
3. The server tells the quest again with the game's own rules (`src/sim/replay.js`) and works out the score itself. A
   made-up number is impossible. A program that plays perfectly is not stopped by this.
4. Only a player's best is kept, for all time and for the week. Weeks begin on Monday, midnight UTC.

- **Names** are picked from lists (`src/data/names.js`), never typed: nothing rude, nothing private, nothing to police.
  Two players may pick the same one. Lists only grow at the end, because a name is saved as three numbers.
- **Joining is a choice.** Until a player takes a name, nothing leaves the phone. "Remove my name" wipes their line.
- **Quests begun by coach** (`sim.start` above 0) are never sent.
- **The party** of each best quest is drawn beside the name, its leader in front, and a quest ridden alone says so. The server
  checks that as many are named as rode. Lines from before 2026-12-25 do not say, and show only the hero.
- **Offline**, the best unsent quest waits in the save.
- **What is kept:** a hash of a random secret made on the device, the picked name, who was in the party, scores, platforms. No email,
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
the old rules are then turned away, unless `asNow` in `server/board.js` can still tell them. Put the server online just
before the game.

## Looking after the server

From the root of the repo; `npx wrangler login` first if it asks (the owner clicks Allow):

- `npx wrangler deploy --config server/wrangler.toml` puts a changed server online.
- `npx wrangler d1 execute lance-a-hop-board --remote --config server/wrangler.toml --command "SELECT COUNT(*) FROM riders"`
  asks the real database something. Players' lines live there: never drop or clear the table unasked.

The free plan allows 100,000 requests a day and 10 ms of work for each; telling a whole quest again takes about 2 ms.
Beyond that the board stops until the next day, and the game goes on without it. Nothing is ever billed.
