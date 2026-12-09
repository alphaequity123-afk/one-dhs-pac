# Where self-directed and applied practice could be built next

Read from the code and the program's own database on 2026-12-09. No paid service was called.

The short version: **the engines for applied practice are built and under-used.** Three branching
simulations carry 33 versions between them. Fourteen practice guides share one small, flat data type.
A conversation planner, an analysis toolkit, team kits and a leadership practice set all exist. What
is missing is not machinery. It is practice attached to the four fifths of the catalog that can only
be read.

## 1. What applied practice exists today

| What it is | How much | Where it lives |
|---|---|---|
| Branching simulations | **33** — 3 topics × 11 job-family versions, 4–6 decisions each | `components/branching-simulation.tsx`, `data/trainings/built`, collection `interactive-training` |
| Practice guides | **14** — one situation, choices with feedback, an output and a check | `lib/dsd-practice/guides.ts`, `components/dsd-scenario.tsx` |
| Leadership practice | **39** short practices across 13 competencies | collection `inclusive-leadership-practice` |
| Practice Companion job aids | **9** | collection `manual-practice-companion` |
| Self-directed curricula | **96** curriculum items | collection `curricula-water-we-swim-in-self-directed` |
| Equity Analysis Toolkit | A guided decision walk-through in three depths | `components/analysis-toolkit.tsx`, `/learn/equity-toolkit` |
| Conversation planner | Prepares a specific conversation | `components/conversation-planner.tsx` |
| Culture Navigator | Generates and verifies a practice situation on request | `components/culture-navigator.tsx` |
| Team kits | Complete session plans with timing and agenda | `/learn/leadership/team-kits` |
| Racism and anti-racism practice | 15 lessons with practice | `lib/racism/lessons.ts`, `components/racism-practice.tsx` |

Two collections exist with **nothing published in them**: `slide-decks` ("Self-directed slide
curriculum") and `equity-director-toolkit`. They are shells.

## 2. The imbalance, measured

Published resources per outcome area, splitting what is read from what is done. "Applied" counts the
catalog kinds `tool`, `job_aid`, `checklist`, `practice_note`, `reflection`, `public_practice` and
`curriculum`.

| Outcome area | Total | Reading | Applied | Reading per applied |
|---|---|---|---|---|
| Intercultural competence and community knowledge | 4,118 | 1,605 | 101 | 16 : 1 |
| Community partnership and engagement | 1,136 | 0 | 0 | — |
| Inclusive team culture and belonging | 978 | 967 | 2 | **484 : 1** |
| Disability inclusion and rights | 903 | 557 | 10 | **56 : 1** |
| Shared understanding of equity, policy and key terms | 642 | 580 | 27 | 21 : 1 |
| Leading equity and systems change | 612 | 420 | 5 | **84 : 1** |
| Language access and accessible communication | 419 | 337 | 16 | 21 : 1 |
| Equitable workforce practices | 271 | 252 | 18 | 14 : 1 |
| Equity in policy, programs, budget and data | 266 | 209 | 10 | 21 : 1 |

**Read this with one caveat.** The table counts catalog rows, and several of the best applied
experiences are not catalog rows — the practice guides, the team kits, the Equity Analysis Toolkit and
the simulations are code pages. Inclusive team culture is better served than 484 : 1 suggests, because
the Psychological Safety simulation sits there. The direction is right even where the exact ratio is
not: **the catalog is overwhelmingly something to read.**

The "Community partnership and engagement" row is the clearest case. 1,136 published resources, and by
kind none of them is either a lesson or a practice — they are community sections and organization
entries. The largest single body of knowledge in the program has nothing attached to do with it.

## 3. What a new practice actually costs

This is the part that decides the order below. The two engines have very different authoring costs.

**A practice guide is cheap.** The whole contract is one flat object:

```ts
type PracticeGuide = {
  id, title, summary, roles, principle,
  actions: string[],                              // what to do
  scenario: string,                               // one illustrative situation
  choices: { text, feedback }[],                  // one step, coached
  output, check, sources, terms
}
```

No new component, no new route, no media. Writing one is writing prose into a known shape. The page
already renders it as three steps — understand, work it through, take it with you — with downloads.

**A branching simulation is expensive.** It needs a learner role, a background, a cast, a start node,
4–6 decisions each with 3–4 choices, and for every choice a consequence plus coaching in one of six
registers (`affirm-extend`, `compare-coach`, `normalize-reframe`, `reflective-prompt`, `feed-forward`,
`another-perspective`). Then a transcript, a facilitator guide, a 4K hero image and eleven job-family
versions. That is why there are three topics and not thirty.

So: **reach comes from practice guides, depth comes from simulations.** Spend the cheap format widely
and the expensive one narrowly, on the topics where a wrong move costs a person something real.

## 4. The opportunities, in the order I would take them

### 1. One applied practice per community course — the biggest reach for the least new machinery

**39 community courses** (`cultural-intelligence-*`), each built on the same 13-lesson template,
inside the 2,382-resource Minnesota communities collection, which also holds 52 community briefs with
their own sections. Positions 12 and 13 of each course are already headed "Translate
learning into practice" — **but they are prose.** The learner reads about translating learning into
practice instead of doing it. Of the 91 parent resources in that collection, only 42 have any lesson whose
title suggests practice at all.

Because the 13-lesson template is uniform, one authored pattern covers all of them: a situation a
staff member could actually meet with someone from that community, three or four choices, feedback
that corrects the common assumption, an output the person keeps. The practice-guide engine renders it
today with no new code.

**Guard against the obvious failure.** The program's own requirement is that community information is
*preparation, never a profile of the person in front of you*. A community practice that rewards
"knowing what Korean families want" would break that rule and teach the wrong instinct. The right
scenario rewards the opposite move: noticing the assumption, asking, and adapting. That is harder to
write and it is the whole value.

### 2. Fill the two empty shells, or remove them

`slide-decks` — "Self-directed slide curriculum" — and `equity-director-toolkit` are published
collections with **zero published resources**. Either is a dead end for anyone who reaches it. The
slide collection is the natural home for the self-directed workshop format in opportunity 4; the
Equity Director toolkit had archived templates removed from the area counts earlier and never
refilled. Decide for each: build it out, or take the shell away.

### 3. Decision practice on the disability services policies

**274 policy summaries**, in the area where the practice-guide pattern is already proven: all 14
guides are written for disability services work. They are the raw material for exactly the kind of
guide that exists — a service decision, the requirement that bears on it, the choice that looks
efficient and narrows someone's life. The authoring pattern, the sources mechanism and the terms
glossary are all in place; this is repetition of a known move, not invention.

One thing to know before starting: the 14 guides cite **named external sources** (`connect`, `eeoc`,
`employment`, `vrs` and so on), not the policy summaries in the catalog. So a guide drawn from a
summary either adds that summary to the source registry or cites the summary's own origin. Small, but
it is the first decision rather than a detail found halfway through.

### 4. A self-directed workshop container — the one genuinely missing format

Today the program has courses (read or watch, in sequence), one-step practice guides, and multi-step
simulations. **There is no multi-session workshop** — no container that holds "session 1 of 4", carries
what the person wrote in session 1 into session 3, and ends with something finished.

That is the format that the phrase "self-directed workshop" usually means, and it is the gap. A
workshop would be a small ordered list of existing pieces: two or three lessons already in the
catalog, one practice, one planning step that produces a document the person downloads. The pieces
exist; the sequencing and the carried-forward state do not.

**The state has to live in the browser**, like the learning trail and the saved resources already do,
because the program keeps no record of who is partway through what. That constraint is not an
obstacle — it is why a person can abandon session 2 with no one knowing.

### 5. Observance preparation from the Culture Calendar

**569 observances**, each currently a date with a source. A short preparation step — what this
observance is, what it may mean for someone you are working with this week, one thing not to assume —
turns a reference list into a weekly prompt. It is the cheapest recurring value in the catalog,
because the calendar already surfaces the next three observances on the landing page.

### 6. Discussion kits from the 304 book summaries

There are **304 book summaries** and no kit built on any of them.

I had expected this to be nearly free, because the requirements describe a "30-minute book discussion"
as one of the team-kit formats. **It is described but not built.** What exists is a 20-minute kit per
leadership style, with timed segments of two to six minutes. So this needs a second kit shape rather
than a new row against an existing one — still small, since the timing and page pattern can be copied,
but it is a build and not a mapping.

Aimed at supervisors, who already have the kit habit, and it is the cheapest way to make 304 summaries
into something a team does rather than something one person read.

### 7. Engagement rehearsal against the organization directory

**926 community organizations** and a Community Outreach hub, with `conversation-planner.tsx` already
built. A staff member preparing a first approach to an organization could rehearse it: what you are
asking for, what you are offering, what you will do with what you hear. The failure mode worth
practising is the one the program already names — collecting input and never acting on it.

### 8. A fourth simulation topic, chosen narrowly

If one expensive build is worth it, the candidates by gap and by consequence are **disability
inclusion and informed choice** (56 : 1, and the place where a wrong move changes where someone
lives) and **leading equity** (84 : 1, and the place where one manager's habit sets a team's). Eleven
job-family versions each, so this is a deliberate project, not an increment.

## 5. What I would not build

- **Scored quizzes.** The program evaluates responses, never people. A score is a judgment of the
  learner and it would also need a record to be worth anything.
- **Completion tracking, certificates or badges.** Each needs a record of who finished what, which is
  exactly what the privacy promise forbids. Progress a person can see on their own machine is fine;
  progress the program can see is not.
- **Practice generated by a paid model at catalog scale.** The Culture Navigator already generates a
  situation on request and verifies it before showing it, which is the right shape for on-demand use.
  Generating thousands of practices in a batch would be a large paid run and would need authorization
  naming the use and the cost. Authored practice is also better practice: the value is in the feedback
  that corrects a specific wrong instinct, and that is domain writing.
- **A separate practice app or a new learner model.** Everything above renders through components that
  already exist.

## 6. How to tell whether it worked

Consistent with the program's own measures — changes in the work, never counts of who used it:

- Does the practice produce **an artifact the person keeps**? A plan, a revised notice, a set of
  questions for a meeting. If a practice ends with "well done", it ended too early.
- Does the feedback **correct a specific wrong instinct**, or does it only praise the right answer? The
  second is decoration.
- Would a supervisor **run it in a team meeting** without preparing? That is the test the team kits
  already pass.
- Does it work **on a phone, by keyboard, and printed in full**?
- Does it keep its state **on the page or in the browser**, and nowhere else?

## 7. Where the numbers came from

`resources` by outcome area and collection, read on 2026-12-09: 9,353 published resources, 61,221
passages. Simulation versions counted from `data/trainings/built`. Practice guides counted from
`lib/dsd-practice/guides.ts`. Community course structure read from the 13 published children of
`cultural-intelligence-korean`, which every community course follows.


## Update, 2026-12-09

Opportunity 1 is started: eight of the 39 community courses have a practice (Somali, Hmong, Karen,
Oromo, Korean, Mexican, Rural Minnesota, Ukrainian), rendered by a shared engine.

Opportunity 1 also produced the engine the rest will use —
`lib/practice-moment/types.ts` and `components/practice-moment.tsx` — which has since been applied to
workplace culture and workforce development: the seven situations on `/one-dsd/workplace/practice`
are now worked through rather than read, and three new ones cover an accommodation request, who gets
the visible work, and what "not ready yet" rests on.

The live state of the rollout is on a planning whiteboard; see `WHITEBOARDS-ASSESSMENT.md`, which
also records why whiteboards must not be put in front of end users.
