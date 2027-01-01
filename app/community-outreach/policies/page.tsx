import { TeachingNote } from "@/components/teaching-note";
import type { Metadata } from "next";
import { PageLink as Link } from "@/components/community-outreach/page-link";
import { CatList, CatPager, CatResultStatus, CatRow } from "@/components/community-outreach/cat-list";
import { PageDownloads } from "@/components/community-outreach/page-downloads";
import { policyHref } from "@/lib/community-outreach/catalog";
import { catOneLine, catPaginate, catParam } from "@/lib/community-outreach/paging";
import { allAppliesTo, allPrograms, formatPolicyDate, getPoliciesData, searchPolicies, type Policy } from "@/lib/community-outreach/policies";
import styles from "../hub.module.css";

export const metadata: Metadata = {
  title: "Policies that shape disability services",
  description: "Plain-language summaries of the Minnesota statutes, rules, manual pages, waiver plans, department policies, bulletins, federal rules and reports that shape disability services, each with its official source.",
};

const PER_PAGE = 12;
const BASE = "/community-outreach/policies";

type Query = { q?: string | string[]; search?: string | string[]; kind?: string | string[]; program?: string | string[]; "applies-to"?: string | string[]; page?: string | string[] };

function same(a: string, b: string): boolean {
  return a.trim().toLocaleLowerCase("en-US") === b.trim().toLocaleLowerCase("en-US");
}

/** The most recent date the policy itself carries, for its one-line row. No date when the source shows none. */
function rowDate(p: Policy): string {
  if (p.lastUpdated) return `Last updated ${formatPolicyDate(p.lastUpdated)}`;
  if (p.effective) return `Effective ${formatPolicyDate(p.effective)}`;
  return "";
}

/**
 * The policy catalog, moved from the original One DSD app on 2026-12-21. Each summary opens its library record
 * (/r/<slug>). The summaries' wording is unchanged; the dates their facts were checked are not shown (owner rule).
 * Rendered per request because the filters are in the address; the data is in memory, so it stays quick.
 */
export default async function PoliciesPage({ searchParams }: { searchParams: Promise<Query> }) {
  const query = await searchParams;
  const kind = catParam(query.kind);
  const program = catParam(query.program);
  const appliesTo = catParam(query["applies-to"]);
  const search = (catParam(query.q) || catParam(query.search)).slice(0, 200);
  const data = getPoliciesData();
  const kinds = data.kinds;
  const kindTitle = new Map(kinds.map(k => [k.id, k.title]));

  let matches = data.policies;
  if (kind) matches = matches.filter(p => p.kind === kind);
  if (program) matches = matches.filter(p => p.programs.some(name => same(name, program)));
  if (appliesTo) matches = matches.filter(p => p.appliesTo.some(name => same(name, appliesTo)));
  if (search) matches = searchPolicies(search, matches);
  // Keep the order of the kinds, as the catalog has always been read.
  const kindOrder = new Map(kinds.map((k, i) => [k.id, i]));
  matches = matches.slice().sort((a, b) => (kindOrder.get(a.kind) ?? 99) - (kindOrder.get(b.kind) ?? 99));
  const filtered = Boolean(kind || program || appliesTo || search);
  const page = catPaginate(matches, catParam(query.page), PER_PAGE);
  const params = { q: search, kind, program, "applies-to": appliesTo };
  const selectedKind = kinds.find(k => k.id === kind);

  return <div className={styles.page}>
    <p className={styles.kicker}><Link href="/community-outreach">Community Outreach and Engagement</Link></p>
    <h1 className={styles.title}>Policies that shape disability services</h1>
    <p className={styles.lede}>The statutes, rules, manual pages, waiver plans, department policies, bulletins, federal rules and reports that decide who gets home and community-based services in Minnesota, what they get, and who is responsible.</p>
    <TeachingNote subject="policy" compact />
    <p className={styles.note}>These are summaries written in plain language. The policy itself is the source document: each entry links to it. Check the date on the source before relying on it, because policies change.</p>
    <details className={styles.more}>
      <summary>About each kind of policy and how to use them</summary>
      <dl>{kinds.map(k => <div key={k.id} id={`kind-${k.id}`}>
        <dt><strong><Link href={`${BASE}?kind=${k.id}`}>{k.title}</Link></strong> ({data.policies.filter(p => p.kind === k.id).length})</dt>
        <dd style={{ margin: "0 0 0.75rem" }}>{k.intro}</dd>
      </div>)}</dl>
      <p><Link href="/community-outreach/how-the-system-connects">How the system connects</Link> shows where each policy sits between the Department of Human Services, lead agencies, providers and the people they serve. <Link href="/equity-review">Equity review</Link> holds the review tools. <Link href="/equity-review/analyze">Analyze a policy document</Link> to work through the text of a policy section by section.</p>
    </details>

    <form method="get" action={BASE} className={styles.filters} role="search" aria-label="Find a policy">
      <label htmlFor="policy-q">Search
        <input id="policy-q" type="search" name="q" defaultValue={search} placeholder="Words in a policy" />
      </label>
      <label htmlFor="policy-kind">Kind
        <select id="policy-kind" name="kind" defaultValue={kind}>
          <option value="">All kinds</option>
          {kinds.map(k => <option key={k.id} value={k.id}>{k.title}</option>)}
        </select>
      </label>
      <label htmlFor="policy-program">Program
        <select id="policy-program" name="program" defaultValue={program}>
          <option value="">All programs</option>
          {allPrograms().map(name => <option key={name} value={name}>{name}</option>)}
        </select>
      </label>
      <label htmlFor="policy-applies-to">Applies to
        <select id="policy-applies-to" name="applies-to" defaultValue={appliesTo}>
          <option value="">Everyone</option>
          {allAppliesTo().map(name => <option key={name} value={name}>{name}</option>)}
        </select>
      </label>
      <button className={styles.button} type="submit">Show</button>
      {filtered ? <Link href={BASE}>Show all policies</Link> : null}
    </form>

    {selectedKind ? <p>{selectedKind.intro}</p> : null}
    <CatResultStatus page={page} noun="policy" nouns="policies" of={data.policies.length} empty="No policy matches these filters. Try fewer filters or different words." />
    {page.items.length ? <CatList label="Policies">
      {page.items.map(p => <CatRow key={p.id} id={`policy-${p.id}`}
        title={<Link href={policyHref(p.id)}>{p.title}</Link>}
        line={catOneLine(p.summary)}
        meta={[kindTitle.get(p.kind) ?? p.kind, rowDate(p)].filter(Boolean).join(" · ")} />)}
    </CatList> : null}
    <CatPager page={page} basePath={BASE} params={params} label="Policy result pages" />

    <p>
      <Link href="/community-outreach/how-the-system-connects">How the system connects</Link> · <Link href="/equity-review">Equity review</Link> · <Link href="/equity-review/analyze">Analyze a policy document</Link>
    </p>
    <PageDownloads path={BASE} title="Policies that shape disability services" noun="policy catalog" />
  </div>;
}
