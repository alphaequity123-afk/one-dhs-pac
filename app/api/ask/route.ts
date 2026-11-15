import { NextResponse } from "next/server";
import { z } from "zod";
import { ask } from "@/lib/ask/ask";
import { databaseConfigured } from "@/lib/db";

export const maxDuration = 120;

const Body = z.object({
  question: z.string().trim().min(2).max(2000),
  history: z.array(z.object({ question: z.string().max(2000), answer: z.string().max(12000) })).max(3).default([]),
});

export async function POST(request: Request) {
  if (!databaseConfigured()) return NextResponse.json({ error: "Ask is temporarily unavailable. Please try again later or browse the Library." }, { status: 503 });
  const parsed = Body.safeParse(await request.json().catch(() => null));
  if (!parsed.success) return NextResponse.json({ error: "Enter a question of 2 to 2,000 characters." }, { status: 400 });
  try {
    const result = await ask(parsed.data.question, parsed.data.history);
    return NextResponse.json({ answer: result.answer, citations: result.citations, outcome: result.outcome });
  } catch (error) {
    console.error("ask failed", error);
    return NextResponse.json({ error: "Ask could not answer just now. Please try again." }, { status: 502 });
  }
}
