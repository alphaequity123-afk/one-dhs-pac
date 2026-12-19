import "@/components/guided/guided.css";
import { Finder, Resume } from "@/components/guided/finder";
import { Directory } from "@/components/guided/common";
import { DsdBanner } from "@/components/guided/dsd-banner";
import { HomeResources } from "@/components/guided/home-resources";
import { story, briefs, lessons, course, analysis, measures, assessment } from "@/lib/guided/entry";

const paths = [
  { name:"Learn", href:"/pathways/learn", text:"Start with a story or choose a lesson for your work.",
    links:[["Explore all 42 community stories",briefs],["Explore 17 guided lessons",lessons],["Listen to 14 narrated lessons",course]] },
  { name:"Practice", href:"/pathways/practice", text:"Try a response, see what could happen and try again.",
    links:[["Try three decisions with Denise",story+"/practice"],["Respond to resistance","/pathways/resistance/practice"],["Try a workplace scenario","/one-dsd/workplace/practice"]] },
  { name:"Act", href:"/pathways/act", text:"Create a draft, check the wording and take a copy with you.",
    links:[["Draft a service notice","/pathways/notice/act"],["Write Denise’s support plan note",story+"/act"],["Use the Equity Analysis Toolkit",analysis]] }
] as const;

export function DsdHome(){
  return <div className="dsd-home gd dsd-entry" data-unit="dsd">
    <DsdBanner image="denise" title="Meet Denise and Aunt Jo" home
      intro={<><strong>“I said no to six thirty. I still need a ride.”</strong> Denise’s file says “Declined transportation.” What did the note leave out?</>}>
      <a className="dsd-primary" href={story+"/learn"}>Read or listen to their story</a>
      <a href="#tasks">Go straight to tools</a>
    </DsdBanner>
    <div className="gd-wrap">
      <section className="dsd-ways" aria-labelledby="waytitle">
        <h2 id="waytitle">Where would you like to start?</h2>
        <div className="dsd-paths">{paths.map(path=><article key={path.name}>
          <h3><a href={path.href}>{path.name}</a></h3>
          <p>{path.text}</p>
          {path.links.map(([label,url])=><a key={url} href={url}>{label}</a>)}
        </article>)}</div>
      </section>
      <Resume/>
      <section className="dsd-feature" aria-label="More ways to practice and learn">
        <div className="dsd-porch">
          <div className="dsd-portrait dsd-team"><img src="/essentials/team.avif" alt="" loading="lazy"/></div>
          <div><h2>Can I keep my appointment?</h2>
          <p>A caller can’t reach the Confirm button with a keyboard. What can you do today to help them keep Tuesday’s assessment?</p>
          <div className="dsd-options"><a href={assessment}>Practice as a staff member</a>
          <a href={assessment+"?role=leader"}>Practice as a leader</a></div></div>
        </div>
        <div className="dsd-communities">
          <h2>Minnesota Communities</h2>
          <p>Get ready for a conversation with a family or community group. Use a story to shape your questions, then ask each person what matters to them.</p>
          <div className="dsd-options"><a href="/minnesota-communities/prepare">Prepare for a conversation</a>
          <a href="/minnesota-communities">Find a cultural brief</a></div>
        </div>
      </section>
      <Finder/>
      <nav className="gd-shortcuts" id="staff-scenarios-title" aria-label="More ways to start">
        <a href="/pathways/meeting/act">Plan a community meeting</a>
        <a href="/pathways/conversation/practice">Rehearse a conversation</a>
        <a href="/pathways/disparities/act">Investigate a gap in outcomes</a>
        <a href="/pathways/plan">Plan a decision</a>
        <a href="/pathways/goals">Start with an ADSA goal</a>
        <a href={measures}>Find data and measures</a>
        <a href="/learn?browse=all">Find a course</a>
        <a href="/work">Find my role</a>
        <a href="/pathways/leadership">Lead a team</a>
      </nav>
      <HomeResources/>
      <div id="decisions"><Directory/></div>
    </div>
  </div>;
}
