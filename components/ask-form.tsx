"use client";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";

type Citation = { n: number; slug: string; title: string; parentTitle: string | null; excerpt: string; sourceUrl: string | null };
type Turn = { question: string; answer: string; citations: Citation[]; outcome: string };

/** Answer text with [n] markers turned into links to the numbered source below it. */
function AnswerText({ text, turn }: { text: string; turn: number }) {
  return <>{text.split(/\n{2,}/).map((para, i) => <p key={i}>{para.split(/(\[\d+\])/).map((part, j) => {
    const m = part.match(/^\[(\d+)\]$/);
    return m ? <sup key={j}><a className="cite" href={`#source-${turn}-${m[1]}`} aria-label={`Source ${m[1]}`}>[{m[1]}]</a></sup> : part;
  })}</p>)}</>;
}

export function AskForm({ compact = false, initialQuestion = "" }: { compact?: boolean; initialQuestion?: string }) {
  const router = useRouter();
  const [question, setQuestion] = useState(initialQuestion);
  const [turns, setTurns] = useState<Turn[]>([]);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  async function submit(event: React.FormEvent) {
    event.preventDefault();
    const q = question.trim();
    if (!q || busy) return;
    if (compact) { router.push(`/ask?q=${encodeURIComponent(q)}`); return; }
    setBusy(true); setError("");
    try {
      const response = await fetch("/api/ask", { method: "POST", headers: { "content-type": "application/json" },
        body: JSON.stringify({ question: q, history: turns.slice(-3).map(t => ({ question: t.question, answer: t.answer })) }) });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || "Ask could not answer just now.");
      setTurns([...turns, { question: q, answer: data.answer, citations: data.citations, outcome: data.outcome }]);
      setQuestion("");
    } catch (e) { setError(e instanceof Error ? e.message : "Ask could not answer just now."); }
    finally { setBusy(false); }
  }

  return <div>
    {turns.map((turn, i) => <article className="answer" key={i} aria-label={`Answer to: ${turn.question}`}>
      <h2>{turn.question}</h2>
      <AnswerText text={turn.answer} turn={i} />
      {turn.citations.length ? <div className="sources"><h3>Sources</h3><ol>{turn.citations.map(c => <li key={c.n} id={`source-${i}-${c.n}`} value={c.n}>
        <Link href={`/r/${c.slug}`}>{c.parentTitle ? `${c.parentTitle} › ` : ""}{c.title}</Link>
        {c.sourceUrl ? <> · <a href={c.sourceUrl} rel="noreferrer">original source</a></> : null}
        <blockquote>{c.excerpt}</blockquote>
      </li>)}</ol></div> : null}
    </article>)}
    <form onSubmit={submit} style={{ marginTop: "1.25rem", maxWidth: "48rem" }}>
      <label htmlFor="ask-question">{turns.length ? "Ask a follow-up" : "Ask a question"}</label>
      <div className="ask-box">
        <textarea id="ask-question" value={question} onChange={e => setQuestion(e.target.value)} maxLength={2000}
          placeholder="For example: How does an employee request a reasonable accommodation?"
          onKeyDown={e => { if (e.key === "Enter" && !e.shiftKey) { e.preventDefault(); e.currentTarget.form?.requestSubmit(); } }} />
        <button className="button" type="submit" disabled={busy}>{busy ? "Working…" : "Ask"}</button>
      </div>
      <p className="meta" role="status" aria-live="polite">{busy ? "Finding relevant resources and preparing an answer…" : "Include the work context, but leave out names, case details, and other private information."}</p>
      {error ? <p className="error" role="alert">{error}</p> : null}
    </form>
  </div>;
}
