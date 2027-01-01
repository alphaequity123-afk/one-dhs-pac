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

// Found by reading the running pages: forms the first version of the rule missed.
describe("dates of sources in library records are removed", () => {
  it.each([
    ["Multicultural, not specific to Karen people.\n2026-10-30\n\nSahan Journal", "Multicultural, not specific to Karen people.\n\nSahan Journal"],
    ["A for-profit company with a nonprofit fiscal sponsor.\n2026-10-30", "A for-profit company with a nonprofit fiscal sponsor."],
    ["Federal policy from Washington. 2026-10-30 Punch", "Federal policy from Washington. Punch"],
    ["Subminimum wage data report available, 2025-06-03. https://www.dhs.state.mn.us", "Subminimum wage data report available. https://www.dhs.state.mn.us"],
    ["directory (Independent Living Research Utilization), 2026-11-05. https://www.ilru.org", "directory (Independent Living Research Utilization). https://www.ilru.org"],
    ["everyone else.\nEffective: 2017-03-27.\nLast updated: 2017-05.\nSource: Person-Centered", "everyone else.\nEffective: 2017-03-27.\nSource: Person-Centered"],
    ["more often than needed.\nEffective: 2025-12.\nLast updated: 2025-12.\nSource: 2025 MnCHOICES", "more often than needed.\nSource: 2025 MnCHOICES"],
    ["supervisor evaluations. File metadata dated 2011; historical. (https://seattle.gov", "supervisor evaluations. Historical. (https://seattle.gov"],
    ["goals and timetables are set. Published 2009; read with current statutes", "goals and timetables are set. Read with current statutes"],
    ["(lesson 3). Revised October 20, 2025; confirm agency procedure with HR.", "(lesson 3). Confirm agency procedure with HR."],
    ["the data needed. Dated 2014 and focused on race; applied here", "the data needed. Focused on race; applied here"],
    ["MMB's Policy 1433 (last revised July 27, 2017 on its face) gives you", "MMB's Policy 1433 gives you"],
    ["EEOC guidance dated October 17, 2002 says no magic words", "EEOC guidance says no magic words"],
    ["The page was last updated in 2011; the allocations page explains", "The allocations page explains"],
    ["The page is dated 2010, so current eligibility details are on", "Current eligibility details are on"],
    ["The page was last updated in June 2023 and predates the removal", "The page predates the removal"],
    ["A daily news site for Latino Minnesotans, with stories dated October 2026.", "A daily news site for Latino Minnesotans, with recent stories."],
    ["Its Khmer site was carrying stories dated October 30, 2026, when we looked. Its funding", "Its Khmer site was carrying recent stories. Its funding"],
    ["the Vietnamese site was posting new articles dated October 30, 2026 when checked.", "the Vietnamese site was posting new articles."],
    ["As of October 2026, Joseph Haj, who arrived in 2015, is artistic director.", "Joseph Haj, who arrived in 2015, is artistic director."],
    ["As of October 2026 its website names Kyaw Kyaw Lwin as executive director.", "Its website names Kyaw Kyaw Lwin as executive director."],
    ["Disability rights rules. Checked as up to date as of October 23, 2026. Supports", "Disability rights rules. Supports"],
    ["Department of Human Services Equity Policy (issue date August 4, 2023; initial effective date February 27, 2017; revised December 31, 2022), 2023-08-04. https://mn.gov", "Department of Human Services Equity Policy. https://mn.gov"],
  ])("%s", (text, expected) => expect(withoutSourceDates(text)).toBe(expected));

  it.each([
    ["Its limits are worth naming. It was published in 2012, and it is short.", "Its limits are worth naming. It is short."],
    ["It was published in 2008. So it does not reflect more recent developments", "It is older, so it does not reflect more recent developments"],
    ["It was published in 2002 and does not cover more recent events", "It does not cover more recent events"],
    ["It was published in 2019 by Bold Type Books, an imprint", "It was published by Bold Type Books, an imprint"],
    ["Because it was published in 1981, the book does not cover", "The book is older, so it does not cover"],
    ["It was first published in 2005 and revised in later editions.", "It was revised in later editions."],
    ["It was first issued in 1981 and reissued by Kitchen Table: Women of Color Press in 1983. Its editors", "It was reissued by Kitchen Table: Women of Color Press. Its editors"],
    ["The book is scholarly and was published in 1999. It centers on", "The book is scholarly. It centers on"],
    ["A second edition published in 2021 revised the text.", "A second edition revised the text."],
    ["A second edition, written with Lisa Spanierman and published in 2020, updated the book", "A second edition, written with Lisa Spanierman, updated the book"],
    ["The fourth edition, published in 2017, adds a framework", "The fourth edition adds a framework"],
    ["A revised and expanded edition came out in 2023 with new questions", "A revised and expanded edition came out with new questions"],
    ["A second edition appeared in 2017 and added a chapter", "A second edition added a chapter"],
    ["reentry to the home culture, and a second edition appeared in 2001.", "reentry to the home culture, and a second edition followed."],
    ["A 2016 paperback edition added a new preface.", "A later paperback edition added a new preface."],
    ["Review of 79 studies. 2011. (Oreg, Vakola & Armenakis)", "Review of 79 studies. (Oreg, Vakola & Armenakis)"],
    ["The book was revised and updated in 2008 to carry the story", "The book was revised and updated to carry the story"],
  ])("book: %s", (text, expected) => expect(withoutSourceDates(text)).toBe(expected));

  it.each([
    "June 19.\nDates: 2026-06-19 (confirmed); 2027-06-19 (confirmed)",
    "5,320 students with Karen as their primary home language in 2024-25, 3,419 of them",
    "people want to use.\nEffective: 2026-05-27.\nSource: Laws of Minnesota 2026, chapter 121",
    "As of October 2026, Title VI still bars national-origin discrimination.",
    "As of October 2026, Minnesota Statutes section 13.43 lists among public personnel data",
    "As of January 1, 2026, providers must use the updated worksheet.",
    "A 2024 edition (weekend of Sept. 14) drew visitors to the market.",
    "As of 2018, Worthington had grown 17 percent since 2000.",
    "The federal rule published January 16, 2014 and effective March 17, 2014 that defines",
    "The Star reports that the union was formed in 1981 and the hall opened in 1983.",
  ])("stays: %s", (text) => expect(withoutSourceDates(text)).toBe(text));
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

describe("the day we looked at a person's page or a listing is removed", () => {
  it.each([
    ["Senator since 2020.\",\"As of October 2026, the café's website lists her as owner and operator", "Senator since 2020.\",\"The café's website lists her as owner and operator"],
    ["commission on November 13. As of October 2026, the court lists her as a district judge, with chambers", "commission on November 13. The court lists her as a district judge, with chambers"],
    ["He no longer holds the seat; as of October 2026 the county lists Roberto J. Gonzalez as the commissioner.", "He no longer holds the seat; the county lists Roberto J. Gonzalez as the commissioner."],
    ["in Honolulu in 2007 and, as of October 2026, is listed there as a professor.", "in Honolulu in 2007 and is listed there as a professor."],
    ["language-learning app, and as of October 2026 von Ahn is its chief executive.", "language-learning app, and von Ahn is its chief executive."],
    ["McKnight Foundation, where, as of October 2026, he is a program officer", "McKnight Foundation, where he is a program officer"],
    ["he is not on the board list KOM shows as of October 2026. He has spoken", "he is not on the board list KOM shows. He has spoken"],
    ["Creative Writing, the title his site lists as of October 2026. He is", "Creative Writing, the title his site lists. He is"],
    ["Department of Curriculum and Instruction, as of October 2026.", "Department of Curriculum and Instruction."],
    ["In her 80s as of October 2026", "In her 80s"],
    ["for the theater.\",\"As of October 2026 TeAda lists him as associate artistic director.", "for the theater.\",\"TeAda lists him as associate artistic director."],
    ["Luis Cruz Azaceta.\",\"As of October 2026 it is open daily, with a permanent exhibit", "Luis Cruz Azaceta.\",\"It is open daily, with a permanent exhibit"],
    ["in 2024 and, as of 2026, has no permanent location, MNopedia reports", "in 2024 and has no permanent location, MNopedia reports"],
    ["political analyst, and as of September 2026 she was appearing as a political analyst", "political analyst, and she was appearing as a political analyst"],
  ])("%s", (dated, plain) => expect(withoutSourceDates(dated)).toBe(plain));

  it.each([
    "(opened 2004, a former lumberyard; as of October 2026, Stearns Bank is suing over about $6.6 million",
    "No Board of Pardons decision on the Rochester case had been reported as of October 31, 2026.",
    "received 496 requests for help and served 447 people as of October 2026. Those are the clinic's own figures",
    "held approved status under that designation as of September 8, 2026. That figure",
    "As of October 2026 its website reports at least 21 injuries and one death from explosive ordnance so far in 2026",
    "Temporary Protected Status, as of October 2026\nTemporary Protected Status for El Salvador was set to expire",
  ])("a case, a count or the law keeps its day: %s", text => expect(withoutSourceDates(text)).toBe(text));
});

it("takes the day someone checked an entry off the end of a stored text", () => {
  expect(withoutSourceDatesInFile('{"text":"Call or text 988.\\n2026-10-30","sourceUrl":null}')).toBe('{"text":"Call or text 988.","sourceUrl":null}');
  expect(withoutSourceDatesInFile('{"date":"2026-10-30"}')).toBe('{"date":"2026-10-30"}');
});

it("reads the source lists of the self-directed courses", () => {
  const stored = JSON.stringify([["HHS: Enhanced National CLAS Standards, revised June 2025", "HHS: Enhanced National CLAS Standards"], ["DHS Waiver Reimagine update July 6 2026", "DHS Waiver Reimagine update"],
    ["DHS Summary of survey responses to the intervention services redesign proposal August 2026", "DHS Summary of survey responses to the intervention services redesign proposal"],
    ["ATSDR: Principles of Community Engagement, 2025 third-edition summary", "ATSDR: Principles of Community Engagement, third-edition summary"], ["MMB: Assessing and Setting Qualifications (June 2019)", "MMB: Assessing and Setting Qualifications"],
    ["CDC — Program Evaluation Framework, 2024", "CDC — Program Evaluation Framework"], ["Minnesota Laws 2026 Chapter 121 Article 9 Section 51", "Minnesota Laws 2026 Chapter 121 Article 9 Section 51"]].map(([title, plain]) => ({ title, url: "https://a.org", plain })));
  for (const entry of JSON.parse(withoutSourceDatesInFile(stored))) expect(entry.title).toBe(entry.plain);
  expect(withoutSourceDates("DHS intervention services survey summary, August 2026, page 11.")).toBe("DHS intervention services survey summary, page 11.");
  expect(withoutSourceDates("DHS’s July 2026 update explains that a new launch date had not been determined.")).toBe("DHS’s update explains that a new launch date had not been determined.");
  expect(withoutSourceDates("The July 2026 DHS update says no new launch date has been set.")).toBe("The DHS update says no new launch date has been set.");
  expect(withoutSourceDates("Its 2026 survey summary raises concerns")).toBe("Its survey summary raises concerns");
});
