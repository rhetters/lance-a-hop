# The leaderboard

One board for everyone, on the "Leaderboard" page of the Hear ye scroll: the Daily, this week, and all time.

**State:** the server is online since 2026-12-24, on the owner's free Cloudflare account.

## How it works

1. The game notes what the player does: for a quest how long each hop was held and how long the hero stood before it, for the
   Daily and side quests on which tick the finger did what.
2. Every ride that ends, or is left, is put in line and sent with its seed. It never sends a score, a level or a deed that counts.
3. The server tells the ride again with the game's own rules (`src/sim/replay.js`). Out of that it works out the score, and adds
   everything else to its own count of that player: platforms, streaks, perfect landings, flags, Grails, and what each hero learned
   (`addTo` in `src/sim/record.js`). Levels and deeds on the board come only from this count.
4. For the boards only a player's best is kept: for all time, for the week (from Monday, midnight UTC) and for the open Daily.

What it turns away:

- a ride that could not have been: a hop from the air, a hold longer than the time there was, a platform that had already sunk;
- a ride it has had before (table `rides`);
- more riding than there has been time since the player's first ride, with 8 hours to spare for what was ridden before;
- a Daily that is not open. One more hour is given to those sent late.

**What this does not stop:** a program that plays the game very well by itself. Its rides are real ones.

- **Names** are picked from lists (`src/data/names.js`), never typed: nothing rude, nothing private, nothing to police.
  Two players may pick the same one. Lists only grow at the end, because a name is saved as three numbers.
- **Joining is a choice.** Until a player takes a name, nothing leaves the phone. "Remove my name" wipes all there is of them.
- **Quests begun by coach** are counted for levels and deeds but never put on a board. They take nobody's farthest platform beyond
  where the player has come on foot.
- **Who rode** is sent with a quest, also when two trade places on the way, so each landing is credited to whoever made it.
- **Camelot and its people** are never sent. The board tells them by the rides: who has ridden, how many together, and whether a continue was
  free (`recordOfTally` in `src/sim/record.js`). So a deed of Camelot shows there after the next quest, and somebody recruited once they have ridden.
- **Friends** are made by a code that one hands to the other, as a link or read out (`/invite`, `/invited`, `/accept`). It works once, for 7 days.
  Nobody can be searched for or asked by a stranger, and there is no chat. Either of the two can end it, for both. At most 100 each.
  The link carries the code after a #, `#friend=ABC123`. On an iPhone it opens in Safari, which has another save than the game on
  the home screen, so the code can be typed in too: Social, I have a code.
- **Friends on the board** have a green rim. Friends only shows them and the player, each with the rank they have among all.
- **Offline, or without a name,** the last 20 rides wait on the phone (`lance-a-hop.rides`), always with the best quest among them.
- **What is kept:** a hash of a random secret made on the device, the picked name, who was in the party, scores, platforms, the
  counts, who their friends are, when the first ride came in and how long was ridden. No email, address or account. A player who loses their save
  starts a new line.

## Expand the Kingdom

The same server counts what all players give (`server/kingdom.js`; what the player sees is in `docs/game-design.md`).

- The phone takes a gift out of the purse at once and keeps it in the save (`gifts`) until the server has answered. Without an answer
  it sends the same gift again later, and by its mark the server knows it. What was not taken goes back into the purse.
- The server does not know what a player owns, so it goes by the rides it has told again: `mostEarned` in `src/sim/kingdom.js`.
  Past that the page asks for another quest first.
- Giving needs a name, as nothing is sent without one. Anybody can look.
- What each step takes is told by the server, so changing `needs` in `src/data/kingdom.js` and deploying the server is enough.

## Files

| File | What |
|---|---|
| `server/board.js` | The server, a Cloudflare Worker. Races are in `docs/races.md` |
| `server/kingdom.js` | The gifts to the kingdom |
| `server/schema.sql` | Its tables (Cloudflare D1): players, rides already counted, the Daily, friends and their codes |
| `server/pages/` | The page behind links from friends, and the privacy text. Put online together with the server |
| `server/local.js` | The database for the tests. `npm run board`, beside `npm run dev`, runs the whole server on this computer with a board of its own (`.wrangler`) |
| `src/platform/board.js` | The game's side |
| `src/ui/scroll.js`, `src/ui/social.js` | The pages of the board and of friends |
| `tests/board.test.js` | Plays quests, courses and a side quest tick by tick, checks that the replay agrees, and tries to cheat |

## Changing the rules

The server runs a copy of `src/sim` and `src/data`. **After changing anything there, deploy the server again.** If old rides
would now come out differently, also raise `RULES` in `src/sim/replay.js`; rides from the old rules are then turned away. Put
the server online just before the game.

## Looking after the server

To take a player off at the owner's word: find the line by its name, which is three numbers (`nameOf` in `src/data/names.js`), make sure there is only one, and keep a
copy. Then delete the `id` from `riders`, `rides`, `dailies`, `friends` (also as `friend`), `invites`, `races` and `gifts`, as `/leave` does.

From the root of the repo; `npx wrangler login` first if it asks (the owner clicks Allow):

- `npx wrangler deploy --config server/wrangler.toml` puts a changed server online.
- `npx wrangler d1 execute lance-a-hop-board --remote --config server/wrangler.toml --file server/schema.sql` adds tables that are new. It
  leaves those that are there alone. Run it before the server that needs them goes online.
- `npx wrangler d1 execute lance-a-hop-board --remote --config server/wrangler.toml --command "SELECT COUNT(*) FROM riders"`
  asks the real database something. Players' lines live there: never drop or clear the table unasked.

The free plan allows 100,000 requests a day and 10 ms of work for each; telling a whole quest again takes a few.
Beyond that the board stops until the next day, and the game goes on without it. Nothing is ever billed. How many players that is
enough for is in `docs/races.md`.
