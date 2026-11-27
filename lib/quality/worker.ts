import "server-only";
import { databaseConfigured, sql } from "../db";
import { runQualityChecks } from "./service";

let started=false;
export function startQualityWorker() {
  if(started || !databaseConfigured() || process.env.QUALITY_AUTOMATION==='off') return;
  started=true;
  const tick=async()=>{
    try {
      const [ready]=await sql()<Array<{ready:boolean}>>`select to_regclass('public.quality_settings') is not null as ready`;
      if(ready.ready) await runQualityChecks('automatic');
    } catch { console.error('quality_check_incomplete: inspect the owner quality dashboard'); }
  };
  // Next's registration returns immediately. Audits run independently of request/answer latency.
  setTimeout(()=>void tick(),30000).unref();
  setInterval(()=>void tick(),15*60*1000).unref();
}
