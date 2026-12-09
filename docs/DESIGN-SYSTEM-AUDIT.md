# Design system audit

Measured 2026-12-08 against this repository, both front doors.

## What is actually there

| | Count |
|---|---|
| CSS files | 38 |
| Total lines | 3,419 |
| `!important` declarations | **748** |
| Distinct hex colours | **334** |
| Distinct `border-radius` values | **49** |
| Hex literals vs `var()` uses | 1,276 vs 581 |

`recovered-theme.css` is 1,021 lines with 486 `!important` — a marker on
roughly half its lines. `ask-chat.css` (52 lines, 62 markers) and
`ask-voice.css` (57 lines, 40 markers) are override-only files: they exist
to beat another stylesheet rather than to describe anything.

## The finding that matters

The same design concept appears under several prefixes. Checking where each
is actually defined refines the picture:

- `recovered-theme.css` already aliases the bare family and the `--u-`
  family to `--r-*` at `:root`, and it loads after both. That consolidation
  was largely done.
- The remaining off-values — `--navy: #17395d`, `--ink: #193248` — are
  **scoped local overrides** inside single component modules, not global
  collisions. They apply only within those components.
- What was genuinely fragmented is the literals: **1,276 hex values written
  directly into rules**, never touching a token. 156 of them spelled out a
  colour the canonical set already names, `#003865` alone 140 times.

So the drift risk was not competing definitions. It was that most of the
application never referred to the token set at all, leaving every future
edit free to invent a near-miss value.

## Stage 1 — done 2026-12-08

Replaced all 156 canonical-value literals with their tokens across 32 files
(`#003865` → `var(--r-navy)`, and the same for ink, muted, green and
green-text), and pointed `--landing-navy` at `--r-navy`.

Verified by computed-style signature: every element's colour, background,
border and outline on `/`, `/learn`, `/practice/disability` and a practice
guide, hashed before and after. All four signatures matched exactly, so the
rendered result is unchanged and the change is structural only.

## Staged plan

Each stage stands alone and is independently reversible.

**1 — One canonical token set.** Pick one value per concept (most-used
wins: navy `#003865`, the green edge `#b5c9a6`, the accent green
`#78be20`). Define them once. Alias every old name to the new one
(`--r-navy: var(--navy)`) so nothing breaks on the way. Visible change:
pages that were using an off-value shift to the canonical one.

**2 — Cut the scales.** 49 radii down to four (0, 6px, 10px, 999px); the
hairline palette down to two (grey-blue, green). Mechanical once stage 1
lands.

**3 — Apply the section rules.** Green top edge for reading sections, a
surface only for things a person does, export at the end, prose at a 40rem
measure. The practice guide is the reference implementation.

**4 — Retire the override files.** With tokens settled, `ask-chat.css`,
`ask-voice.css` and `discovery.css` lose most of their reason to exist.
Attempt `!important` reduction only here, and only last.

## Why this order

Stage 4 is the tempting place to start and the wrong one. The `!important`
markers are a symptom: they were added because two stylesheets disagreed
about the same value. Settle the values first and most of the markers
become removable rather than load-bearing.
