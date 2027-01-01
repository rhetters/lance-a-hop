# The way to the phone stores

The goal is a **free** app on Google Play and the App Store. The website is only for the owner's testers while the
game is being built, and closes once the apps are out. The owner said to start on 2026-12-26.

## The order

1. **Leaderboard.** Done (`docs/leaderboard.md`).
2. **A gift to the maker.** Built, and wanted by the owner in the first release. In the apps it is paid through the stores (`src/platform/shop.js`, with the
   plugin `@capgo/native-purchases`); on the website Give Gift says that it is not ready yet, and `?debug&pay` on the dev server shows a pretend shop.
   Not yet tried with a real store: that needs the developer accounts. In each store make three one-time products that can be bought
   again, called `gift_crust` ($1), `gift_pie` ($4) and `gift_feast` ($8). Apple has all three, with their prices, since 2026-12-29, and the owner gave one on his iPhone with TestFlight's pretend money. Until all three can be bought, the page says that the store cannot be reached. Apple also wants a picture of
   the gift page with each of them, and the first three go to its review together with the app.
3. **The store apps**, by wrapping this same game with Capacitor. The Android app runs on a virtual phone. Still to do for it: the gifts tried for real, the page
   behind friends' links, a signing key, and a try on a real phone. The owner wants the iPhone app out first (2026-12-26); it runs on a virtual iPhone. He has been in Apple's
   Developer Program, as an individual, since 2026-12-29. It has been on TestFlight since that day. He plays it on his iPhone, and a gift went through there. Still to do: an invite link tried again with the next build, and the store page.
4. **Close the website and make the repo private**, so the songs and sounds are no longer open to download.

## The Android app

`android/` is the project, `capacitor.config.json` its settings, and `com.lanceahop.game` its name in the store, which can never change once it
has been uploaded. Java and Google's tools are on the owner's PC, outside the repo, in `C:\Dev\tools` (`jdk21`, `android-sdk`, and the virtual
phone `hop` in `android-avd`).

1. `npm run android` builds the game and puts it into the project.
2. In `android/`, with `JAVA_HOME` and `ANDROID_HOME` set to those folders, `gradlew assembleDebug` makes `app/build/outputs/apk/debug/app-debug.apk`.
3. `adb install -r` puts that on a phone. It talks to the real leaderboard, so do not take a name there when testing.
4. The virtual phone starts with `emulator -avd hop -gpu host -no-snapshot -no-audio -memory 3072 -no-window`, with `ANDROID_AVD_HOME` set to `android-avd`.
   Without `-gpu host` and the memory it opens the game, and then closes itself.

The game fills the screen. On a phone whose web view is older than version 140, a plain strip stays beside the camera hole.

## The iPhone app

`ios/` is the project. It cannot be built on Windows, so GitHub's Mac does it (`.github/workflows/iphone.yml`), free for a public repo:

1. Push to the branch `iphone`: `git push -f origin HEAD:iphone`. Nothing of it goes live, and nothing is sent to Apple.
2. It builds the app as for a real phone, unsigned, and once more for a virtual one, where `ios/try/robot.js` plays it.
3. The report and the pictures come back on the branch `iphone-try`. `gh` and a login are not needed for that.

Often GitHub has no Mac free and gives up after 15 minutes; then push again. The virtual phone has no graphics chip and draws a few frames a
second: it shows whether things work, not how they feel. Its pictures come late, so one may show a later page than its name says. `npm run ios` stops on Windows at a link it may not make; the Mac does that part.

### Sending it to TestFlight

First sent on 2026-12-29 (build 1). `.github/workflows/testflight.yml` packs the app in one job, and signs and sends it in another.
The repo is public, so:

- It starts only when somebody who may write to the repo pushes to the branch `testflight`. A copy or a pull request of an outsider cannot start it.
- The key is kept in GitHub's environment `testflight`, never in the repo, a log or a chat. It was made on 2026-12-28. It allows only the branch
  `testflight` and waits for an approval by `rhetters`, the owner's account. The owner put the secrets in.
- What comes from npm runs in the first job, which has no key.
- It needs in the environment the secrets `APPLE_KEY` (all the text of the `.p8` file), `APPLE_KEY_ID` and
  `APPLE_ISSUER_ID`. The key is a team key with the role Admin, as others report that Apple signs for the store with no less.
- On GitHub's free plan a private repo has no such environments. Settle that before the repo goes private.

To send one, at the owner's word: `git push origin HEAD:testflight` (with `-f` if need be). He then presses Review deployments on GitHub. The build's number is the number of the run. If GitHub finds no free Mac it gives up ("not acquired by Runner"): Re-run failed jobs on the run's page sends the same build, once he has approved it again.
He is the only tester, in the group Ron, which gets every build by itself. A build works for 90 days.

In Apple's account `com.lanceahop.game` is registered, with Associated Domains switched on for the links.

The app is for iPhones only; an iPad runs it in a frame. Macs and the Vision Pro are switched off at Apple, since nobody has tried it there. `PrivacyInfo.xcprivacy` must agree with `server/pages/privacy.html`.

## Error reports

`src/platform/errors.js` sends what breaks in the game to the leaderboard's server: `POST /error` with `{ version, platform, device, what, where }`, all short
texts, and nothing that tells who. `version` is like `1.0 (12)`, or `web`. Each kind goes once and three at most each time the game runs (`reports.js`). None is sent again, and after a 404 no more
are sent. `PrivacyInfo.xcprivacy` declares them as diagnostic data that is not linked to anybody.

## Only the real app: App Attest

On an iPhone the app signs each ride with a key that only the real app on a real iPhone can have (Apple's App Attest, read on 2027-01-01). `src/platform/attest.js` decides,
`ios/App/App/AttestPlugin.swift` asks Apple. It is our own small plugin, as four calls to Apple need no package. **Not yet
compiled or tried:** the PC cannot, a virtual iPhone has no App Attest, and so only a TestFlight build on a real phone shows it. The server's side is `server/attest.js`. It is tested with a pretend Apple
and with the example in Apple's own guide, and is not online yet.

Where it fails or is not supported, and on Android and the web, the ride goes without a proof. So the server first only counts (`proof.…` in [`leaderboard.md`](leaderboard.md)). In Apple's account App Attest
must be switched on for `com.lanceahop.game`, as `App.entitlements` asks for it. Otherwise signing the build may stop.

### What the server does

All are `POST` with a JSON text as the body, answered like the other routes: 200, or 400 with `{ error }`. `key` is the player's secret key, as everywhere. All binary is in standard base64 with padding.

**`/challenge`** `{ key }` gives `{ challenge }`: a random text of the server's, at least 16 bytes' worth, good once, for this player, for ten minutes. A player has one at a time. Without a line on the board it is refused; the first ride makes the line. While the route is missing
(404) the app makes no key and asks again after ten minutes at the earliest.

**`/attest`** `{ key, id, challenge, attestation }` gives `{ ok: true }`. Any other answer makes the app throw the key away and try with a new one another time. It checks, by Apple's guide "Validating apps that connect to your server", read on 2027-01-01:

1. The challenge was given to this player, is not too old and has not been used. It is used up now.
2. `attestation` is CBOR `{ fmt: 'apple-appattest', attStmt: { x5c, receipt }, authData }`. The certificates in `x5c` lead up to Apple's App Attestation Root CA, which is kept in the server's code, and are in date.
3. `clientDataHash` = SHA-256 of the challenge's UTF-8 text, as it was sent and not decoded. SHA-256 of `authData` followed by `clientDataHash` equals the octet string in the first certificate's extension `1.2.840.113635.100.8.2`.
4. SHA-256 of that certificate's public key (uncompressed point, 65 bytes) equals `id` decoded from base64, and so does the `credentialId` in `authData`.
5. The first 32 bytes of `authData` are SHA-256 of `H23FM98YH6.com.lanceahop.game` (the owner makes sure on Apple's page that this is the App ID prefix). The counter is 0. The `aaguid` is `appattest` and seven zero bytes. TestFlight and the store both use this one.
6. Behind the key in `authData` newer iPhones say where the app is from, `apple_validation_category_01`: 2 is TestFlight, 4 the App Store. Any other is refused. One that says nothing is taken.
7. No other player has this `id`. Then the server keeps `id`, whose it is, the public key and the counter 0 (`attests`). A player may have several, one to a phone. `/leave` deletes them. Apple's `receipt`, with which one can ask how many keys a phone has made, is not kept.

**`/ride`** is as before, with one more field at the very end of the text: `"proof":{"id":"...","assertion":"..."}`. There is no challenge: the counter keeps a ride from being sent twice, and the player's key is part of what is signed.

1. Take the body as text, before reading the JSON. What was signed is all up to the **last** `,"proof":`, and a `}` behind it, as UTF-8. The JSON is not written anew. Nothing but the proof may stand behind it, or another ride could be put there.
2. The key with this `id` is this player's. If the server does not know it, add `attest: true` to the answer, whichever it is, and the app makes a new one.
3. `assertion` is CBOR `{ signature, authenticatorData }`. `nonce` = SHA-256 of `authenticatorData` followed by SHA-256 of the signed text. The signature is ECDSA P-256 with SHA-256 over `nonce` (so the nonce is hashed once more; **only a real iPhone can show that this is right**: if it is not, every ride counts as `proof.wrong`). It is DER, which
   WebCrypto does not take: turn it into the 64 bytes `r` and `s` first.
4. The first 32 bytes of `authenticatorData` are the same App ID hash as above. The counter (bytes 34 to 37, the highest first) is higher than the one kept. Keep the new one, in the same step as the check. Gaps are normal.

Each ride is counted by the day: good, no proof, unknown key, wrong signature, old counter. None is refused for it until real phones are seen to pass, and even then a few will
lack it: Apple was not to be reached, or it took longer than the eight seconds the app waits.

**To turn such rides away later,** set `MUST_PROVE` in `server/attest.js` to true. Two things come first. Android has no proof and would be shut out. And the game drops a ride that is refused, also an honest one whose
key the server has lost: in `sendRide` of `src/platform/board.js`, the line for `newer` must then keep those refused with `proof` as well.

### Rides from older rules

To a ride from older rules the server answers 400 `{ error: 'rules' }`. The app drops the ride and says so once, on the menu (`OLD_GAME` in `src/data/notices.js`). To one from newer rules than its own it answers
`{ error: 'newer' }`, and the app keeps the ride until the server has caught up. Rides that still waited when the app itself was updated are dropped with `OLD_RIDES`. What the ride earned on the phone stays.

## One game, two stores

The iPhone app, the Android app and, until they are out, the testers' website run the same `dist/`. Do not copy the game or fork it for a
store. Whatever must differ goes in `src/platform/`, where a function can ask which home it is in.

| Subject | Now, on the web | What an app needs |
|---|---|---|
| Saving (`save.js`) | `localStorage` | Done: `keep.js` has a second copy in native storage, which comes back if the first is gone |
| Leaving and returning (`app.js`) | `visibilitychange`, `pagehide` | The same, checked on real phones |
| Offline (`app.js`) | Service worker | Done: the app carries its files, and `keepOffline` does nothing there |
| Silent switch (`app.js`) | `navigator.audioSession` | The app sets it; listen on a real iPhone |
| Back button (`app.js`, `ui/back.js`) | None | Done: closes a sheet, then the page, pauses a ride, then leaves |
| Upright only | Asked for in the manifest | Done in both projects |
| Tips (`tips.js`) | Pay only says that it is not ready yet | Done in the game. The products have to be made in each store |
| Review (`review.js`) | Says that reviews open later | Opens the store's page for a review. Before the release there is none, and the App Store says so. If no store comes up, the game says that reviews open later |
| Buzzing (`buzz.js`) | `navigator.vibrate`: Android only | Android the same. iPhones have taps of their own (`ios/App/App/TapsPlugin.swift`), kept ready so that a landing does not hold up the picture |
| Sharing a picture (`share.js`) | `navigator.share`, or a download | Done: Capacitor's share sheet |
| Links to a friend or a race (`share.js`) | `#friend=` and `#race=` on the website's own address | One fixed address that opens the app (Universal Links, App Links), with a small page there for who does not have it. Its home is `/join` on the leaderboard's server, which stays when the website closes. The app sends and opens such links. The page is online (`server/pages/join.html`). **Still missing:** the signing key's fingerprint in `server/pages/.well-known/assetlinks.json`, and a button to the App Store on the page. For the iPhone, whose app asks for the links in `App.entitlements`, the `apple-app-site-association` beside it is online |
| Being told of a race | Only seen while the game is open | Later, if wanted: a push message. It needs the player's leave and a service that sends it |

## Already right

- Built with relative addresses (`base: './'`), so it runs from any folder, a native app's too.
- Everything ships inside but the leaderboard, friends and races; no tracking or accounts.
- One place for input, saving and lifecycle. Notches and rounded corners are allowed for in the styles.
- Icons are remade at any size from the paintings by `art/tools/make_icons.py`.

## To settle on the way

- **Old versions.** People update an app late. Until version 1.0 is out there is no older one, so nothing is needed. From then on, whoever raises `RULES`
  must first keep a copy of the old `src/sim` and `src/data` for the server, so that it can still tell rides of the version before.

- **Size.** The build is about 36 MB, 25 of it songs, at 128 kbit/s and in full length. No song may be cut. The originals at 256 are on the owner's PC in `lance-a-hop-backups` and in the repo's history. On the web
  songs stream; in an app they come along, and so play offline.
- **Native folders.** Capacitor makes `ios/` and `android/` at the root. Keep them in the repo, without build output.
  Once the repo is private, GitHub's Mac costs minutes of the owner's plan.
- **Accounts.** Apple charges yearly and Google once. The owner opens both accounts and holds the passwords and
  signing keys. Keys never go in this repo.
- **What Google asks of a personal account** (read on 2026-12-26). $25 once, proof of who the owner is, and a real Android phone with Android 10 or
  newer to confirm with. Then 12 testers for 14 days in a row before release. Google Play shows the owner's legal name and
  country to all, and **the full address once the app takes money**, gifts too. The owner decides about that before a payments profile is made.
- **What Apple shows.** The owner's legal name as the seller, to all. Address (a P.O. box will do), phone and email, but only in the European Union and only of those who count as traders there. Income from
  the app points to that. The owner declares it; leaving the Union out is the other way,
  and the one the owner chose for the first release (2026-12-29). Apple has the app down for all its countries but the 27 of the Union and mainland China.
- **Tips.** Apple's rules (3.1.1) name in-app purchase as the way to tip a developer, and have turned away links to outside
  tip pages. Links are allowed in the US only. Google's rules point the same way. So tips go through the stores, which
  keep a share. Read both rules again before release.
- **Children and friends.** Read in December 2026, to be read again before release. Friends and races were made to stay clear of the strict rules:
  names come from our lists, there is no chat, no search and no strangers, and nothing about a person is asked or kept.
  What is typed into Send Feedback goes to the owner alone, and no player sees it. Apple's form has it under Customer Support, not linked to them (`docs/store-page.md`). Google's is still to be filled in.
  - Apple: such names are not "user-generated content" (1.2), and there is no messaging to declare for the age rating. Do not choose the
    **Kids Category** (1.3): it forbids links out and purchases without a parental gate, and it cannot really be left again.
    An app with accounts must let them be deleted inside it (5.1.1): "Remove name" does that.
  - Google: the rules for social features speak of freely written content shared among players, which there is none of. If children are among the chosen
    ages, the Families policy applies: no ads or trackers (there are none) and honest answers on data. It asks for a parent's switch only for "social features", which it describes as sharing freely
    written content or talking to large groups (read on 2026-12-26). Friends by code and races are neither, so there is no such switch.
  - Laws on children's data (COPPA, GDPR) still ask for a privacy text that names what is kept, the secret key too.
- **More than a website.** Apple turns away apps that are only a wrapped website (4.2). This is a whole game that plays offline, with its files
  inside, so that should be fine.
- **Privacy text.** Built: `server/pages/privacy.html`, `/privacy` on the leaderboard's server, linked from Settings. Online since 2026-12-26. Change it, and its date, whenever the server keeps something new. Both stores want one, on the web, even for a game that keeps this little. What to say is under
  "What is kept" in `docs/leaderboard.md`.
- **Rights.** See the end of `docs/art-and-sound.md`: the songs and four sounds are from Pixabay, and each one's page is still to be noted.
- **Store page.** The draft is in `docs/store-page.md`.

## To check on real phones

Not yet confirmed on an iPhone:

- a steady 60 frames a second on an iPhone 12 or older
- "Tap to enter" and the music after it; the silent switch; a call in the middle of a quest
- adding to the home screen, playing offline, turning the phone on its side
- how the hop feels beside Leaplet on the same phone (`JUMP` and `CAMERA`; the owner decides)
