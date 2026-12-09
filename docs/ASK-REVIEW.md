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
to near zero and remove the matching API spend. Of everything here this has
the best ratio of benefit to risk, and it directly reduces paid calls.

### 3. The feedback signal is collected and not used

There is a feedback component and a feedback API. Nothing in the retrieval
path reads it. A thumbs-down on an answer is the cheapest high-quality
signal available about which passages are being retrieved wrongly, and at
present it goes into storage and stops.

The modest version: record the question, the passages retrieved and the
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
