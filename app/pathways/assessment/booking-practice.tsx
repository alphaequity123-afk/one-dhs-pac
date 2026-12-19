"use client";

import { useRef, useState } from "react";
import { file } from "@/components/guided/tools";

const situations = {
  staff: {
    question: "What would you say to the caller?",
    choices: [
      {
        answer: "“I can send you the link again.”",
        result: "The caller reaches the same button. Tuesday could fill up while they try again.",
        next: "Ask how they would like to confirm. With permission, check whether you can hold Tuesday or reach someone who can.",
      },
      {
        answer: "“Would you like me to check whether we can hold Tuesday while we work this out?”",
        result: "The caller can choose whether to accept help. The time is still unconfirmed.",
        next: "Use an approved way to confirm or request a hold. If you need a scheduler, stay with the request until they accept it. Agree on how and when the caller will hear back.",
      },
    ],
    authority: "You can ask what works for the caller and check who can reserve the time. Promise only what you can do.",
    escalate: "If the slot is about to expire, contact the scheduling lead now. Report the blocked button to the web team without including personal details.",
    check: "Did the caller keep Tuesday without starting over? Ask whether they received confirmation in a format they can use.",
  },
  leader: {
    question: "What would you ask your team to do?",
    choices: [
      {
        answer: "“Let’s have staff answer the booking line whenever they have time.”",
        result: "When everyone is busy, nobody owns the call. A person relying on the phone could lose a time that someone using a mouse can still book.",
        next: "Ask staff when calls go unanswered. Name a person to cover the line and a backup for those hours.",
      },
      {
        answer: "“Let’s cover the phone line today and set a deadline for fixing the form.”",
        result: "Callers have a way to reach a scheduler. Anyone who cannot call still faces the same barrier.",
        next: "Confirm a backup and a way to request help without calling. Ask the web team to test the full booking process with keyboard users before closing the issue.",
      },
    ],
    authority: "You can assign coverage, name a backup and agree on a repair date with the person responsible for the form.",
    escalate: "If you cannot authorize coverage or a repair, take the gap to the program owner today. Ask who will cover requests while the fix is pending.",
    check: "Compare the share of attempted bookings that kept the chosen time online and by phone. Include abandoned attempts and check how long people waited for help.",
  },
};

const example = [
  ["What decision is still open?", "How can people confirm the time they chose without having to call?"],
  ["What do we need to check?", "The keyboard stops at Confirm. We need to check when someone can answer the booking line."],
  ["What will we try?", "Test both routes, ask which method works and fix the keyboard barrier."],
  ["Who will act, and when?", "The scheduling lead will arrange coverage today. The web team will test the repair before the next booking window."],
  ["How will we know it helped?", "Check whether people kept the time they chose using their preferred method."],
];

function BookingPlan() {
  const [values, setValues] = useState(() => example.map(([, value]) => value));
  const [message, setMessage] = useState("");
  const filled = values.some(value => value.trim());
  function replace(clear: boolean) {
    if (filled && !window.confirm(clear ? "Clear the plan on this page?" : "Replace your plan with the fictional example?")) return;
    setValues(example.map(([, value]) => clear ? "" : value));
    setMessage(clear ? "Plan cleared." : "Fictional example restored.");
  }
  return <details className="gd-more theme-plain" id="plan" data-private-work>
    <summary>Make a plan</summary>
    <p className="gd-note">Edit the fictional example or clear it to start fresh. Leave out names and private details. Your edits stay on this page until you leave. A download saves a copy on this device.</p>
    {example.map(([label], i) => <div className="gd-field" key={label}>
      <label htmlFor={"booking-" + i}>{label}</label>
      <textarea id={"booking-" + i} rows={3} autoComplete="off" maxLength={3000}
        value={values[i]} onChange={event => {
          const value = event.currentTarget.value;
          setValues(previous => previous.map((item, k) => k === i ? value : item));
          setMessage("");
        }} />
    </div>)}
    <div className="gd-actions">
      <button type="button" className="gd-btn" disabled={!filled} onClick={() => {
        file("One-DSD-booking-plan.txt", example.map(([label], i) => label + "\n" + values[i]).join("\n\n"));
        setMessage("Download requested.");
      }}>Download plan</button>
      <button type="button" className="gd-txt" onClick={() => replace(true)}>Clear plan</button>
      <button type="button" className="gd-txt" onClick={() => replace(false)}>Use example</button>
    </div>
    <p role="status">{message}</p>
  </details>;
}

export function BookingPractice({ initialLeader }: { initialLeader: boolean }) {
  const [leader, setLeader] = useState(initialLeader);
  const [selected, setSelected] = useState({ staff: -1, leader: -1 });
  const role = leader ? "leader" : "staff";
  const situation = situations[role];
  const feedback = situation.choices[selected[role]];
  const first = useRef<HTMLButtonElement>(null);
  const result = useRef<HTMLHeadingElement>(null);
  function switchRole(next: boolean) {
    const url = new URL(window.location.href);
    if (next) url.searchParams.set("role", "leader");
    else url.searchParams.delete("role");
    window.history.replaceState(null, "", url);
    setLeader(next);
  }
  function respond(index: number) {
    setSelected(previous => ({ ...previous, [role]: index }));
    requestAnimationFrame(() => (index < 0 ? first : result).current?.focus());
  }
  return <div className="gd gd-wrap gd-page">
    <a className="gd-back" href={leader ? "/pathways/practice?role=leader" : "/pathways/practice"}>Practice · See all situations</a>
    <div className="gd-head">
      <h1>Can I keep my appointment?</h1>
      <div className="gd-roles" role="group" aria-label="Perspective">
        <button type="button" aria-pressed={!leader} onClick={() => switchRole(false)}>Staff</button>
        <button type="button" aria-pressed={leader} onClick={() => switchRole(true)}>Leadership</button>
      </div>
    </div>
    <p className="gd-lead">A caller says, “I picked Tuesday for my disability services assessment, but I can’t reach the Confirm button with my keyboard. Can you help me keep that time?”</p>
    <div className="gd-layout">
      <section className="gd-body" aria-labelledby="booking-question">
        <p className="gd-label">Fictional situation</p>
        <h2 id="booking-question">{situation.question}</h2>
        <div className="gd-choices">{situation.choices.map(({ answer }, i) =>
          <button type="button" key={answer} ref={i === 0 ? first : undefined}
            aria-pressed={selected[role] === i} onClick={() => respond(i)}>{answer}</button>
        )}</div>
        {feedback && <div className="gd-callout" data-feedback>
          <h3 tabIndex={-1} ref={result} aria-describedby="booking-result">What could happen</h3>
          <p id="booking-result">{feedback.result}</p>
          <p><strong>What to do next</strong></p>
          <p>{feedback.next}</p>
          <button type="button" className="gd-txt" onClick={() => respond(-1)}>Try again</button>
        </div>}
        <h2>Check what changed</h2>
        <p>{situation.check}</p>
        <details id="measure" className="gd-more theme-plain" style={{ marginTop: "1.25rem" }}>
          <summary>How to measure access</summary>
          <p>For each booking method, divide the number of attempts that confirmed the chosen time by all attempts, including those people abandoned. Compare the same weeks before and after the change.</p>
          <p>Check waiting times and ask people what still gets in the way. If callers still lose their times, revisit coverage and test the form again.</p>
          <a href="/pathways/disparities/plan" target="_blank" rel="noopener noreferrer">Plan how to investigate a gap (new tab)</a>
        </details>
        <BookingPlan />
      </section>
      <aside className="gd-aside" aria-label="Guidance and resources">
        <section aria-live="polite">
          <h2>{leader ? "As a leader" : "As a staff member"}</h2>
          <p>{situation.authority}</p>
          <p>{situation.escalate}</p>
        </section>
        <h2>Related resources</h2>
        <div className="gd-links">
          <a href="/community-stories#home" target="_blank" rel="noopener noreferrer">Equity Analysis Toolkit (new tab)</a>
          <a href="/community-stories#brief/african-american" target="_blank" rel="noopener noreferrer">Denise and Aunt Jo (new tab)</a>
          <a href={"/pathways/resistance/practice" + (leader ? "?role=leader" : "")} target="_blank" rel="noopener noreferrer">Respond to resistance (new tab)</a>
          <a href={"/pathways/goals?goal=6" + (leader ? "&role=leader" : "")} target="_blank" rel="noopener noreferrer">Communication and accessibility (new tab)</a>
        </div>
      </aside>
    </div>
  </div>;
}
