# Before we go live

The owner's list, begun on 2026-12-30. A tick means that it is built and tried on the computer, or done at Apple. **Nothing ticked under "Seeing how it goes", the badge and
"Safe for strangers" is online or on the phone yet:** the order of that is in [`pick-up.md`](pick-up.md). Nothing is posted, paid, sent to Apple or made public without
the owner's yes for that step. The owner opens all accounts.

The launch is as soon as Apple has said yes and the pages for the films are ready, released by hand. The day itself, step by step, is in [`launch-day.md`](launch-day.md).
The first players are the test by strangers, so read the feedback and the errors every day.

## The website and the repo

- [x] The testers' website is closed, since 2027-01-01. The new server also turns away rides from copies of it.
- [ ] **Make the GitHub repo private, right after the release** and not before (the owner, 2027-01-01). Until then a build that Apple asks for can be sent with one click. What changes with it, and how builds are sent after, is in
  [`launch-day.md`](launch-day.md). The sound recordings may ship inside the game but not be handed out ([`art-and-sound.md`](art-and-sound.md)).

## The game

- [x] **Endless Mode** ([`endless.md`](endless.md)): built on 2026-12-31. The owner has yet to play it on his iPhone.
- [x] New app icon.
- [x] Expand the Kingdom has all three steps open, with larger amounts.
- [x] The countdown of the first step ends with February (`until` in `src/data/kingdom.js`; the owner, 2027-01-01).
- [ ] Make what the first step opens, a new Daily, before that countdown ends.
- [ ] A new build on the owner's iPhone, and the invite link tried with it.

## Seeing how it goes

What is not recorded before launch is lost, so the server goes online first. What each thing is, is in [`leaderboard.md`](leaderboard.md), "What is recorded".

- [x] **Daily history** on the server, with refused rides by reason and where rides end.
- [x] **Do they come back:** after 1, 7 and 30 days.
- [x] **The jumps of the top rides** are kept, so that a score that looks too good can be played back. They go when the ride leaves the top, and with Remove name.
- [x] **Errors in the game** are sent to the server without a name.
- [x] The privacy text says all of it. It goes online with the server.
- [ ] Decide whether players without a name are counted too, as plain totals only. They are not now, and the privacy text says that we get none of it, so the first minutes of most players stay unseen.
- [x] **The dashboard**, for the owner only, is built ([`dashboard.md`](dashboard.md)).
- [x] The dashboard online, with the owner's sign-in at Cloudflare.
- [ ] Set `LAUNCH` in `server/dashboard/success.js` on launch day.
- [x] Apple's numbers can be fetched. At first the owner looks in App Store Connect once a week.

## The gift page and the badge

- [x] **The gift page,** after the owner's picture `docs/gift-mockup.jpg`, with the animation of the old Pay button on Give Gift.
- [x] **The Contributor badge,** after `docs/badge-mockup.jpg`: on the boards and the player's own ribbon, given by the server once the store says that the gift was paid, and not lost with the name ([`badge.md`](badge.md)).
- [ ] The owner's key for it at Apple, and a gift with pretend money that brings the badge on his iPhone.
- [ ] A new phone without the old save: see "Still open" in [`badge.md`](badge.md).
- If the server moves to a paid plan, the sum on the gift page (`GIFT` in `src/data/notices.js`) goes up with it.

## Safe for strangers

- [x] **Old versions, for the first release:** the game says kindly that an update is out, and keeps rides that the server is not ready for.
- [ ] **Old versions, before `RULES` is next raised:** the server takes the rules before as well ("Old versions" in [`phone-apps.md`](phone-apps.md)).
- [x] **Copies of the database,** and one put back into a test database on this computer. Not tried on Cloudflare itself.
- [x] **Load** is worked out: the free plan carries about 1,300 players a day.
- [ ] Decide on Cloudflare's paid plan, $5 a month. Advice: yes, from launch day.
- [ ] **The alarm** to the owner's phone when the server is down, errors jump or the daily limit comes near. Built, and the server's side is online. The owner put it off on 2027-01-01: ask him again just before the launch. It needs his account at UptimeRobot and its app ([`dashboard.md`](dashboard.md)).
- [x] **When the server is down** the game still plays, and nothing earned is lost. Tried in a browser.
- [x] **A way back** from a bad server update is written down. The old server was tried on the new database, the undoing itself at Cloudflare was not.
- [x] A security review of the server.
- [x] The dashboard's sign-in tried for real: the owner on his phone, and a stranger, who gets only the sign-in.
- [ ] **Only the real app may send rides:** Apple's App Attest is built on both sides and switched on at Apple. Open until a real iPhone shows `proof.good`. The server only counts at first; turning rides away comes later.
- [x] **Odd rides** are flagged on the dashboard, and the owner can **take a score off the boards** there.

## A test by strangers

Left out by the owner's choice of date: the 10 to 20 strangers through TestFlight, and watching three of them play. What is left of it:

- [ ] Try the smallest and oldest iPhone we support, an iPad if we allow it, a poor connection, a call in the middle of a ride, sound off, and a long session (heat, battery).
- [ ] An update over an older build keeps the save. True in a browser with real older saves; still to see on the iPhone, with the next build.
- [ ] Each gift bought in the test shop: paid, cancelled, no connection. One was paid on the owner's iPhone on 2026-12-29.

## Decisions for the owner

- [x] **The date:** as soon as Apple says yes.
- [x] **The Kingdom:** the amounts stay, the gifts of the testers are cleared, and the first date is the end of February. Giving goes on after it if the step is not full.
- [x] **Android** comes after the iPhone.
- [x] **What success is** after 30 days: `SUCCESS` in `server/dashboard/success.js`.

## Apple

- [x] Words, seven pictures and the header (`docs/store-page.md`).
- [x] Age rating, copyright, whom the reviewers can call, notes for them, and release by hand.
- [x] A picture of the gift page for each gift.
- [ ] Apple takes 15%, not 30%: the owner sent the form on 2027-01-01. Apple's answer comes by email.
- [ ] Privacy answers, once the new privacy page is online. The app's own file, the page and the prepared answers agree.
- [ ] Choose the build, and add the three gifts to the version.
- [ ] Send for review.

## Launch day

- [ ] All of [`launch-day.md`](launch-day.md).

## Marketing

The plan is in [`marketing.md`](marketing.md), the words, calendar and letters in [`marketing-posts.md`](marketing-posts.md). **Everything comes out on release day:** no teasers, no pre-order.

- [x] The plan, the words for the pages and posts, and the pictures for the pages.
- [x] The first films, with two songs that may be used in them. They lie outside the repo.
- [ ] The owner has looked at the films and said yes.
- [ ] The four accounts, opened by the owner some days before, without films.
- [ ] On release day, once the game is in the store: the link on each page, the first three films, then the letters to creators and press.
- [ ] A link of its own for each page, a day or two later, when Apple offers it.
- [ ] Ask Apple to feature the first big update, three weeks or more before it.

## The first two weeks

- [ ] Each day: alarms, feedback, where rides end. Each week: do they come back, and one thing changed because of it.
- [x] How a small fix goes out fast is written down ([`launch-day.md`](launch-day.md)).
- [ ] Answers to questions and reviews, in the game's own voice ([`marketing-posts.md`](marketing-posts.md) has those to the usual questions). The owner posts them.
- [ ] The next new thing already begun, with its date.
