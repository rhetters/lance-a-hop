# Game design

What the game is now. When the owner decides something new, change the passage here; do not add a section
that overrides another. Numbers live in `src/data` and are named here, not repeated, unless the number is the point.

## The game in short

A small knight hops along platforms. The player controls one thing: how long they hold. Ten painted stages
of 40 platforms lead to the Holy Grail on the last. The score of a quest becomes gold, and gold with wood,
stone and prestige builds Camelot, which brings more heroes, a party and free continues.

It is for phones held upright, one thumb, sound on or off. The hop and camera follow the feel of Leaplet
(leaplet.co.uk). Everything seen and heard is our own; never copy its art, names, layout or its word "Fever".

## Hopping

*Not to be changed unasked.* `JUMP` in `src/data/config.js`, `src/sim/jump.js`.

- Press anywhere to brace, release to hop. Distance depends only on the hold, evenly, up to a full charge at
  0.85 s; holding longer changes nothing. The direction is never chosen: the hero aims at the middle of the
  next platform from wherever they stand.
- No steering in the air. The path is a plain arc, and a longer hop is higher and takes longer.
- Within a fifth of the radius from the middle is a **perfect** landing. A little past the rim still counts.
  Coming down on the platform after next counts too. Coming down on the same platform is safe, pays nothing
  and ends the streak.
- A press cut off by the phone (a call, a system gesture) is dropped without a hop.
- Leaving the app pauses the game. It comes back with the hero standing, never in mid-air.
- **A quest cut short** by the phone closing the game waits. The next time, a sheet over the menu offers Ride on or End, and
  the quest goes on with its gold, streak and party as they were. It is told again from its holds, as on the leaderboard.
  After an update that changes the rules it only pays its gold. Menu and Begin anew on the pause sheet end a quest, and ask first once it has come `FAR` platforms (`src/main.js`).

## The road

`GEN`, `ROYAL`, `PICKUP`; `src/sim/generation.js`. The same seed always gives the same road.

- Platforms lie along two diagonals, never more than three in a row the same way. They shrink and spread
  slowly until platform 160, then hold.
- The first three are wide and close. Now and then comes a breather (wide, near) or a long span (far, wide).
- Every gap can be reached. A test walks 10,000 platforms to prove it.
- Bundles, trumpeters and looks draw from their own random streams, so adding one never moves a platform.
- **Trumpeters** stand beside a platform every 9 to 14 platforms, where the way in and out is straight. Landing there makes them play
  and pays prestige, more for a perfect landing. Each stage has its own (`src/render/trumpeters.js`): a peasant, a man in a boat, a gnome and so on. They stand on
  the ground of their stage, never over a hole and never in front of a platform. The one in the Marsh starts waist deep and sinks: slowly while the
  hero comes, and out of sight once he has played. They are a little taller than the hero. Only the person moves: feet stay planted, and so do the boat, the wall, the rock, the
  cart and the hay; only the one in the Heavens floats, cloud and all. Notes come out only when the hero lands, outward and up, and the flags drift
  out of the trumpet the way it points, then fly ever faster up to their counter. All but the gnome and the cherub are plainly grown men. With calm motion they stand still.
- **Bundles** of wood or stone lie on about a third of platforms, once the works that gather them stand.

## Score

`SCORE`, `RALLY`; `src/sim/scoring.js`.

- A landing pays 1. Perfect landings in a row pay 2, 4, 6, 8 and so on.
- Five perfect in a row start a Rally: landings pay double, and the rim forgives more. A ribbon
  follows the lance. It lasts as long as the streak, and eight landings beyond the last perfect one. So the pay
  never falls back while the streak goes on: the owner wants every perfect landing in a row to pay more than the last.
- Reaching the Grail pays 1,000. If nobody fell on the way, alone or in a party, all the gold of the quest is then multiplied
  by 1.5 (`QUEST`). Both are counted up at the top of the screen, one after the other, before the purse is filled.
- The score is counted as gold on screen and paid into the purse when the run ends, however it ends.

## Missing

`FALL`; `src/sim/tumble.js`, `src/sim/hole.js`.

- Just short of a platform: the hero hits the edge, hangs, and topples flat on the back.
- Any other miss: flat on the face. Both are a hard whack with stars about the head and a small shake.
- In the River and the Ramparts' moat: a splash, under, and a few last bubbles.
- Over the hole in the Cinder Keep and in the Heavens: down out of sight without a pause, and a far thud.
- Nobody comes to rest inside a platform, a trumpeter or scenery.

## Levels

`GROWTH` in `src/data/heroes.js`, `src/sim/levels.js`.

- Every hero has a level. A good landing teaches 1, a perfect one 2, to whoever made it. The first level comes within a
  first run, and each one after takes a little more. The Daily teaches the same, side quests nothing.
- **Levels change nothing about play**, so a grown hero has no edge on the leaderboard. They make the coach cheaper:
  1% off for every level in the party, those who ride added up (`coachOff` in `src/sim/progress.js`).
- **Level 30 is the most**, so three at the top take 90% off and the coach is never free. It takes 1,798 learned, about 900
  perfect landings by that one hero.
- A new level is a shaft of light, gold rings and a run up the lute, over in a second and never in front of the next platform.
- They show as a small gold shield: on the faces during a quest, in a ring that fills towards the next; on the People page
  with a bar; on the stumps of the menu; and at the end of a run with what each rider learned.

## The party and continues

- One rides from the Hamlet, two from the Village, three from the Town (`TIERS`). When one falls, the next
  jumps in at that spot and the score carries on.
- **Continues.** When the whole party has fallen, a quest that has earned enough may ride on from that very spot, for
  gold taken from that quest: 250 the first time, 750 the second, never a third (`CONTINUE` in `src/data/config.js`).
  With too little gold the quest simply ends. The Kingdom makes the first one free and the Round Table Hall the second.
  They never add more, so a grown town does not make the Grail easier than two continues do.
- What is spent comes off the quest's gold, and so off its place on the leaderboard. Riding on pays only for someone who
  earns it back.
- Why these prices: 250 is about what a middling player with a party of three has when they fall, so about half of them
  can just afford it. A dear second one matters most to good players: with 250 and 500 a party of three reached the Grail
  in 87 of 100 simulated quests, with 250 and 750 in 74, with none in 17. Simulated players, not real ones: watch the
  testers and adjust.
- The first recruits join by themselves. Later ones ask whose place to take.
- **A smaller party** is a boast. Remove on the People page sends someone home, down to one, and the party then stays
  that small: nobody joins it by themselves until the player adds them. The leaderboard shows who rode.

## Races

Two to four friends race at the same time: on any of the five **Dailies**, or on any
of the ten stages on the **Map**, also those a player has not reached. On the courses and stages a fall costs only time.

The **Horse Race** is down a tournament track, on hobby horses, between stands of cheering villagers.
Carrots lie on the sand, 40 of them, new for every race and the same for everyone in it. They go any way but back, near or
far, some in a row the same way before it turns. Nothing marks where a landing counts, and each player eats their own.

Every perfect landing makes the horse 15% faster and any other landing on a carrot 5%, and there is no top speed. Arrows at the bottom, only ever in the Horse Race,
fill up with it, again and again in new colours, over the number itself, and lines of wind rush by. Nobody falls. Whoever comes down
beside a carrot stumbles for 0.45 seconds and keeps 70% of the speed they had won; whoever went too far goes for the next one.
Simulated, a flawless ride takes about 21 seconds and ends at 7 times the speed, a steady one 27, a poor one 42. Riders pass through each other,
with names over the friends and all faces on a line at the top. Whoever is in looks on. A race pays nothing: it is for the fun of it. How it works is in `docs/races.md`.

Friends can also ride the **Quest** together. They take turns as a party does, and split the gold evenly, so a good rider can help a
friend who has little. Whoever leads decides on paying to go on.

After a race, a defeat or a victory anyone can pick what comes next with Play something else, and all stay together.

## The Daily

`src/data/dailies.js` for every number, `src/sim/course.js` for the rules.

A short course for one hero, the leader of the party, to train for the road. Its button, the owner's painting "Daily Challenge", stands
on the quest map and is locked until a quest has been ridden. A red 1 on it, and on Quest on the menu, tells of a new course until it is
looked at. The first time, the panel tells how it works.

- **It opens at the player's own level 3** (`DAILY.level`), so that a new player is not told of everything at once. Until then it stands grey on the
  map, with a ribbon that shows the level in the XP gem. Whoever has ridden one before keeps it.
- **A new course every 3 days**, at midnight UTC, the same for everyone. Five take turns, and each is laid out anew when its turn comes:
  - **The Tower.** The hero stays in one place, facing left, while the tower turns and sinks to bring the next step round. The land far below looks smaller and smaller.
  - **Log Run.** Over a wide river on logs that drift past. The hero looks to where the next log will be, and from when the finger is down stays with that one log.
  - **Lantern Path.** A path through the woods. All the lanterns go out and come on as one, dark for longer the farther one gets.
    All is black but the hero and, while they burn, the ground about each lantern.
    They burn steadily until the first hop. So that nobody waits for the light before every hop, each second under 100 is worth 1 point at the end.
  - **The Targets.** The owner's painting of a target on a stand. Four of them slide upright from side to side on rails, and the farther one is, the smaller, faster and richer: from 4 points
    for the gold of the nearest to 12 for that of the farthest. The aim goes straight out and back while the finger is down, and letting go
    throws the hero's own weapon. The try is over at 100 points or after two minutes, so what counts is how fast one gets there.
  - **Horse Race.** The track of the races among friends, with the same speed that knows no end. Each second under 60 is worth 3 points.
- 40 platforms, under a minute. One fall ends the try, but for the last two, which have none. Try as often as you like: the best one counts,
  on a leaderboard page of its own.
- It pays no gold, which would be won too fast here and make side quests pointless. It counts a score instead, by the road's own numbers,
  with 50 more for reaching the end. The time left is only ever added, and stays small next to the landings, but for the last two, which are
  about being fast. The panel at the end counts all of it up: the landings, the end, and a bar of the time that was left running out into the score. XP is the road's own. Trumpets tell of a perfect landing in
  place of coins: one, then two, up to five for each in a row.
  Nothing is doubled, and nothing is lost by missing a course.
- Simulated, a steady hand (a hold off by 45 ms) finishes nearly always and scores 130 to 400, a shaky one (60 ms) finishes the
  Log Run in 55 of 100 tries. At The Targets, throwing only at the farthest takes a sure hand 20 seconds and a steady one 20 to 40, only at the nearest 80. Simulated players, not real ones: watch the testers.

## Expand the Kingdom

- For those with the Grail, every building and every person, so that what they gather still has a use.
- All players fill four bars together: gold, wood, stone and prestige (`KINGDOM` in `src/data/kingdom.js`). The page shows what
  all have given and, in violet, the player's own part.
- Give is held down to pour, faster the longer it is held. One tap gives a handful (`HANDFUL`).
- Three steps, each larger: a new Daily, a new character, a new quest. They are filled one after another.
  A tap on a step shows its bars, so all can see what is still to come.
- When a step is full, all who have the page open see it grow, whoever gave the last of it.
- Gifts are counted by the leaderboard's server (`docs/leaderboard.md`), so giving needs a name. What does not fit comes back.
- A step can have a countdown (`until`), so that there is time to make what it opens. When it is full early, its picture says in how
  many days it comes. When the time is up and it is not full, the countdown goes and giving goes on. The server tells the date, so it can be moved
  by deploying the server alone.
- Still to be made: what the three steps open. Without a countdown they say Coming soon.

## Endless Mode

At the Grail a second button, Continue in Endless, leads on into space with the same party. The quest is over and paid by then. The Heavens go on to the
brink (`BRINK`), a blue and gold platform under a gateway, where the hero gets a glass helmet. After it there is only space, and the platforms are carved golden
stars that give way more than others when landed on, only for show. In some stretches they are rocks or ice. Whoever misses in space floats away, slowly spinning. The planet on the map leads
straight there once the Grail has been found. The road has no end, passes the Moon and the planets, and gets no harder. Its board goes by the platforms
reached. Numbers are in `src/data/endless.js`, the plan and what comes later in [`endless.md`](endless.md).

## Side quests

Small games of about a minute, for gold without the road. They use the same one press and release, and pay less a
minute than a good quest, so the road stays the best living. The button is on the menu from the start, grey and with a lock until
the first has opened. A tap on it then only swings the plank on its chains, with their rattle.

They open one at a time, one with each rank of the town: Bucket Brigade with Village, The Joust with Town, Save the City with
City, and Slay a Dragon with Kingdom (`SIDE_QUESTS`). Each also waits until the one before it has been
played, be it for a moment, so two never open at once (`openSides`). They go by the town and not by the road because the town is built in one order
by everybody. Simulated, the Village comes in the first to third quest for most, the Town around the third for a good player and the
sixth to tenth for a middling one, and the City around the ninth and the twenty-seventh.

A locked one shows in the list with what it asks for: first "Build a Town to unlock", then "Play Bucket Brigade first", which names the one right before it. When one opens a ribbon says so, over the
town or on the way back to the menu, and a red count sits on the button until the list is looked at. One that has been played stays
open, and so does any that was open in a save from before this order (`sidesPlayed`).

- **Save the City** (`village` in the code). Burning logs roll down the hill upon three huts, seen by the road's own camera and with the
  hero who leads the party. Holding sends the aim up the hill towards the log that will be down first (straight ahead while there is none), and back again
  if held on, so waiting at full stretch is no use. Letting go throws the weapon, which takes a moment to get there:
  aim a little short. The logs come faster and closer together.
- Its gold: a log pays 1, and one more for every second one in a row up to 4, plus 1 if struck in the middle; each hut
  left standing pays 8. A miss or a lost hut ends the streak. Simulated, a beginner makes about 40, a middling player 65
  to 95 and a sharp one 130 or more. Leaving early keeps the gold made so far, without the huts. Numbers: `VILLAGE` in
  `src/data/side-quests.js`.
- **The Joust.** Down the lists on hobby horses against the eight other heroes, one after another. Holding lowers the
  lance and fills the ring with gold as force gathers, but the arm tires. Letting go strikes: the rival must be in the
  ring, and the ring mostly full. A near thing only grazes, and too soon or too late throws the hero. Three falls end
  it. The rivals ride faster and faster, and from the third on may spur their horses on the way.
- The ring turns green while letting go would be a perfect hit. On the strike every hero's weapon is thrust
  steeply up and a little to the right, over the rail.
- **The first time**, the first two rivals wait (`JOUST.lesson`): the ribbon says to press, and once the rival is in the
  ring everything stands still until the player lets go on green. Letting go too soon only lifts the lance again.
- Its gold: 2 for a rival thrown, or 4 if perfectly, times how many in a row, up to five times. Throwing all eight
  adds 15. It lasts half a minute. Simulated, a beginner makes about 15, a middling player 36 to 55, a sharp one 90
  to 120, a flawless one 135. Numbers: `JOUST` in the same file.
- **Bucket Brigade.** Five huts round the hero catch fire, faster and faster. The hero turns from one burning hut to
  the next; a press chooses the one he faces, holding throws the water farther, and letting go throws it. Fires grow
  until the hut is lost, so the choice is which to save first. A near throw halves a fire, a perfect one puts it out.
- Its gold: 1 for a good throw, one more for every two in a row up to 5, 1 more if perfect, and 5 for each hut left.
  About 40 seconds. Simulated, a beginner makes about 30, a middling player 80, a flawless one 145. Numbers:
  `BRIGADE` in the same file.
- **Slay a Dragon.** The dragon sits before the castle and draws breath the whole time, for three balls of fire. The hero hops
  up from the courtyard to the ballista on the left tower, and every tap is a shot. The first ball of fire brings that tower down. The same
  again on the right tower. Then out through the gate, which fades from sight, to the dragon's feet, where every tap is a blow with
  the hero's own weapon. It must be dead before the third ball. The panel before it says all there is to say, and no ribbon does.
- The bars are cut out of the owner's painting (`art/paintings/dragon-bars.jpg`), with the streak under them.
  One shows its strength in thirds, one for each place. When a third is gone the dragon blows at once, but the hero turns round and
  leaps all the way back down to the courtyard, which pays and counts as a landing in the center, and the fire finds only the tower. Whoever is too slow is hit: thrown through the air, black with
  soot, and stunned for a moment. What is left of that third is then still to be done later. A missed hop is a fall as on the road,
  over the edge or flat on the face, after which the hero is back where the hop began. There is room to fall
  at the outer side of each way. Whoever lands off the center at a ballista takes a little hop to the right spot before they can shoot.
- Its gold: landings pay as on the road, with the same streak and Rally (`applyLanding`); being hit ends the streak. Beside the
  flame's bar stand 50 gold, which count down as it grows. When a third is done, what is left pours into the count. Besides that 1 for every
  hit, and 60 for the dragon. Only the steps of the way the hero is on stand
  out of the ground. About 45 seconds. Simulated, a middling player makes about 260 and a good one 310; a weak one wins three times in five
  and a small child never. Hardly ever missing the center pays far more, as it does on the road. Numbers: `DRAGON` in the same file.

## The stages

Village, River, Fields, Ramparts, Forest, Marsh, Mine, Mountain, Cinder Keep, Heavens. Data in
`src/data/worlds.js`, looks in `src/render/stages.js`.

- Each stage has its own three platforms, gateway, ground, scenery and landing sound. No two share a platform.
- Where one ends and the next begins is a place: a river bank, a moat, a cliff edge. Never a fade.
- The Mine is dark but for a light about the hero, which always reaches the next platform. Snow falls on the
  Mountain; its gusts are only for show. Weather never moves the hero.
- **Four later stages play differently** (`TWIST`, `src/sim/twists.js`). The hop is never changed, only the platforms, and
  the first three of a stage are always calm. The first time, a ribbon says what happens.
  - Marsh: platforms sink while the hero stands, and go under in 4 seconds.
  - Mountain: about half the platforms are cracked ice, which breaks after 2.2 seconds.
  - Cinder Keep: the road falls away behind. The hero has at most 5 seconds of lead, and each landing wins back 1.4.
  - Heavens: about every other cloud drifts to and fro, never two in a row or out of reach, and stops when the hero jumps.
  - Whoever goes down with a platform has fallen as usual, and it is whole again for the next of the party.
  - Simulated: a good player still always finds the Grail, a middling one in 78 of 100 quests instead of 94. Watch the testers.
- Scenery never stands in front of the top of a platform, and no gateway post crosses a hop.
- A ribbon names each stage as the hero comes to it. The same ribbon is for all short news, over a panel too: there is no other box for it. The map, beside the pause shield, shows the way so far;
  stages not yet reached show only a number. Setting foot in a stage for the first time puts a red count on the map,
  and a banner beside the hero there says it is unlocked.
- The hop to the **Grail** is always a full charge from middle to middle. Landing there saves the best score at
  once, plays its song and writes the banner. The hero stays until the player returns. The Grail then floats
  over the menu, and the quest can be ridden again.

## Camelot

Prices and order in `src/data/heroes.js`, rules in `src/sim/progress.js`.

- The town grows Hamlet, Village, Town, City, Kingdom. Each step opens more works and adds a house, and
  needs every building that comes before it in `STEPS`.
- Whatever is upgraded is listed by the name and picture of what it becomes, never as a Town Hall: that puzzled testers.
- Works are offered in the order of `STEPS`, the open ones above the locked, each within reach a little after the one before. The first costs
  15 gold because a first run earns about that.
- The Woodworks makes wood appear and grows into the Lumbermill (twice the wood). The Stone Works does the
  same for stone and grows into the Quarry.
- The **Market** has no page. Once it stands, a work the player could pay for with gold in place of the missing
  wood and stone shows Buy materials (Trade puzzled a tester). That buys just what is missing, and the same button then builds. Prestige is
  never sold.
- Nine **heroes** differ in looks only. Each needs a building, then costs prestige, the flags won
  from the trumpeters. Gold recruits nobody. The first trumpeter is mostly by platform 8, so the first friend comes soon.
  Those not yet recruited are black silhouettes.
- The Round Table Hall waits until everyone but King Arthur is recruited, and with them their homes, so he always comes last.
- The Holy Grail Beacon costs nothing and waits for the Grail. It lights the Grail over the great hall.
- Everything with a red count, or something new in it, pulses and glows in the same way (`beckons.css`). With Motion set to
  Less it only glows.
- Red counts on the People and town buttons say how many things can be done there now. Back always leads to
  where the player came from: the menu or the end of a run.

## Screens

- The game opens on the menu, laid out after the owner's picture (`art/paintings/menu-mock-2.jpg`): the painted valley with the
  party on the stumps, and the player's level under them. The notice board behind them on the left opens the
  leaderboard. At the top, beside Social, is Give a Gift, with Rate Game and Send Feedback on its page. A soft light comes up behind it for a moment about three times a minute, and no oftener, so that it never nags. On the right, beneath the painted town and never over it, hangs Expand the Kingdom once that is open. The Grail, once found, shines above
  the leaderboard. At the foot are People, Quest with Side Quests hanging under it from two chains, and the town, with the Hear ye signpost in the grass
  over it (`art/paintings/menu-mock-3.png`). All of it, words and red counts too,
  goes with the width of the screen (`--px`), so that it looks the same on every phone; a taller one has more sky and grass. Music
  is tried at once; only where the browser forbids it does "Tap to enter" come first.
- **During a quest**: gold and platform at the top middle with the streak under them, pause and map top left with
  the party's faces and levels under them, purse top right. Nothing else.
  A touch on the face of one who still waits puts them on the road there and then, in the other's place. Touches that just miss
  anything in that corner do nothing, so none is a hop by mistake.
  The streak shows from two in a row, as a banner with the number under it. The number warms from white to flame
  until ten, and from five a fire burns behind it. Once broken, the fire fades first and then the words.
- **How to Play** is what Quest says on the menu until a new player has played it through or skipped it. It is a short
  road of its own with wide platforms, by the road's own rules, and the ribbon says what to do in two short lines: hop, hold longer to jump farther, land
  in the center for double score and XP (a red ring marks it), then three centers in a row for a streak (`TUTORIAL`). Whoever falls, or misses the center once that is asked for,
  is back at once where the step began, and told whether it was too short or too far. Trumpets sound for
  everything done right. While a word of praise is up, a tap brings what comes after it and does not hop, so nothing is missed. Three cards then say what it is all for: gold and the kingdom, a bigger party and free
  continues, the Grail and the trumpeters. The last one's Begin starts the first quest. Skip is there all the way.
  It counts a score, not gold, and nothing of it is kept or sent. Players from before it never meet it; Settings has it for anyone.
  The coach is left to the map, which explains him where he is of use.
- A quest itself teaches only what is new on it: what its platforms do, and the first time a finger slides, once ever, that there is no need.
  The Joust has a lesson of its own, on the same ribbon.
- **End of a run**: gold counts into the bag and pours into the purse. People and the town stand on either side.
  Pause and the map stay at the top left. The map is the coach's here, and its red count tells of a new stage. Menu has a red
  count of what is new on the menu.
- **Share**, at the end of a run and at the Grail, makes a picture of the party, the gold and the stage, and hands it to the
  phone's own share sheet.
- **Buzz**: the phone buzzes lightly on a landing, more on a perfect one, longest on a fall. Android only on the web.
- **Settings**: Volume (everything), Music (songs only), Motion, Buzz (only where the phone can), How to Play, Privacy, and well apart from them Reset progress with a confirm. Motion begins on Less for a newcomer whose phone asks for less motion. Motion set to
  Less stills sway, shake and gusts.
- **The coach.** Quest on the menu opens the map, with the free first stage picked and Begin under it. A red sash over the map's empty corner reads The Quest for the Holy Grail. From there a quest begins at any stage the player has once reached, for gold from the purse
  (never farther, however rich: the rest are locked on the map; `FARES` in `src/data/heroes.js`): River 100, Fields 300, and dearer from there to 5,500 for the Heavens. It gives gold
  a use once the town is built. Stages the purse is enough for have a golden stone on the map, the rest a grey one. At the end of a run a red count on the map shows when a new stage can be paid for, until the map is opened. The
  party's levels take 1% off each: the map says so in yellow (Party level · 26% off) under a stage that is paid for, and
  crosses out the full fare. The player's gold stays in sight over this map. The
  fare comes back if the player leaves before the first hop. Quests by coach do not count on the leaderboard, so a
  place there cannot be bought.
- **Hear ye**, the parchment on the signpost on the menu, holds
  tidings (what is new, in the owner's words), the **Achievements** (deeds in the code), the **Leaderboard** (the Daily, this week and all time, by most gold in one go), whose tab has a red 1 until it has been opened and a name chosen,
  and a page for a **gift** to the maker: what the game costs a month, the badge, three gifts side by side, and Give Gift, which shines more the larger the gift. It is laid out after the
  owner's pictures (`docs/gift-mockup.jpg`, `docs/badge-mockup.jpg`), and the badge and the plates are cut from them by `art/tools/cut_badge.py`. The scroll's wood, paper, ribbons and shields are cut from
  the owner's templates by `art/tools/cut_scroll.py`, and stretch to fit the phone.
- **A red count tells of the page its button opens**, and of nothing else, and makes the button pulse (`src/sim/news.js`). Hear ye has a 1 until
  the newest tidings are read, the leaderboard's board until a name is chosen, and the player's level counts the new achievements until their page is opened. The tabs of
  the scroll show the same. Scores on the panel of a side quest counts as the board does. Only Menu, there and at the end of a run, adds up all that
  is new on the menu.

## Achievements and the player's level

`src/data/deeds.js`, `src/sim/record.js`.

- Thirty-three achievements, called deeds in the code, each worth 5 to 200 points by how hard it is. A ribbon tells of a new one, and the
  Achievements page lists them all with how far along the others are.
- **New ones pay in on the Achievements page** (`src/ui/deposit.js`). Each one, once all of it has come into sight, sends violet and blue motes up into
  the experience bar, and the next one begins when it is a quarter done (`NEXT_AT`). Its New fades with its last mote. The motes all go into the XP gem at the foot of the bar, never along it, and the bar beats and glows as they do. It moves only with the motes that land, and ends with the last of them: a level gained plays its sound and drops the next number onto the shield, but never holds the bar up. The level and bar stay at the top of the page until the last new one has
  paid in, and then slide out of the way. Opening the page clears the red counts, and a touch on its tab while it is open does nothing. One not scrolled to can still pay in until the scroll is closed.
- The **player's level** comes from those points and 2 for every level gained by any hero. It changes no play, but the Daily waits for it.
  Level 30 is the highest (`RANK`), and takes nearly every achievement and all nine people at their own top level.
- It stands on the menu too, on the shield of the Achievements page over the words Your level, under the stumps. A touch opens the achievements.
- The points come from 6,000 simulated quests by shaky to superb players. A middling one finds the Grail in about 20 minutes of play, wins a
  streak of 10 in 3 hours and gets there without a fall in 40. Only a superb one ever has a streak of 50. Not real players: watch the testers.
- On the leaderboard it is worked out by the server from what was really ridden (`leaderboard.md`), so nobody can make one up. It
  can be lower than the player's own, which also knows of quests from before they took a name. It stands on a gold shield by the party. A touch on the line shows that player's counts and achievements.
- Older saves are given what they have earned at once, as a red count, without a ribbon for each.

## Looks

- The owner's paintings set the look: warm, storybook, thick dark outlines. New art must sit beside them unnoticed.
- No lettering inside pictures; all words are live text. Fonts: Grenze Gotisch for titles and numbers, Grenze
  for signs, Alegreya Sans for reading.
- The knight's proportions, poses and timings are the same for all heroes.
- Effects only where something happened: a landing, a perfect landing, a Rally, a fall, something bought or won.

## Sound

- Coins are recordings of real ones, heavy and old. A plain landing is always the same coin; perfect landings in
  a row add coins until they rattle. Buying is a handful of gold set down.
- Other effects are made in code: lute-like plucks, drum thumps, wood and stone knocks, in the key of the song.
  Trumpets are kept for the trumpeters, setting out, the Grail, and perfect landings where no gold is won: How to Play, the Daily and
  every race among friends. Where gold is won, also on a quest among friends, coins sound.
- Songs are the owner's. They cross over between stages, and the built-in music plays wherever one is missing.
- No sound on every little thing, and no "turn on sound" message.

## Words

- Easy, modern sentences, with a medieval word where one fits: "Good morrow", "Hear ye", "At your service", knight,
  purse, coach. No thou, thy or -eth: testers found that hard to read. `tests/review.test.js` looks for them.
- Anything locked says what to do about it: "Build a Smithy", "Reach the River".
- The tidings are the owner speaking to the players: two or three short ones, no more. They are the first thing a new player reads, so the
  first of them is a welcome.
- No exclamation marks, except the owner's own words (listed as `OWNER` in `tests/review.test.js`). No emoji. No em dashes.
- No hype ("epic", "amazing", "unlock"), no stock fantasy ("realm", "ancient", "mystic"). Names are plain and
  could have been real. The full list is in `tests/review.test.js`.
- Numbers are digits. Buttons are one or two words.

## Not in the game

No ads, no energy, no timers to wait for, no rewards for coming back every day, no chests, nothing sold that changes play. A gift to the maker gives thanks
and the Contributor badge, a shield with a heart by the name on the boards (`docs/badge.md`), and nothing in play. Players never type anything others can see.
