# The owner's dashboard

A page that only the owner can open: is anything wrong, do players come back, where do rides end, what do they write. And an alarm to his phone.

**State:** built and tried on a computer with made-up numbers on 2027-01-01. Not online. The reading of Cloudflare's daily limits, its sign-in and the alarm service have not been tried for real yet.

## How it is made

It is a server of its own, a second Cloudflare Worker that reads the same database. So the public server holds nothing of it but `/health`, the game's sockets are not touched by the sign-in,
and either can be put online or taken back alone.

| File in `server/dashboard/` | What |
|---|---|
| `index.js`, `wrangler.toml` | The server and its settings |
| `gate.js` | Who may see it |
| `numbers.js`, `page.js`, `style.js` | What is gathered, and how it is shown |
| `rides.js` | Top rides told again hop by hop, which look odd, and taking a score off |
| `alarm.js`, `health.js` | Looks for trouble every 15 minutes; says so to a service outside. `health.js` is the one file the public server uses |
| `success.js` | What the owner calls a success, and the day of the launch. **Set `LAUNCH` on launch day** |
| `tables.sql` | Two small tables of its own, `alarms` and `looks`. Neither says who anybody is |
| `pretend.js`, `try.js` | Made-up numbers and a stand-in for the sign-in, for the tests and for trying it out |

**To look at it here:** `node server/dashboard/try.js`, then http://localhost:8790. http://localhost:8790/stranger shows what someone without a sign-in gets: a plain "Not found".

## The sign-in

Cloudflare Access stands before the page and asks who it is: a code sent by mail, or the owner's Cloudflare account. No password is kept or made here. It is free for up to 50 people, for any mail address. Cloudflare asks for a
payment card when it is switched on, also for the free plan, and does not charge it.

Access sends its signed word along, and `gate.js` checks it again: the signature, for which page, how old, and that the address is the owner's. If the settings at Cloudflare were ever wrong, or a secret is missing, there is only "Not found".
A stranger who finds the address sees Cloudflare's sign-in, which shows the name given to the page there. So give it a name that says nothing, and keep the address out of this repo, which is public.

There is no script in the page, and the browser is told to run none. So what players write can only ever be text.

## Putting it online

After the changes to the leaderboard's server are online (`docs/leaderboard.md`). Only at the owner's word. `NAME` is a name for it that says nothing; keep it out of the repo.

1. The tables: `npx wrangler d1 execute lance-a-hop-board --remote --config server/wrangler.toml --file server/dashboard/tables.sql`.
2. The dashboard: `npx wrangler deploy --config server/dashboard/wrangler.toml --name NAME`. Everyone gets "Not found" until step 4 is done.
3. The owner, at Cloudflare: **Workers & Pages**, the new one, **Access**, **Protect this Worker behind Access**, **All traffic**, with a policy that allows only his own address. If Zero Trust is not on yet, Cloudflare first leads
   through that: the Free plan. It then shows the team domain and the AUD tag.
4. The secrets, each with `npx wrangler secret put WORD --config server/dashboard/wrangler.toml --name NAME`. The owner types them himself:
   - `TEAM`, the team domain, as in `something.cloudflareaccess.com`, without https
   - `AUDIENCE`, the AUD tag
   - `OWNER`, the address he signs in with
   - `ACCOUNT`, the account ID, and `USAGE_TOKEN`, an API token that may do nothing but **Account Analytics: Read**. Without these two the daily limit is shown as not measured, and its alarm stays on.
5. Check: signed in, the page comes. In a private window, only the sign-in. Then the public server, for `/health`: `npx wrangler deploy --config server/wrangler.toml`.
6. The alarm, as below.

On the paid plan, change `LIMITS` in `alarm.js`: that plan counts by the month.

## The alarm

A server cannot tell that it is down, so a service outside asks it every 5 minutes. **Recommended: UptimeRobot**, free, with an app that sends to the phone. The owner opens the account, puts its app on his phone, and makes three monitors
of the kind HTTP, named as they should read on the phone:

| Name | Address on the public server |
|---|---|
| Server down | `/health` |
| Errors jumped | `/health/errors` |
| Daily limit near | `/health/limit` |

Each answers `well`, or an error that sets off the alarm. They say no more than that, as anybody can ask them. The last two also go off when the timer has not run for an hour. What "jumped" and "near" mean is in `alarm.js`.
Errors can be sent by anyone, so somebody could set that alarm off to annoy.

The other way looked at was ntfy, which sends a message from our own server to an app. It cannot tell that the server is down, so it would need a second service anyway. UptimeRobot calls its free plan one for personal projects; read its terms when opening the account.

## What the numbers mean

They come from `days` and the other tables in `docs/leaderboard.md`, "What is recorded".

- **Do they come back:** a week is shown once all its players have had the time. Older weeks have had longer, so they look a little better.
- **Hardest platforms:** of those who got there, how many ended there. Not where most end, as that is always the start.
- **The Kingdom's pace** is that of the last seven whole days.
- **Odd rides:** a share of perfect landings far above the player's own in all other rides, or above what the best do, or a very steady hand (the numbers are at the end of `rides.js`). The player's own share comes from what the server has
  counted all along, so nothing new had to be recorded. It is of their whole time, so somebody who got much better lately can look odd. The timer does one ride every 15 minutes.
- **Taking a score off** takes that ride from every board it is on. Name, level, deeds and friends stay. It cannot be undone, except by putting the whole database back.

**Left out, as it is not recorded:** how many of a day's players rode the Daily. For that the server must count each player once for each Daily. Also shares of the app with a friend, and anyone without a name.

**What it costs:** one look reads about 16,000 rows with the made-up numbers, and up to about 60,000 when every platform has an ending each day: about 1% of a free day. The page says at its foot what it read. The timer reads some
hundreds of rows each time at most, unless there are many errors. It writes about 4.

## Apple's numbers

Looked up on 2027-01-01, not built.

- **They can be fetched**, with the App Store Connect API. Page views, downloads and crashes are in its Analytics Reports, as files by the day; gifts of money are in its sales reports.
- **The key** is a team key made in App Store Connect. The first request for reports needs one with the role Admin; after that one with Sales and Reports is enough. Apple shows the key file once. It would be a secret of the dashboard.
- Crashes are only those of people who share them with Apple, and a line appears only from five people on. So there is little to see in the first weeks.
- **Recommended:** look in App Store Connect once a week at first, and build the fetching when the numbers are large enough to matter.

Sources: [Access for Workers](https://developers.cloudflare.com/workers/configuration/cloudflare-access/), [Zero Trust plans](https://www.cloudflare.com/plans/zero-trust-services/), [Zero Trust setup](https://developers.cloudflare.com/cloudflare-one/setup/),
[UptimeRobot's prices](https://uptimerobot.com/pricing), [Apple's Analytics Reports](https://developer.apple.com/documentation/analytics-reports), [App Crashes](https://developer.apple.com/documentation/analytics-reports/app-crashes), [roles for the key](https://developer.apple.com/documentation/appstoreconnectapi/downloading-analytics-reports).
