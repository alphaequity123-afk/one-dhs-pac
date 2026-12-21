import Link from "next/link";
import { ResourceDownloads } from "@/components/resource-downloads";
import { AMPLIFY_COMPANIONS, AMPLIFY_NAV, amplifyGuide, type AmplifyExample, type AmplifyGuideId, type AmplifyLink } from "@/lib/amplify/guides";
import { IdeaBrief } from "./idea-brief";
import styles from "./amplify-guide.module.css";

function Anchor({ link }: { link: AmplifyLink }) {
  return link.href.startsWith("/") ? <Link href={link.href}>{link.label}</Link> : <a href={link.href}>{link.label}</a>;
}

function Example({ example, id }: { example: AmplifyExample; id: string }) {
  return <figure className={styles.example} aria-labelledby={`amplify-example-${id}`}>
    <figcaption><p className="eyebrow">A practice example</p><h3 id={`amplify-example-${id}`}>{example.title}</h3><p>{example.intro}</p></figcaption>
    {example.dialogue ? <ol className={styles.dialogue}>{example.dialogue.map(([speaker, text], index) => <li key={index}><strong>{speaker}</strong><span>{text}</span></li>)}</ol> : null}
    {example.rows ? <table className="reading-table"><caption className={styles.caption}>{example.title}</caption><thead><tr><th scope="col">{example.columns?.[0]}</th><th scope="col">{example.columns?.[1]}</th></tr></thead><tbody>{example.rows.map(([label, text]) => <tr key={label}><th scope="row">{label}</th><td>{text}</td></tr>)}</tbody></table> : null}
    <p className={styles.prompt}>{example.prompt}</p>
  </figure>;
}

/** Ideas into practice, For co-leads and Room to recharge (lib/amplify/guides.ts). */
export function AmplifyGuide({ id }: { id: AmplifyGuideId }) {
  const page = amplifyGuide(id);
  const path = `/one-dsd/amplify/${id}`;
  return <article className={`shell ${styles.page}`}>
    <p className="crumbs"><Link href="/one-dsd">One DSD</Link> › <Link href="/one-dsd/amplify">Amplify Equity</Link> › {page.title}</p>
    <header><h1>{page.title}</h1><p>{page.intro}</p></header>
    <nav aria-label="Amplify Equity" className={styles.nav}>{AMPLIFY_NAV.map(link => <Link key={link.href} href={link.href} aria-current={link.href === path ? "page" : undefined}>{link.label}</Link>)}</nav>
    <ResourceDownloads slug={`amplify-${id}`} title={page.title} noun="page" download={`/api/downloads/page?path=${encodeURIComponent(path)}`} share={path} />
    <div className={styles.layout}>
      <div className={styles.sections}>
        {page.sections.map((section, index) => <div key={section.title}>
          <section aria-labelledby={`amplify-section-${index}`}>
            <h2 id={`amplify-section-${index}`}>{section.title}</h2>
            {typeof section.body === "string" ? <p>{section.body}</p> : <ul>{section.body.map(item => <li key={item}>{item}</li>)}</ul>}
          </section>
          {page.example.after === index ? <Example example={page.example} id={id} /> : null}
        </div>)}
        {page.tool === "idea" ? <IdeaBrief /> : null}
        {page.explore ? <section className={styles.explore} aria-labelledby="amplify-explore"><h2 id="amplify-explore">Explore further</h2><ul>{page.explore.map(link => <li key={link.href}><Anchor link={link} /></li>)}</ul></section> : null}
      </div>
      <aside className={styles.sidebar} aria-labelledby="amplify-companions">
        <h2 id="amplify-companions">{AMPLIFY_COMPANIONS.title}</h2>
        <ul>{AMPLIFY_COMPANIONS.links.map(link => <li key={link.href}><Anchor link={link} /></li>)}</ul>
      </aside>
    </div>
  </article>;
}
