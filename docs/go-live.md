# Before we go live

The owner's list, begun on 2026-12-30. Tick a line when it is done. Nothing is posted, paid, sent to Apple or made public without
the owner's yes for that step. The owner opens all accounts.

## The order of work

The owner wants to launch on 2027-01-01, from 10 in the morning. Sent to Apple that day, released by hand as soon as Apple says yes. Each step
that goes to `main`, the server or Apple still needs the owner's yes.

0. **Endless Mode** ([`endless.md`](endless.md)). The owner lets launch wait a little for it.
1. **Into the build,** as changing it later needs another review: error reports, App Attest, a kind word when a ride is refused because an update is out, the save kept over an update.
2. **On the server:** the daily history, last-ridden day, where rides end, refused rides, the jumps of the top rides. A copy of the database, and a look at the load. Then the privacy text.
3. **The server goes live before the review,** as Apple's reviewers play on it. Then the build, and the owner tries it: icon, invite link, one gift.
4. **At Apple:** age rating, privacy answers, copyright, contact, a picture for each gift, the 15%, release by hand. Send.
5. **While Apple looks:** the repo made private, the App Store button, the dashboard, the alarm, the four pages and the first videos.
6. **Apple says yes:** boards and kingdom cleared, release.

After launch: the New Daily (due January 31, 2027), old rules taken by the server (before `RULES` is next raised), Android, creators and press.
The test by strangers is left out by the owner's choice of date. The first players are that test, so read the feedback and the errors every day.

## Must be done first

- [ ] **Make the GitHub repo private.** The sound recordings may ship inside the game but not be handed out (`docs/art-and-sound.md`),
  and the repo was only public for the testers. Settle these before the switch, as each may stop on a private repo of a free account (look up GitHub's rules that day):
  - The testers' website is served by GitHub Pages (`deploy.yml`). **Settled by the owner: it closes at launch,** as the sound recordings do not allow a public repo.
    An App Store page takes its place, not served from this repo, and the server turns away rides from the website (a browser add-on that shows when to let go was used there).
  - The owner's approval before a build goes to Apple (`testflight.yml`) is a GitHub environment. The signing keys must not lose their guard.
  - Builds on GitHub's Macs count against a monthly allowance.
  - Look for copies (forks) made while it was public. Those stay.

## The game

- [x] **Endless Mode** ([`endless.md`](endless.md)): built on 2026-12-31. The owner has yet to play it. Run `server/move-endless.sql` before its server goes online.
- [x] New app icon.
- [x] Expand the Kingdom has all three steps open, with larger amounts.
- [x] The countdown of the first step stays (`until` in `src/data/kingdom.js`).
- [ ] Make what the first step opens, a new Daily, before that countdown ends (January 31, 2027).
- [ ] The first step: a new build on the owner's iPhone, and the invite link tried with it.

## Seeing how it goes

The server keeps totals and no history, so what is not recorded before launch is lost.

- [ ] **Daily history** on the server: new names, players who rode, rides of each kind, resources given, friends made, invites made and used, names removed.
- [ ] **Do they come back:** the last day each named player rode, and from it how many of each week's new players return after 1, 7 and 30 days. Needs a line in the privacy text.
- [ ] **Where rides end:** counts by platform, without names.
- [ ] **Refused rides**, counted by reason.
- [ ] **Keep the jumps of the top rides** of each board, so that a score that looks too good can be played back and looked at. Clear them when the ride leaves the top, and with Remove name.
  `server/pages/privacy.html` now says "The ride itself is not kept": change that before Apple's privacy answers. The owner said yes on 2026-12-31.
- [ ] **Errors in the game** sent to the server without a name: what broke, version, kind of device. Look first whether one exists; none was found on 2026-12-31. Needs a line in the privacy text.
- [ ] Decide whether players without a name are counted too, as plain totals only. Otherwise the first minutes of most players stay unseen. The privacy text now says that we get none of it.
- [ ] **The dashboard**, for the owner only: do they come back, where they get stuck, the Daily, the Kingdom's pace against its date, friends, from store page to name. Alarms on top, new feedback in its own words.
  Layout: `docs/dashboard-mockup.jpg` (the owner's, its numbers are made up). Change in it: rides are Quest, Daily and side quests; feedback has no names; days, not hours; no Viral Factor; refused rides by real reason.
- [ ] Apple's numbers (page views, downloads, crashes, gifts) beside it. Find out whether they can be fetched, or are typed in once a week.

## The gift page and the badge

The owner's own layouts, made with Gemini and liked on 2026-12-31: `docs/gift-mockup.jpg` and `docs/badge-mockup.jpg`. Not built yet.

- [ ] **Gift page:** the monthly cost in a few words, the badge, the three gifts side by side, one Give button, then Rate Game and Send Feedback.
- [ ] **Badge:** a shield with a heart by the name on every board, and the large one with Contributor on the player's own ribbon. The owner's change: no "Supporter" key at the top of the board.
- [ ] The badge is given by the server, after it has checked with the store that the gift was paid. It gives nothing in play. Rewrite the line on gifts in `game-design.md` when it is built.
- [ ] The four board buttons stay, though the picture leaves them out. Words without exclamation marks or em dashes.
- [ ] **The buttons,** as in `docs/gift-mockup.jpg`:
  - Pay becomes **Give Gift**: a wide golden plate with pointed ends, a heart and a coin before the words.
  - Leave review becomes **Rate Game**, with the five gold stars beneath the words. Leave feedback becomes **Send Feedback**, with a quill before it. Both are dark wood plates with pointed ends, side by side.
  - **The animation of Pay stays, on Give Gift (the owner's word):** it grows with the gift picked. $1: still. $4: brighter, with a glint that runs over it and a soft glow. $8: the brightest, a faster glint, it
    swells and glows, sparks rise from it, and a shower of them flies out as it is picked. It is `data-gift` and `.pay-sparks` in `gift.css` and `pick` in `scroll.js`: keep them and change only the plate under them.
  - The sound of a gift given and the thanks after it stay too.
- [ ] **The badge is never lost with the name.** The game keeps the store's proof of the gift in the save, apart from the name. Changing the name leaves the badge alone. After Remove name,
  the next name chosen sends the proof again and the server gives the badge back. It also serves whoever gives first and chooses a name later. One proof is good for one name at a time, so that it cannot be
  handed round, and Remove name sets it free. Say in the privacy text what is kept of it. Try: give, change, remove, choose again. A new phone without the old save is a case to look into.
- **Settled by the owner:** about $75 a month, no list of bills, no "Most popular", and "Top Supporter" stays on the feast. The words, in the game's own way of writing:
  - What it takes: "One person makes this game. The tools and the app store cost about $75 a month. Every gift helps, and the game stays free for all."
  - The badge: "Unlocks your Contributor Badge", and under it "Displayed next to your name on the leaderboards".
  - A Crust, $1: "A warm thank you". A Pie, $4: "Helps with the upkeep". A Feast, $8: "Top Supporter".
  - Below the button: "No pressure at all. Thank you for making the realm possible."
  - If the server moves to a paid plan, the sum goes up with it.

## Safe for strangers

- [ ] **Old versions keep working.** When `RULES` goes up, rides from the old rules are turned away. In the store, Apple's review and slow updaters leave many on the old version for days. Let the
  server take the rules before as well, or have the game keep the ride and say kindly that an update is out.
- [ ] **Copies of the database**, and one tried for real: put back into a test database.
- [ ] **Load.** The free plan allows 100,000 requests a day. Measure what one player uses in a day, work out how many players that carries, and decide on the paid plan before launch, not during it.
- [ ] **An alarm** to the owner's phone when the server is down, errors jump or the daily limit comes near.
- [ ] **When the server is down** the game still plays, and nothing earned is lost. Try it.
- [ ] **A way back:** the steps to undo a bad server update, written down and tried once.
- [ ] A security review of the server and the dashboard's sign-in.
- [ ] **Only the real app may send rides:** Apple's App Attest, checked by the server. Its part in the app must be in the first build. The server first only counts who fails, and turns
  them away once real phones are seen to pass. Look up Apple's guide first; it may need a change to the app's signing.
- [ ] **Flag odd rides:** a share of perfect landings far above the player's own usual (a helper made with Claude gave about 72% against 37% on 2026-12-31), beside the steady hand there is now.
- [ ] **Take a score off the boards** from the dashboard, by the owner, after looking at the jumps.

## A test by strangers

- [ ] 10 to 20 people who have never seen the game, through TestFlight's public link (needs Apple's short beta review).
- [ ] Watch at least three of them play the first five minutes without help. Write down where they stop, ask or put it away.
- [ ] Fix the three worst things before the last build.
- [ ] Try the smallest and oldest iPhone we support, an iPad if we allow it, a poor connection, a call in the middle of a ride, sound off, and a long session (heat, battery).
- [ ] An update over an older build keeps the save.
- [ ] Each gift bought in the test shop: paid, cancelled, no connection.

## Decisions for the owner

- [x] **The date.** 2027-01-01, or as soon after as Apple says yes.
- [ ] **What if the Kingdom is not full by its date,** as few testers give and launch clears it to zero? Settle the amounts, the date and the clearing together.
- [ ] **Android:** with the iPhone or later. Advice: later, so that one store is learned first.
- [ ] **What success is** after 30 days: one number for coming back, one for players.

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
- [ ] Ask Apple to feature the game, through App Store Connect. Look up how long ahead they want it.
- [ ] A page to sign up before launch, or Apple's pre-order, so that the videos lead somewhere.
- [ ] A short list of small creators and press for games like this, with a message and a clip. The owner sends it.
- [ ] A link of its own for each of the four pages, to see which one brings players.

## The first two weeks

- [ ] Each day: alarms, feedback, where rides end. Each week: do they come back, and one thing changed because of it.
- [ ] A small fix ready to go fast: who does what, and how to ask Apple for a quick review.
- [ ] Answers to the usual questions and to reviews, in the game's own voice. The owner posts them.
- [ ] The next new thing already begun, with its date.
