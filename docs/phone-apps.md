# The way to the phone stores

The goal is a **free** app on Google Play and the App Store. The website is only for the owner's testers while the
game is being built, and closes once the apps are out. Nothing here is started: each step waits for the
owner's word.

## The order

1. **Leaderboard.** Done (`docs/leaderboard.md`).
2. **A gift to the maker.** The page is there, but Pay only says that it is not ready yet. `?pay` on the dev server shows it with a pretend shop. It is
   paid through the stores, so `shop` in `src/platform/tips.js` is filled in with the apps. The owner wants it working in the first release.
3. **The store apps**, by wrapping this same game with Capacitor.
4. **Close the website and make the repo private**, so the songs and sounds are no longer open to download.

## One game, two stores

The iPhone app, the Android app and, until they are out, the testers' website run the same `dist/`. Do not copy the game or fork it for a
store. Whatever must differ goes in `src/platform/`, where a function can ask which home it is in.

| Subject | Now, on the web | What an app needs |
|---|---|---|
| Saving (`save.js`) | `localStorage` | iPhones can clear it when space is short. Keep a second copy in native storage and read it back if the first is gone |
| Leaving and returning (`app.js`) | `visibilitychange`, `pagehide` | The same, checked on real phones |
| Offline (`app.js`) | Service worker | None: the app carries its files. `keepOffline` must do nothing there |
| Silent switch (`app.js`) | `navigator.audioSession` | Check on an iPhone |
| Back button | Not handled | Android expects it: close a sheet, then the page, then leave |
| Upright only | Asked for in the manifest | Set in each native project |
| Tips (`tips.js`) | The page is there, but Pay only says that it is not ready yet | Three small purchases that can be bought again: crust $1, pie $4, feast $8 |
| Buzzing (`buzz.js`) | `navigator.vibrate`: Android only | Capacitor's haptics, for iPhones too |
| Sharing a picture (`share.js`) | `navigator.share`, or a download | Capacitor's share sheet |
| Links to a friend or a race (`share.js`) | `#friend=` and `#race=` on the website's own address | One fixed address that opens the app (Universal Links, App Links), with a small page there for who does not have it. Its home is the leaderboard's server on Cloudflare, which stays when the website closes |
| Being told of a race | Only seen while the game is open | Later, if wanted: a push message. It needs the player's leave and a service that sends it |

## Already right

- Built with relative addresses (`base: './'`), so it runs from any folder, a native app's too.
- Everything ships inside but the leaderboard, friends and races; no tracking or accounts.
- One place for input, saving and lifecycle. Notches and rounded corners are allowed for in the styles.
- Icons are remade at any size from the paintings by `art/tools/make_icons.py`.

## To settle on the way

- **Size.** The build is about 60 MB, 49 of it songs at 256 kbit/s. The owner allows a lower bit rate, but no song may be cut: at 128 they come to about 25 MB. On the web
  songs stream; in an app they come along, and so play offline.
- **Native folders.** Capacitor makes `ios/` and `android/` at the root. Keep them in the repo, without build output.
  An iPhone build needs a Mac or a cloud build service.
- **Accounts.** Apple charges yearly and Google once. The owner opens both accounts and holds the passwords and
  signing keys. Keys never go in this repo.
- **Tips.** Apple's rules (3.1.1) name in-app purchase as the way to tip a developer, and have turned away links to outside
  tip pages. Links are allowed in the US only. Google's rules point the same way. So tips go through the stores, which
  keep a share. Read both rules again before release.
- **Children and friends.** Read in December 2026, to be read again before release. Friends and races were made to stay clear of the strict rules:
  names come from our lists, there is no chat, no search and no strangers, and nothing about a person is asked or kept.
  - Apple: such names are not "user-generated content" (1.2), and there is no messaging to declare for the age rating. Do not choose the
    **Kids Category** (1.3): it forbids links out and purchases without a parental gate, and it cannot really be left again.
    An app with accounts must let them be deleted inside it (5.1.1): "Remove my name" does that.
  - Google: the rules for social features speak of freely written content, which there is none of. If children are among the chosen
    ages, the Families policy applies: no ads or trackers (there are none) and honest answers on data. It asks for a parent's switch only for "social features", which it describes as sharing freely
    written content or talking to large groups (read on 2026-12-26). Friends by code and races are neither, so there is no such switch.
  - Laws on children's data (COPPA, GDPR) still ask for a privacy text that names what is kept, the secret key too.
- **More than a website.** Apple turns away apps that are only a wrapped website (4.2). This is a whole game that plays offline, with its files
  inside, so that should be fine.
- **Privacy text.** Both stores want one, on the web, even for a game that keeps this little. What to say is under
  "What is kept" in `docs/leaderboard.md`.
- **Rights.** See the end of `docs/art-and-sound.md`: the songs and four sounds are from Pixabay, and each one's page is still to be noted.
- **Store page.** Name, short text, pictures from a phone, age rating, privacy answers.

## To check on real phones

Not yet confirmed on an iPhone:

- a steady 60 frames a second on an iPhone 12 or older
- "Tap to enter" and the music after it; the silent switch; a call in the middle of a quest
- adding to the home screen, playing offline, turning the phone on its side
- how the hop feels beside Leaplet on the same phone (`JUMP` and `CAMERA`; the owner decides)
