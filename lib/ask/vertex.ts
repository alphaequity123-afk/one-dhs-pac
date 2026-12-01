/**
 * Vertex AI, used when AI_PROVIDER=vertex (the Google Cloud deployment). Without that setting the
 * application uses OpenAI exactly as before.
 *
 * No server-only import and no path aliases here: the database setup scripts load this file directly.
 *
 * Sign-in: on Cloud Run the service's own identity is read from Google's metadata server, so there is
 * no key to store. For a local run, VERTEX_ACCESS_TOKEN can hold `gcloud auth print-access-token`.
 *
 * VERIFY ON FIRST REAL CALL: the generateContent addresses below are the long-standing Vertex form;
 * the current documentation pages show the request and reply shapes but not these addresses.
 */
export const EMBEDDING_DIMENSIONS = 1536; // matches the passages.embedding column

// AI_PROVIDER=gemini uses the same Google models through the Gemini API with a key (GEMINI_API_KEY),
// for use outside Google Cloud. On Cloud Run, "vertex" needs no key.
const geminiKey = () => process.env.AI_PROVIDER === "gemini";
export const vertexSelected = () => process.env.AI_PROVIDER === "vertex" || geminiKey();
export const vertexConfigured = () => Boolean(geminiKey() ? process.env.GEMINI_API_KEY : process.env.VERTEX_PROJECT);

export const VERTEX_MODELS = {
  // Google's stated replacement for its 2.5 models; change by setting after side-by-side review.
  answer: () => process.env.VERTEX_ASK_MODEL || "gemini-3.8-flash",
  rerank: () => process.env.VERTEX_RERANK_MODEL || "gemini-3.5-flash-lite",
  embedding: () => process.env.VERTEX_EMBEDDING_MODEL || "gemini-embedding-001",
};

function modelUrl(model: string, method: string, location: string): string {
  if (geminiKey()) return `https://generativelanguage.googleapis.com/v1beta/models/${model}:${method}`;
  const project = process.env.VERTEX_PROJECT;
  if (!project) throw new Error("VERTEX_PROJECT is not set.");
  const host = location === "global" ? "aiplatform.googleapis.com" : `${location}-aiplatform.googleapis.com`;
  return `https://${host}/v1/projects/${project}/locations/${location}/publishers/google/models/${model}:${method}`;
}

const textLocation = () => process.env.VERTEX_LOCATION || "global";
// The documented embedding example is regional, so embeddings default to a region.
const embeddingLocation = () => process.env.VERTEX_EMBEDDING_LOCATION || "us-central1";

let cached: { token: string; expires: number } | undefined;

async function accessToken(): Promise<string> {
  if (process.env.VERTEX_ACCESS_TOKEN) return process.env.VERTEX_ACCESS_TOKEN;
  if (cached && cached.expires > Date.now()) return cached.token;
  const response = await fetch("http://metadata.google.internal/computeMetadata/v1/instance/service-accounts/default/token", {
    headers: { "Metadata-Flavor": "Google" },
    signal: AbortSignal.timeout(5_000),
  });
  if (!response.ok) throw new Error(`Google sign-in failed (${response.status}).`);
  const reply = await response.json() as { access_token: string; expires_in?: number };
  cached = { token: reply.access_token, expires: Date.now() + Math.max(0, (reply.expires_in ?? 300) - 60) * 1000 };
  return reply.access_token;
}

async function call(url: string, body: unknown, timeoutMs: number): Promise<Response> {
  const response = await fetch(url, {
    method: "POST",
    headers: { ...(geminiKey() ? { "x-goog-api-key": process.env.GEMINI_API_KEY ?? "" } : { authorization: `Bearer ${await accessToken()}` }), "content-type": "application/json" },
    body: JSON.stringify(body),
    signal: AbortSignal.timeout(timeoutMs),
  });
  if (!response.ok) {
    const detail = (await response.text()).slice(0, 300);
    throw Object.assign(new Error(`Vertex AI failed with ${response.status}: ${detail}`), { status: response.status });
  }
  return response;
}

/** Unit length. Shortened (1536) vectors are not documented as re-normalized, so this does it. */
export function normalize(values: number[]): number[] {
  const length = Math.hypot(...values);
  return length > 0 ? values.map(value => value / length) : values;
}

/**
 * One text per request: Google's pages disagree on whether this model takes more. A few run at once.
 * Questions and stored passages are embedded for different purposes, so the caller says which.
 */
export async function vertexEmbed(texts: string[], kind: "query" | "document" = "document"): Promise<number[][]> {
  if (!texts.length) return [];
  const model = VERTEX_MODELS.embedding();
  const url = modelUrl(model, geminiKey() ? "embedContent" : "predict", embeddingLocation());
  const taskType = kind === "query" ? "RETRIEVAL_QUERY" : "RETRIEVAL_DOCUMENT";
  const request = (text: string) => geminiKey()
    ? { model: `models/${model}`, content: { parts: [{ text }] }, embedContentConfig: { taskType, outputDimensionality: EMBEDDING_DIMENSIONS, autoTruncate: true } }
    : { instances: [{ content: text, task_type: taskType }], parameters: { autoTruncate: true, outputDimensionality: EMBEDDING_DIMENSIONS } };
  // A person is waiting on a question; stored passages are background work and can wait longer.
  const timeoutMs = kind === "query" ? 15_000 : 60_000;
  const attempts = kind === "query" ? 2 : 5;
  const one = async (text: string) => {
    for (let attempt = 0; ; attempt++) {
      try {
        const response = await call(url, request(text.slice(0, 8_000)), timeoutMs);
        const reply = await response.json() as { predictions?: Array<{ embeddings?: { values?: number[] } }>; embedding?: { values?: number[] } };
        const values = reply.predictions?.[0]?.embeddings?.values ?? reply.embedding?.values;
        if (!values || values.length !== EMBEDDING_DIMENSIONS || values.some(v => !Number.isFinite(v))) throw new Error("Invalid Vertex embedding response.");
        return normalize(values);
      } catch (error) {
        // Retry only this text, so one busy moment does not re-send (and re-bill) its neighbours.
        // No status means the network or a timeout; 429 and 5xx mean try again shortly.
        const status = (error as { status?: number }).status;
        const again = status === undefined ? !/Invalid Vertex/.test(String(error)) : status === 429 || status >= 500;
        if (!again || attempt + 1 >= attempts) throw error;
        await new Promise(resolve => setTimeout(resolve, 1500 * (attempt + 1)));
      }
    }
  };
  const results: number[][] = new Array(texts.length);
  let next = 0;
  await Promise.all(Array.from({ length: Math.min(4, texts.length) }, async () => {
    while (next < texts.length) { const i = next++; results[i] = await one(texts[i]); }
  }));
  return results;
}

export type WebSource = { title: string; url: string };

type Reply = {
  candidates?: Array<{ content?: { parts?: Array<{ text?: string; thought?: boolean }> }; finishReason?: string; groundingMetadata?: { groundingChunks?: Array<{ web?: { uri?: string; title?: string } }> } }>;
  promptFeedback?: { blockReason?: string };
};

const replyText = (reply: Reply) => (reply.candidates?.[0]?.content?.parts ?? []).filter(part => !part.thought).map(part => part.text ?? "").join("");
const finishReason = (reply: Reply) => reply.candidates?.[0]?.finishReason?.replace(/^FINISH_REASON_/, "");

/**
 * Gemini counts its own reasoning inside the output limit, where the limits in this application were
 * sized for the visible answer alone. Without room for it, an answer starts, is cut off and restarts.
 * So reasoning is kept low and given its own allowance on top of the answer's.
 * VERIFY ON FIRST REAL CALL: the thinkingConfig field name and the allowance size.
 */
const thinkingLevel = () => process.env.VERTEX_THINKING_LEVEL || "LOW";
const thinkingAllowance = () => Number(process.env.VERTEX_THINKING_TOKENS || 3000);

function body(options: { instructions: string; input: string; json?: boolean; maxOutputTokens?: number; webSearch?: boolean }) {
  return {
    // Web search (owner, 2026-12-01): the model looks outside only when the program's own sources fall short.
    ...(options.webSearch ? { tools: [{ googleSearch: {} }] } : {}),
    systemInstruction: { parts: [{ text: options.instructions }] },
    contents: [{ role: "user", parts: [{ text: options.input }] }],
    generationConfig: {
      ...(options.maxOutputTokens ? { maxOutputTokens: options.maxOutputTokens + thinkingAllowance() } : {}),
      ...(options.json ? { responseMimeType: "application/json" } : {}),
      ...(thinkingLevel() === "off" ? {} : { thinkingConfig: { thinkingLevel: thinkingLevel() } }),
    },
  };
}

export async function vertexRespond(options: { model: string; instructions: string; input: string; json?: boolean; maxOutputTokens?: number; timeoutMs?: number }): Promise<string> {
  const response = await call(modelUrl(options.model, "generateContent", textLocation()), body(options), options.timeoutMs ?? 90_000);
  const reply = await response.json() as Reply;
  if (reply.promptFeedback?.blockReason) throw new Error(`Vertex AI blocked the request: ${reply.promptFeedback.blockReason}`);
  if (finishReason(reply) !== "STOP") throw new Error(`Vertex AI reply was not completed: ${finishReason(reply) ?? "no reply"}`);
  return replyText(reply);
}

export async function vertexRespondStream(options: { model: string; instructions: string; input: string; maxOutputTokens?: number; timeoutMs?: number; webSearch?: boolean; onWeb?: (sources: WebSource[]) => void; onDelta: (text: string) => void }): Promise<string> {
  const web = new Map<string, WebSource>();
  const response = await call(`${modelUrl(options.model, "streamGenerateContent", textLocation())}?alt=sse`, body(options), options.timeoutMs ?? 60_000);
  if (!response.body) throw new Error("Vertex AI sent no reply.");
  const decoder = new TextDecoder();
  let pending = "", text = "", finished = false;
  const handle = (line: string) => {
    if (!line.startsWith("data:")) return;
    let reply: Reply & { error?: { message?: string; code?: number } };
    try { reply = JSON.parse(line.slice(5).trim()); } catch { return; }
    if (reply.error) throw new Error(`Vertex AI stream failed: ${reply.error.code ?? ""} ${reply.error.message ?? "unknown"}`.trim());
    if (reply.promptFeedback?.blockReason) throw new Error(`Vertex AI blocked the request: ${reply.promptFeedback.blockReason}`);
    for (const chunk of reply.candidates?.[0]?.groundingMetadata?.groundingChunks ?? []) {
      const url = chunk.web?.uri, title = (chunk.web?.title || "").trim();
      if (url && /^https:\/\//.test(url) && !web.has(title || url)) web.set(title || url, { title: title || new URL(url).hostname, url });
    }
    const delta = replyText(reply);
    if (delta) { text += delta; options.onDelta(delta); }
    const reason = finishReason(reply);
    if (reason === "STOP") finished = true;
    else if (reason === "MAX_TOKENS") throw new Error("Vertex AI response exceeded its output budget");
    else if (reason && reason !== "UNSPECIFIED") throw new Error(`Vertex AI stopped the reply: ${reason}`);
  };
  for await (const chunk of response.body as unknown as AsyncIterable<Uint8Array>) {
    pending += decoder.decode(chunk, { stream: true });
    let at: number;
    while ((at = pending.indexOf("\n")) >= 0) { handle(pending.slice(0, at).replace(/\r$/, "")); pending = pending.slice(at + 1); }
  }
  if (pending.trim()) handle(pending.trim());
  if (!finished) throw new Error("Vertex AI stream ended before completion");
  if (web.size) options.onWeb?.([...web.values()].slice(0, 8));
  return text;
}

/**
 * Spoken questions (owner, 2026-12-01): the whole recording is written down word for word, and the words are then
 * asked through the same Ask as a typed question. Nothing here answers; it only listens.
 */
export const hearModel = () => process.env.VERTEX_HEAR_MODEL || VERTEX_MODELS.rerank();

export async function vertexTranscribe(audioBase64: string, mimeType: string): Promise<string> {
  const request = {
    systemInstruction: { parts: [{ text: "You write down exactly what a person said. Return only their words, with normal punctuation, in the language they spoke. Do not answer, summarize, add or correct anything. If no words can be made out, return nothing." }] },
    contents: [{ role: "user", parts: [{ inlineData: { mimeType, data: audioBase64 } }, { text: "Write down what was said." }] }],
    generationConfig: { temperature: 0, maxOutputTokens: 4096, ...(thinkingLevel() === "off" ? {} : { thinkingConfig: { thinkingLevel: "LOW" } }) },
  };
  const response = await call(modelUrl(hearModel(), "generateContent", textLocation()), request, 45_000);
  const reply = await response.json() as Reply;
  if (reply.promptFeedback?.blockReason) throw new Error(`Vertex AI blocked the request: ${reply.promptFeedback.blockReason}`);
  return replyText(reply).replace(/\s+/g, " ").trim();
}
