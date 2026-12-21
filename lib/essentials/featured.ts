/**
 * Featured this week (owner, 2026-12-21): one card on the landing page that draws attention to a single thing worth
 * trying, such as an e-learning course. It changes once a week, on its own, and never on a timer: a card that moves
 * by itself is easy to miss and hard to use with a screen reader. One card rather than a row, so the page keeps a
 * single focal point.
 *
 * To change what is featured, edit the list. Every entry needs a page that exists on the site it is shown on and a
 * photorealistic picture with alt text that describes it.
 */
export type Featured = { kicker: string; title: string; text: string; href: string; action: string; image: string; alt: string };

const COURSE: Record<"dsd" | "dhs", Featured> = {
  dsd: {
    kicker: "Try this e-learning course",
    title: "Equity in Practice",
    text: "Connect the DHS Equity Policy and the Equity Analysis Toolkit to the decisions the division makes every week. About 90 minutes, in short lessons you can take one at a time.",
    href: "/learn/equity-in-practice/course",
    action: "Start the course",
    image: "/images/home/research.upscaled-4k.webp",
    alt: "Colleagues arrange sticky notes on a table during a planning session, with the State Capitol dome visible through the window.",
  },
  dhs: {
    kicker: "Try this e-learning course",
    title: "The Equity Analysis Toolkit",
    text: "Bring equity into everyday decisions: use evidence and people’s experiences to make choices that improve access.",
    href: "/courses/dhs-equity-analysis-toolkit",
    action: "Start the course",
    image: "/images/home/research.upscaled-4k.webp",
    alt: "Colleagues arrange sticky notes on a table during a planning session, with the State Capitol dome visible through the window.",
  },
};

const SHARED: Featured[] = [
  {
    kicker: "Try this course",
    title: "Person-centered practices in Minnesota",
    text: "Begin with the person’s goals. Learn to support informed choices and connect plans with the life the person wants.",
    href: "/r/dc-s21-person-centered-practices-in-minnesota",
    action: "Open the course",
    image: "/images/home/featured-course-disability-rights.4k.webp",
    alt: "A woman using a wheelchair shapes clay at a pottery wheel, smiling with two classmates in a sunlit community studio.",
  },
  {
    kicker: "Try this leadership module",
    title: "Listen for what your process misses",
    text: "Use listening to change a decision, not only to acknowledge a concern. Read or listen to the teaching, then practice the decision.",
    href: "/learn/leadership/development/listen-and-adapt",
    action: "Open the module",
    image: "/images/leadership-development/leadership-working-session.upscaled-4k.webp",
    alt: "Four colleagues gather at a desk; one points to the screen while another holds a printed page.",
  },
  {
    kicker: "Try this lesson",
    title: "When the same rule works differently",
    text: "Examine the purpose, the limits and the effects of a requirement that looks neutral, through a case you can work through.",
    href: "/learn/racism-and-antiracism/neutral-rules",
    action: "Open the lesson",
    image: "/images/home/learn.upscaled-4k.webp",
    alt: "Five colleagues talk around a conference table with papers and coffee mugs; one holds a white cane.",
  },
];

export function featuredItems(unit: "dsd" | "dhs"): Featured[] {
  return [COURSE[unit], ...SHARED];
}

/** Weeks since Monday 2026-01-05, in Minnesota time, so the card changes at the start of each work week. */
export function weekNumber(now = new Date()): number {
  const local = new Date(now.toLocaleString("en-US", { timeZone: "America/Chicago" }));
  const start = Date.UTC(2026, 0, 5);
  const today = Date.UTC(local.getFullYear(), local.getMonth(), local.getDate());
  return Math.floor((today - start) / (7 * 86_400_000));
}

export function featuredThisWeek(unit: "dsd" | "dhs", now = new Date()): Featured {
  const items = featuredItems(unit);
  const week = weekNumber(now);
  return items[((week % items.length) + items.length) % items.length];
}
