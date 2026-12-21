# Ask: a technical review of the whole system

Read from the code on 2026-12-08. No API calls were made.

An earlier note in this repository reviewed Ask as a retrieval pipeline.
That was the wrong frame and it undersold what is here. Ask is ten
subsystems, and retrieval is one of them.

## What Ask actually is

| Subsystem | What it does |
|---|---|
| Hybrid search | Keyword and vector search over published passages, fused by reciprocal rank inside Postgres (`search_passages`), 40 candidates down to 8 |
| Canonical sources | A register of the program's canonical sources (`lib/ask/canonical-sources.ts`). A source the question names is read by slug and placed first; search results are ordered by salience in application code (`lib/ask/canonical-evidence.ts`). Added 2026-12-20 |
| Ask Live | The page tells Ask what is on screen — address, title, the passage in view, main text. No pixels, nothing stored, nothing sent until a question is asked |
| Spoken Ask | A live voice conversation through Google's live voice model, held open by an out-of-process relay, with a fixed set of approved voices |
| Attachments | In-memory readers for Word, PowerPoint, Excel, PDF, CSV, TSV, text, Markdown, RTF, HTML and JSON — including a hand-written reader for pre-2007 OLE compound files |
| Web search | Run in parallel with the library, each finding tied to the page it came from; one second try in different words when a question that depends on an outside fact finds nothing; a status that says why a search came back empty |
| Published research | OpenAlex, topic words only, never the question, with a daily budget and a short in-memory cache |
| Policy reasoning | Eight modules governing scope, attribution, ownership, outreach, availability and occupational context |
| Application pages as sources | The six ADSA goals page and the team discussion kits, built from the data those pages render, placed first and cited by their page when the question names them (`lib/ask/site-pages.ts`). Added 2026-12-21 |
| Verification | Citation checking, and removal of any figure no source supplies. Sources with the same title and address share one number |
| Streaming | The answer reaches the page a sentence at a time; each completed sentence passes the same checks as the finished answer first, and the page starts over if a later check changes earlier words (`lib/ask/checked-stream.ts`). The conversation is not a live region: the status line announces each step and "Answer ready". A question that names the program's own source does not wait for the web unless it asks for current or outside information. Added 2026-12-21 |
| Provider abstraction | The same calls to OpenAI or to Vertex |
| Response shaping | Length follows the task; a spoken answer is shaped to be heard |

The policy reasoning layer is the part a general-purpose assistant would
not have. It encodes real obligations: an instructional example must not
be attributed to published policy text; a request to fix a service names a
sponsor but confers no approval authority; a named job term is a tentative
signal and never proof of the reader's role. That is domain engineering,
and it is the most valuable thing in the system.

## What is genuinely strong

- **Parallel enrichment.** Library, web and research all start together, so
  the slowest sets the wait rather than the sum.
- **Rank fusion in the database.** Keyword and vector results are combined
  where the data is, not in application code over two round trips.
- **Degradation that tells the truth.** When writing fails after every
  attempt, Ask quotes the library passages with a notice above them, so a
  quotation is never mistaken for a written answer.
- **Adversarial input handling.** Attachments are marked untrusted in the
  prompt. The ZIP reader bounds entry count and unzipped size, so a zip
  bomb is refused rather than unpacked.
- **Provider portability.** Switching to Vertex is a setting, not a
  rewrite.

This is careful work. The recommendation below is not a criticism of it.

## The architectural center of gravity

Ask generates prose, then repairs it. The answer passes through eight
sequential transforms:

    draft
      → splitFollowUps
      → keepStatedScope          (policy questions)
      → applyCaseFacts           (→ keepDivisionOutreach)
      → clarifyPolicyAttribution
      → completePolicyAnswer
      → dropUnsupportedSpecifics
      → checkCitations
      → answer

Those transforms are string and pattern surgery. Counting `replace`,
`match`, `RegExp` and word-boundary patterns:

| Module | Operations |
|---|---|
| `compose.ts` | 247 |
| `policy-answer-notes.ts` | 85 |
| `search-policy.ts` | 56 |
| `policy-attribution.ts` | 44 |
| `coaching-scope.ts` | 33 |

Roughly 465 pattern operations are responsible for the correctness
guarantees. `ask()` has nine separate return paths, and each applies a
different subset of the chain.

**The problem is not that this is untidy. It is that the failure is
silent.** When a pattern does not match the prose the model happened to
produce, the transform does nothing, no error is raised, and the guarantee
simply is not applied that time. A policy example gets attributed to
policy text; a scope qualifier goes missing; an unsupported figure
survives. Nothing in the logs distinguishes "this answer needed no
correction" from "the correction did not fire."

This is the same failure mode as the stylesheet work elsewhere in this
application, where six valid changes silently did nothing. The pattern is
worth naming: **a safeguard that cannot report whether it applied is not a
safeguard, it is a hope.**

## The superior build: constrain, do not repair

Move the guarantees from after generation to during it.

The provider layer already supports a JSON response mode
(`text: { format: { type: "json_object" } }`), but not schema-enforced
output. Modern OpenAI and Vertex both support strict schemas, where the
model physically cannot emit a response that violates the shape.

Have the model return structure rather than prose:

```jsonc
{
  "claims": [
    { "text": "...", "citations": [1, 3], "kind": "requirement" },
    { "text": "...", "citations": [2],    "kind": "application" }
  ],
  "specifics": [
    { "value": "90 days", "citation": 2 }
  ],
  "scope":       { "decision": "...", "role": "..." },
  "attribution": { "policyText": [1], "instructionalExample": [4] },
  "followUps":   ["...", "..."]
}
```

Then render the prose from the structure.

What that buys, concretely:

- A claim without a citation **cannot exist**, rather than being detected
  and patched afterwards.
- A figure without a `citation` **cannot be emitted**, which is what
  `dropUnsupportedSpecifics` is currently trying to achieve by deletion.
- Attribution is a field, not an inference from wording, so
  `clarifyPolicyAttribution` becomes a validation rather than a rewrite.
- Scope is a field the model fills, so `keepStatedScope` becomes an
  assertion.
- Every violation becomes a **loud, countable event** instead of a
  transform that quietly did not fire.

The regex layer does not disappear. It becomes a validator that runs over
structure and raises when something is wrong, rather than prose surgery
that hopes to catch it.

## A migration that keeps every feature

This should not be a rewrite. Nothing above requires changing retrieval,
voice, attachments, research or the policy rules themselves.

**Stage 1 — make the current guarantees observable.** Before changing
anything, have each transform report whether it fired and what it changed.
Log it alongside the existing `ask_dropped_unsupported` event. This is
small, safe, and it tells you how often each safeguard is actually doing
something. It may well show that two of the eight carry all the weight.

**Stage 2 — correction: the eval set already exists.** This document first
claimed there was none worth the name, on the strength of a 42-line
synthetic acceptance check in `scripts/eval/`. That was wrong.
`evals/ask/` holds 150 golden cases across eight classes, 132 of them
naming the resource the question was written against, plus ten
private-detail prompts, and a grader that checks answer length, stock
replies, system language, follow-up shape, fact coverage, forbidden
claims and whether private details are repeated back.

The gap was narrower and sharper than "build a set": **the grader never
read `expectedSources`**. It checked that a library answer cited
something, not that it cited the right thing, so a fluent answer from the
wrong source passed. That is exactly the measurement the retrieval work
needs, and the data for it was already in the file. Now wired up, with a
mean hit rate and a list of cases that missed their source.

**Stage 3 — structured output behind a flag.** Add a schema path next to
the prose path, defaulting off, and compare them on the eval set. The
provider abstraction already makes this a single place to change.

**Stage 4 — retire the transforms that structure has made redundant,** one
at a time, each with its own measurement.

## Separately, and cheaper

- **The reranker is built and switched off** (`ASK_RERANK_BUDGET_MS`
  defaults to 0). Forty candidates become eight by search order alone.
- **Retrieval asks one question.** A two-part question is served by
  whichever part the embedding favored.
- **Passages arrive without their neighbours**, so a definition in one
  passage and its condition in the next are seen as half a picture.

## What I would not touch

The parallel enrichment, the provider abstraction, the degradation path,
the attachment limits and the policy rules themselves are all sound. The
rules are the asset; the recommendation is only about how they are
enforced.

## Cost and risk

Nothing here was measured against the live system, because doing so costs
API calls. Stage 1 costs nothing and would tell us more than this document
can. Stage 3 is the only stage with real risk, and it is flag-guarded and
comparable against stage 2's set before anything changes for a user.
