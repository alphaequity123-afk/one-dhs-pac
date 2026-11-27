import {expect,it,vi} from 'vitest';
import type postgres from 'postgres';
import {namedReflectionEvidence} from '../lib/workplace/reflection-retrieval';
it('retrieves the named published reflection rather than matching generic water questions',async()=>{
 const query=vi.fn(async(_parts:TemplateStringsArray)=>[{passage_id:'123',resource_id:'r',slug:'workplace-water-reflection',title:'The Water We Swim In',kind:'reflection',tier:'foundational',heading:'Silence',content:'Check what silence means.'}]);
 const db=query as unknown as postgres.Sql;
 expect(await namedReflectionEvidence(db,'How do we improve water access?')).toEqual([]);expect(query).not.toHaveBeenCalled();
 expect((await namedReflectionEvidence(db,'Using The Water We Swim In, explain silence.'))[0].slug).toBe('workplace-water-reflection');
 expect(query.mock.calls[0][0].join('')).toContain("r.status='published'");
});
