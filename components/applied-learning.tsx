"use client";
import { useEffect, useId, useState } from "react";
import { ASK_REVIEW_DRAFT_KEY, appliedLearningQuestion, askFeedbackKey, readAskFeedback, type AskFeedback } from "@/lib/learning/applied-learning";
import Link from "next/link";
import { DHS_EQUITY_POLICY_SLUG, DHS_EQUITY_POLICY_URL } from "@/lib/ask/policy-evidence";
import { resourceAskHref } from "@/lib/learning/ask-links";

export function AppliedLearning({ title, slug, path, family }: { title: string; slug: string; path?: string; family?: string }) {
  const id = useId();
  const [task, setTask] = useState(""); const [perspectives, setPerspectives] = useState("");
  const [action, setAction] = useState(""); const [error, setError] = useState("");
  const [expanded, setExpanded] = useState(false);
  const [feedback, setFeedback] = useState<AskFeedback | null>(null);
  const restoreKey = `one-dhs-applied-return-v1:${slug}`;
  useEffect(() => {
    const timer = window.setTimeout(() => {
    try {
      const raw = sessionStorage.getItem(restoreKey); if (!raw) return;
      const saved = JSON.parse(raw) as { task?: unknown; perspectives?: unknown; action?: unknown };
      if ([saved.task, saved.perspectives, saved.action].every(value => typeof value === "string" && value.length <= 450)) {
        setTask(saved.task as string); setPerspectives(saved.perspectives as string); setAction(saved.action as string);
      }
      sessionStorage.removeItem(restoreKey);
    } catch { /* The current empty form remains usable. */ }
    }, 0);
    return () => window.clearTimeout(timer);
  }, [restoreKey]);
  useEffect(() => {
    const timer = window.setTimeout(() => {
      try { const key = askFeedbackKey("resource", slug); const raw = sessionStorage.getItem(key); if (!raw) return; const item = readAskFeedback(raw); if (item) { setFeedback(item); setExpanded(true); sessionStorage.removeItem(key); } } catch { /* The resource remains available. */ }
    }, 0);
    return () => window.clearTimeout(timer);
  }, [slug]);
  function review() {
    const question = appliedLearningQuestion(title, { task, perspectives, action });
    if (!question) { setError("Add your task and the next step you want to consider."); return; }
    if (question.length > 2000) { setError("Shorten your notes before opening Ask."); return; }
    try {
      sessionStorage.setItem(restoreKey, JSON.stringify({ task, perspectives, action }));
      sessionStorage.setItem(ASK_REVIEW_DRAFT_KEY, question);
    } catch {
      try { sessionStorage.removeItem(restoreKey); } catch { /* Storage may be unavailable. */ }
      setError("Your browser could not carry these notes to Ask. Keep this page open and copy them into Ask instead."); return;
    }
    setError(""); window.location.assign(resourceAskHref({ slug, title }, path, family));
  }
  return <section className="card" style={{ marginBlock: "1.5rem" }}>
    <button type="button" className="button secondary" aria-expanded={expanded} aria-controls={`${id}-content`} onClick={() => setExpanded(value => !value)}>Try this in your work</button>
    <div id={`${id}-content`} hidden={!expanded}>
    <p>Consider a task or decision, then review your approach with Ask.</p>
    {feedback ? <section aria-label="Feedback from Ask"><h3>Feedback from Ask</h3><p style={{ whiteSpace: "pre-wrap" }}>{feedback.text}</p>{feedback.sources.length ? <ol>{feedback.sources.map(source => <li key={`${source.n}-${source.slug}`} value={source.n}>{source.slug === DHS_EQUITY_POLICY_SLUG ? <a href={source.policyPage ? DHS_EQUITY_POLICY_URL + "#page=" + source.policyPage : DHS_EQUITY_POLICY_URL} target="_blank" rel="noopener noreferrer">{source.title} (PDF, new tab)</a> : <Link href={`/r/${source.slug}`}>{source.title}</Link>}</li>)}</ol> : null}</section> : null}
    <div style={{ display: "grid", gap: ".65rem", maxWidth: "45rem" }}>
      <label htmlFor={`${id}-task`}>Your task or decision</label>
      <textarea id={`${id}-task`} rows={3} maxLength={450} value={task} onChange={event => setTask(event.target.value)} />
      <label htmlFor={`${id}-perspectives`}>Perspectives or access needs to consider (optional)</label>
      <textarea id={`${id}-perspectives`} rows={3} maxLength={450} value={perspectives} onChange={event => setPerspectives(event.target.value)} />
      <label htmlFor={`${id}-action`}>What would you do next?</label>
      <textarea id={`${id}-action`} rows={3} maxLength={450} value={action} onChange={event => setAction(event.target.value)} />
      <p className="meta">Your notes stay in this browser tab when you open Ask. Leave out names, case details and other confidential information.</p>
      {error ? <p role="alert">{error}</p> : null}
      <div><button className="button secondary" type="button" onClick={review}>Review with Ask</button></div>
    </div>
    </div>
  </section>;
}
