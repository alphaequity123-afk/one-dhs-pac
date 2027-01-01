import {browserReview} from "@/lib/program/browser-review";
import {employmentId} from "@/lib/program/employment-first";
import {evidence,sourcePath} from "@/lib/program/evidence";
import s from "./evidence.module.css";
export default function SourceReview(){
 const checked=evidence.filter(r=>r.access==="Automated check limited");
 const opened=checked.filter(r=>browserReview(r.id)?.opened);
 const pending=checked.filter(r=>!browserReview(r.id)?.opened);
 return <div className={"shell "+s.page}>
   <p className="crumbs"><a href="/work/equity-data">Equity data and dashboards</a> › Browser results</p>
   <h1>Browser results for {checked.length} sources</h1>
   <p><strong>{opened.length} opened without a sign-in prompt.</strong> Browser permissions prevented {pending.length} checks. No publisher requested sign-in on the pages that loaded.</p>
   <p>All {checked.length} returned a CAPTCHA during automated checking. These results cover the linked pages and the charts described below. Other downloads or services may have their own access rules.</p>
   <p><a href={sourcePath(employmentId)}>Explore Employment First</a> · <a href="#opened">Jump to the {opened.length} open sources</a></p>
   {[pending,opened].map((rows,i)=><section key={i} id={i?"opened":"unverified"} style={{scrollMarginTop:"8rem"}}>
     <h2>{i?"Opened without sign-in":"Access unverified"} ({rows.length})</h2>
     <ol style={{paddingLeft:"1.65rem",maxWidth:"56rem"}} start={i?pending.length+1:1}>
       {rows.map(r=><li key={r.id} style={{borderBottom:"1px solid #cbdce6",padding:".8rem .35rem",breakInside:"avoid"}}>
        <a href={r.url} target="_blank" rel="noopener noreferrer" style={{fontWeight:650}}>{r.title} <span aria-hidden="true">↗</span></a>
        <div style={{fontSize:".92rem",color:"#415d71"}}>{r.id==="vulnerable-adult-protection-dashboard"?"DHS · Adult protection":r.publisher} · {r.form} · <a href={sourcePath(r.id)}>{r.id===employmentId?"View dashboard here":"Details"}</a></div>
        <div style={{fontSize:".97rem",marginTop:".28rem"}}>{i?browserReview(r.id)?.detail:"Browser permissions blocked "+new URL(r.url).hostname+". Sign-in requirements are unknown."}</div>
       </li>)}
     </ol>
   </section>)}
 </div>
}
