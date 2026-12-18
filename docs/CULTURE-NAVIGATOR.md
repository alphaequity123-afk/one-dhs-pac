# Culture Navigator

The Culture Navigator (`/culture-navigator`) is the program's one practice engine. A person picks a situation, a
responsibility (staff, supervisors, management) and, if useful, a work area; says what they think is happening;
moves through two or three moments; sees the same moment with a different person or condition; then reflects and
downloads a practice plan. Where Ask is offered, it receives only what the person has reached.

## Resistance to equity work

Learn links to `/culture-navigator#resistance-to-equity-work`. The two perspectives sit together under All situations
and Priorities and process. One DSD uses the booking example and One DHS uses the notice. Each perspective has its
own decisions, consequences and follow-up. A person can explore either perspective regardless of their job.

For situations with `equityPath`, keep choices and notes in memory. Omit Ask and generation from these exercises.
The full text uses the same authored data and native disclosures so it works without JavaScript.
Skipped moments occupy a place in the sequence (-1) and have no answer in the local download. Reasoning codes
are for editorial validation. The reader sees the practical advice in the context of the conversation.

The six situations first written for a separate simulator are folded in here (owner, 2026-12-04). There is no
separate simulator route.

## Data model

Types are in `lib/culture-navigation/model.ts`; everything public is importable from `@/lib/culture-navigation`.

| Field | Purpose |
|---|---|
| `id`, `title`, `summary`, `lenses` | Identity and the ideas the situation explores. |
| `theme`, `setting` | Grouping for the situation filter (`people`, `team`, `community`, `organization`) and a short description for editors. |
| `dsd`, `dhs` | The scene-setting line for each application. Both are required and each says the scene is fictional. |
| `units` | Limits a situation to one application when its work only fits there. Absent means both. |
| `role` | Distinct text for each of the three responsibilities: what that person can do, and what is not theirs to decide. |
| `interpret` | The interpret-first step: an observation, a question, and three or four readings. Exactly one has `open: true` (hold the question open and find out). Every reading gets coaching. Nothing is scored. |
| `moments` | Two or three, in order. Each has an observation, a question and two to four options with `text`, `outcome`, `coaching` and `reasoning`. |
| `reasoning` | The kind of reasoning in the coaching: `deductive` (follows from something stated in the scene or a source), `inductive` (a pattern; probable), `abductive` (one explanation among several). Internal metadata for review. Express the reasoning in the advice itself. Inductive and abductive coaching is always worded as a possibility to check by asking. |
| `basis` | Optional, on a deductive option: the source the step rests on (`title`, `href`). |
| `variation` | The same moment with a different person or condition, shown after the last moment and before reflection. |
| `briefs` | Optional community briefs (`title`, `/r/<slug>`, `note`). Invite people to use briefs to prepare questions and ask each person about their preferences. Used only where the scene involves people or communities outside the agency. |
| `reflect`, `resources` | A closing question and related pages. |
| `generated` | Set by the generator. The page and practice plan explain that automated checks ran and no person has reviewed the example yet. |

Use a colleague’s voice throughout. Ask concrete questions, show how a response might affect
someone and offer language the reader could try. Leave the reasoning codes and setting tags in the data.

`reachedContext` builds the preview for Ask. Include the selected reading, responses and outcomes so far.
Keep private notes and coaching out of the preview. The local download from `practicePlan` includes the
person’s notes, unit-specific example, selected responses, advice and sources. Omit unchosen outcomes in both.

## Adding an authored situation

1. Add it to `lib/culture-navigation/core.ts` or `folded.ts` (or a new file listed in `situations.ts`).
2. Follow `data/trainings/BRIEF.md`: fiction, no character names, people described by role, never a belief or
   style inferred from a group, person-centered practice and informed choice, "you" and no program voice.
3. Give it a `theme`, a `setting`, an `interpret` step with one open reading, a `reasoning` label on every option
   and a `variation`. Link briefs only when they fit, and check each `/r/` slug exists (`npm run kb:build`, then
   look in `data/kb/resources.jsonl`).
4. Run `npx vitest run tests/culture-navigation.test.ts`. The authored set is the quality anchor: every authored
   situation must pass the same automatic checks as a generated one with a score of 100.

## Generated situations

"Create an example" posts fixed choices (responsibility, work area, theme or skill; no free text) to
`POST /api/culture-navigator/generate`. The route:

1. Refuses requests from other sites, and answers "not available" (503) when the library database or the model is
   not configured, when `CULTURE_NAVIGATOR_GENERATE=off`, or when the daily ceiling is reached. The page then
   keeps to the authored situations.
2. Limits each visitor (6 requests in 10 minutes by default) and runs at most two requests at a time.
3. Retrieves passages from the application's own knowledge base with the search Ask uses
   (`lib/culture-navigation/sources.ts`) and numbers them as sources.
4. Asks the model Ask uses (`lib/ask/openai.ts`, which switches to Vertex or Gemini by `AI_PROVIDER`) for one
   situation in the schema above plus `claims`: each factual or deductive statement with its source number. Two
   authored situations are in the prompt as examples of voice and structure.
5. Runs the automatic checks, then a second model pass (the verifier).
6. Retries once with the reasons if either step rejects the candidate. If the second attempt is also rejected, the
   reply names the closest authored situation instead. A rejected candidate is never returned.

At most four model calls are made per request. Nothing is stored: the situation lives in the page until the
person leaves. Logs carry counts and check names only.

### The automatic checks (`lib/culture-navigation/validate.ts`)

Blocking checks. Any failure rejects the candidate whatever its score:

| Check | Weight | What it looks for |
|---|---|---|
| Shape | 15 | The zod schema: required fields, types and lengths. |
| Structure | 15 | 2 to 3 moments; 2 to 4 distinct options each; interpret step with 3 to 4 readings and exactly one open; a reasoning label on every option; distinct role text for each responsibility. |
| Wording | 15 | `wordingProblems` on every string (names, banned words, program voice, system notices, "compliance") and no grading language. |
| Stereotype guard | 20 | Patterns that generalize about a group, quantify a group, explain a person by a group, describe a culture as a rule, or invite an assumption. |
| Grounding | 15 | Internal links only; briefs are `/r/` pages; for generated situations every link was supplied, every claim quotes the situation and names a supplied source, every deductive step and every brief note has a claim. |
| Official claims and names | 10 | No contact details, legal citations, stated official requirements, specific deadlines or dates, statistics or research claims, titles with surnames; for generated situations, no capitalized word the sources and the program's ordinary vocabulary do not use. |
| Possibility framing | 10 | Inductive and abductive coaching, and every non-open reading, says it may be so and points to asking or checking. |

Craft checks. None blocks alone; together they move the score: scene marked as fiction (4), questions end with a
question mark (3), the open reading points to finding out (3), the variation changes a person or condition and
invites asking again (4), options are similar in length (3), no sentence over 45 words (3), more than one kind of
reasoning (2), each choice has its own outcome (3).

**Score** = 100 × (weight of passed checks ÷ total weight, 125). A candidate is accepted only with no blocking
failure and a score of at least 90 (`PASS_SCORE`).

### The verifier

Given the sources and the candidate, the verifier marks each claim supported or unsupported, lists any real-world
fact that no source supports, and lists any statement that predicts a person from a group. Any unsupported claim,
unlisted fact, flagged prediction, missing verdict or unreadable reply rejects the candidate.

### Reporting a problem

A generated situation shows "Report a problem with this situation". It uses the existing quality feedback route
(`/api/quality/feedback`) with the target `/culture-navigator/generated/<skill or theme>`, so the owner dashboard
counts reports by kind of problem and focus. The situation's text is not sent, because nothing generated is kept.

## Measuring quality on a sample

    npm run kb:build
    node --env-file-if-exists=.env.local scripts/culture-navigator/sample.ts --n 30 --unit dhs --out output/navigator-sample.json
    node scripts/culture-navigator/sample.ts --fake      # no credentials; exercises the plumbing only

The script runs the same generator, checks and verifier across responsibilities, skills and work areas, with
sources taken from the built knowledge base by keyword (no database needed). It prints the acceptance rate, how
many were accepted on the first attempt, the mean score, the number of model calls and the reasons candidates were
set aside. The owner's target is at least 95% accuracy for factual and deductive statements; the automatic rate is
a signal, not that measure. Read a sample of accepted situations against their sources before relying on it.

## Settings

| Variable | Default | Purpose |
|---|---|---|
| `DATABASE_URL`, and `AI_PROVIDER` with its settings or `OPENAI_API_KEY` | | The same settings Ask needs. Without them the route answers "not available". |
| `CULTURE_NAVIGATOR_GENERATE` | `on` | `off` stops generation. |
| `CULTURE_NAVIGATOR_MODEL`, `CULTURE_NAVIGATOR_VERIFIER_MODEL` | Ask's answer model | Override the generator or the verifier model. |
| `CULTURE_NAVIGATOR_VISITOR_LIMIT` | `6` | Requests per visitor in 10 minutes. |
| `CULTURE_NAVIGATOR_DAILY_LIMIT` | `300` | Requests per day for each running server. `0` stops generation. |

The limits are kept in memory for each running server. With several servers, each keeps its own count.
