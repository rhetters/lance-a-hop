# Before we go live

The owner's list, begun on 2026-12-30. Tick a line when it is done. Nothing is posted, paid, sent to Apple or made public without
the owner's yes for that step. The owner opens all accounts.

## Must be done first

- [ ] **Make the GitHub repo private.** The sound recordings may ship inside the game but not be handed out (`docs/art-and-sound.md`),
  and the repo was only public for the testers. Settle these before the switch, as each may stop on a private repo of a free account (look up GitHub's rules that day):
  - The testers' website is served by GitHub Pages (`deploy.yml`). Decide whether it moves, is paid for, or ends.
  - The owner's approval before a build goes to Apple (`testflight.yml`) is a GitHub environment. The signing keys must not lose their guard.
  - Builds on GitHub's Macs count against a monthly allowance.
  - Look for copies (forks) made while it was public. Those stay.

## The game

- [x] Endless Mode is not shown.
- [x] New app icon.
- [x] Expand the Kingdom has all three steps open, with larger amounts.
- [x] The countdown of the first step stays (`until` in `src/data/kingdom.js`).
- [ ] Make what the first step opens, a new Daily, before that countdown ends (January 31, 2027).
- [ ] The first step: a new build on the owner's iPhone, and the invite link tried with it.

## Apple

- [x] Words, seven pictures and the header (`docs/store-page.md`).
- [ ] Age rating, privacy answers, copyright, and whom the reviewers can call.
- [ ] A picture of the gift page for each gift. Gifts go to review with the app.
- [ ] Make sure that Apple takes 15%, not 30%.
- [ ] Choose the build, and that it is released by hand, so that launch day is ours.
- [ ] Send for review.

## Launch day

- [ ] Server online with the launch rules, then the fresh start: boards and kingdom cleared (`docs/leaderboard.md`).
- [ ] App Store button on the page behind friends' links (`server/pages/join.html`).
- [ ] Release.

## Marketing

Pages with videos already on them before launch: Facebook, YouTube, Instagram, TikTok. Claude does as much as can be done: the
plan, the words, the pictures, the clips made from the game, and a calendar. The owner opens the accounts and says yes before anything is posted.

- [ ] A plan: who it is for, what each page shows, and how often.
- [ ] The four accounts, with one name and the same pictures.
- [ ] A first set of short upright videos, made once and used on all four. Mind the rights: check that the songs and recordings may be used in videos.
- [ ] Posts lined up for launch week.
