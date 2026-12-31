# Where we are

Read this first when the owner says "Let's work on Lance-a-Hop". Tell them in two or three plain sentences where things stand and what the one next step
is, then wait for their word. Keep this page true: change it at the end of each piece of work, and delete what is past. Last changed 2026-12-30.

## State

- **Live for the testers** (`main`, b8b47e8, and the leaderboard's server): the game as of December 29. The same is on the owner's iPhone as TestFlight build 3.
- **Finished on `painted-look`, not live and not on the phone:** the new app icon (the hop), no Endless Mode sign on the map, Expand the Kingdom with
  all three steps open (New Daily, New Character, New Quest) and ten times the amounts, the store pictures. The server still has the old amounts.
- **At Apple:** the app page with words, seven pictures, the header, a free price, 147 countries (not the EU, not mainland China). Gifts work in TestFlight. Nothing
  has been sent for review.

## Next, one at a time

**The owner wants to launch on 2027-01-01, or a little later so that Endless Mode is in it** ([`endless.md`](endless.md)). Follow "The order of work" in [`go-live.md`](go-live.md); it goes before the list below. Do not ask about the date again. Also settled: the testers' website closes at launch, because of the sound recordings; boards and kingdom both start at zero on launch day; the Paid Apps agreement, bank and tax form are active since 2026-12-29.

1. A new TestFlight build, on the owner's yes. They look at the icon and try an invite link again (on build 3 it opened a web page). Never tell them to delete the app: their save would go.
2. Apple's age rating questions, then the privacy answers, then the rest of [`go-live.md`](go-live.md), which has everything left before launch.
3. The marketing plan. The owner wants Claude to do nearly all of it.
4. The new Daily, before the countdown ends on January 31, 2027.

## How to do the usual things

- **Look at the game:** `npx vite --port 5199 --strictPort`, then http://localhost:5199/ in the browser pane. The links for testing are in `CLAUDE.md`.
- **Send a build to the owner's phone:** `git push origin HEAD:testflight`, only on their yes. GitHub packs it, then waits until the owner presses Approve there; never press it
  for them. After that Apple takes a while, and they update in the TestFlight app. It is slow, so put several changes in one build.
- **Try it on a virtual iPhone:** `git push -f origin HEAD:iphone`, 21 to 36 minutes. Skip it for changes to looks only.
- **Put it live for the testers:** merge to `main`, only on their yes. If `src/sim` or `src/data` changed, the server goes first ([`leaderboard.md`](leaderboard.md)).
- **Commit:** this computer has no git author and no `gh`. Use `git -c user.name=Claude -c user.email=noreply@anthropic.com commit`.
- **Pictures and clips of the game:** `art/tools/store/play.mjs` plays by itself and takes pictures, `frame.mjs` sets them in the gold frame.
- **App Store Connect:** app 6853829099, in the browser pane. The owner signs in. **Add for Review** stands right beside Save: never press it without their yes.
  Screenshots are under the second tab, which only shows in a wide window (resize to 1400 x 1000). The first upload box is the header.

## Working with the owner

- Short replies in easy words, one decision at a time, with your own recommendation. Do not change what was not asked for.
- They open accounts, pay, accept agreements and type passwords, bank and personal details. Never ask for a key or password in the chat, and never open the Apple key file.
- Ask for a yes each time before anything goes to Apple, to `main`, to the server, or out in public.
- Words for the public sell the adventure and stay in the theme. No tutorial, no list of features, no safety talk, no asking for money. Read the approved ones in [`store-page.md`](store-page.md) first.
