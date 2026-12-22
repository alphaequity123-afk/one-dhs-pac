import toolkit from "@/data/courses/equity-analysis-toolkit.json";
import { currentUnit } from "@/lib/unit";

// The Equity Analysis Toolkit course as it is kept in data/courses/, for "Open the Equity Analysis Toolkit course" in
// the builder. The builder is One DSD's (app/learn/course-builder/page.tsx); One DHS has neither it nor this.
export function GET() {
  if (currentUnit().id !== "dsd") return new Response("Not found", { status: 404, headers: { "Content-Type": "text/plain; charset=utf-8" } });
  return Response.json(toolkit, { headers: { "Cache-Control": "no-store" } });
}
