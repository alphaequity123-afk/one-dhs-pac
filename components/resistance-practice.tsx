import { LAYERS, type Situation } from "@/lib/culture-navigation";

/** The same prompts are available before practice and in the full text. */
export function ResistanceGuide({ path }: { path: NonNullable<Situation["equityPath"]> }) {
  return path === "staff" ? <>
    <p>It’s easy to agree in a meeting and think of a question on the way out. You can still go back. “I’ve been thinking about what you said. Could you show me where things got difficult?”</p>
    <p>Whose word did you take at face value? In a predominantly White workplace, consider whether White colleagues get a different hearing. Compare what people were asked to prove before drawing conclusions about anyone’s motives.</p>
    <p>A White ally might raise the issue with peers or make time on an agenda. You can offer help privately, too. Ask before sharing someone else’s experience.</p>
    <p>If you’re doing the equity work and support is thin, try asking, “What would help you decide?” An ally might bring the question to a meeting. The person who sets priorities can make time for the work.</p>
  </> : <>
    <p>It can be hard to hear that a decision you made got in someone’s way. Give yourself a moment. “I’d like to understand what happened. Where did the process stop working?”</p>
    <p>Would you make more time for a similar problem if it came up outside an equity review? Think about what you can change before you approve the work. If everyone’s time is spoken for, say what can wait.</p>
    <p>Tell the team who can make the change and when you’ll follow up. Even if the answer is no, people deserve to hear why. If the decision sits with someone else, explain what’s at stake and offer a way forward while there’s still time.</p>
  </>;
}

export function ResistancePatterns() {
  return <p className="culture-role">A delay can have several explanations. If someone has a concern, ask what would help settle it. If people agree but the work keeps slipping, find out who can make time for it. If findings keep disappearing or someone fears retaliation, help them reach someone authorized to review the concern independently. They shouldn’t have to confront a senior colleague to get help.</p>;
}

/** Native disclosure keeps every branch readable without JavaScript, a response, or a second copy of the case. */
export function ResistanceText({ situation: s, unit }: { situation: Situation; unit: "dsd" | "dhs" }) {
  if (!s.equityPath || !s.interpret) return null;
  return <details className="culture-text">
    <summary>Read the full {s.equityPath === "staff" ? "staff" : "leadership"} example</summary>
    <div className="culture-transcript">
      <ResistanceGuide path={s.equityPath} />
      <p>{s[unit]}</p>
      <details><summary>How might this look from another role?</summary>
        {LAYERS.map(l => <p key={l.id}><strong>{l.title}.</strong> {s.role[l.id]}</p>)}
      </details>
      <h4>{s.interpret.question}</h4>
      <p>{s.interpret.observation}</p>
      <ol>{s.interpret.options.map(o => <li key={o.text}>
        <p><strong>{o.text}</strong></p><p>{o.coaching}</p>
      </li>)}</ol>
      {s.moments.map(m => <div key={m.question}>
        <h4>{m.question}</h4>
        <p>{m.observation}</p>
        <ol>{m.options.map(o => <li key={o.text}>
          <p><strong>{o.text}</strong></p>
          <p>{o.outcome}</p>
          <p>{o.coaching}</p>
        </li>)}</ol>
      </div>)}
      <h4>What if things were a little different?</h4>
      <p>{s.variation}</p>
      <ResistancePatterns />
      <h4>What would you try at work?</h4>
      <p>{s.reflect}</p>
      <ul>{s.resources.map(r => <li key={r.href}><a href={r.href}>{r.title}</a></li>)}</ul>
    </div>
  </details>;
}
