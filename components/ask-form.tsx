"use client";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { AnswerText } from "./answer-text";

type Citation = { n: number; slug: string; title: string; parentTitle: string | null; excerpt: string; sourceUrl: string | null };
type Related = { slug: string; title: string };
type Turn = { question: string; answer: string; citations: Citation[]; outcome: string; related?: Related[] };

const PENDING = "ask-pending-question";

export function AskForm({ compact = false, initialQuestion = "" }: { compact?: boolean; initialQuestion?: string }) {
  const router = useRouter();
  const [question, setQuestion] = useState(initialQuestion);
  const [turns, setTurns] = useState<Turn[]>([]);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [status, setStatus] = useState("");
  const form = useRef<HTMLFormElement>(null);
  // A question carried over from another page is asked once, then forgotten.
  useEffect(() => {
    if (compact) return;
    let pending: string | null = null;
    try { pending = sessionStorage.getItem(PENDING); sessionStorage.removeItem(PENDING); } catch { /* nothing carried over */ }
    if (pending) { setQuestion(pending); setTimeout(() => form.current?.requestSubmit(), 0); }
  }, [compact]);

  async function submit(event: React.FormEvent) {
    event.preventDefault();
    const q = question.trim();
    if (busy) return;
    if (!q) { setError("Enter a work question before choosing Ask."); form.current?.querySelector<HTMLTextAreaElement>("textarea")?.focus(); return; }
    // The question travels to the Ask page inside this browser tab only, never in the web address, so it does not
    // reach server logs or browser history.
    if (compact) { try { sessionStorage.setItem(PENDING, q); } catch { /* the Ask page opens empty */ } router.push("/ask"); return; }
    setBusy(true); setError(""); setStatus("Finding relevant resources and preparing an answer…");
    const earlier = turns;
    // The answer is shown as it is written; the finished answer, with its checked sources, replaces it at the end.
    const show = (answer: string, citations: Citation[] = [], outcome = "writing", related: Related[] = []) => setTurns([...earlier, { question: q, answer, citations, outcome, related }]);
    try {
      const response = await fetch("/api/ask", { method: "POST", headers: { "content-type": "application/json", accept: "application/x-ndjson" },
        body: JSON.stringify({ question: q, history: earlier.slice(-3).map(t => ({ question: t.question, answer: t.answer })) }) });
      if (!response.ok || !response.body) {
        const data = await response.json().catch(() => ({}));
        throw new Error(data.error || "An answer could not be completed. Please try again.");
      }
      const reader = response.body.getReader();
      const decoder = new TextDecoder();
      let pending = "", written = "", finished = false;
      const handle = (line: string) => {
        if (!line.trim()) return;
        const event = JSON.parse(line);
        if (event.type === "text") { written += event.delta; show(written); }
        else if (event.type === "restart") { written = ""; show(""); }
        else if (event.type === "done") { finished = true; show(event.answer, event.citations, event.outcome, event.related ?? []); }
        else if (event.type === "error") throw new Error(event.error || "An answer could not be completed. Please try again.");
      };
      for (;;) {
        const { done, value } = await reader.read();
        if (done) break;
        pending += decoder.decode(value, { stream: true });
        let at: number;
        while ((at = pending.indexOf("\n")) >= 0) { handle(pending.slice(0, at)); pending = pending.slice(at + 1); }
      }
      if (pending.trim()) handle(pending);
      if (!finished) throw new Error("An answer could not be completed. Please try again.");
      setQuestion("");
      setStatus("Your answer is ready. Use Read latest answer to review it and its sources.");
    } catch (e) { setTurns(earlier); setStatus(""); setError(e instanceof Error ? e.message : "An answer could not be completed. Please try again."); }
    finally { setBusy(false); }
  }

  return <div>
    {turns.map((turn, i) => <article className="answer" key={i} aria-labelledby={`answer-${i}`} aria-busy={busy && i === turns.length - 1}>
      <h2 id={`answer-${i}`} tabIndex={-1}>{turn.question}</h2>
      <AnswerText text={turn.answer} turn={i} />
      {turn.citations.length ? <div className="sources"><h3>Sources</h3><ol>{turn.citations.map(c => <li key={c.n} id={`source-${i}-${c.n}`} tabIndex={-1} value={c.n}>
        <Link href={`/r/${c.slug}`}>{c.parentTitle ? `${c.parentTitle} › ` : ""}{c.title}</Link>
        {c.sourceUrl ? <> · <a href={c.sourceUrl} rel="noreferrer" aria-label={`Original source: ${c.title}`}>original source</a></> : null}
        <blockquote>{c.excerpt}</blockquote>
      </li>)}</ol></div> : null}
      {turn.related?.length ? <div className="related"><h3>Read next</h3><ul>{turn.related.map(r => <li key={r.slug}><Link href={`/r/${r.slug}`}>{r.title}</Link></li>)}</ul></div> : null}
    </article>)}
    <form ref={form} onSubmit={submit} style={{ marginTop: "1.25rem", maxWidth: "48rem" }}>
      <label htmlFor="ask-question">{turns.length ? "Ask a follow-up" : "Ask a question"}</label>
      <div className="ask-box">
        <textarea id="ask-question" value={question} onChange={e => setQuestion(e.target.value)} maxLength={2000}
          required aria-describedby={`ask-help ask-keyboard${error ? " ask-error" : ""}`} aria-invalid={error && !question.trim() ? true : undefined}
          placeholder="For example: How does an employee request a reasonable accommodation?"
          onKeyDown={e => { if (e.key === "Enter" && !e.shiftKey && !e.nativeEvent.isComposing) { e.preventDefault(); e.currentTarget.form?.requestSubmit(); } }} />
        <button className="button" type="submit" aria-disabled={busy}>{busy ? "Working…" : "Ask"}</button>
      </div>
      <p className="meta" id="ask-help">Describe the work or decision you need help with. To protect privacy, leave out names, case details and other private information.</p>
      <p className="meta" id="ask-keyboard">Press Enter to ask, or Shift+Enter for a new line. You can also use the Ask button. Limit: 2,000 characters.</p>
      <p className="meta" role="status" aria-live="polite" aria-atomic="true">{status}</p>
      {!busy && turns.length > 0 ? <p><a href={`#answer-${turns.length - 1}`}>Read latest answer</a></p> : null}
      {error ? <p id="ask-error" className="error" role="alert">{error}</p> : null}
    </form>
  </div>;
}
