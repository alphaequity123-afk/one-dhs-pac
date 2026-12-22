import { databaseConfigured } from "@/lib/db";
import { WORDS } from "@/lib/slides/builder-words";
import { answer, NO_STORE, ownerRequest } from "@/lib/slides/server/guard";
import { buildPackage, versionFile } from "@/lib/slides/server/packages";
import { readVersion } from "@/lib/slides/server/store";

type Context = { params: Promise<{ courseId: string; number: string; kind: string }> };

const KINDS = { "web.zip": "web", "scorm12.zip": "scorm" } as const;

/**
 * A published version's web copy (…/web.zip) or SCORM 1.2 package (…/scorm12.zip), for the owner to download. Made
 * from the version, which never changes, so the same version gives the same bytes each time.
 */
export async function GET(request: Request, { params }: Context) {
  const stop = await ownerRequest(request);
  if (stop) return stop;
  const none = new Response(null, { status: 404, headers: NO_STORE });
  if (!databaseConfigured()) return none;
  const { courseId, number, kind } = await params;
  const which = KINDS[kind as keyof typeof KINDS];
  if (!which || !/^[1-9][0-9]{0,5}$/.test(number)) return none;
  const document = await readVersion(courseId, Number(number));
  const file = document ? versionFile(document) : null;
  if (!file) return none;
  const built = await buildPackage(file, which);
  if (!built.ok) return answer({ problems: [WORDS.publish.missing(built.missing.length), ...built.missing] }, 422);
  return new Response(new Blob([built.data as Uint8Array<ArrayBuffer>]).stream(), {
    headers: {
      ...NO_STORE,
      "Content-Type": "application/zip",
      "Content-Length": String(built.data.byteLength),
      "Content-Disposition": `attachment; filename="${built.name}"`,
    },
  });
}
