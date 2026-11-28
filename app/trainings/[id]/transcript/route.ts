import { trainingById, versionFor } from "@/lib/trainings/catalog";
import { transcript } from "@/lib/trainings/media";

/** The full transcript of a training for one version, as plain text to read, print or keep. */
export async function GET(request: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const t = trainingById(id);
  if (!t) return new Response("Not found", { status: 404 });
  // An unknown version reads as all staff. The file name uses the version actually served, never the raw query
  // value, which could hold characters a header cannot carry.
  const version = versionFor(t, null, new URL(request.url).searchParams.get("version") ?? "all-staff")?.version ?? "all-staff";
  return new Response(transcript(t, version), { headers: { "content-type": "text/plain; charset=utf-8", "content-disposition": `inline; filename="${t.id}-${version}-transcript.txt"` } });
}
