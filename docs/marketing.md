# Marketing

To run the pages, start at `docs/marketing-run.md`. This is the plan behind it. The words, the calendar and whom to write to are in `docs/marketing-posts.md`. Apple's pages and the licences were read on 2027-01-01.
**L** is launch day. Nothing is posted, sent or put at Apple without the owner's yes.

**Everything comes out together** (the owner, 2027-01-01): the game, the four pages and the films, on one day. There are no weeks of teasing, no pre-order and no "soon".

## Who it is for

People with an iPhone who like a quick game and a good tale: knights, castles, a dragon, a bit of silliness. Grown-ups first, as they hold
the phone and the account; families come along by themselves. The game is not in the European Union and mainland China yet, so some who ask will have to wait.

## The four pages

The same film goes on all four, with words of its own on each. Everything is real play.

| Page | What it is for | On L | The week after | Then |
|---|---|---|---|---|
| TikTok | Being found by strangers. The funny and the fierce | 3 films | 3 | 2 a week |
| YouTube (Shorts) | Being found for longer, as people search there | 3 | 3 | 2 a week |
| Instagram (Reels) | The look: the lands, Camelot | 3 | 3 | 2 a week |
| Facebook | Friends, family and testers, who share it | 3 | 3 | 1 a week |

Three films on the first day, so that no visitor finds an empty page. One sitting of half an hour covers two films on all four pages.

After two weeks look at two numbers for each film: how many watched to the end, and how many came to the store by that page's link.
Make more of the best one, and drop the page that brings nobody.

## The day itself

1. Some days before: open the four accounts, with pictures and words but no films. Ready the films as drafts where the site allows it.
2. Apple has passed the game, and it waits for the button. Press it in the morning. It can take up to a day until everyone sees it in the store.
3. Look it up in the App Store on a phone. **Only when it is there** do the films go up, as every one of them ends with "Download on the App Store".
4. Put the store's link on each page, post the three films, then send the letters.

## What Apple offers

| | What Apple says | With everything on one day |
|---|---|---|
| **Asking to be featured** | In App Store Connect, under Nominations. At least 3 weeks ahead by the [help page](https://developer.apple.com/help/app-store-connect/manage-featuring-nominations/nominate-your-app-for-featuring/), 2 by [another page](https://developer.apple.com/app-store/getting-featured/), and up to 3 months for the widest chance. Free, and no promise | It would hold L back by three weeks. It is open to big updates too |
| **Pre-order** | Only after [Apple's review](https://developer.apple.com/help/app-store-connect/manage-your-apps-availability/publish-for-pre-order/), then 2 to 180 days until L | Not used |
| **A link for each page** | [Campaign links](https://developer.apple.com/help/app-store-connect-analytics/acquisition/campaign-links/) show what each link brought, once 5 people have come by it. They can be made only when Apple has numbers for the game | Does not hold L back, but the links come a day or so after it |

**Recommendation: do not wait for Apple.** Launch when the game is ready, and ask to be featured with the first big update, three weeks or more before it.

## The links

On L every page has the plain link `https://apps.apple.com/app/id<APP>`. `<APP>` is the game's number at Apple. A day or two later, as soon as the + stands beside Campaigns
(App Store Connect, the game, Analytics, Acquisition), make the first campaign link, take `<PROVIDER>` from it, and change the link on each page once:

| Page | Link |
|---|---|
| TikTok | `https://apps.apple.com/app/id<APP>?pt=<PROVIDER>&ct=tiktok&mt=8` |
| YouTube | the same with `ct=youtube` |
| Instagram | the same with `ct=instagram` |
| Facebook | the same with `ct=facebook` |
| Creators and press | the same with `ct=press` |

## What a film says

The words speak to the player's wish to be someone bold. They tell a story and never explain the screen: not "There is a dragon to slay", "A joust to win" (the owner, 2027-01-01).
A great moment has no words: the dragon comes without warning, and nobody is told what it is. The joust and the city are side quests: scenes in a greater tale, never what a film is about. **The Grail is never seen in play** (the painted headers may have it); the film fades to white before it.

## Sound in the films

The owner chose six songs on Pixabay. Its [licence](https://pixabay.com/service/terms/) allows all six in films. Four are registered with the copyright check of YouTube, as their pages say, so a film
with one of them would be [claimed by itself](https://pixabay.com/blog/posts/how-to-clear-a-youtube-content-id-claim-with-a-pix-190/), and the owner would have to answer with the certificate from the song's page, on each site. Their pages were read on 2027-01-01.

| Song | Page on Pixabay | Registered |
|---|---|---|
| The Sun Explodes Behind the Hero, OpenMindAudio (made with AI) | [492714](https://pixabay.com/music/epic-classical-cinematic-the-sun-explodes-behind-the-hero-short-preview-492714/) | No. **Used** |
| Devotion, raspberrymusic | [388145](https://pixabay.com/music/main-title-devotion-trailer-ident-cinematic-388145/) | No. **Used** |
| Epic Trailer Music, ArctSound | [647919](https://pixabay.com/music/main-title-epic-trailer-music-647919/) | Yes |
| Take The Crown, ArctSound | [197403](https://pixabay.com/music/main-title-take-the-crown-epic-cinematic-short-edition-197403/) | Yes |
| Epic War Background Music, MaksymMalko | [561088](https://pixabay.com/music/military-historical-epic-war-background-music-561088/) | Yes |
| Epic Trailer (Short Cut), NotProd | [391915](https://pixabay.com/music/main-title-epic-trailer-short-cut-391915/) | Yes |

Under the song lie the game's own sounds: what it makes in code, and the coins and chains, whose [licence](https://sonniss.com/gdc-bundle-license/) allows use in films. The songs inside the game stay out, as their pages are
not known and a claim could not be answered. A song that is not registered today can be registered later; the page and the day it was read are the answer then.

## Making the films

`npm run dev -- --port 5199`, then `node art/tools/video/film.mjs <name>`. What each film shows is in `art/tools/video/films.mjs`. They go to
`C:\Dev\lance-a-hop-marketing\videos`, outside the repo, and the songs lie beside them in `music`. Scenes change on the beats of the song (`SONGS`). The pictures for the pages are made by `python art/tools/store/pages.py`.

Each film ends with the same card, `CARD`. [Apple wants](https://developer.apple.com/app-store/marketing/guidelines/) its own black badge, "Download on the App Store", once in a video, not moved, turned or redrawn, and the small
trademark line. The badge is Apple's file, `art/store/app-store-badge.svg`, and is never changed.
`node art/tools/video/film.mjs all --only=card` puts a new card on all films without filming the rest again.
