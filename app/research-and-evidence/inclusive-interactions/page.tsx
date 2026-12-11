import Link from "next/link";
import { currentUnit } from "@/lib/unit";
import entry from "@/data/research-companions/inclusive-interactions.json";
import styles from "../racioethnic-equity/companion.module.css";

export const metadata = { title: entry.title, description: entry.summary };

export default function InclusiveInteractionsCompanion() {
  const unit = currentUnit();
  const pagePath = "/research-and-evidence/inclusive-interactions";
  return (
    <article className={styles.page}>
      <nav className={styles.breadcrumb} aria-label="Breadcrumb">
        <Link href="/">Home</Link>
        <span aria-hidden="true"> / </span>
        <Link href="/research-and-evidence">Research</Link>
        <span aria-hidden="true"> / </span>
        <span>Inclusive interactions and workgroup practice</span>
      </nav>
      <header className={styles.hero}>
        <p className={styles.eyebrow}>Research into practice</p>
        <h1>{entry.title}</h1>
        <p className={styles.lead}>{entry.summary}</p>
        <p className={styles.byline}>A learning companion from {unit.short} People, Access and Culture</p>
        <p className={styles.sourceLine}>
          Based on research by Bernstein and Salipante (2025) and related empirical studies. <a href="#source">Read the source and attribution</a>.
        </p>
        <div className={styles.downloads}>
          <a href={`/api/downloads/page?path=${encodeURIComponent(pagePath)}&format=pdf`} download>
            Read or save the companion (PDF)
          </a>
          <a href={`/api/downloads/page?path=${encodeURIComponent(pagePath)}&format=docx`} download>
            Download the companion (Word)
          </a>
        </div>
      </header>
      <nav className={styles.contents} aria-label="On this page">
        <p>Choose where to begin</p>
        <ul>
          {[
            ["start", "The main idea"],
            ["concepts", "Explore the ideas"],
            ["situation", "Consider a situation"],
            ["connections", "Connect with resources"],
            ["evidence", "Look at the evidence"],
          ].map(([id, label]) => (
            <li key={id}><a href={`#${id}`}>{label}</a></li>
          ))}
        </ul>
      </nav>
      <section id="start" className={styles.reading}>
        <h2>Start with an experience you recognize</h2>
        {entry.opening.map(p => <p key={p}>{p}</p>)}
        <p className={styles.takeaway}>{entry.takeaway}</p>
        <p className={styles.note}>
          The authors&apos; framework, independent empirical studies, and the program&apos;s examples are distinguished throughout. These examples invite inquiry; they do not describe a finding about DHS or DSD staff.
        </p>
      </section>
      <section id="concepts" className={styles.reading}>
        <p className={styles.eyebrow}>Understand the idea</p>
        <h2>Four ideas to explore</h2>
        <p>Open an idea for a short explanation and an everyday example. You do not need to remember the research terms to use these questions.</p>
        {entry.concepts.map(c => (
          <details className={styles.detail} key={c.title}>
            <summary>{c.title}</summary>
            <div>
              <p className={styles.term}>{c.term}</p>
              <p>{c.meaning}</p>
              <p><strong>For example:</strong> {c.example}</p>
              <details>
                <summary>How this connects to the research</summary>
                <p>{c.text}</p>
              </details>
              <p><strong>A question to consider:</strong> {c.question}</p>
            </div>
          </details>
        ))}
      </section>
      <section id="situation" className={styles.reading}>
        <p className={styles.eyebrow}>Explore a decision</p>
        <h2>{entry.case.title}</h2>
        <p className={styles.note}>{entry.case.label}</p>
        {entry.case.paragraphs.map(p => <p key={p}>{p}</p>)}
        <h3>{entry.case.question}</h3>
        <p>Consider an approach, then open it to explore what it might reveal.</p>
        {entry.case.choices.map(c => (
          <details className={styles.detail} key={c.label}>
            <summary>{c.label}</summary>
            <div><p>{c.feedback}</p></div>
          </details>
        ))}
        <p>{entry.case.reflection}</p>
      </section>
      <section className={styles.reading}>
        <h2>Consider the different parts of people&apos;s lives</h2>
        {entry.intersection.map(p => <p key={p}>{p}</p>)}
        <p>
          {unit.id === "dsd"
            ? "In DSD, this might begin with how a workgroup rotates meeting roles, welcomes a new team member, or reviews a recurring workload decision together. Disability services is the setting; the inquiry includes race, disability, language, role, and other intersecting experiences."
            : "Across DHS, this might begin with how a unit runs recurring meetings, welcomes newcomers, or checks recurring work decisions together. Different divisions may need different examples and evidence."}
        </p>
      </section>
      <section id="connections">
        <div className={styles.reading}>
          <p className={styles.eyebrow}>Build on what is here</p>
          <h2>Connections and places to go deeper</h2>
          <p>A related resource is a starting point, not proof that a topic is fully covered. These connections show where the framework adds a useful practice and where teams can build repeatable habits.</p>
        </div>
        <div className={styles.resourceGrid}>
          {entry.connections.map(c => (
            <section className={styles.resource} key={c.href}>
              <h3><Link href={c.href}>{c.title}</Link></h3>
              <p>{c.why}</p>
              <details>
                <summary>Where more depth could help</summary>
                <p>{c.gap.replace(/^Further depth to develop: /, "")}</p>
              </details>
            </section>
          ))}
        </div>
      </section>
      <section className={styles.reading}>
        <h2>Try one useful practice with your team</h2>
        <p>If this connects with how your team works together, you might try these steps with colleagues using our printable team sheets. There is no requirement to submit a reflection.</p>
        <ol className={styles.steps}>{entry.try.map(p => <li key={p}>{p}</li>)}</ol>
        {unit.id === "dsd" ? (
          <p><Link href="/one-dsd/workplace/practice-together">Open the seven printable team sheets in Practice together</Link></p>
        ) : null}
      </section>
      <section id="evidence" className={styles.reading}>
        <p className={styles.eyebrow}>Look more closely</p>
        <h2>What the research supports</h2>
        <p>The monograph and independent studies are worth reading in their own right. These notes help distinguish the findings and their limits from the practices we bring into the program.</p>
        {entry.evidence.map(e => (
          <details className={styles.detail} key={e.title}>
            <summary>{e.title}</summary>
            <div><p>{e.text}</p></div>
          </details>
        ))}
      </section>
      <section className={styles.reading}>
        <h2>Questions for future resources</h2>
        <p>These are proposed directions, not completed courses. Each would need its own evidence and practical examples.</p>
        {entry.nextResources.map(r => (
          <div className={styles.future} key={r.title}>
            <h3>{r.title}</h3>
            <p>{r.description}</p>
          </div>
        ))}
      </section>
      <section id="source" className={`${styles.reading} ${styles.source}`}>
        <h2>The research and its authors</h2>
        <p><strong>{entry.source.title}</strong></p>
        <p>{entry.source.authors}. {entry.source.year}. <em>{entry.source.journal}.</em></p>
        <p>{entry.source.credit}</p>
        <p><a href={entry.source.doi} target="_blank" rel="noopener noreferrer">Open the publisher&apos;s page</a></p>
        <p className={styles.note}>{entry.source.scope}</p>
        <p className={styles.note}>
          The companion&apos;s explanations, fictional example, and resource-development suggestions are program-authored interpretations. They are not quotations from the authors, additional findings of the study, or official agency policy.
        </p>
        <p><Link href="/research-and-evidence">Return to Research and evidence</Link></p>
      </section>
    </article>
  );
}
