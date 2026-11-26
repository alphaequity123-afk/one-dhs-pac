import { beforeEach, describe, expect, it, vi } from 'vitest';
const mocks=vi.hoisted(()=>({owner:vi.fn(),query:vi.fn(),scan:vi.fn()}));
vi.mock('server-only',()=>({}));
vi.mock('@/lib/auth',()=>({currentOwner:mocks.owner}));
vi.mock('@/lib/db',()=>({sql:()=>mocks.query,databaseConfigured:()=>true}));
vi.mock('@/lib/quality/service',()=>({runQualityChecks:mocks.scan}));
vi.mock('next/navigation',()=>({redirect:(url:string)=>{throw new Error('REDIRECT '+url);}}));
vi.mock('next/cache',()=>({revalidatePath:vi.fn()}));
import QualityPage from '../app/manage/quality/page';
import { decideFinding, importEvaluation, recordOwnerReview, reviewEvaluation, runChecks, setAutomation } from '../app/manage/quality/actions';
import { POST } from '../app/api/quality/feedback/route';
beforeEach(()=>{vi.clearAllMocks();mocks.owner.mockResolvedValue(undefined);mocks.query.mockResolvedValue([{id:'published'}]);});
describe('owner controls and feedback privacy',()=>{
  it('protects the dashboard and every mutation before reading or changing data',async()=>{
    await expect(QualityPage({searchParams:Promise.resolve({})})).rejects.toThrow('REDIRECT /manage/login');
    for(const action of [decideFinding,importEvaluation,recordOwnerReview,reviewEvaluation,setAutomation])await expect(action(new FormData())).rejects.toThrow('REDIRECT /manage/login');
    await expect(runChecks()).rejects.toThrow('REDIRECT /manage/login');expect(mocks.query).not.toHaveBeenCalled();expect(mocks.scan).not.toHaveBeenCalled();
  });
  it('rejects cross-origin feedback and extra question or identity fields',async()=>{
    const req=(body:unknown,origin='https://app.example')=>new Request('https://app.example/api/quality/feedback',{method:'POST',headers:{host:'app.example',origin,'content-type':'application/json'},body:JSON.stringify(body)});
    expect((await POST(req({context:'ask',target:'ask',category:'helpful'},'https://elsewhere.example'))).status).toBe(403);
    expect((await POST(req({context:'ask',target:'ask',category:'helpful',question:'Private question'}))).status).toBe(400);
    expect((await POST(req({context:'ask',target:'ask',category:'helpful',name:'A person'}))).status).toBe(400);
    expect(mocks.query).not.toHaveBeenCalled();
    expect((await POST(req({context:'ask',target:'ask',category:'helpful'}))).status).toBe(200);expect(mocks.query).toHaveBeenCalledTimes(1);
  });
});
