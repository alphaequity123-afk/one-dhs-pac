import { MediaFailure } from "@/components/media-failure";
import Link from "next/link";
import short from "@/data/program-introduction-short.json";
import intro from "@/data/program-introduction.json";
import model from "@/data/equity-toolkit/equity-goals.json";
import { DsdNarration } from "@/components/dsd-narration";
import { EQUITY_IN_PRACTICE_COURSE as course } from "@/lib/elearning/guided-equity";
import { EquityChain } from "@/components/equity-toolkit/ecosystem-chain";

const examples = [
  ["A team counts unanswered video calls as declined visits. Ask who could use the platform and who had another way to respond.", "Understanding disparities in disability services", "dc-l31-understanding-disparities-in-disability-services", "Compare completed visits after offering accessible alternatives. Check for differences by disability, race and gender where privacy allows."],
  ["People who use communication devices need more time to weigh in on proposed appointment changes. Share options in advance and accept written or recorded comments.", "Meaningful community engagement", "dc-l43-meaningful-community-engagement-for-leaders", "Show participants which appointment options changed because of their input. Ask whether the new times work."],
  ["An interview for a service coordinator rewards quick spoken answers. Identify the actual job skill and offer accessible ways to demonstrate it.", "Reducing bias in hiring", "dc-l53-reducing-bias-in-hiring-and-selection", "Review who advanced and whether new hires received the supports they requested during onboarding."],
  ["A new case manager is unsure how to include a support person without taking the decision away from the person receiving services. Rehearse asking who should be involved and how.", "Coaching staff on equity skills", "dc-l98-coaching-staff-on-equity-skills", "At follow-up, ask the person whether they made the choice and had the support they wanted."],
  ["A business owner cannot upload a bid using a keyboard. Later, a person using the scheduling service cannot confirm a visit. Examine both barriers with procurement partners.", "Accessible procurement", "dc-l66-accessible-procurement-of-technology-and-service", "Which suppliers could compete, and could people independently book and confirm a visit?"],
  ["A meeting invitation is translated, but the attached agenda is an image. Confirm preferred language and format, send accessible materials and arrange requested communication support.", "Accessible meetings", "dc-t43-accessible-meetings-for-all-abilities", "Ask whether people could review the options and influence the decision before it was made."]
];
export default function DsdOrientation(){
  return <div className="shell introduction-page dsd-orientation">
    <nav className="crumbs" aria-label="Breadcrumb"><Link href="/">Home</Link> › Program introduction</nav>
    <h1>Welcome to One DSD</h1>
    <p className="lead">People, Access and Culture helps staff recognize and address inequities so Minnesotans with disabilities can choose supports that fit their lives, participate in their communities and be treated with dignity.</p>
    <div id="short-version"><DsdNarration index={0}/></div>
    <p><Link href={course.basePath+"/"+course.modules[1].id}>Begin Goal 1 · Eliminate Disparities</Link> · <Link href={course.basePath}>All six goals</Link> · <Link href={course.basePath+"/foundation"}>Policy and toolkit foundation</Link></p>
    <h2>Find a starting point</h2>
    <p><strong>New to DSD?</strong> <Link href="/learn/collections/disability-access">Explore disability and access</Link>, then <Link href="/learn#support-example">try the support decision</Link>. Compare your response with another approach in private.</p>
    <p><strong>Have a decision in hand?</strong> <Link href="/equity-review">Open the guided equity review</Link> to examine who could be left out, what evidence is missing and what could change. Use a general example without identifying details.</p>
    <p><strong>Leading a team?</strong> <Link href="/learn/leadership/team-kits">Choose a team activity</Link> and agree on one change to test. Use the <Link href="/minnesota-communities">community briefs</Link> to prepare questions about different experiences. Let each person describe what matters to them.</p>
    <section id="goals"><h2>Six equity goals in action</h2>
    <p>Choose a decision close to your work. Consider how disability, race, gender, language and other circumstances interact. Whose experience might an overall average hide?</p>
    {model.goals.map((g,i)=>{const [caseText,title,slug,check]=examples[i];return <details className="goal-row" key={g.id}><summary id={g.id}>{g.number}. {g.title}</summary>
      <p><Link href={course.basePath+"/"+course.modules[i+1].id}>Listen to the course on {g.title.toLowerCase()}</Link></p><p>{caseText}</p><p><strong>Check the result.</strong> {check}</p>
      <p><Link href={"/r/"+slug}>{title}</Link> · <Link href={"/learn/equity-toolkit/goals#"+g.id}>Explore goal {g.number}</Link> · <Link href="/learn/equity-toolkit/goals#equity-work-plan">Draft a work plan</Link></p>
    </details>})}</section>
    <section className="introduction-short"><h2 id="dsd-equity-practice">Follow the decision through</h2>
    <p>Consider someone who asked for Friday support to plant with neighbors. On Friday, the person reaches the garden after the group has finished planting. The visit shows up as completed. What would you change before the next visit?</p>
    <details><summary>Compare a follow-up</summary><p>Ask when the group starts and what the person wants to try next. Check whether timing or transportation got in the way. Agree on who will follow up and ask afterward whether they planted together.</p></details>
    <p><Link href="/learn/equity-in-practice#quarterly-reporting">See how to report the change</Link> without sharing personal details. Keep a service delivered separate from a goal achieved.</p>
    <p><a href="/dsd-equity-practice.html?v=20261220">Try another case with fictional data</a> · A team reports 90% online completion. Who is missing from the count?</p></section>
    <details id="where-this-program-sits" className="introduction-note introduction-chain"><summary>How policy, tools and goals fit together</summary><EquityChain /></details>
    <details><summary>Earlier welcome and transcript</summary><MediaFailure message="The welcome could not load. Read the transcript below or try again."><audio controls preload="none" style={{maxWidth:"100%"}} src={short.audio}/></MediaFailure>{short.paragraphs.map((p,i)=><p key={i}>{p}</p>)}</details>
    <details id="introduction-help"><summary>Full introduction in 11 parts</summary>
      {intro.segments.map(s=><details key={s.number} id={"segment-"+s.number}><summary id={"segment-"+s.number+"-title"}>{s.number}. {s.title}</summary>
        <p>{s.narration}</p><ul>{s.points.map(p=><li key={p.title}><strong>{p.title}.</strong> {p.detail}</li>)}</ul>
        {s.links.map(l=><p key={l.href+l.label}><Link href={l.href}>{l.label}</Link></p>)}
      </details>)}
    </details>
  </div>
}