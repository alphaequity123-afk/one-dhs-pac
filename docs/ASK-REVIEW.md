# How Ask works, and where it could be better

Read from the code on 2026-12-08. No calls were made to the API to produce
this; everything below comes from reading the pipeline.

## What it does today

A question goes through roughly this path:

1. **Rewrite for retrieval.** The question is combined with the previous
   turn and, when the person points at something on screen, the page title.
2. **Three searches start at once.** The library, the open web, and
   OpenAlex research all begin together, so the slowest one sets the wait
   rather than the sum (owner's note in the code, 2026-12-01).
3. **Library retrieval is hybrid.** Keyword and vector search run over
   published passages and are fused by reciprocal rank **inside Postgres**,
   returning 40 candidates.
4. **Optional rerank.** A smaller model can reorder the candidates, under a
   time budget.
5. **Compose and answer.** A response shape is chosen for the kind of
   question, policy evidence and scope are attached, and the answer streams
   back to the browser token by token.
6. **Fallback chain.** Three attempts: the answer model twice, then the
   rerank model.

It is provider-agnostic: OpenAI (`gpt-5.6-sol`, `text-embedding-3-small`,
`gpt-4.1-mini` for rerank) or Vertex (`gemini-3.8-flash`).

**This is a good design.** Hybrid retrieval with rank fusion, parallel
enrichment, streaming, a provider abstraction and a fallback chain are what
a careful team builds. The prompt discipline is better than most: attachments
are explicitly marked untrusted and never treated as instructions, and a
figure that no numbered source supplies is stripped before it reaches the
person.

## The four things I would change

### 1. The reranker is built, wired, and switched off

    const rerankBudgetMs = () => Math.max(0, Number(process.env.ASK_RERANK_BUDGET_MS ?? 0) || 0);

The default is `0`, which disables it, and the variable is not in
`.env.example`. So in any environment that has not set it, the answer is
written from search order alone.

With 40 candidates from rank fusion, reranking is usually the single
largest quality lever available — it is the step that decides which four
or five passages the model actually reads. Turning it on costs one small
model call per question and some latency.

**This is a measurement, not an opinion.** The repository already has
`npm run ask:eval` and `quality:compare`. Run the eval set with the budget
at 0 and again at, say, 1500ms, and compare. That is the decision.

### 2. There is no answer cache

Research results are cached in memory for 15 minutes. Answers are not
cached at all.

Staff questions overlap heavily — "what is equity", "how do I request an
accommodation", "what does the settings rule require". Every repeat is a
full pipeline run: embedding, retrieval, optional rerank, web search,
answer generation.

A cache keyed on the embedding of the question, scoped by unit and
invalidated when the underlying passages change, would cut repeat latency
to near zero and remove the matching API spend.

**Decided against, 2026-12-09.** It was built, reviewed and removed
unbuilt. Any such cache has to keep the question and the answer in order to
serve them again, and nothing about a question or an answer is stored
(owner, 2026-11-16). In an application about access and culture the
questions people ask are the sensitive part, more so than the answers.
Migration 0020 drops the table 0019 added; it never held a row. The repeat
cost stands, and that is the accepted trade.

### 3. The feedback signal is collected and not used

There is a feedback component and a feedback API. Nothing in the retrieval
path reads it. A thumbs-down on an answer is the cheapest high-quality
signal available about which passages are being retrieved wrongly, and at
present it goes into storage and stops.

Note the same limit applies here: recording the question alongside the
verdict is storage of the question, so any use of this signal has to work
from the passages and the verdict alone, never the wording of the asking.

The modest version: record the passages retrieved and the
verdict, then review the negatives periodically and fix the content or the
retrieval. No model training, no automation — just closing the loop.

### 4. The eval set is small for what it guards

`scripts/eval/run.ts` is 42 lines. Ask is the most complex and most
visible part of both applications, and it is the one part where a change
can be wrong in a way no test catches. An eval set of a few dozen real
questions with expected sources would let any of the changes above be
decided by measurement rather than judgment.

## What I would not change

The prompt discipline, the parallel enrichment, the provider abstraction
and the streaming are all sound. The instinct to reach for a bigger model
should be resisted until reranking and caching have been measured: both
are cheaper and more likely to help.

## Cost note

Running the eval set calls the paid API. Nothing here was run. Before any
eval, the number of calls and the estimated cost should be stated and
agreed.

---

## Is the cache a superior build? No. It is a cheaper one.

Asked directly on 2026-12-08, and the honest answer is that the answer
cache does not improve a single answer. It makes repeated answers free and
instant. That is worth having, but it is plumbing, not quality.

Three levers would change the quality of an answer, and none is in use.

**Reranking is built and switched off.** Forty candidates come back from
rank fusion and eight become the evidence. Which eight is currently
decided by search order. The reranker that would make that decision
properly exists in the code, behind a budget that defaults to zero.

**Retrieval asks one question.** The person's question is rewritten once
and searched once. A question with two parts — "what does the settings
rule require and who approves an exception" — is served by whichever part
the embedding happened to favour. Generating two or three sub-questions
and fusing their results is the standard answer and usually a larger gain
than any model change.

**Passages stand alone.** A retrieved passage arrives without the text
around it. Where a definition sits in one passage and its condition in the
next, the model sees half the picture. Pulling in the neighbouring passage
of anything retrieved is cheap and often removes a whole class of
half-right answers.

## The thing that actually blocks all of it

There is no eval set worth the name — 42 lines for the most complex part
of either application.

Without one, every change above is a matter of opinion, including mine. I
could add sub-question retrieval and neighbour expansion, make the answers
worse, and neither of us would find out except through complaints. With
one, each is settled in an afternoon.

So the order is: build a set of a few dozen real staff questions with the
sources that should support them; turn the reranker on and measure;
then try the retrieval changes and measure. Not the reverse.
