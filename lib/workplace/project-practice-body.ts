import practice from "./project-practice.json" with { type: "json" };

export const projectPracticeContent = practice;

/** One authored body for pages, exports, citations and database publication. */
export function projectPracticeBody(tool: typeof practice.tools[number]): string {
  return [tool.purpose,
    "Original program practice. Participation is voluntary; reflection does not require entered notes or a submission.",
    "## Practice scenario", "An illustrative example created for learning.", tool.scenario,
    "## Try a practical step", ...tool.steps.map((step, i) => `${i + 1}. ${step}`),
    "## Optional reflection", ...tool.reflection,
    "## Follow through", ...tool.follow_up,
    "## Scope and limits", ...tool.limits,
    "## Sources and further reading", ...tool.sources.map(source => `[${source.title}](${source.url}). ${source.note}`),
    "## Keep learning from practice", practice.reuse_review_loop.purpose, ...practice.reuse_review_loop.steps, practice.reuse_review_loop.participation,
  ].join("\n\n");
}
