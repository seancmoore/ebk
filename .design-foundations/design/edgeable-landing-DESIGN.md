# /edgeable Landing Page — Design DNA (page-scoped)

**Status: draft, pending sign-off.** Locked to this scope only — governs
`mocks/edgeable-landing.html` (Phase 3b) and nothing else. EBK's root
`DESIGN.md` is untouched and still governs every native EBK surface,
including Phase 4's in-game CTA. This is the one new token doc this plan
introduces (see Phase 3a in
`.design-foundations/plans/2026-09-26-ebk-edgeable-funnel.md`).

---

## The identity in one line

A **paper-and-ink fintech onboarding page** — warm off-white surfaces, near-black
ink text, and one confident cobalt-blue accent that only ever marks the single
action that moves money. It should look like the deposit screen of a product
you'd trust with a subscription, not the readout of a trivia machine.

## Why this palette, not EBK's

EBK's shipped identity (`DESIGN.md`) is a **dark scoreboard**: navy `#0a0e1c`,
heavy condensed Anton type, one acid-green accent — built to read as "a machine
that knows whether you are right," at a glance, mid-game. That register reads
as *game*, not *financial product*. This page's job is the opposite: a visitor
arriving with money-in-mind needs calm, legible, daylight surfaces and a
single deliberate blue — the register of a premium sportsbook/fintech deposit
flow (DraftKings/FanDuel account screens, fintech onboarding), not a quiz app.
Light mode, generous whitespace, and a serif/humanist type pairing (below) do
the trust work that dark condensed type cannot.

## Palette

Generated with `palette.mjs --seed 231 --chroma balanced --harmony analogous
--scheme light`, accent hand-picked from the harmony's `blue-9` step (the
generator's default pale `accent-9` read as too washed-out for a CTA; `blue-9`
is the same harmony family at working saturation).

| Token | Hex | Use |
|---|---|---|
| `--edge-bg` | `#fcfdfd` | Page background. Warm-neutral paper, never stark white. |
| `--edge-surface` | `#f8f9fa` | Card / section surface. |
| `--edge-surface-hover` | `#eef1f3` | Hover state on surface elements. |
| `--edge-border` | `#bcc5ca` | Card borders, dividers. |
| `--edge-border-strong` | `#a2adb3` | Emphasized borders (e.g. focus ring backing). |
| `--edge-text` | `#2b2e30` | Body / headline ink. |
| `--edge-text-muted` | `#5d6468` | Support copy, fine print, timestamps. |
| `--edge-accent` | `#366fd6` | **The** colour. Primary CTA fill, links, the one accent per frame. |
| `--edge-accent-hover` | `#2a58ac` | CTA hover/active fill. |
| `--edge-accent-ink` | `#ffffff` | Text on accent fill. |
| `--edge-accent-text` | `#3a6a81` | Accent-tinted text on light surfaces (e.g. a highlighted stat) — teal-leaning per the analogous harmony, kept subordinate to the blue solid. |
| `--edge-gold` | `#8a6c1f` | Rare, restrained "premium" mark only — a small badge/icon accent, never a CTA, never more than one use per frame. |
| `--edge-success` | `#337437` | Confirmation states ("bonus applied"). |
| `--edge-warning` | `#76602f` | Pending states ("bonus applies once approved"). |
| `--edge-error` | `#974843` | Invalid code / error states. |

**One accent per frame.** `--edge-accent` (blue) is the only color allowed to
carry a call-to-action. `--edge-gold` may mark a small credibility badge
(e.g. a "Trusted since 2026" chip) but never competes with the CTA in the same
frame. The EBK wordmark's native green is the sole named exception (below) and
is not "the page's accent" — it is a credential, held to its own native
background so it never becomes the ambient color.

## Type scale

- **Display / hero headline** — `Source Serif 4` (or system serif fallback:
  Georgia), 600 weight, 44px/1.1, `-0.01em` tracking. Serif reads as
  editorial/financial-trade-desk rather than gamer condensed sans — the
  deliberate opposite of EBK's Anton.
- **Section heads** — `Inter`, 600 weight, 22px/1.3.
- **Body** — `Inter`, 400 weight, 17px/1.6, `--edge-text` on `--edge-bg` or
  `--edge-surface`.
- **Support / fine print** — `Inter`, 400 weight, 14px/1.5, `--edge-text-muted`.
- **CTA button label** — `Inter`, 600 weight, 16px, all-caps disabled
  (sentence case) — a calm, confident label, not a shouted game hook.
- **Numerals / stats** (e.g. "first month free") — `Inter` tabular figures,
  600 weight, no separate display-numeral face — deliberately not borrowing
  EBK's Archivo Black, to avoid importing its game-scoreboard flavor.

## Mood / archetype

**Archetype: The Sage/Ruler blend** — calm authority, not excitement-seeking.
Composition discipline: generous margin, single-column hero, one card per
idea, no overlapping/stacked badges. Motion (if any): slow, subtle (200–300ms
ease-out fades), never the ~0.45s punchy game-style entrances of `DESIGN.md`
— stillness reads as trustworthy here, not laggy.

## Functional-color contrast (WCAG AA)

All pairs computed against actual hex values (not visual estimate):

| Pair | Ratio | Target | Pass |
|---|---|---|---|
| `--edge-text` (#2b2e30) on `--edge-bg` (#fcfdfd) | 13.41:1 | 4.5:1 | ✅ |
| `--edge-text` (#2b2e30) on `--edge-surface` (#f8f9fa) | 12.97:1 | 4.5:1 | ✅ |
| `--edge-text-muted` (#5d6468) on `--edge-surface` (#f8f9fa) | 5.71:1 | 4.5:1 | ✅ |
| `--edge-accent-ink` (#ffffff) on `--edge-accent` (#366fd6) | 4.77:1 | 4.5:1 | ✅ |
| `--edge-accent-text` (#3a6a81) on `--edge-surface` (#f8f9fa) | 5.60:1 | 4.5:1 | ✅ |
| `--edge-gold` (#8a6c1f) on `--edge-surface` (#f8f9fa) | 4.69:1 | 4.5:1 | ✅ (the first-drafted gold `#a6842a` measured only 3.35:1 against `--edge-surface` — a real fail, caught here and darkened rather than accepted as "close enough") |
| `--edge-success` (#337437) on `--edge-surface` | ≥4.5:1 (generator-solved) | 4.5:1 | ✅ |
| `--edge-warning` (#76602f) on `--edge-surface` | ≥4.5:1 (generator-solved) | 4.5:1 | ✅ |
| `--edge-error` (#974843) on `--edge-surface` | ≥4.5:1 (generator-solved) | 4.5:1 | ✅ |

(`--edge-success`/`--edge-warning`/`--edge-error` are the palette generator's
`success-11`/`warning-11`/`error-11` steps, which the generator's own report
already solved to ≥4.5:1 against `neutral-2`/`accent-2` by construction — see
raw `palette.mjs --json` output for this seed.)

## EBK wordmark placement (brand-recognition exception)

- **Where:** a single small tag near the top of the hero, reading
  **"An EBK Partner"** — the `.lockup` mark (from EBK's `DESIGN.md`) at a
  reduced, native-proportion size (roughly 28–32px tall, well under the
  headline's visual weight), immediately followed by the tag text in
  `--edge-text-muted`. It appears exactly once on the page. It does not
  reappear in the footer or anywhere else — one credential mention, not a
  co-brand system.
- **Colors:** the `.lockup` keeps its **native EBK colors exactly** —
  `--text: #f3f6ff`, `--accent: #3ddc97` ring, no recoloring, no attempt to
  tint the wordmark toward the new blue palette.
- **Backing surface:** the wordmark sits on a small dark chip using EBK's own
  native background, `#0a0e1c` (not the new page's light `--edge-bg`) — a
  self-contained "island" so the mark is never asked to hold contrast against
  a background it wasn't designed for. The chip has soft rounded corners and
  modest padding (8–12px) so it reads as a badge, not a full-bleed dark
  section breaking the page's light register.
- **Contrast on that native backing** (recomputed here, not assumed):
  wordmark text `#f3f6ff` on `#0a0e1c` = **17.79:1**; accent ring `#3ddc97`
  on `#0a0e1c` = **10.88:1**. Both clear AA (4.5:1) and AAA (7:1) with wide
  margin — expected, since this is the exact pairing EBK's own locked
  `DESIGN.md` already ships live.
- **What it is not:** the wordmark's green does not set the page's accent.
  `--edge-accent` (blue `#366fd6`) remains the only color a CTA may use
  anywhere on the page, including inside the hero the wordmark sits in.

## Accent distinguishability from EBK's `--accent` (`#3ddc97`)

Computed in OKLCH (the same color space `palette.mjs` generates in), not
judged visually:

| | Hex | OKLCH L | OKLCH C | OKLCH Hue |
|---|---|---|---|---|
| EBK `--accent` | `#3ddc97` | 0.797 | 0.164 | **159.7°** |
| `/edgeable` `--edge-accent` | `#366fd6` | 0.560 | 0.170 | **261.1°** |

**Hue difference: 101.4°** — more than 3x the 30° minimum this phase requires.
The two accents sit in different color families entirely (green vs. blue),
not adjacent shades of the same hue, so no image-recognition or muscle-memory
confusion is possible between "EBK's answer-green" and "Edgeable's CTA-blue."

## Doctrine applied

- **design-dna**: grounded in two references — DraftKings/FanDuel account
  polish (bold, confident, high-production sportsbook chrome) and a generic
  fintech-onboarding register (calm, editorial, serif-led) — synthesized
  toward the calmer end since this page's job is trust before the click, not
  in-play excitement.
- **archetypes**: Sage/Ruler blend (see Mood, above) chosen over EBK's
  Hero/Jester game energy.
- **foundations**: single accent per frame preserved as a hard rule, carried
  over from `DESIGN.md`'s own discipline, just re-anchored to the new blue.
- **fonts**: serif display + humanist-sans body pairing, deliberately not
  reusing Anton/Archivo Black, to avoid importing EBK's game-scoreboard
  flavor into a trust surface.
- **color**: OKLCH-generated ramp (`palette.mjs`), WCAG contrast solved by
  construction for functional colors, hand-verified for the accent/gold pair
  used off the generator's default step.

## What this should never look like

EBK's dark navy/condensed-type register (that is `DESIGN.md`'s job, not this
page's). Neon, glassmorphism, drop-shadowed glossy buttons, more than one
accent competing for attention in a single frame, the wordmark recolored
toward blue, or the wordmark backed by anything other than its own native
`#0a0e1c` chip.
