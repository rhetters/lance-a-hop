# Races, and how many players the server can carry

Two to four friends on the same course at the same time, and the first to the end wins. Whoever leads chooses what it is on:

| | Course | Song |
|---|---|---|
| Horses | Carrots down a tournament track, on hobby horses. Nobody falls: beside a carrot the horse stumbles | The town's |
| Dailies | Any of the five, whichever is the Daily now | The side quests' |
| Map | Any of the ten stages, from its start to the next one | That stage's |

A fall never ends a race. The hero gets up again and has only lost time. The bell does not ring in a race, as it is one already.
A race gives no points, gold or experience, so nothing on the leaderboard depends on it.

## How it works

1. Social, Race asks what to race on and then opens one (`/race`). The player's friends see it as a red count, and on their Social
   page, where whoever can be joined stands on top with a green Join button. Or they are sent the link `#race=ABC123`. Only friends of the one who opened it can come in. It leads back to the same race for whoever left by accident.
2. Each phone keeps a line (a WebSocket) to that race's own small server, a Cloudflare Durable Object (`server/race.js`).
3. The one who leads begins, and between races can change what the next is on. All get the same seed and so the same course, new for
   each race. Each phone keeps its own, so a friend who eats a carrot or breaks a platform takes it from nobody.
4. **Only hops are sent:** how long each was held, from where, and at which ticks of the race the finger went down and up. As a hop
   always comes out the same, every phone rides the friends' heroes again by itself (`src/sim/rival.js`), 0.2 seconds later, falls,
   drifting logs and platforms that give way included. The clocks of the phones need not agree.
5. Each phone counts its own time from the word Go, so a slow line costs nobody their place. The server checks it against its
   own clock and has the last word on who came in when. After the first is in, the others have 45 seconds.
6. A line that breaks is mended by itself, and all tell their hops again. Whoever stays away for 20 seconds is not waited for.
   A race where nobody does anything closes after 15 minutes. Nothing of it is kept.

A race never pauses. While the phone is out of sight the hero stands still.

Numbers are in `src/data/race.js`. Raise `RACE.rules` there when a change makes a course or a hop come out differently: players
with different games are then told so, instead of seeing different races. The track is `race` in `src/data/dailies.js`.

## How many players it can carry

Worked out in December 2026 from Cloudflare's price pages; look again before release. Friends and races are written so that
they cost nothing while nobody does anything.

| | Free plan, a day | About enough for | Paid plan, $5 a month | After that |
|---|---|---|---|---|
| Rows written to the database | 100,000 | 20,000 rides, so 2,000 players a day | 50 million a month | $1 a million |
| Requests | 100,000 | 4,000 players a day | 10 million a month | $0.30 a million |
| Rows read | 5 million | see below | 25,000 million a month | $0.001 a million |
| Races, by the time their servers are awake | 13,000 GB-s | over 1,000 races | about 35,000 races a month | about $0.15 for 1,000 |

- **Now, with testers:** the free plan is far more than enough. Past its limits the board and races stop until midnight UTC, and the
  rest of the game goes on. Nothing is billed.
- **On release:** go to the paid plan first. The owner does that in Cloudflare, and can set a limit on what is spent there.
- **To mend when there are tens of thousands of players:** a player's rank is counted from all who are ahead, and "Friends only"
  ranks everyone. That is fast now, and reads more with every player. Also `rides` keeps a mark of every ride for good;
  marks older than some months can go, once the server also turns away rides that old. One database holds 10 GB on the paid plan.

## Files

| File | What |
|---|---|
| `server/race.js` | One race, on Cloudflare |
| `server/riders.js` | Who is asking, and whose friends they are |
| `src/platform/race.js` | The line to it, which mends itself |
| `src/race.js` | The race in the game, run in place of a side quest |
| `src/sim/rival.js` | A friend's hero, ridden again from their hops |
| `src/sim/course.js`, `src/sim/stage-run.js` | The track and the Dailies, and a stage of the quest, as a race runs them |
| `src/sim/countdown.js` | Three, two, one, go, each once |
| `layTrack` in `src/sim/course.js` | Where the carrots lie: near or far, some the same way, then a turn |
| `src/render/course-tourney.js` | The track, the carrots, the fences and the stands |
| `src/render/villagers.js` | The crowd, drawn and moved as one mesh |
| `src/render/course-field.js`, `src/render/stage-field.js` | The picture of a course, and of a stage, with the friends in it |
| `src/ui/race-menu.js` | Horses, Dailies or Map |
| `src/ui/race-panel.js`, `src/ui/styles/race.css` | The panel, the faces on the line at the top, the names and the count |
| `tests/race.test.js` | Whole races with several players, broken lines, sleep and strangers, and every course ridden beside a friend |
