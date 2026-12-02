import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { EMBEDDING_DIMENSIONS, normalize, vertexEmbed, vertexRespond, vertexRespondStream } from "../lib/ask/vertex";

/** No call leaves the machine: fetch is replaced. These check what would be sent and how replies are read. */
describe("Vertex AI provider", () => {
  const calls: Array<{ url: string; body: any; headers: any }> = [];
  let reply: () => Response;

  beforeEach(() => {
    calls.length = 0;
    vi.stubEnv("VERTEX_PROJECT", "test-project");
    vi.stubEnv("VERTEX_ACCESS_TOKEN", "test-token");
    vi.stubGlobal("fetch", async (url: string, init: RequestInit) => {
      calls.push({ url: String(url), body: JSON.parse(String(init.body)), headers: init.headers });
      return reply();
    });
  });
  afterEach(() => { vi.unstubAllEnvs(); vi.unstubAllGlobals(); });

  const json = (value: unknown, status = 200) => () => new Response(JSON.stringify(value), { status });
  const candidate = (text: string, finishReason = "STOP") => ({ candidates: [{ content: { parts: [{ text }] }, finishReason }] });

  it("sends instructions and question, and asks for JSON when wanted", async () => {
    reply = json(candidate('{"a":1}'));
    expect(await vertexRespond({ model: "m", instructions: "be brief", input: "hello", json: true, maxOutputTokens: 50 })).toBe('{"a":1}');
    expect(calls[0].url).toBe("https://aiplatform.googleapis.com/v1/projects/test-project/locations/global/publishers/google/models/m:generateContent");
    expect(calls[0].body.systemInstruction.parts[0].text).toBe("be brief");
    expect(calls[0].body.generationConfig).toEqual({ maxOutputTokens: 3050, responseMimeType: "application/json", thinkingConfig: { thinkingLevel: "LOW" } });
    expect(calls[0].headers.authorization).toBe("Bearer test-token");
  });

  it("refuses a reply that was cut off", async () => {
    reply = json(candidate("half", "MAX_TOKENS"));
    await expect(vertexRespond({ model: "m", instructions: "", input: "q" })).rejects.toThrow(/not completed/);
  });

  it("hands words over as they arrive and requires a proper ending", async () => {
    const events = [candidate("Hello ", ""), candidate("there", "STOP")].map(e => `data: ${JSON.stringify(e)}\n\n`).join("");
    reply = () => new Response(events);
    const seen: string[] = [];
    expect(await vertexRespondStream({ model: "m", instructions: "", input: "q", onDelta: d => seen.push(d) })).toBe("Hello there");
    expect(seen).toEqual(["Hello ", "there"]);
    expect(calls[0].url).toMatch(/:streamGenerateContent\?alt=sse$/);
    reply = () => new Response(`data: ${JSON.stringify(candidate("Hello", ""))}\n\n`);
    await expect(vertexRespondStream({ model: "m", instructions: "", input: "q", onDelta: () => {} })).rejects.toThrow(/before completion/);
  });

  it("embeds each text in its own request, in order, at the database's size and unit length", async () => {
    reply = json({ predictions: [{ embeddings: { values: Array(EMBEDDING_DIMENSIONS).fill(2) } }] });
    const vectors = await vertexEmbed(["one", "two", "three"], "query");
    expect(calls).toHaveLength(3);
    expect(calls.every(c => c.body.instances.length === 1 && c.body.instances[0].task_type === "RETRIEVAL_QUERY")).toBe(true);
    expect(calls[0].body.parameters.outputDimensionality).toBe(1536);
    expect(vectors).toHaveLength(3);
    expect(Math.hypot(...vectors[0])).toBeCloseTo(1, 6);
    expect(normalize([0, 0])).toEqual([0, 0]);
  });

  it("rejects a vector of the wrong size and reports the status of a failure", async () => {
    reply = json({ predictions: [{ embeddings: { values: [1, 2, 3] } }] });
    await expect(vertexEmbed(["x"])).rejects.toThrow(/Invalid Vertex embedding/);
    reply = json({ error: "denied" }, 403);
    await expect(vertexEmbed(["x"])).rejects.toMatchObject({ status: 403 });
  });

  it("leaves room for reasoning on top of the answer's own limit", async () => {
    reply = json(candidate("ok"));
    await vertexRespond({ model: "m", instructions: "", input: "q", maxOutputTokens: 1600 });
    expect(calls[0].body.generationConfig).toEqual({ maxOutputTokens: 4600, thinkingConfig: { thinkingLevel: "LOW" } });
  });

  it("can use the Gemini API with a key instead of the service identity", async () => {
    vi.stubEnv("AI_PROVIDER", "gemini");
    vi.stubEnv("GEMINI_API_KEY", "test-key");
    reply = json({ embedding: { values: Array(EMBEDDING_DIMENSIONS).fill(1) } });
    expect((await vertexEmbed(["x"], "query"))[0]).toHaveLength(EMBEDDING_DIMENSIONS);
    expect(calls[0].url).toBe("https://generativelanguage.googleapis.com/v1beta/models/gemini-embedding-001:embedContent");
    expect(calls[0].headers["x-goog-api-key"]).toBe("test-key");
    expect(calls[0].headers.authorization).toBeUndefined();
    expect(calls[0].body.embedContentConfig.taskType).toBe("RETRIEVAL_QUERY");
  });

  it("surfaces an error sent inside a stream", async () => {
    reply = () => new Response(`data: ${JSON.stringify({ error: { code: 503, message: "overloaded" } })}

`);
    await expect(vertexRespondStream({ model: "m", instructions: "", input: "q", onDelta: () => {} })).rejects.toThrow(/overloaded/);
  });
});
