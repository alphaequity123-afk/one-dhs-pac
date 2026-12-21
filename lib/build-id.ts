/**
 * Which build is answering: the Cloud Run revision, the Railway commit, or the commit recorded when the
 * application was built (next.config.ts). Shown in Ask's timings and the index-health check so a receipt
 * can be matched to a deployment. It identifies software only.
 */
export function buildId(): string {
  const value = process.env.K_REVISION || process.env.RAILWAY_GIT_COMMIT_SHA || process.env.PAC_BUILD_SHA || "unknown";
  return value.replace(/[^A-Za-z0-9._-]/g, "").slice(0, 80) || "unknown";
}
