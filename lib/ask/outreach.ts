export function isDisabilityOutreach(question: string): boolean {
  return /\b(?:disability|DSD)\b/i.test(question) && /\boutreach\b/i.test(question);
}


/** This is the division-owned route available from One DHS. Browser drafts belong to each site. */
export const DSD_OUTREACH_GUIDE = "https://dsd-web-production-3080eb48.up.railway.app/practice/disability/outreach";
