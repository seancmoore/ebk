# Design Review: EBK x Edgeable Funnel Mocks (landing + in-game CTA)

## Rendered Evidence (Step 0)
- Screenshot 1: C:\Users\panky\AppData\Local\Temp\claude-chrome-screenshots-sNd5E1\screenshot-1790448574033-0.jpg (landing, "/edgeable")
- Screenshot 2: C:\Users\panky\AppData\Local\Temp\claude-chrome-screenshots-sNd5E1\screenshot-1790448589634-1.jpg (in-game CTA composited onto results screen)
- Surface: two full-fidelity HTML mocks, rendered pixels reviewed directly from screenshots plus source read for exact copy/tokens.

## Assessment B — Deterministic Detector
- Command: `node scripts/detect.mjs mocks/edgeable-landing.html mocks/ingame-cta.html > .design-foundations/build/detect.json`
- Exit: 0 (ran)
- Findings: 5 total — `hero-eyebrow-chip` (1), `purple-triplet` (2), `overused-font` (2)
- Opened only after Assessment A findings were frozen: YES

## Triage
- Baseline (always-on): visual (design-dna/checklists) + usability
- Dispatched: `content-design` (real headline/CTA/fine-print copy present), `behavioral` + `deceptive-patterns` check (this is a signup/offer funnel surface)
- Not applicable: `data-viz` (no charts/tables), `journey` (single-screen mocks, not a multi-step sequence rendered here)

## Cross-Pillar Findings (ONE ranked report)

| Severity | Pillar | Problem | Principle | Fix |
|----------|--------|---------|-----------|-----|
| Critical | content-design | Em dashes appear in visible rendered copy: landing headline "EBK players get their first month on Edgeable — free." (line 91, visible in screenshot), offer-box body "...manually approved — subscriptions on Edgeable are reviewed by hand..." (line 99, visible in screenshot), and the fine-print under the CTA "...manually approved — usually within a day." (line 110, visible in screenshot) | House style rule: no em dashes anywhere in text content (explicit project requirement) | Rewrite each as two sentences or use a comma/period: e.g. "EBK players get their first month on Edgeable, free." and "Your bonus applies once your first payment is manually approved. Subscriptions on Edgeable are reviewed by hand, not auto-billed." |
| Minor | visual/detector | `<title>` tag "EBK x Edgeable — mock" contains an em dash (line 6, edgeable-landing.html) | Same house style rule — applies to all text content, including non-visible document text | Rename to "EBK x Edgeable mock" |
| Minor | visual (register-justified) | Detector `purple-triplet` hit: `--pop:#a855f7` defined in the `:root` token block on both files (line 14) | ai-tells.md: AI-default purple-accent smell | The token is DESIGN.md's own locked `--pop` ("rare accents only") and is not actually applied to any visible element in either rendered screenshot — declared but unused. Register-justified by the project's own token file; downgraded from the detector's shipped "high" severity. No fix required unless the unused variable should be pruned for cleanliness. |
| Minor | typography (register-justified) | Detector `overused-font` hit: Inter as primary face (line 19, both files) | ai-tells.md: overused default AI typography smell | DESIGN.md explicitly locks Inter for body copy ("everything else"). Register-justified; no fix required. |
| Minor | visual (register-justified) | Detector `hero-eyebrow-chip` hit: "Prove it." eyebrow above the H1 | ai-tells.md: generic eyebrow-label-above-headline pattern | This is the locked EBK wordmark tagline per DESIGN.md ("Tagline is 'Prove it.'"), not a generic AI insert. Register-justified; no fix required. |

## Requirement Fulfillment

### DW-MOCK.1
PREMISE:  each mock renders a viewable surface for its named page.
EVIDENCE: Screenshot 1 shows a complete rendered landing page (wordmark, hero, offer card, credibility card, CTA button, fine print, secondary link). Screenshot 2 shows a complete rendered results screen with the inserted CTA card ("Think you know sports better than the pros?" + "See how" button).
VERDICT:  PASS

### DW-MOCK.2
PREMISE:  text/interactive contrast and applied tokens hold on the rendered pixels (styled fidelity).
EVIDENCE: Both screenshots show `--text`/`--muted` copy legible against `--bg`/`--panel-1` dark-navy surfaces; the primary CTA button renders `--accent-ink` (#06251a) text on `--accent` (#3ddc97) fill on both pages, a high-contrast pairing; accent green is used consistently for the DESIGN.md-specified purposes (answers/figures/CTA), matching the locked token table.
VERDICT:  PASS

### DW-MOCK.3 (house style: no em dashes)
PREMISE:  no em dashes (—) anywhere in text content, applying to all copy on this site.
EVIDENCE: Landing page renders three em dashes visible in the actual pixels — the H1 ("Edgeable — free."), the offer-box body copy, and the fine-print line under the CTA button (all confirmed present in screenshot 1's text). A fourth em dash exists in the non-visible `<title>` tag. The in-game CTA mock has no em dashes.
VERDICT:  FAIL

### DW-MOCK.4 (at most one accent-colored primary CTA button per page)
PREMISE:  at most one accent-colored primary call-to-action button per page.
EVIDENCE: Landing page has exactly one button-styled element, `.cta-primary` ("Claim your free month"), accent-filled; the secondary link ("Already a subscriber? Log in") uses `--muted` with an underline, not accent color or button styling. The accent-colored headline word and "First month free" figure are inline text, not buttons. In-game CTA card has exactly one button, `.btn` ("See how"), accent-filled; no other button-styled element on that surface.
VERDICT:  PASS

### DW-MOCK.5 (offer delay/condition not buried)
PREMISE:  any disclosure of a delay/condition on an offer must not be buried — it should appear near the primary CTA, not only in tiny fine print far from it.
EVIDENCE: The manual-approval condition is stated twice on the landing page: once in the normal-size offer-box body copy (line 99, `.offer p`, same visual weight as the rest of the offer description) and again immediately below the CTA button itself (line 110, `.fine-print`, directly adjacent — not isolated in a distant footer). Both placements are visible in screenshot 1.
VERDICT:  PASS

**All requirements met:** NO

## Notes (non-blocking)
- The headline's em dash reads as an odd mid-sentence break ("EDGEABLE — FREE.") independent of the house-style violation; rewriting it as two short sentences would also read more naturally.
- Detector's three remaining hits (`purple-triplet`, `overused-font`, `hero-eyebrow-chip`) are all resolved to register-justified per the project's own locked DESIGN.md tokens/tagline — flagged for completeness, not blocking.

## Issues (if FAIL)
1. Em dashes present in visible rendered copy on the landing page (headline, offer-box body, fine print) and in the `<title>` tag — Critical / content-design / house style rule (no em dashes) / Rewrite the three-plus instances using periods or commas.

**Verdict: FAIL — em dashes present in rendered landing-page copy violate the project's explicit house style requirement (no em dashes anywhere in text content).**
