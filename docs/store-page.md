# The App Store page

The owner approved the words, and they stand at Apple since 2026-12-29. Nothing has been sent for review. What is still missing is under "Left to do". Apple's limits were read on 2026-12-28.

| Field | Limit | Draft |
|---|---|---|
| Name | 30 | Lance-a-Hop |
| Subtitle | 30 | Quest for the Holy Grail |
| Keywords | 100 | knight,castle,jump,medieval,arcade,camelot,king,arthur,dragon,joust,race,kingdom,friends,offline |
| Promotional text | 170 | Hear ye, hear ye! Knights wanted at Camelot. There is a dragon to slay, a city to save and a Holy Grail to find. No ads to bother you on the way. |
| Category | | Games: Action, then Adventure |
| Price | | Free, with gifts to the maker as in-app purchases. Set at Apple |
| Countries | | All but the European Union and mainland China, for now. Set at Apple. China wants a security report and a filing about what was made with AI |
| Privacy address | | https://lance-a-hop-board.lance-a-hop.workers.dev/privacy |
| Support address | | https://lance-a-hop-board.lance-a-hop.workers.dev/support |

## Description

It speaks to people, not to players who want a manual: the theme first, short, and nothing about how the game works, what is safe in it, or gifts (the owner, 2026-12-29).

Hear ye, hear ye! Finally, a game with no ads!

The Holy Grail is out there, and Camelot needs someone bold enough to go and get it. Lead the knights over rivers and mountains, through dark forests and a burning castle, all the way up to the heavens.

Ride out as Sir Lance-a-Hop. Call Sir Perci-vault, Guinevault and Mini Merlin to your side. Even King Arthur himself will join you, once you have earned it.

Then come home and build Camelot, from a humble hamlet to a mighty kingdom. Win the joust. Save the city. Slay the dragon.

Race your friends online, or play offline wherever you roam. Great for all ages.

Your horse is saddled and the Grail is waiting. Hop to it!

## Answers for Apple

All of this but the privacy answers stands at Apple since 2027-01-01, each with the owner's yes.

### Age rating

9+, as Apple works it out of the answers. 12+ in Vietnam, all ages in Korea, which takes no number from us for that so far. Apple does not sell the game in Afghanistan and Morocco with these answers, because of laws there.

| Question | Answer | Why |
|---|---|---|
| Cartoon or fantasy violence | Infrequent | The Joust, Slay a Dragon, and falls without harm, in cartoon looks. Most of the game is jumping. Gives 9+ |
| Guns or other weapons | Infrequent | Lances, and weapons thrown at boards in The Targets, never at people. Gives 9+ |
| Contests | Infrequent | Boards for the week and the Daily, and races with friends, all by choice. The owner's decision. If a reviewer calls them frequent, it becomes 13+ |
| User-generated content | No | Names are put together from lists. Nothing players write is shown to others |
| Messaging and chat, social media | No | Friends see names, scores and races, and cannot write |
| Advertising | No | There is none |
| Loot boxes, gambling, simulated gambling | None | A gift to the maker gives a fixed badge, and nothing by chance |
| Parental controls, age assurance | No | There are none |
| Web access, shared location | No | |
| All else (realistic violence, horror, crude humor, alcohol, medical, sexual) | None | |

### Notes for the reviewers

> Lance-a-Hop is a free game for one thumb: hold to charge a jump, let go to land on the next platform.
>
> No sign-in is needed and there is no account.
>
> GIFTS (in-app purchases)
> On the first screen, tap Give a Gift at the top. Pick A Crust, A Pie or A Feast, then tap Give Gift. A gift helps the maker and gives nothing in play, only a small Contributor badge beside the player's name on the leaderboard. To see the badge, first take a name: tap Leaderboard, then Choose a name. Names come from our lists and cannot be typed.
>
> FRIENDS AND RACES
> These need two devices, each with a name.
> 1. On the first, tap Social, then Invite a friend. It shows a code.
> 2. On the second, tap Social, then I have a code, and type it in.
> 3. On one, tap Social, then Play together. On the other, tap Social, then Join.
> There is no chat. Players can only meet through a code that one of them gives to the other.
>
> DELETING DATA
> Leaderboard, then Remove name, deletes the name and all that is kept with it.

Change them with the game, if a button there gets another name.

### Privacy

Prepared on 2027-01-01 from Apple's list of data types, `PrivacyInfo.xcprivacy`, and `server/pages/privacy.html` as on `claude/server-checks-ab6228`, which is newer than `painted-look`. **Enter it only once that branch is merged and the page is live.** Tracking: no, for all.

| Apple's type | What it is | Linked to the player | Used for |
|---|---|---|---|
| User ID | The name from the lists, the scrambled key, the public half of the App Attest key | Yes | App functionality |
| Gameplay Content | Scores, counts, the kept jumps of top rides, friends, gifts to the kingdom | Yes | App functionality, analytics |
| Product Interaction | The day last ridden, and how long in all | Yes | App functionality, analytics |
| Purchase History | The scrambled mark of a gift, for the badge | Yes | App functionality |
| Customer Support | What is written with Send Feedback | No | App functionality |
| Other Diagnostic Data | Error reports without a name, kept 90 days | No | App functionality |

Analytics, because the totals of each day count how many players rode and how many new ones came back. Payment details are not ours to declare: only Apple sees them.

Where the three disagree:

1. `PrivacyInfo.xcprivacy` lacks Product Interaction, Purchase History and Customer Support, and the purpose Analytics.
2. `privacy.html` on `painted-look` does not name the mark of a gift, the badge or App Attest, and says Leave feedback for Send Feedback. The branch above mends all of it.
3. The game says "Nothing else about you is kept" where a name is chosen (`FIRST` in `src/ui/scroll.js`). The privacy page lists more.

Two doubts. Apple's type Contacts also names a "social graph". The friends in the game are put under Gameplay Content, as they come from codes and never from the phone's contacts. And the internet address is held in memory for up to a day against floods of error reports. It is not declared, as Apple has no type for it and it is never saved.

### The rest

- **Copyright:** 2027 and the owner's name. **Contact for the reviewers:** the owner, with the game's email. He typed both himself. **Sign-in required** is off.
- **Release:** by hand. After Apple's yes the game waits until the owner presses the button.
- **Content rights:** yes, it has content of others, with the rights (`docs/art-and-sound.md`, Licences).
- **Kids Category:** no.
- **Encryption:** only what the phone has itself (`ITSAppUsesNonExemptEncryption` is false).
- **Gifts:** $1, $4 and $8. Each has `art/store/review-gift-page.jpg` (1320 x 2868) as its picture for the review, and a note how to get there. Apple takes any size that the app's own pictures may have.
  It was taken on the dev server with `?badge&pay`. Take it anew if the gift page changes much.
- **15% and not 30%:** the owner sent the form of Apple's Small Business Program on 2027-01-01. Apple answers by email. It counts from 15 days after the end of the Apple month in which it says yes.
- **App Attest:** on for `com.lanceahop.game` since 2027-01-01. The App ID prefix is `H23FM98YH6`, as the server expects.
- **European law for traders (DSA):** Apple asks everybody, also those who do not sell there. The owner answered it on 2027-01-01. Look at it again before the game is sold in the EU.
- **May stay empty:** marketing address, accessibility (which features for people with disabilities the game has), picture of a gift for offers, Game Center, the licence for games in Vietnam, and the two papers for China.

## Left to do, in this order

1. Merge the server's work, deploy it, and with it the new privacy page.
2. Mend `PrivacyInfo.xcprivacy` and the line in the game (see Privacy), before the next build.
3. Send the new build to TestFlight. Look there that rides are signed and the badge comes.
4. Enter the privacy answers, and press Publish there.
5. On the version's page choose the build, and add the three gifts to the version: the first ones must go to review together with it.
6. Read the notes for the reviewers once more beside the new build.
7. Add for Review, only on the owner's yes.

## Pictures

Seven, in `art/store`, approved by the owner and at Apple since 2026-12-30, in this order. Real pictures of the game in a gold frame with a few words above. Apple wants PNG, 1206 x 2622, and uses those for all iPhones. The map is shown without the button of the Daily.

The wide header over the page is the owner's `art/paintings/store-header.jpg`, fitted to 3840 x 1646 (`art/store/header.jpg`). At Apple since 2026-12-30. Only iOS 27 and later show it.
