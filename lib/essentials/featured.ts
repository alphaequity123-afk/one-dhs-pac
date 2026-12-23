/**
 * The landing page's cards (owner, 2026-12-21): one card for each section of the application, each showing that
 * section's pick for the week, so staff and leaders alike can see that every part of the program is there for them
 * and no one section becomes the whole program. Each card names its section and, in one plain line, who it helps.
 *
 * The picks change once a week, on Monday in Minnesota, and never on a timer: a card that moves by itself is easy to
 * miss and hard to use with a screen reader. Order (owner, 2026-12-21): what the application is for comes first, so the
 * top row is Leadership, Amplify Equity (what we celebrate), Communities and the Equity Analysis Toolkit, so growth and
 * celebration sit beside the practical work and nothing important is buried. The week of 2026-12-21 shows the first pick of every section.
 *
 * To change a pick, edit the list. Every pick needs a page that exists on the site it is shown on. `image` is either a
 * picture from public/essentials (a key such as "plan", shown as decoration beside the words) or a path under /images,
 * which then needs alt text that describes it. A pick may carry its own picture only if no section uses it.
 */
import { WORK_NAME } from "../menu.ts";
import { paths } from "./content.ts";

export type Unit = "dsd" | "dhs";
export type Pick = {
  title: string;
  short: string;
  href: string;
  image?: string;
  alt?: string;
};
/** Each section has its own picture, so no two cards on the page look alike whichever picks are showing. */
export type Section = {
  name: string;
  who: string;
  image: string;
  picks: Pick[];
};

const course = (unit: Unit): Pick =>
  unit === "dsd"
    ? {
        title: "Equity in Practice",
        short:
          "An e-learning course on using the Equity Policy and Toolkit in everyday decisions.",
        href: "/learn/equity-in-practice/course",
      }
    : {
        title: "Equity Analysis Toolkit: the e-learning course",
        short:
          "An e-learning course on using evidence and people’s experiences in decisions.",
        href: "/courses/dhs-equity-analysis-toolkit",
      };

export function sections(unit: Unit): Section[] {
  return [
    {
      name: "Leadership",
      who: "For anyone who leads a team, a meeting or a project",
      image: "lead",
      picks: [
        {
          title: "Find your leadership style",
          short:
            "Sixteen ways of leading, and how each one shapes the people you lead.",
          href: paths.leadership + "?full=1#find-a-style",
        },
        {
          title: "Lead a 20-minute team conversation",
          short: "Ready-made discussion kits for your next team meeting.",
          href: "/learn/leadership/team-kits",
        },
        {
          title: "Listen for what your process misses",
          short:
            "Use listening to change a decision, not only to acknowledge it.",
          href: "/learn/leadership/development/listen-and-adapt",
        },
      ],
    },
    unit === "dsd"
      ? {
          name: "Amplify Equity",
          who: "For everyone who makes DSD a better place to work",
          image: "group",
          picks: [
            {
              title: "Share a win from your team",
              short: "Read stories from across the division, and add your own.",
              href: paths.inside,
            },
            {
              title: "Culture Calendar",
              short:
                "Celebrate the cultures and observances of the people we work with and serve.",
              href: "/calendar",
            },
            {
              title: "Gatherings and mentoring",
              short: "Join a gathering, or find a mentor and grow together.",
              href: paths.amplify,
            },
          ],
        }
      : {
          name: "Celebrate",
          who: "For everyone who makes DHS a better place to work",
          image: "group",
          picks: [
            {
              title: "Culture Calendar",
              short:
                "Celebrate the cultures and observances of the people we work with and serve.",
              href: "/calendar",
            },
            {
              title: "Amplify Equity",
              short: "See how one division shares wins, gathers and mentors.",
              href: paths.amplify,
            },
          ],
        },
    {
      name: "Communities",
      who: "For anyone who serves Minnesotans",
      image: "community",
      picks: [
        {
          title: "Meet the community briefs",
          short:
            "Learn about Minnesota’s communities, and find a better question to bring to your work.",
          href: paths.communities + "#welcome",
        },
      ],
    },
    {
      name: WORK_NAME,
      who: "For your next decision at work",
      image: "plan",
      picks: [
        {
          title: "Equity Analysis Toolkit",
          short: "Check who a decision affects, and how, before you make it.",
          href: "/learn/equity-toolkit",
        },
        {
          title: "Write a notice people can use",
          short: "Practice plain language on a real service notice.",
          href: "/practice/plain-language",
        },
      ],
    },
    {
      name: "Learn",
      who: "For staff in every role",
      image: "learn",
      picks: [
        course(unit),
        {
          title: "Person-centered practices in Minnesota",
          short: "Begin with the person’s goals and support informed choice.",
          href: "/r/dc-s21-person-centered-practices-in-minnesota",
          image: "/images/home/featured-course-disability-rights.4k.webp",
          alt: "A woman using a wheelchair shapes clay at a pottery wheel, smiling with two classmates in a sunlit community studio.",
        },
        {
          title: "When the same rule works differently",
          short: "Examine a requirement that looks neutral, through a case.",
          href: "/learn/racism-and-antiracism/neutral-rules",
        },
      ],
    },
    {
      name: "Workplace",
      who: "For every member of a team, whatever the role",
      image: "listen",
      picks: [
        {
          title: "Make it safe to speak up",
          short:
            "What psychological safety looks like, and what each of us can do.",
          href: "/trainings/psychological-safety",
        },
        {
          title: "The water we swim in",
          short: "Notice the everyday habits that shape who takes part.",
          href: "/one-dsd/workplace/water-we-swim-in",
        },
        {
          title: "Team learning",
          short: "Use a shared activity to explore how your team works.",
          href: "/one-dsd/team",
        },
      ],
    },
    {
      name: "Practice",
      who: "For staff and leaders, alone or with your team",
      image: "meeting",
      picks: [
        {
          title: "Try a decision",
          short: "See how each choice affects the people involved.",
          href: paths.practice,
        },
        {
          title: "Practice guides for disability services",
          short: "Work through decisions you meet in disability services.",
          href: "/practice/disability",
        },
      ],
    },
    // One DSD ends with its starting point; One DHS with its directory of administrations and offices.
    unit === "dsd"
      ? {
          name: "Begin with equity",
          who: "For everyone, and the place to start",
          image: "research",
          picks: [
            {
              title: "Five values for everyday decisions",
              short:
                "See how the values guide the work, with examples you will recognize.",
              href: paths.start,
            },
          ],
        }
      : {
          name: "Across DHS",
          who: "For finding the right office or partner",
          image: "board",
          picks: [
            {
              title: "Find an office or division",
              short: "See what each part of DHS does and where to turn.",
              href: paths.areas,
            },
            {
              title: "DHS news and providers",
              short: "Find updates and provider information.",
              href: "/dhs-updates",
            },
          ],
        },
  ];
}

/** Weeks since Monday 2026-01-05, in Minnesota time, so picks change at the start of each work week. */
export function weekNumber(now = new Date()): number {
  const local = new Date(
    now.toLocaleString("en-US", { timeZone: "America/Chicago" }),
  );
  const start = Date.UTC(2026, 0, 5);
  const today = Date.UTC(
    local.getFullYear(),
    local.getMonth(),
    local.getDate(),
  );
  return Math.floor((today - start) / (7 * 86_400_000));
}

const FIRST_WEEK = weekNumber(new Date("2026-12-21T18:00:00Z"));
// Before that Monday every section shows its first pick, so the page the owner approved is the page people see first.

/** This week's pick in each section. */
export function picksThisWeek(
  unit: Unit,
  now = new Date(),
): Array<Section & { pick: Pick }> {
  const offset = Math.max(0, weekNumber(now) - FIRST_WEEK);
  return sections(unit).map((section) => {
    const n = section.picks.length;
    return { ...section, pick: section.picks[((offset % n) + n) % n] };
  });
}
