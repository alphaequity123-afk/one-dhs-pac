import { toolkitHome, toolkitSlug } from "@/lib/equity-toolkit/decision-guide";
import Link from "next/link";
import { matchingPractices, type Result, type practiceFor } from "@/lib/learning/focus";
import { tierLabel } from "@/lib/labels";
import "./focused-learning.css";

export function FeaturedLearning({dsd}:{dsd:boolean}) {
  const features = [
    ["/learn/equity-in-practice/course", "Six equity goals", dsd ? "Follow a decision from a service approval to the support a person receives." : "See how everyday decisions affect access, staff and communities."],
    [toolkitHome,"Equity Analysis Toolkit","Compare options before changing a policy, form or service."],
    ["/minnesota-communities#directory","Minnesota Communities","Explore community perspectives and prepare for a conversation."],
    ["/learn/leadership","Leadership development","Consider how 16 leadership styles affect staff and the people we serve."],
  ];
  return <section className="focus-start" aria-label="Featured learning">
    {features.map(([path,title,line])=><Link key={path} href={path}>
      <strong className="focus-title">{title}</strong><span>{line}</span>
    </Link>)}
  </section>;
}

export function PracticeChoices({query = ""}:{query?: string}) {
  const choices = matchingPractices(query);
  if (!choices.length) return null;
  return <details className="focus-choices" open={!!query && choices.length < 5}>
    <summary>Reflections and job aids ({choices.length})</summary>
    {["Reflection","Job aid"].map(type=>{
      const items=choices.filter(item=>item.format===type);
      return items.length ? <section key={type}>
        <h3>{type === "Reflection" ? "Reflections" : "Job aids"}</h3>
        <ul className="learn-find-list">{items.map(item=><li key={item.slug}>
          <Link prefetch={false} href={"/r/"+item.slug}>{query ? item.title : item.question}</Link>
        </li>)}</ul>
      </section> : null;
    })}
  </details>;
}

export function QuickPractice({item}:{item:NonNullable<ReturnType<typeof practiceFor>>}) {
  return <section aria-labelledby="practice-question" className="quick-use">
    <h2 id="practice-question">{item.question}</h2>
    <p>{item.example}</p>
    <h3>{item.format === "Reflection" ? "Think about your work" : "Try it in your work"}</h3>
    <p>{item.apply}</p>
    <h3>What to look for</h3>
    <p>{item.check}</p>
    <p><Link href={item.href}>{item.label}</Link></p>
  </section>;
}

export function CourseResults({courses,family,searching}:{courses: Result[];family?: string;searching:boolean}) {
  const link = (c: Result) => <Link href={c.slug === toolkitSlug ? toolkitHome : "/r/"+c.slug} prefetch={false}>{c.title}</Link>;
  return <div className="focus-results">
    <input id="course-descriptions" type="checkbox" defaultChecked={searching}/>
    <label htmlFor="course-descriptions">Show descriptions</label>
    <ul className="focus-list">{courses.map(c=><li key={c.slug}>
      {c.members ? <details>
        <summary><strong>{c.title}</strong> <span>({c.members.length} courses)</span></summary>
        <p>{c.slug === toolkitSlug ? "Apply the six steps, follow the narrated course or explore a worked example." : c.summary}</p>
        <ul>{c.members.map(m=><li key={m.slug}>{link(m)}
          <p className="focus-description">{m.summary}</p></li>)}</ul>
      </details> : <>
        <div className="focus-row"><h3>{link(c)}</h3>
        {c.tier && <span className="meta">{tierLabel(c.tier)}</span>}
        {c.written_for && family && <span className="meta">Written for {family}</span>}</div>
        <p className="focus-description">{c.summary}</p>
      </>}
    </li>)}</ul>
  </div>;
}

