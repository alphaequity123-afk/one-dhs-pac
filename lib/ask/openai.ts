import "server-only";

const BASE = "https://api.openai.com/v1";

function key(): string {
  const k = process.env.OPENAI_API_KEY;
  if (!k) throw new Error("OPENAI_API_KEY is not set.");
  return k;
}

export function aiConfigured(): boolean {
  return Boolean(process.env.OPENAI_API_KEY);
}

export const MODELS = {
  embedding: () => process.env.EMBEDDING_MODEL || "text-embedding-3-small",
  answer: () => process.env.ASK_MODEL || "gpt-4.1",
  rerank: () => process.env.RERANK_MODEL || "gpt-4.1-mini",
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
  const result = await post<{ data: Array<{ index: number; embedding: number[] }> }>("/embeddings", { model: MODELS.embedding(), input: texts.map(t => t.slice(0, 24_000)) }, 60_000);
  return result.data.sort((a, b) => a.index - b.index).map(row => row.embedding);
}

type ResponsesReply = { output?: Array<{ type: string; content?: Array<{ type: string; text?: string }> }>; output_text?: string };

function replyText(reply: ResponsesReply): string {
  if (typeof reply.output_text === "string") return reply.output_text;
  return (reply.output ?? []).flatMap(item => item.content ?? []).filter(part => part.type === "output_text").map(part => part.text ?? "").join("");
}

export async function respond(options: { model: string; instructions: string; input: string; json?: boolean; maxOutputTokens?: number; timeoutMs?: number }): Promise<string> {
  const reply = await post<ResponsesReply>("/responses", {
    model: options.model,
    instructions: options.instructions,
    input: options.input,
    ...(options.maxOutputTokens ? { max_output_tokens: options.maxOutputTokens } : {}),
    ...(options.json ? { text: { format: { type: "json_object" } } } : {}),
  }, options.timeoutMs ?? 90_000);
  return replyText(reply);
}
