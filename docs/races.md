# Playing together, and how many players the server can carry

Two to four friends, either in a **race**, all on the same course at the same time and the first to the end wins, or on a **quest**,
where they take turns. Anyone can choose what comes next, also straight from the panel at the end (Play something else), and
nobody has to leave for it. Whoever leads begins.

| | Course | Song |
|---|---|---|
| Dailies: Horse Race | Carrots down a tournament track, on hobby horses. Nobody falls: beside a carrot the horse stumbles | The town's |
| Dailies: the other four | Each of them, whichever is the Daily now | The side quests' |
| Map | Any of the ten stages, from its start to the next one | That stage's |
| The Quest | The whole road, from the first stage | The quest's |

A fall never ends a race. The hero gets up again and has only lost time. At The Targets the first to 100 points wins.
A race gives no points, gold or experience, so nothing on the leaderboard depends on it.

## The quest among friends

It goes like a party on the road: one rides, and when they fall the next goes on from there, in the order in which they came in. The
others watch live. When all have fallen, the one who leads is asked whether to go on, and the others see who that is. The price
comes out of the pot, and the free continues are those of the leader's town.

- **The pot is split evenly** among all who set out, however far each of them rode: of 3,000 gold, three friends get 1,000 each.
  Flags are split too, rounded up. Whoever leaves early takes their share of what was in the pot by then.
- Each landing gives experience to the hero of whoever made it. It counts for no board, no deeds and no farthest stage, and no wood or
  stone is gathered. It always starts at the first stage.
- A friend who leaves is passed over at once, and one who loses the way after 20 seconds.
- `src/sim/shared-quest.js` keeps one list of all that was done: each hop, each answer and each turn passed over, with its tick. Only
  the one whose turn it is can add a hop. Every phone rides the same list, so all see the same quest.
- `shared` in the save remembers what the last such quest has given, so that closing the game does not pay it twice.

## How it works

1. Social, Play together asks what to do, a race or the quest, and then opens it (`/race`). The player's friends see it as a red count, and on their Social
   page, where whoever can be joined stands on top with a green Join button. Or they are sent the link `#race=ABC123`. Only friends of the one who opened it can come in. It leads back to the same race for whoever left by accident.
2. Each phone keeps a line (a WebSocket) to that race's own small server, a Cloudflare Durable Object (`server/race.js`).
3. The one who leads begins. Between races anyone can choose what the next is. All get the same seed and so the same course, new for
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
| Rows written to the database | 100,000 | 4,000 players a day | 50 million a month | $1 a million |
| Requests | 100,000 | 4,000 players a day | 10 million a month | $0.30 a million |
| Rows read | 5 million | 4,000 players a day | 25,000 million a month | $0.001 a million |
| Races, by the time their servers are awake | 13,000 GB-s | over 1,000 races | about 35,000 races a month | about $0.15 for 1,000 |

This takes a player who rides 20 times and looks at the board 3 times a day.

- **Free is enough to begin with, on release too.** Past its limits the board, friends and races stop until midnight UTC, and the rest of the game goes on. The phones
  keep their last rides and send them later. Nothing is billed.
- **Go to the paid plan** at about 2,000 players a day, or as soon as Cloudflare tells of a limit that was reached. The owner does that in Cloudflare. A limit on
  spending there covers requests and work, not the database.
- **Room:** a player takes about 1 KB and rides take none, so the 500 MB of the free plan hold a few hundred thousand players, and the 10 GB of the paid one some millions.

## Files

| File | What |
|---|---|
| `server/race.js` | One race, on Cloudflare |
| `server/riders.js` | Who is asking, and whose friends they are |
| `src/platform/race.js` | The line to it, which mends itself |
| `src/race.js` | The race in the game, run in place of a side quest |
| `src/together.js` | The quest among friends: turns, questions, sound and pay |
| `src/sim/shared-quest.js` | Its rules, the same on every phone |
| `src/sim/rival.js` | A friend's hero, ridden again from their hops |
| `src/sim/course.js`, `src/sim/stage-run.js` | The track and the Dailies, and a stage of the quest, as a race runs them |
| `src/sim/countdown.js` | Three, two, one, go, each once |
| `layTrack` in `src/sim/course.js` | Where the carrots lie: near or far, some the same way, then a turn |
| `src/render/course-tourney.js` | The track, the carrots, the fences and the stands |
| `src/render/villagers.js` | The crowd, drawn and moved as one mesh |
| `src/render/course-field.js`, `src/render/stage-field.js` | The picture of a course, and of a stage, with the friends in it |
| `src/sim/range.js`, `src/render/range-field.js` | The Targets, and their picture |
| `src/ui/race-menu.js` | Race or Quest, then Dailies or Map |
| `src/ui/race-panel.js`, `src/ui/styles/race.css` | The panel, the faces on the line at the top, the names and the count |
| `tests/together.test.js` | Whole quests on several phones, with late news, broken lines and friends who leave |
| `tests/race.test.js` | Whole races with several players, broken lines, sleep and strangers, and every course ridden beside a friend |
