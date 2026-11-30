"use client";
import Link from "next/link";
import { useState } from "react";
import type { WorkPacketId } from "@/lib/consultative/work-packets";
import "./consultative-styles.css";

export type FinderTask = { id: string; label: string; picks: { title: string; text: string; href: string }[] };

const ROLES = [
  "Direct service or case support",
  "Policy, operations, or program lead",
  "Supervisor or manager",
  "Community or partner liaison",
];

const TIME_WINDOWS = [
  "5 minutes (quick check)",
  "15 minutes (draft or huddle)",
  "45+ minutes (deeper planning)",
];

function packetForTask(label: string): WorkPacketId {
  const lower = label.toLowerCase();
  if (/notice|letter|plain|translat|language/.test(lower)) return "plain-language-notice";
  if (/meeting|access|event|hybrid/.test(lower)) return "meeting-access";
  if (/community|partner|listen|engage/.test(lower)) return "community-listening";
  if (/legislat|bill|statute|amendment|fiscal/.test(lower)) return "legislative-bill-analysis";
  if (/policy|equity|review|service|waiver|decision/.test(lower)) return "policy-walkthrough";
  if (/conversation|team|conflict|supervis|lead|feedback/.test(lower)) return "hard-conversation";
  return "learning-lab-kit";
}

/** 60-Second Situation Triage on the home page: choose a task, optional role and time, and launch directly into picks, Work Packets, or Ask. */
export function TaskFinder({ tasks }: { tasks: FinderTask[] }) {
  const [chosen, setChosen] = useState<string | null>(null);
  const [role, setRole] = useState<string>(ROLES[0]);
  const [timeWindow, setTimeWindow] = useState<string>(TIME_WINDOWS[1]);

  const task = tasks.find((t) => t.id === chosen);
  const suggestedPacket = task ? packetForTask(task.label) : "meeting-access";
  const askHref = task
    ? `/ask?q=${encodeURIComponent(
        `I am working on "${task.label}" (${role}, ${timeWindow}). What open decision, access barrier, or practical wording should I consider first?`
      )}`
    : "/ask";

  return (
    <section className="pilot-section task-finder" aria-labelledby="task-finder-title">
      <h2 id="task-finder-title">What do you need to do?</h2>
      <p style={{ marginTop: "0.25rem", marginBottom: "0.9rem" }}>
        Pick the work moment in front of you to see the most helpful resources, open a ready-to-edit
        working draft, or talk it through in Ask.
      </p>

      <div className="task-finder-chips" role="group" aria-label="Choose a task">
        {tasks.map((t) => (
          <button
            key={t.id}
            type="button"
            aria-pressed={chosen === t.id}
            className={`task-chip${chosen === t.id ? " is-chosen" : ""}`}
            onClick={() => setChosen(chosen === t.id ? null : t.id)}
          >
            {t.label}
          </button>
        ))}
      </div>

      <div aria-live="polite">
        {task ? (
          <div className="pac-triage-panel">
            <div className="pac-draft-grid" style={{ marginTop: 0 }}>
              <div className="pac-field">
                <label htmlFor="triage-role">Your role</label>
                <select id="triage-role" value={role} onChange={(e) => setRole(e.target.value)}>
                  {ROLES.map((item) => (
                    <option key={item} value={item}>
                      {item}
                    </option>
                  ))}
                </select>
              </div>
              <div className="pac-field">
                <label htmlFor="triage-time">Time available</label>
                <select
                  id="triage-time"
                  value={timeWindow}
                  onChange={(e) => setTimeWindow(e.target.value)}
                >
                  {TIME_WINDOWS.map((item) => (
                    <option key={item} value={item}>
                      {item}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <ul className="task-finder-picks">
              {task.picks.map((p) => (
                <li key={p.href}>
                  <Link href={p.href}>
                    <strong>{p.title}</strong>
                    <span>{p.text}</span>
                  </Link>
                </li>
              ))}
            </ul>

            <div className="pac-btn-row">
              <Link
                className="pac-btn-primary"
                href={`/work-packets?packet=${encodeURIComponent(suggestedPacket)}&context=${encodeURIComponent(task.label)}`}
              >
                Build a working draft
              </Link>
              <Link className="pac-btn-secondary" href={askHref}>
                Start consultation in Ask
              </Link>
            </div>
          </div>
        ) : null}
      </div>
    </section>
  );
}
