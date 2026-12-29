import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { prepareSteps } from "../lib/deploy/prepare-steps";

/**
 * `npm run deploy:prepare` loads the catalog for both applications. Making passage vectors is a paid call the owner
 * authorizes separately, so the usual release must never make one, and an authorized release must still pass the
 * same check afterwards.
 */
describe("deployment preparation steps", () => {
  const paid = (step: string[]) => step[1] === "kb:embed" && !step.includes("--check-only");

  it("makes no paid call in the usual release and ends at the cost gate", () => {
    const steps = prepareSteps([]);
    expect(steps).toEqual([["run", "db:migrate"], ["run", "kb:load", "--", "--no-embed"], ["run", "kb:blocks"], ["run", "kb:embed", "--", "--check-only"]]);
    expect(steps.some(paid)).toBe(false);
    expect(prepareSteps(["--embed", "index", "--Index"]).some(paid)).toBe(false);
  });

  it("indexes only when started with --index, after the catalog is loaded and before the same check", () => {
    const steps = prepareSteps(["--index"]);
    expect(steps.filter(paid)).toHaveLength(1);
    expect(steps.map(step => step.slice(1).join(" "))).toEqual(["db:migrate", "kb:load -- --no-embed", "kb:blocks", "kb:embed", "kb:embed -- --check-only"]);
    // The catalog is still loaded without vectors: the one indexing step fills only what is missing.
    expect(steps[1]).toContain("--no-embed");
  });

  it("is what the script runs, and the release command itself is unchanged", () => {
    const script = readFileSync(new URL("../scripts/deploy-prepare.ts", import.meta.url), "utf8");
    expect(script).toContain("prepareSteps(process.argv.slice(2))");
    expect(script).toContain("pg_advisory_lock(hashtext('pac-deploy-prepare'))");
    const scripts = JSON.parse(readFileSync(new URL("../package.json", import.meta.url), "utf8")).scripts as Record<string, string>;
    expect(scripts["deploy:prepare"]).toBe("node --env-file-if-exists=.env.local scripts/deploy-prepare.ts");
    expect(scripts["kb:embed"]).toBe("node --env-file-if-exists=.env.local scripts/kb/embed-missing.ts");
  });
});
