/** Exercise deployed owner POST actions on one disposable, never-published draft. */
import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import { spawnSync } from 'node:child_process';
import postgres from 'postgres';
assert.ok(process.argv.includes('--run'), 'Use --run for the authorized live draft workflow check.');
const railway = process.env.RAILWAY_CLI ?? 'C:/Users/garyb/AppData/Roaming/npm/node_modules/@railway/cli/bin/railway.exe';
function variables(service) {
  const result = spawnSync(railway, ['variables','-p','08cc23b9-032e-4137-aac9-c9c6cc6b23f6','-e','production','-s',service,'--json'], { encoding:'utf8', windowsHide:true });
  assert.equal(result.status,0,'Could not read the configured service connection.');
  return JSON.parse(result.stdout);
}
const pg = variables('79f07d93-13f9-4fe9-b512-10694bdf1e90');
const web = variables('ea0186cd-23ef-4666-a260-c0d3eb141dc0');
assert.ok(web.OWNER_PASSWORD);
const db = postgres({ host:pg.RAILWAY_TCP_PROXY_DOMAIN, port:Number(pg.RAILWAY_TCP_PROXY_PORT), database:pg.PGDATABASE,
  username:pg.PGUSER, password:pg.PGPASSWORD, max:1, prepare:false, onnotice:()=>{} });
const origin='https://web-production-50d04b26.up.railway.app';
const id=randomUUID(), slug=`owner-workflow-fixture-${id}`;
let cookie='', inserted=false;
function formFrom(html, matches) {
  const forms=[...html.matchAll(/<form\b[^>]*>[\s\S]*?<\/form>/g)].map(m=>m[0]);
  const selected=forms.filter(matches);
  assert.equal(selected.length,1,'Expected one matching server-action form.');
  const token=selected[0].match(/name="(\$ACTION_ID_[^"]+)"/)?.[1];
  assert.ok(token,'Server-action identifier missing.');
  const form=new FormData(); form.set(token,''); return form;
}
async function get(path) {
  const response=await fetch(origin+path,{headers:{Cookie:cookie},redirect:'manual',signal:AbortSignal.timeout(45000)});
  assert.equal(response.status,200,`Page failed: ${path}`);
  return response.text();
}
async function post(path,form) {
  const response=await fetch(origin+path,{method:'POST',body:form,headers:{Cookie:cookie,Origin:origin},redirect:'manual',signal:AbortSignal.timeout(60000)});
  assert.equal(response.status,303,'Expected server-action redirect.');
  return response;
}
try {
  const login=formFrom(await get('/manage/login'),f=>f.includes('name="password"'));
  login.set('name','Disposable draft workflow verification'); login.set('password',web.OWNER_PASSWORD); delete web.OWNER_PASSWORD;
  const signed=await post('/manage/login',login);
  assert.equal(signed.headers.get('location'),'/manage');
  const session=signed.headers.getSetCookie().find(v=>v.startsWith('pac_owner='));
  assert.ok(session?.includes('HttpOnly')&&session?.includes('Secure'));
  cookie=session.split(';')[0];
  await db`insert into resources(id,slug,kind,title,summary,body,status) values
    (${id},${slug},'reading','Temporary unpublished workflow check','Disposable verification record.','Original disposable wording.','draft')`;
  inserted=true;
  const path=`/manage/${id}`;
  const edit=formFrom(await get(path),f=>f.includes('name="body"'));
  const body='The cobaltbridge workflow fixture contains revised wording for verification and is never published.';
  for(const [key,value] of Object.entries({id,title:'Temporary unpublished workflow check, revised',summary:'Disposable verification record.',body,tier:'',outcome:'',source_url:'',note:'Verify the deployed save action on a disposable unpublished record.'})) edit.set(key,value);
  const saved=await post(path,edit);
  assert.match(saved.headers.get('location')??'',new RegExp(`/manage/${id}\\?done=edit(?:-pending)?&passages=`));
  const [row]=await db`select body,status from resources where id=${id}`;
  assert.equal(row.body,body); assert.equal(row.status,'draft');
  const revisions=await db`select body from resource_revisions where resource_id=${id}`;
  assert.equal(revisions.length,1); assert.equal(revisions[0].body,'Original disposable wording.');
  const passages=await db`select content from passages where resource_id=${id}`;
  assert.ok(passages.some(p=>p.content.includes('cobaltbridge')));
  assert.ok(passages.every(p=>!p.content.includes('Original disposable wording')));
  assert.equal((await db`select * from search_passages('cobaltbridge',null,10) where resource_id=${id}`).length,0);
  for(const [action,status] of [['archive','archived'],['restore','unpublished']]) {
    const form=formFrom(await get(path),f=>f.includes(`name="action" value="${action}"`));
    form.set('id',id); form.set('action',action);
    const response=await post(path,form);
    assert.ok((response.headers.get('location')??'').includes(`done=${action}`));
    const [current]=await db`select status from resources where id=${id}`; assert.equal(current.status,status);
  }
  const publicPage=await fetch(`${origin}/r/${slug}`,{redirect:'manual',signal:AbortSignal.timeout(30000)});
  assert.equal(publicPage.status,404);
  console.log(JSON.stringify({ownerSaveAction:true,revisionHistory:true,indexUpdated:true,unpublishedExcludedFromSearch:true,archiveAction:true,restoreAction:true,publicAccessBlocked:true,publicContentChanged:false}));
} finally {
  try {
    if(inserted) {
      await db`delete from resources where id=${id} and slug=${slug} and status<>'published' and legacy_id is null`;
      const [left]=await db`select count(*)::int as n from resources where id=${id}`;
      assert.equal(left.n,0,'Disposable record needs cleanup.');
      console.log(JSON.stringify({disposableDraftRemoved:true}));
    }
    if(cookie) {
      const logout=formFrom(await get('/manage'),f=>f.includes('Sign out'));
      const response=await post('/manage',logout);
      assert.ok(response.headers.getSetCookie().some(v=>v.startsWith('pac_owner=;')));
      console.log(JSON.stringify({ownerSignedOut:true}));
    }
  } finally { await db.end(); }
}
