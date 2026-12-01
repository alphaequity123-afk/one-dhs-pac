"use client";
import Link from "next/link";
import { DHS_EQUITY_POLICY_SLUG, DHS_EQUITY_POLICY_URL } from "@/lib/ask/policy-evidence";
import { outreachNavigation } from "@/lib/ask/outreach-navigation";
import { useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { AnswerText } from "./answer-text";
import { captureScreen, keepForAskPage } from "@/lib/ask/screen-context";
import { ASK_REVIEW_DRAFT_KEY, askFeedbackKey, readAskReviewDraft } from "@/lib/learning/applied-learning";

type Citation = { n: number; slug: string; title: string; parentTitle: string | null; excerpt: string; sourceUrl: string | null };
type Related = { slug: string; title: string };
type Turn = { question: string; answer: string; citations: Citation[]; outcome: string; related?: Related[]; followUps?: string[]; attachmentTitle?: string; attachmentNote?: string };

/** While an answer is being written, the suggested questions at its end are held back; they appear as choices when it is finished. */
const visibleWhileWriting = (text: string) => text.split(/^[ \t]*[*_#]*[ \t]*Questions to explore next/im)[0];

const PENDING = "ask-pending-question";

/** How-to notes stay available to screen readers and off the page (owner, 2026-12-01). */
const SCREEN_READER_ONLY: React.CSSProperties = { position: "absolute", width: 1, height: 1, margin: -1, padding: 0, overflow: "hidden", clip: "rect(0 0 0 0)", clipPath: "inset(50%)", whiteSpace: "nowrap", border: 0 };

export function AskForm({ reviewBeforeSend = false, compact = false, initialQuestion = "", returnTarget, leadershipModule, learningTopic }: { reviewBeforeSend?: boolean; compact?: boolean; initialQuestion?: string; leadershipModule?: string; learningTopic?: "tone-policing" | "intercultural-communication" | "community-intersectionality"; returnTarget?: { kind: "practice" | "resource" | "community"; id: string; href: string } }) {
  const router = useRouter();
  const [question, setQuestion] = useState(initialQuestion);
  const [turns, setTurns] = useState<Turn[]>([]);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [status, setStatus] = useState("");
  const form = useRef<HTMLFormElement>(null);
  const fileInput = useRef<HTMLInputElement>(null);
  const [file, setFile] = useState<File | null>(null);
  const [attachment, setAttachment] = useState<{ title: string; text: string; note?: string } | null>(null);
  const pendingSubmit = useRef<string | null>(null);
  // A question carried over from another page is asked once, then forgotten.
  useEffect(() => {
    if (compact) return;
    if (reviewBeforeSend) {
      // A deliberate new draft supersedes old carried-over questions and review drafts.
      try { sessionStorage.removeItem(PENDING); sessionStorage.removeItem(ASK_REVIEW_DRAFT_KEY); } catch { /* storage is optional */ }
      pendingSubmit.current = null;
      return;
    }
    let pending: string | null = null; let reviewDraft: string | null = null;
    try { reviewDraft = sessionStorage.getItem(ASK_REVIEW_DRAFT_KEY); sessionStorage.removeItem(ASK_REVIEW_DRAFT_KEY); pending = sessionStorage.getItem(PENDING); sessionStorage.removeItem(PENDING); } catch { /* nothing carried over */ }
    if (reviewDraft) {
      const draft = readAskReviewDraft(reviewDraft);
      if (draft) { setQuestion(draft.question); if (draft.attachment) setAttachment(draft.attachment); }
      else setError("The review draft could not be opened. Return to your work and try again.");
    } else if (pending) { pendingSubmit.current = pending; setQuestion(pending); }
  }, [compact, reviewBeforeSend]);
  // A suggested question is asked once the box shows it, so the question asked is the one chosen.
  useEffect(() => {
    if (pendingSubmit.current && question === pendingSubmit.current) {
      pendingSubmit.current = null;
      form.current?.requestSubmit();
    }
  }, [question]);

  async function submit(event: React.FormEvent) {
    event.preventDefault();
    const q = question.trim();
    if (busy) return;
    if (!q) { setError("Type your question first, then choose Ask."); form.current?.querySelector<HTMLTextAreaElement>("textarea")?.focus(); return; }
    // The question travels to the Ask page inside this browser tab only, never in the web address, so it does not
    // reach server logs or browser history.
    if (compact) { keepForAskPage(); try { sessionStorage.setItem(PENDING, q); } catch { setError("Your browser could not carry the question to Ask. Copy it and open Ask from the navigation."); return; } router.push(leadershipModule ? `/ask?leadershipModule=${encodeURIComponent(leadershipModule)}` : learningTopic ? `/ask?learningTopic=${learningTopic}` : "/ask"); return; }
    setBusy(true); setError(""); setStatus(file && !attachment ? "Reading your attachment…" : "Finding relevant resources and preparing an answer…");
    const earlier = turns;
    let currentAttachment = attachment;
    // The answer is shown as it is written; the finished answer, with its checked sources, replaces it at the end.
    const show = (answer: string, citations: Citation[] = [], outcome = "writing", related: Related[] = [], followUps: string[] = []) => setTurns([...earlier, { question: q, answer, citations, outcome, related, followUps, ...(currentAttachment ? { attachmentTitle: currentAttachment.title, attachmentNote: currentAttachment.note } : {}) }]);
    try {
      let material = attachment;
      if (file && !material) {
        if (file.size > 20 * 1024 * 1024 || !file.size) throw new Error("Choose a nonempty file no larger than 20 MB.");
        const body = new FormData(); body.append("file", file);
        const read = await fetch("/api/ask-attachment?for=ask", { method: "POST", body });
        const data = await read.json().catch(() => ({}));
        if (!read.ok || typeof data.source?.text !== "string" || !data.source.text.trim()) throw new Error(data.error || "The attachment could not be read. Try another file.");
        material = { title: data.source.title, text: data.source.text, ...(data.note ? { note: data.note } : {}) };
        setAttachment(material);
        currentAttachment = material;
        setStatus("Attachment read. Preparing your answer…");
      }
      const screen = captureScreen();
      const response = await fetch("/api/ask", { method: "POST", headers: { "content-type": "application/json", accept: "application/x-ndjson" },
        body: JSON.stringify({ question: q, history: earlier.slice(-3).map(t => ({ question: t.question, answer: t.answer })), ...(material ? { attachment: material } : {}), ...(leadershipModule ? { leadershipModule } : {}), ...(learningTopic ? { learningTopic } : {}), ...(screen ? { screen } : {}) }) });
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
        if (event.type === "text") { written += event.delta; show(visibleWhileWriting(written)); }
        else if (event.type === "restart") { written = ""; show(""); }
        else if (event.type === "done") { finished = true; show(event.answer, event.citations, event.outcome, event.related ?? [], Array.isArray(event.followUps) ? event.followUps.filter((f: unknown): f is string => typeof f === "string").slice(0, 3) : []); }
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

  const [actionNote, setActionNote] = useState<{ turn: number; text: string } | null>(null);
  /** The answer as plain text, with its sources, ready to paste into an email, a document or a message. */
  function answerAsText(turn: Turn) {
    const answer = turn.answer.replace(/\s*\[(\d+)\]/g, " [$1]").trim();
    const sources = turn.citations.map(c => `[${c.n}] ${c.parentTitle ? `${c.parentTitle} › ` : ""}${c.title} — ${c.slug === DHS_EQUITY_POLICY_SLUG ? (c.sourceUrl || DHS_EQUITY_POLICY_URL) : window.location.origin + "/r/" + c.slug}`);
    return [turn.question, "", answer, ...(sources.length ? ["", "Sources", ...sources] : [])].join("\n");
  }
  async function copyAnswer(turn: Turn, i: number) {
    try { await navigator.clipboard.writeText(answerAsText(turn)); setActionNote({ turn: i, text: "Copied. You can paste the answer and its sources wherever you need them." }); }
    catch { setActionNote({ turn: i, text: "This browser didn't allow copying. You can select the answer text and copy it instead." }); }
  }
  async function shareAnswer(turn: Turn, i: number) {
    const text = answerAsText(turn);
    if (typeof navigator.share === "function") {
      try { await navigator.share({ title: turn.question, text }); setActionNote(null); return; }
      catch (e) { if (e instanceof DOMException && e.name === "AbortError") return; }
    }
    try { await navigator.clipboard.writeText(text); setActionNote({ turn: i, text: "Copied, so you can paste it into an email, a chat or a document to share it." }); }
    catch { setActionNote({ turn: i, text: "This browser didn't allow sharing. You can select the answer text and copy it instead." }); }
  }

  /** Choosing a suggested question asks it straight away, keeping the conversation. */
  function askNext(next: string) {
    if (busy) return;
    pendingSubmit.current = next;
    setQuestion(next);
  }

  function bringFeedback(turn: Turn) {
    if (!returnTarget) return;
    if (!turn.answer.trim() || turn.answer.length > 12000) { setError("This answer is too long to carry back. Copy the parts you want to use."); return; }
    const sources = turn.citations.slice(0, 8).filter(citation => /^[a-z0-9][a-z0-9-]{0,199}$/i.test(citation.slug)).map(citation => {
      const page = citation.slug === DHS_EQUITY_POLICY_SLUG && citation.sourceUrl?.startsWith(DHS_EQUITY_POLICY_URL + "#page=")
        ? Number(citation.sourceUrl.slice((DHS_EQUITY_POLICY_URL + "#page=").length)) : undefined;
      return { n: citation.n, title: citation.parentTitle ? `${citation.parentTitle} — ${citation.title}` : citation.title,
        slug: citation.slug, ...(page && Number.isInteger(page) && page >= 1 && page <= 9 ? { policyPage: page } : {}) };
    });
    try { sessionStorage.setItem(askFeedbackKey(returnTarget.kind, returnTarget.id), JSON.stringify({ text: turn.answer, sources })); }
    catch { setError("This browser could not carry the feedback back. Copy the parts you want to use."); return; }
    window.location.assign(returnTarget.href);
  }

  // data-ask-panel keeps the conversation itself out of what Ask reads from the page.
  return <div data-ask-panel>
    {turns.map((turn, i) => <article className="answer" key={i} aria-labelledby={`answer-${i}`} aria-busy={busy && i === turns.length - 1}>
      <h2 id={`answer-${i}`} tabIndex={-1}>{turn.question}</h2>
      {turn.attachmentTitle ? <p className="meta">Attachment reviewed: {turn.attachmentTitle}{turn.attachmentNote ? ` — ${turn.attachmentNote}` : ""}</p> : null}
      <AnswerText text={turn.answer} turn={i} />
      {turn.outcome !== "writing" && outreachNavigation(turn.question, turns[i - 1]?.question).map(link =>
        <p key={link.href}><a href={link.href} target="_blank" rel="noopener noreferrer">{link.title}{link.title === "DHS Equity Policy" ? " (PDF, new tab)" : " (new tab)"}</a></p>)}
      {turn.citations.length ? <div className="sources"><h3>Sources</h3><ol>{turn.citations.map(c => <li key={c.n} id={`source-${i}-${c.n}`} tabIndex={-1} value={c.n}>
        {c.slug === DHS_EQUITY_POLICY_SLUG
          ? <a href={c.sourceUrl || DHS_EQUITY_POLICY_URL} target="_blank" rel="noopener noreferrer">{c.title} (PDF, new tab)</a>
          : <Link href={`/r/${c.slug}`}>{c.parentTitle ? `${c.parentTitle} › ` : ""}{c.title}</Link>}
        {c.sourceUrl && c.slug !== DHS_EQUITY_POLICY_SLUG ? <> · <a href={c.sourceUrl} rel="noreferrer" aria-label={`Original source: ${c.title}`}>original source</a></> : null}
        <blockquote>{c.excerpt}</blockquote>
      </li>)}</ol></div> : null}
      {returnTarget && i === turns.length - 1 && !busy ? <p><button type="button" className="button secondary" onClick={() => bringFeedback(turn)}>Bring feedback back to my work</button></p> : null}
      {turn.outcome !== "writing" && !(busy && i === turns.length - 1) ? <div className="answer-actions">
        <button type="button" className="button secondary" onClick={() => void copyAnswer(turn, i)}>Copy answer</button>
        <button type="button" className="button secondary" onClick={() => void shareAnswer(turn, i)}>Share</button>
        <p className="meta" role="status" aria-live="polite">{actionNote?.turn === i ? actionNote.text : ""}</p>
      </div> : null}
      {turn.followUps?.length && i === turns.length - 1 && !busy ? <div className="ask-followups"><h3>You might also ask</h3><ul>{turn.followUps.map(f => <li key={f}><button type="button" onClick={() => askNext(f)}>{f}</button></li>)}</ul></div> : null}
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
      {!compact ? <div style={{ marginTop: ".75rem" }}>
        <input ref={fileInput} type="file" id="ask-attachment" aria-label="Choose a file to attach" accept=".pdf,.docx,.pptx,.xlsx,.csv,.tsv,.txt,.png,.jpg,.jpeg,.webp,.mp3,.wav,.m4a,.mp4,.webm" style={{ position: "absolute", width: 1, height: 1, opacity: 0, pointerEvents: "none" }} tabIndex={-1} onChange={event => { const next = event.target.files?.[0] ?? null; setFile(next); setAttachment(null); setError(""); }} />
        <button type="button" className="button" onClick={() => fileInput.current?.click()} aria-label="Attach a file" title="Attach a file" aria-describedby="ask-attachment-help" disabled={busy}><svg aria-hidden="true" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" style={{ verticalAlign: "middle" }}><path d="M21 11.5 12.4 20a5.5 5.5 0 0 1-7.8-7.8l8.9-8.9a3.5 3.5 0 0 1 5 5l-9 9a1.5 1.5 0 0 1-2.1-2.1l8.2-8.2" /></svg></button>
        {file || attachment ? <span> {file?.name ?? attachment?.title} <button type="button" onClick={() => { setFile(null); setAttachment(null); if (fileInput.current) fileInput.current.value = ""; }} disabled={busy}>Remove attachment</button></span> : null}
        {!file && attachment ? <details className="transcript" open><summary>Review your working notes</summary><label htmlFor="ask-working-notes">Notes for Ask to review</label><textarea id="ask-working-notes" rows={10} maxLength={4800000} value={attachment.text} disabled={busy} onChange={event => setAttachment({ ...attachment, text: event.target.value })} /></details> : null}
        <p className="meta" id="ask-attachment-help" style={SCREEN_READER_ONLY}>You can add a document, image, audio or video file (up to 20 MB) for Ask to read alongside your question. Please use only public or de-identified material. For audio and video, Ask listens to the first five minutes.</p>
        {attachment?.note ? <p className="meta">{attachment.note}</p> : null}
      </div> : null}
      <p className="meta" id="ask-help" style={SCREEN_READER_ONLY}>Tell Ask about the work or decision you'd like help with. Please leave out names, case details and other private information.</p>
      <p className="meta" id="ask-keyboard" style={SCREEN_READER_ONLY}>Press Enter to ask, or Shift+Enter to start a new line.</p>
      <p className="meta" role="status" aria-live="polite" aria-atomic="true">{status}</p>
      {!busy && turns.length > 0 ? <p><a href={`#answer-${turns.length - 1}`}>Read latest answer</a></p> : null}
      {error ? <p id="ask-error" className="error" role="alert">{error}</p> : null}
    </form>
  </div>;
}
