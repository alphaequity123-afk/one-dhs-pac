import { editorialWaits, type EditorialRecord, type EditorialStep } from "@/lib/quality/editorial-steps";
import { chicagoToday } from "@/lib/communities/calendar-grid";
import { askForReview, recordApproval, recordReview, takeBackStep } from "./actions";

const days=(n:number)=>`${n.toLocaleString('en-US')} ${n===1?'day':'days'}`;
const items=(n:number)=>`${n.toLocaleString('en-US')} ${n===1?'item':'items'}`;
const card={margin:'1rem 0',border:'1px solid #b9c7d1',padding:'1rem'};
const APPROVED_SHOWN=100;

function ItemName({item}:{item:EditorialStep}) {return item.page?<a href={item.page}>{item.title}</a>:<>{item.title}</>;}
function TakeBack({item,step,label}:{item:EditorialStep;step:'request'|'review'|'approval';label:string}) {
  return <form action={takeBackStep} style={{marginTop:'.7rem'}}><input type="hidden" name="id" value={item.id}/><input type="hidden" name="step" value={step}/><button className="button secondary" aria-label={`${label}: ${item.title}`}>{label}</button></form>;
}
function Published({item}:{item:EditorialStep}) {return item.published_on?<> Already published on {item.published_on}.</>:null;}

/** For the owner's quality page only. No other page may import it (tests/editorial-steps.test.ts). */
export function EditorialStepsPanel({record}:{record:EditorialRecord}) {
  const today=chicagoToday();const waits=editorialWaits(record.items,today);
  return <section aria-labelledby="editorial-steps"><h2 id="editorial-steps">Review and approval</h2>
    <p>Record when an item was sent for review, when it was reviewed and when it was approved, so you can see how long each step waits. Only you see this. It covers items in both applications, uses the roles “reviewer” and “approver” instead of names, and does not stop anything from being published.</p>
    {record.state==='missing'?<p role="status">This record is not set up in the database yet, so there is nothing to list. The rest of this page works as usual.</p>:null}
    {record.state==='failed'?<p role="status">This record could not be read just now. The rest of this page works as usual. Reload the page to try again.</p>:null}
    {record.state==='ready'?<>
      <div style={{overflowX:'auto'}}><table className="grid-table"><caption>Middle wait for each step, in calendar days</caption><thead><tr><th scope="col">Step</th><th scope="col">Middle wait</th><th scope="col">Based on</th><th scope="col">Waiting now</th></tr></thead><tbody>
        <tr><th scope="row">From asking for review to the review</th><td>{waits.review.middle===null?'None finished yet':days(waits.review.middle)}</td><td>{items(waits.review.items)}</td><td>{items(waits.forReview.length)}</td></tr>
        <tr><th scope="row">From the review to approval</th><td>{waits.approval.middle===null?'None finished yet':days(waits.approval.middle)}</td><td>{items(waits.approval.items)}</td><td>{items(waits.forApproval.length)}</td></tr>
      </tbody></table></div>
      <p className="meta">Half of the finished waits were shorter than the middle wait and half were longer. Items still waiting are not in it. Time spent making changes counts in the wait for approval.</p>

      <h3>Waiting for review</h3>
      {!waits.forReview.length?<p>Nothing is waiting for review.</p>:waits.forReview.map(item=><div key={item.id} style={card}>
        <p><strong><ItemName item={item}/></strong><br/>Asked for review on {item.asked_on}. Waiting {days(item.waited)}.<Published item={item}/></p>
        <form action={recordReview}><input type="hidden" name="id" value={item.id}/>
          <label htmlFor={`reviewed-${item.id}`}>Reviewed on</label><input id={`reviewed-${item.id}`} type="date" name="date" defaultValue={today} min={item.asked_on} max={today} required/>
          <label htmlFor={`changes-${item.id}`}>Did it need changes?</label><select id={`changes-${item.id}`} name="changes" defaultValue="" required><option value="" disabled>Choose an answer</option><option value="no">No</option><option value="yes">Yes</option></select>
          <p><button className="button secondary" aria-label={`Record review: ${item.title}`}>Record review</button></p>
        </form>
        <TakeBack item={item} step="request" label="Remove this request"/>
      </div>)}

      <h3>Waiting for approval</h3>
      {!waits.forApproval.length?<p>Nothing is waiting for approval.</p>:waits.forApproval.map(item=><div key={item.id} style={card}>
        <p><strong><ItemName item={item}/></strong><br/>Reviewed on {item.reviewed_on}. {item.needed_changes?'It needed changes.':'It needed no changes.'} Waiting {days(item.waited)}.<Published item={item}/></p>
        <form action={recordApproval}><input type="hidden" name="id" value={item.id}/>
          <label htmlFor={`approved-${item.id}`}>Approved on</label><input id={`approved-${item.id}`} type="date" name="date" defaultValue={today} min={item.reviewed_on??undefined} max={today} required/>
          <p><button className="button secondary" aria-label={`Record approval: ${item.title}`}>Record approval</button></p>
        </form>
        <TakeBack item={item} step="review" label="Take back the review"/>
      </div>)}

      <details><summary>Approved items ({waits.approved.length.toLocaleString('en-US')})</summary>
        {!waits.approved.length?<p>No item has both steps recorded yet.</p>:<div style={{overflowX:'auto'}}><table className="grid-table"><caption>Items with both steps recorded, latest approval first</caption><thead><tr><th scope="col">Item</th><th scope="col">Asked for review</th><th scope="col">Reviewed</th><th scope="col">Needed changes</th><th scope="col">Approved</th><th scope="col">Published</th><th scope="col">Correct a date</th></tr></thead><tbody>{waits.approved.slice(0,APPROVED_SHOWN).map(item=><tr key={item.id}><td><ItemName item={item}/></td><td>{item.asked_on}</td><td>{item.reviewed_on}</td><td>{item.needed_changes?'Yes':'No'}</td><td>{item.approved_on}</td><td>{item.published_on??'Not known'}</td><td><TakeBack item={item} step="approval" label="Take back the approval"/></td></tr>)}</tbody></table></div>}
        {waits.approved.length>APPROVED_SHOWN?<p className="meta">Showing the {APPROVED_SHOWN} latest. The middle waits use all of them.</p>:null}
      </details>

      <h3>Ask for a review</h3>
      <form action={askForReview}>
        <label htmlFor="steps-title">Item title</label><input id="steps-title" type="text" name="title" required minLength={3} maxLength={200} aria-describedby="steps-title-help"/><p id="steps-title-help" className="meta">Use the title of the item, not the name of a person.</p>
        <label htmlFor="steps-page">Page address, if it has one</label><input id="steps-page" type="text" name="page" maxLength={500} aria-describedby="steps-page-help"/><p id="steps-page-help" className="meta">For example, /learn or the full address from your browser. For a library resource at an /r/ address, the date it was published is filled in for you.</p>
        <label htmlFor="steps-asked">Asked for review on</label><input id="steps-asked" type="date" name="date" defaultValue={today} max={today} required/>
        <p><button className="button secondary">Record the request</button></p>
      </form>
    </>:null}
  </section>;
}
