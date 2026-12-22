import toolkit from "@/data/courses/equity-analysis-toolkit.json";

// The Equity Analysis Toolkit course as it is kept in data/courses/, for "Open the Equity Analysis Toolkit course" in the builder.
export function GET() {
  return Response.json(toolkit, { headers: { "Cache-Control": "no-store" } });
}
