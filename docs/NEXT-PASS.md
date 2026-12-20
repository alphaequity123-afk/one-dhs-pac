# Next pass: agreed with the program owner, 2026-12-20

This release goes to Railway first. The items below were agreed for the pass after it. They are written down
here so none is lost. Each has the owner's intent, then the way it will be built. The engineer doing the work
is responsible for checking each against AGENTS.md before starting.

## 1. A journal that runs through the whole program

**Intent.** Wherever a person does an exercise (for example a conflict-and-repair practice in an e-learning
module), they can choose "Save to my journal". The journal becomes one thread through the whole program, and
each entry leads back to where it was written.

**How it will be built.**
- One small, shared journal store in the browser: the encrypted personal store that ships in this release
  (preferred name, folio, reflections). No new storage and no server.
- One `SaveToJournal` control that any exercise can carry. It records the entry text, the page address, the
  resource or lesson id, its title and the date. It appears only on a personal device; on a shared device it
  explains that nothing can be kept there.
- Exercises opt in through the shared course renderer (the Rise-style player), so adding it to one block type
  reaches every course that uses that block. Custom pages (racism lessons, leadership development, practice
  tools) get the control one family at a time.
- The journal page groups entries by theme and by where they came from, links back to each source, offers that
  source's own downloads beside the entry, and offers "Think this through with Ask" (review before sending).
- Downloads stay in the browser, as in this release.
- Tests: no journal text ever leaves the browser except when the person presses Send in Ask; entries survive a
  reload; shared-device mode keeps nothing.

## 2. Two-voice podcasts for narrative readings

**Intent.** Some resources that stay as readings would be less dry as a conversation. The official podcast
voices are John and Kelly. Hold until clean reference recordings are made.

**How it will be built.**
- First, a short list of candidates: narrative readings (policy background, history sections, longer
  explanatory pieces). Not job aids, glossaries or checklists. Not the cultural briefs, which are the owner's
  voice only.
- Reference clips: the cleanest single-speaker passages of John and Kelly from the 46.8-minute
  "DHS equity policy and toolkit" discussion (the owner confirmed both voices there), or the owner's own
  reference files if he provides them.
- Each script is checked sentence by sentence against its source before recording, because conversation
  paraphrases. Each episode has a transcript, chapters and a voice-identity receipt.
- Pilot four or five episodes for the owner to hear before any wider run.

## 3. A clickable guided tour, narrated by Kelly

**Intent.** Replace the retired avatar walkthrough with a tour of the real pages. Kelly narrates, alone. No
handoff between voices and no portrait introduction. The program is introduced once.

**How it will be built.**
- Ten steps from the existing tour chapters, rewritten without the owner's name.
- Each step shows a screenshot of the real page, captured automatically from the deployed site so the tour can
  be refreshed whenever pages change, with the relevant part highlighted and a link into the real page.
- One short narration clip per step in Kelly's voice, with a transcript beside it; replay, pause and skip.
- Keyboard and screen-reader use; reduced motion respected.

## 4. Courses in the Rise format: the remaining families

This release converts the catalog courses in the two 2027 apps. Still to do:
- The same adapter inside the original One DSD app, so `/courses/...` matches.
- The three video trainings: text-first lessons, scenes as choices, video kept only as an optional "Watch" link.
  Training readings need their section headings back and the "Narrator:" labels removed.
- Racism lessons, leadership development modules, everyday decisions, then the leadership courses (which need
  the owner's view on how one course page splits into lessons).
- The 72 self-directed slide courses need a manual rebuild; decide case by case.

## 5. Retired avatar recordings

The welcome video, the walkthrough and a 16-second clip are off the pages and listed in
`docs/RETIRED-AVATAR-VIDEOS.md`. The owner may repurpose them as audio-only introductions. They say his name
and "digital twin", so they cannot be reused as recorded.

## 6. Google Cloud Run

- Deploy this release there. Cloud Shell commands, prepared from `deploy/google/README.md`.
- Point Kelly's voice setting at Kelly's own service. Today it points at John's.
- Add a free `OPENALEX_API_KEY` so published research works.
- Read the `ask_web_search` and `ask_research_search` log lines once.
- Decide on a larger database tier. This is a paid step.

## 7. Finish work left from this pass

- One heading colour and size per level across pages.
- Brief source texts lost their section headings in an old export; restore them from the source documents.
- The brief films have Ask, Search and Menu symbols recorded into their frames; re-record them.
- An automatic check on every pull request (type check, tests, build, link crawl) and a scheduled smoke test
  with receipts, including the canonical-source, external-research and voice-identity sets.

## 8. Ask's consultative voice

A short standing brief for Ask, drafted from what is on file and corrected by the owner. Ask guides rather
than only answering: it understands the situation, names what to weigh, points to the canonical source, asks a
focused follow-up when it matters, and ends with a practical next step. Its tone is friendly, helpful and
professional in the NPR manner, with a consultant's authority, and respect toward everyone. Test it with real
questions and receipts.

## 9. Still-image introductions

The owner removed every still-portrait-and-voice introduction for now (December 20): the 22 training role
introductions and the Kelly program-introduction video. The media and data are kept. He will decide in a
later pass whether and how to bring any back. Character portraits inside lessons, scenarios and podcasts were
not part of this removal.
