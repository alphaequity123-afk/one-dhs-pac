"use client";

import Link from "next/link";
import { useState } from "react";
import {
  WORK_PACKETS,
  WorkPacketId,
  buildWorkPacketDraft,
  detectPersonalIdentifier,
  downloadDraftFile,
  mentionsTribalContext,
  saveFolioEntry,
} from "@/lib/consultative/work-packets";
import "./consultative-styles.css";

const LEADERSHIP_CARDS: Array<{
  id: WorkPacketId;
  title: string;
  summary: string;
  buttonLabel: string;
}> = [
  {
    id: "hard-conversation",
    title: "Prepare a hard team conversation",
    summary:
      "Draft an opening, two listening questions, and a concrete repair agreement for a tense handoff, workload conflict, or moment of exclusion.",
    buttonLabel: "Open conversation draft",
  },
  {
    id: "policy-walkthrough",
    title: "Check who carries the burden of a change",
    summary:
      "Walk through a policy, workflow, or staffing shift before it locks in so missing voices and hidden access barriers surface early.",
    buttonLabel: "Open equity walk-through",
  },
  {
    id: "learning-lab-kit",
    title: "Run a 15-minute team discussion",
    summary:
      "Prepare a voluntary, non-evaluative unit huddle around one real team tension and one small two-week habit to test together.",
    buttonLabel: "Open 15-minute lab kit",
  },
];

const STYLE_TRADEOFFS: Array<{
  name: string;
  whenItHelps: string;
  equityBlindSpot: string;
}> = [
  {
    name: "Autocratic",
    whenItHelps: "Immediate safety or statutory emergencies where one clear call prevents harm.",
    equityBlindSpot: "Becomes a habit under routine deadlines, silencing affected staff and hiding access barriers.",
  },
  {
    name: "Laissez-faire",
    whenItHelps: "Rarely helpful as a default; only works when a senior team already shares clear standards and support.",
    equityBlindSpot: "Leaves informal power unchecked so the loudest voices win and inequities persist unaddressed.",
  },
  {
    name: "Transactional",
    whenItHelps: "Clarifying deliverables, compliance steps, and fair baseline expectations.",
    equityBlindSpot: "Treats identical rules as fair even when people face unequal barriers or workloads.",
  },
  {
    name: "Bureaucratic",
    whenItHelps: "Protecting due process, public accountability, and consistent statutory safeguards.",
    equityBlindSpot: "Turns procedure into a shield against adapting when a rule blocks access or dignity.",
  },
  {
    name: "Pacesetting",
    whenItHelps: "Short, urgent sprints with a fully resourced, experienced team.",
    equityBlindSpot: "Rewards speed over inclusion, pushing out people who need interpretation, captioning, or deliberation.",
  },
  {
    name: "Charismatic",
    whenItHelps: "Rallying attention around a stalled priority or shared agency mission.",
    equityBlindSpot: "Centers the leader's personality over durable systems, making dissent harder to voice.",
  },
  {
    name: "Situational",
    whenItHelps: "Matching coaching and structure to what a specific task and colleague actually need.",
    equityBlindSpot: "Can drift into unequal discretion if biases shape who gets autonomy and who gets micromanaged.",
  },
  {
    name: "Affiliative",
    whenItHelps: "Rebuilding trust after organizational strain, turnover, or a rough project.",
    equityBlindSpot: "Avoids naming real performance or equity breakdowns to keep the room comfortable.",
  },
  {
    name: "Strategic",
    whenItHelps: "Aligning multi-year budgets, contracts, and division priorities toward measurable outcomes.",
    equityBlindSpot: "Can stay too high above day-to-day frontline friction unless grounded in lived experience.",
  },
  {
    name: "Authentic",
    whenItHelps: "Modeling candor about limits, mistakes, and learning in public.",
    equityBlindSpot: "Mistaking personal comfort or transparency for structural follow-through.",
  },
  {
    name: "Democratic",
    whenItHelps: "Surfacing diverse operational realities while a decision is genuinely open.",
    equityBlindSpot: "Produces consultation fatigue when input is gathered without clear authority or report-back.",
  },
  {
    name: "Coaching",
    whenItHelps: "Building long-term judgment, confidence, and career mobility across a team.",
    equityBlindSpot: "Takes steady time; easily dropped during busy cycles, widening opportunity gaps.",
  },
  {
    name: "Visionary",
    whenItHelps: "Giving people a clear purpose during major policy or service transitions.",
    equityBlindSpot: "Leaves teams stranded if the vision is not backed by realistic capacity and concrete steps.",
  },
  {
    name: "Transformational",
    whenItHelps: "Redesigning outdated routines and elevating shared purpose across divisions.",
    equityBlindSpot: "Can burn teams out if constant change outpaces staffing and recovery.",
  },
  {
    name: "Servant",
    whenItHelps: "Removing institutional roadblocks so frontline staff and communities can succeed.",
    equityBlindSpot: "Needs clear boundaries so the leader still names accountability and stops harmful behavior.",
  },
  {
    name: "Inclusive",
    whenItHelps: "Widening who shapes decisions, checking who carries the burden, and repairing trust visibly.",
    equityBlindSpot: "Requires explicit decision owners and timelines so inclusion translates into timely action.",
  },
];

export function LeadershipWorkDrafts({ unitShort }: { unitShort: string }) {
  const [activeId, setActiveId] = useState<WorkPacketId>("hard-conversation");
  const [values, setValues] = useState<Record<string, string>>({});
  const [draft, setDraft] = useState<string>(() =>
    buildWorkPacketDraft("hard-conversation", unitShort, {})
  );
  const [statusMessage, setStatusMessage] = useState<string>("");

  const packet = WORK_PACKETS.find((p) => p.id === activeId) ?? WORK_PACKETS[2];
  const combinedInput = `${Object.values(values).join(" ")} ${draft}`;
  const piiWarning = detectPersonalIdentifier(combinedInput);
  const hasTribalContext = mentionsTribalContext(combinedInput);

  function selectPacket(id: WorkPacketId) {
    setActiveId(id);
    setValues({});
    setDraft(buildWorkPacketDraft(id, unitShort, {}));
    setStatusMessage("");
  }

  function updateField(key: string, nextValue: string) {
    const nextValues = { ...values, [key]: nextValue };
    setValues(nextValues);
    setDraft(buildWorkPacketDraft(activeId, unitShort, nextValues));
    setStatusMessage("");
  }

  async function handleCopy() {
    try {
      await navigator.clipboard.writeText(draft);
      setStatusMessage("Draft copied to your clipboard.");
    } catch {
      setStatusMessage("Copy is unavailable in this browser. Use Download Word or Download text.");
    }
  }

  function handleSaveFolio() {
    saveFolioEntry({
      title: packet.title,
      packetId: packet.id,
      unit: unitShort,
      draft,
    });
    setStatusMessage("Saved to My Work Folio in this browser only.");
  }

  return (
    <section className="pac-consult-section" aria-labelledby="leadership-drafts-title">
      <h2 id="leadership-drafts-title">Start with a real leadership moment</h2>
      <p>
        Use these voluntary preparation drafts to turn leadership judgment into wording you can use
        in your next conversation, review, or unit meeting. Nothing you type here is stored on a
        server.
      </p>

      <div className="pac-action-cards">
        {LEADERSHIP_CARDS.map((card) => {
          const isActive = card.id === activeId;
          return (
            <div key={card.id} className="pac-action-card" data-active={isActive ? "true" : "false"}>
              <div>
                <h3>{card.title}</h3>
                <p>{card.summary}</p>
              </div>
              <div>
                <button
                  type="button"
                  className={isActive ? "pac-btn-primary" : "pac-btn-secondary"}
                  aria-pressed={isActive}
                  onClick={() => selectPacket(card.id)}
                >
                  {isActive ? "Editing below" : card.buttonLabel}
                </button>
              </div>
            </div>
          );
        })}
      </div>

      <div className="pac-draft-panel" aria-live="polite">
        <h3>{packet.title}</h3>
        <p>{packet.guardrail}</p>

        <div className="pac-draft-grid">
          {packet.fields.map((field) => (
            <div key={field.key} className="pac-field">
              <label htmlFor={`lead-${packet.id}-${field.key}`}>{field.label}</label>
              <input
                id={`lead-${packet.id}-${field.key}`}
                type="text"
                value={values[field.key] ?? ""}
                placeholder={field.placeholder}
                onChange={(e) => updateField(field.key, e.target.value)}
              />
            </div>
          ))}
        </div>

        {piiWarning ? (
          <div className="pac-pii-warning" role="alert">
            <strong>Privacy check:</strong> {piiWarning}. Please remove names, email addresses, or
            client/case identifiers before saving or sharing this draft.
          </div>
        ) : null}

        {hasTribalContext ? (
          <div className="pac-pii-warning" role="status">
            <strong>Tribal sovereignty referral:</strong> Any Tribal Nation consultation or
            sovereignty question routes directly to the ADSA Tribal Collective or DHS Office of
            Indian Policy.
          </div>
        ) : null}

        <div className="pac-field">
          <label htmlFor="leadership-working-draft">Editable working draft</label>
          <textarea
            id="leadership-working-draft"
            className="pac-draft-textarea"
            value={draft}
            onChange={(e) => setDraft(e.target.value)}
          />
        </div>

        <div className="pac-btn-row">
          <button
            type="button"
            className="pac-btn-primary"
            onClick={() => downloadDraftFile(packet.title, draft, unitShort, "doc")}
          >
            Download Word (.doc)
          </button>
          <button
            type="button"
            className="pac-btn-secondary"
            onClick={() => downloadDraftFile(packet.title, draft, unitShort, "txt")}
          >
            Download text (.txt)
          </button>
          <button type="button" className="pac-btn-secondary" onClick={handleCopy}>
            Copy draft
          </button>
          <button type="button" className="pac-btn-secondary" onClick={handleSaveFolio}>
            Save to My Work Folio
          </button>
          <Link className="pac-btn-secondary" href={`/work-packets?packet=${packet.id}`}>
            Open all 7 Work Packets
          </Link>
        </div>
        {statusMessage ? <p className="pac-status-note">{statusMessage}</p> : null}
      </div>

      <details className="pac-drawer">
        <summary>Compare how each of the 16 leadership styles holds up under pressure</summary>
        <p style={{ marginTop: "0.75rem" }}>
          Strong leaders move between styles on purpose rather than defaulting to habit. Use this
          quick check to spot when a style helps and where its equity blind spot usually appears.
        </p>
        <div style={{ overflowX: "auto", marginTop: "0.85rem" }}>
          <table style={{ width: "100%", borderCollapse: "collapse", background: "#ffffff" }}>
            <thead>
              <tr>
                <th style={{ textAlign: "left", padding: "0.65rem", borderBottom: "2px solid #003865", color: "#003865" }}>
                  Style
                </th>
                <th style={{ textAlign: "left", padding: "0.65rem", borderBottom: "2px solid #003865", color: "#003865" }}>
                  When it helps
                </th>
                <th style={{ textAlign: "left", padding: "0.65rem", borderBottom: "2px solid #003865", color: "#003865" }}>
                  Equity blind spot to watch
                </th>
              </tr>
            </thead>
            <tbody>
              {STYLE_TRADEOFFS.map((row) => (
                <tr key={row.name}>
                  <td style={{ padding: "0.65rem", borderBottom: "1px solid #d7e0ea", fontWeight: 600, color: "#003865" }}>
                    {row.name}
                  </td>
                  <td style={{ padding: "0.65rem", borderBottom: "1px solid #d7e0ea" }}>{row.whenItHelps}</td>
                  <td style={{ padding: "0.65rem", borderBottom: "1px solid #d7e0ea" }}>{row.equityBlindSpot}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </details>
    </section>
  );
}
