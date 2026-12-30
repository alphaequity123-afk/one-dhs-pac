import Link from "next/link";
import { notFound } from "next/navigation";
import { LeadershipFilm } from "@/components/leadership-film";
import { DsdNarration } from "@/components/dsd-narration";
import { leadershipGoals, leadershipHome, lengthLabel } from "@/lib/leadership/leadership-collection";
import "@/components/leadership-collection.css";

type Props = {params:Promise<{goal:string}>,searchParams:Promise<{discussion?:string}>};

export async function generateMetadata({params}:Props) {
  const slug=(await params).goal;
  const goal=leadershipGoals.find(item=>item.slug===slug);
  return {title:goal ? goal.title+" · Leadership" : "Leadership"};
}

export default async function LeadershipGoal({params,searchParams}:Props) {
  const slug=(await params).goal;
  const item=leadershipGoals.find(goal=>goal.slug===slug);
  if(!item) notFound();
  const {index,title,path,film,practice}=item;
  const discussion=(await searchParams).discussion==="1";
  const follow=path+"?discussion=1";
  const next=leadershipGoals[index];
  return <article className="leadership-focus lead-goal">
    <header className="lead-intro">
      <div className="lead-sub"><Link href={"/learn/equity-in-practice/course#outline-title"}>← Equity in Practice</Link><span>{index} of 6</span></div>
      <h1>{title}</h1>
      <p>{practice.meaning}</p>
    </header>
    <section id="goal-film" aria-label={title+" recordings"}>
      <nav className="lc-media" aria-label="Choose a recording">
        <Link aria-current={!discussion?"page":undefined} href={path+"#goal-film"}>Goal video <span>{lengthLabel(item.duration)}</span></Link>
        <Link aria-current={discussion?"page":undefined} href={follow+"#goal-film"}>Leader discussion <span>{lengthLabel(film.duration)}</span></Link>
      </nav>
      {discussion ? <LeadershipFilm key={film.id} film={film}/> :
        <div className="lc-original"><DsdNarration key={slug} index={index}/></div>}
    </section>
    <div className="lc-apply">
      {discussion ? <>
        <h2>For your next team conversation</h2>
        <blockquote>“{item.prompt}”</blockquote>
        <p>{item.decision}</p>
        <h3>What to check afterward</h3><p>{practice.check}</p>
        <div className="lc-links"><Link href={item.href}>{item.tool}</Link>
          <Link href={leadershipHome+"#quarterly-update"}>Draft a quarterly update</Link></div>
      </> : <>
        <h2>In your work</h2><p>{practice.staff}</p>
        <Link href={follow+"#goal-film"} className="lc-call">Hear the leader discussion · {lengthLabel(film.duration)} →</Link>
        <p><Link href={"/learn/equity-in-practice/course/"+slug}>Full course and practice materials</Link></p>
      </>}
      <nav className="lc-links lc-next" aria-label="Continue through the collection">
        <Link href={"/learn/equity-in-practice/course#outline-title"}>All goal courses</Link>
        {next ? <Link href={next.path}>Next · {next.title} →</Link> :
          <Link href={leadershipHome+"&watch=styles#leadership-overview"}>Choosing how to lead →</Link>}
      </nav>
    </div>
  </article>;
}
