# Lance-a-Hop: Game Design Spec

Audience: the coding AI building the game. Read the whole file before writing code. Section 3 (AVOID) overrides every other section when they conflict. Section 22 records later direction from the owner and overrides Sections 4, 16 and 20 where it says so.

## 1. Brief

Lance-a-Hop is a one-thumb, endless precision jumper for iPhone, delivered as an installable web app. A small armored knight hops across a never-ending chain of platforms in a miniature medieval diorama. The player controls one thing: how long they hold. Longer hold, longer hop. Landing near a platform's centre builds a streak.

The jump mechanics and the camera follow the reference game, Leaplet (https://leaplet.co.uk/). Everything the player sees and hears is original: theme, characters, platforms, worlds, palette, audio, names, and UI layout.

Do not copy Leaplet's code, art, names, UI layout, or monetization. Do not use the word "Fever".

## 2. Reference: what is known and what must be calibrated

Known from Leaplet's public pages:

- Input is hold to charge, release to hop.
- Aiming for the centre of each platform builds a streak.
- Five perfect jumps in a row trigger a bonus state.
- There are 10 worlds.
- The game opens already inside its world with a single instruction line, then plays.

Not verifiable from text, so the builder must playtest Leaplet on a phone and match the feel before locking values in Section 18:

- Exact charge time, distance range, arc height, flight time.
- Exact camera pitch, yaw, zoom, and follow behavior.
- Size of the perfect zone and the landing forgiveness.
- Exact effect of the bonus state.
- Whether a trajectory preview exists (this spec assumes none).

Every number in this spec is a starting value. Mechanics must feel like the reference. Where a number here disagrees with the reference's feel, the feel wins.

## 3. AVOID

Researched from published design critiques of AI-built interfaces and games. Each item is a default that models reach for when a brief leaves a gap. One match is noise. Many matches read as a template. Make a specific decision instead of taking the default, every time.

### 3.1 Icons and emoji

- No emoji anywhere: UI, copy, code comments, commit messages, console output.
- No icon libraries. No Lucide, Font Awesome, Material, or Heroicons.
- No icons used as decoration or to label things that already have words.
- Hard cap of four glyphs in the whole UI, all custom drawn to match the art: pause, sound, music, and one more only if a real need appears.
- No sparkles, stars, rockets, wands, or shields in colored circles.

### 3.2 Text

- No tutorial screens, tooltips, explainer modals, or "How to play" page. One instruction line, shown once, before the very first jump ever (Section 11). After that the game explains nothing.
- No paragraphs in the UI. Labels are one or two words. Numbers are digits, never spelled out.
- No hype or filler copy: "Epic", "Unleash", "Embark", "Journey", "Adventure awaits", "Amazing", "Great job", "Congratulations", "Unlock the power".
- No exclamation marks in any UI string.
- No em dashes in any UI string or code comment.
- No taglines, mottos, or rhetorical phrasing in-game.
- No placeholder leftovers shipped: lorem ipsum, TODO, "Certainly, here", fake player names, fake stats, fake social proof.
- No generic fantasy naming: Eldoria, Aethel-anything, Mystic, Enchanted, Whispering, Shadowfell, Ancient, Realm. World and object names must be plain, specific, and period-plausible (Section 10).
- Code comments only where the reason is non-obvious. No comments that restate the line below.

### 3.3 UI visuals

- No purple-to-blue or indigo gradients. No gradient buttons. No gradient text.
- No glassmorphism, frosted panels, blur-behind, neon outlines, or glow halos around UI.
- No single-side colored borders on cards. No borders around every block. No boxes inside boxes.
- No pills, chips, badges, or colored dots unless they carry real state.
- No small all-caps eyebrow label above headings. No 01 / 02 / 03 numbering. No decorative hairline dividers.
- No monospace for labels, buttons, or numbers.
- No identical corner radius and shadow on every element. Radius and elevation must vary by element role.
- No centered-everything layouts. No three identical cards in a row. No uniform vertical rhythm.
- No fade-in or slide-up on every element. No identical ease-in-out on every transition.
- No default fonts: Inter, Roboto, Arial, Open Sans, or the bare system stack. Do not use a framework's default theme or palette (no stock Tailwind indigo or slate).
- No cream, serif, and terracotta "premium" palette as the UI default.
- No dark-mode cyan and purple accents.

### 3.4 Game art

- Platforms must not be one mesh recolored per world. Each world has its own platform objects (Section 10).
- No baked-in text, runes, or lettering in any texture or sprite.
- No glowing crystals, floating runes, spotted mushrooms, or fairy lights as the default fantasy prop.
- No glossy plastic sheen on every material. Stone, wood, straw, iron, ice, and cloth need different roughness.
- No hex grids, lens flares, digital dust, drifting particle fields, or neon trails.
- No particles on every action. Effects exist only for landing, perfect landing, bonus state, and fall.
- No perfectly even spacing in generation. Variation must feel authored (Section 7).
- No inconsistent proportions between assets. One scale system, one bevel language, one shading model.
- No stock abstract 3D blobs, no generic fantasy clip-art.
- No AI-generated raster art in shipped assets. All meshes and sprites are built from code-defined geometry or authored by hand, so there are no anatomy errors, garbled letterforms, or style drift.

### 3.5 Audio and motion

- No stock whoosh, sparkle chime, or level-up fanfare reused for every event.
- No sound on every UI element.
- No looping ambient pad that fits any game. Audio must be built around the lute-and-drum palette in Section 13.

### 3.6 Code and process

- No dependency on a CDN at runtime. The game must run offline.
- No unused scaffolding, demo content, or dead code left in the build.
- Before calling any screen done: screenshot it and read this section against it, line by line. Fix every hit.

## 4. Core loop

1. The app opens directly inside World 1 with the knight standing on the first platform. No splash, no title card, no menu in front of the game.
2. The player presses and holds anywhere on the screen. The knight braces the lance and compresses. A rising tone plays.
3. The player releases. The knight vaults along a fixed arc to the next platform. Distance depends only on hold time.
4. Landing within a platform's footprint continues the run and scores. Landing outside it ends the run.
5. Landing in the centre zone is a perfect landing. Consecutive perfects form a streak. Five in a row triggers the bonus state (Rally).
6. Platforms generate ahead without limit. Worlds change as the score climbs. The quest ends at the Holy Grail on the last platform of the last world (Section 24).
7. On a fall, a short beat plays, a results panel appears, and one tap starts a new run (Section 12).

Direction is never chosen by the player. The next platform sits along one of two fixed world axes. The knight automatically faces and hops toward it.

## 5. Input

- Pointer down anywhere on the playfield starts the charge. Pointer up fires the hop.
- Use Pointer Events. Ignore additional pointers while one is active.
- If the pointer is cancelled (system gesture, app switch, incoming call), cancel the charge and return the knight to idle with no hop.
- Holding past full charge stays at full charge. There is no auto release.
- Input is ignored during flight and during landing recovery shorter than 80 ms, so double taps cannot queue a hop.
- Disable text selection, long-press menus, double-tap zoom, pinch zoom, and pull-to-refresh on the playfield.

## 6. Jump model

Units: 1 unit equals the base platform radius R0.

Charge:
- `c = min(1, holdTime / chargeTime)`, linear, with `chargeTime = 0.85 s`.
- `holdTime` is measured from pointer down on the simulation clock, not wall time, so it pauses with the game.

Hop:
- Distance: `D = Dmin + (Dmax - Dmin) * c`, with `Dmin = 0.7`, `Dmax = 4.6`.
- Flight time: `T = 0.36 + 0.24 * c` seconds.
- Apex height: `H = 0.8 + 1.0 * c` units.
- Horizontal motion is linear in time along the line toward the next platform. Vertical is a parabola: `y = 4 * H * s * (1 - s)` where `s = t / T`.
- The knight rotates to face the travel direction at release and holds that facing through the hop.
- No steering, no mid-air control, no variable gravity.

Landing resolution happens at `s = 1`:
- `e = distance(landingPoint, platformCentre) / platformRadius`.
- `e <= perfectRadius` (0.20): perfect.
- `e <= 1.0 + edgeForgiveness` (0.06): landed.
- Otherwise: fall.
- If the landing point is closer to a different platform than the intended one, resolve against that platform. Overshoot onto the platform after next counts as a valid landing.
- A landing that lands inside the previous platform's footprint is also valid (short hop back onto the same platform counts as a landing with no score).

Charge pose:
- Vertical squash scales linearly to 0.68 at full charge. Horizontal scale grows to 1.12 to preserve volume.
- The lance tip plants into the platform top at the start of the charge and stays planted.
- On release, the pose returns through a stretch of 1.18 vertical for 90 ms, then follows the arc.

## 7. Platform generation

The sequence is deterministic from a seed (use a small seeded PRNG such as mulberry32). A run uses a fresh random seed. Tests use fixed seeds.

For platform index `n` (0 is the starting platform):

- Radius: `r(n) = clamp(R0 * (1.0 - 0.005 * n) * jitter, rMin, R0 * 1.15)` with `R0 = 1.0`, `rMin = 0.55`, `jitter` drawn from 0.88 to 1.12.
- Gap (centre to centre): `g(n)` drawn from `[gMinN, gMaxN]` where `gMinN = r(n) + r(n-1) + 0.45` and `gMaxN = min(2.0 + 0.025 * n, Dmax - 0.4)`. If `gMinN > gMaxN`, use `gMaxN`.
- Axis: choose between the two world axes. Switch axis with probability 0.55, with a hard cap of 3 same-axis platforms in a row.
- First 3 platforms (index 0 to 2) are fixed: radius 1.15, gaps 1.9 to 2.3, same axis pattern alternating. This is the soft entry.

Authored rhythm (so it does not feel random):
- Every 7 to 11 platforms, insert a "breather": one larger platform (radius 1.15 to 1.3) with a short gap.
- Every 13 to 19 platforms, insert a "long span": a gap at 85 to 92 percent of `Dmax`, with a larger target platform to compensate.
- Never place two long spans back to back.

Difficulty plateau:
- `n` above 160 stops tightening. Radius floor and gap ceiling hold.
- After the last world, difficulty stays at the plateau forever.

Generation window: keep 8 platforms ahead of the knight and release platforms 4 behind. Pool and reuse meshes. No allocation per frame.

## 8. Camera and orientation

Orientation: portrait only. In a landscape device state, keep the portrait layout letterboxed. iOS does not allow locking a home screen web app's orientation, so the layout must handle a rotation without breaking the run.

Camera:
- Fixed three-quarter overhead view looking down at the diorama. Orthographic projection.
- Starting values: yaw 45 degrees, pitch 35 degrees, vertical view height 10 units. Calibrate against Leaplet.
- With a 45 degree yaw the two world axes read as the two screen diagonals. Progress moves up the screen, alternating left and right.
- The camera never rotates and never zooms in play.
- Follow target: the point 40 percent of the way from the current platform to the next. Smooth with a critically damped spring, response time 0.25 s.
- At release, bias the target toward the destination so the landing is already framed.
- On a fall, the camera stops tracking and holds. Do not shake. Do not zoom.
- Keep the knight between 35 and 60 percent of screen height in portrait. Keep the next platform fully on screen at the maximum gap.
- Safe areas: keep all interactive UI inside `env(safe-area-inset-*)`. The 3D canvas extends under the notch and home indicator.

## 9. Art direction

### 9.1 Look

A toy diorama of a medieval place. Chunky soft-edged forms, bevelled corners, small scale, saturated but not neon. Think painted wooden game pieces on a tabletop, not photoreal castles.

Rendering:
- One directional key light (warm), one hemisphere fill. Fixed light direction across all worlds, color changes per world.
- Soft blob contact shadows under the knight and each platform. No real-time shadow maps needed.
- Vertex colors or flat colors with subtle per-face tone variation. No image textures required.
- A slight depth fade toward the far edge of the view, in the world's sky color.
- No outlines.
- Allowed background gradient: a low-contrast vertical blend within one hue family per world. Never purple to blue.

### 9.2 Knight

- Squat toy proportions: head about 45 percent of total height.
- Bucket helm with a visible eye slit, small worn plume, short body, short legs, a lance about 1.4 times body height.
- Steel armor, tabard `#D9432B`.
- Idle: slow breath, an occasional helm tilt, lance shifting. Not a constant bounce.
- Landing: squash on contact (0.8 vertical for 70 ms), settle with one small overshoot.
- Perfect landing: crisp, tighter squash and a faster settle, plus the effect in 9.4.
- Fall: tumbles with a helm rattle sound, drops into the world's hazard surface.
- The knight must hold at least 3:1 contrast against every platform top in every world. Check each world.

### 9.3 Platforms

- Each platform is a short, wide object whose top reads as a flat landing surface and whose visual footprint matches the collision circle within 5 percent. If the mesh is a rounded square, it must fit the footprint circle visibly.
- Perfect zone is not drawn as a target ring. The platform's own detail marks the centre: a drum's iron boss, a millstone's eye, a barrel's bung, a tile roof's finial base. This is part of the object design, subtle, and consistent within a world.
- Each platform gets slight size, tilt (under 2 degrees), and tone variation from the seed, so the field is not a row of clones.
- Each world has 3 to 4 platform object types (Section 10).

### 9.4 Effects

Only these exist:
- Landing: a small material-specific puff (dust, straw, water ring, snow, ash, cloud wisp).
- Perfect landing: a short, wide ring on the platform surface plus a distinct audio note. No stars, no sparkles.
- Rally: the knight's tabard brightens and a thin colored streak follows the lance tip. The streak is a single ribbon, not particles.
- Fall: hazard-specific splash or puff.

### 9.5 Motion

- Every motion has its own curve, tuned by feel. Anticipation on charge, stretch at launch, squash on landing, overshoot on settle.
- UI motion is short (under 180 ms) and used only where it clarifies a change.

## 10. Worlds

10 worlds. Each lasts 40 platforms (index 0 to 39 in world 1, 40 to 79 in world 2, and so on). The Holy Grail stands on platform 399 and ends the run (Section 24).

Transition: a gate platform (an arch, bridge, or doorway fitted to the next world's theme) sits at the boundary. The palette cross-fades over the 6 platforms after the gate. Do not hard cut.

Colors are starting values.

| # | Name | Platform objects | Sky | Ground / hazard | Platform top | Platform side | Accent |
|---|---|---|---|---|---|---|---|
| 1 | Village | hay-bale drums, jousting barrier sections, shield stands | `#CFE3D1` | `#8DB36A` grass | `#E8D9A8` | `#B58A4B` | `#3F6FA8` |
| 2 | River | millstones, log rounds, waterwheel hubs | `#D8E6E3` | `#5E9BA0` water | `#C9A66B` | `#7A5230` | `#B5532E` |
| 3 | Fields | barrels, hop-kiln roundels, stacked crates | `#E6E3B8` | `#9C7B54` ploughed soil | `#BFD27A` | `#7A5C3B` | `#D8892B` |
| 4 | Ramparts | crenellated stone drums, wall-walk slabs | `#C9D3E0` | `#7C8B6A` moss and moat | `#B9B3A6` | `#8A8478` | `#D4A62A` |
| 5 | Forest | mossy stumps, toadstools, sawn trunks | `#C9D9B4` | `#5E7446` forest floor | `#B4C98A` | `#6B4C33` | `#C8412E` |
| 6 | Marsh | reed pallets, drowned stumps, boat hulls | `#DCE3DA` | `#9AAE9E` tidal mud | `#CDBF9A` | `#8A7C5A` | `#D86B4A` |
| 7 | Mine | ore-cart wheels, pit props, lamp crates | `#2E2A2B` | `#3C3436` dark shaft | `#8C7B6B` | `#55473F` | `#F0B24A` |
| 8 | Mountain | snowy crags, snow-capped stumps, frozen casks | `#DCE8EF` | `#D3E0E8` snow | `#F6FAFC` | `#8496A3` | `#C4553B` |
| 9 | Cinder Keep | charred beams, broken tower bases, collapsed arches | `#4A3A36` | `#2B2321` ash and embers | `#6E5A50` | `#3E312C` | `#F26B2D` |
| 10 | Heavens | cloud-stone discs, banner-pole bases, bell tops | `#F1D9B6` | `#F7EEE0` cloud deck | `#E8E0D2` | `#B7A58C` | `#2F6F8F` |

Per world, the builder defines: the 3 to 4 platform objects, the hazard surface and its fall effect, one set of far-background silhouettes (distant towers, mill, roofline, and so on), and the accent details on platforms. Backgrounds are low-detail silhouettes that never compete with platforms for attention.

World names appear in the UI only on the results panel and only as plain text.

## 11. First-run introduction

The first launch only:
- The knight stands on the first platform. Platform 2 is already visible.
- One line of text on a ribbon, centred in the open ground at the bottom: `Hold, then release`. It is the only instruction ever shown.
- The line disappears at the first pointer down and never returns, including after reinstall of the home screen shortcut if local data persists.
- Platforms 0 to 2 use the soft entry values (Section 7). Perfect landings on these three platforms are easier because the radius is larger, with no extra hidden assist.
- No overlay, no arrow, no hand animation, no pause for reading.

Every later launch: no instruction at all. The game is playable on the first pointer down.

## 12. Run lifecycle

States: `idle`, `charging`, `flying`, `landing`, `falling`, `results`.

- `idle`: knight on a platform, breathing. A new run begins when the first charge starts. The run counts from the first release.
- `falling` lasts about 900 ms. No input.
- `results`: a panel shows score, best, and top streak for this run. A new best gets a distinct sound and a visibly different panel state (not a banner reading "New Best!"). One tap anywhere on the panel's primary control starts a new run.
- The new run resets in under 400 ms and the knight is ready to charge immediately. No loading, no interstitial.
- Time from fail to the next hop is the key loop metric. Target under 1.5 s with an eager player.
- App backgrounded: pause the simulation. Resume to `idle` on the current platform, never mid-flight. If backgrounded during `flying`, resolve the hop to its end state first, then pause.

## 13. Audio

All audio is generated with Web Audio. No sample files needed.

- Palette: plucked lute-like tones (short triangle or filtered saw with a pluck envelope), soft hand-drum thumps, low wood and stone knocks for landings. Not synth pads.
- Scale: a single modal scale (Dorian or Mixolydian). Perfect landings step up the scale with the streak, starting from a base note per world. After the top of the scale, hold the top note.
- Charge: a quiet tone that rises in pitch with charge, an octave across the full charge. Stops cleanly on release.
- Landing: a thud whose material follows the world (straw, stone, wood, ice, cloth).
- Fall: helm rattle plus a short hazard sound.
- Rally: add a soft drum pattern under the streak. Ends when Rally ends.
- Music is optional and on by default, from the first run. A single quiet drone with a slow lute line per world is enough. No looping generic pad.
- iOS requires audio to start from a user gesture. Create or resume the `AudioContext` on the first `pointerup`. Do not show an "enable sound" prompt.
- Respect the device silent switch behavior as far as the platform allows. Provide a sound toggle and a music toggle in the UI.
- Haptics: navigator vibration is not available in iOS Safari or home screen web apps. Do not build features that depend on it. Feedback is visual and audio only.

## 14. Rally (five-perfect bonus state)

Triggers on the fifth consecutive perfect landing.

Starting proposal, to be calibrated to the reference's feel:
- Lasts 8 landings, whatever their quality.
- Score from each landing is doubled.
- `edgeForgiveness` grows from 0.06 to 0.14.
- Visual and audio changes per Sections 9.4 and 13.
- A non-perfect landing during Rally does not end it, but it resets the perfect streak counter. When Rally ends, the streak counter resets to 0.
- Rally cannot retrigger while active.

## 15. Scoring

- Normal landing: +1.
- Perfect landing: +2 for the first, then +2 more for each consecutive perfect (2, 4, 6, 8 and so on).
- A landing on the same platform you started from scores 0 and breaks the streak.
- Rally doubles each landing's score.
- The score shown during play is the run total. Display only the run total and the streak count while in play. No other HUD numbers during a run.

## 16. UI requirements

The user is designing the UI layout. This section defines data and behavior only. Do not take layout, structure, or styling cues from Leaplet's interface, and do not invent a layout from habit. Where the user's layout is not provided, build the minimum below and mark it clearly as temporary in the code.

In play:
- Current score.
- Current streak, shown only when it is 2 or higher.
- Pause control.
- Nothing else.

Results:
- Score, best, top streak this run, world reached.
- One primary control to play again.
- One secondary path to settings.

Settings:
- Sound on and off.
- Music on and off.
- Reset progress, behind a confirm step.

Pause:
- Resume and restart.

Typography direction (the user may override):
- One display face with character, used for the score and the world name.
- One readable text face for everything else.
- Use open-licensed fonts bundled locally. Candidates to evaluate: Almendra, Grenze Gotisch, Alegreya. Verify each license before bundling. Legibility at small sizes outranks period flavor.
- Real size and weight contrast between levels. No single-weight screens.

## 17. Tech

Target: iPhone Safari and the home screen standalone mode, then any modern mobile browser.

- Stack: vanilla JavaScript or TypeScript with Three.js, bundled locally with a build tool such as Vite. No CDN at runtime.
- Rendering: orthographic camera, instanced meshes for repeated platform objects, pooled objects, no per-frame allocation, device pixel ratio capped at 2.
- Loop: fixed 60 Hz simulation step, rendering at the display's refresh with interpolation. Must stay correct on 120 Hz ProMotion screens.
- Performance target: steady 60 fps on an iPhone 12 class device, fewer than 100 draw calls, memory stable over a 30 minute run.
- Layout: `viewport-fit=cover`, `100dvh`, safe-area padding, `touch-action: none` and `overscroll-behavior: none` on the playfield, `-webkit-touch-callout: none`, `user-select: none`.
- PWA: web manifest with `display: standalone`, portrait orientation, `theme-color` and `background-color` set to World 1's sky color, Apple touch icon (180 by 180), Apple standalone meta tags.
- Offline: a service worker that precaches the shell and all assets. The game must start and play with no network.
- App icon: original. A knight helm silhouette or a lance tip over a platform. No text, no gradient, no glow.
- Lifecycle: pause on `visibilitychange`, recover from WebGL context loss without losing the run state.
- Persistence in `localStorage`: best score, top streak, total runs, settings, first-run flag. Wrap access in try and catch, since private browsing can throw.
- Structure: separate modules for input, simulation (pure, no rendering, testable with a seed), generation, rendering, audio, UI, and persistence.
- Tests: unit tests for jump math, landing resolution, generation reachability (every gap reachable with `D <= Dmax`), scoring, and Rally.
- Debug: a hidden query flag (`?debug`) that shows frame time and seed. Only on the local dev server, never in the built game.

## 18. Tuning table

All starting values in one place. Keep them in a single config module.

| Name | Value | Notes |
|---|---|---|
| R0 | 1.0 | base platform radius, defines the unit |
| chargeTime | 0.85 s | linear to full charge |
| Dmin | 0.7 | shortest hop |
| Dmax | 4.6 | longest hop |
| flight time | 0.36 + 0.24c s | |
| apex height | 0.8 + 1.0c | |
| perfectRadius | 0.20 | fraction of platform radius |
| edgeForgiveness | 0.06 | 0.14 during Rally |
| rMin | 0.55 | |
| radius shrink | 0.005 per platform | stops at n = 160 |
| gap ceiling growth | 0.025 per platform | capped at Dmax minus 0.4 |
| axis switch probability | 0.55 | max 3 same axis in a row |
| platforms per world | 40 | |
| world cross-fade | 6 platforms | |
| Rally length | 8 landings | |
| Rally trigger | 5 consecutive perfects | |
| squash at full charge | 0.68 vertical | |
| camera yaw, pitch | 45, 35 degrees | calibrate |
| camera response | 0.25 s | |
| fail to results | 900 ms | |
| restart | under 400 ms | |

## 19. Acceptance checks

Gameplay:
- A new player completes the first 3 platforms without instruction beyond the one line.
- Hold time maps to distance smoothly with no dead zones or jumps in the range.
- A perfect streak of 5 triggers Rally every time, and never triggers on 4.
- No unreachable gap appears across 10,000 generated platforms from at least 20 seeds.
- A fall always leads to results, and a new run always starts cleanly.
- Backgrounding at every state resumes safely.

Feel:
- Side by side with Leaplet on the same phone, the charge, hop, and landing timing feel equivalent. Adjust Section 18 until they do.
- The camera never hides the next platform at maximum gap.

Platform:
- Installs to the iPhone home screen, launches fullscreen, plays offline, and survives a rotation.
- Audio starts on the first gesture without a prompt.
- Holds 60 fps on the target device.

Anti-AI review (Section 3):
- Screenshot every screen and every world. Check against Section 3 line by line.
- Search the codebase and all strings for emoji, em dashes, exclamation marks, and banned words.
- Confirm the UI has no more than four glyphs, all custom.
- Confirm no two worlds share a platform mesh.

## 20. Out of scope

Leaplet has accounts, ads, shops, guilds, leaderboards, chat, daily rewards, season passes, and a world boss event. None of these are in Lance-a-Hop. Do not scaffold them. Cosmetics and extra characters are a later phase and must not shape the first build.

## 21. Sources for Section 3

- Codex Design, "AI UI Design Tells": https://codexdesign.io/guides/ai-ui-design-tells
- Innovatemap, "6 Signs of AI-Generated UI": https://innovatemap.com/resource/signs-of-ai-generated-ui
- Paralect, "Signs of AI slop in design": https://www.paralect.com/blog/signs-of-ai-slop-in-design
- Febian, "Signs of AI design" field guide: https://github.com/febbhav/signs-of-ai-design
- BSWEN, "How to Fix AI-Generated UI Designs": https://docs.bswen.com/blog/2026-03-20-ai-generated-ui-anti-patterns/
- Game Changer Labs, "How to Avoid Generic, Cliche AI Design": https://gamechangerlabs.io/blog/how-to-avoid-generic-ai-design
- VGKami, "What AI Slop Means in Video Games": https://vgkami.com/how-to-understand-ai-slop-in-video-games-and-judge-the-claim/

## 22. Camelot phase (owner direction, December 2026)

This phase is built on top of the first build. Nothing in Sections 5 to 10, 12 to 15, 17 or 18 changed: the jump, camera, sizes, spacing, worlds, platforms and knight are as before, and every earlier test still runs unchanged. Section 3 still governs how everything below looks, reads and sounds.

What the owner asked for, and how it overrides earlier sections:

- **Main menu (overrides Section 4, first bullet).** The app opens on a menu laid over the live World 1 diorama, with the hero idle on platform 0. Three controls: People, Quest, Village. Quest starts play on that same platform. Copy is light Elizabethan English in short phrases ("Good morrow", "Requireth", "Thou lackest", "Hold, good knight"), never paragraphs, never exclamation marks.
- **Platforms give.** The platform under the hero sinks a little as the hero braces and rings on a damped spring after each landing (config SQUISH).
- **Royal Arches.** Every 9 to 14 platforms an ordinary platform carries a stone arch, chosen only where the hop in and the hop out run the same way, so the hero lands between the posts and leaves straight through them. Landing there unrolls two banners, sounds a two-trumpet tucket (the only fanfare in the game, used for nothing else), and pays Prestige: 1, plus 1 for a perfect landing, plus any hero bonus. Arches never sit on a gate.
- **Materials.** About a third of platforms carry a bundle. Landing on that platform collects it. What it holds depends on the hero: wood, stone, or both alternating. Each collected token rises, flies to its counter at the top right and is counted on arrival.
- **People (overrides Section 20, last sentence).** Eight heroes, each housed by a building: Sir Lance-a-Hop (start, wood), Mini Merlin (Mage Tower, stone), Princess Pounce (Rose Bower, both), Sir Gala-hop (Tiltyard, twice the wood), Sir Perci-vault (Smithy, twice the stone), Sir Bounce-ivere (Stables, twice of both), Uther Spring-dragon (Pendragon Keep, arches pay more), King Arthur (Round Table Hall, twice of all and arches pay more). Locked heroes show as dark silhouettes of their real model with their requirement. Recruiting costs Prestige. Every hero shares the knight's proportions, poses and timings; only costume, headwear and tool change.
- **Village.** The Town Hall grows Hamlet, Village, Town, City, Kingdom. Each tier unlocks more buildings and cottages. The Village screen shows the settlement as a diorama built from the same kit as the platforms.
- **HUD (overrides Section 16, In play).** Score top centre with the streak beneath. A small shield-shaped pause control top left that also opens settings on the menu. Prestige, wood and stone counters top right, because the owner asked for live tracking during runs.
- **Settings.** Sound, Music, Motion (Full or Less, which stills the menu sway and sends tokens straight to their counters), and Reset progress behind a confirm. Pause adds Resume, Begin anew and Menu.
- **Glyphs.** The HTML still holds one SVG glyph (pause). Material tokens are flat CSS shapes matching the painted meshes.

Economy values live in src/heroes.js. Arch, pickup and squish values live in src/config.js.

## 23. Painted look and working buildings (owner direction, December 2026)

The jump, camera, spacing, platform sizes and timings are unchanged. Where this section disagrees with an earlier one, this section wins.

- **Art source.** The owner's paintings in `art/source` set the look. `python scripts/prepare_art.py` cuts them into `src/art`. This overrides the Section 3 rules against raster art, outlines, sparkles and pictures beside labels, and the no-textures line in 9.1. Lettering is never baked into a picture: every word is live text.
- **Menu.** A painted valley with the chosen hero on the stumps. Plume, cape, pennon and banner ripple in the wind (`src/ui/menu-stage.js`). The Village button is named after the current tier. Motion set to Less stills it.
- **People.** Nine heroes, who differ in looks only: Guinevault (Queen's Vault) is new and Lady of the Leap takes the Rose Bower from Princess Pounce. Prices follow the owner's picture.
- **Gathering.** Buildings set what a bundle is worth. Bundles are 1 wood at first. The Lumbermill adds 1 wood. The Stone Works lets stone appear, 1 at a time. The Quarry (needs the Stone Works) adds 1 stone. The Mage Tower needs the Stone Works too, and costs 15 wood and 10 stone.
- **Village.** A painted hill cleared of its trees and fences, so every building has open ground (`src/ui/plots.js`). Each rank after the Hamlet adds one small house in the gaps (`HOUSES` in the same file; empty that list to take them out). Each tier has its own great building in the middle (`hall-1` to `hall-4`), ending in a castle. Dirt roads are drawn by the game to suit what has been built (`src/ui/roads.js`): every building has a road back to the ring round the hall, and those with two doors join their neighbours. Roads start where bare ground meets the rim of each painting. Every button ticks, and Quest sounds a short trumpet call. A tapped building squashes, springs back and makes a round rising note.
- **Pause and settings.** Painted panels from the same pieces as the results. They lie over the picture without moving it; only the results slide it up, so the fallen hero can be seen. The main button sits in the middle of the wooden frame, Menu or Back on its left, Begin anew on its right.
- **Falls (overrides Sections 9, 10 and 12).** A hop just short of a platform hits its edge, hangs for a moment and topples flat on the back. Any other miss is a face plant, and the hero stays down. Both end in the same hard whack, with a small shake (none when Motion is Less) and stars round the head. `src/sim/tumble.js` finds a clear patch to lie on, so nothing passes through a platform, an arch or the scenery.
- **Choosing a hero.** The whole line in People is the button. The one riding carries the tick.
- **Results.** A framed panel cut from the owner's painting (`results` in `prepare_art.py`) and laid out for a narrow screen.
- **First world.** Painted grass, stumps, barrels and scenery (`src/render/painted.js`). Footprints, landing height and the centre boss match the old platforms. The other worlds follow in Section 26.
- **Save.** The save key moved to v2, so everyone starts fresh.
- **Sculpted heroes.** All nine heroes are sculpted, painted models made from the owner's turnaround sheet. Each carries a weapon of their own as a separate piece: lances, spears, a forge hammer, a star wand, a crooked staff and the king's sword. The arm lowers it in step with the charge. Looks only; every hero hops the same.

## 24. The quest for the Grail (owner direction, December 2026)

- **The way there.** Village, River, Fields, Ramparts, Forest, Marsh, Mine, Mountain, Cinder Keep, Heavens. 40 platforms each.
- **The Grail.** It floats over platform 399 (`QUEST` in `src/config.js`). Landing there pays 1,000 points, saves the best score at once, plays a fanfare, and shows no results panel. The hero stays there until the player presses Return to the Kingdom, which comes up about 2 seconds after the banner is written. The hop to it is always a full charge from middle to middle; every platform before it is laid out exactly as before.
- **Afterwards.** The save remembers it (`grail`). The Grail then floats over the valley on the main menu. The Holy Grail Beacon, once built, sets it over the hall in Camelot too, at the height of whichever hall stands. The quest can be ridden again for a higher score. Reset progress clears it.
- **Open drops.** All of the Heavens and two stretches of the Cinder Keep (`open` in `src/worlds.js`) have no ground. A miss there falls out of sight, flat on the front or the back and never turning over, shrinking and fading, to a falling whistle and a distant thud (`planDrop`). Everywhere else keeps the fall to the ground.
- **Mountain weather.** Snow falls, and a gust blows across every 7 to 13 seconds. It is only for show and never moves the hero. Motion set to Less stops the gusts.
- **Music.** Songs are added by file name; see `src/music/README.md`. The built-in music fills any gap.

## 25. Falls, sounds and the painted River (owner direction, December 2026)

- **A miss over nothing never pauses.** In the Heavens and the Cinder Keep hole it leaves the air at the speed the hop came down with (`speedOf` in `src/sim/tumble.js`). Falls that end on ground keep their own shorter dive.
- **The Cinder Keep hole is a real hole.** `src/sim/hole.js` says where the floor is gone, and both the drawing and the falls use it. A miss inside it goes down through it, and the ground hides whatever passes the rim. A miss beside it lands on the ground, clear of the edge.
- **Recorded sounds** live in `src/sounds`: `long-fall.mp3` (the third whistle and thud of the owner's file, played a little slower and lower) `chime.mp3` (the Holy Grail Beacon), `tada.mp3` (a new best score) and `big-bubble.mp3` (after the splash in the river). The Grail fanfare has no drums.
- **The River is painted** by `scripts/paint_river.py` (`python scripts/prepare_art.py river`): moving water, mossy millstones, logs and roped landing stages, with boats, ducks, reeds, rocks and lily pads. The Village grass meets it at a bank just past the River's first platform, and a far bank meets the Fields. A miss in the water is a splash, and the hero goes under with a last few bubbles (`src/render/splash.js`, `sink` in `src/audio/audio.js`). Only a hero wholly over water sinks; on either bank it is the ordinary fall.

## 26. Every stage painted (owner direction, December 2026)

- **One look throughout.** All ten stages are painted; the plain built blocks are gone. `src/render/stages.js` lists each stage's ground, three platforms, gateway and scenery. Footprints, landing height and layout are unchanged.
- **The art** is made by `scripts/paint_ground.py`, `paint_platforms.py` and `paint_scenery.py` (`python scripts/prepare_art.py stages`, about 16 seconds).
- **Borders are places.** `src/render/ground.js` draws the ground before and after the nearest border: river banks, the banks of the moat, ragged lines between one ground and the next, and a cliff edge where the Cinder Keep ends and the Heavens begin.
- **The Ramparts stand in a moat.** A miss there goes under, as in the River.
- **Past the cliff there is no ground.** A miss beyond the edge falls out of sight; short of it, it is the ordinary fall (`sim.sky`).
- **Long falls keep to the air between platforms**, so nearer pillars cover the hero on the way down.
- **Scenery never stands in front of the top of a platform** (`hides` in `src/render/painted.js`).
- **Pictures load a stage ahead.** Only the first two stages are fetched at the start.
- **Camelot's south road** is laid once the stables, tiltyard, quarry or front house stands.

## 27. The dark Mine, the owner's songs and the streak trumpets (owner direction, December 2026)

- **The Mine is dark.** `src/render/gloom.js` lays the dark over the picture from where the Mine begins to where it ends. The only light is the one about the hero, and it always reaches past the next platform.
- **Gateways face the eye**, with a post on either side (`GATE` in `src/render/stages.js`), so no hop on or off a stage's first platform crosses a post, whichever way the path turns.
- **Pillars over the Cinder Keep hole** are one piece with their platform.
- **Songs** (overrides Section 13). The owner's songs play by file name, and one may run through several stages (`music-stage-01-03.mp3`). `src/audio/tunes.js` holds each one's volume and key. The Grail's song starts on reaching it, under the trumpet fanfare, and plays once to its end on every screen.
- **Streak trumpets** (overrides Section 14's drum). The first perfect landing is one trumpet, the next in a row two, then three, four and five, and five for every one after that. They play in the key of the song. Any other landing starts again from one. There is no streak music.
- **Volume and Music sliders** (overrides Section 23's Sound switch). Volume covers everything, the music included; Music is the songs alone and starts at 60 percent. All the way down turns a slider's switch off, and moving it turns the switch on (`LEVELS` in `src/platform/persistence.js`).
- **People not yet recruited** are shown as black silhouettes.
- **Songs cross over** in 5 seconds between stages (`STAGE_FADE` in `src/audio/audio.js`) and 2 seconds everywhere else.
- **Winning the Grail** (the owner's words, an exception to Section 3's rule on exclamation marks). A ribbon unrolls out of a glow under the hero and writes "You found the Holy Grail!" and "Congratulations!". The menu then greets with "You did it" and the hero's name until the first hop of the next quest (`justWon` in the save).
- **The village button.** Its painting follows the rank: the windmill for the Hamlet, then the Village, Town, City and Kingdom halls. A red count, like the one on People, says how many things can be built and paid for now, the next rank included. It glows and throws sparks only while the Holy Grail Beacon can be built.
- **Holy Grail Beacon.** The last line of the works. It waits for the Holy Grail and costs nothing else. Built, it lights the Grail over the great hall. Building it, and touching the Grail there afterwards, plays `chime.mp3`. Works not yet unlocked are black shapes.

## 28. Gold, the party and the map (owner direction, December 2026)

- **Gold.** The score is counted as before and paid out as gold when the run ends. It is counted into the bag on the panel, then pours into the purse at the top right. Leaving, starting anew or closing the game pays too.
- **Prices** are in `src/heroes.js`. The works are listed in the order they open (`STEPS`), and the note under each says what it does once it can be built. The Woodworks costs 15 gold, because a first run earns about 5 to 18.
- **Market.** Open to the Hamlet once the Woodworks stands, for 10 gold. Wood costs 2 gold and stone 3 (`TRADE` in `src/heroes.js`), so a great run pays for much at once: the gold of a Grail won on the first run builds the town up to a City. It has no page of its own. Once it stands, a work whose price and missing goods can both be paid for has a Trade button with the gold for the goods on it, and counts in the red number. Trading buys just what is missing, and the same button then builds. Prestige is never sold. The stall is cut from the Tiltyard's painting (`python scripts/prepare_art.py market`).
- **Woodworks and Stone Works** come first, stand on the Lumbermill's and the Quarry's plots, and grow into them.
- **Party** (overrides the single life). One rides from the Hamlet, two from the Village, three from the Town. The first recruits join by themselves; after that "Add to party" asks whose place to take. When one falls, the next jumps in at that spot and the score carries on (`RELAY` in `src/config.js`).
- **Checkpoints.** The Kingdom gives one for each quest and the Round Table Hall a second (`checkpoints` in `src/heroes.js`). When the whole party has fallen, a veil is drawn and all of them ride again from the first platform of the stage they fell in, on the same road and with their gold. Landings pay again; a bundle or an arch pays once. Small gates under the party's faces show how many are left.
- **The end of a run** has People and the town on either side of the gold, with their red counts. Back leads to wherever the player came from.
- **First lesson.** A pressing hand shows until three good landings. Dragging the finger is answered with "Hold still. No need to pull." The first thing worth buying glows, once for the Woodworks and once for the first recruit.
- **Stages** are named by a ribbon as the hero comes to each one, with their number.
- **Platforms** are counted in words under the gold, and have a tile of their own at the end of a run.
- **Map.** The owner's painting (`art/source/stage-map.jpg`, cut by `python scripts/prepare_art.py map`) lies over the waiting game, opened by the rolled map beside the pause shield. The hero stands on the stone of the stage they are in; `src/ui/map-spots.js` says where each stone lies. Stages reached are named, the rest have only their number. The plate under it reads "Stage 1 · Village" and "6/40 to River" with a flag; the last stage counts to the Holy Grail.
- **Notices.** The pinned parchment beside the settings on the menu: tidings and the player's own deeds. Leaderboards are not built. The gift button shows once `GIFT_LINK` in `src/ui/notices.js` is set.
- **Coins** are old struck gold, made by `scripts/make_coins.py`.
- **Coin sounds** (overrides Section 27's streak trumpets) are recordings of real coins with no notes over them, cut by `scripts/make_coin_sounds.py`. A plain landing is always the same coin; perfect landings in a row add coins until they rattle; buying is a handful of gold set down.
- **Music** starts at 100 percent (overrides Section 27). Saves still at the old 60 percent move up once.
- **Opening.** The music is tried as the game loads. Only where the browser wants a tap first, the menu waits without its buttons under a ribbon, "Tap to enter", and that tap starts the music. With the music turned off the menu opens at once (`openDoor` in `src/main.js`).
- **Songs** are asked for again when loading fails, and the synth plays only until one comes.
