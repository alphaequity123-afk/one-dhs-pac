import "server-only";

/**
 * Gemini as Ask's writer. The knowledge base and retrieval stay the same; this only replaces the model that
 * writes the answer from the passages Ask found. Chosen with ASK_PROVIDER=gemini; needs GEMINI_API_KEY on a paid
 * plan (the free tier may use requests for training, which the program's privacy rule does not allow).
 */
const BASE = "https://generativelanguage.googleapis.com/v1beta";

function key(): string {
  const k = process.env.GEMINI_API_KEY;
  if (!k) throw new Error("GEMINI_API_KEY is not set.");
  return k;
}

export function geminiConfigured(): boolean {
  return Boolean(process.env.GEMINI_API_KEY);
}

/**
 * True only after the knowledge base's search index has been rebuilt with Gemini embeddings (GEMINI_INDEX_READY=true).
 * Until then Gemini mode searches by keywords: a Gemini question vector must never be compared with OpenAI vectors.
 */
export function geminiIndexReady(): boolean {
  return geminiConfigured() && process.env.GEMINI_INDEX_READY === "true";
}

/** Gemini embeddings at 1,536 dimensions, the size of the existing index column, so one schema serves either company. */
export async function geminiEmbed(texts: string[]): Promise<number[][]> {
  if (!texts.length) return [];
  const model = process.env.GEMINI_EMBEDDING_MODEL || "gemini-embedding-001";
  const response = await fetch(`${BASE}/models/${encodeURIComponent(model)}:batchEmbedContents`, {
    method: "POST",
    headers: { "x-goog-api-key": key(), "content-type": "application/json" },
    body: JSON.stringify({ requests: texts.map(text => ({ model: `models/${model}`, content: { parts: [{ text: text.slice(0, 24_000) }] }, outputDimensionality: 1536 })) }),
    signal: AbortSignal.timeout(60_000),
  });
  if (!response.ok) throw new Error(`Gemini batchEmbedContents failed with ${response.status}: ${(await response.text()).slice(0, 300)}`);
  const reply = await response.json() as { embeddings?: Array<{ values: number[] }> };
  if (!reply.embeddings || reply.embeddings.length !== texts.length) throw new Error("Gemini returned the wrong number of embeddings");
  // Vectors shorter than the model's full size are not unit length; normalize so cosine distance behaves.
  return reply.embeddings.map(({ values }) => { const n = Math.hypot(...values) || 1; return values.map(v => v / n); });
}

export const GEMINI_MODELS = {
  answer: () => process.env.GEMINI_ASK_MODEL || "gemini-2.5-pro",
  rerank: () => process.env.GEMINI_RERANK_MODEL || "gemini-2.5-flash",
  live: () => process.env.GEMINI_LIVE_MODEL || "gemini-live-2.5-flash-preview",
};

type GeminiReply = {
  candidates?: Array<{ content?: { parts?: Array<{ text?: string }> }; finishReason?: string }>;
  promptFeedback?: { blockReason?: string };
};

function body(options: { instructions: string; input: string; json?: boolean; maxOutputTokens?: number }) {
  return {
    systemInstruction: { parts: [{ text: options.instructions }] },
    contents: [{ role: "user", parts: [{ text: options.input }] }],
    generationConfig: {
      ...(options.maxOutputTokens ? { maxOutputTokens: options.maxOutputTokens } : {}),
      ...(options.json ? { responseMimeType: "application/json" } : {}),
    },
  };
}

function textOf(reply: GeminiReply): string {
  if (reply.promptFeedback?.blockReason) throw new Error(`Gemini declined the request: ${reply.promptFeedback.blockReason}`);
  return (reply.candidates?.[0]?.content?.parts ?? []).map(part => part.text ?? "").join("");
}

export async function geminiRespond(options: { model: string; instructions: string; input: string; json?: boolean; maxOutputTokens?: number; timeoutMs?: number }): Promise<string> {
  const response = await fetch(`${BASE}/models/${encodeURIComponent(options.model)}:generateContent`, {
    method: "POST",
    headers: { "x-goog-api-key": key(), "content-type": "application/json" },
    body: JSON.stringify(body(options)),
    signal: AbortSignal.timeout(options.timeoutMs ?? 90_000),
  });
  if (!response.ok) throw new Error(`Gemini generateContent failed with ${response.status}: ${(await response.text()).slice(0, 300)}`);
  const reply = await response.json() as GeminiReply;
  const finish = reply.candidates?.[0]?.finishReason;
  if (finish && finish !== "STOP" && finish !== "MAX_TOKENS") throw new Error(`Gemini response ended early: ${finish}`);
  return textOf(reply);
}

/** Streams the answer as server-sent events and hands over the words as they arrive, like the OpenAI writer. */
export async function geminiRespondStream(options: { model: string; instructions: string; input: string; maxOutputTokens?: number; timeoutMs?: number; onDelta: (text: string) => void }): Promise<string> {
  const response = await fetch(`${BASE}/models/${encodeURIComponent(options.model)}:streamGenerateContent?alt=sse`, {
    method: "POST",
    headers: { "x-goog-api-key": key(), "content-type": "application/json" },
    body: JSON.stringify(body(options)),
    signal: AbortSignal.timeout(options.timeoutMs ?? 60_000),
  });
  if (!response.ok || !response.body) throw new Error(`Gemini streamGenerateContent failed with ${response.status}: ${(await response.text()).slice(0, 300)}`);
  const decoder = new TextDecoder();
  let pending = "", text = "", finish: string | undefined;
  const handle = (line: string) => {
    if (!line.startsWith("data:")) return;
    const payload = line.slice(5).trim();
    if (!payload) return;
    let event: GeminiReply;
    try { event = JSON.parse(payload); } catch { return; }
    const delta = textOf(event);
    if (delta) { text += delta; options.onDelta(delta); }
    finish = event.candidates?.[0]?.finishReason ?? finish;
  };
  for await (const chunk of response.body as unknown as AsyncIterable<Uint8Array>) {
    pending += decoder.decode(chunk, { stream: true });
    let at: number;
    while ((at = pending.indexOf("\n")) >= 0) { handle(pending.slice(0, at).replace(/\r$/, "")); pending = pending.slice(at + 1); }
  }
  if (pending.trim()) handle(pending.trim());
  if (finish === "MAX_TOKENS") throw new Error("Gemini response exceeded its output budget");
  if (finish && finish !== "STOP") throw new Error(`Gemini response ended early: ${finish}`);
  if (!text) throw new Error("Gemini stream ended without an answer");
  return text;
}

/**
 * A short-lived token for one Gemini Live voice session, so the browser never sees the API key.
 * The token allows one session, must start within a minute and expires after 30 minutes.
 */
export async function geminiLiveToken(): Promise<{ token: string; model: string }> {
  const now = Date.now();
  const response = await fetch(`https://generativelanguage.googleapis.com/v1alpha/auth_tokens`, {
    method: "POST",
    headers: { "x-goog-api-key": key(), "content-type": "application/json" },
    body: JSON.stringify({
      uses: 1,
      expireTime: new Date(now + 30 * 60_000).toISOString(),
      newSessionExpireTime: new Date(now + 60_000).toISOString(),
    }),
    signal: AbortSignal.timeout(20_000),
  });
  if (!response.ok) throw new Error(`Gemini Live token failed with ${response.status}: ${(await response.text()).slice(0, 300)}`);
  const reply = await response.json() as { name?: string };
  if (!reply.name) throw new Error("Gemini Live token response had no token");
  return { token: reply.name, model: GEMINI_MODELS.live() };
}
