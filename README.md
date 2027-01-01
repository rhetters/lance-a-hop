# Lance-a-Hop

A one-thumb jumping game for the phone. Hold to brace, release to hop, and ride through ten painted
stages to the Holy Grail. The gold a quest earns raises a hamlet into Camelot.

It is made for the iPhone, with Android to follow. Until the release it is tried on a computer and through TestFlight.

## Run it

Needs Node 22.13 or newer.

```bash
npm install
npm run dev        # http://localhost:5173, also reachable from a phone on the same Wi-Fi
npm test           # unit tests
npm run build      # the finished game in dist/
npm run board      # the leaderboard's server on this computer, for use with npm run dev
npm run preview    # serves dist/, the only way to try offline play
```

## Guides

| File | What it covers |
|---|---|
| [`CLAUDE.md`](CLAUDE.md) | How an AI works here: the rules, the folders, the checks. Read first |
| [`docs/pick-up.md`](docs/pick-up.md) | Where things stand and what is next |
| [`docs/game-design.md`](docs/game-design.md) | How the game plays, looks, sounds and speaks |
| [`docs/architecture.md`](docs/architecture.md) | How the code fits together, and where to make a change |
| [`docs/art-and-sound.md`](docs/art-and-sound.md) | Where every picture, model and sound comes from, how to remake it, licences |
| [`docs/leaderboard.md`](docs/leaderboard.md) | How the leaderboard and its server work, and how to put it online |
| [`docs/dashboard.md`](docs/dashboard.md) | The owner's dashboard and the alarm to his phone: what it shows, how to try it, how to put it online |
| [`docs/badge.md`](docs/badge.md) | The badge for a gift to the maker: what the game sends and what the server owes it |
| [`docs/phone-apps.md`](docs/phone-apps.md) | The way to Google Play and the App Store |
| [`docs/store-page.md`](docs/store-page.md) | The words and answers for the App Store page |
| [`docs/marketing-run.md`](docs/marketing-run.md) | Running the game's pages: where it stands, each week's work, the campaigns. Start here for marketing |
| [`docs/marketing.md`](docs/marketing.md) | The plan for the four pages, the films and launch day, with the words and calendar in `docs/marketing-posts.md` |
| [`docs/go-live.md`](docs/go-live.md) | What is left to do before launch, and the marketing |
| [`docs/launch-day.md`](docs/launch-day.md) | Launch day step by step, the private repo, and a fast fix after |
