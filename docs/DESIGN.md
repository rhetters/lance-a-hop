# Lance-a-Hop: Design Notes (v2)

## Core hop
- Hold to charge (max 1.2 s), release to jump toward the next platform's centre. Distance = charge × 4.4 units.
- Landing within 0.2 units of the centre (or 40% of the platform's radius, whichever is smaller) is **Perfect**. Perfect streaks score 2, 4, 6… (capped at 20). A normal landing scores 1 and resets the streak.
- A hop that stays on the current platform is harmless. Missing both platforms ends the quest.
- Platforms squish up to 10% while charging, spring back on release, and bounce 5% when landed on.
- A new world palette arrives every 12 platforms (10 worlds, then it loops).

## Royal Arches
- Every 7–11 platforms. The arch straddles the platform with its pillars outside the footprint. Its passage always runs along the line of travel (in = out direction), so thou landest under it and leapest straight out through it.
- Landing there unrolls two banners, the trumpets play a fanfare, confetti and music notes fly, and Prestige flies to the counter.
- Prestige = 1 (+1 Herald's Gate), ×2 for King Arthur, +1 for a perfect landing.

## Meta loop
- Hero specialty material spawns on about 40% of platforms. Collecting it pops the icon up, then it flies into the top-right counter, which ticks up.
- Materials and Prestige are banked the moment they're collected, so quitting mid-quest loses nothing.
- Three Royal Decrees are active at a time. Fulfilling one mid-quest pays Prestige at once. Its replacement is a little harder and starts counting from the next quest.
- Town Hall tiers: Hamlet → Village → Town → City → Kingdom. Kingdom requires Castle Camelot.

## Buildings
| Building | Tier | Cost | Effect |
|---|---|---|---|
| Woodcutter's Lodge | Hamlet | 12 wood | +1 wood per log |
| Mage Tower | Village | 35 wood | unlocks Mini Merlin |
| Stonemason's Yard | Village | 30 wood, 12 stone | +1 stone per stone |
| Herald's Gate | Village | 30 wood, 20 stone | arches +1 Prestige |
| Rose Bower | Town | 45 wood, 35 stone | unlocks Princess Pounce |
| Market Cross | Town | 40 wood, 30 stone, 10 gold | +1 gold per coin |
| Hall of the Round Table | City | 80 wood, 60 stone, 35 gold | decrees ×2 Prestige |
| Castle Camelot | City | 120 wood, 110 stone, 60 gold | required for Kingdom |

## Micro-animations
- **Hero:** idle breathing, blinking, head glancing at the camera, plume and hat-tip sway, cape and lance-pennant cloth, shield-arm swing, charge squash with a nervous wobble, mid-air stretch and somersault, landing squash, celebratory arm raise.
- **World:** platform squish and drop-in, grass and flower sway, waving pennants, chest glint, swinging well bucket, hay straws, bobbing pickups, drifting clouds, and per-world wind particles (petals, leaves, snow, fireflies, embers…).
- **Village:** buildings rise with a springy pop, villagers hop about, chimney smoke, a quarry crane, a mage-tower orb, a fountain, a clock hand.
- **UI:** floating logo, wiggling Quest icon, a crown bobbing on the round buttons, bouncing badges, card entrances, counter bumps, score pops.
- **Reduced motion** (in Settings) turns off flips and most UI motion.
