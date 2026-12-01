"use client";
import Link from "next/link";
import { DHS_EQUITY_POLICY_SLUG, DHS_EQUITY_POLICY_URL } from "@/lib/ask/policy-evidence";
import { outreachNavigation } from "@/lib/ask/outreach-navigation";
import { useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { AnswerText } from "./answer-text";
import "./ask-chat.css";
import { KellySpeaker, Listener, speechRecognitionAvailable } from "./ask-speech";
import { captureScreen, keepForAskPage } from "@/lib/ask/screen-context";
import { ASK_REVIEW_DRAFT_KEY, askFeedbackKey, readAskReviewDraft } from "@/lib/learning/applied-learning";

type Citation = { n: number; slug: string; title: string; parentTitle: string | null; excerpt: string; sourceUrl: string | null };
type Related = { slug: string; title: string };
type Turn = { question: string; answer: string; citations: Citation[]; outcome: string; related?: Related[]; followUps?: string[]; attachmentTitle?: string; attachmentNote?: string };

/** While an answer is being written, the suggested questions at its end are held back; they appear as choices when it is finished. */
const visibleWhileWriting = (text: string) => text.split(/^[ \t]*[*_#]*[ \t]*Questions to explore next/im)[0];

const PENDING = "ask-pending-question";

export function AskForm({ reviewBeforeSend = false, compact = false, initialQuestion = "", returnTarget, leadershipModule, learningTopic }: { reviewBeforeSend?: boolean; compact?: boolean; initialQuestion?: string; leadershipModule?: string; learningTopic?: "tone-policing" | "intercultural-communication" | "community-intersectionality"; returnTarget?: { kind: "practice" | "resource" | "community"; id: string; href: string } }) {
  const router = useRouter();
  const [question, setQuestion] = useState(initialQuestion);
  const [turns, setTurns] = useState<Turn[]>([]);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [status, setStatus] = useState("");
  // One conversation for typing and talking (owner, 2026-11-30). Talking turns on spoken answers in the Kelly voice.
  const [voiceOn, setVoiceOn] = useState(false);
  const [speaking, setSpeaking] = useState(false);
  const [canTalk, setCanTalk] = useState(false);
  const voiceOnRef = useRef(false);
  const speakingRef = useRef(false);
  const busyRef = useRef(false);
  const speaker = useRef<KellySpeaker | null>(null);
  const listener = useRef<Listener | null>(null);
  useEffect(() => { setCanTalk(speechRecognitionAvailable()); }, []);
  useEffect(() => () => { speaker.current?.stop(); listener.current?.pause(); }, []);
  function listenAgain() {
    if (!voiceOnRef.current || busyRef.current || speakingRef.current) return;
    listener.current?.start();
  }
  function ensureVoice() {
    if (!speaker.current) speaker.current = new KellySpeaker(on => { speakingRef.current = on; setSpeaking(on); if (!on) setTimeout(listenAgain, 600); }, () => setError("The voice couldn't finish this answer. The written answer is above."));
    if (!listener.current) listener.current = new Listener(text => setQuestion(text), text => { pendingSubmit.current = text; setQuestion(text); }, message => { setError(message); setVoiceOn(false); voiceOnRef.current = false; });
  }
  function toggleTalk() {
    ensureVoice();
    if (voiceOnRef.current) { voiceOnRef.current = false; setVoiceOn(false); listener.current?.pause(); speaker.current?.stop(); return; }
    speaker.current!.unlock(); setError("");
    voiceOnRef.current = true; setVoiceOn(true);
    if (!busyRef.current) listener.current!.start();
  }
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
    if (!q) { setError("Type or say your question first."); form.current?.querySelector<HTMLTextAreaElement>("textarea")?.focus(); return; }
    // The question travels to the Ask page inside this browser tab only, never in the web address, so it does not
    // reach server logs or browser history.
    if (compact) { keepForAskPage(); try { sessionStorage.setItem(PENDING, q); } catch { setError("Your browser could not carry the question to Ask. Copy it and open Ask from the navigation."); return; } router.push(leadershipModule ? `/ask?leadershipModule=${encodeURIComponent(leadershipModule)}` : learningTopic ? `/ask?learningTopic=${learningTopic}` : "/ask"); return; }
    setBusy(true); busyRef.current = true; setError(""); setStatus(file && !attachment ? "Reading your attachment…" : "Thinking…");
    listener.current?.pause(); speaker.current?.stop();
    const speak = voiceOnRef.current;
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
        body: JSON.stringify({ question: q, ...(speak ? { spoken: true } : {}), history: earlier.slice(-3).map(t => ({ question: t.question, answer: t.answer })), ...(material ? { attachment: material } : {}), ...(leadershipModule ? { leadershipModule } : {}), ...(learningTopic ? { learningTopic } : {}), ...(screen ? { screen } : {}) }) });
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
        else if (event.type === "done") { finished = true; if (speak) void speaker.current?.speak(visibleWhileWriting(String(event.answer ?? written))); show(event.answer, event.citations, event.outcome, event.related ?? [], Array.isArray(event.followUps) ? event.followUps.filter((f: unknown): f is string => typeof f === "string").slice(0, 3) : []); }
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
      setStatus("Answer ready.");
    } catch (e) { speaker.current?.stop(); setTurns(earlier); setStatus(""); setError(e instanceof Error ? e.message : "An answer could not be completed. Please try again."); }
    finally {
      setBusy(false); busyRef.current = false;
      if (!speak) setTimeout(listenAgain, 300);
    }
  }

  const [actionNote, setActionNote] = useState<{ turn: number; text: string } | null>(null);
  /** The answer as plain text, with its sources, ready to paste into an email, a document or a message. */
  function answerAsText(turn: Turn) {
    const answer = turn.answer.replace(/\s*\[(\d+)\]/g, " [$1]").trim();
    const sources = turn.citations.map(c => `[${c.n}] ${c.parentTitle ? `${c.parentTitle} › ` : ""}${c.title} — ${c.slug === DHS_EQUITY_POLICY_SLUG ? (c.sourceUrl || DHS_EQUITY_POLICY_URL) : window.location.origin + "/r/" + c.slug}`);
    return [turn.question, "", answer, ...(sources.length ? ["", "Sources", ...sources] : [])].join("\n");
  }
  async function copyAnswer(turn: Turn, i: number) {
    try { await navigator.clipboard.writeText(answerAsText(turn)); setActionNote({ turn: i, text: "Copied" }); }
    catch { setActionNote({ turn: i, text: "Copy isn't available here" }); }
  }
  async function shareAnswer(turn: Turn, i: number) {
    const text = answerAsText(turn);
    if (typeof navigator.share === "function") {
      try { await navigator.share({ title: turn.question, text }); setActionNote(null); return; }
      catch (e) { if (e instanceof DOMException && e.name === "AbortError") return; }
    }
    try { await navigator.clipboard.writeText(text); setActionNote({ turn: i, text: "Copied" }); }
    catch { setActionNote({ turn: i, text: "Share isn't available here" }); }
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
  const clip = <svg aria-hidden="true" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><path d="M21 11.5 12.4 20a5.5 5.5 0 0 1-7.8-7.8l8.9-8.9a3.5 3.5 0 0 1 5 5l-9 9a1.5 1.5 0 0 1-2.1-2.1l8.2-8.2" /></svg>;
  const fileButton = <>
    <input ref={fileInput} type="file" id="ask-attachment" aria-label="Attach a file" accept=".pdf,.doc,.docx,.ppt,.pptx,.xls,.xlsx,.csv,.tsv,.txt,.md,.rtf,.html,.htm,.json" className="ask-hidden-input" tabIndex={-1} onChange={event => { const next = event.target.files?.[0] ?? null; setFile(next); setAttachment(null); setError(""); }} />
    <button type="button" className="ask-icon" onClick={() => fileInput.current?.click()} aria-label="Attach a file" title="Attach" disabled={busy}>{clip}</button>
  </>;

  if (compact) return <form ref={form} onSubmit={submit} data-ask-panel style={{ marginTop: "1.25rem", maxWidth: "48rem" }}>
    <label htmlFor="ask-question">Ask a question</label>
    <div className="ask-box">
      <textarea id="ask-question" value={question} onChange={e => setQuestion(e.target.value)} maxLength={2000} required aria-invalid={error && !question.trim() ? true : undefined}
        onKeyDown={e => { if (e.key === "Enter" && !e.shiftKey && !e.nativeEvent.isComposing) { e.preventDefault(); e.currentTarget.form?.requestSubmit(); } }} />
      <button className="button" type="submit">Ask</button>
    </div>
    {error ? <p id="ask-error" className="error" role="alert">{error}</p> : null}
  </form>;

  const last = turns.length - 1;
  const mic = <svg aria-hidden="true" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round"><rect x="9" y="3" width="6" height="11" rx="3" /><path d="M5 11a7 7 0 0 0 14 0M12 18v3" /></svg>;
  const micOff = <svg aria-hidden="true" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round"><rect x="9" y="3" width="6" height="11" rx="3" /><path d="M5 11a7 7 0 0 0 14 0M12 18v3M4 4l16 16" /></svg>;
  const send = <svg aria-hidden="true" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M12 19V5M5 12l7-7 7 7" /></svg>;
  return <div data-ask-panel className="ask-chat">
    <form ref={form} onSubmit={submit} className="ask-composer">
      <label htmlFor="ask-question" className="ask-sr">Ask anything</label>
      <textarea id="ask-question" value={question} onChange={e => setQuestion(e.target.value)} maxLength={2000} rows={2}
        aria-describedby={error ? "ask-error" : undefined} aria-invalid={error && !question.trim() ? true : undefined}
        placeholder={speaking ? "Speaking…" : voiceOn ? "Listening…" : "Ask anything. Leave out names and case details."}
        onKeyDown={e => { if (e.key === "Enter" && !e.shiftKey && !e.nativeEvent.isComposing) { e.preventDefault(); e.currentTarget.form?.requestSubmit(); } }} />
      <div className="ask-composer-row">
        {file || attachment ? <span className="ask-attached">{clip} {file?.name ?? attachment?.title}<button type="button" className="ask-remove" aria-label="Remove attachment" onClick={() => { setFile(null); setAttachment(null); if (fileInput.current) fileInput.current.value = ""; }} disabled={busy}>×</button></span> : null}
        <span className="ask-sr" role="status" aria-live="polite" aria-atomic="true">{status}</span>
        <span className="ask-icons">
          {fileButton}
          {canTalk ? <button type="button" className={voiceOn ? "ask-icon ask-mic ask-mic-on" : "ask-icon ask-mic"} aria-pressed={voiceOn} onClick={toggleTalk}
            aria-label={speaking ? "Stop speaking" : voiceOn ? "Stop listening" : "Talk"} title={speaking ? "Stop" : voiceOn ? "Stop listening" : "Talk"}>{voiceOn ? micOff : mic}</button> : null}
          <button className="ask-icon ask-send" type="submit" aria-disabled={busy} aria-label="Send" title="Send">{send}</button>
        </span>
      </div>
      {error ? <p id="ask-error" className="error" role="alert">{error}</p> : null}
    </form>
    {turns.length ? <div className="ask-chat-log" role="log" aria-label="Conversation" aria-busy={busy}>
      {turns.map((_, n) => {
        const i = turns.length - 1 - n, turn = turns[i];
        const writing = busy && i === last;
        return <article className="ask-turn" key={i} aria-labelledby={`answer-${i}`}>
          <p className="ask-you" id={`answer-${i}`} tabIndex={-1}>{turn.question}{turn.attachmentTitle ? <span className="ask-attached">{clip} {turn.attachmentTitle}</span> : null}</p>
          <div className="ask-reply">
            {turn.answer ? <AnswerText text={turn.answer} turn={i} /> : <p className="ask-thinking">{status || "Thinking…"}</p>}
            {turn.attachmentNote ? <p className="ask-note">{turn.attachmentNote}</p> : null}
            {turn.outcome !== "writing" && !writing ? <div className="ask-tools">
              <button type="button" onClick={() => void copyAnswer(turn, i)}>Copy</button>
              <button type="button" onClick={() => void shareAnswer(turn, i)}>Share</button>
              {returnTarget && i === last ? <button type="button" onClick={() => bringFeedback(turn)}>Use in my work</button> : null}
              <span role="status" aria-live="polite">{actionNote?.turn === i ? actionNote.text : ""}</span>
            </div> : null}
            {turn.followUps?.length && i === last && !busy ? <div className="ask-next" role="group" aria-label="Next questions">{turn.followUps.map((f, k) =>
              <button type="button" key={f} className={k === 0 ? "ask-recommended" : undefined} onClick={() => askNext(f)}>{k === 0 ? <span className="ask-badge">Recommended</span> : null}{f}</button>)}</div> : null}
            {turn.outcome !== "writing" ? (() => { const guides = outreachNavigation(turn.question, turns[i - 1]?.question); return guides.length ? <ul className="ask-links" aria-label="Guides">{guides.map(link => <li key={link.href}><a href={link.href} target="_blank" rel="noopener noreferrer">{link.title}</a></li>)}</ul> : null; })() : null}
            {turn.citations.length ? <details className="ask-sources"><summary>Sources ({turn.citations.length})</summary><ol>{turn.citations.map(c => <li key={c.n} id={`source-${i}-${c.n}`} tabIndex={-1} value={c.n}>
              {c.slug === DHS_EQUITY_POLICY_SLUG
                ? <a href={c.sourceUrl || DHS_EQUITY_POLICY_URL} target="_blank" rel="noopener noreferrer">{c.title} (PDF)</a>
                : <Link href={`/r/${c.slug}`}>{c.parentTitle ? `${c.parentTitle} › ` : ""}{c.title}</Link>}
              {c.sourceUrl && c.slug !== DHS_EQUITY_POLICY_SLUG ? <> · <a href={c.sourceUrl} rel="noreferrer" aria-label={`Original source: ${c.title}`}>original</a></> : null}
              <blockquote>{c.excerpt}</blockquote>
            </li>)}</ol></details> : null}
            {turn.related?.length ? <details className="ask-sources"><summary>Read next</summary><ul>{turn.related.map(r => <li key={r.slug}><Link href={`/r/${r.slug}`}>{r.title}</Link></li>)}</ul></details> : null}
          </div>
        </article>;
      })}
    </div> : null}
  </div>;
}
