import {WorkFinder} from "./list";
import s from "./finder.module.css";
export const metadata={title:"Program areas and work situations"};
export default async function Programs({searchParams}:{searchParams:Promise<{q?:string;group?:string;show?:string}>}){
 const params=await searchParams;
 return <div className={"shell "+s.page}>
  <p className="crumbs"><a href="/">Home</a> › <a href="/work">Your work</a></p>
  <h1>Program areas and work situations</h1>
  <p>Choose a situation to follow a decision through to its outcome. Open a program to see the questions staff face, who can help and what to check afterward.</p>
  <p><a href="/work/equity-data">Find equity data and dashboards</a></p>
  <WorkFinder start={params}/>
  <p><a href="/program/model#decision-use">Review the program model</a> · <a href="/ask">Ask a question</a></p>
 </div>
}
