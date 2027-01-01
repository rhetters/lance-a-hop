# Marketing before launch

The plan. The words, the calendar and whom to write to are in `docs/marketing-posts.md`. Apple's pages and the licences were read on 2027-01-01.
**L** is launch day. Nothing is posted, sent or put at Apple without the owner's yes.

## Who it is for

People with an iPhone who like a quick game and a good tale: knights, castles, a dragon, a bit of silliness. Grown-ups first, as they hold
the phone and the account; families come along by themselves. Not for sale yet in the European Union and mainland China, so some who ask will have to wait.

## The four pages

The same film goes on all four, with words of its own on each. Everything is real play.

| Page | What it is for | How often before L | Launch week | The two weeks after |
|---|---|---|---|---|
| TikTok | Being found by strangers. The funny and the fierce: falls, the dragon | 2 a week | 5 | 3 a week |
| YouTube (Shorts) | Being found for longer, as people search there | 2 a week | 5 | 3 a week |
| Instagram (Reels) | The look: the lands, Camelot | 2 a week | 5 | 3 a week |
| Facebook | Friends, family and testers, who share it | 2 a week | 5 | 2 a week |

Three films go up on the first day, so that no visitor finds an empty page. One sitting of half an hour covers two films on all four pages.
This is a guess until the owner has said how much time there is; with less, leave out Facebook's second film first.

After two weeks look at two numbers for each film: how many watched to the end, and how many came to the store by that page's link.
Make more of the best one, and drop the page that brings nobody.

## What Apple offers

| | What Apple says | What it does to the launch date |
|---|---|---|
| **Asking to be featured** | In App Store Connect, under Nominations. At least 3 weeks ahead by the [help page](https://developer.apple.com/help/app-store-connect/manage-featuring-nominations/nominate-your-app-for-featuring/), 2 by [another page](https://developer.apple.com/app-store/getting-featured/), and up to 3 months for the widest chance. Free, and no promise | L is at least 3 weeks after asking. It can run while the last work is done |
| **Pre-order** | For free games too. The game must have [passed Apple's review first](https://developer.apple.com/help/app-store-connect/manage-your-apps-availability/publish-for-pre-order/), and L is then 2 to 180 days away. It can be released early. It must be [complete, and not change much](https://developer.apple.com/app-store/review/guidelines/) before L (2.3.11) | The game must be finished earlier, by as long as the pre-order runs. A small fix in between is fine |
| **A link for each page** | [Campaign links](https://developer.apple.com/help/app-store-connect-analytics/acquisition/campaign-links/) show what each link brought, once 5 people have come by it. They can be made only when Apple has numbers for the game | None, but they cannot be ready on the first day |

**Recommendation: a pre-order of four weeks.** Finish the game, have it reviewed, and choose L four weeks after it passes. Ask to be featured as
soon as L is known, before sending it for review if possible. The films then lead somewhere from the first day: one press, and the game comes by itself at L. Without
a pre-order everyone who likes a film before L is lost. The price is that the game must be finished four weeks sooner.

## The links

| Page | Link |
|---|---|
| TikTok | `https://apps.apple.com/app/id<APP>?pt=<PROVIDER>&ct=tiktok&mt=8` |
| YouTube | the same with `ct=youtube` |
| Instagram | the same with `ct=instagram` |
| Facebook | the same with `ct=facebook` |
| Creators and press | the same with `ct=press` |

`<APP>` is the game's number at Apple. `<PROVIDER>` comes with the first campaign link (App Store Connect, the game, Analytics, Acquisition, Campaigns, +).
Until the + is there, every page has the plain link `https://apps.apple.com/app/id<APP>`. Look for the + from a day after the pre-order begins. Apple does not say
whether pre-orders are enough for it; if not, it comes a day or so after L.

## Sound in the films

| Sound | May it be used? |
|---|---|
| What the game makes in code: lute, hooves, wood, trumpets, the dragon | Yes. It is ours |
| Coins and chains (Sonniss GDC 2023) | Yes. The [licence that came with them](https://sonniss.com/gdc-bundle-license/) allows use in films and showing them in any medium, without naming anyone. Never as sounds by themselves |
| The songs, and the five other sounds from Pixabay | **Left out.** The [licence](https://pixabay.com/service/terms/) allows it, but some songs there are [registered with YouTube's copyright check](https://pixabay.com/blog/posts/how-to-clear-a-youtube-content-id-claim-with-a-pix-190/), and the answer to a claim is the song's page or its certificate. We know neither, so a film could be silenced, or earn money for someone else, and we could not prove our right |

To use a song later, find its page on Pixabay, download the certificate if it has one, and write the page in `docs/art-and-sound.md`.
The same copyright check may one day trouble players who film the game, which is one more reason to find the pages.

## Making the films

`npm run dev -- --port 5199`, then `node art/tools/video/film.mjs <name>`. What each film shows is in `art/tools/video/films.mjs`. They go to
`C:\Dev\lance-a-hop-marketing\videos`, outside the repo. The pictures for the pages are made by `python art/tools/store/pages.py`. Films made before L say
"Soon on iPhone" at the end; on L the line changes in one place, `SOON`, and they are made again.
