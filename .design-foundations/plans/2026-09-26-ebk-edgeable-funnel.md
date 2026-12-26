# Plan: EBK × Edgeable Partnership Funnel

## Context

**Problem:** Design the acquisition funnel that connects EBK (free trivia/pick-em game) to Edgeable (paid sports-picks subscription) via an "EBK" promo mechanic granting a new subscriber's first month free. This covers: a dedicated EBK-branded partnership landing page explaining the offer and linking to Edgeable signup with the promo pre-applied; CTA placements within existing EBK game screens (post-game/results); a lower-key textual cross-link variant for Deep Bag articles (research readers, different tone); and the receiving-end page spec on Edgeable's signup flow (promo field + "bonus applied" confirmation state).

**Constraints:**
- EBK's own in-game surface (Phase 4) must reuse the locked `DESIGN.md` tokens/type/wordmark as-is — no new DNA, no new palette there. Deep Bag's cross-link (Phase 5) instead reuses Deep Bag's own already-established report typography/CSS (a separate, pre-existing system). The one surface getting a genuinely new lock is `/edgeable` itself (Phase 3a/3b), since its job (financial trust) differs from both of those — see the Revision section below.
- Edgeable is **not** getting redesigned — only a minimal promo-field addition + confirmation state within its existing UI.
- No Stripe/automated checkout exists on Edgeable; subscriptions are manual/admin-approved (Cash App/Zelle). The promo mechanic must be designed to fit that reality: a code carried through signup, redeemed as a bonus once an admin approves the first payment — not a checkout-time discount. This plan does not design backend transaction logic, only the surfaces and the states they must communicate (e.g. "pending: bonus applies once your first payment is approved").
- Two distinct audiences need distinct tones: EBK game players (punchy, low-friction, in-the-moment) vs. Deep Bag readers (credibility-driven, low-key, earned rather than pushed).
- Planning/design only — no live push, no code, ends at a mock handoff.

**Success criteria:**
- A complete flow exists from each entry point (EBK post-game screen; Deep Bag article footer) through to Edgeable's confirmation state, with no missing states.
- The partnership landing page has a full page spec (hero, offer mechanics, credibility/trust tie-in, CTA, fine print/terms), styled to its own locked, page-scoped tokens (Phase 3a) rather than EBK's game tokens.
- Deep Bag's cross-link is specified as distinct in placement and copy register from the EBK-side push.
- Edgeable's receiving page spec (promo field + confirmation messaging) is scoped as an addition to existing UI, not a redesign.
- All done-when items use verifiable design vocabulary (contrast, token coverage, artifact presence, heuristic pass).

**Entry stage:** DESIGN.md is locked (EBK's shipped dark-scoreboard identity) — Design DNA/tokens/system phases are skipped for Phase 4 (EBK's own in-game surface), which reuses that identity as-is. Phase 5 governs itself by Deep Bag's own pre-existing report typography/CSS (a separate system from `DESIGN.md`, already established in that content pipeline); Phase 6 governs itself by Edgeable's own existing product UI (also separate, untouched). JOURNEY.md does not exist for this new funnel, so Discover runs in full. The `/edgeable` landing page (Phase 3a/3b) is the one exception needing a brand-new lock: it gets a fresh, page-scoped DNA rather than reusing `DESIGN.md`, per the post-mock revision below.

---

## Skeleton

1. **Funnel JTBD + IA** · Stage: Discover · Doctrine: `journey`
2. **Flows + page specs** · Stage: Discover · Doctrine: `journey`
3a. **Landing page Design DNA** (added on revision — replaces original Phase 3, rejected at mock checkpoint) · Stage: Design — DNA + tokens · Doctrine: `design-dna`, `archetypes`, `foundations`, `fonts`, `color`
3b. **EBK partnership landing page (recompose)** · Stage: Design compose · Doctrine: `content-design`, `usability`, `behavioral`, `deceptive-patterns`
4. **EBK in-game CTA touchpoints** (unchanged) · Stage: Design · Doctrine: `content-design`, `usability`, `behavioral`, `deceptive-patterns`
5. **Deep Bag cross-link** (unchanged) · Stage: Design · Doctrine: `content-design`
6. **Edgeable receiving flow** (unchanged) · Stage: Design · Doctrine: `content-design`, `usability`, `deceptive-patterns`

DAG: 1 → 2 → {3a→3b, 4, 5, 6}. Gate: JOURNEY.md page specs (Phase 2) before any of 3–6; Phase 3a's new locked token doc before Phase 3b composes against it (same DNA-before-compose gate as the root DESIGN.md, just scoped to this one page). Each Design phase governs itself by its own already-established system: Phase 4 by EBK's root `DESIGN.md` (unchanged), Phase 5 by Deep Bag's own pre-existing report CSS (unchanged), Phase 6 by Edgeable's own existing UI (unchanged) — only Phase 3a introduces a genuinely new token doc.

---

### Phase 1: Funnel JTBD + IA
**Stage:** Discover
**Model:** fable
**Doctrine:** journey
**Gate:** Standard

**Goal:** Define the job-to-be-done for each entry audience and the information architecture connecting every surface in the funnel.

**Scope:**
- IN: JTBD statements for (a) an EBK player who just finished a game/results screen, (b) a Deep Bag reader who just finished an article; the IA tree covering EBK site → partnership page → Edgeable signup → confirmation; naming/labeling of the promo mechanic (e.g. "EBK Bonus", the code itself, how it's surfaced in copy).
- OUT: Backend/transaction design (already researched separately — a `$0 promo_bonus` transaction mirroring `maybeApplyReferralBonus`); Edgeable's core brand identity; any EBK screen redesign beyond the CTA insertion point.

**Constraints:** The JTBD for the Deep Bag reader must reflect "I want to know if this source is credible enough to trust with money," not "I want a discount" — the mechanic is secondary to trust-transfer for that audience. The EBK player JTBD is closer to "I just proved I know this, is there a next step for that."

**Edge cases:** A user arrives at the landing page with no referral/promo context (direct link, e.g. shared organically) — IA must not assume they came from a specific CTA. A user who already has an Edgeable account clicks the CTA — IA must account for "already a subscriber" as a distinct terminal state, not just funnel everyone into signup.

**Produces:** JOURNEY.md — `## Job` and `## Journey + IA` sections.
**Depends on:** research doc / confirmed problem statement above | **Unlocks:** Phase 2

**Done when:**
- [ ] DW-1.1: JOURNEY.md contains a distinct JTBD statement for each of the two entry audiences (EBK player, Deep Bag reader).
- [ ] DW-1.2: The IA tree names every surface node (EBK CTA origin(s), landing page, Deep Bag cross-link origin, Edgeable signup, confirmation state, already-subscriber state) with no orphaned or unreachable node.
- [ ] DW-1.3: The "already a subscriber" and "no referral context" edge cases are each represented as an explicit IA node, not folded silently into the main path.

---

### Phase 2: Flows + page specs
**Stage:** Discover
**Model:** sonnet
**Doctrine:** journey
**Gate:** Standard

**Goal:** Turn the IA into concrete flows and a page spec for every surface the funnel touches.

**Scope:**
- IN: Step-by-step flow diagrams for both entry paths through to confirmation; page specs (sections, content blocks, states) for: EBK partnership landing page (with its route pinned, e.g. `/edgeable`, since Phases 4 and 5 link to it), the EBK in-game CTA insertion point, the Deep Bag article cross-link block, and the Edgeable signup page's promo addition + confirmation states.
- OUT: Visual styling/token application (Phases 3–6); actual copywriting beyond placeholder/structural text.

**Constraints:** Every page spec must declare its states explicitly where more than one exists (e.g. Edgeable's promo field: empty / valid code applied / invalid code / already redeemed). Flows must show the `?promo=EBK`-style query-param handoff from EBK's landing page to Edgeable's signup as an explicit step, since that's the only mechanism carrying intent between the two properties (no shared backend).

**Edge cases:** User's browser strips or a link loses the query param before reaching Edgeable signup — the flow must specify a fallback (manual code entry field, not a hard failure). Deep Bag reader clicks through mid-article (some readers may click before finishing) vs. at the end — spec should note the cross-link is placed at natural end-of-piece, not interstitial, to avoid interrupting the read.

**Produces:** JOURNEY.md — `## Flows` and `## Page specs` sections (page spec entry per surface, landing-page route pinned), plus a `### Canonical disclosure` subsection under `## Page specs` holding the single manual-approval-delay wording that Phases 3b and 6 must both quote verbatim (Phase 4's CTA card links out to the landing page rather than stating offer terms itself, so it is not bound by this wording).
**Depends on:** Phase 1 | **Unlocks:** Phases 3a, 4, 5, 6

**Done when:**
- [ ] DW-2.1: JOURNEY.md `## Page specs` contains a complete entry (sections + states) for each of the four surfaces, with the landing page's route pinned; the landing-page entry includes a "no referral context" state (direct/organic visit) and the Edgeable signup entry includes an "already a subscriber" state, closing the two IA nodes DW-1.3 requires.
- [ ] DW-2.2: The query-param handoff (EBK → Edgeable) appears as an explicit flow step with a specified fallback for the dropped-param case.
- [ ] DW-2.3: The Edgeable promo field's states (empty, valid, invalid, already-redeemed) are each named in its page spec.
- [ ] DW-2.4: A `### Canonical disclosure` subsection exists under `## Page specs` with the manual-approval wording stated exactly once, and both surfaces required to quote it (Phase 3b, Phase 6) are named there.

---

### Phase 3a: Landing page Design DNA
**Stage:** Design — DNA + tokens
**Model:** fable
**Doctrine:** design-dna, archetypes, foundations, fonts, color
**Gate:** Full

**Goal:** Lock a premium, trustworthy visual identity scoped to the `/edgeable` landing page — this page's job is to make a visitor comfortable handing over subscription money, which EBK's own trivia-game identity (dark scoreboard, heavy condensed type, single neon accent) does not communicate. **Revision note:** this phase replaces the original Phase 3, which reused `DESIGN.md` as-is and was rejected at the mock checkpoint (visual layout flat, wrong feel for a betting/finance product, not premium/trustworthy, tone off).

**Scope:**
- IN: A small, locked token set + type direction for this one page only — palette, type scale, mood/archetype — aimed at "financial product I'd trust," not "fun quiz game." A defined slot for the EBK `.lockup` wordmark to appear once, at its native size and colors, as a small brand-recognition mark (e.g. "An EBK Partner" tag), without that mark's green setting the page's dominant accent.
- OUT: Any change to EBK's root `DESIGN.md` (untouched, still governs every native EBK surface including Phase 4's in-game CTA); Edgeable's own product UI (Phase 6, still untouched).

**Constraints:** The EBK wordmark, where it appears, keeps its own native colors (green-ringed B) — it is a credibility stamp, not a palette source for the rest of the page. This page's new palette must still pass the same rigor as a root DNA lock (contrast, no more than one dominant accent) even though it's scoped to one surface rather than a whole product.

**Edge cases:** If the new palette's accent color is close in hue to EBK's `--accent` green, verify they're still clearly distinguishable side by side (the wordmark and the new page will appear near each other in the credibility tag) — avoid a muddy "same-but-slightly-off" green. The prior mock passed every stated done-when (contrast, tokens, single CTA, disclosure) yet was still rejected on feel — so this phase's own done-when set is not sufficient on its own; a rendered specimen must earn explicit user sign-off before the doc is marked locked (DW-3a.5).

**Produces:** `.design-foundations/design/edgeable-landing-DESIGN.md` — a locked, page-scoped token block (palette, type, mood) distinct from the root `DESIGN.md`, containing a `Status:` line (e.g. `Status: locked, signed off <date>`) recorded only after DW-3a.5's sign-off; plus `.design-foundations/design/edgeable-landing-specimen.html` — the rendered token/type specimen that sign-off is given against.
**Depends on:** Phase 2 (page spec, unchanged) | **Unlocks:** Phase 3b

**Done when:**
- [ ] DW-3a.1: `.design-foundations/design/edgeable-landing-DESIGN.md` exists with a locked token block (semantic aliases: background, surface, text, accent, functional colors) and a stated type scale.
- [ ] DW-3a.2: All text/background token pairs pass WCAG AA (≥4.5:1 body, ≥3:1 large) in both the palette's light and dark variants if both are defined.
- [ ] DW-3a.3: The doc explicitly states where and how the EBK wordmark appears (size, placement, native-color exception, and the background surface color it sits on within the new palette, since its native green-on-dark contrast may not hold against a lighter background) so Phase 3b has an unambiguous instruction, not a judgment call.
- [ ] DW-3a.4: The new accent color is confirmed distinguishable from EBK's `--accent` (`#3ddc97`) by either a hue difference of at least 30° or a ΔE2000 of at least 20 — not a subjective call.
- [ ] DW-3a.5: `.design-foundations/design/edgeable-landing-specimen.html` (colors + type scale applied to sample content, not just a swatch list) is shown to the user and explicitly signed off; only then does `edgeable-landing-DESIGN.md` get its `Status: locked, signed off <date>` line — since the prior mock passed every measurable done-when yet was still rejected on feel, passing 3a.1–3a.4 alone does not constitute "locked."

---

### Phase 3b: EBK partnership landing page (recompose)
**Stage:** Design compose
**Model:** fable
**Doctrine:** content-design, usability, behavioral, deceptive-patterns
**Gate:** Standard

**Goal:** Recompose the `/edgeable` landing page using Phase 3a's new locked tokens instead of EBK's root `DESIGN.md` — same content scope as the original Phase 3 (hero, offer mechanics, credibility block, CTA, disclosure), restyled for trust rather than game-flavor.

**Scope:**
- IN: Hero (EBK wordmark appearing once per Phase 3a's DW-3a.3 spec, paired with Edgeable's name in the new palette; headline copy reworked for a more premium/financial tone, not the game-toned copy from the rejected mock), offer mechanics block, credibility/trust block, primary CTA (deep-links to Edgeable signup with `?promo=EBK`), a secondary "Already a subscriber?" link, and fine print quoting Phase 2's `### Canonical disclosure` wording verbatim (unchanged from the original plan — this is a factual disclosure, not a brand element).
- OUT: Edgeable's own signup page (Phase 6, untouched); any deviation from Phase 3a's locked tokens (no new hex values invented at compose time).

**Constraints:** Zero em dashes anywhere in copy (this was the mock-review blocker on the prior attempt — verify explicitly before calling this done, not just in passing). Single accent per frame using Phase 3a's new accent, not EBK's green, except for the wordmark exception Phase 3a defines.

**Edge cases:** `deceptive-patterns`: disclosure must sit above the fold or adjacent to the CTA, not only in buried fine print. `behavioral`: CTA legitimately clear and singular, not a dark pattern.

**Produces:** `mocks/edgeable-landing.html` — a rendered mock styled to Phase 3a's tokens (replaces the rejected v1 mock at the same path).
**Depends on:** Phase 3a (locked tokens) + Phase 2 (page spec, disclosure wording) | **Unlocks:** mock re-review

**Done when:**
- [ ] DW-3b.1: A WCAG contrast pair check on the mock's actual hex values confirms every text/background pair passes AA (≥4.5:1 body, ≥3:1 large).
- [ ] DW-3b.2: A token-coverage pass over the mock's CSS confirms every color resolves to a Phase 3a token, with the sole documented exception of the EBK wordmark's native colors — no other hard-coded hex values.
- [ ] DW-3b.3: A literal scan of the mock's rendered text (including the `<title>` tag) confirms zero em dash characters anywhere.
- [ ] DW-3b.4: design-review-agent cross-pillar synthesis on the mock returns no Critical findings on the `deceptive-patterns` audit (disclosure matches Phase 2's canonical wording exactly, placed above the fold or adjacent to the CTA) nor on visual-identity fit (the page must read as premium/financial, not game-flavored — an explicit heuristic check, not just contrast/tokens); Major findings resolved or explicitly accepted.
- [ ] DW-3b.5: At most one accent-colored CTA is present on the page (the "Already a subscriber?" link is muted-styled and does not count against this).

---

### Phase 4: EBK in-game CTA touchpoints
**Stage:** Design
**Model:** sonnet
**Doctrine:** content-design, usability, behavioral, deceptive-patterns
**Gate:** Standard

**Goal:** Specify where and how the partnership CTA is inserted into the EBK in-game CTA insertion point (Phase 2's page spec — primarily post-game/results) without disrupting the core game experience.

**Scope:**
- IN: Placement spec for the CTA card (a single card/banner below the score reveal, using existing panel tokens `--panel-1`/`--panel-2`); copy register (punchy, ties to the just-completed game); link target (Phase 2's pinned landing-page route, not directly to Edgeable).
- OUT: Any EBK screen beyond the in-game CTA insertion point unless Phase 2's page specs include it (Phase 1's IA can motivate a screen, but only a Phase 2 page spec actually authorizes designing it).

**Constraints:** Must not compete with the game's own result-reveal accent usage — restrained treatment (`--panel-1` surface, `--muted` support copy, accent reserved for the card's own button only).

**Edge cases:** `deceptive-patterns` + copy: a losing/low-score result — copy must not read as mocking or only make sense after a win. Repeat visitors — note whether the card should suppress after N views to avoid banner fatigue (dismissal-state logic itself is a build concern, not this plan's).

**Produces:** `.design-foundations/specs/ingame-cta.md` (spec, referencing rather than editing Phase 2's page spec) plus `mocks/ingame-cta.html` (the card composited into the results screen).
**Depends on:** Phase 2 + locked DESIGN.md | **Unlocks:** mock/build

**Done when:**
- [ ] DW-4.1: A token-coverage pass over the mock's CSS confirms no new tokens were introduced beyond what `DESIGN.md` defines.
- [ ] DW-4.2: Copy register is written to work regardless of win/loss outcome (a win-case and loss-case copy example both present in the spec).
- [ ] DW-4.3: design-review-agent heuristic pass on the rendered mock returns no Critical findings on visual competition with the existing result-reveal accent usage, nor on the `deceptive-patterns` audit of the loss-case copy.
- [ ] DW-4.4: A WCAG contrast pair check on the mock's actual hex values confirms all text/background pairs pass AA (≥4.5:1 body, ≥3:1 large), including the card's button (`--accent-ink` on `--accent`) and its `--muted`-on-`--panel-1` support copy.

---

### Phase 5: Deep Bag cross-link
**Stage:** Design
**Model:** sonnet
**Doctrine:** content-design
**Gate:** Minimal

**Goal:** Specify a low-key, credibility-driven cross-link at the end of Deep Bag articles, distinct in tone and visual weight from the EBK-side push.

**Scope:**
- IN: Placement (end-of-article, after the existing "How sure are we"/closing section, not interstitial); copy register (editorial, understated — "the same rigor informs Edgeable's daily card" rather than an offer-forward pitch); whether the promo code appears here at all (recommendation: yes, but minimized — a single link/line, not a styled banner).
- OUT: Any styling that makes this read as an ad unit; the offer-mechanics detail (that lives on the landing page, this just links to it).

**Constraints:** Must NOT reuse the Phase 3b/4 CTA-card visual treatment — this should look like a footnote/colophon-style mention consistent with Deep Bag's own editorial register (IBM Plex Sans/Mono, muted tones per the report's existing CSS), not an EBK-brand-green call-to-action (nor Phase 3b's new page-scoped accent).

**Edge cases:** A reader who is highly skeptical (the Deep Bag audience skews analytical/adversarial per the article-review process already run) — copy must not overclaim; it should link to the landing page (which carries the honest fine print) rather than making promises inline.

**Produces:** `.design-foundations/specs/deepbag-crosslink.md` (placement + example copy), referencing rather than editing Phase 2's Deep Bag article cross-link block entry.
**Depends on:** Phase 2 | **Unlocks:** mock/build

**Done when:**
- [ ] DW-5.1: A copy scan of the spec's example text confirms none of these banned hooks appear: "free", "first month", "bonus", "save", "$", "%", or any dollar/percentage figure — offer terms live only on the landing page. A bare mention of the EBK code, or the word "Edgeable" itself as link text, is allowed.
- [ ] DW-5.2: The visual treatment specified uses Deep Bag's existing report typography/tokens, not EBK's `DESIGN.md` accent-green CTA styling.
- [ ] DW-5.3: A WCAG contrast pair check on the specified muted-tone text/background hex values (per Deep Bag's existing report CSS) confirms AA (≥4.5:1 body, ≥3:1 large).

---

### Phase 6: Edgeable receiving flow
**Stage:** Design
**Model:** sonnet
**Doctrine:** content-design, usability, deceptive-patterns
**Gate:** Full

**Goal:** Specify the minimal addition to Edgeable's existing signup page (promo field) and the confirmation states communicating the bonus, without redesigning Edgeable.

**Scope:**
- IN: A promo-code field on `Signup.jsx` (prefillable via `?promo=EBK`, mirroring the existing `?ref=CODE` pattern already in the codebase); state specs for the field's four states (empty / valid / invalid / already-redeemed); plus the page-level already-a-subscriber state DW-2.1 defines on this surface (the promo field itself can't detect an existing account before submit — this state surfaces from Firebase's `email-already-in-use` error on submit and should redirect toward login, not be a field state); a post-signup or dashboard-level message that quotes Phase 2's `### Canonical disclosure` wording verbatim, consistent with DW-2.4 rather than independently worded.
- OUT: Any change to Edgeable's core visual identity, its Upgrade/payment pages, or its approval-modal admin UI (a future implementation concern, not a design surface here).

**Constraints:** Must fit within Edgeable's existing component/visual language (not EBK's tokens) — describe the addition structurally (field position, state copy), no new colors/type.

**Edge cases:** User enters an already-redeemed or invalid code — must not block signup outright (signup should still succeed; the bonus simply doesn't apply), distinct from the existing referral-code behavior where an invalid code blocks signup per prior research — flag as an intentional behavioral difference to confirm before build.

**Produces:** `.design-foundations/specs/edgeable-receiving.md` — a standalone page spec for the signup-surface addition (field + states + confirmation messaging), referencing rather than editing Phase 2's entry. This is a spec-level artifact, not a rendered mock (Edgeable's own UI isn't being composed here).
**Depends on:** Phase 2 | **Unlocks:** mock/build

**Done when:**
- [ ] DW-6.1: All four field states (empty, valid, invalid, already-redeemed) plus the page-level already-a-subscriber state (surfaced via the `email-already-in-use` submit error, not the promo field) have specified copy.
- [ ] DW-6.2: The confirmation messaging matches Phase 2's canonical manual-approval disclosure wording verbatim (no implication of instant application, no independently-worded variant).
- [ ] DW-6.3: The spec flags, as an explicit open decision, whether an invalid/already-redeemed promo code should block signup (matching referral-code behavior) or allow signup without the bonus (recommended) — not silently decided either way.
- [ ] DW-6.4: design-review-agent heuristic pass on the written spec (text-level review; no mock exists for this surface) returns no Critical findings on the `deceptive-patterns` audit — bonus timing must be disclosed at the point a subscriber would reasonably expect it, not deferred to fine print only they'd have to seek out.

---

## Verification plan

- DW-1.1–1.3, DW-2.1–2.4: reviewed for artifact completeness once JOURNEY.md is written (no orphaned IA nodes — including the no-referral-context and already-a-subscriber states closed by DW-2.1/DW-6.1 — all page-spec states named, landing-page route pinned, canonical disclosure subsection present exactly once).
- DW-3a.2, DW-3b.1, DW-4.4, DW-5.3: a WCAG contrast pair check on the actual hex values used in each surface's mock/spec/doc (body ≥4.5:1, large ≥3:1).
- DW-3a.1, DW-3a.3: artifact-completeness check on `.design-foundations/design/edgeable-landing-DESIGN.md` (token block, wordmark-placement instruction including its backing surface, both present).
- DW-3a.4: a computed check confirming the new accent differs from EBK's `--accent` (`#3ddc97`) by ≥30° hue in LCh color space, or ΔE2000 ≥20 — not a visual side-by-side call.
- DW-3a.5: artifact-presence check that `edgeable-landing-specimen.html` exists and renders, plus confirmation that `edgeable-landing-DESIGN.md`'s `Status:` line reads "locked" only after that sign-off was actually given (not marked locked by default).
- DW-3b.2, DW-4.1: a token-coverage pass over each mock's CSS (Phase 3b checked against Phase 3a's tokens, not the root `DESIGN.md`).
- DW-3b.3: a literal em-dash character scan of the rendered mock's text and `<title>` tag.
- DW-3b.4, DW-4.3: design-review-agent cross-pillar pass on each phase's rendered mock (`.html`) — Phase 3b's pass additionally judges visual-identity fit (premium/financial vs. game-flavored), not just contrast/tokens.
- DW-6.4: design-review-agent pass on Phase 6's written spec (no mock exists for this surface — Edgeable's UI isn't composed here).
- DW-3b.5: manual visual-spec check (at most one accent-colored CTA on the page).
- DW-4.2: copy spec includes both a win-case and loss-case example — checked for presence of both.
- DW-5.1: a copy scan of the spec's example text against the banned-word list ("free", "first month", "bonus", "save", "$", "%", figures).
- DW-6.1–6.3: state-table completeness check (five states for DW-6.1); DW-6.3 is a flagged decision, not a pass/fail — must be present as an explicit note, not resolved silently.
- **Cross-phase consistency check:** Phases 3b and 6 both quote Phase 2's canonical manual-approval disclosure wording verbatim — a direct text-match check, not independent review, since divergence here is the exact bug Phase 2's DW-2.4 exists to prevent.
- **Dirty cases covered:** missing JOURNEY.md before Design (gate violation — would flag wireframe mode); a Design phase introducing a new hex/token not in its governing token doc (token-coverage failure — this now applies to Phase 3b against Phase 3a's doc, not the root `DESIGN.md`); the deceptive-patterns audit finding buried fine print (Critical finding on Phase 3b or 6); a Design phase attempting to edit JOURNEY.md's Phase-2-authored page specs directly instead of producing its own referencing artifact (structural violation); Phase 3b composing before Phase 3a's token doc is locked (DNA-before-compose gate inversion, scoped to this one page).

## Assumptions
- "First month free" is the confirmed bonus mechanic (per the user's stated goal); Phase 3b's fine print should still state it plainly since this plan doesn't re-confirm the exact bonus unit.
- The EBK post-game/results screen is the primary in-game CTA surface; other EBK screens (home, leaderboard) are out of scope unless Phase 2's page specs include them.
- Edgeable's referral-code "invalid code blocks signup" behavior is treated as a pattern to potentially diverge from (Phase 6), not copy exactly — flagged rather than silently resolved.

## Decision Log
- Doctrine load, updated after review: Phases 3 and 4 both now carry the full `content-design`, `usability`, `behavioral`, `deceptive-patterns` set (Phase 4 gained `deceptive-patterns` when loss-case copy was identified as its own manipulation risk); Phase 6 carries three (`content-design`, `usability`, `deceptive-patterns`) since its risk is entirely in the disclosure/state-copy, not a visual composition. Deep Bag's cross-link (Phase 5) deliberately carries only `content-design` — it's the one surface where adding persuasion or ethics doctrine would work against its purpose, since overclaiming there undermines the credibility it's supposed to lend.
- JOURNEY.md is created at the repo root, alongside the existing `DESIGN.md` (`C:\Users\panky\nfl-higher-lower\JOURNEY.md`).

## Revision (post-mock)
- The original Phase 3 (compose directly against root `DESIGN.md`) was built and mock-reviewed. The mock passed its stated done-when items (contrast, tokens, single CTA, disclosure prominence) but was rejected by the user on direction: reusing EBK's trivia-game tokens for a page whose job is to build trust in a paid subscription read as flat, wrong-feel, unpremium, and off-tone.
- Root cause: Phase 3's original constraint ("reuse DESIGN.md as-is, no new DNA") was itself the defect — a page with a fundamentally different job (financial trust vs. game engagement) was forced into a visual language built for the other job.
- Fix: Phase 3 is replaced with Phase 3a (a new, page-scoped Design DNA lock — premium/trust-oriented, distinct from root `DESIGN.md`) followed by Phase 3b (recompose against those new tokens). EBK's root `DESIGN.md` is explicitly NOT changed — Phase 4 (in-game CTA, a native EBK surface) still uses it untouched. The EBK wordmark still appears on the new page, at native color, as a scoped brand-recognition exception (Phase 3a's DW-3a.3) — this preserves the credibility tie-in without the new page inheriting the game's whole visual system.
- A concrete bug from the rejected mock (three em dashes in copy, caught at mock-review) is carried forward as an explicit done-when (DW-3b.3) rather than assumed fixed, since the same writer/process produces the new copy.
- Phases 3(a/b), 4, 5, and 6 run in parallel at the top level (not sequential) since all depend only on Phase 2's artifacts — page specs *and* the canonical manual-approval disclosure wording (DW-2.4, added on review so Phases 3b and 6 quote one shared source instead of each inventing their own, which had created a hidden dependency in the first draft) — plus pre-existing, separate design systems (EBK's locked DESIGN.md for Phases 4/5; Edgeable's untouched existing UI for Phase 6). **Updated on the post-mock revision:** within the Phase 3 branch specifically, 3a → 3b is now sequential (3b composes against 3a's locked tokens) — this does not reintroduce a cross-branch dependency, since 3a/3b together still depend only on Phase 2 and feed nothing into 4, 5, or 6.
- On review, Phases 4–6 were changed from "edit JOURNEY.md's page specs" to "produce a standalone spec/mock that references JOURNEY.md" — Phase 2 alone owns and completes the page specs (per its own DW-2.1 gate); three parallel phases writing into the same document was both a race condition and a gate violation (specs wouldn't actually be complete at the Phase 2 gate if later phases still added to them).
- Phases 3 and 4 were changed to each produce a rendered mock directly (permitted since a governing token doc is locked — root `DESIGN.md` for Phase 4; Phase 3a's own new doc for what is now Phase 3b) rather than only a styled spec, because their done-when items required a design-review-agent pass "on the rendered mock" — that mock has to come from somewhere before the handoff to `/mock`, and these are the two phases with a real visual composition to render. Phase 6 stays spec-level only (no Edgeable UI is being composed here, so there's nothing to render); its DW-6.4 review runs on the written spec text instead.
- On the second review pass: added `deceptive-patterns` to Phase 4 (loss-case copy is itself a manipulation risk) and to Phase 6 (already flagged, confirmed present in both the skeleton and the phase body — the skeleton had drifted out of sync and was corrected); gave every Phase 3–6 artifact an explicit file path so a resume can tell whether it exists; fixed lingering "Phase 3's fine print" language in Phase 6 to point at DW-2.4/the canonical disclosure subsection instead; and reworded all `palette.mjs`-based contrast checks to "a WCAG contrast pair check on the actual hex values," since `palette.mjs` generates palettes rather than auditing existing pairs.
- On the third review pass: closed the two orphaned IA states from DW-1.3 (no-referral-context now lands in Phase 2's landing-page spec; already-a-subscriber is now a named state in both Phase 2's Edgeable entry and Phase 6's DW-6.1, plus a secondary link in Phase 3) — kept Phase 6's Gate at Full rather than dropping to Standard specifically because it's the one surface where getting the already-a-subscriber and already-redeemed states wrong risks a live paid product silently double-charging or double-crediting someone, which outweighs it being a single-document phase; fixed the Phase 4 OUT clause so it gates on Phase 2's page specs (the actual authorizing artifact) rather than Phase 1's IA; corrected mock paths to `mocks/*.html` (matching the prototype/mock/build convention) instead of `.design-foundations/mocks/`; and replaced DW-5.1's vague "offer-forward phrases" with an explicit banned-word list.
