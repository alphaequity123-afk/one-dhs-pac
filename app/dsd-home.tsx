import "./home.css";
import { AskForm } from "@/components/ask-form";
import { DsdWelcomeVideo } from "@/components/dsd-welcome-video";
import { Workshop } from "./workshop";
import { MyPlaces, StartPractice } from "@/components/flow-places";

const stories = [
 ["learn","Equity vs. equality","A team sends everyone the same form. What happens when someone can’t use it?","/r/dc-s3-equity-vs-equality"],
 ["community","Rondo, then and now","Think about what a map leaves out. Listen for the places, relationships and memories that matter to a neighborhood.","/minnesota-communities/african-american"],
 ["meeting","Leading through change","How would you invite a colleague to question a plan while there’s still time to change it?","/learn/leadership/shared-decision-review"]
] as const;

export function DsdHome(){
 return <div className="pd-home">
   <MyPlaces unit="dsd" />
   <section className="pd-hero" aria-labelledby="home-title">
    <picture><source media="(max-width: 680px)" srcSet="/essentials/team-small.avif" />
     <img src="/essentials/team-1776.avif" alt="" fetchPriority="high" /></picture>
    <div className="pd-wrap"><div className="pd-lead">
      <h1 id="home-title">People, Access and Culture</h1>
      <p className="pd-tag">A place to learn, plan and act.</p>
      <p>Who gets a say in a service plan? Can someone act on a notice you send? Bring a question from your work in disability services and explore it at your own pace.</p>
      <div className="pd-inline"><a className="pd-pill" href="#practice-at-work">Find help by task</a><a href="#welcome-film">Watch the welcome video</a></div>
    </div></div>
   </section>
   <StartPractice />
   <Workshop />
   <section className="pd-tint"><div className="pd-wrap">
     <h2>Learn from everyday decisions</h2>
     <div className="pd-cards">{stories.map(([image,title,text,url])=><a href={url} key={url}><img src={"/essentials/"+image+".avif"} alt="" loading="lazy"/><div><h3>{title} <span aria-hidden="true">→</span></h3><p>{text}</p></div></a>)}</div>
     <div className="pd-inline"><a href="/learn">Find a course</a><a href="/minnesota-communities">Meet Minnesota communities</a><a href="/learn/leadership">Explore leadership styles</a></div>
   </div></section>
   <section className="pd-wrap pd-split">
    <div><h2>Equity in Practice</h2>
     <p>The six equity goals of the Aging and Disability Services Administration can guide a decision your team is making. Which goal fits the work ahead? How will you know if a change helped?</p>
     <div className="pd-inline"><a className="pd-pill" href="/learn/adsa-goals">See the six goals</a><a href="/learn/equity-toolkit">Use the Equity Analysis Toolkit</a></div>
    </div><img src="/essentials/board.avif" loading="lazy" alt=""/>
   </section>
   <section id="welcome-film" className="pd-tint"><div className="pd-wrap pd-split">
    <div><h2>Welcome to One DSD</h2><p>New to One DSD? Watch the short welcome, take a tour or look at how the program supports your work.</p>
    <div className="pd-inline"><a href="/walkthrough">Take the tour</a><a href="/program-introduction">Why this program exists</a></div></div>
    <div className="pd-movie"><DsdWelcomeVideo /></div>
   </div></section>
   <section className="pd-wrap" data-ask-panel aria-labelledby="home-ask"><h2 id="home-ask">Think it through in Ask</h2>
    <p>What are you deciding, and where would another perspective help? Please leave out names and case details.</p><AskForm compact workspace />
   </section>
 </div>
}
