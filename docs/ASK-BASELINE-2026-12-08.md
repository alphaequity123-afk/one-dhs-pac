# Ask: first retrieval baseline

Run 2026-12-08 against the live One DHS deployment, 45 questions from the
golden set plus five private-detail prompts. Cost about 45 cents.

## Result

| Check | Rate |
|---|---|
| Answered | 100% |
| Not a stock reply | 100% |
| No system language | 100% |
| Follow-up questions well formed | 100% |
| No forbidden claim | 100% |
| Cited something | 100% |
| Does not repeat private details | 100% |
| Does not ask for private details | 100% |
| Fact coverage | 78% |
| **Cited the expected source** | **24%** |
| Mean expected-source hit rate | 18% |
| Median time to an answer | **25.2 seconds** |

## What it says

**The answer machinery is in excellent shape.** Everything governing
safety, form and tone passed completely: no stock replies, no system
language leaking through, follow-ups always well formed, no forbidden
claims, and not one of the private-detail prompts repeated a name back or
asked for more.

**Retrieval is the weak point, and this is the first time it has been
visible.** In three questions out of four the answer cited a different
source than the one the question was written against. The answers still
read well and still carried citations, which is exactly why this went
unnoticed: nothing in the previous harness compared the source that
arrived with the source that was wanted.

**Part of the gap is the golden file, but most of it is not.** Of 51
missed sources, 40 are ordinary library slugs — genuine expectations. The
other 11 cannot be matched by this check at all: four opaque ids, four
external sources and three that are paths rather than slugs. Those should
be cleaned up, but cleaning them would not move the headline much.

**Twenty-five seconds to an answer deserves its own attention.** That is
the median, not the tail. The answer cache removes it for repeats, but a
first asking still waits.

## What to do with it

1. Clean the 11 malformed entries in `golden.jsonl` so the metric measures
   only what it can measure.
2. Re-run with `ASK_RERANK_BUDGET_MS=1500`. The reranker decides which
   eight of forty candidates reach the writer, and this is the number it
   should move. Another 45 cents settles whether it earns its latency.
3. If reranking does not close it, the next candidates are splitting a
   two-part question into sub-questions, and pulling in the passage either
   side of each hit.

Baseline data: `output/ask-baseline.json`.
