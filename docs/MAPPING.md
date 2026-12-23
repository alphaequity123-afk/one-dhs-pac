# The mapping layer: the equity chain, programs and decision routing

This is where the program's business and program logic lives: who the work is for (eleven job families, the DHS areas), the programs and services they work in, and where in the DHS Equity Analysis Toolkit a decision might begin. Everything here is static data that pages and Ask read. Nothing here writes, records a person or decides which review a decision needs.

Tone (owner, 2026-12-21): the application is voluntary. The Equity Policy, the Toolkit and the ecosystem are its foundation and are offered as a help, never as a command. A starting point is a suggestion: "a starting point many teams use".

## Where each piece lives

| Piece | File | Shown on |
|---|---|---|
| The equity chain and the DHS equity ecosystem, in the owner's words | `data/equity-toolkit/ecosystem.json`, read by `lib/equity-toolkit/ecosystem.ts` | `/learn/equity-toolkit/goals` ("Where these goals sit", closed; one "connects to" line per goal card) and `/program-introduction` ("Where this program sits", closed, outside the narrated segments) through `components/equity-toolkit/ecosystem-chain.tsx` |
| DHS programs and services by area | `data/workforce/programs-services.json`, read by `lib/workforce/programs.ts` | The program list in "Start from a decision"; Ask's program matching |
| Routing: 14 decision kinds × 11 job families | `data/equity-toolkit/routing.json`, read by `lib/equity-toolkit/routing.ts` (`resolveStart`) | "Start from a decision" on `/work` |
| Resource titles for the routing links | `data/equity-toolkit/routing-titles.json`, rebuilt by `node scripts/equity-toolkit/routing-titles.mjs` after `npm run kb:build` | The result card's "Read beside it" |
| Start from a decision | `components/equity-toolkit/starting-point.tsx` (Your work), `lib/essentials/start-decision.ts` (One DSD compact page, the form only), words in `lib/equity-toolkit/start-decision-copy.ts` | `/work#start-decision` |
| The player's link and track | `app/learn/equity-toolkit/route.ts` | "Find your starting point" in the player's navigation; `?track=full` or `?track=scan` opens the analysis tool in that mode. One DSD's course is edited in `data/courses/` (docs/COURSE-FORMAT.md). One DHS's player files are in `public-dhs/equity-toolkit-player/` and are not edited. |
| Ask's routing signal | `lib/ask/routing-context.ts`, added to `answerInput` in `lib/ask/ask.ts` | Ask, as tentative context beside the passages, only when a question names a program or a kind of decision |

## The equity chain

The order is the owner's (AGENTS.md): DHS Equity Policy → DHS Equity Analysis Toolkit → National CLAS Standards → DHS equity ecosystem goals → ADSA's six implementation goals → Disability Services Division. Links from the ecosystem goals to the ADSA goals and DSD parts are all `basis: "inferred"` in the data: the owner's deck does not mention ADSA or DSD. Wherever they are shown they carry "suggested connection". The eight parts of the DSD DEIA program show on One DSD only.

## How "Start from a decision" works

A plain GET form (decision kind, job family; program and the full-analysis question in a closed "more detail" disclosure). The result card is rendered on the server from the address, so it works without JavaScript and can be shared as a link, for example `/work?decision=contracts-grants&program=homeless-grants#start-decision`. Nothing personal goes in the address. The section reads only static data, so it shows even when the database is not configured.

On One DSD, a bare `/work` is the compact page (`lib/essentials/render.ts`), which carries the form only; submitting it opens the full `/work` page with the result.

`resolveStart` follows ROUTING.md: the cell for family × decision kind (or the decision kind's own defaults with no family); the full analysis when the person says a full-analysis condition fits; the preparation lesson before a full analysis; at most three program resources first, then the cell's, without duplicates, at most five; the ADSA goals and ecosystem outcomes as suggested connections.

## Updating

- **A program:** edit `data/workforce/programs-services.json`, then run `node scripts/equity-toolkit/routing-titles.mjs` if you added a resource. Only link a source page that loads.
- **A cell:** the cells are generated from `decisionKinds`, `families` and a few family overrides (ROUTING.md). Change those and regenerate rather than editing one cell by hand.
- **Wording:** the owner's words in `ecosystem.json` are shown as written. Page wording is in `lib/equity-toolkit/start-decision-copy.ts` and the components above.

## How the tests check it

- `tests/equity-ecosystem-data.test.tsx`: chain order, four ecosystem goals, every inferred link labelled, ruled-out words absent, the program introduction's chain outside the narration.
- `tests/programs-services.test.ts`: areas, ids, sources, the core HCBS set, programs that left DHS kept out.
- `tests/equity-routing.test.ts`: 154 cells, steps and lessons matching the player, every resource known and titled, every link of every cell resolving to a route here, the ROUTING.md examples.
- `tests/work-start-decision.test.tsx`: the form and result without a database or JavaScript, fallbacks, the compact page form, the player's link and `?track=`.
- `tests/ask-routing-context.test.ts`: tentative wording, nothing for unrelated questions, Tribal deference kept.

## Not built yet

The "Programs and services in this area" disclosure on the area pages, the generated ecosystem library record for Ask, and the `/program/model` link (that page is served by the division program until its port) are described in the design and left for later.
