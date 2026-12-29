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
  return [
    ["run", "db:migrate"],
    ["run", "kb:load", "--", "--no-embed"],
    ["run", "kb:blocks"],
    ...(index ? [["run", "kb:embed"]] : []),
    ["run", "kb:embed", "--", "--check-only"],
  ];
}
