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

export const vertexSelected = () => process.env.AI_PROVIDER === "vertex";
export const vertexConfigured = () => Boolean(process.env.VERTEX_PROJECT);

export const VERTEX_MODELS = {
  // Google's stated replacement for its 2.5 models; change by setting after side-by-side review.
  answer: () => process.env.VERTEX_ASK_MODEL || "gemini-3.8-flash",
  rerank: () => process.env.VERTEX_RERANK_MODEL || "gemini-3.5-flash-lite",
  embedding: () => process.env.VERTEX_EMBEDDING_MODEL || "gemini-embedding-001",
};

function modelUrl(model: string, method: string, location: string): string {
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
    headers: { authorization: `Bearer ${await accessToken()}`, "content-type": "application/json" },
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
  const url = modelUrl(VERTEX_MODELS.embedding(), "predict", embeddingLocation());
  const one = async (text: string) => {
    const response = await call(url, {
      instances: [{ content: text.slice(0, 8_000), task_type: kind === "query" ? "RETRIEVAL_QUERY" : "RETRIEVAL_DOCUMENT" }],
      parameters: { autoTruncate: true, outputDimensionality: EMBEDDING_DIMENSIONS },
    }, 60_000);
    const reply = await response.json() as { predictions?: Array<{ embeddings?: { values?: number[] } }> };
    const values = reply.predictions?.[0]?.embeddings?.values;
    if (!values || values.length !== EMBEDDING_DIMENSIONS || values.some(v => !Number.isFinite(v))) throw new Error("Invalid Vertex embedding response.");
    return normalize(values);
  };
  const results: number[][] = new Array(texts.length);
  let next = 0;
  await Promise.all(Array.from({ length: Math.min(4, texts.length) }, async () => {
    while (next < texts.length) { const i = next++; results[i] = await one(texts[i]); }
  }));
  return results;
}

type Reply = {
  candidates?: Array<{ content?: { parts?: Array<{ text?: string; thought?: boolean }> }; finishReason?: string }>;
  promptFeedback?: { blockReason?: string };
};

const replyText = (reply: Reply) => (reply.candidates?.[0]?.content?.parts ?? []).filter(part => !part.thought).map(part => part.text ?? "").join("");
const finishReason = (reply: Reply) => reply.candidates?.[0]?.finishReason?.replace(/^FINISH_REASON_/, "");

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

export async function vertexRespond(options: { model: string; instructions: string; input: string; json?: boolean; maxOutputTokens?: number; timeoutMs?: number }): Promise<string> {
  const response = await call(modelUrl(options.model, "generateContent", textLocation()), body(options), options.timeoutMs ?? 90_000);
  const reply = await response.json() as Reply;
  if (reply.promptFeedback?.blockReason) throw new Error(`Vertex AI blocked the request: ${reply.promptFeedback.blockReason}`);
  if (finishReason(reply) !== "STOP") throw new Error(`Vertex AI reply was not completed: ${finishReason(reply) ?? "no reply"}`);
  return replyText(reply);
}

export async function vertexRespondStream(options: { model: string; instructions: string; input: string; maxOutputTokens?: number; timeoutMs?: number; onDelta: (text: string) => void }): Promise<string> {
  const response = await call(`${modelUrl(options.model, "streamGenerateContent", textLocation())}?alt=sse`, body(options), options.timeoutMs ?? 60_000);
  if (!response.body) throw new Error("Vertex AI sent no reply.");
  const decoder = new TextDecoder();
  let pending = "", text = "", finished = false;
  const handle = (line: string) => {
    if (!line.startsWith("data:")) return;
    let reply: Reply;
    try { reply = JSON.parse(line.slice(5).trim()); } catch { return; }
    if (reply.promptFeedback?.blockReason) throw new Error(`Vertex AI blocked the request: ${reply.promptFeedback.blockReason}`);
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
  return text;
}
