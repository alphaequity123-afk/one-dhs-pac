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

**Correction, same evening.** The entries that looked malformed are
nothing of the kind: the golden file types its expectations, and uses nine
kinds — resource, reading, path, brief, page, org, scenario, program and
agency. A citation names a resource, so only `resource:` entries can be
judged against what was cited; the rest describe pages, readings and
outside bodies a citation does not carry. Counting those as misses
understated retrieval rather than measuring it, and the comparison now
skips them and reports how many it could not judge.

Restricted to the 41 `resource:` expectations it can actually judge, the
picture barely moves: **20% of them were cited, and 27% of those cases
cited at least one.** So the gap is real and not an artifact of how the
file is written.

**Twenty-five seconds to an answer deserves its own attention.** That is
the median, not the tail. There is no answer cache to shorten a repeat
(nothing about a question or an answer is stored), so every asking waits.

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
