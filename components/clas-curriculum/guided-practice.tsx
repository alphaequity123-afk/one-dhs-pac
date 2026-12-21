"use client";
import { useEffect, useState } from "react";
import { useWorkspaceStorage } from "@/components/use-workspace-storage";

/**
 * Guided practice for one CLAS lesson (moved from the original application's components/tutor-panel.tsx and
 * lib/tutor/student-model.ts on 2026-12-21). The question and its options are the lesson's own; the answer is scored
 * here by the same rule the server uses (the option the content marks as correct). Guidance is asked of /api/tutor
 * only when the learner asks for it; that route is still the original application's (one-codebase plan, step 11,
 * which decides its future). When it cannot answer, the lesson's own feedback stands and the reader is told so.
 */
export type GuidedItem = { lessonId: string; itemId: string; question: string; options: { text: string; feedback: string }[]; correctIndex: number };
type Strategy = "worked-example" | "socratic-hint" | "nudge" | "stop";
type LessonRecord = { attempts: Record<string, number>; firstAttemptCorrect: Record<string, boolean>; solved: Record<string, boolean>; hintsUsed: number; roundsPerItem: Record<string, number>; updatedAt: string };
type GuidanceReply = { tutor: string | null; parts: { restatement: string; guidance: string; nextStep: string } | null; strategy: Strategy; grounding: { title: string; href: string }[] };

const EMPTY: LessonRecord = { attempts: {}, firstAttemptCorrect: {}, solved: {}, hintsUsed: 0, roundsPerItem: {}, updatedAt: "" };
const STRATEGY_LABEL: Record<Strategy, string> = {
  "socratic-hint": "A question to think about",
  nudge: "A short pointer",
  "worked-example": "A worked example from a similar situation",
  stop: "A quick check and one next idea",
};
const isObject = (value: unknown): value is Record<string, unknown> => typeof value === "object" && value !== null && !Array.isArray(value);
const counts = (value: unknown) => isObject(value) ? Object.fromEntries(Object.entries(value).filter(([, n]) => Number.isInteger(n) && (n as number) >= 0)) as Record<string, number> : {};
const flags = (value: unknown) => isObject(value) ? Object.fromEntries(Object.entries(value).filter(([, b]) => typeof b === "boolean")) as Record<string, boolean> : {};

/** The record the original kept under `tutor:<lesson>`; anything malformed falls back to the empty record. */
export function normalizeRecord(raw: unknown): LessonRecord {
  if (!isObject(raw)) return EMPTY;
  return {
    attempts: counts(raw.attempts), firstAttemptCorrect: flags(raw.firstAttemptCorrect), solved: flags(raw.solved),
    hintsUsed: Number.isInteger(raw.hintsUsed) && (raw.hintsUsed as number) >= 0 ? raw.hintsUsed as number : 0,
    roundsPerItem: counts(raw.roundsPerItem), updatedAt: typeof raw.updatedAt === "string" ? raw.updatedAt : "",
  };
}

/**
 * Rule-based choice of scaffolding, as the original made it: answered correctly, stop; a second or later wrong
 * attempt, a worked example from a parallel situation; a first wrong attempt, a short pointer when the learner's
 * first-try rate in the lesson is at least 0.75 over at least three items, otherwise a question to think about.
 */
export function chooseStrategy(record: LessonRecord, itemId: string, attemptNumber: number): Strategy {
  if (record.solved[itemId]) return "stop";
  if (attemptNumber >= 2) return "worked-example";
  const values = Object.values(record.firstAttemptCorrect);
  const rate = values.length ? values.filter(Boolean).length / values.length : 0;
  return values.length >= 3 && rate >= 0.75 ? "nudge" : "socratic-hint";
}

async function requestGuidance(body: Record<string, unknown>): Promise<GuidanceReply | null> {
  try {
    const response = await fetch("/api/tutor", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(body), credentials: "omit" });
    if (!response.ok) return null;
    const data = (await response.json()) as Partial<GuidanceReply>;
    return { tutor: typeof data.tutor === "string" ? data.tutor : null, parts: data.parts ?? null, strategy: data.strategy ?? "stop", grounding: Array.isArray(data.grounding) ? data.grounding.filter(link => typeof link?.href === "string" && link.href.startsWith("/") && typeof link.title === "string") : [] };
  } catch {
    return null;
  }
}

function ReplyView({ reply }: { reply: GuidanceReply }) {
  if (!reply.tutor) return <p>Guidance is not available right now. The lesson feedback above still applies.</p>;
  const parts = reply.parts ?? { restatement: reply.tutor, guidance: "", nextStep: "" };
  return <div className="clas-guidance-reply">
    <p className="clas-guidance-kind">{STRATEGY_LABEL[reply.strategy]}</p>
    <p>{parts.restatement}</p>
    {parts.guidance && <p>{parts.guidance}</p>}
    {parts.nextStep && <p><strong>{parts.nextStep}</strong></p>}
  </div>;
}

export function GuidedPractice({ item }: { item: GuidedItem }) {
  const storage = useWorkspaceStorage("local");
  const key = `tutor:${item.lessonId}`;
  const [record, setRecord] = useState<LessonRecord>(EMPTY);
  const [selected, setSelected] = useState<number | null>(null);
  const [needsChoice, setNeedsChoice] = useState(false);
  const [scored, setScored] = useState<{ correct: boolean; feedback: string } | null>(null);
  const [attemptNumber, setAttemptNumber] = useState(0);
  const [strategy, setStrategy] = useState<Strategy | null>(null);
  const [reply, setReply] = useState<GuidanceReply | null>(null);
  const [followUp, setFollowUp] = useState("");
  const [followUpReply, setFollowUpReply] = useState<GuidanceReply | null>(null);
  const [busy, setBusy] = useState(false);

  // The record is read from this browser after the page loads.
  useEffect(() => {
    try {
      // eslint-disable-next-line react-hooks/set-state-in-effect
      setRecord(normalizeRecord(JSON.parse(storage.getItem(key) ?? "null")));
    } catch { setRecord(EMPTY); }
  }, [key, storage]);
  function keep(next: LessonRecord) {
    setRecord(next);
    try { storage.setItem(key, JSON.stringify(next)); } catch { /* kept for this visit only */ }
  }
  function reset() { setSelected(null); setNeedsChoice(false); setScored(null); setStrategy(null); setReply(null); setFollowUp(""); setFollowUpReply(null); }

  function check() {
    if (selected === null) { setNeedsChoice(true); return; }
    const correct = selected === item.correctIndex;
    const attempt = (record.attempts[item.itemId] ?? 0) + 1;
    const next: LessonRecord = {
      ...record,
      attempts: { ...record.attempts, [item.itemId]: attempt },
      firstAttemptCorrect: attempt === 1 ? { ...record.firstAttemptCorrect, [item.itemId]: correct } : record.firstAttemptCorrect,
      solved: correct ? { ...record.solved, [item.itemId]: true } : record.solved,
      updatedAt: new Date().toISOString(),
    };
    keep(next);
    setScored({ correct, feedback: item.options[selected].feedback });
    setAttemptNumber(attempt);
    setStrategy(chooseStrategy(next, item.itemId, attempt));
    setReply(null); setFollowUp(""); setFollowUpReply(null);
  }
  async function getGuidance() {
    if (selected === null || !strategy || busy) return;
    setBusy(true);
    const result = await requestGuidance({ lessonId: item.lessonId, itemId: item.itemId, chosenIndex: selected, attemptNumber, strategy });
    keep({ ...record, hintsUsed: record.hintsUsed + (strategy === "stop" ? 0 : 1), roundsPerItem: { ...record.roundsPerItem, [item.itemId]: (record.roundsPerItem[item.itemId] ?? 0) + 1 }, updatedAt: new Date().toISOString() });
    setReply(result ?? { tutor: null, parts: null, strategy, grounding: [] });
    setBusy(false);
  }
  async function sendFollowUp() {
    const message = followUp.trim();
    if (selected === null || !strategy || busy || !message) return;
    setBusy(true);
    const result = await requestGuidance({ lessonId: item.lessonId, itemId: item.itemId, chosenIndex: selected, attemptNumber, strategy, learnerMessage: message.slice(0, 500) });
    setFollowUpReply(result ?? { tutor: null, parts: null, strategy, grounding: [] });
    setBusy(false);
  }

  const group = `guided-${item.lessonId}-${item.itemId}`;
  return <div className="clas-guidance">
    <fieldset className="clas-question">
      <legend>{item.question}</legend>
      {item.options.map((option, n) => <label key={n}>
        <input type="radio" name={group} value={n} checked={selected === n} disabled={scored !== null} onChange={() => { setSelected(n); setNeedsChoice(false); }} />
        <span>{option.text}</span>
      </label>)}
      <div className="clas-question-actions">
        {scored === null && <button type="button" onClick={check}>Check my answer</button>}
        {scored && !scored.correct && <button type="button" className="clas-study-secondary" onClick={reset}>Try again</button>}
      </div>
      <div className="clas-study-feedback" aria-live="polite">
        {needsChoice && scored === null && <p>Choose one option, then check your answer.</p>}
        {scored && <>
          <h3>{scored.correct ? "That is the stronger choice" : "Not the strongest choice"}</h3>
          <p>{scored.feedback}</p>
          {scored.correct && <p>You have finished the guided practice for this part.</p>}
        </>}
      </div>
    </fieldset>
    <section className="clas-guidance-area" aria-labelledby={`${group}-guidance`}>
      <h3 id={`${group}-guidance`}>Guidance for this question</h3>
      {scored === null && <p>Answer the question first. Then you can get guidance on your thinking.</p>}
      {scored && !reply && <p><button type="button" onClick={() => void getGuidance()} disabled={busy}>{busy ? "Getting guidance…" : "Get guidance"}</button></p>}
      <div aria-live="polite">
        {reply && <ReplyView reply={reply} />}
        {reply?.tutor && followUpReply === null && <div className="clas-guidance-followup">
          <label htmlFor={`${group}-followup`}>Ask the guide a question</label>
          <p className="clas-guidance-hint">You can ask one question about this guidance.</p>
          <textarea id={`${group}-followup`} rows={3} maxLength={500} value={followUp} onChange={event => setFollowUp(event.target.value)} />
          <button type="button" onClick={() => void sendFollowUp()} disabled={busy || !followUp.trim()}>{busy ? "Getting guidance…" : "Send question"}</button>
        </div>}
        {followUpReply && <><ReplyView reply={followUpReply} /><p className="clas-guidance-hint">Thanks. That was your one question for this round.</p></>}
        {reply && reply.grounding.length > 0 && <div className="clas-guidance-links">
          <p>Read more in the lesson</p>
          <ul>{reply.grounding.map(link => <li key={link.href}><a href={link.href}>{link.title}</a></li>)}</ul>
        </div>}
      </div>
      <p className="clas-guidance-notice">The guide sees the question and what you chose.</p>
    </section>
  </div>;
}
