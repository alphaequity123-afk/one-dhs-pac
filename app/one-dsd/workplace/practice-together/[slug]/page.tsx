import { TeachingNote } from "@/components/teaching-note";
import { teamExamples } from "@/lib/learning/team-examples";
import Link from "next/link";
import { notFound } from "next/navigation";
import { PrintButton } from "@/components/print-button";
import { PRACTICE_TOGETHER_SHEETS, practiceSheetBySlug } from "@/lib/workplace/practice-together";
import { currentUnit } from "@/lib/unit";

export function generateStaticParams() {
  return PRACTICE_TOGETHER_SHEETS.map(sheet => ({ slug: sheet.slug }));
}

export async function generateMetadata({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const sheet = practiceSheetBySlug(slug);
  return {
    title: sheet ? `${sheet.title} · Practice together` : "Practice together",
    description: sheet?.summary,
  };
}

export default async function PracticeSheetPage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const sheet = practiceSheetBySlug(slug);
  if (!sheet) notFound();

  const agency = currentUnit().id === "dhs";
  const pagePath = `/one-dsd/workplace/practice-together/${sheet.slug}`;
  const docxHref = `/api/downloads/page?path=${encodeURIComponent(pagePath)}&format=docx`;
  const pdfHref = `/api/downloads/page?path=${encodeURIComponent(pagePath)}&format=pdf`;

  return (
    <article className="team-kit">
      <nav className="team-kit-back no-print" aria-label="Breadcrumb">
        <Link href="/">Home</Link>
        {agency ? <> · <Link href="/areas/dsd">DSD</Link></> : null}
        {" · "}
        <Link href="/one-dsd/workplace">One DSD Workplace</Link>
        {" · "}
        <Link href="/one-dsd/workplace/practice-together">All seven team sheets</Link>
      </nav>

      <header>
        <p className="eyebrow">Team sheet {sheet.number} of {PRACTICE_TOGETHER_SHEETS.length} · {sheet.category}</p>
        <h1>{sheet.title}</h1>
        <p>{sheet.purpose}</p>
        <div className="no-print"><TeachingNote compact guide={teamExamples[sheet.slug]} /></div>
        <p className="meta"><strong>Who can use it:</strong> {sheet.audience} · <strong>Time:</strong> {sheet.time}</p>
        <div className="downloads no-print" role="group" aria-label={`Print or download ${sheet.title}`}>
          <PrintButton />
          <a className="chip-button" href={docxHref} download aria-label={`Download ${sheet.title} as Word`}>Download Word</a>
          <a className="chip-button" href={pdfHref} download aria-label={`Download ${sheet.title} as PDF`}>Download PDF</a>
        </div>
      </header>

      {sheet.sections.map((section, idx) => (
        <section key={section.heading} aria-labelledby={`sheet-sec-${idx}`}>
          <h2 id={`sheet-sec-${idx}`}>{section.heading}</h2>
          {section.paragraphs?.map(p => <p key={p}>{p}</p>)}
          {section.ordered?.length ? (
            <ol className="team-kit-plan">
              {section.ordered.map(item => <li key={item}>{item}</li>)}
            </ol>
          ) : null}
          {section.bullets?.length ? (
            <ul>
              {section.bullets.map(item => <li key={item}>{item}</li>)}
            </ul>
          ) : null}
          {section.table ? (
            <div style={{ overflowX: "auto" }}>
              <table>
                <thead>
                  <tr>
                    {section.table.headers.map(h => <th key={h} scope="col">{h}</th>)}
                  </tr>
                </thead>
                <tbody>
                  {section.table.rows.map((row, rIdx) => (
                    <tr key={`${section.heading}-row-${rIdx}`}>
                      {row.map((cell, cIdx) => (
                        <td key={`${rIdx}-${cIdx}`}>{cell || "\u00A0"}</td>
                      ))}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          ) : null}
        </section>
      ))}

      {sheet.relatedLinks.length ? (
        <section aria-labelledby="sheet-related" className="no-print">
          <h2 id="sheet-related">Related resources</h2>
          <ul>
            {sheet.relatedLinks.map(link => (
              <li key={link.href}><Link href={link.href}>{link.title}</Link></li>
            ))}
          </ul>
        </section>
      ) : null}
    </article>
  );
}
