# The Contributor badge

Whoever gives the maker a gift gets a badge beside their name on the boards. It gives nothing in play. Both sides
are built (`src/badge.js`, `server/badge.js`), the server's for Apple only. **The server is not online with it yet, and no real gift has tried it** ([`leaderboard.md`](leaderboard.md), "Going live"). Until then it answers `/badge` with 404, the game keeps the
proof, and no badge shows.

## What the game does

- After a gift it keeps the store's proof in the save, `giftProof`, apart from the name. The newest gift takes the place of the one before.
- It sends the proof (`src/badge.js`) right after a gift, after a name has been chosen, and when the game starts, as long as there is a name and
  the server has not said yes. After a yes (`badge` in the save) only a new gift is sent.
- Changing the name sends nothing, as the key, and so the player's line, stays the same. Remove name (`/leave`) ends the line and the badge with it. The proof stays on
  the phone, and the next name sends it again.
- It draws the small badge on any row that says `badge: true`, and the large one on the player's own ribbon once `/badge` has said yes.

## The route

`POST /badge`, like every other route of `server/board.js`, with the body

| Field | What |
|---|---|
| `key`, `name`, `hero` | As with `/gift`: the player's secret, and what begins their line if there is none |
| `store` | `apple` or `google` |
| `gift` | `gift_crust`, `gift_pie` or `gift_feast`. Refuse any other |
| `proof` | See below. One from Apple is some thousand letters long |

| Answer | When |
|---|---|
| 200 `{ "badge": true }` | The store says that it was paid, and no other name has it. Also when this name has it already |
| 400 `{ "error": "proof" }` | Not a proof, not of this game or this gift, not paid, or paid back |
| 400 `{ "error": "used" }` | Another name has this proof |
| 400 `{ "error": "rider" }` or `"taken"` | No proper key, name or hero; or the line had to be begun and the name is another player's |
| 503 `{ "error": "store" }` | The store could not be asked, the server has no Apple key yet, or the proof is from Google. The game tries again at its next start |

The game treats every answer but the first alike: it keeps the proof and shows nothing.

## The proof

Read in the plugin in use, `@capgo/native-purchases` 9.0.1. `proofOf` in `src/platform/shop.js` picks it out.

**Apple: `jwsRepresentation`,** the transaction as signed by Apple (StoreKit 2): three parts in base64url with dots between them. The middle one is JSON with
`transactionId`, `productId`, `bundleId`, `environment`, and `revocationDate` if it was paid back. The plugin also gives a `receipt`, the old
kind; it is not used. The server does both of these, by Apple's guides as read on 2027-01-01:

1. It checks the signature (ES256) and the certificates in the header (`x5c`) up to Apple Root CA G3, as of the day it was signed. So a made-up proof is refused without asking Apple, and nobody can
   guess the number of another player's gift.
2. It asks Apple, as money may have been paid back since: Get Transaction Info of the App Store Server API, `/inApps/v1/transactions/{transactionId}`, at `api.storekit.apple.com` or `api.storekit-sandbox.apple.com`. Which one,
   the signed `environment` says. Trying the first and then the other would not do: developers report on Apple's forum that the first answers 401 until the app is out.

Both times `bundleId` must be `com.lanceahop.game`, `productId` the `gift`, and there must be no `revocationDate`. Apple is asked once for each badge: a gift paid back later leaves the badge.

The server signs its question with the owner's In-App Purchase key, from the Worker secrets `APPLE_IAP_KEY` (what is in the `.p8` file), `APPLE_IAP_KEY_ID` and `APPLE_IAP_ISSUER`. How the owner makes it is in
[`leaderboard.md`](leaderboard.md). Never put it into the repo or the chat.

**Google: `purchaseToken`. To be built with the Android app;** until then the answer is 503, so the game keeps the proof and tries again. Ask the Google Play Developer API, `purchases.products.get`, with the package `com.lanceahop.game`, the `gift` as product and the token.
`purchaseState` must be 0 (paid). The game has used the gift up by then so that it can be given again, so `consumptionState` 1 is right and no reason to
refuse. It needs a service account that the owner lets into the Play Console.

Look this one up in Google's own guide first: it is from memory.

**Pretend money counts too.** Gifts through TestFlight, and those of Apple's reviewers, come from the sandbox (`environment` is `Sandbox`; Google has `purchaseType` 0).
A reviewer who gives one must see the badge come, as the page promises it. Such lines have `sandbox` 1, so that they can be cleared before launch
("The fresh start" in [`leaderboard.md`](leaderboard.md)).

## One proof, one name

- What makes a proof the same is Apple's `transactionId` or Google's token, not the whole text: Apple signs the same gift anew each time it is asked. Only a hash of it, with the store before it, is
  kept, not the proof itself.
- It is in a table of its own, `badges`, one line to a player and each hash only once, so that two cannot take it at the same moment. Not in `riders`: `shown` in `server/board.js` sends all
  columns of a line to the other players.
- A name that brings a second proof keeps the badge; the new one takes the place of the old, which is free again.
- `/leave` deletes the player's row there, which sets the proof free. So does deleting a line by hand (`docs/leaderboard.md`).

## On the boards

Each row in `top` of `/board` (all four boards) and in `friends` of `/friends` gets `badge: true` if that player has one. Otherwise it is left out.

## To try

Give, change the name, remove it, choose another: the badge comes back. Give without a name, then choose one: it comes. The same proof from a second key while the first has it: `used`.
To look at it without a server: `npm run dev` and `?badge`, and `?badge&pay` for the gift page too.

## Still open

- **A new phone without the old save.** Google forgets a gift once it is used up. Apple hides used-up gifts too, unless `SKIncludeConsumableInAppPurchaseHistory` is set to true in
  `ios/App/App/Info.plist` (iOS 18 and later). With it the game finds the newest old gift at its start and sends it, which is built and tested in `settle`, but not tried on a phone. The same key
  also saves the proof of a gift that was approved while the game was closed. But the old name still has the proof, so the server says `used`, unless the
  owner would rather let the newest name have it.
