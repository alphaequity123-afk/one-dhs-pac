import { operationsHref } from "../olmstead/href.ts";
import { DHS_EQUITY_POLICY_SLUG, DHS_EQUITY_POLICY_URL } from "./policy-evidence";
import { applicationHref } from "./application-evidence";
import { sitePageHref } from "./site-page-addresses";
import { isWageSource } from "./wage-reporting";

export const publishedEquityPolicy = DHS_EQUITY_POLICY_URL;
/** Public sources open at the publisher, including the pinned reporting statute. */
export const isWebCitation = (citation: { slug: string; sourceUrl?: string | null }) =>
  isWageSource(citation) ||
  (/^web-\d+$/.test(citation.slug) && /^https?:\/\//.test(citation.sourceUrl ?? ""));
/** Published research found for this answer: it opens at its DOI, or at its OpenAlex record when it has none. */
export const isResearchCitation = (citation: { slug: string; sourceUrl?: string | null }) => /^research-\d+$/.test(citation.slug) && /^https:\/\/(?:doi\.org\/10\.|openalex\.org\/W\d)/.test(citation.sourceUrl ?? "");
export const isEquityPolicyCitation = (slug: string) => slug === DHS_EQUITY_POLICY_SLUG;

/** The database summary can predate the current policy reading. Link staff to the published document. */
export function askCitationHref(citation: { slug: string; sourceUrl?: string | null }): string {
  const ops = operationsHref(citation.slug);
  if (ops) return ops;
  // The framework is a page of this application, not a library resource.
  if (citation.slug === "site-understanding-into-action") return "/understanding-into-action";
  // The application's own facts open the page about taking part (lib/ask/application-evidence.ts).
  // So do the application's own pages Ask reads as sources (lib/ask/site-pages.ts).
  const application = applicationHref(citation.slug) ?? sitePageHref(citation.slug);
  if (application) return application;
  // A web source found for this answer opens the page it came from.
  if (isWebCitation(citation) || isResearchCitation(citation)) return citation.sourceUrl!;
  if (!isEquityPolicyCitation(citation.slug)) return `/r/${citation.slug}`;
  const addressedPage = citation.sourceUrl?.slice(publishedEquityPolicy.length);
  if (citation.sourceUrl?.startsWith(publishedEquityPolicy) && /^#page=[1-9][0-9]*$/.test(addressedPage ?? "")) {
    return citation.sourceUrl;
  }
  return publishedEquityPolicy;
}
