import { expect, it, describe } from "vitest";
import { withoutSourceDate, withoutSourceDates, withoutSourceDatesInFile } from "@/lib/source-dates";

// Owner rule, January 1, 2027: a page never shows the date of a source.
describe("dates of sources are removed", () => {
  it.each([
    ["Individually identifiable records are private. Effective: 2023-08-01. Last updated: 2025-06-03. Source: Disability Services", "Individually identifiable records are private. Effective: 2023-08-01. Source: Disability Services"],
    ["worked out among the groups who claim it (MNopedia, last modified Jan. 14, 2026). Rodolfo", "worked out among the groups who claim it (MNopedia). Rodolfo"],
    ["by Sahan Journal's count ([Sahan Journal, Jan. 2024](https://sahanjournal.com/education/))", "by Sahan Journal's count ([Sahan Journal](https://sahanjournal.com/education/))"],
    ["(Academia In Lak'ech; Sahan Journal, July 17, 2026). The", "(Academia In Lak'ech; Sahan Journal). The"],
    ["restaurant (Mpls With Love, updated October 2026; Discover the Cities, June 2025).", "restaurant (Mpls With Love; Discover the Cities)."],
    ["Manual page (reviewed November 22, 2024) describes the service", "Manual page describes the service"],
    ["employment exploration services (page posted June 27, 2018; page updated February 5, 2021)", "employment exploration services"],
    ["Lead Agency Review frequently asked questions (updated August 1, 2026) (policy summary)", "Lead Agency Review frequently asked questions (policy summary)"],
    ["Its leadership page, checked in October 2026, lists John", "Its leadership page lists John"],
    ["The State Department FAQ checked on November 16, 2026, lists a deadline", "The State Department FAQ lists a deadline"],
    ["Current HHS regulation checked November 16, 2026. Read with", "Current HHS regulation. Read with"],
    ["Equity Analysis Toolkit, accessed September 8, 2026, https://mn.gov/oeoa", "Equity Analysis Toolkit, https://mn.gov/oeoa"],
    ["“Our Approach.” Accessed September 8, 2026. https://www.racialequityalliance.org", "“Our Approach.” https://www.racialequityalliance.org"],
    ["This report from the Minnesota Olmstead Subcabinet, dated November 27, 2023 and accepted January 17, 2024, reports progress", "This report from the Minnesota Olmstead Subcabinet reports progress"],
    ["rather than at random, in a report dated February 2014. It reported", "rather than at random, in a report. It reported"],
    ["Union officials said so (WNYC Studios and The Atlantic, Feb. 17, 2022).", "Union officials said so (WNYC Studios and The Atlantic)."],
    ["at 12,000 in 2015 (Sahtu Press, 2015). A 2020", "at 12,000 in 2015 (Sahtu Press). A 2020"],
    ["Ames, D. R., and Flynn, F. J. (2007). What breaks a leader", "Ames, D. R., and Flynn, F. J. What breaks a leader"],
    ["Sahan Journal (Nov. 11, 2025) describes the community as concentrated there.", "Sahan Journal describes the community as concentrated there."],
    ["The Star Tribune (July 31, 2025) places Chinese among the languages.", "The Star Tribune places Chinese among the languages."],
    ["the DHS language block published 09/01/17 gives notice in 15 languages", "the DHS language block gives notice in 15 languages"],
    ["the current DHS language block, published 09/01/17, covers 15 languages", "the current DHS language block covers 15 languages"],
    ["self-determination” (MPR News, July 28 and July 16, 2026). In November", "self-determination” (MPR News). In November"],
    ["Violence, fear and barriers\nAmerican College, OTs improve mobility in aging workers (December 18, 2025)\nNational AgrAbility Project", "Violence, fear and barriers\nAmerican College, OTs improve mobility in aging workers\nNational AgrAbility Project"],
    ["Policy Manual now available (August 27, 2024) (policy summary)", "Policy Manual now available (policy summary)"],
    ["Waivers and Individualized Budgets (DHS-7841B, January 2021)", "Waivers and Individualized Budgets (DHS-7841B)"],
    ["As of Oct. 31, 2026, no 2026 schedule had been posted by the parish.", "No 2026 schedule had been posted by the parish."],
    ["As reviewed on November 16, 2026, the office describes its services.", "The office describes its services."],
    ["He leads the chamber, which we checked in October 2026.", "He leads the chamber."],
    ["As of October 31, 2026, its Diwali page still described the 2025 event.", "Its Diwali page still described the 2025 event."],
    ["had been posted by the parishes checked as of Oct. 31, 2026. No", "had been posted by the parishes checked. No"],
    ["A restaurant directory updated in August 2026 lists daily hours.", "A restaurant directory lists daily hours."],
    ["Its website did not load when checked on November 5, 2026. Status: open.", "Its website did not load when checked. Status: open."],
    ["Arizona House District 29 (roster checked Oct. 7, 2026)", "Arizona House District 29"],
    ["([MNopedia, \\\"Minnesotanos,\\\" last modified Jan. 14, 2026](https://a.org))", "([MNopedia, \\\"Minnesotanos\\\"](https://a.org))"],
    ["Kim and Van Dyne (2012). Applied Psychology", "Kim and Van Dyne. Applied Psychology"],
    ["Home-delivered meals (page posted October 1, 2003; page reviewed and updated October 3, 2024)", "Home-delivered meals"],
    ["Donald P. Moynihan\nFirst published 2019 · Russell Sage Foundation · 360 pages", "Donald P. Moynihan\nRussell Sage Foundation · 360 pages"],
    ["worker performance. Published 2015. Sample sizes are not", "worker performance. Sample sizes are not"],
    ["2003 to 2006. Published 2009 in a public administration journal", "2003 to 2006. Published in a public administration journal"],
  ])("%s", (text, expected) => expect(withoutSourceDates(text)).toBe(expected));

  it.each([
    ["MNopedia, last modified April 16, 2025", "MNopedia"],
    ["WCCO, May 9, 2025", "WCCO"],
    ["Minnesota DEED, published May 2026", "Minnesota DEED"],
    ["United Way 211, reviewed Dec. 23, 2025", "United Way 211"],
    ["Bob Malaythong at the Beijing Olympics, in Lao (Aug. 21, 2008)", "Bob Malaythong at the Beijing Olympics, in Lao"],
    ["Comprehensive Aging Survey 2026", "Comprehensive Aging Survey 2026"],
    ["Americans with Disabilities Act of 1990", "Americans with Disabilities Act of 1990"],
  ])("source label: %s", (text, expected) => expect(withoutSourceDate(text)).toBe(expected));
});

describe("dates that are the subject stay", () => {
  it.each([
    "MNopedia dates the first family, Dang Her and Shoua Moua, to November 5, 1975.",
    "Hmongtown Marketplace (opened 2004, a former lumberyard) is nearby.",
    "no longer required for married people applying for Alternative Care (effective October 1, 2024) (policy summary)",
    "The Legislature required updated component values effective January 1, 2026, or upon federal approval.",
    "Providers holding a permit as of August 1, 2023 must report annually under Laws 2023, chapter 61.",
    "In the 2023 American Community Survey, 12% of residents said so.",
    "The general election is on Nov. 3, 2026.",
    "The rally (Nov. 3, 2026) drew thousands, and the next one (Saturday, Nov. 7, 2026) drew more.",
    "It is kept as the Anniversary of the Triumph of the Cuban Revolution (1959). For Cuban American families it differs.",
    "The first Black person elected to a city office in Minneapolis (1945). Prince Rogers Nelson, born in Minneapolis, came later.",
    "The festival (Aug. 17-18, 2024) drew families.",
    "Richard Wright (Native Son, 1940) and Ralph Ellison (Invisible Man, 1952) followed.",
    "The association (Shakopee, 2004) still meets, and the court agreed (10th Cir., 2024).",
    "As of October 1, 2024, married people who apply for the Alternative Care program count both incomes.",
    "The JACL summer picnic at Rosland Park in Edina (August 2, 2026), golf tournaments and the festival follow.",
    "Her memoir, Passing It On, was published in 2004. She died June 1, 2014, in Berkeley.",
    "HHS published the rule, and it takes effect on July 1, 2027.",
    "Jane Doe (1838-1920) moved to St. Paul in May 1907.",
    "The Americans with Disabilities Act (1990) protects access.",
    "See https://example.org/2024/05/report-updated-2024-05-01.html for more.",
  ])("%s", text => expect(withoutSourceDates(text)).toBe(text));
});

it("takes a day in parentheses out of the middle of a source's name", () => {
  expect(withoutSourceDate("Korean corn dogs are here to conquer the State Fair (Aug. 19, 2024). Sahan Journal")).toBe("Korean corn dogs are here to conquer the State Fair. Sahan Journal");
  expect(withoutSourceDate("MPR News, on deportation (Dec. 14, 2018; Feb. 24, 2026) and the awards (June 10, 2024)")).toBe("MPR News, on deportation and the awards");
});

it("cleans the names a stored file keeps beside a web address, and leaves the file readable", () => {
  const stored = JSON.stringify({ links: [["Sahan Journal, July 2025", "https://a.org/2025/07/x"], ["Further reading", "MNopedia, last modified Jan. 14, 2026", "", "https://b.org"]], books: [{ title: "Lao athletes (Aug. 21, 2008)", href: "https://c.org" }] });
  expect(JSON.parse(withoutSourceDatesInFile(stored))).toEqual({ links: [["Sahan Journal", "https://a.org/2025/07/x"], ["Further reading", "MNopedia", "", "https://b.org"]], books: [{ title: "Lao athletes", href: "https://c.org" }] });
  expect(withoutSourceDatesInFile('<a href="https://wcco.com/1">WCCO, May 9, 2025</a>')).toBe('<a href="https://wcco.com/1">WCCO</a>');
});
