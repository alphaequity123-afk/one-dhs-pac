import {it,expect} from 'vitest';
import {companionPublication} from '../lib/manual-companion/publication';
import {manualCompanionResources} from '../lib/kb/manual-companion-resources';
it('omits unpublished companions and detects owner edits for the canonical reading',()=>{
 const rows=manualCompanionResources();expect(companionPublication(rows)).toHaveLength(9);expect(companionPublication(rows).some(p=>p.changed)).toBe(false);
 expect(companionPublication(rows.slice(1)).some(p=>p.id==='cm')).toBe(false);
 for(const field of ['title','summary','body','source_url']){const edited=rows.map((r,i)=>i===0?{...r,[field]:'Owner update'}:r);expect(companionPublication(edited).find(p=>p.id==='cm')?.changed).toBe(true);}
});
