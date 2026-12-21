import data from "@/data/amplify/guides.json";

/**
 * Three Amplify Equity pages (Ideas into practice, For co-leads, Room to recharge), moved from the original One DSD
 * application at step 11 of docs/ONE-CODEBASE-PLAN.md. The wording is what the original served on 2026-12-21
 * (components/amplify-page.tsx, lib/content/amplify*.ts and components/multimedia/engagement-worked-examples.tsx there).
 */
export type AmplifyLink = { label: string; href: string };
export type AmplifySection = { title: string; body: string | string[] };
export type AmplifyExample = {
  /** The example follows this section (zero-based). */
  after: number;
  title: string;
  intro: string;
  columns?: [string, string];
  rows?: [string, string][];
  dialogue?: [string, string][];
  prompt: string;
};
export type AmplifyGuide = { id: AmplifyGuideId; metaTitle: string; title: string; intro: string; sections: AmplifySection[]; example: AmplifyExample; tool?: "idea"; explore?: AmplifyLink[] };
export const AMPLIFY_GUIDE_IDS = ["ideas", "co-leads", "well-being"] as const;
export type AmplifyGuideId = (typeof AMPLIFY_GUIDE_IDS)[number];

type GuideData = { nav: AmplifyLink[]; companionsTitle: string; companions: AmplifyLink[]; pages: AmplifyGuide[] };
const guides = data as GuideData;

export const AMPLIFY_NAV: readonly AmplifyLink[] = guides.nav;
export const AMPLIFY_COMPANIONS = { title: guides.companionsTitle, links: guides.companions as readonly AmplifyLink[] };

export function amplifyGuide(id: AmplifyGuideId): AmplifyGuide {
  const guide = guides.pages.find(page => page.id === id);
  if (!guide) throw new Error(`No Amplify page ${id}`);
  return guide;
}

/** The brief "Shape an idea" makes from what the person wrote (the original's wording). */
export function ideaBrief(noticing: string, benefit: string, considered: string): string {
  return `An idea to explore\n\nWhat I am noticing\n${noticing.trim()}\n\nWho could benefit and why it matters\n${benefit.trim()}\n\nWhat I would like considered\n${considered.trim() || "I would welcome help exploring possible approaches."}\n\nFor our conversation\nWho is best placed to consider this?\nWhat may be shared, and with whom?\nHow will a response come back to us?\nWhat involvement, if any, would I like?`;
}
