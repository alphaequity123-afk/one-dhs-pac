import "server-only";
import { GEMINI_MODELS, geminiConfigured, geminiEmbed, geminiIndexReady, geminiRespond, geminiRespondStream } from "./gemini";

const BASE = "https://api.openai.com/v1";

/**
 * One setting moves all of Ask to one company: AI_PROVIDER=openai (default) or AI_PROVIDER=gemini. In Gemini mode
 * no OpenAI call is made at all: answers, reranking, search and voice all use Gemini. Search uses meaning-based
 * matching only once the knowledge base has a Gemini index (GEMINI_INDEX_READY=true); until then it uses keywords.
 */
export function askProvider(): "openai" | "gemini" {
  const choice = process.env.AI_PROVIDER || process.env.ASK_PROVIDER;
  return choice === "gemini" && geminiConfigured() ? "gemini" : "openai";
}

/** Whether a question can be matched by meaning against the stored index with the current company's embeddings. */
export function semanticSearchConfigured(): boolean {
  return askProvider() === "gemini" ? geminiIndexReady() : Boolean(process.env.OPENAI_API_KEY);
}

function key(): string {
  const k = process.env.OPENAI_API_KEY;
  if (!k) throw new Error("OPENAI_API_KEY is not set.");
  return k;
}

export function aiConfigured(): boolean {
  return askProvider() === "gemini" ? geminiConfigured() : Boolean(process.env.OPENAI_API_KEY);
}

export const MODELS = {
  embedding: () => process.env.EMBEDDING_MODEL || "text-embedding-3-small",
  // The same current model the One DSD program uses; it reads about 1,050,000 tokens in one request.
  answer: () => askProvider() === "gemini" ? GEMINI_MODELS.answer() : process.env.ASK_MODEL || "gpt-5.6-sol",
  rerank: () => askProvider() === "gemini" ? GEMINI_MODELS.rerank() : process.env.RERANK_MODEL || "gpt-4.1-mini",
};

async function post<T>(path: string, body: unknown, timeoutMs: number): Promise<T> {
  const response = await fetch(`${BASE}${path}`, {
    method: "POST",
    headers: { authorization: `Bearer ${key()}`, "content-type": "application/json" },
    body: JSON.stringify(body),
    signal: AbortSignal.timeout(timeoutMs),
  });
  if (!response.ok) {
    const detail = (await response.text()).slice(0, 300);
    throw new Error(`OpenAI ${path} failed with ${response.status}: ${detail}`);
  }
  return response.json() as Promise<T>;
}

export async function embed(texts: string[]): Promise<number[][]> {
  if (!texts.length) return [];
  if (askProvider() === "gemini") {
    // Never write or compare Gemini vectors against an index built by another company.
    if (!geminiIndexReady()) throw new Error("The knowledge base has no Gemini index yet; keyword search only.");
    return geminiEmbed(texts);
  }
  const result = await post<{ data: Array<{ index: number; embedding: number[] }> }>("/embeddings", { model: MODELS.embedding(), input: texts.map(t => t.slice(0, 24_000)) }, 60_000);
  return result.data.sort((a, b) => a.index - b.index).map(row => row.embedding);
}

type ResponsesReply = { status?: string; output?: Array<{ type: string; content?: Array<{ type: string; text?: string }> }>; output_text?: string };

function replyText(reply: ResponsesReply): string {
  if (typeof reply.output_text === "string") return reply.output_text;
  return (reply.output ?? []).flatMap(item => item.content ?? []).filter(part => part.type === "output_text").map(part => part.text ?? "").join("");
}

export async function respond(options: { model: string; instructions: string; input: string; json?: boolean; maxOutputTokens?: number; timeoutMs?: number }): Promise<string> {
  if (askProvider() === "gemini") return geminiRespond(options);
  const reply = await post<ResponsesReply>("/responses", {
    model: options.model,
    instructions: options.instructions,
    input: options.input,
    ...(options.maxOutputTokens ? { max_output_tokens: options.maxOutputTokens } : {}),
    ...(options.json ? { text: { format: { type: "json_object" } } } : {}),
  }, options.timeoutMs ?? 90_000);
  if (reply.status && reply.status !== "completed") throw new Error(`OpenAI response was not completed: ${reply.status}`);
  return replyText(reply);
}

/**
 * Write a reply and hand over the words as they arrive, so the page can show the answer while it is written.
 * `onStart` fires once, before the first words, each time an attempt begins producing text.
 */
export async function respondStream(options: { model: string; instructions: string; input: string; maxOutputTokens?: number; timeoutMs?: number; onDelta: (text: string) => void }): Promise<string> {
  if (askProvider() === "gemini") return geminiRespondStream(options);
  const response = await fetch(`${BASE}/responses`, {
    method: "POST",
    headers: { authorization: `Bearer ${key()}`, "content-type": "application/json" },
    body: JSON.stringify({ model: options.model, instructions: options.instructions, input: options.input, stream: true, store: false, ...(options.maxOutputTokens ? { max_output_tokens: options.maxOutputTokens } : {}) }),
    signal: AbortSignal.timeout(options.timeoutMs ?? 60_000),
  });
  if (!response.ok || !response.body) throw new Error(`OpenAI /responses failed with ${response.status}: ${(await response.text()).slice(0, 300)}`);
  const decoder = new TextDecoder();
  let pending = "", text = "", finished = false;
  const handle = (line: string) => {
    if (!line.startsWith("data:")) return;
    const payload = line.slice(5).trim();
    if (!payload || payload === "[DONE]") return;
    let event: { type?: string; delta?: string; message?: string; code?: string; response?: { status?: string; error?: { message?: string } | null } };
    try { event = JSON.parse(payload); } catch { return; }
    if (event.type === "response.output_text.delta" && typeof event.delta === "string") { text += event.delta; options.onDelta(event.delta); }
    else if (event.type === "response.completed") {
      if (event.response?.status && event.response.status !== "completed") throw new Error("OpenAI response was not completed");
      finished = true;
    }
    else if (event.type === "response.incomplete") throw new Error("OpenAI response exceeded its output budget");
    else if (event.type === "response.failed" || event.type === "error") throw new Error(`OpenAI stream failed: ${event.response?.error?.message ?? event.message ?? event.code ?? "unknown"}`);
  };
  for await (const chunk of response.body as unknown as AsyncIterable<Uint8Array>) {
    pending += decoder.decode(chunk, { stream: true });
    let at: number;
    while ((at = pending.indexOf("\n")) >= 0) { handle(pending.slice(0, at).replace(/\r$/, "")); pending = pending.slice(at + 1); }
  }
  if (pending.trim()) handle(pending.trim());
  if (!finished) throw new Error("OpenAI stream ended before completion");
  return text;
}
