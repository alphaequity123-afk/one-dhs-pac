import { readFile } from "node:fs/promises";
import { join } from "node:path";
import { previewDocument } from "@/lib/courses/builder/preview";
import { currentUnit } from "@/lib/unit";

// The course builder's preview: the application's course player with the course being written (lib/courses/builder/preview.ts).
export const dynamic = "force-dynamic";

export async function GET() {
  // The builder is One DSD's (app/learn/course-builder/page.tsx); One DHS has neither it nor its preview.
  if (currentUnit().id !== "dsd") return new Response("Not found", { status: 404, headers: { "Content-Type": "text/plain; charset=utf-8" } });
  const page = await readFile(join(process.cwd(), "public/equity-toolkit-player/index.html"), "utf8");
  return new Response(previewDocument(page), {
    headers: {
      "Content-Type": "text/html; charset=utf-8",
      "Cache-Control": "no-store",
      "Referrer-Policy": "no-referrer",
      // As on the player's own page (app/learn/equity-toolkit/route.ts): its controls are attached by inline scripts.
      // blob: is the builder page's own addresses for the photographs and recordings an author added (builder.tsx).
      "Content-Security-Policy": "default-src 'self'; script-src 'self' 'unsafe-inline'; img-src 'self' data: blob:; media-src 'self' blob:; style-src 'self' 'unsafe-inline'; object-src 'none'; base-uri 'none'; form-action 'self'; frame-ancestors 'self'",
    },
  });
}
