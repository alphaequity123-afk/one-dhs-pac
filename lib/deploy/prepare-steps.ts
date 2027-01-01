/**
 * The steps `npm run deploy:prepare` runs, in order (scripts/deploy-prepare.ts).
 *
 * The usual release makes no paid call: it loads the catalog without vectors and then stops if any passage lacks one.
 * Making the vectors is a paid, separately authorized act (docs/TECHNICAL-REQUIREMENTS.md, section 7). A release the
 * owner has authorized to index is started with `--index`: the missing vectors are made after the catalog is loaded,
 * and the same check then has to pass.
 */
export type PrepareStep = string[];

export function prepareSteps(args: readonly string[]): PrepareStep[] {
  const index = args.includes("--index");
  const limited = args.includes("--limited-156");
  if (limited && index) throw new Error("Choose either paid indexing or limited keyword coverage.");
  return [
    ["run", "db:migrate"],
    ["run", "kb:load", "--", "--no-embed"],
    ["run", "kb:blocks"],
    ...(index ? [["run", "kb:embed"]] : []),
    ["run", "kb:embed", "--", "--check-only", ...(limited ? ["--limited-156"] : [])],
  ];
}

// One approved release. The normal deploy command continues to require every vector.
export function verifyLimitedCoverage(mode: string | undefined, missing: number, unreachable: number, emptyKeywords: number) {
  if (mode !== "1" || missing !== 156 || unreachable !== 0 || emptyKeywords !== 0) {
    throw new Error("Limited release does not match approved search coverage. Check the index and staff notice.");
  }
}
