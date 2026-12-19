import "./home.css";
import "@/components/guided/guided.css";
import { DsdWelcomeVideo } from "@/components/dsd-welcome-video";
import { Finder, Resume } from "@/components/guided/finder";
import { Directory, Mark } from "@/components/guided/common";

const doors = [
  ["Learn","Start with equity basics or explore a decision in depth."],
  ["Plan","Compare options and involve the people affected."],
  ["Act","Draft something you can use and plan a follow-up."]
] as const;

export function DsdHome(){
  return <div className="dsd-home od gd" data-unit="dsd">
    <section className="gd-intro" aria-labelledby="home-title">
      <div className="gd-wrap">
        <div className="gd-hello">
          <h1 id="home-title">People, Access<br/>and Culture</h1>
          <p className="gd-tag">A place to learn, plan and act.</p>
          <p>Practical support for equity in how we work together and serve Minnesotans.</p>
          <a href="/start">Begin with equity <span aria-hidden="true">→</span></a>
        </div>
        <DsdWelcomeVideo/>
      </div>
    </section>
    <div className="gd-wrap">
      <nav className="gd-doors" aria-label="Ways to get started">
        {doors.map(([title,body])=><a className="gd-door" href={"/pathways/"+title.toLowerCase()} key={title}>
          <Mark name={title}/><div><span className="gd-door-title">{title}</span><span>{body}</span></div><span aria-hidden="true">→</span>
        </a>)}
      </nav>
      <Resume/>
      <Finder/>
      <nav className="gd-shortcuts" id="staff-scenarios-title" aria-label="More ways to start">
        <a href="/pathways/practice">Practice a situation</a>
        <a href="/pathways/goals">Start with an ADSA goal</a>
        <a href="/work">Find my role</a>
      </nav>
      <div id="decisions"><Directory/></div>
    </div>
  </div>;
}
