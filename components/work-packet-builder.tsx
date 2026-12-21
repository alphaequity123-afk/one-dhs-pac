"use client";

import Link from "next/link";
import { useFlowStep } from "./use-flow-step";
import { DEVELOPMENTAL_LEVELS } from "@/lib/consultative/living-program";
import { useState } from "react";
import { useSearchParams } from "next/navigation";
import {
  PACKET_TOOLS,
  WORK_PACKETS,
  WorkPacketId,
  buildWorkPacketDraft,
  detectPersonalIdentifier,
  downloadDraftFile,
  mentionsTribalContext,
} from "@/lib/consultative/work-packets";
import "./consultative-styles.css";
import { usePrivateWork, PrivateWork } from "./private-work";

function isValidPacketId(value: string | null): value is WorkPacketId {
  return WORK_PACKETS.some((p) => p.id === value);
}

export function WorkPacketBuilder({ unitShort }: { unitShort: string }) {
  const searchParams = useSearchParams();
  const initialParam = searchParams.get("packet");
  const contextParam = searchParams.get("context") ?? "";

  const [tab, setTab] = useState<"builder" | "folio">(searchParams.get("view") === "folio" ? "folio" : "builder");
  const [selectedId, setSelectedId] = useState<WorkPacketId>(
    isValidPacketId(initialParam) ? initialParam : "meeting-access"
  );
  const [values, setValues] = useState<Record<string, string>>(() => {
    if (!contextParam) return {};
    const pkt =
      WORK_PACKETS.find((p) => p.id === (isValidPacketId(initialParam) ? initialParam : "meeting-access")) ??
      WORK_PACKETS[0];
    const firstKey = pkt.fields[0]?.key;
    return firstKey ? { [firstKey]: contextParam } : {};
  });
  const [draft, setDraft] = useState<string>(() => {
    const startId = isValidPacketId(initialParam) ? initialParam : "meeting-access";
    const pkt = WORK_PACKETS.find((p) => p.id === startId) ?? WORK_PACKETS[0];
    const firstKey = pkt.fields[0]?.key;
    const seed = contextParam && firstKey ? { [firstKey]: contextParam } : {};
    return buildWorkPacketDraft(startId, unitShort, seed);
  });
  const [statusMessage, setStatusMessage] = useState<string>("");
  const work = usePrivateWork(unitShort);
  const { folio } = work.data;
  const packet = WORK_PACKETS.find((p) => p.id === selectedId) ?? WORK_PACKETS[0];
  useFlowStep({
    kind: "packet",
    detail: tab === "folio" ? "My Work Folio" : packet.title,
    position: tab === "folio" ? [1] : [0, WORK_PACKETS.indexOf(packet)],
    restore(pos) {
      if (pos[0] === 1 && pos.length === 1) setTab("folio");
      else if (pos[0] === 0 && pos.length === 2 && WORK_PACKETS[pos[1]]) {
        setTab("builder");
        const nextId = WORK_PACKETS[pos[1]].id;
        if (selectedId !== nextId) selectPacket(nextId);
      } else return;
      requestAnimationFrame(() => document.querySelector<HTMLElement>('.pac-consult-section [aria-selected="true"]')?.focus());
    },
  });
  const combinedInput = `${Object.values(values).join(" ")} ${draft}`;
  const piiWarning = detectPersonalIdentifier(combinedInput);
  const hasTribalContext = mentionsTribalContext(combinedInput);

  function selectPacket(id: WorkPacketId) {
    setSelectedId(id);
    const nextPacket = WORK_PACKETS.find((p) => p.id === id) ?? WORK_PACKETS[0];
    const firstKey = nextPacket.fields[0]?.key;
    const seed = contextParam && firstKey ? { [firstKey]: contextParam } : {};
    setValues(seed);
    setDraft(buildWorkPacketDraft(id, unitShort, seed));
    setStatusMessage("");
  }

  function updateField(key: string, nextValue: string) {
    const nextValues = { ...values, [key]: nextValue };
    setValues(nextValues);
    setDraft(buildWorkPacketDraft(selectedId, unitShort, nextValues));
    setStatusMessage("");
  }

  async function handleCopy() {
    try {
      await navigator.clipboard.writeText(draft);
      setStatusMessage("Draft copied to your clipboard.");
    } catch {
      setStatusMessage("Copy didn't work here. Use Download Word or Download text.");
    }
  }

  function handleSaveFolio() {
    work.saveDraft({ title: packet.title, packetId: packet.id, unit: unitShort, draft });
  }

  return (
    <div className="pac-consult-section">
      <div className="pac-btn-row" role="tablist" aria-label="Work Packets workspace">
        <button
          type="button"
          role="tab"
          aria-selected={tab === "builder"}
          className={tab === "builder" ? "pac-btn-primary" : "pac-btn-secondary"}
          onClick={() => setTab("builder")}
        >
          Build a working draft ({WORK_PACKETS.length} packets)
        </button>
        <button
          type="button"
          role="tab"
          aria-selected={tab === "folio"}
          className={tab === "folio" ? "pac-btn-primary" : "pac-btn-secondary"}
          onClick={() => setTab("folio")}
        >
          My Work Folio{work.mode === "open" ? " (" + (folio.length + Object.keys(work.data.reflections).length) + ")" : ""}
        </button>
      </div>

      {tab === "builder" ? (
        <>
          <div className="pac-action-cards" role="group" aria-label="Choose a work packet">
            {WORK_PACKETS.map((item) => {
              const isSelected = item.id === selectedId;
              return (
                <div
                  key={item.id}
                  className="pac-action-card"
                  data-active={isSelected ? "true" : "false"}
                >
                  <div>
                    <h3>{item.title}</h3>
                    <p>{item.moment}</p>
                  </div>
                  <div>
                    <button
                      type="button"
                      className={isSelected ? "pac-btn-primary" : "pac-btn-secondary"}
                      aria-pressed={isSelected}
                      onClick={() => selectPacket(item.id)}
                    >
                      {isSelected ? "Selected" : "Choose this packet"}
                    </button>
                  </div>
                </div>
              );
            })}
          </div>

          <section className="pac-draft-panel" aria-labelledby="active-packet-heading">
            <h2 id="active-packet-heading" style={{ marginTop: 0 }}>
              {packet.title}
            </h2>
            <p>{packet.guardrail}</p>
            <p>
              Goes with: <Link href={PACKET_TOOLS[packet.id].href}>{PACKET_TOOLS[packet.id].title}</Link>
            </p>

            <div className="pac-draft-grid">
              {packet.fields.map((field) => (
                <div key={field.key} className="pac-field">
                  <label htmlFor={`wp-${packet.id}-${field.key}`}>{field.label}</label>
                  <input
                    id={`wp-${packet.id}-${field.key}`}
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
                {piiWarning}. You can take out client names, email addresses,
                or case identifiers before downloading or saving.
              </div>
            ) : null}

            {hasTribalContext ? (
              <div className="pac-pii-warning" role="status">
                For questions about Tribal Nation consultation, observances or sovereignty,
                contact the ADSA Tribal Collective or DHS Office of Indian Policy directly.
              </div>
            ) : null}

            <div className="pac-field">
              <label htmlFor="wp-editable-draft">Editable working draft</label>
              <textarea
                id="wp-editable-draft"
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
              {work.mode === "open" && <button type="button" className="pac-btn-secondary" onClick={handleSaveFolio}>
              Save to My Work Folio
            </button>}
              <Link
                className="pac-btn-secondary"
                href={`/ask?q=${encodeURIComponent(`Help me think through a ${packet.title.toLowerCase()} for my work.`)}`}
              >
                Continue in Ask
              </Link>
            </div>
            <PrivateWork work={work} purpose="draft" />
            {statusMessage ? <p className="pac-status-note">{statusMessage}</p> : null}
          </section>
        </>
      ) : (
        <section className="pac-draft-panel" data-private="" aria-labelledby="folio-heading">
          <h2 id="folio-heading" style={{ marginTop: 0 }}>
            My Work Folio
          </h2>
          <p>
            Come back after you try a draft to note what worked and what you would change next time.
          </p>

          <PrivateWork work={work} purpose="folio" />
          {work.mode === "open" && Object.entries(work.data.reflections).map(([id, entry]) =>
            <article className="pac-folio-card" key={id}>
              <h3>{DEVELOPMENTAL_LEVELS.find(level => level.id === id)?.title ?? "Practice reflection"}</h3>
              <p style={{ whiteSpace: "pre-wrap", overflowWrap: "anywhere" }}>{entry.note}</p>
              {entry.feelingSteady && <p>You felt ready to try another skill.</p>}
              <div className="pac-btn-row">
                <Link href="/practice-tracks">Return to Practice Tracks</Link>
                <button className="pac-btn-secondary" type="button" onClick={() => {
                  const reflections = { ...work.data.reflections };
                  delete reflections[id];
                  work.update({ ...work.data, reflections }, "Reflection removed.");
                }}>Remove reflection</button>
              </div>
            </article>
          )}
          {work.mode !== "open" ? null : folio.length === 0 ? (
            <p>
              You can keep a draft here. When you’re ready, choose{" "}
              <strong>Save to My Work Folio</strong> to save your work.
            </p>
          ) : (
            folio.map((entry) => (
              <article key={entry.id} className="pac-folio-card">
                <h3 style={{ marginTop: 0 }}>{entry.title}</h3>
                <p>
                  Saved {entry.savedAt} · {entry.unit}
                </p>
                <pre style={{ whiteSpace: "pre-wrap", fontFamily: "inherit", padding: "0.85rem", borderRadius: "4px" }}
                >
                  {entry.draft}
                </pre>
                <div className="pac-field" style={{ marginTop: "0.85rem" }}>
                  <label htmlFor={`reflect-${entry.id}`}>
                    What happened when you tried this? (optional private note)
                  </label>
                  <textarea
                    id={`reflect-${entry.id}`}
                    rows={2}
                    value={entry.reflection}
                    placeholder="What helped? What got in the way? What would you try next time?"
                    onChange={e => work.update({ ...work.data, folio: folio.map(row => row.id === entry.id ? { ...row, reflection: e.target.value } : row) })}
                  />
                </div>
                <div className="pac-btn-row">
                  <button
                    type="button"
                    className="pac-btn-primary"
                    onClick={() => downloadDraftFile(entry.title, entry.draft, entry.unit, "doc")}
                  >
                    Download Word (.doc)
                  </button>
                  <button
                    type="button"
                    className="pac-btn-secondary"
                    onClick={() => downloadDraftFile(entry.title, entry.draft, entry.unit, "txt")}
                  >
                    Download text (.txt)
                  </button>
                  <button
                    type="button"
                    className="pac-btn-secondary"
                    onClick={() => work.update({ ...work.data, folio: folio.filter(row => row.id !== entry.id) }, "Removed from your folio.")}
                  >
                    Remove from this browser
                  </button>
                </div>
              </article>
            ))
          )}
        </section>
      )}
    </div>
  );
}
