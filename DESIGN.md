# EBK — Design DNA

**Status: Part 1 (site) was rewritten 22 Dec 2026 and is being built page by
page. Part 2 describes what ships.** Rewritten 23 Aug 2026 by the weekly Studio
review. The previous version of this file described a
retro-futurist, chrome-and-acid-yellow, light-mode identity (Unbounded +
Space Grotesk, `--accent-9:#d1b800`) that was dealt by a design generator on
28 July and **was never built**. Nothing in the repo, the live site or the
Instagram templates ever used it. It was quietly misleading every agent that
read this file for the brand, so it has been replaced with the real thing.
The dealt hand is preserved at the bottom for provenance.

---

This file has two halves. **Part 1 is the site** (v2, "Painted on the floor",
Dec 2026). **Part 2 is the video and Instagram system** and still uses the navy
scoreboard look; the 4:5 rule, team identity and the wordmark apply to both.
Site pages that have not been rebuilt yet still show the v1 navy look. Do not
extend v1: rebuild the page to Part 1.

---

# Part 1. The site: PAINTED ON THE FLOOR

## Direction

The site is not a page about sport, it **is the playing surface**, under arena
light. Three sentences decide every argument:

1. **Everything sits on a surface.** Type is painted, chalked, taped or etched
   on hardwood, ice, turf, grass or dirt, and takes its light. Nothing floats.
2. **One possession.** One ball carries the visitor down the page. When the
   surface changes, the ball becomes that sport's ball, in view.
3. **Light is a character.** It arrives, follows the ball, drops on a miss and
   gives way to the heat of a streak.

The test: cover the wordmark. If the frame could belong to a software company,
redo it.

## Type

Self-hosted in `public/fonts`, declared in `public/css/base.css`, all SIL OFL
(`public/fonts/OFL.txt`). No CDN fonts.

| Token | Font | Use |
|---|---|---|
| `--font-display` | Alumni Sans 800-900, caps | Painted lettering, heads, nav, buttons. Tracking 0 to .012em, line-height .82 to .9 |
| `--font-jersey` | Alumni Sans Collegiate One | Stat values, scores, streaks, clocks. Never words |
| `--font-text` | Archivo 400-800 | Anything read as a sentence. 16 px minimum, 14 px only for a one-line control hint |

Floor lettering is stretched to a box, like tape-and-stencil work: a 5 to 6%
gap between outlined letters, two outlines (cream, ink). Phone heads break into
one or two words a line and fill the width. Names over 15 letters become
"G. ANTETOKOUNMPO"; never squeeze a word below 60% of its natural width.

## Surfaces and colour

Green `#3ddc97` is the only UI accent on every surface: the one main action,
the right answer, the visitor's name. Red exists only as **floor tape on a
wrong answer**. Orange exists only as **heat**. League colours are never UI.

| Surface | Sport | Ground | Paint on it | Green appears as | Accent rule |
|---|---|---|---|---|---|
| Hardwood | NBA | `--maple` `#c98f4e`, shade `--maple-dk` | `--paint-ink` `#0c1613` lettering; `--paint-cream` `#f3ead6` lines | Filled tape or filled zone, ink text | Never green text on bare wood (under 3:1). Green text only on ink paint |
| Ink paint (lanes, run-off) | all | `--paint-ink` | `--paint-cream` | Text or fill | The place for reading copy on wood, turf and dirt |
| Ice | NHL | `--ice-lit` `#d3e4ec` | `--ice-ink` `#0c2238`, under the ice, scratched | Filled tape, ink text | Never green text on ice. Red and blue belong to the rink lines |
| Turf | NFL, CFB | deep green `#1f4a2c`, mown bands | Cream yard paint, block numerals | Filled tape on an ink patch | Accent never sits straight on turf; give it an ink edge |
| Grass | Premier League | `#2f6b35`, mown rings, wet | Cream line chalk | As turf | As turf |
| Dirt and chalk | MLB | clay `#8a4a2b` | Chalk `#f7f2e6`, dusty edge | Filled tape | No red text on clay |

Turf, grass and dirt values are the starting point; measure and correct them
when that surface is built. Contrast is measured **on the rendered pixels**
(median text against median ground): text 4.5:1, marks and controls 3:1, at
every streak level. Home, Dec 2026: 4.8 to 13.6.

## Layout

- A section is one camera shot. It has one job, one thing in motion and matter
  to all four edges. No viewport-sized void, no small type in open space.
- Copy lives on the near edge (run-off, sideline, dasher), action at bottom
  right on desktop and full width on phones. No centred stacks.
- Lists use the marks of the sport: lane blocks, yard lines, a bench, a lineup
  card. Never a grid of identical bordered cards.
- Phone (under 0.85 wide to tall) is its own composition with its own camera
  and paint, not a crop.
- Targets 44 px, game answers 48 px or more. Home answers are 97 px or more.
- First answer within one scroll or one tap of the top. Ads never on a play
  surface.

## Motion

One switch: `ebk-loader.js` puts `motion-on` or `motion-off` on `<html>` and
exposes `EBKMotion.on`. CSS and JS follow that, **never** the media query. The
footer control stores the choice; `?motion=on|off` lasts a session, `auto`
clears it.

| Token | Value | Use |
|---|---|---|
| `--spring` | `cubic-bezier(.2,1.5,.4,1)`, 280-500 ms | Things that land |
| `--slap` | `cubic-bezier(.2,.8,.3,1)`, 90-130 ms | Tape, stamps |
| `--leave` | `cubic-bezier(.7,0,.9,.4)`, 200-300 ms | Things pulled away |
| Gravity | 15-17 units/s2, bounce .62-.66 | Balls |
| Lights | bank strike 170 ms apart; dip in 40 ms, back in 250 ms | Rigs |

1. **Feedback starts in the frame of the tap.** The mark, the light and the
   sound go first, the ball flight second. A tap during a celebration skips to
   the next question.
2. Things have weight: they fall, bounce, slide, slap or get lifted off. **No
   fade-up reveals, and no move used for two different things.**
3. A surface change is an event the scroll scrubs, both ways.
4. One shared loop: `EBKMotion.loop(fn, el)`; it stops off-screen and in hidden
   tabs. Animate transform and opacity only outside the canvas.
5. Motion off is a **composed still** per section, lights up, ball on its mark,
   the same words and the same playable question.
6. Drop resolution before frames (`S.scale`, floor 0.7).

## Right, wrong, streak (shared, `/js/fx.js`)

Same meaning on every surface, never colour alone.

| Event | Look | Words | Sound |
|---|---|---|---|
| Right | Zone floods green from the ball's side, crowd rises in green light, net or chalk burst | BUCKET / HEAT CHECK / ON FIRE | swish |
| Wrong | Two strips of red tape slap an X on the pick, house lights dip, the correct side turns green .4 s later | NO GOOD | whistle, rim |
| Streak 1-5+ | Heat in the seams: lane, wider, half floor, full floor, floor plus ball and low house lights | chalk tallies | heat at 3 and 5 |
| New best | Cream tape banner pulled across | NEW BEST n | best |
| Game over | Light banks go out one by one, title under the last lamp | the result | horn |

`EBKFX.right(el, {text})`, `.wrong(el, {text})`, `.streak(n)`, `.newBest(n)`,
`.gameOver({title, line, host})`, `.clear(el)`. A page never invents its own.

## Banned

Gradient text. Small mono labels above heads. Numbered sections. Uniform card
grids, rounded glass panels, 1 px borders with a glow. Navy or purple gradient
grounds. Floating balls with nothing to land on. Fade-and-rise on scroll. Pill
buttons. Emoji. Stock photos, league marks as decoration. Counters of made-up
numbers. Bricolage Grotesque and Martian Mono on any rebuilt page.

## Page recipes

| Page | Surface and shot | What moves, and why | Must have |
|---|---|---|---|
| **Home** | Hardwood, then ice; later sections turf, grass, dirt, tunnel | The one ball, driven by scroll | PROVE IT on the floor; a playable question at one scroll |
| **League hub** | That league's surface from the broadcast camera | The league's ball travels to the game you point at | Games as marks on the field (yard lines, faceoff dots, bases), today's counted game largest |
| **Higher / Lower** | Home's lane, full screen | The shot; flick or tap | Both names, stat, season; two zones 48 px+; tallies |
| **Daily Grid** | Taped 3 x 3 on the floor, camera straight down | A right pick is a stamp in paint; a miss is a strip of tape over the cell | Cells 48 px+, guesses left as chalk marks, no scroll at 390 |
| **Career Path / Stat Line** | Tunnel or locker wall, name plates | Plates are hung one per clue | Clues never cover the input; the clock is a scoreboard |
| **Deep Cut / Deep Bag (game)** | Chalkboard or equipment case | Chalk writes; the bag opens | One clue at a time, tier shown by position as well as colour |
| **Head-to-Head** | Centre court, tip-off | Two halves lit, the leader's half brighter | Whose turn in words; a waiting state that is a scene |
| **Leaderboard** | The rafters: hung banners, then a painted lineup | Banners sway with scroll speed; your row is under the follow spot | Real table markup, jersey numerals, your row always in view |
| **Article** | Ink on programme paper beside the court | Only the header shot moves | 17-19 px Archivo, 62-70 characters, one play link at the end |
| **Legal, about** | The bench: plain ink ground, one painted line | Nothing | Short measure, real headings, no effects |
| **404** | An air ball: empty gym, one lamp | The ball rolls out of frame; tapping it brings it back | "Air ball." plus two ways home |

## Building blocks

- `/js/ebk-floor.js` renderer (hardwood, ice, hoop, LED boards, crowd, ball to
  puck, changeover). Loads async and compiles off the main thread.
- `/js/home-run.js` the home's scroll map, paint and game.
- `/css/home-floor.css` header, `.tape` (the main action), `.chalk` (the text
  link), phone menu, the no-WebGL court.
- `/img/home/floor-*.webp` stills of our own renderer: first-visit cover and
  no-WebGL fallback. Re-shoot them when the hero changes.

---

# Part 2. Video, Instagram and what both share

## The identity in one line (video)

A **dark scoreboard**, deep navy, never black, with **one acid-green accent**
that only ever marks the answer, and heavy condensed type. It should look like
the readout of a machine that knows whether you are right.

## Palette (video, and site pages still on v1) — the single source is `public/css/base.css`

`assets/ebk.css` in the ebk-content skill mirrors these exactly, so the feed and
the product are the same object. Change one, change both.

| Token | Hex | Use |
|---|---|---|
| `--bg` | `#0a0e1c` | The ground. Never flat black — it crushes to nothing on OLED. |
| `--bg-2` | `#121a32` | Lifted background |
| `--panel-1` | `#16203f` | Card surface |
| `--panel-2` | `#1a1530` | Axis chips, secondary surface |
| `--text` | `#f3f6ff` | Body |
| `--muted` | `#9aa6cc` | Support copy. Never the point of a frame. |
| `--accent` | `#3ddc97` | **The** colour. Answers, highlights, the URL. |
| `--accent-ink` | `#06251a` | Text on accent fills |
| `--accent-2` | `#5b7cff` | Head-to-head, secondary data series |
| `--pop` | `#a855f7` | Rare accents only |
| `--lower` | `#ff5d6c` | Wrong, under, out of time |
| `--gold` | `#ffd166` | Leaderboards, records |

**One accent per frame.** If green is doing the work, red is not in the shot.

The acid accent is **green `#3ddc97`**, not the dealt yellow. That decision is
now load-bearing: it is on the live site across ~20 pages, in every published
reel, and in the wordmark's ring. Treat it as locked.

## Type (video)

The video templates (reels, shorts, carousels) use three:

- **Anton**: hooks, answers, section heads. Condensed, heavy, all caps.
- **Archivo Black**: numbers only. Tabular figures, so counters do not jitter.
- **Inter**: everything else in a video frame.

## The wordmark

`E` + a green-ringed `B` + `K`, built in CSS as `.lockup` — no image file, so
it scales cleanly. Wordmark rides with `ELITE BALL KNOWLEDGE` letter-spaced in
`--muted` where there is room, and alone where there is not. Tagline is
**"Prove it."**

**It must survive the crop.** See the 4:5 rule below — this is the constraint
that governs where the mark is allowed to sit in any reel.

---

## The 4:5 rule (added v1, 23 Aug 2026)

Instagram crops a 1080×1920 reel to **4:5 about its centre** for the profile
grid — that is `y 285…1635` — and draws that tile about **129px wide** on a
phone. Everything that has to survive on the profile has to live inside that
window and be legible at that size.

Consequences that are not optional:

1. **Nothing brand-critical above y=330 or below y=1590.** The wordmark sat at
   y=214 until v1 and therefore appeared on *no* profile tile, while also
   sitting under the player's own top gradient.
2. **Compose on y=960, not on the top third.** A block that looks centred in a
   9:16 preview is in the top quarter of the 4:5 tile.
3. **The cover frame is the design.** It is what the profile grid shows
   forever. It must name the specific thing this post is about — if two posts
   in the same format can share a cover, the format is wrong, because nine
   identical tiles give a stranger nothing to click.

## Motion (video)

- Entrances land in **~0.45s**. Slower reads as lag at scroll speed.
- `outExpo` to arrive, `outBack` to land with weight, `inQuad` to leave.
  Everything leaves; things that vanish read as a bug.
- **Cuts, not crossfades.**
- Nothing holds still for more than ~3s. A 1.03–1.05 push-in costs nothing.
- The reveal gets the biggest move in the piece.
- Everything is a pure function of `t`. `requestAnimationFrame`, CSS
  transitions and `@keyframes` flicker in the export — the renderer grabs
  frames out of real time.

## Team identity

**Site:** league and team logos are approved and stay (decision 23 Aug, see
`env.policies.logosOnTheSite`). They are hotlinked to third-party CDNs and are
therefore fragile, not illegitimate.

**Instagram:** **no league marks, no team logos, no player photographs — ever.**
Deliberately stricter than the site, for two reasons that have nothing to do
with the footer: a brand-new account *is* the growth plan and an IP strike
would end the month; and flat type on the palette simply reads better at
thumb-scroll size than a 40px logo. Teams are carried by **name and colour**.
Colour map is in the skill's `references/brand.md`; verify a hex against the
club's own site before using it, and leave a chip untinted rather than tint it
wrong.

## What a video should never look like

Stock-footage montages with text over them. Neon gradients, glassmorphism, or
anything not in the palette above. More than one idea per frame. Small type —
if it is not readable in a 320px-wide contact sheet, it is not readable.

---

## Change log

### Site v2 — 22 Dec 2026 · "Painted on the floor"

The December revamp (v1 site look: navy gradients, gradient heads, mono labels,
card grids) read as a software landing page and was rejected by the owner. The
site now has its own direction (Part 1). Gate 1 built: home hero, header, phone
menu, the hardwood-to-ice changeover, the playable shot, shared effects. Home
sections below that and all other pages are still v1. Fonts moved to Alumni
Sans, Alumni Sans Collegiate One and Archivo. Video templates are unchanged.

### v1 — 23 Aug 2026 · "the cover has to survive being a thumbnail"

Shipped as `{"mode":"state","key":"design"}` version 1 on `ebkQueue`; the
planner appends `cssOverride` to every 9:16 reel render. Scoped with
`@media (max-aspect-ratio: 3/5)` so 1080×1350 post cards are untouched, and
purely additive — no palette variable is redefined.

Found by rendering the week's two grid reels and tiling their covers into a
simulated profile grid at true thumbnail size. Three failures, all measurable:

| | Before | After |
|---|---|---|
| Wordmark | `y=214` — outside the 4:5 crop, on zero tiles | `y=330` — on every tile |
| Hook block | `y=520`, 126px — top quarter of the tile, ~⅔ of it empty | `y=820`, 150px — centred on `y=960` |
| Hook text | `NAME A PLAYER / WHO DID BOTH` on *every* grid reel | the actual matchup: `PACKERS × / JETS` |
| Sport pill | 30px, illegible at tile size | 38px, wider tracking |
| Shot clock | 170px ring, 88px numerals, floating in dead space | 280px ring, 148px numerals — the loudest object in the countdown |

Rationale for the hook change: the ask (*name a player who did both*) is an
instruction, and it was identical on every cover. The two team names are the
interesting part, they are different every single day, and they turn the
profile grid from nine copies of one tile into nine different questions. The
ask now lives in the caption and in the reel's own board beat.

**Do not undo without saying why here.** Reverting `.topbar` to 214 puts the
wordmark back outside the crop; reverting the hook string makes every cover
identical again.

### v0 — the dealt hand (never built, kept for provenance)

design-for-ai dealer, project `ebk-brand`, 2026-07-28, reroll 1, pin
family=retro-futurist. Family: Retro-Futurist (Y2K bright: chrome/silver
neutrals + one acid accent). Composition: Split Stage. Hue: dealt 99.18 acid
yellow (`--accent-9:#d1b800`), with swap candidates seed 128 acid green
(`#91ce00`) and seed 25 signal red (`#ff002b`). Display: Unbounded; body:
Space Grotesk. Signature: baseline ruler as yard lines. Texture engine:
Phosphor Stadium generative system. Research brief:
`.design-foundations/research/2026-07-28-ebk-refresh.md`.

What actually shipped kept exactly one idea from that hand — *dark surface plus
a single acid accent* — and rejected the rest. The green in the live product
(`#3ddc97`) is not the dealt green (`#91ce00`); it was chosen against the navy
and is what every asset now uses.
