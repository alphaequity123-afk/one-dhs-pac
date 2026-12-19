import "@/components/guided/guided.css";
import { Finder, Resume } from "@/components/guided/finder";
import { Directory } from "@/components/guided/common";
import { DsdBanner } from "@/components/guided/dsd-banner";
import { HomeResources } from "@/components/guided/home-resources";
import { story, briefs, lessons, course, analysis, measures, assessment } from "@/lib/guided/entry";

const paths = [
  { name:"Learn", href:"/pathways/learn", text:"Explore equity through stories and lessons.",
    links:[["Meet Denise and Aunt Jo",story],["Explore 17 guided lessons",lessons],["Find a course","/learn?browse=all"]] },
  { name:"Practice", href:"/pathways/practice", text:"Try a response and see what changes.",
    links:[["Practice as a staff member",assessment],["Practice as a leader",assessment+"?role=leader"],["Try a workplace scenario","/one-dsd/workplace/practice"]] },
  { name:"Act", href:"/pathways/act", text:"Apply equity to a decision in front of you.",
    links:[["Create a working draft","/pathways/act"],["Use the Equity Analysis Toolkit",analysis],["Find data and measures",measures]] }
] as const;

export function DsdHome(){
  return <div className="dsd-home gd dsd-entry" data-unit="dsd">
    <DsdBanner image="team" title="People, Access and Culture" home
      intro="A caller says, “I picked Tuesday for my disability services assessment, but I can’t reach the Confirm button with my keyboard. Can you help me keep that time?”">
      <a className="dsd-primary" href={assessment}>Help confirm an assessment</a>
      <a href="#tasks">Other tasks</a>
    </DsdBanner>
    <div className="gd-wrap">
      <Resume/>
      <section className="dsd-ways" aria-labelledby="waytitle">
        <h2 id="waytitle">What would you like to do today?</h2>
        <div className="dsd-paths">{paths.map(path=><article key={path.name}>
          <h3><a href={path.href}>{path.name}</a></h3>
          <p>{path.text}</p>
          {path.links.map(([label,url])=><a key={url} href={url}>{label}</a>)}
        </article>)}</div>
      </section>
      <section className="dsd-feature" aria-label="Stories and communities">
        <div className="dsd-porch">
          <div className="dsd-portrait"><img src="/equity-analysis/denise-jo.webp" alt="Denise and Aunt Jo sharing a laugh on the front steps."/></div>
          <div><h2>Start with Denise and Aunt Jo</h2>
          <p>Denise wants to record her neighbors’ stories. Her ride leaves before they can hear the recordings. What would you write in her support plan?</p>
          <div className="dsd-options"><a href={story}>Hear the story</a><a href={course}>Explore the 14 narrated lessons</a></div></div>
        </div>
        <div className="dsd-communities">
          <h2>Minnesota Communities</h2>
          <p>Get ready for a conversation with a family or community group. Use a story to shape your questions, then ask each person what matters to them.</p>
          <div className="dsd-options"><a href={briefs}>Explore all 42 community stories</a>
          <a href="/minnesota-communities">Find a cultural brief</a></div>
        </div>
      </section>
      <Finder/>
      <nav className="gd-shortcuts" id="staff-scenarios-title" aria-label="More ways to start">
        <a href="/pathways/plan">Plan a decision</a>
        <a href="/pathways/goals">Start with an ADSA goal</a>
        <a href="/work">Find my role</a>
        <a href="/pathways/leadership">Lead a team</a>
      </nav>
      <HomeResources/>
      <div id="decisions"><Directory/></div>
    </div>
  </div>;
}
