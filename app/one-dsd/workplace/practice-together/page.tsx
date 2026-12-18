import Link from "next/link";
import { PageBand } from "@/components/page-band";
import { currentUnit } from "@/lib/unit";
import { PRACTICE_TOGETHER_SHEETS } from "@/lib/workplace/practice-together";
import "../workplace.css";

export const metadata = {
  title: "Practice together as a team",
  description: "Printable, downloadable team sheets for repeated inclusive workgroup practice in One DSD.",
};

export default function PracticeTogetherPage() {
  const agency = currentUnit().id === "dhs";
  return (
    <div className="shell workplace-page">
      <nav className="crumbs" aria-label="Breadcrumb">
        <Link href="/">Home</Link>
        {agency ? <> › <Link href="/areas/dsd">Disability Services Division</Link></> : null}
        {" › "}
        <Link href="/one-dsd/workplace">One DSD Workplace</Link>
        {" › "}Practice together
      </nav>

      <PageBand
        title="Practice together as a team"
        lead="What’s one small change your team could try at its next meeting?"
        image="/images/water/02.webp"
      >
        <p className="workplace-lede">
          You might try a different way to welcome someone, invite ideas or make a decision. Agree on a time to ask the team what helped and what needs another try.
        </p>
        <p>
          Anyone can join in. Participation is voluntary. The sheets are for use on paper or as downloaded files. This page doesn’t track, score or save your work.
        </p>
      </PageBand>

      <section aria-labelledby="practice-sheets-title">
        <h2 id="practice-sheets-title">Seven printable team sheets</h2>
        <p>
          Choose a sheet for a meeting or decision that’s coming up. You can print it or download a Word or PDF copy.
        </p>
        <ul className="workplace-resources">
          {PRACTICE_TOGETHER_SHEETS.map(sheet => (
            <li key={sheet.slug}>
              <p className="meta">Sheet {sheet.number} · {sheet.category} · {sheet.time}</p>
              <h3>
                <Link href={`/one-dsd/workplace/practice-together/${sheet.slug}`}>{sheet.title}</Link>
              </h3>
              <p>{sheet.summary}</p>
              <p className="meta">
                <Link href={`/one-dsd/workplace/practice-together/${sheet.slug}`}>Open sheet</Link>
                {" · "}
                <a href={`/api/downloads/page?path=${encodeURIComponent(`/one-dsd/workplace/practice-together/${sheet.slug}`)}&format=docx`} download>
                  Download Word
                </a>
                {" · "}
                <a href={`/api/downloads/page?path=${encodeURIComponent(`/one-dsd/workplace/practice-together/${sheet.slug}`)}&format=pdf`} download>
                  Download PDF
                </a>
              </p>
            </li>
          ))}
        </ul>
      </section>

      <section aria-labelledby="practice-series-title">
        <h2 id="practice-series-title">Keep practicing across meetings</h2>
        <div className="workplace-option-cards">
          <div className="workplace-option">
            <p className="workplace-paragraph-card">
              <Link href="/learn/leadership/team-kits">Team discussion kits (16-part series)</Link>: Use one 20-minute realistic situation in a team meeting, pair people who do not usually work together, rotate who guides, and begin the next meeting with a brief return step on what people tried.
            </p>
          </div>
          <div className="workplace-option">
            <p className="workplace-paragraph-card">
              <Link href="/one-dsd/amplify/gatherings">Voluntary staff gatherings</Link>: Bring people together across roles around a small shared task—such as reviewing a service draft or collecting plain-language ideas—so every participant has an equal, active part.
            </p>
          </div>
        </div>
      </section>

      <section aria-labelledby="practice-research-title">
        <h2 id="practice-research-title">Why repeated practice and accountability belong together</h2>
        <p>
          Research on workplace inclusion shows that positive contact between colleagues helps most when it is structured, repeated over time, and paired with clear, shared accountability for fair decisions and respectful behavior. Positive feelings alone are not enough if unfair patterns go unexamined.
        </p>
        <p>
          <Link href="/research-and-evidence/inclusive-interactions">Read the research companion: How working together builds inclusion</Link>
          {" · "}
          <Link href="/one-dsd/workplace">Return to One DSD Workplace</Link>
        </p>
      </section>
    </div>
  );
}
