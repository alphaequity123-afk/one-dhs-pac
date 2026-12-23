"use client";
import { plainAnswerText } from "@/lib/ask/answer-display";
import Link from "next/link";
import type { AskNavigation } from "@/lib/ask/policy-navigation";
import { askCitationHref, isEquityPolicyCitation, isResearchCitation, isWebCitation } from "@/lib/ask/citation-href";
import { useEffect, useRef, useState } from "react";
import { AnswerText } from "./answer-text";
import "./ask-chat.css";
import { Listener } from "./ask-speech";
import { AskReader } from "./ask-reader";
import { captureScreen } from "@/lib/ask/screen-context";
import { stageMessage } from "@/lib/ask/stage-messages";
import { MAX_ASK_FEEDBACK_SOURCES, ASK_REVIEW_DRAFT_KEY, askFeedbackKey, readAskReviewDraft } from "@/lib/learning/applied-learning";

type Citation = { n: number; slug: string; title: string; parentTitle: string | null; excerpt: string; sourceUrl: string | null; openAccessUrl?: string | null };
type Related = { slug: string; title: string };
type Turn = { question: string; answer: string; citations: Citation[]; outcome: string; navigation?: AskNavigation[]; related?: Related[]; followUps?: string[]; attachmentTitle?: string; attachmentNote?: string };

/** While an answer is being written, the suggested questions at its end are held back; they appear as choices when it is finished. */
const visibleWhileWriting = (text: string) => text.split(/^[ \t]*[*_#]*[ \t]*Questions to explore next/im)[0];

const PENDING = "ask-pending-question";
/** The longest question Ask accepts. The server applies the same limit. */
const MAX_QUESTION = 2000;
const SHORTENED = "Your question was shortened to 2,000 characters, the most Ask can take. Check how it ends before you send it.";

export function AskForm({ automaticVoice = false, reviewBeforeSend = false, compact = false, initialQuestion = "", returnTarget, leadershipModule, learningTopic, screenContext }: { automaticVoice?: boolean; screenContext?: { path: string; title: string; text: string }; reviewBeforeSend?: boolean; compact?: boolean; initialQuestion?: string; leadershipModule?: string; learningTopic?: string; returnTarget?: { kind: "practice" | "resource" | "community"; id: string; href: string } }) {
  const [question, setQuestion] = useState(initialQuestion);
  const [turns, setTurns] = useState<Turn[]>([]);
  const [busy, setBusy] = useState(false);
  const [ready, setReady] = useState(false);
  useEffect(() => { setReady(true); }, []);
  const [error, setError] = useState("");
  const [status, setStatus] = useState("");
  // A plain note under the question box, such as when a long question was shortened. It is shown on the page and
  // also sent to the status region, so it is read aloud once without moving focus.
  const [note, setNote] = useState("");
  const tell = (text: string) => { setNote(text); setStatus(text); };
  /** Text typed, pasted or dictated into the box. Nothing beyond the limit is dropped without saying so, and an earlier error clears once the person edits. */
  function takeQuestion(text: string) {
    setError("");
    if (text.length > MAX_QUESTION) { setQuestion(text.slice(0, MAX_QUESTION)); tell(SHORTENED); return; }
    setQuestion(text);
    if (note === SHORTENED && text.length < MAX_QUESTION) tell("");
  }
  // Ask (owner, 2026-12-01): the person can speak and see their words typed into the box, then send them; each
  // written answer can be read aloud in John's approved voice (owner, 2026-12-20: John is the voice of Ask; no other voice stands in for him). There is no live voice conversation.
  const [dictating, setDictating] = useState(false);
  const [reading, setReading] = useState<number | null>(null);
  const [autoRead, setAutoRead] = useState(automaticVoice);
  const nextSpeech = useRef(false);
  const speechVersion = useRef(0);
  const speakingTurn = useRef(0);
  useEffect(() => {
    if (automaticVoice) {
      try { setAutoRead(localStorage.getItem("dsd-ask-auto-read") !== "off"); } catch { /* optional */ }
    }
  }, [automaticVoice]);
  const speaker = useRef<AskReader | null>(null);
  const listener = useRef<Listener | null>(null);
  // The Ask page exists to take a question, so the cursor starts in the box. Only there:
  // the compact Ask that sits at the foot of every other page must not steal focus from
  // the page the person came to read, and must not move a screen reader mid-document.
  useEffect(() => {
    if (compact) return;
    form.current?.querySelector<HTMLTextAreaElement>("textarea")?.focus({ preventScroll: true });
  }, [compact]);
  useEffect(() => () => { speechVersion.current++; speaker.current?.stop(); listener.current?.pause(); }, []);
  /** Dictation writes the person's words into the box as they speak. It never sends them; the person does. */
  function toggleDictation() {
    if (dictating) { listener.current?.pause(); setDictating(false); return; }
    setError("");
    getReady();
    stopReading();
    const before = question.trim();
    const join = (text: string) => before ? `${before} ${text}` : text;
    listener.current = new Listener(text => takeQuestion(join(text)), text => { takeQuestion(join(text)); setDictating(false); }, message => { setError(message); setDictating(false); }, 4000);
    listener.current.start();
    // Where the browser has no speech recognition, starting reports that in the message area and nothing is listening.
    setDictating(listener.current.listening);
  }
  function stopReading() {
    speechVersion.current++;
    nextSpeech.current = false;
    speaker.current?.stop();
    setReading(null);
    setActionNote(null);
  }
  function speechError() {
    setReading(null);
    setActionNote({ turn: speakingTurn.current, text: "Audio couldn’t start. Select Listen to try again." });
  }
  function prepareSpeaker() {
    voice().unlock();
  }
  /** John, for every answer in Ask (lib/voice-areas.ts). */
  function voice() { return speaker.current ??= new AskReader(on => { if (!on) setReading(null); }, speechError, () => setActionNote(null)); }
  // Unlock audio in the initiating gesture. A page-load requestSubmit must stay silent.
  function armSpeech() {
    nextSpeech.current = automaticVoice && autoRead;
    if (nextSpeech.current) {
      try { prepareSpeaker(); } catch { /* Report missing audio after the answer arrives. */ }
    }
  }
  // John and the library search are made ready when the person turns to Ask, so the first question is as quick as the next.
  const warmed = useRef(false);
  function getReady() {
    if (warmed.current) return;
    warmed.current = true;
    try { voice().warm(); } catch { /* Ask works without it. */ }
  }
  useEffect(() => { if (!compact) getReady(); }, [compact]);
  function startReading(text: string, i: number) {
    speakingTurn.current = i;
    try {
      prepareSpeaker();
      setActionNote({ turn: i, text: "Preparing John’s voice… The written answer is ready to read." });
      setReading(i);
      speaker.current!.speak(text);
    } catch { speechError(); }
  }
  /** The answer is complete: John reads what is left of it, or says that he is still getting ready. */
  function finishReading(text: string, i: number) {
    if (!text.trim()) { stopReading(); return; }
    if (!speaker.current?.heard) setActionNote({ turn: i, text: "Preparing John’s voice… The written answer is ready to read." });
    speaker.current?.finish(text);
  }
  function readAloud(turn: Turn, i: number) {
    stopReading();
    if (reading !== i) startReading(turn.answer, i);
  }
  const form = useRef<HTMLFormElement>(null);
  const pendingSubmit = useRef<string | null>(null);
  const fileInput = useRef<HTMLInputElement>(null);
  const [file, setFile] = useState<File | null>(null);
  const [attachment, setAttachment] = useState<{ title: string; text: string; note?: string } | null>(null);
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
  useEffect(() => {
    if (pendingSubmit.current && question === pendingSubmit.current) {
      pendingSubmit.current = null;
      form.current?.requestSubmit();
    }
  }, [question]);

  /**
   * Sending disables the Send button and removes the suggested questions, so the control the person just used
   * goes away. Focus returns to the question box, as it does when they press Enter there, instead of dropping
   * to the top of the page. It moves only when focus was in Ask or nowhere, never away from something else the
   * person is using, and not on touch-first devices, where it would only reopen the on-screen keyboard.
   */
  function keepFocusInAsk() {
    const active = document.activeElement;
    if (active && active !== document.body && !form.current?.closest("[data-ask-panel]")?.contains(active)) return;
    if (window.matchMedia?.("(hover: none) and (pointer: coarse)").matches) return;
    form.current?.querySelector<HTMLTextAreaElement>("textarea")?.focus();
  }

  // The request for the answer being written, so the person can stop it.
  const request = useRef<AbortController | null>(null);
  const stoppedByPerson = useRef(false);
  /** Stops the answer in progress. Whatever was already written stays on the page, marked as stopped. */
  function stopAnswer() {
    if (!request.current) return;
    stoppedByPerson.current = true;
    request.current.abort();
    keepFocusInAsk();
  }

  async function submit(event: React.FormEvent) {
    event.preventDefault();
    const aloud = nextSpeech.current;
    nextSpeech.current = false;
    const q = question.trim();
    if (busy) return;
    if (!q) { setError("Type or say your question first."); form.current?.querySelector<HTMLTextAreaElement>("textarea")?.focus(); return; }
    keepFocusInAsk();
    setBusy(true); setError(""); setNote(""); setStatus(file && !attachment ? "Reading your attachment…" : "Thinking…");
    listener.current?.pause(); setDictating(false); stopReading();
    const version = speechVersion.current;
    const earlier = turns;
    // John reads along while the answer is written. Selecting Stop, or anything else that ends the reading, ends it for this answer.
    const listening = () => aloud && version === speechVersion.current;
    if (aloud) { speakingTurn.current = earlier.length; setReading(earlier.length); try { voice().begin(); } catch { speechError(); /* The written answer never waits for the voice. */ } }
    const controller = new AbortController();
    request.current = controller; stoppedByPerson.current = false;
    let written = "";
    const timeout = setTimeout(() => controller.abort(), 310_000);
    let currentAttachment = attachment;
    // The answer is shown as it is written; the finished answer, with its checked sources, replaces it at the end.
    const show = (answer: string, citations: Citation[] = [], outcome = "writing", related: Related[] = [], followUps: string[] = [], navigation: AskNavigation[] = []) => setTurns([...earlier, { question: q, answer, citations, outcome, related, followUps, navigation, ...(currentAttachment ? { attachmentTitle: currentAttachment.title, attachmentNote: currentAttachment.note } : {}) }]);
    try {
      let material = attachment;
      if (file && !material) {
        if (file.size > 20 * 1024 * 1024 || !file.size) throw new Error("Choose a nonempty file no larger than 20 MB.");
        const body = new FormData(); body.append("file", file);
        const read = await fetch("/api/ask-attachment?for=ask", { method: "POST", body, signal: controller.signal });
        const data = await read.json().catch(() => ({}));
        if (!read.ok || typeof data.source?.text !== "string" || !data.source.text.trim()) throw new Error(data.error || "The attachment could not be read. Try another file.");
        material = { title: data.source.title, text: data.source.text, ...(data.note ? { note: data.note } : {}) };
        setAttachment(material);
        currentAttachment = material;
        setStatus("Attachment read. Preparing your answer…");
      }
      const screen = screenContext ?? captureScreen();
      const response = await fetch("/api/ask", { method: "POST", signal: controller.signal, headers: { "content-type": "application/json", accept: "application/x-ndjson" },
        body: JSON.stringify({ question: q, history: earlier.filter(t => t.outcome !== "stopped").slice(-3).map(t => ({ question: t.question, answer: t.answer })), ...(material ? { attachment: material } : {}), ...(leadershipModule ? { leadershipModule } : {}), ...(learningTopic ? { learningTopic } : {}), ...(screen ? { screen } : {}), ...(aloud ? { aloud: true } : {}) }) });
      if (!response.ok || !response.body) {
        const data = await response.json().catch(() => ({}));
        throw new Error(data.error || "An answer could not be completed. Please try again.");
      }
      const reader = response.body.getReader();
      const decoder = new TextDecoder();
      let pending = "", finished = false;
      const handle = (line: string) => {
        if (!line.trim()) return;
        const event = JSON.parse(line);
        if (event.type === "text") { written += event.delta; show(visibleWhileWriting(written)); if (listening()) speaker.current?.follow(written); }
        else if (event.type === "restart") { written = ""; show(""); }
        // The server says where the answer is; the same status line that said "Thinking…" says it in plain words.
        else if (event.type === "stage") { const message = stageMessage(event.stage); if (message) setStatus(message); }
        else if (event.type === "done") { finished = true; if (listening()) finishReading(event.answer, earlier.length); show(event.answer, event.citations, event.outcome, event.related ?? [], Array.isArray(event.followUps) ? event.followUps.filter((f: unknown): f is string => typeof f === "string").slice(0, 3) : [], event.navigation); }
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
    } catch (e) {
      if (aloud) stopReading();
      if (stoppedByPerson.current) {
        // Stopping is the person's choice, not a failure: keep what was written, and keep their question in the box.
        const partial = visibleWhileWriting(written).trim();
        if (partial) { show(partial, [], "stopped"); tell("Stopped. The part already written is shown, and your question is still in the box."); }
        else { setTurns(earlier); tell("Stopped. Your question is still in the box."); }
        return;
      }
      setTurns(earlier); setStatus(""); setError(controller.signal.aborted ? "The answer took too long to complete. Your question is still here so you can try again." : e instanceof Error ? e.message : "An answer could not be completed. Please try again.");
    }
    finally {
      clearTimeout(timeout); request.current = null; setBusy(false);
    }
  }

  const [actionNote, setActionNote] = useState<{ turn: number; text: string } | null>(null);
  /** The answer as plain text, with its sources, ready to paste into an email, a document or a message. */
  function answerAsText(turn: Turn) {
    const answer = plainAnswerText(turn.answer);
    // Sources read as they do on the page, without the "Web:" and "Research:" labels used to sort them.
    const sources = turn.citations.map(c => `\u2022 ${c.parentTitle ? `${c.parentTitle} › ` : ""}${c.title.replace(/^(?:Web|Research):\s*/, "")} — ${new URL(askCitationHref(c), window.location.origin).href}`);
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
    armSpeech();
    keepFocusInAsk();
    pendingSubmit.current = next;
    setQuestion(next);
  }

  function bringFeedback(turn: Turn) {
    if (!returnTarget) return;
    if (!turn.answer.trim() || turn.answer.length > 12000) { setError("This answer is too long to carry back. Copy the parts you want to use."); return; }
    const sources = turn.citations.slice(0, MAX_ASK_FEEDBACK_SOURCES).filter(citation => /^[a-z0-9][a-z0-9-]{0,199}$/i.test(citation.slug)).map(citation => ({ n: citation.n, title: citation.parentTitle ? `${citation.parentTitle} — ${citation.title}` : citation.title, slug: citation.slug, ...(isEquityPolicyCitation(citation.slug) ? { sourceUrl: askCitationHref(citation) } : {}) }));
    try { sessionStorage.setItem(askFeedbackKey(returnTarget.kind, returnTarget.id), JSON.stringify({ text: turn.answer, sources })); }
    catch { setError("This browser could not carry the feedback back. Copy the parts you want to use."); return; }
    window.location.assign(returnTarget.href);
  }

  const clip = <svg aria-hidden="true" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><path d="M21 11.5 12.4 20a5.5 5.5 0 0 1-7.8-7.8l8.9-8.9a3.5 3.5 0 0 1 5 5l-9 9a1.5 1.5 0 0 1-2.1-2.1l8.2-8.2" /></svg>;
  const plus = <svg aria-hidden="true" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round"><path d="M12 5v14M5 12h14" /></svg>;
  const fileButton = <>
    <input ref={fileInput} type="file" id="ask-attachment" aria-hidden="true" accept=".pdf,.doc,.docx,.ppt,.pptx,.xls,.xlsx,.csv,.tsv,.txt,.md,.rtf,.html,.htm,.json" className="ask-hidden-input" tabIndex={-1} onChange={event => { const next = event.target.files?.[0] ?? null; setFile(next); setAttachment(null); setError(""); }} />
    <button type="button" className="ask-icon ask-attach" onClick={() => fileInput.current?.click()} aria-label="Attach a file" title="Attach a file" disabled={busy}>{plus}</button>
  </>;


  const last = turns.length - 1;
  // The count appears only as the question nears the limit, so it does not distract from ordinary questions.
  const nearLimit = question.length >= MAX_QUESTION - 200;
  const mic = <svg aria-hidden="true" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round"><rect x="9" y="3" width="6" height="11" rx="3" /><path d="M5 11a7 7 0 0 0 14 0M12 18v3" /></svg>;
  const stopIcon = <svg aria-hidden="true" width="18" height="18" viewBox="0 0 24 24" fill="currentColor"><rect x="7" y="7" width="10" height="10" rx="1.5" /></svg>;
  const send = <svg aria-hidden="true" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M12 19V5M5 12l7-7 7 7" /></svg>;
  return <div data-ask-panel className="ask-chat">
    <form ref={form} onSubmit={submit} className="ask-composer">
      <label htmlFor="ask-question" className="ask-sr">Ask anything</label>
      <textarea id="ask-question" value={question} onFocus={getReady} onChange={e => takeQuestion(e.target.value)} rows={2}
        aria-describedby={[error ? "ask-error" : "", note ? "ask-note" : "", nearLimit ? "ask-count" : ""].filter(Boolean).join(" ") || undefined} aria-invalid={error && !question.trim() ? true : undefined}
        placeholder={dictating ? "Listening…" : compact ? "Ask about this page. Leave out names and case details." : "Ask anything. Leave out names and case details."}
        onKeyDown={e => { if (e.key === "Enter" && !e.shiftKey && !e.nativeEvent.isComposing) { e.preventDefault(); armSpeech(); e.currentTarget.form?.requestSubmit(); } }} />
      <div className="ask-composer-row">
        <span className="ask-start">
          {fileButton}
          {file || attachment ? <span className="ask-attached">{clip}<span className="ask-attached-name">{file?.name ?? attachment?.title}</span><button type="button" className="ask-remove" aria-label="Remove attachment" onClick={() => { setFile(null); setAttachment(null); if (fileInput.current) fileInput.current.value = ""; }} disabled={busy}>×</button></span> : null}
        </span>
        <span className="ask-sr" role="status" aria-live="polite" aria-atomic="true">{status}</span>
        <span className="ask-icons">
          {dictating ? <span className="ask-listening">Listening…</span> : null}
          <button type="button" className={dictating ? "ask-icon ask-read" : "ask-icon"} aria-pressed={dictating} onClick={toggleDictation} disabled={busy}
            aria-label={dictating ? "Stop dictation" : "Dictate"} title={dictating ? "Stop" : "Dictate"}>{dictating ? stopIcon : mic}</button>
          {/* Stop and Send are separate elements (distinct keys). If one button changed type in place, stopping
              would turn the pressed button into Send before the press finished and send the question again. */}
          {busy
            ? <button key="stop" className="ask-icon ask-send ask-stop" type="button" onClick={stopAnswer} aria-label="Stop this answer" title="Stop">{stopIcon}</button>
            : <button key="send" className="ask-icon ask-send theme-plain" type="submit" onClick={armSpeech} disabled={!ready} aria-disabled={!ready} aria-label="Send" title="Send">{send}</button>}
        </span>
      </div>
      {note ? <p id="ask-note" className="ask-note ask-composer-note">{note}</p> : null}
      {nearLimit ? <p id="ask-count" className="ask-note ask-composer-note">{question.length.toLocaleString("en-US")} of 2,000 characters</p> : null}
      {error ? <p id="ask-error" className="error" role="alert">{error}</p> : null}
      {automaticVoice ? <label style={{ display: "flex", alignItems: "center", gap: "0.5rem", minHeight: "2rem", cursor: "pointer" }}>
        <input type="checkbox" checked={autoRead} onChange={e => {
          const enabled = e.currentTarget.checked;
          setAutoRead(enabled);
          if (!enabled) stopReading();
          try { localStorage.setItem("dsd-ask-auto-read", enabled ? "on" : "off"); } catch { /* optional */ }
        }} />
        Read answers aloud automatically
      </label> : null}
    </form>
    {/* The conversation is not a live region: an answer appears word by word as it is written, and a screen reader
        would announce every few words. The status line above announces each step instead (looking through the
        library, checking current sources, writing, answer ready), and the finished answer is read in place. */}
    {turns.length ? <section className="ask-chat-log" aria-label="Conversation" aria-busy={busy}>
      {turns.map((_, n) => {
        const i = turns.length - 1 - n, turn = turns[i];
        const writing = busy && i === last;
        return <article className="ask-turn" key={i} aria-labelledby={`answer-${i}`} aria-busy={writing || undefined}>
          <p className="ask-you" id={`answer-${i}`} tabIndex={-1}>{turn.question}{turn.attachmentTitle ? <span className="ask-attached">{clip} {turn.attachmentTitle}</span> : null}</p>
          <div className="ask-reply">
            {turn.answer ? <AnswerText text={turn.answer} turn={i} /> : <p className="ask-thinking">{status || "Thinking…"}</p>}
            {turn.attachmentNote ? <p className="ask-note">{turn.attachmentNote}</p> : null}
            {turn.outcome === "stopped" ? <p className="ask-note">You stopped this answer before it was finished, so it has no sources.</p> : null}
            {/* While John reads along, the person can silence him without stopping the answer. */}
            {writing && turn.answer && reading === i ? <div className="ask-tools"><button type="button" className="ask-read" aria-pressed="true" onClick={stopReading}>Stop listening</button></div> : null}
            {turn.outcome !== "writing" && !writing ? <div className="ask-tools">
              <button type="button" className="ask-read" aria-pressed={reading === i} onClick={() => readAloud(turn, i)}>{reading === i ? "Stop listening" : "Listen"}</button>
              <button type="button" onClick={() => void copyAnswer(turn, i)}>Copy</button>
              <button type="button" onClick={() => void shareAnswer(turn, i)}>Share</button>
              {returnTarget && i === last && turn.outcome !== "stopped" ? <button type="button" onClick={() => bringFeedback(turn)}>Use in my work</button> : null}
              <span role="status" aria-live="polite">{actionNote?.turn === i ? actionNote.text : ""}</span>
            </div> : null}
            {turn.followUps?.length && i === last && !busy ? <div className="ask-next" role="group" aria-label="Next questions">{turn.followUps.map((f, k) =>
              <button type="button" key={f} className={k === 0 ? "ask-recommended" : undefined} onClick={() => askNext(f)}>{k === 0 ? <span className="ask-badge">Recommend</span> : null}{f}</button>)}</div> : null}
            {turn.navigation?.length ? <ul className="ask-links" aria-label="Guides">{turn.navigation.map(link => <li key={link.href}><a href={link.href}>{link.title}</a></li>)}</ul> : null}
            {turn.citations.length ? <section className="ask-sources" aria-label="Sources"><h3>Sources</h3><ul>{turn.citations.map(c => <li key={c.n} id={`source-${i}-${c.n}`} tabIndex={-1}>
              {isResearchCitation(c)
                ? <><a href={c.sourceUrl!} target="_blank" rel="noopener noreferrer">{c.title.replace(/^Research:\s*/, "")}</a> (research){c.parentTitle ? <> · {c.parentTitle}</> : null}{/^https:\/\//.test(c.openAccessUrl ?? "") ? <> · <a href={c.openAccessUrl!} target="_blank" rel="noopener noreferrer" aria-label={`Open access full text: ${c.title.replace(/^Research:\s*/, "")}`}>Open access</a></> : null}</>
                : <><Link href={askCitationHref(c)}>{c.parentTitle ? `${c.parentTitle} › ` : ""}{isWebCitation(c) ? c.title.replace(/^Web:\s*/, "") : c.title}</Link>{isWebCitation(c) ? " (web)" : null}</>}
              {c.sourceUrl && !isEquityPolicyCitation(c.slug) && !isWebCitation(c) && !isResearchCitation(c) ? <> · <a href={c.sourceUrl} rel="noreferrer" aria-label={`Original source: ${c.title}`}>original</a></> : null}
              <details><summary>Supporting excerpt</summary><blockquote>{c.excerpt}</blockquote></details>
            </li>)}</ul></section> : null}
            {turn.related?.length ? <details className="ask-sources"><summary>Read next</summary><ul>{turn.related.map(r => <li key={r.slug}><Link href={`/r/${r.slug}`}>{r.title}</Link></li>)}</ul></details> : null}
          </div>
        </article>;
      })}
    </section> : null}
  </div>;
}
