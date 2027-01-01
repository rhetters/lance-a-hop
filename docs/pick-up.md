# Where we are

Read this first when the owner says "Let's work on Lance-a-Hop". Tell them in two or three plain sentences where things stand and what the one next step
is, then wait for their word. Keep this page true: change it at the end of each piece of work, and delete what is past. Last changed 2027-01-01.

## State

- **Finished on `painted-look`, not on the phone:** the game's side of error reports, App Attest and the Contributor badge, the new gift page, the Kingdom's first date at the end of February, the blue box gone, the owner's dashboard and its alarm.
- **Online:** the new leaderboard's server with all that it needs for these, the gift key, the daily history and the new privacy page, since 2027-01-01. So is the owner's dashboard, behind his sign-in. Its alarm is not: he put it off until just before the launch. `main` has Endless Mode but none of the above. The testers' website is closed, and a push to `main` publishes nothing
  once `painted-look` is merged there. Before that, leave the workflow "Test and deploy" switched off.
- **On the owner's iPhone:** TestFlight build 3, of December 29, without Endless Mode and without the new icon.
- **At Apple:** the words, pictures, age rating, notes for the reviewers, the three gifts with their pictures, App Attest, and release by hand. Missing: the privacy answers, the build, and the gifts added
  to the version. Nothing has been sent for review.
- **Not yet proven on a real iPhone:** App Attest (its Swift has never been built) and the badge. Both need the new build.

## Next, in this order

Each step needs the owner's yes. The launch is as soon as Apple has said yes and the pages for the films are ready; do not ask about the date again.

1. **A TestFlight build:** `git push origin HEAD:testflight`. If the Swift or the signing fails, mend it and send again.
2. **The owner's checks on the iPhone,** updating and never deleting the app, as their save would go: the save is whole, the icon, Endless Mode, an invite link (on build 3 it opened a web page), a gift and its
   badge. Claude looks on the server for `attest.good` and `proof.good`.
3. **At Apple:** the privacy answers and the gifts added to the version, as in "Left to do" of [`store-page.md`](store-page.md).
4. **Send for review.**

While Apple looks: ask the owner again about the alarm ([`dashboard.md`](dashboard.md)), Cloudflare's paid plan if the owner wants it, the four pages ([`marketing-posts.md`](marketing-posts.md)). Then [`launch-day.md`](launch-day.md), step by step.
All that is open is in [`go-live.md`](go-live.md). After launch the new Daily comes first: it is due by the end of February.

## How to do the usual things

- **Look at the game:** `npx vite --port 5199 --strictPort`, then http://localhost:5199/ in the browser pane. The links for testing are in `CLAUDE.md`.
- **Send a build to the owner's phone:** `git push origin HEAD:testflight`, only on their yes. GitHub packs it, then waits until the owner presses Approve there; never press it
  for them. After that Apple takes a while, and they update in the TestFlight app. It is slow, so put several changes in one build.
- **Try it on a virtual iPhone:** `git push -f origin HEAD:iphone`, 21 to 36 minutes. Skip it for changes to looks only.
- **Merge to `main`:** only on their yes. The game reaches testers through TestFlight, no longer from there. If `src/sim` or `src/data` changed, the server goes online before the build ([`leaderboard.md`](leaderboard.md)).
- **Commit:** this computer has no git author and no `gh`. Use `git -c user.name=Claude -c user.email=noreply@anthropic.com commit`.
- **Pictures and clips of the game:** `art/tools/store/play.mjs` plays by itself and takes pictures, `frame.mjs` sets them in the gold frame.
- **App Store Connect:** app 6853829099, in the browser pane. The owner signs in. **Add for Review** stands right beside Save: never press it without their yes.
  Screenshots are under the second tab, which only shows in a wide window (resize to 1400 x 1000). The first upload box is the header.

## Working with the owner

- Short replies in easy words, one decision at a time, with your own recommendation. Do not change what was not asked for.
- They open accounts, pay, accept agreements and type passwords, bank and personal details. Never ask for a key or password in the chat, and never open the Apple key file.
- Ask for a yes each time before anything goes to Apple, to `main`, to the server, or out in public.
- Words for the public sell the adventure and stay in the theme. No tutorial, no list of features, no safety talk, no asking for money. Read the approved ones in [`store-page.md`](store-page.md) first.
