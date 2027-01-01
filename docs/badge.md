# The Contributor badge

Whoever gives the maker a gift gets a badge beside their name on the boards. It gives nothing in play. The game's side is built;
**the server's side is not**. This is all it takes to build it. Until then the server answers `/badge` with 404, the game keeps the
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
| 5xx | The store could not be asked. The game tries again at its next start |

The game treats every answer but the first alike: it keeps the proof and shows nothing.

## The proof

Read in the plugin in use, `@capgo/native-purchases` 9.0.1. `proofOf` in `src/platform/shop.js` picks it out.

**Apple: `jwsRepresentation`,** the transaction as signed by Apple (StoreKit 2): three parts in base64url with dots between them. The middle one is JSON with
`transactionId`, `productId`, `bundleId`, `environment`, and `revocationDate` if it was paid back. The plugin also gives a `receipt`, the old
kind; it is not used. There are two ways to check it:

1. Ask Apple: read `transactionId` from it and call Get Transaction Info of the App Store Server API
   (`/inApps/v1/transactions/{transactionId}`), first at the production address and then at the sandbox. It also tells of money paid back since. It needs an In-App
   Purchase key that the owner makes in App Store Connect. **Best.**
2. Check the signature (ES256) and the chain of certificates in its header (`x5c`) up to Apple Root CA G3. No key needed, but it knows nothing of money paid back later.
   Never believe the middle part without one of the two: anybody can write one.

Then `bundleId` must be `com.lanceahop.game` and `productId` the `gift`.

**Google: `purchaseToken`.** Ask the Google Play Developer API, `purchases.products.get`, with the package `com.lanceahop.game`, the `gift` as product and the token.
`purchaseState` must be 0 (paid). The game has used the gift up by then so that it can be given again, so `consumptionState` 1 is right and no reason to
refuse. It needs a service account that the owner lets into the Play Console.

Look up both in the stores' own guides before building: the addresses above are from memory, only the plugin was read.

**Pretend money counts too.** Gifts through TestFlight, and those of Apple's reviewers, come from the sandbox (`environment` is `Sandbox`; Google has `purchaseType` 0).
A reviewer who gives one must see the badge come, as the page promises it. Mark such lines, so that they can be cleared before launch.

## One proof, one name

- What makes a proof the same is Apple's `transactionId` or Google's token, not the whole text: Apple signs the same gift anew each time it is asked. Keep a hash of it with the store before it,
  not the proof itself.
- Keep it in a table of its own, with the hash as its key and the player's `id` beside it, so that two cannot take it at the same moment. Not in `riders`: `shown` in `server/board.js` sends all
  columns of a line to the other players.
- A name that brings a second proof keeps the badge; the new one takes the place of the old, which is free again.
- `/leave` deletes the player's row there, which sets the proof free. So does deleting a line by hand (`docs/leaderboard.md`).

## On the boards

Each row in `top` of `/board` (all four boards) and in `friends` of `/friends` gets `badge: true` if that player has one. Leave it out or send `false` otherwise.

## To try

Give, change the name, remove it, choose another: the badge comes back. Give without a name, then choose one: it comes. The same proof from a second key while the first has it: `used`.
To look at it without a server: `npm run dev` and `?badge`, and `?badge&pay` for the gift page too.

## Still open

- **A new phone without the old save.** Google forgets a gift once it is used up. Apple hides used-up gifts too, unless `SKIncludeConsumableInAppPurchaseHistory` is set to true in
  `ios/App/App/Info.plist` (iOS 18 and later). With it the game finds the newest old gift at its start and sends it, which is built and tested in `settle`, but not tried on a phone. The same key
  also saves the proof of a gift that was approved while the game was closed. But the old name still has the proof, so the server says `used`, unless the
  owner would rather let the newest name have it.
- **The privacy text** (`server/pages/privacy.html`), when the server's side is built. To the list of what is kept: "if you gave a gift, a scrambled mark of it, so that it gives a badge to one name only". To
  what others can see: "and whether you have the Contributor badge". Remove name deletes both. There and in `support.html`, Leave feedback is now called Send Feedback.
