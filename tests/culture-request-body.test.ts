import { describe, expect, it } from "vitest";
import { readBoundedBody } from "../lib/culture-navigation/request-body";
function chunked(chunks: Uint8Array[], length?: string) {
  const body=new ReadableStream<Uint8Array>({start(controller){for(const part of chunks) controller.enqueue(part); controller.close();}});
  return new Request("http://test.local/",{method:"POST",body,headers:length?{"content-length":length}:{},duplex:"half"} as RequestInit);
}
describe("bounded request body",()=>{
 it("accepts an exact 2048-byte chunked body",async()=>expect((await readBoundedBody(chunked([new Uint8Array(1024),new Uint8Array(1024)]),2048))?.length).toBe(2048));
 it("rejects streamed over-limit bodies without content length",async()=>expect(await readBoundedBody(chunked([new Uint8Array(1024),new Uint8Array(1025)]),2048)).toBeNull());
 it("rejects streamed over-limit bodies with dishonest content length",async()=>expect(await readBoundedBody(chunked([new Uint8Array(2049)],"1"),2048)).toBeNull());
 it("rejects invalid UTF-8",async()=>await expect(readBoundedBody(chunked([new Uint8Array([0xff])]),2048)).rejects.toThrow());
});
