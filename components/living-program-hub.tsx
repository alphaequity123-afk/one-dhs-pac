"use client";

import Link from "next/link";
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
  buildConsultationHandoff,
  buildTeamFacilitationGuide,
  getPractitionerNode,
  readProgramReflections,
  saveProgramReflection,
} from "@/lib/consultative/living-program";
import { WORK_PACKETS, downloadDraftFile } from "@/lib/consultative/work-packets";
import "./consultative-styles.css";

type HubTab = "tracks" | "scenarios" | "handoff" | "ecosystem";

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

  const [handoffLevel, setHandoffLevel] = useState<string>("Real encounters — Holding Difference Without Losing the Person");
  const [handoffMoment, setHandoffMoment] = useState<string>("");
  const [handoffTried, setHandoffTried] = useState<string>("");
  const [handoffStuck, setHandoffStuck] = useState<string>("");
  const [handoffUrgency, setHandoffUrgency] = useState<string>("");
  const [handoffStatus, setHandoffStatus] = useState<string>("");

  useEffect(() => {
    setReflections(readProgramReflections());
    try {
      const hash = window.location.hash;
      if (hash === "#scenarios") setActiveTab("scenarios");
      if (hash === "#facilitation") {
        setActiveTab("scenarios");
        setShowFacilitation(true);
      }
      if (hash === "#handoff") setActiveTab("handoff");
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

  const handoffResult = buildConsultationHandoff({
    unitShort: node.short,
    levelLabel: handoffLevel,
    workMoment: handoffMoment,
    whatTried: handoffTried,
    whereStuck: handoffStuck,
    urgency: handoffUrgency,
  });

  function handleSaveReflection(note: string, feelingSteady: boolean) {
    const next = saveProgramReflection(currentLevel.id, note, feelingSteady);
    setReflections(next);
    setReflectionStatus("Saved privately in this browser only.");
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
      onDone("Copy is unavailable in this browser. Use Download Word or Download text.");
    }
  }

  return (
    <div className="pac-consult-section">
      <div className="pac-guardrail-box" role="note" aria-label="Cultural Humility Floor">
        <strong>Cultural Humility Floor:</strong> {CULTURAL_HUMILITY_FLOOR} Participation is
        strictly voluntary, private, and non-credit—with no scores, labels, or tracking.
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
          Intercultural Practice Scenarios (12)
        </button>
        <button
          type="button"
          role="tab"
          aria-selected={activeTab === "handoff"}
          className={activeTab === "handoff" ? "pac-btn-primary" : "pac-btn-secondary"}
          onClick={() => setActiveTab("handoff")}
        >
          Human Consultation Handoff
        </button>
        <button
          type="button"
          role="tab"
          aria-selected={activeTab === "ecosystem"}
          className={activeTab === "ecosystem" ? "pac-btn-primary" : "pac-btn-secondary"}
          onClick={() => setActiveTab("ecosystem")}
        >
          One DHS &amp; Division Nodes
        </button>
      </div>

      {activeTab === "tracks" ? (
        <section aria-labelledby="tracks-heading" className="pac-panel">
          <h2 id="tracks-heading">Start where you are and grow at your own pace</h2>
          <p className="pac-lead">
            Choose the level that matches the work in front of you right now. Each level pulls only
            the readings, scenarios, and working drafts that help you take the next steady step.
          </p>

          <div className="pac-action-cards" role="group" aria-label="Choose a practice level">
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
                    <p className="pac-kicker">
                      {level.label}
                      {saved?.feelingSteady ? " · Marked steady in this browser" : ""}
                    </p>
                    <h3>{level.title}</h3>
                    <p>{level.subtitle}</p>
                  </div>
                  <div>
                    <button
                      type="button"
                      className={active ? "pac-btn-primary" : "pac-btn-secondary"}
                      onClick={() => {
                        setSelectedLevelId(level.id);
                        setReflectionStatus("");
                      }}
                    >
                      {active ? "Open now" : "Open this step"}
                    </button>
                  </div>
                </div>
              );
            })}
          </div>

          <div className="pac-level-detail">
            <p className="pac-kicker">{currentLevel.label}</p>
            <h3>{currentLevel.title}</h3>
            <p>
              <strong>Where people often start:</strong> &ldquo;{currentLevel.startingPosture}&rdquo;
            </p>
            <p>{currentLevel.humanReality}</p>
            <p>
              <strong>Research grounding:</strong> {currentLevel.interculturalAnchor}
            </p>
            <p>
              <strong>Practical takeaway this week:</strong> {currentLevel.practicalTakeaway}
            </p>
            <p>
              <strong>Leading at this step:</strong> {currentLevel.leadershipMove}
            </p>

            <div className="pac-two-col">
              <div className="pac-subcard">
                <h4>Courses and tools for this step</h4>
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
                <h4>Working drafts for this step</h4>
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
                    Practice matching scenarios
                  </button>
                </div>
              </div>
            </div>

            <div className="pac-subcard" style={{ marginTop: "1rem" }}>
              <h4>Private reflection (saved only in this browser)</h4>
              <p>{currentLevel.stepForwardPrompt}</p>
              <label htmlFor="level-reflection-note" className="pac-label">
                One habit or question you want to carry into your week (no client or staff names)
              </label>
              <textarea
                id="level-reflection-note"
                className="pac-textarea"
                rows={3}
                value={currentReflection.note}
                onChange={(e) =>
                  handleSaveReflection(e.target.value, currentReflection.feelingSteady)
                }
                placeholder="Write a brief private reminder for yourself..."
              />
              <label className="pac-checkbox-row">
                <input
                  type="checkbox"
                  checked={currentReflection.feelingSteady}
                  onChange={(e) =>
                    handleSaveReflection(currentReflection.note, e.target.checked)
                  }
                />
                <span>I feel steady at this level and am ready to explore the next stretch.</span>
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
          <h2 id="scenarios-heading">Intercultural Practice Scenarios</h2>
          <p className="pac-lead">
            Practice realistic Minnesota human services moments in five minutes on your own, or open
            the 15-minute facilitation guide to run a calm discussion with {node.equityBodiesLabel}{" "}
            or your unit team.
          </p>

          <div className="pac-btn-row" role="group" aria-label="Filter scenarios by domain">
            <button
              type="button"
              className={domainFilter === "all" ? "pac-btn-primary" : "pac-btn-secondary"}
              onClick={() => {
                setDomainFilter("all");
                setChosenOptionId(null);
              }}
            >
              All 12 scenarios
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
            <div className="pac-scenario-list" role="group" aria-label="Choose a scenario">
              {filteredScenarios.map((item) => {
                const isActive = item.id === activeScenario.id;
                return (
                  <button
                    key={item.id}
                    type="button"
                    className={
                      isActive ? "pac-scenario-item pac-scenario-item-active" : "pac-scenario-item"
                    }
                    onClick={() => handleSelectScenario(item.id)}
                  >
                    <span className="pac-kicker">{item.domainLabel}</span>
                    <strong>{item.title}</strong>
                  </button>
                );
              })}
            </div>

            <div className="pac-scenario-stage">
              <p className="pac-kicker">{activeScenario.domainLabel}</p>
              <h3>{activeScenario.title}</h3>
              <p>
                <strong>Setting:</strong> {activeScenario.setting}
              </p>
              <p className="pac-situation-box">{activeScenario.situation}</p>

              <h4>How would you respond? (Choose an option to test its impact)</h4>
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
                      onClick={() => setChosenOptionId(opt.id)}
                    >
                      <strong>Option {opt.id}.</strong> {opt.label}
                    </button>
                  );
                })}
              </div>

              {chosenOption ? (
                <div className="pac-debrief-box" role="region" aria-label="Scenario debrief">
                  <p className="pac-kicker">
                    {chosenOption.fit === "strongest"
                      ? "Strongest practice move"
                      : chosenOption.fit === "partial"
                      ? "Helpful instinct, with a gap to watch"
                      : "Common assumption to pause and check"}
                  </p>
                  <p>{chosenOption.feedback}</p>
                  <p>
                    <strong>Cultural lens:</strong> {chosenOption.culturalLens}
                  </p>
                  <p>
                    <strong>Cultural humility check:</strong> {activeScenario.culturalHumilityNote}
                  </p>
                  <p>
                    <strong>Plain-language words to try:</strong> {activeScenario.conversationalMove}
                  </p>
                  <p>
                    <strong>Related deeper learning:</strong> {activeScenario.relatedCourseTitle}
                  </p>
                  <div className="pac-btn-row" style={{ marginTop: "0.75rem" }}>
                    <Link
                      className="pac-btn-primary"
                      href={`${node.workPacketsHref}?packet=${activeScenario.relatedPacketId}`}
                    >
                      Open matching Work Packet
                    </Link>
                    <button
                      type="button"
                      className="pac-btn-secondary"
                      onClick={() => setChosenOptionId(null)}
                    >
                      Try another option
                    </button>
                  </div>
                </div>
              ) : null}

              <div id="facilitation" className="pac-subcard" style={{ marginTop: "1.25rem" }}>
                <div className="pac-btn-row" style={{ justifyContent: "space-between" }}>
                  <h4 style={{ margin: 0 }}>
                    15-Minute Facilitation Guide for Equity Committees and Teams
                  </h4>
                  <button
                    type="button"
                    className="pac-btn-secondary"
                    onClick={() => setShowFacilitation((prev) => !prev)}
                  >
                    {showFacilitation ? "Hide facilitation guide" : "Show 15-minute guide"}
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

      {activeTab === "handoff" ? (
        <section id="handoff" aria-labelledby="handoff-heading" className="pac-panel">
          <h2 id="handoff-heading">{node.consultRouteLabel}</h2>
          <p className="pac-lead">
            Use this tool to prepare the first 80% on your own, then hand off a clean, de-identified
            summary when human judgment, live facilitation, or leadership coaching is needed.
          </p>

          <div className="pac-two-col">
            <div className="pac-subcard">
              <label htmlFor="handoff-level" className="pac-label">
                Practice step or context
              </label>
              <select
                id="handoff-level"
                className="pac-input"
                value={handoffLevel}
                onChange={(e) => setHandoffLevel(e.target.value)}
              >
                {DEVELOPMENTAL_LEVELS.map((lvl) => (
                  <option key={lvl.id} value={`${lvl.label} — ${lvl.title}`}>
                    {lvl.label} — {lvl.title}
                  </option>
                ))}
              </select>

              <label htmlFor="handoff-moment" className="pac-label">
                1. De-identified situation (roles and process only—no names or case IDs)
              </label>
              <textarea
                id="handoff-moment"
                className="pac-textarea"
                rows={3}
                value={handoffMoment}
                onChange={(e) => setHandoffMoment(e.target.value)}
                placeholder="For example: Preparing a waiver policy update that affects rural and culturally specific providers"
              />

              <label htmlFor="handoff-tried" className="pac-label">
                2. Preparation already completed (the first 80%)
              </label>
              <textarea
                id="handoff-tried"
                className="pac-textarea"
                rows={3}
                value={handoffTried}
                onChange={(e) => setHandoffTried(e.target.value)}
                placeholder="For example: Completed a Policy Walk-Through draft and reviewed two Intercultural Practice Scenarios"
              />

              <label htmlFor="handoff-stuck" className="pac-label">
                3. Where human consultation or facilitation would help (the essential 20%)
              </label>
              <textarea
                id="handoff-stuck"
                className="pac-textarea"
                rows={3}
                value={handoffStuck}
                onChange={(e) => setHandoffStuck(e.target.value)}
                placeholder="For example: Aligning compliance and frontline teams before bringing options to leadership"
              />

              <label htmlFor="handoff-urgency" className="pac-label">
                4. Target meeting or decision date
              </label>
              <input
                id="handoff-urgency"
                type="text"
                className="pac-input"
                value={handoffUrgency}
                onChange={(e) => setHandoffUrgency(e.target.value)}
                placeholder="For example: Within 10 business days"
              />
            </div>

            <div className="pac-subcard">
              <h4>Prepared handoff brief</h4>
              {handoffResult.piiWarning ? (
                <div className="pac-warning-box" role="alert">
                  <strong>Privacy check:</strong> {handoffResult.piiWarning}. Remove client names,
                  PMI numbers, SSNs, or personal email addresses before sharing.
                </div>
              ) : null}
              {handoffResult.hasTribalContext ? (
                <div className="pac-tribal-box" role="note">
                  <strong>Mandatory Tribal sovereignty route:</strong> Because this note mentions
                  Tribal Nations or sovereignty context, route early through the ADSA Tribal
                  Collective and the DHS Office of Indian Policy (and your DHS Tribal Liaison).
                </div>
              ) : null}
              <pre className="pac-preview-pre">{handoffResult.summary}</pre>
              <div className="pac-btn-row" style={{ marginTop: "0.75rem" }}>
                <button
                  type="button"
                  className="pac-btn-primary"
                  onClick={() =>
                    downloadDraftFile(
                      `${node.short} Human Consultation Handoff Summary`,
                      handoffResult.summary,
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
                      `${node.short} Human Consultation Handoff Summary`,
                      handoffResult.summary,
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
                  onClick={() => copyText(handoffResult.summary, setHandoffStatus)}
                >
                  Copy summary
                </button>
              </div>
              {handoffStatus ? (
                <p role="status" className="pac-status">
                  {handoffStatus}
                </p>
              ) : null}
            </div>
          </div>
        </section>
      ) : null}

      {activeTab === "ecosystem" ? (
        <section aria-labelledby="ecosystem-heading" className="pac-panel">
          <h2 id="ecosystem-heading">One DHS and its divisions</h2>
          <p className="pac-lead">
            One DHS People, Access and Culture provides the shared developmental spine, intercultural
            foundations, and working draft tools. Each division—starting with One DSD—plugs in its
            own program reality, equity committees and teams, and human consultation pathway.
          </p>

          <div className="pac-two-col">
            {Object.values(PRACTITIONER_NODES).map((item) => (
              <div key={item.id} className="pac-subcard">
                <p className="pac-kicker">{item.roleTitle}</p>
                <h3>{item.fullName}</h3>
                <p>{item.focusSummary}</p>
                <p>
                  <strong>Human consultation &amp; equity bodies:</strong>{" "}
                  {item.consultRouteGuidance}
                </p>
                <p>
                  <strong>Agency boundaries:</strong> {item.agencyBoundaryNote}
                </p>
              </div>
            ))}
          </div>

          <div className="pac-subcard" style={{ marginTop: "1rem" }}>
            <h4>How another DHS division or equity team plugs in</h4>
            <ul className="pac-clean-list">
              <li>
                <strong>Keep the shared backbone intact:</strong> Four-level developmental spine,
                Cultural Humility Floor, WCAG 2.1 AA accessibility, zero-PII local storage, and
                strictly voluntary, non-credit framing.
              </li>
              <li>
                <strong>Add division-specific reality:</strong> Contribute 3 to 5 de-identified
                scenarios from your programs, name your equity committees and teams, and set your
                human consultation route.
              </li>
              <li>
                <strong>Honor three-way state agency boundaries:</strong> Keep DHS, DCYF, and DCT
                responsibilities clear and maintain formal Tribal consultation through the ADSA
                Tribal Collective and DHS Office of Indian Policy.
              </li>
            </ul>
          </div>
        </section>
      ) : null}
    </div>
  );
}
