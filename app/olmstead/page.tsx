import decisions from "@/data/olmstead/decisions.json";
import documentText from "@/data/olmstead/source.json";
import { JOB_FAMILIES } from "@/lib/workforce/matrix";
import { unitId } from "@/lib/unit";
import { sixGoals } from "@/lib/program/goal-map";
import { planPdf, appendix, statePage, reports, planLabel, seeCase, courseSlugs, equityConnections, jobConnections } from "@/lib/olmstead/connections";
import s from "./plan.module.css";

export const metadata = { title: planLabel, description: "Connect integration, inclusion and choice to decisions in your work." };
type Item = typeof decisions[number];
const names: Record<string,string> = {
  DHS:"Department of Human Services", MDH:"Department of Health", MDE:"Department of Education",
  DCYF:"Department of Children, Youth, and Families", DCT:"Direct Care and Treatment",
  DEED:"Department of Employment and Economic Development", DOC:"Department of Corrections",
  DPS:"Department of Public Safety", MDVA:"Department of Veterans Affairs",
  MnDOT:"Department of Transportation", "Met Council":"Metropolitan Council", "Minnesota Housing":"Minnesota Housing"
};
const partners = (line:string) => line.split(", ").map(key => key === names[key] ? key : names[key]+" ("+key+")").join(" · ");
const toWork: Record<string,[string,string]> = {
  planning:["/hcbs#planning","Person-centered planning"],
  partners:["/minnesota-communities/prepare","Plan community engagement"],
  continuity:["/hcbs#lead-agencies","Work with lead agencies"],
  communication:["/access-and-support#language","Language and communication access"],
  workforce:["/learn/leadership","Leadership in practice"],
  data:["/hcbs#access","Read access data"],
  employment:["/hcbs#self-direction","Explore self-direction"],
  housing:["/hcbs#options","Compare community supports"],
  safeguards:["/hcbs#providers","Providers and positive supports"],
  transit:["/hcbs/equity-questions","Check a proposed change for barriers"]
};
const pageLink=(n:number)=>"/olmstead?read="+n+"#source";
function Read({n,through}:{n:number;through?:number}) {
  return <a href={pageLink(n)}>{n===0?"Cover and accessible formats":through && n!==through ? "Pages "+n+"–"+through : "Page "+n}</a>
}
function Text({lines}:{lines:string[]}) {
  const blocks:string[]=[];
  for(const line of lines) {
    if (!blocks.length || /^(•|o |[0-9]+\. |[A-Z][^:]{0,50}:)/.test(line) || /[.?!:]$/.test(blocks.at(-1)!) || (blocks.at(-1)!.length<59 && /^[A-Z]/.test(line))) blocks.push(line);
    else blocks[blocks.length-1]+=" "+line;
  }
  return <div className={s.text}>{blocks.map((line,i)=><p key={i}>{line}</p>)}</div>;
}
function Detail({item}:{item:Item}) {
  const [href,label]=toWork[item.area];
  return <article id="decision" tabIndex={-1} className={s.detail}>
    <p className={s.kicker}>{item.topic} · {item.kind} {item.number}</p>
    <h2>{item.title}</h2>
    <p><strong>Practice example. </strong>{item.example}</p>
    <dl>
      <dt>{item.lead.includes(",")?"Lead agencies":"Lead agency"}</dt><dd>{partners(item.lead)}</dd>
      {item.support && <><dt>Supporting agencies</dt><dd>{partners(item.support)}</dd></>}
      <dt>{item.kind==="Goal"?"How Minnesota measures progress":"What Minnesota will track"}</dt><dd>{item.measure}</dd>
    </dl>
    <p className={s.take}><strong>Try this in your work. </strong>{item.action}</p>
    <details>
      <summary>{item.kind==="Goal"?"See the measures and strategies":"See the data collection plan"}</summary>
      <h3>{item.official}</h3>
      <Text lines={item.progress} />
      {item.strategy.length>0 && <Text lines={item.strategy}/>}
    </details>
    <p>In the plan · <Read n={item.page} through={item.last}/> · {item.official}</p>
    <nav className={s.nav} aria-label="Use the example"><a href={href}>{label}</a><a href="/learn/equity-toolkit">Try an equity analysis</a><a href={"/ask?draft="+encodeURIComponent("What does Minnesota’s approved Olmstead Plan say about "+item.official+"? Verify the latest progress with external research. Distinguish targets from results.")}>Ask about progress</a><a href="#topics">Other examples</a></nav>
  </article>;
}
function Implementation() {
  return <section id="implementation">
    <h2>How the plan guides the work</h2>
    <details><summary>Whose choices count?</summary>
      <p>Lois Curtis and Elaine Wilson wanted to live in the community. Their case led to the 1999 Supreme Court decision in <i>Olmstead v. L.C.</i> Minnesota’s first court-approved plan followed in 2015. Participation means more than an address. A person can live in town and still have no say over who visits, where they work or how they spend a weekend.</p>
      <p>People with disabilities helped shape this plan. Their feedback calls attention to ableism and overlapping barriers. Ask how location, race, income, language or support needs affect which choices are real. Let people describe their own priorities, including the option to decline an offer. <Read n={7} through={16}/></p>
    </details>
    <details><summary>What is a commitment, and what still needs resources?</summary>
      <p>Goals set targets. Data projects develop evidence where a useful target may still be missing. For either one, check who is counted, who is missing and what changed for the person. Compare like periods and definitions before interpreting a trend. <Read n={25}/> · <Read n={101}/></p>
      <p>The plan calls for a Disability Systems Change Workgroup by March 1, 2027 and recommendations to the Subcabinet by October 1, 2027 on a longer-term planning body. Record recurring barriers that reach beyond one agency, such as the risk of losing benefits when work hours increase. <Read n={17} through={18}/></p>
      <p>Some opportunities depend on funding, staffing or legislation. For example, DHS plans to investigate the feasibility of expanding peer support in 2028. Check current program guidance before offering a service.</p>
      <ul>{([[18,"Inclusive early care"],[19,"Treatment capacity"],[20,"School participation"],[21,"Vocational rehabilitation and oral health"],[22,"Homelessness and housing"],[23,"Peer support and transportation"],[24,"Veterans’ resource navigation"]] as const).map(([p,label])=><li key={p}><a href={pageLink(p)}>{label}</a></li>)}</ul>
    </details>
    <details><summary>How can people influence a decision?</summary>
      <p>Before inviting people, say what is open for change. Arrange accessible times, languages, formats and supports. Seek voices missing from the first invitation. Explain how privacy will be protected. Return to participants with the choices made, the reasons and a way to correct the account. <Read n={144} through={146}/></p>
      <p>Proposed goal changes require public input and review by the Leadership Forum and Subcabinet. A lower target needs justification. The plan limits reductions below the original target to specified funding or statutory changes. <Read n={143} through={144}/></p>
      <a href="/minnesota-communities/prepare">Prepare for community engagement</a>
    </details>
    <details><summary>Who follows up when the results fall short?</summary>
      <p>The Olmstead Implementation Office works with agencies to track goals and data projects quarterly and supports improvement plans when appropriate. Surveys look at quality of life in segregated settings, integration, inclusion and control over decisions. Compare the reports with what people say about their lives. <Read n={146} through={147}/></p>
      <p>For an individual concern, Agency Connect helps reach the relevant agency. For a recurring system issue, use Agency Feedback. Describe the barrier without identifying a person. Follow the applicable process for urgent concerns, appeals or reporting duties.</p>
      <p><a href="https://mn.gov/olmstead/">Olmstead Implementation Office</a> · <a href={reports}>Reports and plan documents</a></p>
      <p>For feedback, translations or alternate formats, contact <a href="mailto:MNOlmsteadPlan@state.mn.us">MNOlmsteadPlan@state.mn.us</a> or <a href="tel:+16512968081">651-296-8081</a>.</p>
    </details>
    <details><summary>Continue learning</summary><p>These courses give background. Use the approved plan above for current goals and agency assignments.</p>
      <ul>{["The plan for staff","The decision and Minnesota’s response","Working across agencies"].map((label,i)=><li key={label}><a href={"/r/"+courseSlugs[i]}>{label}</a></li>)}</ul>
    </details>
  </section>
}

type Query={case?:string;read?:string;role?:string;agency?:string;kind?:string};
const owner=(item:Item)=>item.lead.includes("DHS")?"lead":item.support.includes("DHS")?"support":"partner";
export default async function Plan({searchParams}:{searchParams:Promise<Query>}) {
  const q=await searchParams;
  const selected=decisions.find(item=>item.id===q.case);
  const family=JOB_FAMILIES.find(f=>f.id===q.role);
  const job=family && jobConnections[family.id];
  const n=Number(q.read);
  const page=Number.isInteger(n) && n>=0 && n<documentText.source.length ? documentText.source[n] : null;
  const filtered=decisions.filter(item=>(!q.agency || owner(item)===q.agency) && (!q.kind || item.kind===q.kind));
  const topics=[...new Set(filtered.map(item=>item.topic))];
  return <div className={"shell "+s.page}>
    <p className="crumbs"><a href="/">Home</a> › <a href="/hcbs">Home and community-based services</a> › The plan</p>
    <header className={s.intro}>
      <p className={s.kicker}>Integration, inclusion and choice</p>
      <h1>{planLabel}</h1>
      <p>What does the person want to do, and what would make that possible? Start with a decision in your work. See what Minnesota has committed to and how to tell whether the change reaches people.</p>
      <nav className={s.nav} aria-label="Find your way through the plan">
        <a href="#topics">Explore the goals</a><a href="#roles">Find your role</a><a href="#equity">Connect to equity</a><a href="#implementation">How it works</a><a href="#document">Read the plan</a>
      </nav>
    </header>
    {selected && <Detail item={selected}/>}
    {page && <section className={s.detail} id="source" tabIndex={-1}>
      <h2>{n===0?"Cover and formats":"Plan text · page "+n}</h2>
      <p>Text from the approved plan, reflowed for reading. See the <a href={planPdf}>original PDF</a> for layout and figures.</p>
      <Text lines={page}/>
      <nav className={s.nav} aria-label="Plan pages">{n>0 && <Read n={n-1}/>}<a href="#document">Contents</a>{n<147 && <Read n={n+1}/>}</nav>
    </section>}
    <section id="everyday">
      <h2>From a decision to a change in daily life</h2>
      <p>{unitId()==="dsd" ? "A support plan says “community activities.” The person wants to sing in a choir. The last ride home leaves before rehearsal ends. Who can help change that?" : "An application is complete, a referral goes out and the file closes. The person still has no support at home. Who can find out where the handoff stalled?"}</p>
      <p><a href={seeCase(unitId()==="dsd"?"choice":"wait")}>Follow this example</a> · <a href="/hcbs">Explore services and supports</a> · <a href="/dsd-operations">Find a program or partner</a></p>
      <details><summary>What does the Disability Services Division do here?</summary>
        <p>The plan assigns work to agencies. One example names the division directly. It provides instructional materials on phasing out restraint and building positive supports. Check how that guidance reaches staff and what people experience afterward. <a href={seeCase("mechanical")}>Examine the restraint data project</a>.</p>
        <p>For work shared across programs, identify the person who can change the policy, the partner who can deliver the support and who will ask whether it worked. Check the current delegation and service rules before committing resources.</p>
      </details>
    </section>
    <section id="topics">
      <h2>What is Minnesota working toward?</h2>
      <p>The plan sets 27 measurable goals and describes 22 data projects. The examples are fictional. Agency roles and measures come from the plan. Suggestions for practice are learning aids and do not determine eligibility.</p>
      <form action="/olmstead#topics" className={s.filters}>
        <label>Agency role<select name="agency" defaultValue={q.agency||""}><option value="">All agencies</option><option value="lead">DHS leads or co-leads</option><option value="support">DHS supports</option><option value="partner">Other agencies</option></select></label>
        <label>Show<select name="kind" defaultValue={q.kind||""}><option value="">Goals and data projects</option><option>Goal</option><option>Data project</option></select></label>
        <button type="submit">Show matches</button>
      </form>
      {(q.kind||q.agency) && <p>{filtered.length} matches · <a href="/olmstead#topics">Show everything</a></p>}
      {topics.map(topic=><details key={topic} open={topics.length===1 || undefined}><summary>{topic}</summary>
        <ul className={s.list}>{filtered.filter(item=>item.topic===topic).map(item=><li key={item.id}><a href={seeCase(item.id)}>{item.title}</a><span>{item.kind} {item.number} · {item.lead}</span></li>)}</ul>
      </details>)}
    </section>
    <section id="roles" tabIndex={-1}>
      <h2>Where does your work fit?</h2>
      <form action="/olmstead#roles" className={s.filters}><label>Choose a job family<select name="role" defaultValue={family?.id||""} required><option value="">Select a role</option>{JOB_FAMILIES.map(f=><option value={f.id} key={f.id}>{f.title}</option>)}</select></label><button type="submit">See an example</button></form>
      {job && <div className={s.take}><h3>{job[1]}</h3><p>{job[2]}</p><a href={seeCase(job[0])}>Read the example and measure</a></div>}
    </section>
    <section id="equity">
      <h2>Six ways to bring equity into the work</h2>
      <p>These are practical connections to the six equity goals. Choose one that could change a decision you are making.</p>
      {sixGoals().map(g=>{const [id,question]=equityConnections[g.number-1];return <details key={g.id}><summary>{g.title}</summary><p>{question}</p><p><a href={seeCase(id)}>Explore the decision</a> · <a href="/learn/equity-toolkit">Use the equity toolkit</a></p></details>})}
    </section>
    <Implementation/>
    <section id="document"><h2>Read the plan</h2>
      <p>The Olmstead Subcabinet approved <i>Minnesota’s Olmstead Plan: Integration, Inclusion, and Choice for Minnesotans with Disabilities</i> on December 11, 2026.</p>
      <nav className={s.nav} aria-label="Official sources"><a href={planPdf}>Approved plan (PDF)</a><a href={appendix}>Appendix (PDF)</a><a href={statePage}>State overview</a></nav>
      <details><summary>Browse by section or printed page</summary>
        <form className={s.filters} action="/olmstead#source"><label>Page (1–147)<input name="read" type="number" min="1" max="147" required defaultValue={page && n>0 ? n:1}/></label><button type="submit">Read page</button></form>
        <ul>{documentText.chapters.map(([start,end,label])=><li key={label}><a href={pageLink(+start)}>{label}</a> · {start}{start!==end && "–"+end}</li>)}</ul>
      </details>
    </section>
  </div>
}
