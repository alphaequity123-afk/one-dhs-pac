# Rise-style catalog courses

Owner direction, December 20, 2026: "courses are to follow the Articulate Rise 360 like formatting", and "if there
are any courses that are just more appropriate to be just read only, then so be it." This page records how the
catalog courses (the `/r/<course>` and `/r/<course>--<lesson>` pages) are shown in that format, what decides
whether a course is interactive or a reading, and how the owner can overrule that decision course by course.

This is a shared way of presenting courses. It is not a review of any single course: wording, sources, pictures
and fit for each course still need their own editorial check.

## What a learner gets

- **Course page:** the page as before, with the lesson list showing each lesson's state in words (Not started,
  Started, Done), the count and percentage done, and one button: Start course, Resume course or Review course.
- **Lesson page:** one scrolling page of blocks in a reading column, with the lesson list beside it (on a phone, a
  closed "Lesson list" above the lesson). A Continue button stands before each activity the learner answers (a
  check, a sorting activity, the practice situation). Pressing it opens the next part and moves keyboard focus to
  that part's first heading. At the end: the sources, "Lesson N of M", the previous lesson and the next one.
- **Completion:** a lesson is done when the learner reaches its end with every part open. Checks give the course's
  own feedback and can be tried again. Nothing is scored.
- **Reading format:** the same shell (lesson list, previous and next, resume) with every block written out in full
  and no Continue buttons.

## Privacy

Progress is kept only in the learner's own browser, in `localStorage` under the key `pac-rise:<course slug>`
(for example `pac-rise:dc-i2-the-cultural-iceberg`). The value is
`{"v":1,"lessons":{"<lesson id>":{"part":<number>,"done":<true|false>}},"last":"<lesson id>"}`: how far each lesson
was opened, whether its end was reached, and the lesson to resume. No answer, choice or score is stored, and nothing
is sent to the server. The original application's keys (`rise-progress:*`, `pac-course:*`) are not read or written.

## Where the content comes from

1. `scripts/curation/build-course-inventory.mjs` reads a clean export of the original application's course packs
   (`git -C <clone> archive <ref> lib/content/courses | tar -x -C <scratch>`; never its working tree).
2. `scripts/curation/build-lesson-blocks.mjs --source <inventory> [--source <earlier inventory>]` writes
   `data/kb/source/course-lesson-blocks.json.gz`: for every lesson in `course-lesson-reading.json.gz`, its blocks
   (through `lib/rise/from-pack.ts`, wording as written) and `readingSha256`, the hash of the reading text made from
   the very same pack. A lesson is taken from the first inventory whose pack reproduces the committed reading text
   exactly; the reading snapshots themselves are never rewritten.
3. `npm run kb:build` ends with `scripts/kb/build-rise.ts`, which writes one file per course under `data/rise/`
   (not committed). It applies the owner's wording rules to each string as the import applies them to the reading,
   then checks each lesson line by line against the imported reading, in both directions.

The committed snapshot was built on December 20, 2026 from the original application's `main` at `e6ad34e5`
(3,672 lessons) and, for the 166 lessons of 42 courses whose packs that application has revised since this
application's reading text was taken, from its commit `766b1831` of November 15, 2026, which reproduces that reading
text exactly. Those 42 courses therefore show the wording this application already publishes; bringing the newer
wording in is a separate import decision (it changes the reading snapshots and the reviewed editorial revisions).

### Courses written in this repository

A course can also be written here, straight in the Rise format, with no pack behind it. It is one JSON file in
`data/kb/source/authored-courses/` (`lib/kb/authored-courses.ts` holds the schema and the loader): a title, a summary,
a cover, what a person will be able to do, sources, and lessons made of the block kinds above. `npm run kb:build`
adds it to the catalog the same way as an added pack course (`/courses/<id>`, shown at `/r/<slug>`), builds each
lesson's reading from the very blocks it is shown with (the summary first), and prepares its file under `data/rise/`.

To add one: write the file, register it in `lib/kb/authored-courses.ts`, place it in a block (`data/blocks/`), give it
its workforce tags and area (`data/workforce/`), and, where a picture was made for a page, name it in
`lib/kb/resource-images.ts`. The loader refuses markup outside the allow-list, a check without exactly one marked
answer, a practice situation with no recommended response, and two lessons with one title. Links inside a lesson are
followed only when they are the address of a published record (`lib/kb/source-links.ts`), so use those addresses.

The first is "What Brings Us Here" (`what-brings-us-here`, December 29, 2026): eleven story lessons and a closing
lesson, converted from the narrated lesson of the same name. Each story lesson holds the narration as written, one
practice situation with a reply to every choice, questions to borrow, a step for four kinds of work and a step to
try. The practice situations, checks and replies were written for this course and have not had program review yet.
It has no narration: the catalog view has no player, and the recording stays with the narrated lesson.

### A course shown in the Rise view outside the catalog

"A walk through the program" (December 29, 2026) is One DSD's front page in twelve stops. It is the second of the
four parts that introduce the program, in the owner's order: the introduction, the walk through, "What Brings Us
Here", and the community briefs (`components/introduction-path.tsx`, shown on `/program-introduction`).

It is not a catalog record. Its pages are `/program-introduction/walkthrough` and one page for each stop, drawn
with the same Rise components from `data/program-walkthrough-course.json` (`lib/program/walkthrough.ts`). Nothing
is loaded into the database for it, so it needs no indexing, and it is One DSD's alone, like the tour at
`/walkthrough`. Each stop holds the narration as written for recording, one practice situation with a reply to
every choice, three points to keep and something to open.

A tour has to point at the program's own pages. A lesson's links are otherwise followed only when they are a
published record's address; `lib/kb/application-pages.ts` lists the pages of the application that are followed
too, and a test holds that each one exists. Catalog lessons are unchanged: their links still come from published
records alone.

It has no narration yet. The words are the recording script, one take for each stop.

### When a page uses the Rise view, and when it keeps the reading view

A lesson is shown from its blocks only while the published text is exactly the text those blocks were checked
against (same SHA-256). Otherwise the page is the reading view, unchanged. That covers:

- a lesson an owner has edited (any edit, however small);
- a lesson whose reviewed wording in this application differs from its pack (the editorial revisions under
  `data/editorial/`), so reviewed wording is never replaced by pack wording;
- a lesson with no prepared file.

`data/rise/_summary.json` records how many lessons fall on each side after a build. A course page uses the Rise
lesson list when at least one of its lessons opens in the Rise view; a lesson that keeps the reading view is listed
as "Reading" and is left out of the progress count.

Downloads (Word, Excel, PowerPoint, PDF) are made from the published text, not from the page, so they always hold
the whole lesson, including what a Continue button holds back. Printing opens every part and writes each activity
out in full.

## Interactive or reading

The decision comes from what a course contains, never from its name:
`data/kb/source/course-format-classification.json` lists every course with its number of lessons, the count of each
kind of block a learner operates (check, reflection, sorting, scenario, flashcards, accordion, tabs) and the format
chosen. A course is **interactive** when any lesson has such a block, and a **reading** when none does.

### Overruling a line

To overrule a course, add its course id to `data/kb/source/course-format-overrides.json`:

```json
{ "performance-and-development": "reading" }
```

The value is `"reading"` or `"interactive"`. Then run `scripts/curation/build-lesson-blocks.mjs` again (it rewrites
the classification file and the table below, marking the line "owner override") and `npm run kb:build`. A course
recorded as a reading keeps all of its wording: each check, sorting activity and practice situation is written out
with its answer review and feedback, as the reading view prints them.

### Every course

<!-- BEGIN:course-format-table -->
| Course id | Title | Lessons | check | reflection | sorting | scenario | flashcards | accordion | tabs | Format | Decided by |
|---|---|---:|---:|---:|---:|---:|---:|---:|---:|---|---|
| acceptance-in-dhs-work | Acceptance in DHS Work | 8 | 7 | 0 | 1 | 8 | 2 | 1 | 3 | interactive | content |
| accessibility-as-leadership-responsibility | Accessibility as Leadership Responsibility | 6 | 6 | 0 | 6 | 6 | 5 | 10 | 6 | interactive | content |
| anti-racism-resource | Anti-Racism as Ordinary Work | 7 | 5 | 0 | 1 | 7 | 1 | 3 | 1 | interactive | content |
| brain-injury-and-complex-disability | Brain Injury and Complex Disability | 6 | 6 | 0 | 6 | 6 | 4 | 6 | 5 | interactive | content |
| career-mentorship-and-sponsorship | Career Mentorship and Sponsorship | 4 | 2 | 0 | 0 | 4 | 0 | 0 | 1 | interactive | content |
| change-management-bringing-people-along | Change Management: Bringing People Along | 6 | 6 | 0 | 6 | 6 | 5 | 10 | 6 | interactive | content |
| conflict-at-work | Conflict at Work — Resolving Disagreements and Getting Support | 4 | 2 | 0 | 0 | 4 | 1 | 0 | 0 | interactive | content |
| cq-afghan-minnesota | Afghan Minnesota | 4 | 4 | 0 | 0 | 4 | 1 | 0 | 0 | interactive | content |
| cq-anglo | When speed and confidence get mistaken for contribution | 4 | 4 | 0 | 0 | 4 | 4 | 0 | 0 | interactive | content |
| cq-arab | When a warm answer or a kind offer still needs a clear next step | 4 | 4 | 0 | 0 | 4 | 4 | 0 | 0 | interactive | content |
| cq-cluster-frameworks-foundations | Optional background: where regional culture frameworks come from and what they cannot tell you | 4 | 4 | 0 | 0 | 4 | 1 | 0 | 0 | interactive | content |
| cq-confucian-asia | When a pause or a quick yes leaves you unsure what was agreed | 4 | 4 | 0 | 0 | 4 | 4 | 0 | 0 | interactive | content |
| cq-eastern-europe | When someone holds back until they know how their words will be used | 4 | 4 | 0 | 0 | 4 | 4 | 0 | 0 | interactive | content |
| cq-eritrean-minnesota | Eritrean Minnesota | 4 | 4 | 0 | 0 | 4 | 1 | 0 | 0 | interactive | content |
| cq-germanic-europe | When a blunt challenge or a request for the exact rule lands hard | 4 | 4 | 0 | 0 | 4 | 4 | 0 | 0 | interactive | content |
| cq-latin-america | When a quick yes, a full room or a tight agenda needs working out | 4 | 4 | 0 | 0 | 4 | 4 | 0 | 0 | interactive | content |
| cq-latin-europe | When strong feeling or a slow start meets a tight schedule | 4 | 4 | 0 | 0 | 4 | 4 | 0 | 0 | interactive | content |
| cq-leading-multicultural-teams | Leading Multicultural Teams Across Clusters | 4 | 4 | 0 | 0 | 4 | 1 | 0 | 0 | interactive | content |
| cq-nordic-europe | When a short message or a firm “no thanks” is hard to read | 4 | 4 | 0 | 0 | 4 | 4 | 0 | 0 | interactive | content |
| cq-southern-asia | When a yes, a date or a quiet concern needs a closer look | 4 | 4 | 0 | 0 | 4 | 4 | 0 | 0 | interactive | content |
| cq-sub-saharan-africa | When start times, an elder’s advice or public praise need a conversation | 4 | 4 | 0 | 0 | 4 | 4 | 0 | 0 | interactive | content |
| cq-sudanese-south-sudanese-minnesota | Sudanese and South Sudanese Minnesota | 4 | 4 | 0 | 0 | 4 | 1 | 0 | 0 | interactive | content |
| cq-tibetan-minnesota | Tibetan Minnesota | 4 | 4 | 0 | 0 | 4 | 1 | 0 | 0 | interactive | content |
| critical-incidents-in-the-work | Critical Incidents in the Work | 4 | 1 | 0 | 0 | 4 | 0 | 0 | 0 | interactive | content |
| cultural-broker-as-a-role | Cultural Broker as a Role | 4 | 1 | 0 | 0 | 4 | 1 | 0 | 0 | interactive | content |
| cultural-humility-vs-checklist | Cultural Humility vs. a Checklist | 4 | 1 | 0 | 0 | 4 | 0 | 0 | 1 | interactive | content |
| cultural-intelligence-african-american | African American Minnesota | 13 | 0 | 0 | 0 | 13 | 13 | 0 | 0 | interactive | content |
| cultural-intelligence-american | American culture | 13 | 0 | 0 | 0 | 13 | 13 | 0 | 0 | interactive | content |
| cultural-intelligence-amharic | Amharic-speaking Minnesota | 13 | 0 | 0 | 0 | 13 | 13 | 0 | 0 | interactive | content |
| cultural-intelligence-arabic | Arabic-speaking Minnesota | 13 | 0 | 0 | 0 | 13 | 13 | 0 | 0 | interactive | content |
| cultural-intelligence-bosnian | Bosnian Minnesota | 13 | 0 | 0 | 0 | 13 | 13 | 0 | 0 | interactive | content |
| cultural-intelligence-burmese | Burmese Minnesota | 13 | 0 | 0 | 0 | 13 | 13 | 0 | 0 | interactive | content |
| cultural-intelligence-cambodian | Cambodian / Khmer Minnesota | 13 | 0 | 0 | 0 | 13 | 13 | 0 | 0 | interactive | content |
| cultural-intelligence-chinese | Chinese Minnesota | 13 | 0 | 0 | 0 | 13 | 13 | 0 | 0 | interactive | content |
| cultural-intelligence-colombian | Colombian Minnesota | 13 | 0 | 0 | 0 | 13 | 13 | 0 | 0 | interactive | content |
| cultural-intelligence-cuban | Cuban Minnesota | 13 | 0 | 0 | 0 | 13 | 13 | 0 | 0 | interactive | content |
| cultural-intelligence-ecuadorian | Ecuadorian Minnesota | 13 | 0 | 0 | 0 | 13 | 13 | 0 | 0 | interactive | content |
| cultural-intelligence-ethiopian | Ethiopian Minnesota | 13 | 0 | 0 | 0 | 13 | 13 | 0 | 0 | interactive | content |
| cultural-intelligence-european-american | European America in Minnesota — historic cultures, not a ‘white’ mash | 13 | 0 | 0 | 0 | 13 | 13 | 0 | 0 | interactive | content |
| cultural-intelligence-filipino | Filipino Minnesota | 13 | 0 | 0 | 0 | 13 | 13 | 0 | 0 | interactive | content |
| cultural-intelligence-french | French-speaking Minnesota | 13 | 0 | 0 | 0 | 13 | 13 | 0 | 0 | interactive | content |
| cultural-intelligence-guatemalan | Guatemalan Minnesota | 13 | 0 | 0 | 0 | 13 | 13 | 0 | 0 | interactive | content |
| cultural-intelligence-hmong | Hmong Minnesota | 13 | 0 | 0 | 0 | 13 | 13 | 0 | 0 | interactive | content |
| cultural-intelligence-indian | Indian (Asian Indian) Minnesota | 13 | 0 | 0 | 0 | 13 | 13 | 0 | 0 | interactive | content |
| cultural-intelligence-japanese | Japanese Minnesota | 13 | 0 | 0 | 0 | 13 | 13 | 0 | 0 | interactive | content |
| cultural-intelligence-karen | Karen Minnesota | 13 | 0 | 0 | 0 | 13 | 13 | 0 | 0 | interactive | content |
| cultural-intelligence-kenyan | Kenyan Minnesota | 13 | 0 | 0 | 0 | 13 | 13 | 0 | 0 | interactive | content |
| cultural-intelligence-korean | Korean Minnesota | 13 | 0 | 0 | 0 | 13 | 13 | 0 | 0 | interactive | content |
| cultural-intelligence-lao | Lao Minnesota | 13 | 0 | 0 | 0 | 13 | 13 | 0 | 0 | interactive | content |
| cultural-intelligence-latino | Latino / Hispanic Minnesota (disaggregate) | 13 | 0 | 0 | 0 | 13 | 13 | 0 | 0 | interactive | content |
| cultural-intelligence-lebanese | Lebanese Minnesota | 13 | 0 | 0 | 0 | 13 | 13 | 0 | 0 | interactive | content |
| cultural-intelligence-liberian | Liberian Minnesota | 13 | 0 | 0 | 0 | 13 | 13 | 0 | 0 | interactive | content |
| cultural-intelligence-mexican | Mexican Minnesota | 13 | 0 | 0 | 0 | 13 | 13 | 0 | 0 | interactive | content |
| cultural-intelligence-minnesota | Minnesota culture | 13 | 0 | 0 | 0 | 13 | 13 | 0 | 0 | interactive | content |
| cultural-intelligence-nigerian | Nigerian Minnesota | 13 | 0 | 0 | 0 | 13 | 13 | 0 | 0 | interactive | content |
| cultural-intelligence-oromo | Oromo Minnesota | 13 | 0 | 0 | 0 | 13 | 13 | 0 | 0 | interactive | content |
| cultural-intelligence-puerto-rican | Puerto Rican Minnesota | 13 | 0 | 0 | 0 | 13 | 13 | 0 | 0 | interactive | content |
| cultural-intelligence-rural | Rural Minnesota (place, not a race) | 13 | 0 | 0 | 0 | 13 | 13 | 0 | 0 | interactive | content |
| cultural-intelligence-russian | Russian-speaking Minnesota | 13 | 0 | 0 | 0 | 13 | 13 | 0 | 0 | interactive | content |
| cultural-intelligence-salvadoran | Salvadoran Minnesota | 13 | 0 | 0 | 0 | 13 | 13 | 0 | 0 | interactive | content |
| cultural-intelligence-somali | Somali Minnesota | 13 | 0 | 0 | 0 | 13 | 13 | 0 | 0 | interactive | content |
| cultural-intelligence-thai | Thai Minnesota | 13 | 0 | 0 | 0 | 13 | 13 | 0 | 0 | interactive | content |
| cultural-intelligence-ukrainian | Ukrainian Minnesota | 13 | 0 | 0 | 0 | 13 | 13 | 0 | 0 | interactive | content |
| cultural-intelligence-vietnamese | Vietnamese Minnesota | 13 | 0 | 0 | 0 | 13 | 13 | 0 | 0 | interactive | content |
| culture-without-theater | Culture Without Theater | 5 | 4 | 0 | 1 | 5 | 1 | 1 | 1 | interactive | content |
| cv-decisions-and-services | Cultural Values in Decisions, Services, and Team Practice | 7 | 7 | 0 | 0 | 7 | 0 | 7 | 0 | interactive | content |
| cv-understanding-your-lens | Cultural Values: Understanding Your Own Lens | 7 | 7 | 0 | 0 | 7 | 0 | 7 | 0 | interactive | content |
| dc-i1-what-is-culture | What is culture? | 6 | 6 | 0 | 6 | 6 | 1 | 6 | 6 | interactive | content |
| dc-i10-why-intercultural-skill-matters-in-public-servic | Why intercultural skill matters in public service | 6 | 6 | 0 | 6 | 6 | 1 | 6 | 6 | interactive | content |
| dc-i100-reflecting-on-your-intercultural-growth | Reflecting on your intercultural growth | 6 | 6 | 0 | 6 | 6 | 1 | 6 | 6 | interactive | content |
| dc-i11-how-intercultural-development-works | How intercultural development works | 6 | 6 | 0 | 6 | 6 | 1 | 6 | 6 | interactive | content |
| dc-i12-the-intercultural-development-continuum | The Intercultural Development Continuum | 6 | 6 | 0 | 6 | 6 | 1 | 6 | 6 | interactive | content |
| dc-i13-denial-not-noticing-difference | Denial: not noticing difference | 6 | 6 | 0 | 6 | 6 | 1 | 6 | 6 | interactive | content |
| dc-i14-polarization-us-and-them | Polarization: us and them | 6 | 6 | 0 | 6 | 6 | 1 | 6 | 6 | interactive | content |
| dc-i15-minimization-focusing-on-what-we-share | Minimization: focusing on what we share | 6 | 6 | 0 | 6 | 6 | 1 | 6 | 6 | interactive | content |
| dc-i16-acceptance-curiosity-about-difference | Acceptance: curiosity about difference | 6 | 6 | 0 | 6 | 6 | 1 | 6 | 6 | interactive | content |
| dc-i17-adaptation-shifting-perspective-and-behavior | Adaptation: shifting perspective and behavior | 6 | 6 | 0 | 6 | 6 | 1 | 6 | 6 | interactive | content |
| dc-i18-cultural-disengagement | Cultural disengagement | 6 | 6 | 0 | 6 | 6 | 1 | 6 | 6 | interactive | content |
| dc-i19-your-intercultural-development-plan | Your intercultural development plan | 6 | 6 | 0 | 6 | 6 | 1 | 6 | 6 | interactive | content |
| dc-i2-the-cultural-iceberg | The cultural iceberg | 6 | 6 | 0 | 6 | 6 | 1 | 6 | 6 | interactive | content |
| dc-i20-leading-teams-at-different-points-of-development | Leading teams at different points of development | 6 | 6 | 0 | 6 | 6 | 1 | 6 | 6 | interactive | content |
| dc-i21-cultural-intelligence-cq-in-depth | Cultural intelligence in depth | 6 | 6 | 0 | 6 | 6 | 1 | 6 | 6 | interactive | content |
| dc-i22-cq-drive-motivation-across-cultures | Curiosity and motivation across cultures | 6 | 6 | 0 | 6 | 6 | 1 | 6 | 6 | interactive | content |
| dc-i23-cq-knowledge-understanding-cultural-systems | Understanding cultural systems | 6 | 6 | 0 | 6 | 6 | 1 | 6 | 6 | interactive | content |
| dc-i24-cq-strategy-planning-for-cross-cultural-interact | Planning for cross-cultural interactions | 6 | 6 | 0 | 6 | 6 | 1 | 6 | 6 | interactive | content |
| dc-i25-cq-action-adapting-behavior | Adapting communication and behavior | 6 | 6 | 0 | 6 | 6 | 1 | 6 | 6 | interactive | content |
| dc-i26-cultural-humility-in-depth | Cultural humility in depth | 6 | 6 | 0 | 6 | 6 | 1 | 6 | 6 | interactive | content |
| dc-i27-cultural-humility-vs-cultural-competence | Cultural humility vs. cultural competence | 6 | 6 | 0 | 6 | 6 | 1 | 6 | 6 | interactive | content |
| dc-i28-curiosity-as-a-professional-skill | Curiosity as a professional skill | 6 | 6 | 0 | 6 | 6 | 1 | 6 | 6 | interactive | content |
| dc-i29-managing-discomfort-with-difference | Managing discomfort with difference | 6 | 6 | 0 | 6 | 6 | 1 | 6 | 6 | interactive | content |
| dc-i3-culture-is-learned-shared-and-changing | Culture is learned, shared, and changing | 6 | 6 | 0 | 6 | 6 | 1 | 6 | 6 | interactive | content |
| dc-i30-culturally-intelligent-leadership | Culturally intelligent leadership | 6 | 6 | 0 | 6 | 6 | 1 | 6 | 6 | interactive | content |
| dc-i31-foundations-of-intercultural-communication | Foundations of intercultural communication | 6 | 6 | 0 | 6 | 6 | 1 | 6 | 6 | interactive | content |
| dc-i32-high-context-and-low-context-communication | High-context and low-context communication | 6 | 6 | 0 | 6 | 6 | 1 | 6 | 6 | interactive | content |
| dc-i33-direct-and-indirect-communication | Direct and indirect communication | 6 | 6 | 0 | 6 | 6 | 1 | 6 | 6 | interactive | content |
| dc-i34-nonverbal-communication-across-cultures | Nonverbal communication across cultures | 6 | 6 | 0 | 6 | 6 | 1 | 6 | 6 | interactive | content |
| dc-i35-silence-pace-and-turn-taking | Silence, pace, and turn-taking | 6 | 6 | 0 | 6 | 6 | 1 | 6 | 6 | interactive | content |
| dc-i36-saying-no-and-disagreeing-across-cultures | Saying no and disagreeing across cultures | 6 | 6 | 0 | 6 | 6 | 1 | 6 | 6 | interactive | content |
| dc-i37-politeness-formality-and-titles | Politeness, formality, and titles | 6 | 6 | 0 | 6 | 6 | 1 | 6 | 6 | interactive | content |
| dc-i38-storytelling-and-relationship-first-communicatio | Storytelling and relationship-first communication | 6 | 6 | 0 | 6 | 6 | 1 | 6 | 6 | interactive | content |
| dc-i39-intercultural-writing-for-public-audiences | Intercultural writing for public audiences | 6 | 6 | 0 | 6 | 6 | 1 | 6 | 6 | interactive | content |
| dc-i4-your-own-cultural-identity | Your own cultural identity | 6 | 6 | 0 | 6 | 6 | 1 | 6 | 6 | interactive | content |
| dc-i40-repairing-intercultural-misunderstandings | Repairing intercultural misunderstandings | 6 | 6 | 0 | 6 | 6 | 1 | 6 | 6 | interactive | content |
| dc-i41-using-cultural-frameworks-responsibly | Using cultural frameworks responsibly | 6 | 6 | 0 | 6 | 6 | 1 | 6 | 6 | interactive | content |
| dc-i42-individualism-and-collectivism | Individualism and collectivism | 6 | 6 | 0 | 6 | 6 | 1 | 6 | 6 | interactive | content |
| dc-i43-power-distance-and-hierarchy | Power distance and hierarchy | 6 | 6 | 0 | 6 | 6 | 1 | 6 | 6 | interactive | content |
| dc-i44-uncertainty-and-risk-across-cultures | Uncertainty and risk across cultures | 6 | 6 | 0 | 6 | 6 | 1 | 6 | 6 | interactive | content |
| dc-i45-time-orientation | Time orientation | 6 | 6 | 0 | 6 | 6 | 1 | 6 | 6 | interactive | content |
| dc-i46-task-and-relationship-orientation | Task and relationship orientation | 6 | 6 | 0 | 6 | 6 | 1 | 6 | 6 | interactive | content |
| dc-i47-honor-face-and-dignity | Honor, face, and dignity | 6 | 6 | 0 | 6 | 6 | 1 | 6 | 6 | interactive | content |
| dc-i48-limits-and-critiques-of-cultural-frameworks | Limits and critiques of cultural frameworks | 6 | 6 | 0 | 6 | 6 | 1 | 6 | 6 | interactive | content |
| dc-i49-comparative-views-of-family-and-community | Comparative views of family and community | 6 | 6 | 0 | 6 | 6 | 1 | 6 | 6 | interactive | content |
| dc-i5-workplace-culture-as-a-culture | Workplace culture as a culture | 6 | 6 | 0 | 6 | 6 | 1 | 6 | 6 | interactive | content |
| dc-i50-comparative-views-of-government-and-public-servi | Comparative views of government and public services | 6 | 6 | 0 | 6 | 6 | 1 | 6 | 6 | interactive | content |
| dc-i51-cross-cultural-views-of-disability | Cross-cultural views of disability | 6 | 6 | 0 | 6 | 6 | 1 | 6 | 6 | interactive | content |
| dc-i52-disability-culture-and-identity | Disability culture and identity | 6 | 6 | 0 | 6 | 6 | 1 | 6 | 6 | interactive | content |
| dc-i53-deaf-culture-as-a-cultural-and-linguistic-commun | Deaf culture as a cultural and linguistic community | 6 | 6 | 0 | 6 | 6 | 1 | 6 | 6 | interactive | content |
| dc-i54-cultural-views-of-caregiving-and-family-responsi | Cultural views of caregiving and family responsibility | 6 | 6 | 0 | 6 | 6 | 1 | 6 | 6 | interactive | content |
| dc-i55-culture-and-independence-vs-interdependence | Culture and independence vs. interdependence | 6 | 6 | 0 | 6 | 6 | 1 | 6 | 6 | interactive | content |
| dc-i56-culture-stigma-and-seeking-support | Culture, stigma, and seeking support | 6 | 6 | 0 | 6 | 6 | 1 | 6 | 6 | interactive | content |
| dc-i57-traditional-healing-and-western-systems | Traditional healing and Western systems | 6 | 6 | 0 | 6 | 6 | 1 | 6 | 6 | interactive | content |
| dc-i58-mental-health-across-cultures | Mental health across cultures | 6 | 6 | 0 | 6 | 6 | 1 | 6 | 6 | interactive | content |
| dc-i59-culturally-responsive-person-centered-planning-i | Culturally responsive person-centered planning in depth | 6 | 6 | 0 | 6 | 6 | 1 | 6 | 6 | interactive | content |
| dc-i6-professional-cultures-in-human-services | Professional cultures in human services | 6 | 6 | 0 | 6 | 6 | 1 | 6 | 6 | interactive | content |
| dc-i60-the-national-clas-standards | The National CLAS Standards | 6 | 6 | 0 | 6 | 6 | 1 | 6 | 6 | interactive | content |
| dc-i61-how-migration-shaped-minnesota | How migration shaped Minnesota | 6 | 6 | 0 | 6 | 6 | 1 | 6 | 6 | interactive | content |
| dc-i62-minnesota-today-population-and-languages | Minnesota today: population and languages | 6 | 6 | 0 | 6 | 6 | 1 | 6 | 6 | interactive | content |
| dc-i63-refugee-resettlement-in-minnesota | Refugee resettlement in Minnesota | 6 | 6 | 0 | 6 | 6 | 1 | 6 | 6 | interactive | content |
| dc-i64-the-diversity-of-african-immigrant-communities | The diversity of African immigrant communities | 6 | 6 | 0 | 6 | 6 | 1 | 6 | 6 | interactive | content |
| dc-i65-asian-american-and-pacific-islander-communities | Asian American and Pacific Islander communities in Minnesota | 6 | 6 | 0 | 6 | 6 | 1 | 6 | 6 | interactive | content |
| dc-i66-black-minnesotans-history-and-community | Black Minnesotans: history and community | 6 | 6 | 0 | 6 | 6 | 1 | 6 | 6 | interactive | content |
| dc-i68-whiteness-and-european-american-cultures | European American cultures and the mainstream default | 6 | 6 | 0 | 6 | 6 | 1 | 6 | 6 | interactive | content |
| dc-i69-religious-diversity-in-minnesota | Religious diversity in Minnesota | 6 | 6 | 0 | 6 | 6 | 1 | 6 | 6 | interactive | content |
| dc-i7-what-intercultural-competence-means | What intercultural competence means | 6 | 6 | 0 | 6 | 6 | 1 | 6 | 6 | interactive | content |
| dc-i70-rural-urban-and-regional-cultures | Rural, urban, and regional cultures | 6 | 6 | 0 | 6 | 6 | 1 | 6 | 6 | interactive | content |
| dc-i71-how-culture-shapes-conflict | How culture shapes conflict | 6 | 6 | 0 | 6 | 6 | 1 | 6 | 6 | interactive | content |
| dc-i72-intercultural-conflict-styles | Intercultural conflict styles | 6 | 6 | 0 | 6 | 6 | 1 | 6 | 6 | interactive | content |
| dc-i73-direct-and-indirect-approaches-to-conflict | Direct and indirect approaches to conflict | 6 | 6 | 0 | 6 | 6 | 1 | 6 | 6 | interactive | content |
| dc-i74-emotional-expression-and-restraint | Emotional expression and restraint | 6 | 6 | 0 | 6 | 6 | 1 | 6 | 6 | interactive | content |
| dc-i75-third-parties-and-mediators-across-cultures | Third parties and mediators across cultures | 6 | 6 | 0 | 6 | 6 | 1 | 6 | 6 | interactive | content |
| dc-i76-intercultural-negotiation | Intercultural negotiation | 6 | 6 | 0 | 6 | 6 | 1 | 6 | 6 | interactive | content |
| dc-i77-conflict-with-community-partners-across-cultures | Conflict with community partners across cultures | 6 | 6 | 0 | 6 | 6 | 1 | 6 | 6 | interactive | content |
| dc-i78-apology-and-repair-across-cultures | Apology and repair across cultures | 6 | 6 | 0 | 6 | 6 | 1 | 6 | 6 | interactive | content |
| dc-i79-facilitating-intercultural-dialogue | Facilitating intercultural dialogue | 6 | 6 | 0 | 6 | 6 | 1 | 6 | 6 | interactive | content |
| dc-i8-generalizations-vs-stereotypes | Generalizations vs. stereotypes | 6 | 6 | 0 | 6 | 6 | 1 | 6 | 6 | interactive | content |
| dc-i80-mediating-intercultural-conflict-on-teams | Mediating intercultural conflict on teams | 6 | 6 | 0 | 6 | 6 | 1 | 6 | 6 | interactive | content |
| dc-i81-multiple-and-intersecting-cultural-identities | Multiple and intersecting cultural identities | 6 | 6 | 0 | 6 | 6 | 1 | 6 | 6 | interactive | content |
| dc-i82-acculturation-and-adapting-to-a-new-culture | Acculturation and adapting to a new culture | 6 | 6 | 0 | 6 | 6 | 1 | 6 | 6 | interactive | content |
| dc-i83-bicultural-and-multicultural-identity | Bicultural and multicultural identity | 6 | 6 | 0 | 6 | 6 | 1 | 6 | 6 | interactive | content |
| dc-i84-second-generation-experiences | Second-generation experiences | 6 | 6 | 0 | 6 | 6 | 1 | 6 | 6 | interactive | content |
| dc-i85-code-switching-at-work | Code-switching at work | 6 | 6 | 0 | 6 | 6 | 1 | 6 | 6 | interactive | content |
| dc-i86-language-identity-and-belonging | Language, identity, and belonging | 6 | 6 | 0 | 6 | 6 | 1 | 6 | 6 | interactive | content |
| dc-i87-names-and-naming-practices | Names and naming practices | 6 | 6 | 0 | 6 | 6 | 1 | 6 | 6 | interactive | content |
| dc-i88-language-accent-and-dialect-bias | Language, accent, and dialect bias | 6 | 6 | 0 | 6 | 6 | 1 | 6 | 6 | interactive | content |
| dc-i89-interpreters-as-cultural-brokers | Interpreters as cultural brokers | 6 | 6 | 0 | 6 | 6 | 1 | 6 | 6 | interactive | content |
| dc-i9-culture-power-and-privilege | Culture, influence and whose default becomes the rule | 6 | 6 | 0 | 6 | 6 | 1 | 6 | 6 | interactive | content |
| dc-i90-cultural-identity-and-disability-identity-togeth | Cultural identity and disability identity together | 6 | 6 | 0 | 6 | 6 | 1 | 6 | 6 | interactive | content |
| dc-i91-an-intercultural-lens-for-policy | An intercultural lens for policy | 6 | 6 | 0 | 6 | 6 | 1 | 6 | 6 | interactive | content |
| dc-i92-intercultural-design-of-programs-and-services | Intercultural design of programs and services | 6 | 6 | 0 | 6 | 6 | 1 | 6 | 6 | interactive | content |
| dc-i93-culturally-responsive-outreach-and-materials | Culturally responsive outreach and materials | 6 | 6 | 0 | 6 | 6 | 1 | 6 | 6 | interactive | content |
| dc-i94-cultural-adaptation-of-training-and-resources | Cultural adaptation of training and resources | 6 | 6 | 0 | 6 | 6 | 1 | 6 | 6 | interactive | content |
| dc-i95-intercultural-skills-for-data-and-research | Intercultural skills for data and research | 6 | 6 | 0 | 6 | 6 | 1 | 6 | 6 | interactive | content |
| dc-i96-intercultural-partnership-with-communities | Intercultural partnership with communities | 6 | 6 | 0 | 6 | 6 | 1 | 6 | 6 | interactive | content |
| dc-i97-intercultural-skills-on-multicultural-teams | Intercultural skills on multicultural teams | 6 | 6 | 0 | 6 | 6 | 1 | 6 | 6 | interactive | content |
| dc-i98-intercultural-coaching-for-supervisors | Intercultural coaching for supervisors | 6 | 6 | 0 | 6 | 6 | 1 | 6 | 6 | interactive | content |
| dc-i99-building-an-intercultural-learning-culture | Building an intercultural learning culture | 6 | 6 | 0 | 6 | 6 | 1 | 6 | 6 | interactive | content |
| dc-l1-leading-equity-at-dsd-what-the-dhs-equity-policy | Leading equity at DSD: what the DHS Equity Policy asks of leaders | 6 | 6 | 0 | 6 | 6 | 1 | 6 | 6 | interactive | content |
| dc-l10-equity-leadership-self-assessment-and-growth-pla | Equity leadership self-assessment and growth plan | 6 | 6 | 0 | 6 | 6 | 6 | 6 | 6 | interactive | content |
| dc-l100-sustaining-equity-work-when-resources-are-tight | Sustaining equity work when resources are tight | 6 | 6 | 0 | 6 | 6 | 6 | 6 | 6 | interactive | content |
| dc-l11-the-olmstead-decision-and-minnesota-s-olmstead-p | The Olmstead decision and Minnesota's Olmstead Plan for leaders | 6 | 6 | 0 | 6 | 6 | 6 | 6 | 6 | interactive | content |
| dc-l12-leading-toward-the-most-integrated-setting | Leading toward the most integrated setting | 6 | 6 | 0 | 6 | 6 | 6 | 6 | 6 | interactive | content |
| dc-l13-disability-history-and-the-disability-rights-mov | Disability history and the disability rights movement | 6 | 6 | 0 | 6 | 6 | 6 | 6 | 6 | interactive | content |
| dc-l14-disability-justice-and-intersectionality | Disability justice and intersectionality | 6 | 6 | 0 | 6 | 6 | 6 | 6 | 6 | interactive | content |
| dc-l15-leading-person-centered-organizations | Leading person-centered organizations | 6 | 6 | 0 | 6 | 6 | 6 | 6 | 6 | interactive | content |
| dc-l16-informed-choice-as-a-leadership-responsibility | Informed choice as a leadership responsibility | 6 | 6 | 0 | 6 | 6 | 6 | 6 | 6 | interactive | content |
| dc-l17-employment-first-leading-for-competitive-integra | Employment First: leading for competitive integrated employment | 6 | 6 | 0 | 6 | 6 | 6 | 6 | 6 | interactive | content |
| dc-l18-positive-supports-and-reducing-restrictive-pract | Positive supports and reducing restrictive practices | 6 | 6 | 0 | 6 | 6 | 6 | 6 | 6 | interactive | content |
| dc-l19-dignity-of-risk-in-policy-and-program-decisions | Dignity of risk in policy and program decisions | 6 | 6 | 0 | 6 | 6 | 6 | 6 | 6 | interactive | content |
| dc-l2-from-commitment-to-practice-building-equity-into | From commitment to practice: building equity into team goals | 6 | 6 | 0 | 6 | 6 | 1 | 6 | 6 | interactive | content |
| dc-l20-supported-decision-making-and-alternatives-to-gu | Supported decision-making and alternatives to guardianship | 6 | 6 | 0 | 6 | 6 | 6 | 6 | 6 | interactive | content |
| dc-l21-applying-an-equity-analysis-to-policy-changes | Applying an equity analysis to policy changes | 6 | 6 | 0 | 6 | 6 | 6 | 6 | 6 | interactive | content |
| dc-l22-equity-in-waiver-and-hcbs-program-design | Equity in waiver and HCBS program design | 6 | 6 | 0 | 6 | 6 | 6 | 6 | 6 | interactive | content |
| dc-l23-equity-in-rate-setting-and-budget-decisions | Equity in rate setting and budget decisions | 6 | 6 | 0 | 6 | 6 | 6 | 6 | 6 | interactive | content |
| dc-l24-unintended-consequences-anticipating-harm-in-pol | Unintended consequences: anticipating harm in policy rollouts | 6 | 6 | 0 | 6 | 6 | 6 | 6 | 6 | interactive | content |
| dc-l25-equity-in-legislative-proposals-and-fiscal-notes | Equity in legislative proposals and fiscal notes | 6 | 6 | 0 | 6 | 6 | 6 | 6 | 6 | interactive | content |
| dc-l26-equity-in-grants-and-contracting | Equity in grants and contracting | 6 | 6 | 0 | 6 | 6 | 6 | 6 | 6 | interactive | content |
| dc-l28-equity-in-provider-networks-and-workforce-shorta | Equity in provider networks and workforce shortages | 6 | 6 | 0 | 6 | 6 | 6 | 6 | 6 | interactive | content |
| dc-l29-equity-in-transitions-and-implementation-timelin | Equity in transitions and implementation timelines | 6 | 6 | 0 | 6 | 6 | 6 | 6 | 6 | interactive | content |
| dc-l3-executive-order-23-12-in-plain-language | Executive Order 23-12 in plain language | 6 | 6 | 0 | 6 | 6 | 6 | 6 | 6 | interactive | content |
| dc-l30-writing-equity-impact-statements-leaders-can-sta | Writing equity impact statements leaders can stand behind | 6 | 6 | 0 | 6 | 6 | 6 | 6 | 6 | interactive | content |
| dc-l31-understanding-disparities-in-disability-services | Understanding disparities in disability services | 6 | 6 | 0 | 6 | 6 | 6 | 6 | 6 | interactive | content |
| dc-l32-reading-disparity-data-as-a-leader | Reading disparity data as a leader | 6 | 6 | 0 | 6 | 6 | 6 | 6 | 6 | interactive | content |
| dc-l33-asking-better-questions-of-your-data | Asking better questions of your data | 6 | 6 | 0 | 6 | 6 | 6 | 6 | 6 | interactive | content |
| dc-l34-disaggregated-data-why-averages-hide-inequity | Disaggregated data: why averages hide inequity | 6 | 6 | 0 | 6 | 6 | 6 | 6 | 6 | interactive | content |
| dc-l35-data-equity-and-responsible-use-of-demographic-d | Data equity and responsible use of demographic data | 6 | 6 | 0 | 6 | 6 | 6 | 6 | 6 | interactive | content |
| dc-l36-pairing-numbers-with-lived-experience | Pairing numbers with lived experience | 6 | 6 | 0 | 6 | 6 | 6 | 6 | 6 | interactive | content |
| dc-l37-setting-equity-measures-and-targets | Setting equity measures and targets | 6 | 6 | 0 | 6 | 6 | 6 | 6 | 6 | interactive | content |
| dc-l38-equity-in-program-evaluation | Equity in program evaluation | 6 | 6 | 0 | 6 | 6 | 6 | 6 | 6 | interactive | content |
| dc-l39-communicating-disparity-findings-with-care | Communicating disparity findings with care | 6 | 6 | 0 | 6 | 6 | 6 | 6 | 6 | interactive | content |
| dc-l4-leading-deia-as-systems-change-not-a-one-time-ev | Leading People, Access and Culture as systems change, not a one-time event | 6 | 6 | 0 | 6 | 6 | 1 | 6 | 6 | interactive | content |
| dc-l40-equity-dashboards-from-display-to-decisions | Equity dashboards: from display to decisions | 6 | 6 | 0 | 6 | 6 | 6 | 6 | 6 | interactive | content |
| dc-l43-meaningful-community-engagement-for-leaders | Meaningful community engagement for leaders | 6 | 6 | 0 | 6 | 6 | 1 | 6 | 6 | interactive | content |
| dc-l44-centering-people-with-disabilities-in-decision-m | Centering people with disabilities in decision-making | 6 | 6 | 0 | 6 | 6 | 1 | 6 | 6 | interactive | content |
| dc-l45-working-with-advisory-councils-effectively | Working with advisory councils effectively | 6 | 6 | 0 | 6 | 6 | 1 | 6 | 6 | interactive | content |
| dc-l46-engaging-cultural-and-ethnic-communities | Engaging cultural and ethnic communities | 6 | 6 | 0 | 6 | 6 | 1 | 6 | 6 | interactive | content |
| dc-l47-compensating-and-supporting-community-partners-f | Compensating and supporting community partners fairly | 6 | 6 | 0 | 6 | 6 | 1 | 6 | 6 | interactive | content |
| dc-l48-repairing-trust-after-harm | Repairing trust after harm | 6 | 6 | 0 | 6 | 6 | 1 | 6 | 6 | interactive | content |
| dc-l5-equity-informed-decision-making-under-time-press | Equity-informed decision-making under time pressure | 6 | 6 | 0 | 6 | 6 | 6 | 6 | 6 | interactive | content |
| dc-l50-accessible-and-inclusive-public-meetings | Accessible and inclusive public meetings | 6 | 6 | 0 | 6 | 6 | 1 | 6 | 6 | interactive | content |
| dc-l51-affirmative-action-in-state-employment | Affirmative action in state employment | 6 | 6 | 0 | 6 | 6 | 1 | 6 | 6 | interactive | content |
| dc-l52-using-connect-700-to-hire-people-with-disabiliti | Using Connect 700 to hire people with disabilities | 6 | 6 | 0 | 6 | 6 | 1 | 6 | 6 | interactive | content |
| dc-l53-reducing-bias-in-hiring-and-selection | Reducing bias in hiring and selection | 6 | 6 | 0 | 6 | 6 | 1 | 6 | 6 | interactive | content |
| dc-l54-inclusive-interview-panels-and-structured-interv | Inclusive interview panels and structured interviews | 6 | 6 | 0 | 6 | 6 | 1 | 6 | 6 | interactive | content |
| dc-l55-inclusive-onboarding-for-new-employees | Inclusive onboarding for new employees | 6 | 6 | 0 | 6 | 6 | 1 | 6 | 6 | interactive | content |
| dc-l56-retaining-employees-from-underrepresented-groups | Retaining employees from underrepresented groups | 6 | 6 | 0 | 6 | 6 | 1 | 6 | 6 | interactive | content |
| dc-l57-equitable-access-to-stretch-assignments-and-prom | Equitable access to stretch assignments and promotion | 6 | 6 | 0 | 6 | 6 | 1 | 6 | 6 | interactive | content |
| dc-l58-fair-and-bias-aware-performance-reviews | Fair and bias-aware performance reviews | 6 | 6 | 0 | 6 | 6 | 1 | 6 | 6 | interactive | content |
| dc-l59-mentoring-and-sponsorship-across-difference | Mentoring and sponsorship across difference | 6 | 6 | 0 | 6 | 6 | 1 | 6 | 6 | interactive | content |
| dc-l6-accountability-without-blame-tracking-equity-com | Accountability without blame: tracking equity commitments | 6 | 6 | 0 | 6 | 6 | 6 | 6 | 6 | interactive | content |
| dc-l60-employee-resource-groups-and-leaders-role | Employee resource groups and leaders' role | 6 | 6 | 0 | 6 | 6 | 1 | 6 | 6 | interactive | content |
| dc-l61-leading-an-accessible-organization | Leading an accessible organization | 6 | 6 | 0 | 6 | 6 | 6 | 6 | 6 | interactive | content |
| dc-l62-reasonable-accommodation-the-supervisor-s-role | Reasonable accommodation: the supervisor's role | 6 | 6 | 0 | 6 | 6 | 6 | 6 | 6 | interactive | content |
| dc-l63-the-interactive-process-done-well | The interactive process done well | 6 | 6 | 0 | 6 | 6 | 6 | 6 | 6 | interactive | content |
| dc-l64-ada-title-ii-web-and-document-accessibility-for | ADA Title II web and document accessibility for leaders | 6 | 6 | 0 | 6 | 6 | 6 | 6 | 6 | interactive | content |
| dc-l65-minnesota-accessibility-standards-for-state-agen | Minnesota accessibility standards for state agencies | 6 | 6 | 0 | 6 | 6 | 6 | 6 | 6 | interactive | content |
| dc-l66-accessible-procurement-of-technology-and-service | Accessible procurement of technology and services | 6 | 6 | 0 | 6 | 6 | 6 | 6 | 6 | interactive | content |
| dc-l67-accessibility-in-hybrid-and-remote-work | Accessibility in hybrid and remote work | 6 | 6 | 0 | 6 | 6 | 6 | 6 | 6 | interactive | content |
| dc-l68-supporting-employees-with-non-apparent-disabilit | Supporting employees with non-apparent disabilities | 6 | 6 | 0 | 6 | 6 | 6 | 6 | 6 | interactive | content |
| dc-l69-neuroinclusive-leadership | Neuroinclusive leadership | 6 | 6 | 0 | 6 | 6 | 1 | 6 | 6 | interactive | content |
| dc-l7-modeling-inclusive-leadership-behavior | Modeling inclusive leadership behavior | 6 | 6 | 0 | 6 | 6 | 6 | 6 | 6 | interactive | content |
| dc-l70-mental-health-disability-and-workplace-support | Mental health, disability, and workplace support | 6 | 6 | 0 | 6 | 6 | 1 | 6 | 6 | interactive | content |
| dc-l71-leaders-duties-under-the-respectful-workplace-po | Leaders' duties under the Respectful Workplace Policy | 6 | 6 | 0 | 6 | 6 | 1 | 6 | 6 | interactive | content |
| dc-l72-responding-to-discrimination-and-harassment-repo | Responding to discrimination and harassment reports | 6 | 6 | 0 | 6 | 6 | 1 | 6 | 6 | interactive | content |
| dc-l73-preventing-retaliation | Preventing retaliation | 6 | 6 | 0 | 6 | 6 | 1 | 6 | 6 | interactive | content |
| dc-l74-building-psychological-safety-on-teams | Building psychological safety on teams | 6 | 6 | 0 | 6 | 6 | 1 | 6 | 6 | interactive | content |
| dc-l75-leading-through-conflict-across-difference | Leading through conflict across difference | 6 | 6 | 0 | 6 | 6 | 1 | 6 | 6 | interactive | content |
| dc-l76-responding-when-someone-says-that-was-harmful | Responding when someone says "that was harmful" | 6 | 6 | 0 | 6 | 6 | 1 | 6 | 6 | interactive | content |
| dc-l77-addressing-microaggressions-as-a-leader | Addressing microaggressions as a leader | 6 | 6 | 0 | 6 | 6 | 1 | 6 | 6 | interactive | content |
| dc-l78-restorative-approaches-to-workplace-harm | Restorative approaches to workplace harm | 6 | 6 | 0 | 6 | 6 | 1 | 6 | 6 | interactive | content |
| dc-l79-facilitating-difficult-conversations-about-race | Facilitating difficult conversations about race and equity | 6 | 6 | 0 | 6 | 6 | 1 | 6 | 6 | interactive | content |
| dc-l8-using-your-influence-equity-at-the-management-ta | Using your influence: equity at the management table | 6 | 6 | 0 | 6 | 6 | 6 | 6 | 6 | interactive | content |
| dc-l80-understanding-and-responding-to-resistance-to-eq | Understanding and responding to resistance to equity work | 6 | 6 | 0 | 6 | 6 | 1 | 6 | 6 | interactive | content |
| dc-l81-intercultural-development-for-leaders | Intercultural development for leaders | 6 | 6 | 0 | 6 | 6 | 1 | 6 | 6 | interactive | content |
| dc-l82-cultural-intelligence-cq-for-leaders | Cultural intelligence for leaders | 6 | 6 | 0 | 6 | 6 | 1 | 6 | 6 | interactive | content |
| dc-l83-leading-multicultural-and-multilingual-teams | Leading multicultural and multilingual teams | 6 | 6 | 0 | 6 | 6 | 1 | 6 | 6 | interactive | content |
| dc-l84-linguistic-equity-and-communication-bias | Linguistic equity and communication bias | 6 | 6 | 0 | 6 | 6 | 1 | 6 | 6 | interactive | content |
| dc-l85-understanding-minnesota-s-immigrant-and-refugee | Understanding Minnesota's immigrant and refugee communities | 6 | 6 | 0 | 6 | 6 | 1 | 6 | 6 | interactive | content |
| dc-l87-understanding-structural-racism-in-human-service | Understanding structural racism in human services | 6 | 6 | 0 | 6 | 6 | 1 | 6 | 6 | interactive | content |
| dc-l88-leading-for-lgbtq-inclusion | Leading for LGBTQ+ inclusion | 6 | 6 | 0 | 6 | 6 | 1 | 6 | 6 | interactive | content |
| dc-l89-generational-and-life-stage-differences-at-work | Generational and life-stage differences at work | 6 | 6 | 0 | 6 | 6 | 1 | 6 | 6 | interactive | content |
| dc-l9-leading-with-values-when-guidance-shifts | Leading with values when guidance shifts | 6 | 6 | 0 | 6 | 6 | 6 | 6 | 6 | interactive | content |
| dc-l90-religious-and-cultural-observance-at-work | Religious and cultural observance at work | 6 | 6 | 0 | 6 | 6 | 1 | 6 | 6 | interactive | content |
| dc-l91-leading-equity-through-organizational-change | Leading equity through organizational change | 6 | 6 | 0 | 6 | 6 | 6 | 6 | 6 | interactive | content |
| dc-l92-preventing-burnout-and-moral-distress | Preventing burnout and moral distress | 6 | 6 | 0 | 6 | 6 | 6 | 6 | 6 | interactive | content |
| dc-l93-trauma-informed-leadership | Trauma-informed leadership | 6 | 6 | 0 | 6 | 6 | 6 | 6 | 6 | interactive | content |
| dc-l95-plain-language-as-an-equity-practice | Plain language as an equity practice | 6 | 6 | 0 | 6 | 6 | 6 | 6 | 6 | interactive | content |
| dc-l96-language-access-as-a-leadership-responsibility | Language access as a leadership responsibility | 6 | 6 | 0 | 6 | 6 | 6 | 6 | 6 | interactive | content |
| dc-l97-building-an-equity-learning-culture | Building an equity learning culture | 6 | 6 | 0 | 6 | 6 | 6 | 6 | 6 | interactive | content |
| dc-l98-coaching-staff-on-equity-skills | Coaching staff on equity skills | 6 | 6 | 0 | 6 | 6 | 6 | 6 | 6 | interactive | content |
| dc-l99-sharing-equity-stories-and-progress | Sharing equity stories and progress | 6 | 6 | 0 | 6 | 6 | 6 | 6 | 6 | interactive | content |
| dc-s1-deia-at-dsd-what-it-means-and-why-it-matters | People, Access and Culture at DSD: what it means and why it matters | 6 | 6 | 0 | 6 | 6 | 1 | 6 | 6 | interactive | content |
| dc-s10-where-to-get-help-with-equity-questions | Where to get help with equity questions | 6 | 6 | 0 | 6 | 6 | 6 | 6 | 6 | interactive | content |
| dc-s100-caring-for-yourself-while-doing-equity-work | Caring for yourself while doing equity work | 6 | 6 | 0 | 6 | 6 | 6 | 6 | 6 | interactive | content |
| dc-s11-disability-history-in-minnesota-and-the-u-s | Disability history in Minnesota and the U.S. | 6 | 6 | 0 | 6 | 6 | 6 | 6 | 6 | interactive | content |
| dc-s12-models-of-disability-medical-social-and-rights-b | Models of disability: medical, social, and rights-based | 6 | 6 | 0 | 6 | 6 | 6 | 6 | 6 | interactive | content |
| dc-s13-person-first-and-identity-first-language | Person-first and identity-first language | 6 | 6 | 0 | 6 | 6 | 6 | 6 | 6 | interactive | content |
| dc-s14-disability-etiquette-for-meetings-and-services | Disability etiquette for meetings and services | 6 | 6 | 0 | 6 | 6 | 6 | 6 | 6 | interactive | content |
| dc-s15-understanding-ableism | Understanding ableism | 6 | 6 | 0 | 6 | 6 | 6 | 6 | 6 | interactive | content |
| dc-s16-non-apparent-disabilities | Non-apparent disabilities | 6 | 6 | 0 | 6 | 6 | 6 | 6 | 6 | interactive | content |
| dc-s17-intellectual-and-developmental-disabilities-resp | Intellectual and developmental disabilities: respectful communication | 6 | 6 | 0 | 6 | 6 | 6 | 6 | 6 | interactive | content |
| dc-s18-deaf-deafblind-and-hard-of-hearing-communities | Deaf, DeafBlind, and hard of hearing communities | 6 | 6 | 0 | 6 | 6 | 6 | 6 | 6 | interactive | content |
| dc-s19-blind-and-low-vision-access | Blind and low vision access | 6 | 6 | 0 | 6 | 6 | 6 | 6 | 6 | interactive | content |
| dc-s2-the-dhs-equity-policy-for-staff | The DHS Equity Policy for staff | 6 | 6 | 0 | 6 | 6 | 1 | 6 | 6 | interactive | content |
| dc-s20-mental-health-and-stigma | Mental health and stigma | 6 | 6 | 0 | 6 | 6 | 6 | 6 | 6 | interactive | content |
| dc-s21-person-centered-practices-in-minnesota | Person-centered practices in Minnesota | 6 | 6 | 0 | 6 | 6 | 6 | 6 | 6 | interactive | content |
| dc-s22-informed-choice-in-plain-language | Informed choice in plain language | 6 | 6 | 0 | 6 | 6 | 6 | 6 | 6 | interactive | content |
| dc-s23-minnesota-s-olmstead-plan-for-staff | Minnesota's Olmstead Plan for staff | 6 | 6 | 0 | 6 | 6 | 6 | 6 | 6 | interactive | content |
| dc-s24-integrated-settings-and-community-living | Integrated settings and community living | 6 | 6 | 0 | 6 | 6 | 6 | 6 | 6 | interactive | content |
| dc-s25-employment-first-for-staff | Employment First for staff | 6 | 6 | 0 | 6 | 6 | 6 | 6 | 6 | interactive | content |
| dc-s26-positive-supports-for-staff | Positive supports for staff | 6 | 6 | 0 | 6 | 6 | 6 | 6 | 6 | interactive | content |
| dc-s27-dignity-of-risk | Dignity of risk | 6 | 6 | 0 | 6 | 6 | 6 | 6 | 6 | interactive | content |
| dc-s28-supported-decision-making-basics | Supported decision-making basics | 6 | 6 | 0 | 6 | 6 | 6 | 6 | 6 | interactive | content |
| dc-s29-culturally-responsive-person-centered-planning | Culturally responsive person-centered planning | 6 | 6 | 0 | 6 | 6 | 6 | 6 | 6 | interactive | content |
| dc-s3-equity-vs-equality | Equity vs. equality | 6 | 6 | 0 | 6 | 6 | 6 | 6 | 6 | interactive | content |
| dc-s30-rights-of-people-receiving-services | Rights of people receiving services | 6 | 6 | 0 | 6 | 6 | 6 | 6 | 6 | interactive | content |
| dc-s31-cultural-humility-in-public-service | Cultural humility in public service | 6 | 6 | 0 | 6 | 6 | 6 | 6 | 6 | interactive | content |
| dc-s32-how-culture-shapes-views-of-disability | How culture shapes views of disability | 6 | 6 | 0 | 6 | 6 | 6 | 6 | 6 | interactive | content |
| dc-s33-working-respectfully-with-somali-communities | Working respectfully with Somali communities | 6 | 6 | 0 | 6 | 6 | 6 | 6 | 6 | interactive | content |
| dc-s34-working-respectfully-with-hmong-communities | Working respectfully with Hmong communities | 6 | 6 | 0 | 6 | 6 | 6 | 6 | 6 | interactive | content |
| dc-s35-working-respectfully-with-latino-communities | Working respectfully with Latino communities | 6 | 6 | 0 | 6 | 6 | 6 | 6 | 6 | interactive | content |
| dc-s36-working-respectfully-with-karen-and-other-burmes | Working respectfully with Karen and other Burmese communities | 6 | 6 | 0 | 6 | 6 | 6 | 6 | 6 | interactive | content |
| dc-s37-working-respectfully-with-oromo-and-ethiopian-co | Working respectfully with Oromo and Ethiopian communities | 6 | 6 | 0 | 6 | 6 | 6 | 6 | 6 | interactive | content |
| dc-s38-working-respectfully-with-african-american-commu | Working respectfully with African American communities | 6 | 6 | 0 | 6 | 6 | 6 | 6 | 6 | interactive | content |
| dc-s39-working-respectfully-with-vietnamese-russian-and | Working respectfully with Vietnamese, Russian, and Ukrainian-speaking communities | 6 | 6 | 0 | 6 | 6 | 6 | 6 | 6 | interactive | content |
| dc-s4-key-deia-terms-in-plain-language | Key People, Access and Culture terms in plain language | 6 | 6 | 0 | 6 | 6 | 6 | 6 | 6 | interactive | content |
| dc-s40-immigration-status-and-fear-of-systems | Immigration status and fear of systems | 6 | 6 | 0 | 6 | 6 | 6 | 6 | 6 | interactive | content |
| dc-s5-how-systems-create-unequal-outcomes | How systems create unequal outcomes | 6 | 6 | 0 | 6 | 6 | 6 | 6 | 6 | interactive | content |
| dc-s51-language-access-rights-and-duties | Language access rights and duties | 6 | 6 | 0 | 6 | 6 | 6 | 6 | 6 | interactive | content |
| dc-s52-working-with-interpreters | Working with interpreters | 6 | 6 | 0 | 6 | 6 | 6 | 6 | 6 | interactive | content |
| dc-s53-requesting-translations-at-dhs | Requesting translations at DHS | 6 | 6 | 0 | 6 | 6 | 6 | 6 | 6 | interactive | content |
| dc-s54-writing-for-translation | Writing for translation | 6 | 6 | 0 | 6 | 6 | 6 | 6 | 6 | interactive | content |
| dc-s55-plain-language-basics | Plain language basics | 6 | 6 | 0 | 6 | 6 | 6 | 6 | 6 | interactive | content |
| dc-s56-plain-language-for-policy-and-bulletins | Plain language for policy and bulletins | 6 | 6 | 0 | 6 | 6 | 6 | 6 | 6 | interactive | content |
| dc-s57-easy-read-and-accessible-formats | Easy Read and accessible formats | 6 | 6 | 0 | 6 | 6 | 6 | 6 | 6 | interactive | content |
| dc-s58-explaining-acronyms-and-program-terms | Explaining acronyms and program terms | 6 | 6 | 0 | 6 | 6 | 6 | 6 | 6 | interactive | content |
| dc-s59-accessible-and-respectful-phone-and-email-commun | Accessible and respectful phone and email communication | 6 | 6 | 0 | 6 | 6 | 6 | 6 | 6 | interactive | content |
| dc-s6-your-role-in-equity-whatever-your-job | Your role in equity, whatever your job | 6 | 6 | 0 | 6 | 6 | 6 | 6 | 6 | interactive | content |
| dc-s60-linguistic-bias-at-work | Linguistic bias at work | 6 | 6 | 0 | 6 | 6 | 6 | 6 | 6 | interactive | content |
| dc-s61-why-digital-accessibility-matters | Why digital accessibility matters | 6 | 6 | 0 | 6 | 6 | 6 | 6 | 6 | interactive | content |
| dc-s62-accessible-word-documents | Accessible Word documents | 6 | 6 | 0 | 6 | 6 | 6 | 6 | 6 | interactive | content |
| dc-s63-accessible-powerpoint-presentations | Accessible PowerPoint presentations | 6 | 6 | 0 | 6 | 6 | 6 | 6 | 6 | interactive | content |
| dc-s64-accessible-excel-workbooks | Accessible Excel workbooks | 6 | 6 | 0 | 6 | 6 | 6 | 6 | 6 | interactive | content |
| dc-s65-accessible-pdfs | Accessible PDFs | 6 | 6 | 0 | 6 | 6 | 6 | 6 | 6 | interactive | content |
| dc-s66-writing-helpful-alt-text | Writing helpful alt text | 6 | 6 | 0 | 6 | 6 | 6 | 6 | 6 | interactive | content |
| dc-s67-color-contrast-and-visual-design | Color, contrast, and visual design | 6 | 6 | 0 | 6 | 6 | 6 | 6 | 6 | interactive | content |
| dc-s68-accessible-meetings-in-teams | Accessible meetings in Teams | 6 | 6 | 0 | 6 | 6 | 6 | 6 | 6 | interactive | content |
| dc-s69-accessible-video-and-audio | Accessible video and audio | 6 | 6 | 0 | 6 | 6 | 6 | 6 | 6 | interactive | content |
| dc-s7-protected-classes-under-the-minnesota-human-righ | Protected classes under the Minnesota Human Rights Act | 6 | 6 | 0 | 6 | 6 | 6 | 6 | 6 | interactive | content |
| dc-s70-using-accessibility-checkers | Using accessibility checkers | 6 | 6 | 0 | 6 | 6 | 6 | 6 | 6 | interactive | content |
| dc-s71-understanding-implicit-bias | Checking assumptions before they become decisions | 6 | 6 | 0 | 6 | 6 | 6 | 6 | 6 | interactive | content |
| dc-s72-bias-in-everyday-decisions | Bias in everyday decisions | 6 | 6 | 0 | 6 | 6 | 6 | 6 | 6 | interactive | content |
| dc-s73-recognizing-microaggressions | Recognizing microaggressions | 6 | 6 | 0 | 6 | 6 | 6 | 6 | 6 | interactive | content |
| dc-s74-responding-to-microaggressions-as-a-bystander | Responding to microaggressions as a bystander | 6 | 6 | 0 | 6 | 6 | 6 | 6 | 6 | interactive | content |
| dc-s75-when-you-ve-caused-harm-apologizing-well | When you've caused harm: apologizing well | 6 | 6 | 0 | 6 | 6 | 6 | 6 | 6 | interactive | content |
| dc-s76-inclusive-meetings | Inclusive meetings | 6 | 6 | 0 | 6 | 6 | 6 | 6 | 6 | interactive | content |
| dc-s77-inclusive-language-at-work | Inclusive language at work | 6 | 6 | 0 | 6 | 6 | 6 | 6 | 6 | interactive | content |
| dc-s78-pronouns-and-gender-inclusion | Pronouns and gender inclusion | 6 | 6 | 0 | 6 | 6 | 6 | 6 | 6 | interactive | content |
| dc-s79-religious-and-cultural-inclusion-at-work | Religious and cultural inclusion at work | 6 | 6 | 0 | 6 | 6 | 6 | 6 | 6 | interactive | content |
| dc-s8-executive-order-23-12-for-staff | Executive Order 23-12 for staff | 6 | 6 | 0 | 6 | 6 | 6 | 6 | 6 | interactive | content |
| dc-s80-belonging-on-hybrid-teams | Belonging on hybrid teams | 6 | 6 | 0 | 6 | 6 | 6 | 6 | 6 | interactive | content |
| dc-s81-the-respectful-workplace-policy-for-staff | The Respectful Workplace Policy for staff | 6 | 6 | 0 | 6 | 6 | 6 | 6 | 6 | interactive | content |
| dc-s82-discrimination-harassment-and-retaliation-know-y | Discrimination, harassment, and retaliation: know your rights | 6 | 6 | 0 | 6 | 6 | 6 | 6 | 6 | interactive | content |
| dc-s83-requesting-a-reasonable-accommodation | Requesting a reasonable accommodation | 6 | 6 | 0 | 6 | 6 | 6 | 6 | 6 | interactive | content |
| dc-s84-supporting-a-coworker-with-a-disability | Supporting a coworker with a disability | 6 | 6 | 0 | 6 | 6 | 6 | 6 | 6 | interactive | content |
| dc-s85-navigating-conflict-across-difference | Navigating conflict across difference | 6 | 6 | 0 | 6 | 6 | 6 | 6 | 6 | interactive | content |
| dc-s86-giving-and-receiving-feedback-across-cultures | Giving and receiving feedback across cultures | 6 | 6 | 0 | 6 | 6 | 6 | 6 | 6 | interactive | content |
| dc-s87-intercultural-development-for-staff | Intercultural development for staff | 6 | 6 | 0 | 6 | 6 | 6 | 6 | 6 | interactive | content |
| dc-s88-cultural-intelligence-cq-in-daily-work | Cultural intelligence in daily work | 6 | 6 | 0 | 6 | 6 | 6 | 6 | 6 | interactive | content |
| dc-s89-talking-about-race-at-work | Talking about race at work | 6 | 6 | 0 | 6 | 6 | 6 | 6 | 6 | interactive | content |
| dc-s9-intersectionality-in-everyday-work | Intersectionality in everyday work | 6 | 6 | 0 | 6 | 6 | 6 | 6 | 6 | interactive | content |
| dc-s90-being-an-effective-ally | Being an effective ally | 6 | 6 | 0 | 6 | 6 | 6 | 6 | 6 | interactive | content |
| dc-s91-using-an-equity-lens-in-your-work | Using an equity lens in your work | 6 | 6 | 0 | 6 | 6 | 6 | 6 | 6 | interactive | content |
| dc-s92-equity-in-policy-writing-and-guidance | Equity in policy writing and guidance | 6 | 6 | 0 | 6 | 6 | 6 | 6 | 6 | interactive | content |
| dc-s93-equity-in-data-analysis | Equity in data analysis | 6 | 6 | 0 | 6 | 6 | 6 | 6 | 6 | interactive | content |
| dc-s94-understanding-disparities-in-hcbs-access | Understanding disparities in HCBS access | 6 | 6 | 0 | 6 | 6 | 1 | 6 | 6 | interactive | content |
| dc-s95-hearing-community-voices | Hearing community voices | 6 | 6 | 0 | 6 | 6 | 6 | 6 | 6 | interactive | content |
| dc-s96-equity-in-provider-and-lead-agency-communication | Equity in provider and lead agency communication | 6 | 6 | 0 | 6 | 6 | 6 | 6 | 6 | interactive | content |
| dc-s97-equity-in-training-design | Equity in training design | 6 | 6 | 0 | 6 | 6 | 6 | 6 | 6 | interactive | content |
| dc-s98-trauma-informed-practice-for-staff | Trauma-informed practice for staff | 6 | 6 | 0 | 6 | 6 | 6 | 6 | 6 | interactive | content |
| dc-t1-what-makes-a-dsd-team-inclusive | What makes a DSD team inclusive | 6 | 6 | 0 | 6 | 6 | 1 | 6 | 6 | interactive | content |
| dc-t10-connecting-team-culture-to-the-people-dsd-serves | Connecting team culture to the people DSD serves | 6 | 6 | 0 | 6 | 6 | 1 | 6 | 6 | interactive | content |
| dc-t100-keeping-culture-strong-through-turnover-and-chan | Keeping culture strong through turnover and change | 6 | 6 | 0 | 6 | 6 | 1 | 6 | 6 | interactive | content |
| dc-t11-building-trust-on-a-team | Building trust on a team | 6 | 6 | 0 | 6 | 6 | 1 | 6 | 6 | interactive | content |
| dc-t12-psychological-safety-for-team-members | Psychological safety for team members | 6 | 6 | 0 | 6 | 6 | 1 | 6 | 6 | interactive | content |
| dc-t13-creating-psychological-safety-as-a-leader | Creating psychological safety as a leader | 6 | 6 | 0 | 6 | 6 | 1 | 6 | 6 | interactive | content |
| dc-t14-welcoming-new-team-members | Welcoming new team members | 6 | 6 | 0 | 6 | 6 | 1 | 6 | 6 | interactive | content |
| dc-t15-including-quieter-voices | Including quieter voices | 6 | 6 | 0 | 6 | 6 | 1 | 6 | 6 | interactive | content |
| dc-t16-belonging-for-employees-with-disabilities | Belonging for employees with disabilities | 6 | 6 | 0 | 6 | 6 | 1 | 6 | 6 | interactive | content |
| dc-t17-belonging-across-race-culture-and-language | Belonging across race, culture, and language | 6 | 6 | 0 | 6 | 6 | 1 | 6 | 6 | interactive | content |
| dc-t18-being-the-only-one-on-a-team | Being the only one on a team | 6 | 6 | 0 | 6 | 6 | 1 | 6 | 6 | interactive | content |
| dc-t19-rebuilding-trust-after-a-setback | Rebuilding trust after a setback | 6 | 6 | 0 | 6 | 6 | 1 | 6 | 6 | interactive | content |
| dc-t2-culture-is-what-we-do-every-day | Culture is what we do every day | 6 | 6 | 0 | 6 | 6 | 1 | 6 | 6 | interactive | content |
| dc-t20-trust-during-uncertainty-and-change | Trust during uncertainty and change | 6 | 6 | 0 | 6 | 6 | 1 | 6 | 6 | interactive | content |
| dc-t21-how-teams-form-and-grow | How teams form and grow | 6 | 6 | 0 | 6 | 6 | 1 | 6 | 6 | interactive | content |
| dc-t22-launching-a-new-team-or-workgroup | Launching a new team or workgroup | 6 | 6 | 0 | 6 | 6 | 1 | 6 | 6 | interactive | content |
| dc-t23-writing-a-team-agreement | Writing a team agreement | 6 | 6 | 0 | 6 | 6 | 1 | 6 | 6 | interactive | content |
| dc-t24-clarifying-roles-and-responsibilities | Clarifying roles and responsibilities | 6 | 6 | 0 | 6 | 6 | 1 | 6 | 6 | interactive | content |
| dc-t25-fair-distribution-of-work | Fair distribution of work | 6 | 6 | 0 | 6 | 6 | 1 | 6 | 6 | interactive | content |
| dc-t26-recognizing-hidden-and-invisible-work | Recognizing hidden and invisible work | 6 | 6 | 0 | 6 | 6 | 1 | 6 | 6 | interactive | content |
| dc-t27-strengths-based-teams | Strengths-based teams | 6 | 6 | 0 | 6 | 6 | 1 | 6 | 6 | interactive | content |
| dc-t28-inclusive-goal-setting | Inclusive goal setting | 6 | 6 | 0 | 6 | 6 | 1 | 6 | 6 | interactive | content |
| dc-t29-team-charters-for-cross-unit-projects | Team charters for cross-unit projects | 6 | 6 | 0 | 6 | 6 | 1 | 6 | 6 | interactive | content |
| dc-t3-belonging-at-work-what-it-is-and-why-it-matters | Belonging at work: what it is and why it matters | 6 | 6 | 0 | 6 | 6 | 1 | 6 | 6 | interactive | content |
| dc-t30-closing-out-a-project-well | Closing out a project well | 6 | 6 | 0 | 6 | 6 | 1 | 6 | 6 | interactive | content |
| dc-t31-communication-styles-at-work | Communication styles at work | 6 | 6 | 0 | 6 | 6 | 1 | 6 | 6 | interactive | content |
| dc-t32-listening-to-understand | Listening to understand | 6 | 6 | 0 | 6 | 6 | 1 | 6 | 6 | interactive | content |
| dc-t33-cultural-differences-in-team-communication | Cultural differences in team communication | 6 | 6 | 0 | 6 | 6 | 1 | 6 | 6 | interactive | content |
| dc-t34-clear-and-kind-written-communication | Clear and kind written communication | 6 | 6 | 0 | 6 | 6 | 1 | 6 | 6 | interactive | content |
| dc-t35-tone-in-digital-messages | Tone in digital messages | 6 | 6 | 0 | 6 | 6 | 1 | 6 | 6 | interactive | content |
| dc-t36-communicating-with-colleagues-who-use-english-as | Communicating with colleagues who use English as an additional language | 6 | 6 | 0 | 6 | 6 | 1 | 6 | 6 | interactive | content |
| dc-t37-accessible-team-communication | Accessible team communication | 6 | 6 | 0 | 6 | 6 | 1 | 6 | 6 | interactive | content |
| dc-t38-checking-assumptions-before-you-react | Checking assumptions before you react | 6 | 6 | 0 | 6 | 6 | 1 | 6 | 6 | interactive | content |
| dc-t39-sharing-difficult-news-with-a-team | Sharing difficult news with a team | 6 | 6 | 0 | 6 | 6 | 1 | 6 | 6 | interactive | content |
| dc-t4-respectful-workplace-policy-in-team-life | Respectful Workplace Policy in team life | 6 | 6 | 0 | 6 | 6 | 1 | 6 | 6 | interactive | content |
| dc-t40-asking-for-and-offering-help | Asking for and offering help | 6 | 6 | 0 | 6 | 6 | 1 | 6 | 6 | interactive | content |
| dc-t41-planning-inclusive-meetings | Planning inclusive meetings | 6 | 6 | 0 | 6 | 6 | 1 | 6 | 6 | interactive | content |
| dc-t42-facilitating-meetings-where-everyone-contributes | Facilitating meetings where everyone contributes | 6 | 6 | 0 | 6 | 6 | 1 | 6 | 6 | interactive | content |
| dc-t43-accessible-meetings-for-all-abilities | Accessible meetings for all abilities | 6 | 6 | 0 | 6 | 6 | 1 | 6 | 6 | interactive | content |
| dc-t44-rotating-meeting-roles | Rotating meeting roles | 6 | 6 | 0 | 6 | 6 | 1 | 6 | 6 | interactive | content |
| dc-t45-making-decisions-together | Making decisions together | 6 | 6 | 0 | 6 | 6 | 1 | 6 | 6 | interactive | content |
| dc-t46-being-clear-about-how-a-decision-will-be-made | Being clear about how a decision will be made | 6 | 6 | 0 | 6 | 6 | 1 | 6 | 6 | interactive | content |
| dc-t47-disagreeing-well-in-meetings | Disagreeing well in meetings | 6 | 6 | 0 | 6 | 6 | 1 | 6 | 6 | interactive | content |
| dc-t48-avoiding-groupthink | Avoiding groupthink | 6 | 6 | 0 | 6 | 6 | 1 | 6 | 6 | interactive | content |
| dc-t49-following-up-so-meetings-lead-to-action | Following up so meetings lead to action | 6 | 6 | 0 | 6 | 6 | 1 | 6 | 6 | interactive | content |
| dc-t5-naming-your-team-s-unwritten-rules | Naming your team's unwritten rules | 6 | 6 | 0 | 6 | 6 | 1 | 6 | 6 | interactive | content |
| dc-t50-fewer-better-meetings | Fewer, better meetings | 6 | 6 | 0 | 6 | 6 | 1 | 6 | 6 | interactive | content |
| dc-t51-working-well-on-a-hybrid-team | Working well on a hybrid team | 6 | 6 | 0 | 6 | 6 | 1 | 6 | 6 | interactive | content |
| dc-t52-telework-at-the-state-of-minnesota | Telework at the State of Minnesota | 6 | 6 | 0 | 6 | 6 | 1 | 6 | 6 | interactive | content |
| dc-t53-leading-hybrid-teams-fairly | Leading hybrid teams fairly | 6 | 6 | 0 | 6 | 6 | 1 | 6 | 6 | interactive | content |
| dc-t54-hybrid-meeting-practices | Hybrid meeting practices | 6 | 6 | 0 | 6 | 6 | 1 | 6 | 6 | interactive | content |
| dc-t55-building-connection-on-a-hybrid-team | Building connection on a hybrid team | 6 | 6 | 0 | 6 | 6 | 1 | 6 | 6 | interactive | content |
| dc-t56-team-norms-for-chat-email-and-response-times | Team norms for chat, email, and response times | 6 | 6 | 0 | 6 | 6 | 1 | 6 | 6 | interactive | content |
| dc-t57-onboarding-new-employees-on-hybrid-teams | Onboarding new employees on hybrid teams | 6 | 6 | 0 | 6 | 6 | 1 | 6 | 6 | interactive | content |
| dc-t58-visibility-and-fairness-in-hybrid-work | Visibility and fairness in hybrid work | 6 | 6 | 0 | 6 | 6 | 1 | 6 | 6 | interactive | content |
| dc-t59-accessibility-in-microsoft-teams | Accessibility in Microsoft Teams | 6 | 6 | 0 | 6 | 6 | 1 | 6 | 6 | interactive | content |
| dc-t6-team-values-that-guide-real-decisions | Team values that guide real decisions | 6 | 6 | 0 | 6 | 6 | 1 | 6 | 6 | interactive | content |
| dc-t60-respecting-boundaries-and-time | Respecting boundaries and time | 6 | 6 | 0 | 6 | 6 | 1 | 6 | 6 | interactive | content |
| dc-t61-healthy-conflict-on-teams | Healthy conflict on teams | 6 | 6 | 0 | 6 | 6 | 1 | 6 | 6 | interactive | content |
| dc-t62-early-conversations-before-conflict-grows | Early conversations before conflict grows | 6 | 6 | 0 | 6 | 6 | 1 | 6 | 6 | interactive | content |
| dc-t63-peer-to-peer-feedback | Peer-to-peer feedback | 6 | 6 | 0 | 6 | 6 | 1 | 6 | 6 | interactive | content |
| dc-t64-feedback-across-power-differences | Feedback across power differences | 6 | 6 | 0 | 6 | 6 | 1 | 6 | 6 | interactive | content |
| dc-t65-separating-intent-and-impact | Separating intent and impact | 6 | 6 | 0 | 6 | 6 | 1 | 6 | 6 | interactive | content |
| dc-t66-supporting-a-team-after-a-harmful-incident | Supporting a team after a harmful incident | 6 | 6 | 0 | 6 | 6 | 1 | 6 | 6 | interactive | content |
| dc-t67-team-repair-conversations | Team repair conversations | 6 | 6 | 0 | 6 | 6 | 1 | 6 | 6 | interactive | content |
| dc-t68-when-to-seek-outside-help | When to seek outside help | 6 | 6 | 0 | 6 | 6 | 1 | 6 | 6 | interactive | content |
| dc-t69-conflict-between-teams-and-units | Conflict between teams and units | 6 | 6 | 0 | 6 | 6 | 1 | 6 | 6 | interactive | content |
| dc-t7-everyone-shapes-culture-not-just-leaders | Everyone shapes culture, not just leaders | 6 | 6 | 0 | 6 | 6 | 1 | 6 | 6 | interactive | content |
| dc-t70-gossip-cliques-and-exclusion | Gossip, cliques, and exclusion | 6 | 6 | 0 | 6 | 6 | 1 | 6 | 6 | interactive | content |
| dc-t71-how-dsd-is-organized-and-how-the-work-connects | How DSD is organized and how the work connects | 6 | 6 | 0 | 6 | 6 | 1 | 6 | 6 | interactive | content |
| dc-t72-dsd-within-adsa | DSD within ADSA | 6 | 6 | 0 | 6 | 6 | 1 | 6 | 6 | interactive | content |
| dc-t73-breaking-down-silos | Breaking down silos | 6 | 6 | 0 | 6 | 6 | 1 | 6 | 6 | interactive | content |
| dc-t74-shared-ownership-of-cross-unit-work | Shared ownership of cross-unit work | 6 | 6 | 0 | 6 | 6 | 1 | 6 | 6 | interactive | content |
| dc-t75-handoffs-that-work | Handoffs that work | 6 | 6 | 0 | 6 | 6 | 1 | 6 | 6 | interactive | content |
| dc-t76-cross-unit-communication-habits | Cross-unit communication habits | 6 | 6 | 0 | 6 | 6 | 1 | 6 | 6 | interactive | content |
| dc-t77-coordinating-policy-changes-across-units | Coordinating policy changes across units | 6 | 6 | 0 | 6 | 6 | 1 | 6 | 6 | interactive | content |
| dc-t78-communities-of-practice-at-dsd | Communities of practice at DSD | 6 | 6 | 0 | 6 | 6 | 1 | 6 | 6 | interactive | content |
| dc-t79-working-with-shared-services | Working with shared services | 6 | 6 | 0 | 6 | 6 | 1 | 6 | 6 | interactive | content |
| dc-t8-leaders-as-culture-carriers | Leaders as culture carriers | 6 | 6 | 0 | 6 | 6 | 1 | 6 | 6 | interactive | content |
| dc-t80-resolving-cross-unit-priority-conflicts | Resolving cross-unit priority conflicts | 6 | 6 | 0 | 6 | 6 | 1 | 6 | 6 | interactive | content |
| dc-t81-interagency-collaboration-basics | Interagency collaboration basics | 6 | 6 | 0 | 6 | 6 | 1 | 6 | 6 | interactive | content |
| dc-t82-the-olmstead-plan-as-cross-agency-work | The Olmstead Plan as cross-agency work | 6 | 6 | 0 | 6 | 6 | 1 | 6 | 6 | interactive | content |
| dc-t83-partnering-with-counties-and-lead-agencies | Partnering with counties and lead agencies | 6 | 6 | 0 | 6 | 6 | 1 | 6 | 6 | interactive | content |
| dc-t85-working-with-providers-as-partners | Working with providers as partners | 6 | 6 | 0 | 6 | 6 | 1 | 6 | 6 | interactive | content |
| dc-t86-co-designing-with-people-with-disabilities-and-f | Designing with people with disabilities and families | 6 | 6 | 0 | 6 | 6 | 1 | 6 | 6 | interactive | content |
| dc-t87-collaborating-with-community-organizations | Collaborating with community organizations | 6 | 6 | 0 | 6 | 6 | 1 | 6 | 6 | interactive | content |
| dc-t88-managing-power-differences-in-partnerships | Managing power differences in partnerships | 6 | 6 | 0 | 6 | 6 | 1 | 6 | 6 | interactive | content |
| dc-t89-joint-workgroups-and-task-forces | Joint workgroups and task forces | 6 | 6 | 0 | 6 | 6 | 1 | 6 | 6 | interactive | content |
| dc-t9-assessing-your-team-s-culture | Assessing your team's culture | 6 | 6 | 0 | 6 | 6 | 1 | 6 | 6 | interactive | content |
| dc-t90-keeping-partners-informed-and-closing-the-loop | Keeping partners informed and closing the loop | 6 | 6 | 0 | 6 | 6 | 1 | 6 | 6 | interactive | content |
| dc-t91-recognition-that-is-fair-and-meaningful | Recognition that is fair and meaningful | 6 | 6 | 0 | 6 | 6 | 1 | 6 | 6 | interactive | content |
| dc-t92-celebrating-cultural-and-heritage-observances-re | Celebrating cultural and heritage observances respectfully | 6 | 6 | 0 | 6 | 6 | 1 | 6 | 6 | interactive | content |
| dc-t93-employee-resource-groups-at-the-state-of-minneso | Employee resource groups at the State of Minnesota | 6 | 6 | 0 | 6 | 6 | 1 | 6 | 6 | interactive | content |
| dc-t94-mentoring-and-peer-learning | Mentoring and peer learning | 6 | 6 | 0 | 6 | 6 | 1 | 6 | 6 | interactive | content |
| dc-t95-career-growth-conversations | Career growth conversations | 6 | 6 | 0 | 6 | 6 | 1 | 6 | 6 | interactive | content |
| dc-t96-team-wellbeing-and-sustainable-workloads | Team wellbeing and sustainable workloads | 6 | 6 | 0 | 6 | 6 | 1 | 6 | 6 | interactive | content |
| dc-t97-supporting-each-other-through-hard-work | Supporting each other through hard work | 6 | 6 | 0 | 6 | 6 | 1 | 6 | 6 | interactive | content |
| dc-t98-using-engagement-survey-results-with-your-team | Using engagement survey results with your team | 6 | 6 | 0 | 6 | 6 | 1 | 6 | 6 | interactive | content |
| dc-t99-measuring-team-culture-over-time | Measuring team culture over time | 6 | 6 | 0 | 6 | 6 | 1 | 6 | 6 | interactive | content |
| dhs-equity-analysis-toolkit | DHS Equity Analysis Toolkit | 6 | 6 | 0 | 5 | 6 | 2 | 6 | 2 | interactive | content |
| di-access-needs-and-individualized-support | Access Needs and Individualized Support | 4 | 4 | 0 | 1 | 4 | 4 | 2 | 1 | interactive | content |
| di-accessibility-auditing-and-barrier-analysis | Accessibility Auditing and Barrier Analysis | 4 | 4 | 0 | 1 | 4 | 4 | 2 | 2 | interactive | content |
| di-accessibility-basics | Accessibility Basics | 4 | 4 | 0 | 1 | 4 | 4 | 2 | 2 | interactive | content |
| di-accessible-content-and-digital-learning | Accessible Content and Digital Learning Design | 4 | 4 | 0 | 1 | 4 | 4 | 2 | 1 | interactive | content |
| di-accommodations-and-interactive-process | Accommodations and Interactive Problem-Solving | 4 | 4 | 0 | 2 | 4 | 4 | 2 | 2 | interactive | content |
| di-allyship-and-everyday-action | Allyship, Accountability and Everyday Action | 4 | 4 | 0 | 1 | 4 | 4 | 2 | 1 | interactive | content |
| di-capstone-remove-a-real-barrier | Capstone: Remove a Real Barrier | 5 | 5 | 0 | 1 | 5 | 5 | 2 | 1 | interactive | content |
| di-change-management-and-implementation | Change Management and Implementation | 5 | 5 | 0 | 1 | 5 | 5 | 1 | 2 | interactive | content |
| di-co-design-and-lived-experience | Designing With People and Lived Experience | 4 | 4 | 0 | 1 | 4 | 4 | 2 | 1 | interactive | content |
| di-conflict-resolution-and-neurodiversity | Conflict Resolution That Works for Neurodivergent Staff | 5 | 5 | 0 | 1 | 5 | 2 | 2 | 2 | interactive | content |
| di-de-escalation-without-coercion | De-escalation Without Coercion | 5 | 5 | 0 | 1 | 5 | 5 | 3 | 1 | interactive | content |
| di-disability-data-privacy-and-measurement | Disability Data, Privacy and Equity Measurement | 5 | 5 | 0 | 1 | 5 | 5 | 1 | 2 | interactive | content |
| di-disability-diversity-belonging | Disability, Diversity and Belonging | 4 | 4 | 0 | 1 | 4 | 4 | 1 | 1 | interactive | content |
| di-facilitation-and-peer-learning | Facilitation and Peer Learning | 4 | 4 | 0 | 1 | 4 | 4 | 1 | 2 | interactive | content |
| di-governance-accountability-resourcing | Governance, Accountability and Resourcing | 5 | 5 | 0 | 1 | 5 | 5 | 1 | 1 | interactive | content |
| di-inclusive-communication | Inclusive Communication Across Disabilities | 5 | 5 | 0 | 2 | 5 | 5 | 2 | 2 | interactive | content |
| di-inclusive-meetings-events-learning | Inclusive Meetings, Events and Learning | 5 | 5 | 0 | 1 | 5 | 5 | 3 | 1 | interactive | content |
| di-inclusive-policy-procurement-technology | Inclusive Policy, Procurement and Technology | 5 | 5 | 0 | 1 | 5 | 5 | 2 | 1 | interactive | content |
| di-inclusive-supervision-and-team-culture | Inclusive Supervision and Team Culture | 5 | 5 | 0 | 1 | 5 | 5 | 1 | 2 | interactive | content |
| di-language-and-respectful-interaction | Language, Etiquette and Respectful Interaction | 4 | 4 | 0 | 1 | 4 | 4 | 2 | 2 | interactive | content |
| di-leadership-case-for-inclusion | The Leadership Case for Disability Inclusion | 4 | 4 | 0 | 1 | 4 | 4 | 1 | 1 | interactive | content |
| di-measuring-culture-and-sustained-progress | Measuring Culture and Sustained Progress | 4 | 4 | 0 | 1 | 4 | 4 | 1 | 1 | interactive | content |
| di-models-and-perspectives | Disability Models and Perspectives | 4 | 4 | 0 | 1 | 4 | 4 | 1 | 2 | interactive | content |
| di-rights-policy-and-organizational-duties | Disability Rights, Policy and Organizational Duties | 4 | 4 | 0 | 1 | 4 | 4 | 1 | 1 | interactive | content |
| di-trauma-informed-culturally-responsive-practice | Trauma-Informed and Culturally Responsive Disability Practice | 5 | 5 | 0 | 1 | 5 | 5 | 2 | 1 | interactive | content |
| disability-and-language | Disability and Language Together | 4 | 2 | 0 | 0 | 4 | 0 | 0 | 0 | interactive | content |
| div-a01-aversive-racism | Aversive Racism and Discrimination Under Ambiguity | 4 | 4 | 0 | 0 | 4 | 4 | 0 | 0 | interactive | content |
| div-a02-whiteness-institutional-norm | Whiteness as an Institutional Norm: A Critical Examination | 4 | 4 | 0 | 0 | 4 | 4 | 0 | 0 | interactive | content |
| div-a03-intersectional-discrimination | Intersectional Discrimination: Advanced Case Analysis | 4 | 4 | 0 | 0 | 4 | 4 | 0 | 0 | interactive | content |
| div-a04-epistemic-injustice | Epistemic Injustice: Whose Knowledge Counts? | 4 | 4 | 0 | 0 | 4 | 4 | 0 | 0 | interactive | content |
| div-a05-racial-battle-fatigue | Racial Battle Fatigue and Cumulative Identity-Related Stress | 4 | 4 | 0 | 0 | 4 | 4 | 0 | 0 | interactive | content |
| div-a06-restorative-identity-harm | Restorative Responses to Identity-Based Harm | 4 | 4 | 0 | 0 | 4 | 4 | 0 | 0 | interactive | content |
| div-a07-networks-opportunity-hoarding | Social Networks, Homophily, and Opportunity Hoarding | 4 | 4 | 0 | 0 | 4 | 4 | 0 | 0 | interactive | content |
| div-a08-bias-reduction-interventions | Designing and Testing Bias-Reduction Interventions | 4 | 4 | 0 | 0 | 4 | 4 | 0 | 0 | interactive | content |
| div-a09-intergroup-contact | Intergroup Contact: Conditions, Power, and Unintended Effects | 4 | 4 | 0 | 0 | 4 | 4 | 0 | 0 | interactive | content |
| div-a10-moral-exclusion-dehumanization | Moral Exclusion, Dehumanization, and Rehumanization | 4 | 4 | 0 | 0 | 4 | 4 | 0 | 0 | interactive | content |
| div-a11-white-supremacy-culture | White Supremacy Culture: Examine Workplace Norms | 4 | 4 | 0 | 0 | 4 | 1 | 0 | 0 | interactive | content |
| div-f01-white-privilege | Unequal Starting Points: Seeing Advantages You Did Not Have to Earn | 4 | 4 | 0 | 0 | 4 | 1 | 0 | 0 | interactive | content |
| div-f02-microaggressions | Microaggressions: Recognition, Intent, and Impact | 4 | 4 | 0 | 0 | 4 | 1 | 0 | 0 | interactive | content |
| div-f03-intercultural-communication | Intercultural Communication Fundamentals | 4 | 4 | 0 | 0 | 4 | 1 | 0 | 0 | interactive | content |
| div-f04-cultural-values | Cultural Values and Worldviews | 4 | 4 | 0 | 0 | 4 | 1 | 0 | 0 | interactive | content |
| div-f05-implicit-bias-iat | Checking Assumptions in Everyday Decisions | 4 | 4 | 0 | 0 | 4 | 1 | 0 | 0 | interactive | content |
| div-f06-social-identity | Social Identity, Group Membership, and Belonging | 4 | 4 | 0 | 0 | 4 | 1 | 0 | 0 | interactive | content |
| div-f07-stereotypes-prejudice-discrimination | Stereotypes, Prejudice, and Discrimination: Understanding the Differences | 4 | 4 | 0 | 0 | 4 | 1 | 0 | 0 | interactive | content |
| div-f08-ethnocentrism | Ethnocentrism: When My Normal Becomes the Standard | 4 | 4 | 0 | 0 | 4 | 1 | 0 | 0 | interactive | content |
| div-f09-intersectionality | Intersectionality: Understanding Overlapping Experiences | 4 | 4 | 0 | 0 | 4 | 1 | 0 | 0 | interactive | content |
| div-f10-equality-equity-fairness | Equality, Equity, and Fairness: A Conceptual Introduction | 4 | 4 | 0 | 0 | 4 | 1 | 0 | 0 | interactive | content |
| div-i01-microinterventions | Responding to Microaggressions: Microintervention Practice | 4 | 4 | 0 | 0 | 4 | 1 | 0 | 0 | interactive | content |
| div-i02-ambiguous-bias | Bias in Ambiguous Situations: Attribution, Confirmation, and Affinity | 4 | 4 | 0 | 0 | 4 | 1 | 0 | 0 | interactive | content |
| div-i03-identity-safety | Stereotype Threat and Identity Safety | 4 | 4 | 0 | 0 | 4 | 1 | 0 | 0 | interactive | content |
| div-i04-code-switching | Code-Switching, Identity Concealment, and Authenticity | 4 | 4 | 0 | 0 | 4 | 1 | 0 | 0 | interactive | content |
| div-i05-colorism | Colorism and Skin-Tone Bias | 4 | 4 | 0 | 0 | 4 | 1 | 0 | 0 | interactive | content |
| div-i06-classism | Social Class, Classism, and the Myth of a Level Playing Field | 4 | 4 | 0 | 0 | 4 | 1 | 0 | 0 | interactive | content |
| div-i07-gender-double-binds | Gender Stereotypes and Double Binds | 4 | 4 | 0 | 0 | 4 | 1 | 0 | 0 | interactive | content |
| div-i08-racial-socialization | Racial Socialization: How We Learn Messages About Race | 4 | 4 | 0 | 0 | 4 | 1 | 0 | 0 | interactive | content |
| div-i09-accent-bias | Accent Bias, Linguistic Prejudice, and Credibility | 4 | 4 | 0 | 0 | 4 | 1 | 0 | 0 | interactive | content |
| div-i10-receiving-feedback | Receiving Feedback About Bias Without Deflection | 4 | 4 | 0 | 0 | 4 | 1 | 0 | 0 | interactive | content |
| dsd-01-minnesota-service-system | Foundations of Disability Services in Minnesota | 5 | 5 | 0 | 3 | 5 | 2 | 2 | 1 | interactive | content |
| dsd-02-service-coordination-navigation | Service Coordination and Navigation | 4 | 4 | 0 | 2 | 4 | 1 | 1 | 1 | interactive | content |
| dsd-03-self-direction-independent-living | Self-Direction and Independent Living | 5 | 5 | 0 | 1 | 5 | 2 | 2 | 2 | interactive | content |
| dsd-04-personal-outcomes-quality | Personal Outcomes and Quality of Life | 4 | 4 | 0 | 1 | 4 | 1 | 1 | 1 | interactive | content |
| dsd-05-customized-employment | Customized and Competitive Integrated Employment | 5 | 5 | 0 | 1 | 5 | 2 | 1 | 2 | interactive | content |
| dsd-06-benefits-assets-economic | Benefits, Assets and Economic Stability | 4 | 4 | 0 | 1 | 4 | 1 | 1 | 1 | interactive | content |
| dsd-07-executive-function-strengths | Executive Function, Strengths and Support Design | 4 | 4 | 0 | 1 | 4 | 1 | 1 | 1 | interactive | content |
| dsd-08-brain-injury-practice | Brain Injury: Practice Essentials | 5 | 5 | 0 | 1 | 5 | 2 | 1 | 2 | interactive | content |
| dsd-09-aging-health-access | Aging, Health and Access | 5 | 5 | 0 | 1 | 5 | 2 | 1 | 2 | interactive | content |
| dsd-10-early-adversity-resilience | Early Adversity, Resilience and Service Response | 4 | 4 | 0 | 1 | 4 | 2 | 1 | 1 | interactive | content |
| dsd-11-community-mapping-belonging | Community Mapping and Belonging | 4 | 4 | 0 | 1 | 4 | 1 | 1 | 1 | interactive | content |
| dsd-12-communication-methods | Communication Methods and Access | 5 | 5 | 0 | 1 | 5 | 2 | 2 | 1 | interactive | content |
| dsd-13-coaching-direct-support | Coaching and Supervising Direct Support | 5 | 5 | 0 | 1 | 5 | 2 | 1 | 1 | interactive | content |
| dsd-co-occurring-substance-use | Co-occurring Substance Use and Disability | 4 | 4 | 0 | 0 | 4 | 1 | 0 | 0 | interactive | content |
| dsd-housing-instability | Housing Instability, Homelessness and Service Access | 4 | 4 | 0 | 0 | 4 | 1 | 0 | 0 | interactive | content |
| dsd-justice-involvement-reentry | Justice Involvement, Reentry and Service Access | 4 | 4 | 0 | 0 | 4 | 1 | 0 | 0 | interactive | content |
| dsd-leading-system-change | Leading System Change in Disability Services | 4 | 4 | 0 | 0 | 4 | 1 | 0 | 0 | interactive | content |
| dsd-mental-health-psychiatric-disability | Mental Health and Psychiatric Disability in Disability Services | 4 | 4 | 0 | 0 | 4 | 1 | 0 | 0 | interactive | content |
| dsd-positive-supports | Positive Supports and Reducing Restrictive Practices | 4 | 4 | 0 | 0 | 4 | 1 | 0 | 0 | interactive | content |
| ei-conversations-and-leadership | Emotional Intelligence in Conversations, Teams, and Leadership | 7 | 7 | 0 | 0 | 7 | 0 | 7 | 0 | interactive | content |
| ei-understanding-emotions | Emotional Intelligence: Understanding Emotions and Choosing a Response | 7 | 7 | 0 | 0 | 7 | 0 | 7 | 0 | interactive | content |
| employee-life-cycle-as-a-system | The Employee Life Cycle as a System | 8 | 6 | 0 | 1 | 8 | 1 | 0 | 2 | interactive | content |
| employee-viewpoint-and-wellbeing-surveys | Employee Viewpoint and Well-Being Surveys | 4 | 2 | 0 | 0 | 4 | 0 | 0 | 0 | interactive | content |
| employment-first-and-economic-inclusion | Employment First and Economic Inclusion | 6 | 6 | 0 | 6 | 6 | 5 | 10 | 6 | interactive | content |
| equal-opportunity-in-employment | Equal Opportunity in Employment — the Door and the Lens | 4 | 2 | 0 | 0 | 4 | 0 | 0 | 1 | interactive | content |
| equity-centered-leadership | Equity-Centered Leadership | 6 | 4 | 0 | 1 | 6 | 0 | 0 | 1 | interactive | content |
| equity-champion-contribution-workflow | Equity Champion Contribution Workflow | 6 | 5 | 0 | 0 | 6 | 1 | 1 | 0 | interactive | content |
| equity-inclusion-leadership-and-systems | Equity and Inclusion: Leadership and Systems | 7 | 4 | 0 | 1 | 7 | 0 | 0 | 1 | interactive | content |
| facilitators-guide-equity-inclusion-curriculum | Facilitator’s Guide: Leading the Equity and Inclusion Curriculum | 6 | 4 | 0 | 0 | 6 | 1 | 0 | 1 | interactive | content |
| family-and-natural-support-systems | Family and Natural Support Systems | 6 | 6 | 0 | 6 | 6 | 2 | 6 | 2 | interactive | content |
| from-noticing-to-shifting | From Noticing to Shifting | 6 | 4 | 0 | 1 | 6 | 0 | 0 | 1 | interactive | content |
| gc-accommodation-transitions | Accommodations Across Transitions and Accessible Leadership Pathways | 4 | 4 | 0 | 0 | 4 | 1 | 0 | 0 | interactive | content |
| gc-accountability-public-service | Personal Accountability in Public Service | 4 | 4 | 0 | 0 | 4 | 1 | 0 | 0 | interactive | content |
| gc-advising-decision-makers | Advising the Person Who Decides | 4 | 4 | 0 | 0 | 4 | 1 | 0 | 0 | interactive | content |
| gc-age-inclusion | Age Inclusion and Ageism | 4 | 4 | 0 | 0 | 4 | 1 | 0 | 0 | interactive | content |
| gc-automated-decisions | Equity in Automated and Algorithm-Assisted Decisions | 4 | 4 | 0 | 0 | 4 | 1 | 0 | 0 | interactive | content |
| gc-career-pathways-succession | Career Pathways, Succession and Advancement | 4 | 4 | 0 | 0 | 4 | 1 | 0 | 0 | interactive | content |
| gc-coaching-conversations | Coaching Conversations That Help People Grow | 4 | 4 | 0 | 0 | 4 | 1 | 0 | 0 | interactive | content |
| gc-deaf-minnesota | Deaf Minnesota: ASL, Language and Culture | 4 | 4 | 0 | 0 | 4 | 1 | 0 | 0 | interactive | content |
| gc-delegation-and-development | Delegating Well and Growing Your Team | 4 | 4 | 0 | 0 | 4 | 1 | 0 | 0 | interactive | content |
| gc-disability-led-leadership | Learning From Disability-Led Leadership | 4 | 4 | 0 | 0 | 4 | 1 | 0 | 0 | interactive | content |
| gc-employee-resource-groups | Employee Resource Groups and Affinity Spaces | 4 | 4 | 0 | 0 | 4 | 1 | 0 | 0 | interactive | content |
| gc-equity-committee-roles | Equity Committee and Unit Equity Team Roles | 4 | 4 | 0 | 0 | 4 | 1 | 0 | 0 | interactive | content |
| gc-faith-in-minnesota | Faith and Religious Life in Minnesota | 5 | 5 | 0 | 0 | 5 | 1 | 0 | 0 | interactive | content |
| gc-foresight-and-stewardship | Looking Ahead: Foresight and Stewardship | 4 | 4 | 0 | 0 | 4 | 1 | 0 | 0 | interactive | content |
| gc-knowledge-and-continuity | Sharing Knowledge and Learning Across Generations | 4 | 4 | 0 | 0 | 4 | 1 | 0 | 0 | interactive | content |
| gc-leading-culture-at-scale | Leading Culture Across a Division | 4 | 4 | 0 | 0 | 4 | 1 | 0 | 0 | interactive | content |
| gc-leading-with-purpose | Leading With Purpose and Values | 4 | 4 | 0 | 0 | 4 | 1 | 0 | 0 | interactive | content |
| gc-leading-without-authority | Leading Without Formal Authority | 4 | 4 | 0 | 0 | 4 | 1 | 0 | 0 | interactive | content |
| gc-new-supervisor-inclusive-leadership | New Supervisor Foundations: Inclusive Leadership Basics | 4 | 4 | 0 | 0 | 4 | 1 | 0 | 0 | interactive | content |
| gc-remote-hybrid-equity | Equity in Remote and Hybrid Work | 4 | 4 | 0 | 0 | 4 | 1 | 0 | 0 | interactive | content |
| gc-respectful-workplace | Respectful Workplace: Harassment, Bystander Action and Psychological Safety | 4 | 4 | 0 | 0 | 4 | 1 | 0 | 0 | interactive | content |
| gc-setting-direction | Setting Direction and Priorities With an Equity Lens | 4 | 4 | 0 | 0 | 4 | 1 | 0 | 0 | interactive | content |
| gc-structural-racism | How Neutral Rules Can Produce Unequal Results | 4 | 4 | 0 | 0 | 4 | 1 | 0 | 0 | interactive | content |
| gc-sustaining-the-work | Sustaining the Work: Secondary Trauma and Staff Well-Being | 4 | 4 | 0 | 0 | 4 | 1 | 0 | 0 | interactive | content |
| gc-systems-thinking | Systems Thinking for Human Services Leaders | 4 | 4 | 0 | 0 | 4 | 1 | 0 | 0 | interactive | content |
| gc-using-community-briefs | Using Community Briefs Well: Questions, Not Descriptions | 4 | 4 | 0 | 0 | 4 | 1 | 0 | 0 | interactive | content |
| health-wellness-and-safety | Health, Wellness, and Safety | 6 | 6 | 0 | 6 | 6 | 5 | 10 | 6 | interactive | content |
| how-it-shows-up-in-minnesota-human-services | How It Shows Up in Minnesota Human Services | 8 | 8 | 0 | 1 | 8 | 0 | 1 | 1 | interactive | content |
| idi-acceptance | Acceptance: Recognizing Difference Without Judging It | 4 | 4 | 0 | 0 | 4 | 1 | 0 | 0 | interactive | content |
| idi-adaptation | Adaptation: Genuinely Shifting Your Frame | 4 | 4 | 0 | 0 | 4 | 3 | 0 | 0 | interactive | content |
| idi-denial | Denial: Not Yet Noticing Cultural Difference | 4 | 4 | 0 | 0 | 4 | 4 | 0 | 0 | interactive | content |
| idi-integration | Integration: Moving Fluidly Between Cultural Frames | 4 | 4 | 0 | 0 | 4 | 4 | 0 | 0 | interactive | content |
| idi-minimization | Minimization: When Sameness Feels Like Fairness | 4 | 4 | 0 | 0 | 4 | 1 | 0 | 0 | interactive | content |
| idi-polarization | Polarization: Us-and-Them Judgment | 4 | 4 | 0 | 0 | 4 | 4 | 0 | 0 | interactive | content |
| intercultural-competence-without-a-score | Intercultural Competence without a Score | 4 | 1 | 0 | 0 | 4 | 0 | 0 | 1 | interactive | content |
| intercultural-conflict-styles | Intercultural Conflict Styles at a DHS Desk | 4 | 1 | 0 | 0 | 4 | 0 | 0 | 1 | interactive | content |
| ipe-01-intercultural-practice | Intercultural Practice in Public Disability Services | 4 | 4 | 0 | 2 | 4 | 1 | 2 | 2 | interactive | content |
| ipe-02-disability-culture-justice | Disability culture and disability justice | 4 | 4 | 0 | 2 | 4 | 2 | 2 | 2 | interactive | content |
| ipe-03-public-power | Public power and institutional impact | 4 | 4 | 0 | 1 | 4 | 1 | 2 | 2 | interactive | content |
| ipe-04-person-centered-systems | Person-Centered Thinking in State Systems | 4 | 4 | 0 | 1 | 4 | 1 | 3 | 2 | interactive | content |
| ipe-05-bias-assumptions-accountability | Bias, Assumptions and Accountability | 4 | 4 | 0 | 2 | 4 | 1 | 1 | 2 | interactive | content |
| ipe-06-accessible-communication | Accessible and Respectful Communication | 4 | 4 | 0 | 2 | 4 | 2 | 2 | 2 | interactive | content |
| ipe-07-participation-and-voice | Participation and Voice | 4 | 4 | 0 | 2 | 4 | 2 | 2 | 1 | interactive | content |
| ipe-08-choosing-a-learning-focus | Choosing a Learning Focus | 4 | 4 | 0 | 2 | 4 | 2 | 2 | 2 | interactive | content |
| ipe-09-accessible-public-communications | Accessible Public Communications | 4 | 4 | 0 | 2 | 4 | 1 | 1 | 2 | interactive | content |
| ipe-10-language-access | Language Access in State Programs | 4 | 4 | 0 | 2 | 4 | 3 | 3 | 2 | interactive | content |
| ipe-11-inclusive-meetings | Inclusive Meetings and Engagement | 4 | 4 | 0 | 2 | 4 | 2 | 2 | 1 | interactive | content |
| ipe-12-policy-writing-equity-lens | Policy Writing Through an Equity Lens | 4 | 4 | 0 | 2 | 4 | 2 | 2 | 2 | interactive | content |
| ipe-13-program-service-design | Program and Service Design | 4 | 4 | 0 | 2 | 4 | 1 | 2 | 2 | interactive | content |
| ipe-14-documentation-and-narrative | Documentation, Analysis and Narrative | 4 | 4 | 0 | 2 | 4 | 1 | 2 | 2 | interactive | content |
| ipe-15-stakeholder-partnership | Equitable Stakeholder Partnership | 4 | 4 | 0 | 2 | 4 | 2 | 2 | 2 | interactive | content |
| ipe-16-digital-equity-technology | Digital Equity and Accessible Technology | 4 | 4 | 0 | 2 | 4 | 1 | 2 | 1 | interactive | content |
| ipe-17-responding-to-feedback | Responding to Concerns and Feedback | 4 | 4 | 0 | 2 | 4 | 1 | 3 | 2 | interactive | content |
| ipe-18-cross-division-coordination | Cross-Division Coordination | 4 | 4 | 0 | 2 | 4 | 2 | 2 | 2 | interactive | content |
| ipe-19-history-public-institutions | History, Disability and Public Institutions | 4 | 4 | 0 | 2 | 4 | 2 | 3 | 2 | interactive | content |
| ipe-21-race-disability-outcomes | Race, Disability and Unequal Outcomes | 4 | 4 | 0 | 2 | 4 | 2 | 3 | 1 | interactive | content |
| ipe-22-immigration-system-navigation | Immigration, Resettlement and State-System Navigation | 4 | 4 | 0 | 2 | 4 | 1 | 3 | 1 | interactive | content |
| ipe-23-lgbtqia2s-inclusion-privacy | LGBTQIA2S+ Inclusion and Privacy | 4 | 4 | 0 | 2 | 4 | 1 | 3 | 1 | interactive | content |
| ipe-24-religion-spirituality-practice | Religion, Spirituality, and Cultural Practice | 4 | 4 | 0 | 2 | 4 | 1 | 2 | 2 | interactive | content |
| ipe-25-trauma-responsive-administration | Trauma-Responsive Public Administration | 4 | 4 | 0 | 2 | 4 | 1 | 2 | 2 | interactive | content |
| ipe-26-power-conflict-repair | Power, Conflict and Repair | 4 | 4 | 0 | 2 | 4 | 2 | 2 | 2 | interactive | content |
| ipe-27-ethical-decision-making | Ethical Decision-Making | 4 | 4 | 0 | 2 | 4 | 2 | 3 | 1 | interactive | content |
| ipe-28-complex-issue-inquiry | Complex Issue Inquiry | 4 | 4 | 0 | 2 | 4 | 1 | 2 | 3 | interactive | content |
| ipe-29-reflective-team | Leading a Reflective DSD Team | 4 | 4 | 0 | 1 | 4 | 2 | 2 | 1 | interactive | content |
| ipe-30-policy-procedure-governance | Equitable Policy and Procedure Governance | 4 | 4 | 0 | 2 | 4 | 1 | 3 | 2 | interactive | content |
| ipe-31-inclusive-workforce-culture | Inclusive Workforce and Team Culture | 4 | 4 | 0 | 2 | 4 | 3 | 1 | 2 | interactive | content |
| ipe-32-complaints-incident-learning | Quality, Complaints and Incident Learning | 4 | 4 | 0 | 1 | 4 | 2 | 2 | 1 | interactive | content |
| ipe-33-responsible-data-evaluation | Responsible Data and Evaluation | 4 | 4 | 0 | 2 | 4 | 1 | 4 | 3 | interactive | content |
| ipe-34-co-design-partnership | Designing Together and Paying for Partnership | 4 | 4 | 0 | 1 | 4 | 1 | 4 | 1 | interactive | content |
| ipe-35-inclusive-learning-design | Inclusive Learning and Knowledge Design | 4 | 4 | 0 | 2 | 4 | 2 | 1 | 1 | interactive | content |
| ipe-36-leading-difficult-dialogue | Leading Difficult Dialogue | 4 | 4 | 0 | 2 | 4 | 2 | 3 | 1 | interactive | content |
| ipe-37-resource-allocation-equity | Resource Allocation and Equity | 4 | 4 | 0 | 2 | 4 | 1 | 3 | 1 | interactive | content |
| ipe-38-sustaining-voluntary-learning | Sustaining Voluntary Learning | 4 | 4 | 0 | 2 | 4 | 2 | 2 | 2 | interactive | content |
| ipe-capstone-intercultural-practice | Capstone: Intercultural Practice in Action | 4 | 4 | 0 | 0 | 4 | 1 | 0 | 0 | interactive | content |
| job-design-and-the-posting | Job Design and the Posting | 6 | 4 | 0 | 1 | 6 | 0 | 0 | 1 | interactive | content |
| language-access-as-a-design | Language Access as a Design | 4 | 2 | 0 | 0 | 4 | 1 | 0 | 0 | interactive | content |
| language-access-plan | A Language Access Plan You Can Walk | 6 | 3 | 0 | 0 | 6 | 0 | 0 | 2 | interactive | content |
| lgbtq-inclusion-in-disability-services | LGBTQ+ Inclusion in Disability Services | 6 | 6 | 0 | 6 | 6 | 3 | 6 | 2 | interactive | content |
| mobility-acting-promotion | Mobility, Acting, and Promotion | 4 | 2 | 0 | 0 | 4 | 0 | 0 | 0 | interactive | content |
| neurodiversity-and-cognitive-difference | Neurodiversity and Cognitive Difference | 6 | 6 | 0 | 6 | 6 | 5 | 10 | 6 | interactive | content |
| onboarding-and-first-90-days | Onboarding and the First 90 Days | 5 | 2 | 0 | 0 | 5 | 0 | 0 | 1 | interactive | content |
| outcomes-not-intentions | Outcomes, Not Intentions | 7 | 4 | 0 | 1 | 7 | 1 | 1 | 1 | interactive | content |
| performance-and-development | Performance and Development | 5 | 1 | 0 | 0 | 5 | 1 | 0 | 0 | interactive | content |
| pi-equitable-oversight-design | Equitable Oversight Design for Program Integrity Leaders | 4 | 4 | 0 | 0 | 4 | 1 | 0 | 0 | interactive | content |
| pi-protecting-program-without-harm | Protecting the Program Without Becoming the Harm | 4 | 4 | 0 | 0 | 4 | 3 | 0 | 1 | interactive | content |
| pi-public-perception-and-culture | Public Perception, Misperception, and the Communities We Serve | 4 | 4 | 0 | 1 | 4 | 2 | 0 | 0 | interactive | content |
| pi-what-fraud-enforcement-costs | What Fraud Enforcement Actually Costs | 4 | 4 | 0 | 0 | 4 | 3 | 0 | 0 | interactive | content |
| plain-language-in-human-services | Plain Language in Human Services | 4 | 1 | 0 | 0 | 4 | 0 | 0 | 0 | interactive | content |
| screening-and-selection | Screening and Selection | 5 | 3 | 0 | 0 | 5 | 1 | 0 | 0 | interactive | content |
| sf-unconscious-bias-everyday-decisions | Sound Judgment in Everyday Decisions | 4 | 4 | 0 | 0 | 4 | 1 | 0 | 0 | interactive | content |
| sm-backing-your-supervisors | Backing Your Supervisors: Conversation Guides | 6 | 6 | 0 | 0 | 6 | 0 | 13 | 0 | interactive | content |
| sm-budget-cuts-separation | Budget Cuts, Reassignment and Separation | 4 | 4 | 0 | 0 | 4 | 0 | 4 | 3 | interactive | content |
| sm-calibration | Consistency Across Ratings, Discipline and Pay | 5 | 5 | 0 | 0 | 5 | 0 | 2 | 2 | interactive | content |
| sm-corrective-action | Corrective Action and Labor Agreements | 5 | 5 | 0 | 0 | 5 | 0 | 1 | 5 | interactive | content |
| sm-deaf-deafblind-hoh | Supervising With Deaf, DeafBlind and Hard of Hearing Colleagues | 5 | 5 | 0 | 0 | 5 | 0 | 4 | 5 | interactive | content |
| sm-facilitator-guide | Running an Optional Live Practice Session | 5 | 5 | 0 | 0 | 5 | 0 | 4 | 2 | interactive | content |
| sm-fair-assignments | Fair Assignments, Schedules and Visibility | 5 | 5 | 0 | 0 | 5 | 0 | 0 | 10 | interactive | content |
| sm-fair-oversight | Fair Oversight in Program Integrity | 5 | 5 | 0 | 0 | 5 | 0 | 4 | 4 | interactive | content |
| sm-first-week | Your First Week as a Supervisor: What You Now Answer For | 5 | 5 | 0 | 0 | 5 | 0 | 2 | 2 | interactive | content |
| sm-hiring-decisions | Hiring Decisions: Criteria Before Candidates | 5 | 5 | 0 | 0 | 5 | 0 | 3 | 5 | interactive | content |
| sm-leave-and-return | Leave and Return to Work | 4 | 4 | 0 | 0 | 4 | 0 | 3 | 4 | interactive | content |
| sm-named-in-complaint | When You Are Named in a Complaint | 5 | 5 | 0 | 0 | 5 | 0 | 3 | 2 | interactive | content |
| sm-rating-and-what-follows | The Rating and What Follows From It | 5 | 5 | 0 | 0 | 5 | 0 | 1 | 5 | interactive | content |
| sm-reading-patterns | Reading Patterns and Reviewing Process | 5 | 5 | 0 | 0 | 5 | 0 | 6 | 3 | interactive | content |
| sm-rules-fall-2026 | What a Supervisor Should Know About the Rules, Fall 2026 | 6 | 6 | 0 | 0 | 6 | 0 | 4 | 3 | interactive | content |
| sm-senior-leader-sessions | Senior Leader Decision Sessions | 5 | 5 | 0 | 0 | 5 | 0 | 5 | 1 | interactive | content |
| sm-who-carries-equity-work | Who Carries the Equity Work | 4 | 4 | 0 | 0 | 4 | 0 | 4 | 3 | interactive | content |
| sm-why-this-is-supervisor-work | Why Equity Is a Supervisor's Work | 5 | 5 | 0 | 0 | 5 | 0 | 4 | 2 | interactive | content |
| sm-your-own-load | Your Own Load | 4 | 4 | 0 | 0 | 4 | 0 | 3 | 4 | interactive | content |
| somali-minnesota-brief | Somali Minnesota — a Brief, not a Capsule | 12 | 6 | 0 | 1 | 12 | 0 | 0 | 4 | interactive | content |
| sourcing-and-outreach | Sourcing and Outreach | 5 | 3 | 0 | 0 | 5 | 0 | 0 | 1 | interactive | content |
| stay-and-exit-interviews | Stay Interviews and Exit Interviews | 4 | 2 | 0 | 0 | 4 | 0 | 0 | 1 | interactive | content |
| teams-in-minimization | Teams in Minimization | 5 | 3 | 0 | 0 | 5 | 0 | 0 | 1 | interactive | content |
| the-record | The Record | 10 | 10 | 0 | 1 | 10 | 1 | 3 | 2 | interactive | content |
| what-minimization-does-in-dhs-work | What Minimization Does in DHS Work | 7 | 7 | 0 | 4 | 7 | 1 | 5 | 2 | interactive | content |
| working-with-an-interpreter | Working with an Interpreter | 4 | 2 | 0 | 0 | 4 | 0 | 0 | 1 | interactive | content |
<!-- END:course-format-table -->

## Accessibility

Built to `docs/ACCESSIBILITY-STANDARD.md`: the lesson list is a named navigation landmark; headings never skip a
level; tabs use roving tabindex with arrow, Home and End keys; checks are a fieldset and legend with a polite live
region for feedback; flashcards are buttons with a pressed state and both faces on the page; accordions are the
browser's own disclosure; focus is visible everywhere; controls are at least 44 pixels on touch screens; forced
colours and reduced motion are respected; closed parts stay findable with the browser's "find in page"
(`hidden="until-found"`) and print in full. There are no icons: states and controls are words.

Automated checks and a keyboard walk in one browser were run for this change. They do not establish conformance:
screen-reader, magnification and assistive-technology review by staff who use them is still to be done.

## Reuse in the original application

`lib/rise/types.ts`, `from-pack.ts`, `html.ts`, `text.ts`, `progress.ts` and `classify.ts` use no React and no
Next. The original application can take them unchanged to turn its own course packs into Rise courses.
