const image = (src: string, alt: string) => ({ src, alt });

/**
 * "What Brings Us Here" (data/kb/source/authored-courses/what-brings-us-here.json): the photographs made for that
 * story, each on the lesson it illustrates. Lessons 9 and 12 have no picture of their own and keep the text header.
 */
const WBUH = "/images/courses/what-brings-us-here";
const WHAT_BRINGS_US_HERE: Record<string, { src: string; alt: string }> = {
  "/courses/what-brings-us-here": image(`${WBUH}/cover.webp`, "Pat, a young Latina wheelchair user in a burgundy sweater, points out a route to Jo and Lee at the library."),
  "/courses/what-brings-us-here/wbuh-01": image(`${WBUH}/lesson-01.webp`, "A group of colleagues, including a wheelchair user, works through a proposal together."),
  "/courses/what-brings-us-here/wbuh-02": image(`${WBUH}/lesson-02.webp`, "Pat points to the corner on the neighborhood map as Jo and Lee listen."),
  "/courses/what-brings-us-here/wbuh-03": image(`${WBUH}/lesson-03.webp`, "Pat talks with Jo privately about the afternoon routine she wants to keep."),
  "/courses/what-brings-us-here/wbuh-04": image(`${WBUH}/lesson-04.webp`, "Three colleagues review written information around a table."),
  "/courses/what-brings-us-here/wbuh-05": image(`${WBUH}/lesson-05.webp`, "Two people pause in conversation by the door, one holding a coat."),
  "/courses/what-brings-us-here/wbuh-06": image(`${WBUH}/lesson-06.webp`, "A gathering space glows through the windows on a winter evening."),
  "/courses/what-brings-us-here/wbuh-07": image(`${WBUH}/lesson-07.webp`, "Pat checks whether she can reach the recorder on a lower shelf as Jo and Lee watch."),
  "/courses/what-brings-us-here/wbuh-08": image(`${WBUH}/lesson-08.webp`, "A portable recorder and handwritten notes sit together on a table."),
  "/courses/what-brings-us-here/wbuh-10": image(`${WBUH}/lesson-10.webp`, "A woman selects a symbol on her communication device during a phone conversation."),
  "/courses/what-brings-us-here/wbuh-11": image(`${WBUH}/lesson-11.webp`, "Headphones beside a fictional vintage photograph of the corner building in the interview."),
};

/** Approved replacement images follow the original module identity, including its imported reading sections. */
export function resourceImage(legacyHref: string | null) {
  if (legacyHref === "/learn/water-we-swim-in/module-1") return {
    src: "/images/water/01.webp",
    alt: "Four colleagues of different backgrounds listen and talk around a meeting table in a daylight-filled office.",
  };
  if (legacyHref === "/learn/water-we-swim-in/module-2") return {
    src: "/images/water/02.webp",
    alt: "Three coworkers of different backgrounds share a thoughtful conversation beside a desk inside an office.",
  };
  if (legacyHref && Object.hasOwn(WHAT_BRINGS_US_HERE, legacyHref)) return WHAT_BRINGS_US_HERE[legacyHref];
  return null;
}
