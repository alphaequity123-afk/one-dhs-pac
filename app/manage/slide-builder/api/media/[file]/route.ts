import { NO_STORE, ownerRequest } from "@/lib/slides/server/guard";
import { uploadLink } from "@/lib/slides/server/uploads";

/** An uploaded file, for the owner's editor: a redirect to a short-lived link in the media bucket. */
export async function GET(request: Request, { params }: { params: Promise<{ file: string }> }) {
  const stop = await ownerRequest(request);
  if (stop) return stop;
  const { file } = await params;
  const link = uploadLink(file);
  if (!link) return new Response(null, { status: 404, headers: NO_STORE });
  return new Response(null, { status: 302, headers: { ...NO_STORE, Location: link } });
}
