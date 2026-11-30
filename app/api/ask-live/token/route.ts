import { NextResponse } from "next/server";
import { geminiLiveToken } from "@/lib/ask/gemini";
import { askLiveEnabled, askLiveInstructions, askLiveReady } from "@/lib/ask/live";

export const dynamic = "force-dynamic";

/** Hands the browser a one-session Gemini Live token, the model and Ask's voice instructions. The API key stays here. */
export async function POST() {
  if (!askLiveEnabled()) return NextResponse.json({ error: "not-available" }, { status: 404 });
  if (!askLiveReady()) return NextResponse.json({ error: "Live voice is not connected yet." }, { status: 503 });
  try {
    const { token, model } = await geminiLiveToken();
    return NextResponse.json({ token, model, instructions: askLiveInstructions() }, { headers: { "cache-control": "no-store" } });
  } catch (error) {
    console.error("ask-live: token", error instanceof Error ? error.message : error);
    return NextResponse.json({ error: "Live voice could not start. Please try again in a moment." }, { status: 502 });
  }
}
