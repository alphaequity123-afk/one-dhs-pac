"use client";
import { withoutInlineCitations } from "@/lib/ask/answer-display";
import Link from "next/link";
import type { AskNavigation } from "@/lib/ask/policy-navigation";
import { askCitationHref, isEquityPolicyCitation, isResearchCitation, isWebCitation } from "@/lib/ask/citation-href";
import { useEffect, useRef, useState } from "react";
import { WorkLens, useWorkLens } from "./work-lens";
import { decisionForQuestion } from "@/lib/ask/decision-guidance";
import { toolkitWalkthrough, wantsToolkitWalkthrough } from "@/lib/ask/toolkit-walkthrough";
import { AskVoice } from "./ask-voice";
import { AnswerText } from "./answer-text";
import "./ask-chat.css";
import { KellySpeaker, Listener, speechRecognitionAvailable } from "./ask-speech";
import { captureScreen, onAskPage, type ScreenContext } from "@/lib/ask/screen-context";
import { MAX_ASK_FEEDBACK_SOURCES, ASK_REVIEW_DRAFT_KEY, askFeedbackKey, readAskReviewDraft } from "@/lib/learning/applied-learning";
const ANSWER_INTERRUPTED = "Ask couldn’t finish the answer. Your question is still here. Try again in a moment.";

type Citation = { n: number; slug: string; title: string; parentTitle: string | null; excerpt: string; sourceUrl: string | null; openAccessUrl?: string | null };
type Related = { slug: string; title: string };
type Turn = { contextKey?: string; question: string; answer: string; citations: Citation[]; outcome: string; navigation?: AskNavigation[]; related?: Related[]; followUps?: string[]; attachmentTitle?: string; attachmentNote?: string };

/** While an answer is being written, the suggested questions at its end are held back; they appear as choices when it is finished. */
const visibleWhileWriting = (text: string) => text.split(/^[ \t]*[*_#]*[ \t]*Questions to explore next/im)[0];

type AskFormProps = {
  automaticVoice?: boolean;
  live?: boolean;
  liveOrigin?: string;
  workspace?: boolean;
  decisionId?: string;
  screenContext?: { path: string; title: string; text: string };
  reviewBeforeSend?: boolean;
  compact?: boolean;
  initialQuestion?: string;
  leadershipModule?: string;
  learningTopic?: string;
  returnTarget?: { kind: "practice" | "resource" | "community"; id: string; href: string };
};

export function AskForm({
  automaticVoice = false, live = false, liveOrigin, workspace = false, decisionId,
  reviewBeforeSend = false, compact = false, initialQuestion = "", returnTarget,
  leadershipModule, learningTopic, screenContext,
}: AskFormProps) {
  const [voiceOpen, setVoiceOpen] = useState(false);
  const { lens, unit } = useWorkLens();
  const [question, setQuestion] = useState(initialQuestion);
  const [turns, setTurns] = useState<Turn[]>([]);
  const [busy, setBusy] = useState(false);
  const [ready, setReady] = useState(false);
  useEffect(() => { setReady(true); }, []);
  const inNavigator = screenContext?.path === "/culture-navigator";
  const [error, setError] = useState("");
  const [status, setStatus] = useState("");
  // Ask (owner, 2026-12-01): the person can speak and see their words typed into the box, then send them; each
  // written answer can be read aloud in John's approved voice (owner, 2026-12-02; Kelly remains deployed as the fallback). The full DSD workspace also offers a separate live conversation.
  const [canDictate, setCanDictate] = useState(false);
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
  const speaker = useRef<KellySpeaker | null>(null);
  const listener = useRef<Listener | null>(null);
  useEffect(() => { setCanDictate(speechRecognitionAvailable()); }, []);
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
    stopReading();
    const before = question.trim();
    const join = (text: string) => (before ? `${before} ${text}` : text).slice(0, 2000);
    listener.current = new Listener(text => setQuestion(join(text)), text => { setQuestion(join(text)); setDictating(false); }, message => { setError(message); setDictating(false); }, 4000);
    listener.current.start();
    setDictating(true);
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
    setActionNote({ turn: speakingTurn.current, text: "Audio didn’t play. You can read the answer here or select Read aloud to try again." });
  }
  function prepareSpeaker() {
    if (!speaker.current) speaker.current = new KellySpeaker(on => { if (!on) setReading(null); }, speechError, "john", () => setActionNote(null));
    speaker.current.unlock();
  }
  // Unlock audio in the initiating gesture. A page-load requestSubmit must stay silent.
  function armSpeech() {
    nextSpeech.current = automaticVoice && autoRead;
    if (nextSpeech.current) {
      try { prepareSpeaker(); } catch { /* Report missing audio after the answer arrives. */ }
    }
  }
  function startReading(text: string, i: number) {
    speakingTurn.current = i;
    try {
      prepareSpeaker();
      setActionNote({ turn: i, text: "John’s audio is loading. You can read the answer now." });
      setReading(i);
      void speaker.current!.speak(text).catch(speechError);
    } catch { speechError(); }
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
  const walkthroughRequested = wantsToolkitWalkthrough(question, unit, Boolean(file || attachment));
  const previousPage = useRef<{ screen: ScreenContext; expires: number } | undefined>(undefined);
  // Only an explicit review handoff can populate a draft. Never submit a question found in storage.
  useEffect(() => {
    if (compact) return;
    if (!workspace && onAskPage(window.location.pathname)) {
      const page = captureScreen();
      if (window.location.search || reviewBeforeSend || returnTarget) previousPage.current = undefined;
      else if (page) previousPage.current = { screen: page, expires: Date.now() + 20 * 60_000 };
    }
    let reviewDraft: string | null = null;
    try {
      sessionStorage.removeItem("ask-pending-question");
      if (returnTarget && !reviewBeforeSend && !new URLSearchParams(window.location.search).has("q")) {
        reviewDraft = sessionStorage.getItem(ASK_REVIEW_DRAFT_KEY);
      }
      sessionStorage.removeItem(ASK_REVIEW_DRAFT_KEY);
    } catch { /* storage is optional */ }
    if (reviewDraft) {
      const draft = readAskReviewDraft(reviewDraft);
      if (draft) { setQuestion(draft.question); if (draft.attachment) setAttachment(draft.attachment); }
      else setError("Your draft didn’t open. Go back to your work and try sending it to Ask again.");
    }
  }, [compact, workspace, reviewBeforeSend, returnTarget?.id]);
  useEffect(() => {
    if (pendingSubmit.current && question === pendingSubmit.current) {
      pendingSubmit.current = null;
      form.current?.requestSubmit();
    }
  }, [question]);

  async function submit(event: React.FormEvent) {
    event.preventDefault();
    const readOnCompletion = nextSpeech.current;
    nextSpeech.current = false;
    const q = question.trim();
    if (busy) return;
    if (!q) { setError(inNavigator ? "What would you like to ask about this situation?" : "What would you like to ask?"); form.current?.querySelector<HTMLTextAreaElement>("textarea")?.focus(); return; }
    listener.current?.pause(); setDictating(false); stopReading();
    const contextKey = JSON.stringify([lens.family, lens.program.trim(), decisionId]);
    if (walkthroughRequested) {
      const answer = "Would you send a service reminder by text or by mail? In this fictional example, consider what each option means for the person receiving it.";
      setTurns([...turns, { contextKey, question: q, answer, citations: [], outcome: "walkthrough", navigation: [toolkitWalkthrough] }]);
      setQuestion("");
      setError("");
      setStatus("The Equity Analysis Toolkit walkthrough is ready to start.");
      if (readOnCompletion) startReading(answer, turns.length);
      return;
    }
    const startingPoint = !file && !attachment && !turns.length ? decisionForQuestion(q)?.first : undefined;
    setBusy(true); setError(""); setStatus(startingPoint ? "While Ask checks the sources, here’s a place to start. " + startingPoint : file && !attachment ? "Reading your attachment…" : "Preparing your answer…");
    const version = speechVersion.current;
    let finalAnswer = "";
    const earlier = turns;
    const changedAt = earlier.findLastIndex(t => t.contextKey !== contextKey);
    const relevantHistory = earlier.slice(changedAt + 1);
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 310_000);
    let currentAttachment = attachment;
    // The answer is shown as it is written; the finished answer, with its checked sources, replaces it at the end.
    const show = (answer: string, citations: Citation[] = [], outcome = "writing", related: Related[] = [], followUps: string[] = [], navigation: AskNavigation[] = []) => setTurns([...earlier, { contextKey, question: q, answer, citations, outcome, related, followUps, navigation, ...(currentAttachment ? { attachmentTitle: currentAttachment.title, attachmentNote: currentAttachment.note } : {}) }]);
    try {
      let material = attachment;
      if (file && !material) {
        if (file.size > 20 * 1024 * 1024 || !file.size) throw new Error("Choose a file with text, up to 20 MB.");
        const body = new FormData(); body.append("file", file);
        const read = await fetch("/api/ask-attachment?for=ask", { method: "POST", body, signal: controller.signal });
        const data = await read.json().catch(() => ({}));
        if (!read.ok || typeof data.source?.text !== "string" || !data.source.text.trim()) throw new Error(data.error || "Ask couldn’t read that file. Try a copy with selectable text.");
        material = { title: data.source.title, text: data.source.text, ...(data.note ? { note: data.note } : {}) };
        setAttachment(material);
        currentAttachment = material;
        setStatus("Preparing an answer using your attachment…");
      }
      const prior = previousPage.current;
      previousPage.current = undefined;
      const previous = prior && Date.now() < prior.expires && !window.location.search ? prior.screen : undefined;
      const screen = screenContext ?? (workspace ? undefined : onAskPage(window.location.pathname) ? previous : captureScreen());
      const response = await fetch("/api/ask", { method: "POST", signal: controller.signal, headers: { "content-type": "application/json", accept: "application/x-ndjson" },
        body: JSON.stringify({ question: q, family: lens.family, program: lens.program.trim(), decisionId, history: relevantHistory.slice(-3).map(t => ({ question: t.question, answer: t.answer })), ...(material ? { attachment: material } : {}), ...(leadershipModule ? { leadershipModule } : {}), ...(learningTopic ? { learningTopic } : {}), ...(screen ? { screen } : {}) }) });
      if (!response.ok || !response.body) {
        const data = await response.json().catch(() => ({}));
        throw new Error(data.error || ANSWER_INTERRUPTED);
      }
      const reader = response.body.getReader();
      const decoder = new TextDecoder();
      let pending = "", written = "", finished = false;
      const handle = (line: string) => {
        if (!line.trim()) return;
        const event = JSON.parse(line);
        if (event.type === "text") { if (!written && startingPoint) setStatus("Writing your answer…"); written += event.delta; show(visibleWhileWriting(written)); }
        else if (event.type === "restart") { written = ""; show(""); }
        else if (event.type === "done") { finished = true; finalAnswer = event.answer; show(event.answer, event.citations, event.outcome, event.related ?? [], Array.isArray(event.followUps) ? event.followUps.filter((f: unknown): f is string => typeof f === "string").slice(0, 3) : [], event.navigation); }
        else if (event.type === "error") throw new Error(event.error || ANSWER_INTERRUPTED);
      };
      for (;;) {
        const { done, value } = await reader.read();
        if (done) break;
        pending += decoder.decode(value, { stream: true });
        let at: number;
        while ((at = pending.indexOf("\n")) >= 0) { handle(pending.slice(0, at)); pending = pending.slice(at + 1); }
      }
      if (pending.trim()) handle(pending);
      if (!finished) throw new Error(ANSWER_INTERRUPTED);
      setQuestion("");
      setStatus("Your answer is ready.");
      if (readOnCompletion && version === speechVersion.current && finalAnswer.trim()) {
        startReading(finalAnswer, earlier.length);
      }
    } catch (e) {
      speaker.current?.stop();
      setTurns(earlier);
      setStatus("");
      if (controller.signal.aborted) setError("Ask ran out of time. Your question is still here. You can try again or ask about one part at a time.");
      else if (e instanceof TypeError) setError("Ask couldn’t connect. Your question is still here. Please try again in a moment.");
      else setError(e instanceof Error && !(e instanceof SyntaxError) ? e.message : ANSWER_INTERRUPTED);
    }
    finally {
      clearTimeout(timeout); setBusy(false);
    }
  }

  const [actionNote, setActionNote] = useState<{ turn: number; text: string } | null>(null);
  /** The answer as plain text, with its sources, ready to paste into an email, a document or a message. */
  function answerAsText(turn: Turn) {
    const answer = withoutInlineCitations(turn.answer);
    if (turn.outcome === "walkthrough") return [turn.question, "", answer, new URL(toolkitWalkthrough.href, window.location.origin).href].join("\n");
    const sources = turn.citations.map(c => `- ${c.parentTitle ? `${c.parentTitle} › ` : ""}${c.title} — ${new URL(askCitationHref(c), window.location.origin).href}`);
    return [turn.question, "", answer, ...(sources.length ? ["", "Sources", ...sources] : [])].join("\n");
  }
  async function copyAnswer(turn: Turn, i: number) {
    try { await navigator.clipboard.writeText(answerAsText(turn)); setActionNote({ turn: i, text: "Answer copied." }); }
    catch { setActionNote({ turn: i, text: "Select the text you’d like to keep and copy it manually." }); }
  }
  async function shareAnswer(turn: Turn, i: number) {
    const text = answerAsText(turn);
    if (typeof navigator.share === "function") {
      try { await navigator.share({ title: turn.question, text }); setActionNote(null); return; }
      catch (e) { if (e instanceof DOMException && e.name === "AbortError") return; }
    }
    try { await navigator.clipboard.writeText(text); setActionNote({ turn: i, text: "Answer copied." }); }
    catch { setActionNote({ turn: i, text: "Select and copy the text you’d like to share." }); }
  }

  /** Choosing a suggested question asks it straight away, keeping the conversation. */
  function askNext(next: string) {
    if (busy) return;
    armSpeech();
    pendingSubmit.current = next;
    setQuestion(next);
  }

  function bringFeedback(turn: Turn) {
    if (!returnTarget) return;
    if (!turn.answer.trim() || turn.answer.length > 12000) { setError("This answer is too long to take back to your work. Copy the parts you’d like to use."); return; }
    const sources = turn.citations.slice(0, MAX_ASK_FEEDBACK_SOURCES).filter(citation => /^[a-z0-9][a-z0-9-]{0,199}$/i.test(citation.slug)).map(citation => ({ n: citation.n, title: citation.parentTitle ? `${citation.parentTitle} — ${citation.title}` : citation.title, slug: citation.slug, ...(isEquityPolicyCitation(citation.slug) ? { sourceUrl: askCitationHref(citation) } : {}) }));
    try { sessionStorage.setItem(askFeedbackKey(returnTarget.kind, returnTarget.id), JSON.stringify({ text: turn.answer, sources })); }
    catch { setError("Your browser couldn’t save this feedback. Copy the parts you’d like to take back to your work."); return; }
    window.location.assign(returnTarget.href);
  }

  const clip = <svg aria-hidden="true" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><path d="M21 11.5 12.4 20a5.5 5.5 0 0 1-7.8-7.8l8.9-8.9a3.5 3.5 0 0 1 5 5l-9 9a1.5 1.5 0 0 1-2.1-2.1l8.2-8.2" /></svg>;
  const fileButton = <>
    <input ref={fileInput} type="file" id="ask-attachment" aria-hidden="true" accept=".pdf,.doc,.docx,.ppt,.pptx,.xls,.xlsx,.csv,.tsv,.txt,.md,.rtf,.html,.htm,.json" className="ask-hidden-input" tabIndex={-1} onChange={event => { const next = event.target.files?.[0] ?? null; setFile(next); setAttachment(null); setError(""); }} />
    <button type="button" className="ask-icon" onClick={() => fileInput.current?.click()} aria-label="Attach a file" title="Attach" disabled={busy}>{clip}</button>
  </>;


  const last = turns.length - 1;
  const mic = <svg aria-hidden="true" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round"><rect x="9" y="3" width="6" height="11" rx="3" /><path d="M5 11a7 7 0 0 0 14 0M12 18v3" /></svg>;
  const stopIcon = <svg aria-hidden="true" width="18" height="18" viewBox="0 0 24 24" fill="currentColor"><rect x="7" y="7" width="10" height="10" rx="1.5" /></svg>;
  const speakerIcon = <svg aria-hidden="true" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M11 5 6 9H3v6h3l5 4z" /><path d="M15.5 8.5a5 5 0 0 1 0 7" /><path d="M18.5 5.5a9 9 0 0 1 0 13" /></svg>;
  const send = <svg aria-hidden="true" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M12 19V5M5 12l7-7 7 7" /></svg>;
  return <div data-ask-panel className="ask-chat">
    {inNavigator ? <details>
      <summary>See what goes with your question</summary>
      <p style={{ whiteSpace: "pre-line" }}>{screenContext.text}</p>
      <WorkLens />
    </details> : <WorkLens />}
    {live && <div className="ask-live-entry">
      <button type="button" aria-expanded={voiceOpen} aria-controls="ask-live-panel" onClick={() => { listener.current?.pause(); setDictating(false); stopReading(); setVoiceOpen(!voiceOpen); }}>{voiceOpen ? "Close voice conversation" : "Talk it through"}</button>
      <div id="ask-live-panel" hidden={!voiceOpen}>{voiceOpen && <AskVoice origin={liveOrigin} onWrite={(draft) => { if (draft.trim()) setQuestion(draft.slice(0, 2000)); requestAnimationFrame(() => form.current?.querySelector("textarea")?.focus()); }} />}</div>
    </div>}
    <form ref={form} onSubmit={submit} className="ask-composer">
      <label htmlFor="ask-question" className="ask-sr">{inNavigator ? "What would you like to talk through?" : "What would you like to ask?"}</label>
      <textarea id="ask-question" value={question} onChange={e => setQuestion(e.target.value)} maxLength={2000} rows={2}
        aria-describedby={error ? "ask-error" : undefined} aria-invalid={error && !question.trim() ? true : undefined}
        placeholder={dictating ? "Listening…" : workspace ? "What decision are you considering? Leave out names and case details." : inNavigator ? "What would you like to talk through? Leave out names and case details." : compact ? "Ask about this page. Leave out names and case details." : "What would you like to ask? Leave out names and case details."}
        onKeyDown={e => { if (e.key === "Enter" && !e.shiftKey && !e.nativeEvent.isComposing) { e.preventDefault(); armSpeech(); e.currentTarget.form?.requestSubmit(); } }} />
      <div className="ask-composer-row">
        {file || attachment ? <span className="ask-attached">{clip} {file?.name ?? attachment?.title}<button type="button" className="ask-remove" aria-label="Remove attachment" onClick={() => { setFile(null); setAttachment(null); if (fileInput.current) fileInput.current.value = ""; }} disabled={busy}>×</button></span> : null}
        <span className={busy && status.startsWith("While Ask checks") ? undefined : "ask-sr"} role="status" aria-live="polite" aria-atomic="true">{status}</span>
        <span className="ask-icons">
          {fileButton}
          {canDictate ? <button type="button" className={dictating ? "ask-icon ask-read" : "ask-icon"} aria-pressed={dictating} onClick={toggleDictation} disabled={busy}
            aria-label={dictating ? "Stop dictation" : "Dictate"} title={dictating ? "Stop" : "Dictate"}>{dictating ? stopIcon : mic}</button> : null}
          <button className="ask-icon ask-send" type="submit" onClick={armSpeech} disabled={!ready || busy} aria-disabled={!ready || busy} aria-label="Send" title="Send">{send}</button>
        </span>
      </div>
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
    {!compact && !workspace && unit === "dsd" && !busy && !file && !attachment && !turns.length &&
      (!question.trim() || walkthroughRequested) && <p>
        <a href={toolkitWalkthrough.href}>{toolkitWalkthrough.title}</a> with a fictional service reminder decision.
      </p>}
    {turns.length ? <div className="ask-chat-log" role="log" aria-label="Conversation" aria-busy={busy}>
      {turns.map((_, n) => {
        const i = turns.length - 1 - n, turn = turns[i];
        const writing = busy && i === last;
        return <article className="ask-turn" key={i} aria-labelledby={`answer-${i}`}>
          <p className="ask-you" id={`answer-${i}`} tabIndex={-1}>{turn.question}{turn.attachmentTitle ? <span className="ask-attached">{clip} {turn.attachmentTitle}</span> : null}</p>
          <div className="ask-reply">
            {turn.answer ? <AnswerText text={turn.answer} turn={i}
              resources={turn.citations.map(c => ({ href: askCitationHref(c), title: c.title }))} /> : <p className="ask-thinking">{status || "Preparing your answer…"}</p>}
            {turn.attachmentNote ? <p className="ask-note">{turn.attachmentNote}</p> : null}
            {turn.outcome !== "writing" && !writing ? <div className="ask-tools">
              <button type="button" className="ask-icon ask-read" aria-pressed={reading === i} aria-label={reading === i ? "Stop reading aloud" : "Read aloud"} title={reading === i ? "Stop" : "Read aloud"} onClick={() => readAloud(turn, i)}>{reading === i ? stopIcon : speakerIcon}</button>
              <button type="button" onClick={() => void copyAnswer(turn, i)}>Copy</button>
              <button type="button" onClick={() => void shareAnswer(turn, i)}>Share</button>
              {returnTarget && i === last ? <button type="button" onClick={() => bringFeedback(turn)}>Use in my work</button> : null}
              <span role="status" aria-live="polite">{actionNote?.turn === i ? actionNote.text : ""}</span>
            </div> : null}
            {!writing && decisionForQuestion(turn.question, decisionId) && <p><Link href={"/decisions/" + decisionForQuestion(turn.question, decisionId)!.id}>Walk me through this decision</Link></p>}
            {turn.followUps?.length && i === last && !busy ? <div className="ask-next" role="group" aria-label="Next questions">{turn.followUps.map((f, k) =>
              <button type="button" key={f} className={k === 0 ? "ask-recommended" : undefined} onClick={() => askNext(f)}>{f}</button>)}</div> : null}
            {turn.navigation?.length ? <ul className="ask-links" aria-label="Guides">{turn.navigation.map(link => <li key={link.href}><a href={link.href}>{link.title}</a></li>)}</ul> : null}
            {turn.citations.length ? <section className="ask-sources" aria-label="Sources"><h3>Sources</h3><ul>{turn.citations.map(c => <li key={c.n} id={`source-${i}-${c.n}`} tabIndex={-1}>
              {isResearchCitation(c)
                ? <><a href={c.sourceUrl!} target="_blank" rel="noopener noreferrer">{c.title.replace(/^Research:\s*/, "")}</a> (research){c.parentTitle ? <> · {c.parentTitle}</> : null}{/^https:\/\//.test(c.openAccessUrl ?? "") ? <> · <a href={c.openAccessUrl!} target="_blank" rel="noopener noreferrer" aria-label={`Open access full text: ${c.title.replace(/^Research:\s*/, "")}`}>Open access</a></> : null}</>
                : <><Link href={askCitationHref(c)}>{c.parentTitle ? `${c.parentTitle} › ` : ""}{isWebCitation(c) ? c.title.replace(/^Web:\s*/, "") : c.title}</Link>{isWebCitation(c) ? " (web)" : null}</>}
              {c.sourceUrl && !isEquityPolicyCitation(c.slug) && !isWebCitation(c) && !isResearchCitation(c) ? <> · <a href={c.sourceUrl} rel="noreferrer" aria-label={`Original source: ${c.title}`}>Original source</a></> : null}
              <details><summary>Read the passage</summary><blockquote>{c.excerpt}</blockquote></details>
            </li>)}</ul></section> : null}
            {turn.related?.length ? <details className="ask-sources"><summary>You might also find these helpful</summary><ul>{turn.related.map(r => <li key={r.slug}><Link href={`/r/${r.slug}`}>{r.title}</Link></li>)}</ul></details> : null}
          </div>
        </article>;
      })}
    </div> : null}
  </div>;
}
