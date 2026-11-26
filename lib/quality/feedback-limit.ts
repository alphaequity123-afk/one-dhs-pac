import { createHmac, randomBytes } from "node:crypto";
const salt=randomBytes(32);
const buckets=new Map<string,{count:number;until:number}>();
/** Ephemeral keyed buckets: no raw address is retained or written to the database. */
export function allowFeedback(address: string, now=Date.now()): boolean {
  const key=createHmac('sha256',salt).update(address).digest('hex');
  if(buckets.size>=2000) for(const [id,bucket] of buckets) if(bucket.until<=now)buckets.delete(id);
  const previous=buckets.get(key);
  if(!previous || previous.until<=now){if(buckets.size>=2000)return false;buckets.set(key,{count:1,until:now+10*60*1000});return true;}
  // Allow shared workplace networks; these are review signals, not votes that publish changes.
  if(previous.count>=120)return false;
  previous.count++;return true;
}
