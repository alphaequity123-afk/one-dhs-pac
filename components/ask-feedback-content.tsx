import { askCitationHref, isEquityPolicyCitation, publishedEquityPolicy } from "@/lib/ask/citation-href";
import type { AskFeedback } from "@/lib/learning/applied-learning";

/** Where a saved feedback source opens. Feedback saved before sources carried their address still opens the policy page it cited. */
function feedbackSourceHref(source: AskFeedback["sources"][number]): string {
  if (!source.sourceUrl && source.policyPage && isEquityPolicyCitation(source.slug)) return `${publishedEquityPolicy}#page=${source.policyPage}`;
  return askCitationHref(source);
}

export function AskFeedbackContent({ feedback }: { feedback: AskFeedback }) {
  return <>
    <p data-private style={{ whiteSpace: "pre-wrap" }}>{feedback.text}</p>
    {feedback.sources.length ? <ol data-private aria-label="Sources for the feedback">
      {feedback.sources.map(source => {
        const href = feedbackSourceHref(source);
        return <li key={source.n} value={source.n}>{/^https?:/.test(href)
          ? <a href={href} target="_blank" rel="noopener noreferrer">{source.title} (new tab)</a>
          : <a href={href}>{source.title}</a>}</li>;
      })}
    </ol> : null}
  </>;
}
