import { sql, databaseConfigured } from "@/lib/db";
import { currentUnit } from "@/lib/unit";
import { FEEDBACK_CATEGORIES, feedbackTarget } from "@/lib/quality/model";
import { allowFeedback } from "@/lib/quality/feedback-limit";

export async function POST(request: Request) {
  const origin=request.headers.get('origin');const host=(request.headers.get('x-forwarded-host')??request.headers.get('host')??'').split(',')[0].trim();
  try {if(!origin || new URL(origin).host!==host)return Response.json({error:'Open the page you’re commenting on to send feedback.'},{status:403});}catch{return Response.json({error:'Open the page you’re commenting on to send feedback.'},{status:403});}
  if(!databaseConfigured())return Response.json({error:'Feedback isn’t available right now. Please try again later.'},{status:503});
  if(!allowFeedback(request.headers.get('x-real-ip')??request.headers.get('x-forwarded-for')?.split(',').at(-1)?.trim()??'unknown'))return Response.json({error:'Please wait a few minutes before sending more feedback.'},{status:429});
  const reader=request.body?.getReader();if(!reader)return Response.json({error:'Choose the option that fits your experience.'},{status:400});
  let text='';
  try {let size=0;const decoder=new TextDecoder();while(true){const part=await reader.read();if(part.done)break;size+=part.value.byteLength;if(size>1024){await reader.cancel();return Response.json({error:'Choose one option on the feedback form and try again.'},{status:413});}text+=decoder.decode(part.value,{stream:true});}text+=decoder.decode();}
  catch{return Response.json({error:'Your feedback didn’t go through. Choose an option and try again.'},{status:400});}
  finally{reader.releaseLock();}
  let body:unknown;try{body=JSON.parse(text);}catch{return Response.json({error:'Choose an option on the feedback form and try again.'},{status:400});}
  if(!body || typeof body!=='object' || Array.isArray(body))return Response.json({error:'Choose an option on the feedback form and try again.'},{status:400});
  const fields=body as Record<string,unknown>;
  if(Object.keys(fields).some(key=>!['context','target','category'].includes(key)) || typeof fields.context!=='string' || typeof fields.target!=='string' || typeof fields.category!=='string' || !Object.hasOwn(FEEDBACK_CATEGORIES,fields.category) || !feedbackTarget(fields.context,fields.target))return Response.json({error:'Go back to the page you’re commenting on and choose a feedback option.'},{status:400});
  const db=sql();
  if(fields.context==='resource') {const [resource]=await db`select id from resources where slug=${fields.target} and status='published'`;if(!resource)return Response.json({error:'That resource is no longer available here. Try looking for it in the Library.'},{status:404});}
  await db`insert into quality_feedback(unit,context,target,category) values(${currentUnit().id},${fields.context},${fields.target},${fields.category})
    on conflict(day,unit,context,target,category) do update set submissions=quality_feedback.submissions+1`;
  return Response.json({saved:true},{headers:{'cache-control':'no-store'}});
}
