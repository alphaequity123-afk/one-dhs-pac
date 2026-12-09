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

The same design concept is defined several times under different prefixes,
**with different values**:

- **navy** — `#003865`, `#17395d`, `#0b2a4a`, `#00263e`
- **line** (hairlines) — `#dfe6ee`, `#ddddd9`, `#aab7c3`, `#cdd7e2`,
  `#c9d6df`, `#cdd9e5`, `rgba(205,217,229,.9)`
- **muted** (secondary text) — `#4a4a46`, `#49586a`, `#4a5c6b`, `#43566a`,
  `#52697b`, `#5a6b7d`
- **ink** (body text) — `#101010`, `#183247`, `#193248`, `#172b3c`

`--navy` itself is declared twice with two different colours, so which one
applies depends on stylesheet load order rather than on any decision.

Eight competing prefixes carry these: bare, `--od-`, `--r-`, `--u-`,
`--s3-`, `--sheen-`, `--landing-`, `--warm-`.

None of these differences is large enough to notice deliberately. All of
them are large enough to register as *slightly off* when moving between
pages. That gap is the "doesn't feel premium" sensation, and it is not
fixable page by page.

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
