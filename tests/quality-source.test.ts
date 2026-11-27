import { beforeEach, describe, expect, it, vi } from 'vitest';
import { EventEmitter } from 'node:events';
const mocks=vi.hoisted(()=>({lookup:vi.fn(),get:vi.fn()}));
vi.mock('node:dns/promises',()=>({lookup:mocks.lookup}));
vi.mock('node:http',()=>({default:{get:mocks.get}}));
vi.mock('node:https',()=>({default:{get:mocks.get}}));
import { checkPublicSource } from '../lib/quality/public-source';
function response(status:number,body:string,headers:Record<string,string>={'content-type':'text/html'}) {
  mocks.get.mockImplementationOnce((_url:URL,options:{lookup:Function},receive:Function)=>{
    const request=new EventEmitter() as EventEmitter&{destroy:Function};request.destroy=(error:Error)=>request.emit('error',error);
    queueMicrotask(()=>{options.lookup('publisher.example',{all:true},(error:unknown,addresses:Array<{address:string}>)=>{expect(error).toBeNull();expect(addresses[0].address).toBe('8.8.8.8');});
      const incoming=Object.assign(new EventEmitter(),{statusCode:status,headers,destroy:vi.fn()});receive(incoming);incoming.emit('data',Buffer.from(body));incoming.emit('end');});
    return request;
  });
}
beforeEach(()=>{vi.clearAllMocks();mocks.get.mockReset();mocks.lookup.mockReset();mocks.lookup.mockResolvedValue([{address:'8.8.8.8',family:4}]);});
describe('bounded public publisher monitoring',()=>{
  it('does not connect when DNS resolves to an internal address',async()=>{
    mocks.lookup.mockResolvedValue([{address:'169.254.169.254',family:4}]);
    expect((await checkPublicSource('https://publisher.example/source')).classification).toBe('unverified');expect(mocks.get).not.toHaveBeenCalled();
  });
  it('validates redirect DNS again before making another connection',async()=>{
    mocks.lookup.mockResolvedValueOnce([{address:'8.8.8.8',family:4}]).mockResolvedValueOnce([{address:'127.0.0.1',family:4}]);
    response(302,'',{'location':'https://redirect.example/private'});
    expect((await checkPublicSource('https://publisher.example/source')).classification).toBe('unverified');expect(mocks.get).toHaveBeenCalledTimes(1);
  });
  it('distinguishes access restrictions, missing pages and empty JavaScript shells',async()=>{
    response(403,'Blocked');expect((await checkPublicSource('https://publisher.example/source')).classification).toBe('blocked');
    response(404,'Missing');expect((await checkPublicSource('https://publisher.example/source')).classification).toBe('missing');
    response(200,'<title>DSpace</title><ds-app></ds-app><script>load()</script>');expect((await checkPublicSource('https://publisher.example/source')).classification).toBe('unverified');
    response(200,'Not a PDF',{'content-type':'application/pdf'});expect((await checkPublicSource('https://publisher.example/source')).classification).toBe('unverified');
  });
  it('fingerprints readable content while excluding navigation and bounds the response sample',async()=>{
    const content='Published guidance for everyday practice. '.repeat(30);
    response(200,`<title>Guidance</title><nav>Old menu</nav><main>${content}</main>`);const first=await checkPublicSource('https://publisher.example/source');
    response(200,`<title>Guidance</title><nav>New menu</nav><main>${content}</main>`);const second=await checkPublicSource('https://publisher.example/source');
    expect(first.classification).toBe('available');expect(first.fingerprint).toBe(second.fingerprint);
    response(200,'<main>'+content.repeat(1000)+'</main>');const large=await checkPublicSource('https://publisher.example/source');
    expect(large.truncated).toBe(true);expect(large.sampledBytes).toBe(512*1024);expect(large.note).toContain('cannot establish');
  });
});
