import "./home.css";
import { AskForm } from "@/components/ask-form";
import { DsdWelcomeVideo } from "@/components/dsd-welcome-video";
import { Workshop } from "./workshop";

const stories = [
 ["learn","Equity vs. equality","A team sends everyone the same form. Follow Pat and find out who can actually use it.","/courses/dc-s3-equity-vs-equality"],
 ["community","Rondo, then and now","Think about what a map leaves out. Listen for the places, relationships and memories that matter to a neighborhood.","/minnesota-communities/african-american"],
 ["meeting","Leading through change","Before you announce a change, ask who helped shape it. Give your team a way to challenge the plan and see what happens next.","/learn/leadership/shared-decision-review"]
] as const;

export function DsdHome(){
 return <div className="pd-home">
   <section className="pd-hero" aria-labelledby="home-title">
    <picture><source media="(max-width: 680px)" srcSet="/essentials/team-small.avif" />
     <img src="/essentials/team-1776.avif" alt="" fetchPriority="high" /></picture>
    <div className="pd-wrap"><div className="pd-lead">
      <h1 id="home-title">People, Access and Culture</h1>
      <p className="pd-tag">A place to learn, plan and act.</p>
      <p>Who gets a say in a service plan? Can someone act on a notice we send? Bring a question from your work in disability services and decide what to try next.</p>
      <div className="pd-inline"><a className="pd-pill" href="#practice-at-work">Find help by task</a><a href="#welcome-film">Watch the welcome</a></div>
    </div></div>
   </section>
   <Workshop />
   <section className="pd-tint"><div className="pd-wrap">
     <h2>Learn from a real situation</h2>
     <div className="pd-cards">{stories.map(([image,title,text,url])=><a href={url} key={url}><img src={"/essentials/"+image+".avif"} alt="" loading="lazy"/><div><h3>{title} <span aria-hidden="true">→</span></h3><p>{text}</p></div></a>)}</div>
     <div className="pd-inline"><a href="/learn">Find a course</a><a href="/minnesota-communities">Meet Minnesota communities</a><a href="/learn/leadership">Develop your leadership</a></div>
   </div></section>
   <section className="pd-wrap pd-split">
    <div><h2>Equity in Practice</h2>
     <p>Work through the six equity goals of the Aging and Disability Services Administration. Choose one decision your team can still change and agree on how you’ll know the change helped.</p>
     <div className="pd-inline"><a className="pd-pill" href="/learn/adsa-goals">See the six goals</a><a href="/learn/equity-toolkit">Use the Equity Analysis Toolkit</a></div>
    </div><img src="/essentials/board.avif" loading="lazy" alt=""/>
   </section>
   <section id="welcome-film" className="pd-tint"><div className="pd-wrap pd-split">
    <div><h2>Welcome to One DSD</h2><p>Use this space at your own pace, on your own or with colleagues. Start with a question you already have.</p>
    <div className="pd-inline"><a href="/walkthrough">Take the tour</a><a href="/program-introduction">Why this program exists</a></div></div>
    <div className="pd-movie"><DsdWelcomeVideo /></div>
   </div></section>
   <section className="pd-wrap" data-ask-panel aria-labelledby="home-ask"><h2 id="home-ask">Think it through in Ask</h2>
    <p>Describe the decision and what you’re unsure about. Leave out names and case details.</p><AskForm compact workspace />
   </section>
 </div>
}
