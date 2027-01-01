# The App Store page

The owner approved the words, and they stand at Apple since 2026-12-29. Nothing has been sent for review. Still missing there: age rating, the privacy answers, copyright, and whom Apple's reviewers can call. Apple's limits were read on 2026-12-28.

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

**Not entered yet.** The age rating, copyright, contact, notes and the release by hand wait for the owner's yes, as he sees each in the form.

### Age rating

Read from Apple's guide on 2027-01-01. Apple works the rating out of the answers. The form may word some differently.

| Question | Answer | Why |
|---|---|---|
| Cartoon or fantasy violence | Infrequent | The Joust, Slay a Dragon, and falls without harm, in cartoon looks. Most of the game is jumping. Gives 9+ |
| Guns or other weapons | Infrequent | Lances, and weapons thrown at boards in The Targets, never at people. Gives 9+ |
| Contests | To settle with the owner | Boards for the week and the Daily, and races with friends. Infrequent gives 4+, frequent 13+ |
| User-generated content | No | Names are put together from lists. Nothing players write is shown to others |
| Messaging and chat, social media | No | Friends see names, scores and races, and cannot write |
| Advertising | No | There is none |
| Loot boxes, gambling, simulated gambling | None | A gift to the maker gives a fixed badge, and nothing by chance |
| Parental controls, age assurance | No | There are none |
| Web access, shared location | No | |
| All else (realistic violence, horror, crude humor, alcohol, medical, sexual) | None | |

### Notes for the reviewers

Draft, not yet approved:

> Lance-a-Hop is a free game for one thumb: hold to charge a jump, let go to land on the next platform.
>
> No sign-in is needed and there is no account. Everything can be seen without one.
>
> Gifts (in-app purchases): on the first screen, tap Give a Gift at the top. Pick A Crust, A Pie or A Feast, then tap Give Gift. A gift helps the maker and gives nothing in play, only a small Contributor badge beside the player's name on the leaderboard. To see the badge, first take a name: tap Leaderboard, then Choose a name. Names come from our lists and cannot be typed.
>
> Friends and races need two devices, each with a name from the leaderboard. On the first, tap Social, then Invite a friend, and read the code. On the second, tap Social, then I have a code, and type it in. Then tap Social, Play together on one, and Join on the other. There is no chat. Players can only meet through a code that one of them gives to the other.
>
> A name and all that is kept with it can be deleted in the game: Leaderboard, then Remove name.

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

- **Kids Category:** no.
- **Encryption:** only what the phone has itself (`ITSAppUsesNonExemptEncryption` is false).
- **Gifts:** each needs a picture for the review, in any size Apple takes for the app's own pictures. `art/store/review-gift-page.jpg` (1320 x 2868) shows all three, so one picture does for all. It was taken from the dev server with `?badge&pay`: the prices there are written in the game, and a phone may show them as $1.00.
- **15% and not 30%:** Apple's Small Business Program. The owner enrols as Account Holder at https://developer.apple.com/app-store/small-business-program/ after the Paid Apps agreement is accepted. It starts 15 days after the end of the Apple month in which Apple says yes, so it is best done before launch.

## Pictures

Seven, in `art/store`, approved by the owner and at Apple since 2026-12-30, in this order. Real pictures of the game in a gold frame with a few words above. Apple wants PNG, 1206 x 2622, and uses those for all iPhones. The map is shown without the button of the Daily.

The wide header over the page is the owner's `art/paintings/store-header.jpg`, fitted to 3840 x 1646 (`art/store/header.jpg`). At Apple since 2026-12-30. Only iOS 27 and later show it.
