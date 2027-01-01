import { Film } from "@/components/equity-toolkit/overview";
import { GoalLinks } from "@/components/equity-toolkit/goal-walk";
import { WorkChooser } from "@/components/equity-toolkit/start";
import { Orientation } from "@/components/equity-toolkit/orientation";
import { cases } from "@/components/equity-toolkit/cases";
import { CommunityStory, GoalConnection } from "@/components/equity-toolkit/story-connections";
import { currentUnit } from "@/lib/unit";
import { RelatedLearning } from "@/components/catalog-choices";
import { ResourceDownloads } from "@/components/resource-downloads";
import { areas, findExample, guideHref, policy, prompts, steps, toolkitHome, toolkitSlug, worksheet } from "@/lib/equity-toolkit/decision-guide";
import "@/components/equity-toolkit/equity-toolkit.css";
import "./resources.css";

export const metadata = { title: "State of Minnesota Equity Analysis Tool" };
type Query = {area?:string; example?:string; decision?:string};
export default async function EquityToolkitResources({searchParams}:{searchParams?:Promise<Query>}) {
  const query=await searchParams;
  const dsd=currentUnit().id==="dsd";
  const selected=findExample(query?.example ?? query?.decision);
  const area=areas.find(a=>a.id===(selected?.area ?? query?.area)) ?? areas.find(a=>a.id==="procedures")!;
  const e=selected ?? findExample(area.examples[0].id)!;
  const guide=prompts(e);
  return <div className="shell toolkit-home">
    <nav className="crumbs" aria-label="Breadcrumb"><a href="/learn">Learn</a> › Equity analysis</nav>
    <Film/>
    <section className="ea-pick" aria-labelledby="home-access-title">
      <h2 id="home-access-title">Can Jo get home by June 12?</h2>
      <p>A proposed pilot would help people get into their homes after rehabilitation. One sentence could leave Jo waiting outside. Follow the draft from a staff meeting to a legislative hearing, test the numbers and write a recommendation.</p>
      <a className="kit-action" href="/learn/equity-toolkit/walkthrough?case=home-access">Work through the proposal</a>
    </section>
    <Orientation dsd={dsd}/>
    <WorkChooser/>
    <GoalLinks/>
    <section className="ea-pick" aria-labelledby="where-dhs">
      <h2 id="where-dhs">Where does the policy apply?</h2>
      <p>Page two of the <a href={policy+"#page=2"}>DHS Equity Policy</a> describes decisions across the department. Choose a situation to see what information matters and how it could change a recommendation.</p>
      <nav aria-label="Selected guided examples"><a href="/learn/equity-toolkit/walkthrough?case=grants">Review a grant</a><a href="/learn/equity-toolkit/walkthrough?case=ltss">Examine service funding</a><a href="/learn/equity-toolkit/walkthrough?case=legislation">Assess a bill</a></nav>
    </section>
    <details className="kit-more kit-examples" open={Boolean(selected || query?.area)}>
      <summary>Browse all policy areas and examples</summary>
    <section id="situations" aria-labelledby="kit-question">
      <h2 id="kit-question">Which decision are you considering?</h2>
      <form method="get" action={toolkitHome+"#situations"} className="kit-form">
        <label htmlFor="kit-area">Policy area</label>
        <select name="area" id="kit-area" defaultValue={area.id}>{areas.map(a=><option key={a.id} value={a.id}>{a.id==="procurement"?"RFPs, contracts and procurement":a.label}</option>)}</select>
        <button type="submit">See examples</button>
      </form>
      <p className="kit-area-name">{area.label}</p>
      <p>For a guided example in this area, choose a decision below.</p>
      <ul>{cases.filter(c=>c.area===area.id).map(c=><li key={c.id}><a href={"/learn/equity-toolkit/walkthrough?case="+c.id}>{c.name}</a></li>)}</ul>
      <h3>Try a shorter example</h3>
      <nav aria-label="Three practice examples" className="kit-options">
        {area.examples.map(ex=><a key={ex.id} href={guideHref(ex.id)+"#situations"} aria-current={ex.id===e.id?"true":undefined}>{ex.question}</a>)}
      </nav>
      <article id="analysis-in-practice" aria-label={e.question}>
        <p className="kit-tag">Fictional practice example</p>
        <h3>{e.question}</h3>
        <p>{e.evidence}</p>
        <p className="kit-label">What might happen if you tried each approach?</p>
        {e.paths.map(([option,effect])=><details className="kit-option" key={option}><summary>{option}</summary>
          <p>{effect}</p></details>)}
        <h4>What would you check?</h4>
        <p>{e.review}</p>
        <GoalConnection example={e.id}/>
        <a className="kit-action" href={worksheet(e.id)}>Try this example in the worksheet</a>
        <p className="kit-note">The worksheet keeps practice notes in this browser. Leave out names and personal information.</p>
      </article>
    </section>
    <details className="kit-more">
      <summary>Try the six steps with this example</summary>
      <p>Before you begin, consider who has a say in the decision and whose experience is missing.</p>
      <ol>{steps.map((step,i)=><li key={step.n}>
        <a href={worksheet(e.id,step.n)}>{step.title}</a><p>{guide[i]}</p>
      </li>)}</ol>
    </details>
    <details className="kit-more">
      <summary>Explore this topic further</summary>
      <div id="supporting-tools">
        <h3><a href={"/r/"+e.course.slug}>{e.course.title}</a></h3>
        <p>{e.course.reason}</p>
        <p><a href={"/r/"+e.aid.slug}>{e.aid.title}</a></p>
      </div>
    </details>
    <details className="kit-more">
      <summary>Save or share this example</summary>
      <div id="toolkit-downloads">
        <p>Save the situation, both options and the six questions, or share a link to this example.</p>
        <ResourceDownloads slug={toolkitSlug} title={e.question} noun="example" share={guideHref(e.id)} download={"/api/downloads/r/"+toolkitSlug+"?example="+e.id}/>

      </div>
    </details>
    </details>
    <details className="kit-more">
      <summary>Make a few notes of your own</summary>
      <p>Think of a decision you can still shape. What would you like to learn from someone it affects?</p>
      <p><a href="/learn/equity-toolkit#analysis-1">Try the practice worksheet</a> · <a href="/slide-courses/equity-analysis-toolkit/files/Equity-Analysis-Planning-Sheet.docx" download>Word planning sheet</a> · <a href="/slide-courses/equity-analysis-toolkit/files/Equity-Analysis-Planning-Sheet.pdf" download>PDF planning sheet</a></p>
      <p className="kit-note">Practice notes stay in this browser. Leave out personal details. Use the state portal for official work.</p>
    </details>
    <CommunityStory dsd={dsd}/>
    <details className="kit-more">
      <summary>Listen to the lessons or read the guides</summary>
      <p><a href="/learn/equity-toolkit/course">Listen to the earlier course on service access</a></p>
      <p>Open the lesson that fits your question. You can pause and come back to the examples.</p>
      <ul>{steps.map((step,i)=><li key={step.n}><a href={"/learn/equity-toolkit/course#lesson-"+[4,5,6,7,9,12][i]}>{step.title}</a></li>)}</ul>
      <p><a href="https://mn.gov/mmb-stat/equal-opportunity/office-of-inclusion/equity-analysis-toolkit.pdf#page=4">Minnesota’s guide (PDF)</a> · <a href={policy+"#page=3"}>DHS Equity Policy and procedures</a></p>
    </details>
    <details className="kit-more">
      <summary>More examples and guidance</summary>
      <div id="toolkit-context">
        <p>Try a fictional example from any of the areas in the <a href={policy+"#page=2"}>DHS Equity Policy</a>. You can work at your own pace.</p>
        <h3>Learn with an example</h3>
        <ul>
          <li><a href="/learn/equity-toolkit/practice#worked-example">Watch a team revise a service notice</a></li>
          <li><a href="/learn/equity-toolkit/practice#try-a-practice-decision">Try a guided exercise</a></li>
          <li><a href="/learn/equity-toolkit/curriculum">Follow a decision through eight short lessons</a></li>
          <li><a href="/learn/equity-toolkit/policy-review">Review a proposed policy with your team</a></li>
          {!dsd && <li id="toolkit-podcast"><a href="/audio-library#podcast-equity-toolkit">Listen to a conversation about the policy</a></li>}
        </ul>
        <RelatedLearning slug={toolkitSlug}/>
        <h3>For a closer look</h3>
        <ul>
          <li><a href="/r/department-of-human-services-equity-policy-policy-summary">Department of Human Services Equity Policy summary</a></li>
          <li><a href="/practice/analysis-toolkit">21 methods for policy and program analysis</a></li>
          <li><a href="/equity-review/structural">Look for barriers in a process</a></li>
          <li><a href="/learn/equity-in-practice">Equity in practice</a></li>
          <li><a href="/learn/equity-toolkit/goals">Aging and Disability Services Administration goals and work plan</a></li>
        </ul>
        {dsd && <><h3>For Disability Services teams</h3>
        <ul><li><a href="/equity-review">Review a policy, process or service change</a></li>
          <li><a href="/practice/requirements">Check which requirements apply</a></li>
          <li><a href="/practice/clas">Consider culture and language access</a></li>
        </ul></>}
      </div>
    </details>

  </div>;
}


