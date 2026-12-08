import Link from "next/link";
import { redirect } from "next/navigation";
import { currentUnit } from "@/lib/unit";
import { foundationArticles, foundationProvisions } from "@/lib/program-foundation/charter";

export const metadata = { title: "Program charter" };

/**
 * One DSD only, moved from the original One DSD app on 2026-12-07. The document is titled "Program charter"; the page
 * describes it as the charter of One DSD People, Access and Culture. One DHS opens How to use One DHS instead.
 */
export default function ProgramCharterPage() {
  const unit = currentUnit();
  if (unit.id !== "dsd") redirect("/user-guide");
  return <div className="shell">
    <p className="crumbs"><Link href="/about">About</Link> › Program charter</p>
    <h1>Program charter</h1>
    <p className="reading">The principles and responsibilities guiding {unit.name}.</p>
    <p className="notice">This charter is a proposal. Applicable law, approved DHS policies and existing decision authority continue to govern official work.</p>
    {foundationArticles.map(article => <details className="transcript" key={article.id}>
      <summary><strong>Article {article.id}. {article.title}</strong></summary>
      {foundationProvisions.filter(provision => provision.article === article.id).map(provision => <section key={provision.id} className="reading">
        <h2>{provision.id} {provision.title}</h2>
        <p>{provision.summary}</p>
      </section>)}
    </details>)}
  </div>;
}
