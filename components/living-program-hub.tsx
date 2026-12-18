"use client";

import Link from "next/link";
import { useFlowStep } from "./use-flow-step";
import { useEffect, useState } from "react";
import {
  CULTURAL_HUMILITY_FLOOR,
  DEVELOPMENTAL_LEVELS,
  DevelopmentalLevelId,
  INTERCULTURAL_SCENARIOS,
  PRACTITIONER_NODES,
  ProgramReflection,
  SCENARIO_DOMAINS,
  ScenarioDomainId,
  buildTeamFacilitationGuide,
  getPractitionerNode,
  readProgramReflections,
  saveProgramReflection,
} from "@/lib/consultative/living-program";
import { WORK_PACKETS, downloadDraftFile } from "@/lib/consultative/work-packets";
import "./consultative-styles.css";

type HubTab = "tracks" | "scenarios" | "ecosystem";

export function LivingProgramHub({ unitShort }: { unitShort: string }) {
  const node = getPractitionerNode(unitShort);
  const isDsd = node.id === "one-dsd";

  const [activeTab, setActiveTab] = useState<HubTab>("tracks");
  const [selectedLevelId, setSelectedLevelId] = useState<DevelopmentalLevelId>("level-1");
  const [reflections, setReflections] = useState<Record<string, ProgramReflection>>({});
  const [reflectionStatus, setReflectionStatus] = useState<string>("");

  const [domainFilter, setDomainFilter] = useState<ScenarioDomainId | "all">("all");
  const [selectedScenarioId, setSelectedScenarioId] = useState<string>(
    INTERCULTURAL_SCENARIOS[0].id
  );
  const [chosenOptionId, setChosenOptionId] = useState<"A" | "B" | "C" | "D" | null>(null);
  const [showFacilitation, setShowFacilitation] = useState<boolean>(false);
  const [scenarioStatus, setScenarioStatus] = useState<string>("");

  useEffect(() => {
    setReflections(readProgramReflections());
    try {
      const hash = window.location.hash;
      if (hash === "#scenarios") setActiveTab("scenarios");
      if (hash === "#facilitation") {
        setActiveTab("scenarios");
        setShowFacilitation(true);
      }
    } catch {
      // Optional hash navigation
    }
  }, []);

  const currentLevel =
    DEVELOPMENTAL_LEVELS.find((item) => item.id === selectedLevelId) ?? DEVELOPMENTAL_LEVELS[0];
  const currentReflection = reflections[currentLevel.id] ?? {
    levelId: currentLevel.id,
    note: "",
    feelingSteady: false,
    updatedAt: "",
  };

  const filteredScenarios =
    domainFilter === "all"
      ? INTERCULTURAL_SCENARIOS
      : INTERCULTURAL_SCENARIOS.filter((item) => item.domain === domainFilter);

  const activeScenario =
    filteredScenarios.find((item) => item.id === selectedScenarioId) ??
    filteredScenarios[0] ??
    INTERCULTURAL_SCENARIOS[0];

  const chosenOption =
    activeScenario.options.find((opt) => opt.id === chosenOptionId) ?? null;

  const facilitationGuide = buildTeamFacilitationGuide(activeScenario, node.short);
  useFlowStep({
    kind: "tracks",
    detail: activeTab === "tracks" ? currentLevel.title : activeTab === "scenarios" ? activeScenario.title : "One DHS and its divisions",
    position: activeTab === "tracks" ? [0, DEVELOPMENTAL_LEVELS.indexOf(currentLevel)] :
      activeTab === "scenarios" ? [1, INTERCULTURAL_SCENARIOS.indexOf(activeScenario), Number(showFacilitation)] : [2],
    restore(pos) {
      const [tab, index, guide] = pos;
      if (tab === 0 && pos.length === 2 && DEVELOPMENTAL_LEVELS[index]) {
        setActiveTab("tracks");
        setSelectedLevelId(DEVELOPMENTAL_LEVELS[index].id);
      } else if (tab === 1 && pos.length === 3 && INTERCULTURAL_SCENARIOS[index] && (guide === 0 || guide === 1)) {
        setActiveTab("scenarios");
        setDomainFilter("all");
        handleSelectScenario(INTERCULTURAL_SCENARIOS[index].id);
        setShowFacilitation(guide === 1);
      } else if (tab === 2 && pos.length === 1) setActiveTab("ecosystem");
      else return;
      requestAnimationFrame(() => document.querySelector<HTMLElement>('.pac-consult-section [aria-selected="true"]')?.focus());
    },
  });

  function handleSaveReflection(note: string, feelingSteady: boolean) {
    const next = saveProgramReflection(currentLevel.id, note, feelingSteady);
    setReflections(next);
    setReflectionStatus("Your note stays in this browser when storage is available.");
  }

  function handleSelectScenario(id: string) {
    setSelectedScenarioId(id);
    setChosenOptionId(null);
    setScenarioStatus("");
  }

  async function copyText(text: string, onDone: (msg: string) => void) {
    try {
      await navigator.clipboard.writeText(text);
      onDone("Copied to your clipboard.");
    } catch {
      onDone("The guide is still here. You can download a Word or text copy.");
    }
  }

  return (
    <div className="pac-consult-section">
      <div className="pac-guardrail-box" role="note" aria-label="Cultural humility">
        {CULTURAL_HUMILITY_FLOOR}
      </div>

      <div className="pac-btn-row" role="tablist" aria-label="Guided program areas">
        <button
          type="button"
          role="tab"
          aria-selected={activeTab === "tracks"}
          className={activeTab === "tracks" ? "pac-btn-primary" : "pac-btn-secondary"}
          onClick={() => setActiveTab("tracks")}
        >
          Practice tracks
        </button>
        <button
          type="button"
          role="tab"
          aria-selected={activeTab === "scenarios"}
          className={activeTab === "scenarios" ? "pac-btn-primary" : "pac-btn-secondary"}
          onClick={() => setActiveTab("scenarios")}
        >
          Try a situation
        </button>

        <button
          type="button"
          role="tab"
          aria-selected={activeTab === "ecosystem"}
          className={activeTab === "ecosystem" ? "pac-btn-primary" : "pac-btn-secondary"}
          onClick={() => setActiveTab("ecosystem")}
        >
          Across DHS and DSD
        </button>
      </div>

      {activeTab === "tracks" ? (
        <section aria-labelledby="tracks-heading" className="pac-panel">
          <h2 id="tracks-heading">Where would you like to begin?</h2>
          <p className="pac-lead">
            Start with a skill you’d like to use this week. You can move among these examples in any order.
          </p>

          <div className="pac-action-cards" role="group" aria-label="Choose a skill">
            {DEVELOPMENTAL_LEVELS.map((level) => {
              const active = level.id === currentLevel.id;
              const saved = reflections[level.id];
              return (
                <div
                  key={level.id}
                  className="pac-action-card"
                  data-active={active ? "true" : "false"}
                >
                  <div>
                    <h3>{level.title}</h3>
                    <p>{level.subtitle}</p>
                    {saved?.feelingSteady && <p>You felt ready to try another skill.</p>}
                  </div>
                  <div>
                    <button
                      type="button"
                      aria-pressed={active}
                      aria-label={`${active ? "Viewing" : "Explore"} ${level.title}`}
                      className={active ? "pac-btn-primary" : "pac-btn-secondary"}
                      onClick={() => {
                        setSelectedLevelId(level.id);
                        setReflectionStatus("");
                      }}
                    >
                      {active ? "Viewing this skill" : "Explore this skill"}
                    </button>
                  </div>
                </div>
              );
            })}
          </div>

          <div className="pac-level-detail">
            <h3>{currentLevel.title}</h3>
            <p>
              &ldquo;{currentLevel.startingPosture}&rdquo;
            </p>
            <p>{currentLevel.humanReality}</p>
            <p>{currentLevel.interculturalAnchor}</p>
            <p>{currentLevel.practicalTakeaway}</p>
            <p>{currentLevel.leadershipMove}</p>

            <div className="pac-two-col">
              <div className="pac-subcard">
                <h4>Courses and tools</h4>
                <ul className="pac-clean-list">
                  {currentLevel.knowledgePulls.map((pull) => (
                    <li key={pull.title}>
                      <Link href={isDsd ? pull.dsdHref : pull.dhsHref}>
                        <strong>{pull.title}</strong>
                      </Link>
                      <p>{pull.note}</p>
                    </li>
                  ))}
                </ul>
              </div>

              <div className="pac-subcard">
                <h4>Draft something for work</h4>
                <ul className="pac-clean-list">
                  {currentLevel.recommendedPacketIds.map((pid) => {
                    const pkt = WORK_PACKETS.find((p) => p.id === pid);
                    if (!pkt) return null;
                    return (
                      <li key={pid}>
                        <Link href={`${node.workPacketsHref}?packet=${pid}`}>
                          <strong>{pkt.title}</strong>
                        </Link>
                        <p>{pkt.moment}</p>
                      </li>
                    );
                  })}
                </ul>
                <div className="pac-btn-row" style={{ marginTop: "0.75rem" }}>
                  <button
                    type="button"
                    className="pac-btn-secondary"
                    onClick={() => {
                      setDomainFilter(currentLevel.primaryDomain);
                      const firstMatch = INTERCULTURAL_SCENARIOS.find(
                        (s) => s.domain === currentLevel.primaryDomain
                      );
                      if (firstMatch) setSelectedScenarioId(firstMatch.id);
                      setChosenOptionId(null);
                      setActiveTab("scenarios");
                    }}
                  >
                    Try a related situation
                  </button>
                </div>
              </div>
            </div>

            <div className="pac-subcard" style={{ marginTop: "1rem" }}>
              <h4>What would you like to remember?</h4>
              <p id="note-privacy">If you write here, this browser saves your notes when storage is available. Please leave out names and private details, especially on a shared device.</p>
              <p>{currentLevel.stepForwardPrompt}</p>
              <label htmlFor="level-reflection-note" className="pac-label">
                A reminder for yourself
              </label>
              <textarea
                id="level-reflection-note"
                className="pac-textarea"
                rows={3}
                value={currentReflection.note}
                onChange={(e) =>
                  handleSaveReflection(e.target.value, currentReflection.feelingSteady)
                }
                aria-describedby="note-privacy"
              />
              <label className="pac-checkbox-row">
                <input
                  type="checkbox"
                  checked={currentReflection.feelingSteady}
                  onChange={(e) =>
                    handleSaveReflection(currentReflection.note, e.target.checked)
                  }
                />
                <span>I feel ready to try another skill.</span>
              </label>
              {reflectionStatus ? (
                <p role="status" className="pac-status">
                  {reflectionStatus}
                </p>
              ) : null}
            </div>
          </div>
        </section>
      ) : null}

      {activeTab === "scenarios" ? (
        <section id="scenarios" aria-labelledby="scenarios-heading" className="pac-panel">
          <h2 id="scenarios-heading">Working across differences</h2>
          <p className="pac-lead">
            Try a fictional situation on your own in about five minutes. For a conversation with {node.equityBodiesLabel} or your team, there’s a 15-minute guide.
          </p>

          <div className="pac-btn-row" role="group" aria-label="Choose a topic">
            <button
              type="button"
              className={domainFilter === "all" ? "pac-btn-primary" : "pac-btn-secondary"}
              onClick={() => {
                setDomainFilter("all");
                setChosenOptionId(null);
              }}
            >
              All situations
            </button>
            {SCENARIO_DOMAINS.map((domain) => (
              <button
                key={domain.id}
                type="button"
                className={domainFilter === domain.id ? "pac-btn-primary" : "pac-btn-secondary"}
                onClick={() => {
                  setDomainFilter(domain.id);
                  const first = INTERCULTURAL_SCENARIOS.find((s) => s.domain === domain.id);
                  if (first) setSelectedScenarioId(first.id);
                  setChosenOptionId(null);
                }}
              >
                {domain.label}
              </button>
            ))}
          </div>

          <div className="pac-scenario-layout">
            <div className="pac-scenario-list" role="group" aria-label="Choose a situation">
              {filteredScenarios.map((item) => {
                const isActive = item.id === activeScenario.id;
                return (
                  <button
                    key={item.id}
                    type="button"
                    className={
                      isActive ? "pac-scenario-item pac-scenario-item-active" : "pac-scenario-item"
                    }
                    aria-pressed={isActive}
                    onClick={() => handleSelectScenario(item.id)}
                  >
                    <strong>{item.title}</strong>
                  </button>
                );
              })}
            </div>

            <div className="pac-scenario-stage">
              <h3>{activeScenario.title}</h3>
              <p>
                {activeScenario.setting}
              </p>
              <p className="pac-situation-box">{activeScenario.situation}</p>

              <h4>How would you respond?</h4>
              <div className="pac-option-list">
                {activeScenario.options.map((opt) => {
                  const selected = chosenOptionId === opt.id;
                  return (
                    <button
                      key={opt.id}
                      type="button"
                      className={
                        selected ? "pac-option-btn pac-option-btn-selected" : "pac-option-btn"
                      }
                      aria-pressed={selected}
                      onClick={() => setChosenOptionId(opt.id)}
                    >
                      {opt.label}
                    </button>
                  );
                })}
              </div>

              {chosenOption ? (
                <div className="pac-debrief-box" role="region" aria-label="What you might consider" aria-live="polite">
                  <p>{chosenOption.feedback} {chosenOption.culturalLens}</p>
                  <p>{activeScenario.culturalHumilityNote}</p>
                  <blockquote>{activeScenario.conversationalMove}</blockquote>
                  <p>For more practice, look for <em>{activeScenario.relatedCourseTitle}</em>.</p>
                  <div className="pac-btn-row" style={{ marginTop: "0.75rem" }}>
                    <Link
                      className="pac-btn-primary"
                      href={`${node.workPacketsHref}?packet=${activeScenario.relatedPacketId}`}
                    >
                      Start a related draft
                    </Link>
                    <button
                      type="button"
                      className="pac-btn-secondary"
                      onClick={() => setChosenOptionId(null)}
                    >
                      Try another response
                    </button>
                  </div>
                </div>
              ) : null}

              <div id="facilitation" className="pac-subcard" style={{ marginTop: "1.25rem" }}>
                <div className="pac-btn-row" style={{ justifyContent: "space-between" }}>
                  <h4 style={{ margin: 0 }}>
                    A 15-minute conversation with your team
                  </h4>
                  <button
                    type="button"
                    className="pac-btn-secondary"
                    onClick={() => setShowFacilitation((prev) => !prev)}
                  >
                    {showFacilitation ? "Hide guide" : "Show guide"}
                  </button>
                </div>
                {showFacilitation ? (
                  <div style={{ marginTop: "0.75rem" }}>
                    <pre className="pac-preview-pre">{facilitationGuide}</pre>
                    <div className="pac-btn-row" style={{ marginTop: "0.75rem" }}>
                      <button
                        type="button"
                        className="pac-btn-primary"
                        onClick={() =>
                          downloadDraftFile(
                            `15-Minute Facilitation Guide - ${activeScenario.title}`,
                            facilitationGuide,
                            node.short,
                            "doc"
                          )
                        }
                      >
                        Download Word (.doc)
                      </button>
                      <button
                        type="button"
                        className="pac-btn-secondary"
                        onClick={() =>
                          downloadDraftFile(
                            `15-Minute Facilitation Guide - ${activeScenario.title}`,
                            facilitationGuide,
                            node.short,
                            "txt"
                          )
                        }
                      >
                        Download text (.txt)
                      </button>
                      <button
                        type="button"
                        className="pac-btn-secondary"
                        onClick={() => copyText(facilitationGuide, setScenarioStatus)}
                      >
                        Copy guide
                      </button>
                    </div>
                    {scenarioStatus ? (
                      <p role="status" className="pac-status">
                        {scenarioStatus}
                      </p>
                    ) : null}
                  </div>
                ) : null}
              </div>
            </div>
          </div>
        </section>
      ) : null}

      {activeTab === "ecosystem" ? (
        <section aria-labelledby="ecosystem-heading" className="pac-panel">
          <h2 id="ecosystem-heading">One DHS and its divisions</h2>
          <p className="pac-lead">
            A question about a notice or a service can involve more than one team. One DHS and One DSD share tools for thinking it through, with examples that fit each team’s work.
          </p>

          <div className="pac-two-col">
            {Object.values(PRACTITIONER_NODES).map((item) => (
              <div key={item.id} className="pac-subcard">
                <h3>{item.fullName}</h3>
                <p>{item.focusSummary}</p>
                <p>
                  {item.agencyBoundaryNote}
                </p>
              </div>
            ))}
          </div>

          <div className="pac-subcard" style={{ marginTop: "1rem" }}>
            <h4>How could your team use these examples?</h4>
            <ul className="pac-clean-list">
              <li>
                Choose one of the four skills. Ask colleagues what would help everyone take part, including any access or communication needs.
              </li>
              <li>
                With your equity committee or team, try three to five examples from your work. Leave out names and identifying details.
              </li>
              <li>
                Clarify which decisions belong to DHS, DCYF or DCT. Keep formal Tribal consultation separate and follow guidance from the ADSA Tribal Collective and DHS Office of Indian Policy.
              </li>
            </ul>
          </div>
        </section>
      ) : null}
    </div>
  );
}
