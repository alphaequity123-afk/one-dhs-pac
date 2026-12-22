import { databaseConfigured } from "@/lib/db";
import { bucketConfig, presignGet } from "@/lib/media/bucket";
import { BUCKET_PREFIX, BUCKET_SRC } from "@/lib/slides/media-files";
import { servedName } from "@/lib/slides/server/served";
import { versionFile } from "@/lib/slides/server/packages";
import { shownBySlug } from "@/lib/slides/server/store";
import { unitId } from "@/lib/unit";

/**
 * A picture, recording or file of a course shown on One DSD (app/learn/course/[slug]/route.ts): a redirect to a
 * short-lived link in the media bucket, or to the site's own file. Only files of the shown version are answered.
 */
export const dynamic = "force-dynamic";

const NO_STORE = { "Cache-Control": "no-store", "X-Robots-Tag": "noindex, nofollow" };
const notFound = () => new Response(null, { status: 404, headers: NO_STORE });

export async function GET(_request: Request, { params }: { params: Promise<{ slug: string; file: string }> }) {
  if (unitId() !== "dsd" || !databaseConfigured()) return notFound();
  const { slug, file } = await params;
  if (!/^[a-z0-9-]{3,60}$/.test(slug) || !/^[a-z][a-z0-9]{7,15}(?:\.[a-z0-9]{1,5})?$/.test(file)) return notFound();
  const shown = await shownBySlug(slug);
  const course = shown ? versionFile(shown.document)?.course : null;
  const item = course?.media.find(entry => entry.src && servedName(entry) === file);
  if (!item?.src) return notFound();
  const bucket = BUCKET_SRC.exec(item.src);
  if (bucket) {
    const config = bucketConfig(process.env);
    if (!config) return notFound();
    return new Response(null, { status: 302, headers: { ...NO_STORE, Location: presignGet(config, `${BUCKET_PREFIX}${bucket[1]}.${bucket[2]}`, 600) } });
  }
  return new Response(null, { status: 302, headers: { ...NO_STORE, Location: item.src } });
}
