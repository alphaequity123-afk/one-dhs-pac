# What would put these applications far above the sites we surveyed

Written 2026-12-08, after measuring MCD, MDHR, OCDR, MMB and MDH against
One DHS and One DSD, and after an evening of design work on the practice
guide.

## Where we already stand above them

These are not aspirations; they were measured.

- **Depth of content.** None of the surveyed sites offers practice
  guidance, scenarios, planners or a glossary. They offer announcements
  and contact details.
- **Ask.** No surveyed site has anything comparable.
- **Two front doors from one corpus.** One codebase, one body of content,
  two audiences.
- **Accessible structure.** MDHR, MMB and OCDR have no `<main>` landmark
  at all. We do.

The gap is not knowledge or features. It is finish.

## What is actually holding the finish back

**1. The theme layer taxes every change.** 748 `!important` declarations
across 3,419 lines, several behind five and six dummy `:not(#id)`
selectors. Six separate changes this evening landed as silent no-ops:
valid CSS, no error, no visible effect. Until this is resolved, every
improvement costs an archaeology session, and some will be abandoned
rather than made. This is the single largest drag on quality.

**2. The editorial treatment exists on one page type.** The practice
guide is the reference implementation. The other reading pages still use
interface type at 16px.

**3. Mobile has barely been looked at.** One page checked at 375px, late,
after everything else had been judged at 1280px. Most staff will open
this on a phone.

**4. No accessibility audit has been run.** For an application about
disability services, this is both the clearest obligation and the
clearest opportunity: none of the surveyed sites would pass one.

**5. No performance budget.** Premium is partly a feeling about speed and
nothing here has been measured.

## The order I would take them in

1. **Mobile pass across the page archetypes.** Highest risk, least
   examined. Entry, Browse, Read, Do, Reference — one of each.
2. **Accessibility audit** against WCAG 2.2 AA, with the findings
   published in the application. Nobody else in this landscape can say
   that, and for this subject matter it is the strongest possible claim.
3. **Roll the editorial type to the remaining reading pages**, using the
   `.rise` hook now that all three 16px locks honour it.
4. **Design system stages 2 to 4**: cut 49 radii to four, retire the
   override-only stylesheets, and reduce `!important` where settling the
   token values has made it removable.
5. **Performance budget** and a measurement to hold it to.
6. **The typeface.** Google Sans Flex is a competent interface face. A
   proper text face would do more for elegance than any further layout
   work. This is a brand decision, not a CSS one.

## The honest caution

Everything above is finish work on a strong foundation. The temptation
will be to keep adding capability, because that is the enjoyable part and
this application is already good at it. The surveyed sites are not behind
because they lack features. They are behind because nobody attended to
how it reads. The advantage compounds in the opposite direction from
where it is tempting to spend.
