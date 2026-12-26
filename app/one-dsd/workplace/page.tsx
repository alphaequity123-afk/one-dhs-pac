import { PageBand } from "@/components/page-band";
import Link from "next/link";
import { currentUnit } from "@/lib/unit";
import { equityToolkitHref } from "@/lib/unit-redirects";
import { databaseConfigured } from "@/lib/db";
import { workplaceResources, type WorkplaceResource } from "@/lib/workplace/resources";
import { WORKPLACE_AREAS, WORKPLACE_LEADER_COMPANIONS, WORKPLACE_TOPIC_RESOURCES } from "@/lib/workplace/catalog";
import { WORKPLACE_FEATURES } from "@/lib/workplace/evidence";
import "./workplace.css";

export const metadata = { title: "One DSD Workplace", description: "Culture, connection, employee voice and growth in everyday work." };
export const dynamic = "force-dynamic";

export default async function WorkplacePage() {
  const agency = currentUnit().id === "dhs";
  const divisionHref = (path: string) => path;
  let courses: WorkplaceResource[] = [];
  let unavailable = !databaseConfigured();
  if (!unavailable) {
    try { courses = await workplaceResources(); }
    catch { unavailable = true; }
  }
  const bySlug = new Map(courses.map(course => [course.slug, course]));
  const resourceList = (resources: readonly { slug: string; purpose: string }[]) => {
    const visible = resources.filter(resource => bySlug.has(resource.slug));
    return visible.length ? <ul className="workplace-resources">{visible.map(resource => {
      const course = bySlug.get(resource.slug)!;
      return <li key={resource.slug}><h3><Link href={`/r/${course.slug}`}>{course.title}</Link></h3><p>{resource.purpose}</p></li>;
    })}</ul> : <p><Link href="/library">Find related resources in the Library</Link>.</p>;
  };
  return <div className="shell workplace-page">
    <nav className="crumbs" aria-label="Breadcrumb"><Link href="/">Home</Link>{agency ? <> › <Link href="/areas/dsd">Disability Services Division</Link></> : null} › One DSD Workplace</nav>
    <PageBand title={"One DSD Workplace"} lead="Support for the everyday experience of working here." image="/images/water/02.webp">{agency ? <p className="reading">Resources from the Disability Services Division, part of DHS. Explore the division’s learning and participation guidance here. DSD-specific arrangements remain clearly identified.</p> : null}<p className="workplace-lede">Find support for the everyday experience of working here: connecting with colleagues, making room for different perspectives, improving how work gets done and exploring opportunities to grow.</p><p>Start with a question that matters to you. You can learn on your own, practice with colleagues or take part in a conversation.</p></PageBand>
    <section aria-labelledby="workplace-connect"><h2 id="workplace-connect">Connect and participate</h2><div className="workplace-featured">
      <article className="workplace-amplify"><p className="meta">Featured</p><p><a className="workplace-feature-name" href="/one-dsd/amplify">Amplify Equity</a>: {WORKPLACE_FEATURES[0].summary}</p><p>{!agency ? <><a href="/one-dsd/amplify/inside-dsd">Inside DSD</a> · </> : null}<Link href={divisionHref("/one-dsd/amplify/gatherings")}>Explore gathering ideas</Link> · <Link href={divisionHref("/one-dsd/amplify/mentoring")}>Mentoring and peer learning</Link></p></article>
      <article><p><a className="workplace-feature-name" href="/one-dsd/team">One DSD Team</a>: {WORKPLACE_FEATURES[1].summary}</p><p><a href="/one-dsd/team">Explore the Team</a></p></article>
    </div></section>
    <section aria-labelledby="workplace-everyday"><h2 id="workplace-everyday">Use this in your work today</h2><p><Link href="/one-dsd/workplace/project-practice">Turn a project question into a practical next step</Link>: examine access and workload, clarify a handoff or make participation meaningful.</p><div className="workplace-option-cards"><div className="workplace-option"><p className="workplace-paragraph-card"><Link href="/one-dsd/workplace/explore">Explore at your own pace</Link>: Choose an optional reflection about communication, a service process or responding to a concern. Follow your own question; there is no required sequence or reflection submission.</p></div><div className="workplace-option"><p className="workplace-paragraph-card"><Link href="/one-dsd/workplace/water-we-swim-in">The Water We Swim In</Link>: Notice the assumptions you bring to work, try five practical reflection prompts, or discuss one routine with your team. No course sequence is required.</p></div></div><p>Preparing a meeting, responding to a concern, reviewing a decision or working through a difference? Start with the situation, consider whose experience you may be missing, and choose a useful next step.</p><p><Link href="/one-dsd/workplace/practice">Explore equity in everyday workplace practice</Link></p><p>Connect the work to the communities affected by it. Staff and leaders can use these supports at the moment they need them; participation and course completion are not measures of cultural transformation.</p></section><nav className="workplace-topics" aria-label="Workplace topics"><h2>What would help you at work?</h2><ul>{WORKPLACE_AREAS.map(area => <li key={area.id}><a href={`#${area.id}`}>{area.title}</a></li>)}</ul></nav>
    {unavailable ? <p role="status" className="workplace-notice">The learning catalog is temporarily unavailable. You can still explore Amplify Equity and One DSD Team above.</p> : null}
    {WORKPLACE_AREAS.map(area => <section className="workplace-area" key={area.id} aria-labelledby={area.id}><h2 id={area.id}>{area.title}</h2><p className="reading">{area.description}</p>{!unavailable ? resourceList(area.resources) : null}{!unavailable && WORKPLACE_TOPIC_RESOURCES.some(r => r.area === area.id && r.audience !== "Leaders") ? <details><summary>More learning and reflection in this area</summary>{resourceList(WORKPLACE_TOPIC_RESOURCES.filter(r => r.area === area.id && r.audience !== "Leaders"))}</details> : null}{area.id === "employee-voice" ? <div><h3>DSD staff listening sessions</h3><p>Use a listening session to understand staff experience and identify an open question people can influence. Before inviting colleagues, explain voluntary participation, access options, what notes will be kept, who can act on themes, and when participants will receive an update. Share themes without identifying personal accounts. These are planning resources; confirmed session invitations, survey links and results must come from the responsible DSD team.</p><p><Link href={divisionHref("/r/dsd-workplace-listening")}>Prepare a staff listening session and follow-through</Link></p><p><Link href={divisionHref("/one-dsd/amplify/materials")}>Explore ways to carry an agreed question forward and bring back an update</Link>.</p></div> : null}</section>)}
    <aside className="workplace-companions" aria-labelledby="workplace-leaders"><h2 id="workplace-leaders">When your role includes leading others</h2><p>These companion resources address leadership responsibilities connected with workplace experience. Staff resources remain available above.</p>{!unavailable ? resourceList(WORKPLACE_LEADER_COMPANIONS) : null}{!unavailable ? <details><summary>More resources for leadership responsibilities</summary>{resourceList(WORKPLACE_TOPIC_RESOURCES.filter(r => r.audience === "Leaders"))}</details> : null}<p><Link href="/learn/leadership">Explore Leadership</Link> · <Link href="/learn?task=hire-fairly">Explore fair hiring decisions</Link></p></aside>
    {!unavailable ? <section><h2>Connected work with partners and communities</h2><p>Keep these resources connected to their community and partnership context.</p><details><summary>Explore related partnership learning</summary>{resourceList(WORKPLACE_TOPIC_RESOURCES.filter(r => r.area === "partnerships" && r.audience !== "Leaders"))}</details><p><Link href="https://www.dot.state.mn.us/tribaltraining/class.html">Official Tribal State Relations Training</Link> remains the referral for that training.</p></section> : null}<section aria-labelledby="workplace-further"><h2 id="workplace-further">Continue from your question</h2><p><Link href="/library">Search the full Library</Link> · <Link href="/work">Find resources for your role</Link> · <Link href={equityToolkitHref()}>Use the Equity Analysis Toolkit</Link></p><p className="meta">Learning and reflection here support your work. Official workplace policies, required training and individual concerns follow the appropriate agency processes.</p></section>
  </div>;
}
