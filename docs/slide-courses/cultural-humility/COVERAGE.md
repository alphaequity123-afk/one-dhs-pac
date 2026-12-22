# Cultural Humility slide course: coverage of today’s words

Written by `build/coverage.py` from the training as it is today (`data/trainings/built/cultural-humility.json`, the same file on both sites) and the slide course file.

## Result

- Learner-facing and facilitator-facing strings in the training today: **1388** (288,221 characters).
- Found word for word in the slide course or a linked document: **1388**. Missing: **0**.
- Words the page itself adds today (headings, labels, the “Where this fits” line, the two One DSD facilitator paragraphs): 33 checked, 0 missing.
- “About 52 minutes” on a slide: yes. Each part’s minutes on the menu: yes. Each practice’s level and role name: yes. All six coaching labels: yes. A link to each of the 7 readings: yes.
- Strings whose wording changed: **28** (listed below, each with the reason). The changed wording is what was looked for.
- Retired words left anywhere in the slides, narration or documents: **0** .
- Lines about signing in, passwords, tracking or IT: **0** . The reader is named: **no**.

## Where each kind of content is now

| What it is today | Field | Strings | On slides | In narration | In a linked document | Missing |
|---|---|---:|---:|---:|---:|---:|
| page title | `title` | 1 | 1 | 1 | 1 | 0 |
| transcript heading | `subtitle` | 1 | 1 | 1 | 1 | 0 |
| page summary | `summary` | 1 | 0 | 1 | 1 | 0 |
| “What you will practice” | `objectives[]` | 5 | 5 | 5 | 5 | 0 |
| description of the page picture | `hero.alt` | 1 | 1 | 0 | 1 | 0 |
| part heading | `segments[].title` | 6 | 6 | 0 | 6 | 0 |
| on-screen lines of the recording | `segments[].scenes[].on_screen[]` | 75 | 75 | 4 | 75 | 0 |
| recording and transcript | `segments[].scenes[].narration` | 33 | 0 | 33 | 33 | 0 |
| check question | `segments[].check.prompt` | 6 | 6 | 6 | 6 | 0 |
| check choices | `segments[].check.options[].text` | 19 | 19 | 19 | 19 | 0 |
| check coaching | `segments[].check.options[].feedback[].text` | 34 | 34 | 34 | 34 | 0 |
| “Reflect” prompts | `segments[].reflection[]` | 18 | 18 | 18 | 18 | 0 |
| transcript only (the page left it out by owner decision of 2026-12-20) | `simulations[].intro` | 11 | 0 | 0 | 11 | 0 |
| labels under the standing figures | `simulations[].cast[].label` | 49 | 49 | 40 | 49 | 0 |
| practice title | `simulations[].title` | 11 | 11 | 0 | 11 | 0 |
| “Your role.” | `simulations[].learner_role` | 11 | 11 | 11 | 11 | 0 |
| practice background | `simulations[].background` | 11 | 11 | 11 | 11 | 0 |
| decision setup | `simulations[].decisions[].setup` | 51 | 51 | 51 | 51 | 0 |
| decision question | `simulations[].decisions[].prompt` | 51 | 51 | 51 | 51 | 0 |
| decision choices | `simulations[].decisions[].choices[].text` | 183 | 183 | 0 | 183 | 0 |
| “What happens” | `simulations[].decisions[].choices[].consequence` | 183 | 183 | 183 | 183 | 0 |
| coaching | `simulations[].decisions[].choices[].feedback[].text` | 426 | 426 | 426 | 426 | 0 |
| “What you practiced” | `simulations[].practiced[]` | 69 | 69 | 69 | 69 | 0 |
| “Apply this in your work” | `simulations[].this_week[]` | 39 | 39 | 39 | 39 | 0 |
| “Your action plan” | `action_plan[]` | 6 | 6 | 6 | 6 | 0 |
| closing on-screen lines | `closing.on_screen[]` | 3 | 3 | 0 | 3 | 0 |
| closing recording | `closing.narration` | 1 | 0 | 1 | 1 | 0 |
| facilitator guide | `facilitator.purpose` | 1 | 0 | 0 | 1 | 0 |
| facilitator guide | `facilitator.delivery[]` | 4 | 0 | 0 | 4 | 0 |
| facilitator guide | `facilitator.preparation[]` | 5 | 0 | 0 | 5 | 0 |
| facilitator guide | `facilitator.agenda[].title` | 6 | 0 | 0 | 6 | 0 |
| facilitator guide | `facilitator.agenda[].steps[]` | 16 | 0 | 0 | 16 | 0 |
| facilitator guide | `facilitator.agenda[].notes[]` | 4 | 0 | 0 | 4 | 0 |
| facilitator guide | `facilitator.talking_points[].moment` | 7 | 1 | 1 | 7 | 0 |
| facilitator guide | `facilitator.talking_points[].say[]` | 15 | 0 | 0 | 15 | 0 |
| facilitator guide | `facilitator.when_stalls[]` | 4 | 0 | 0 | 4 | 0 |
| facilitator guide | `facilitator.when_tense[]` | 5 | 0 | 0 | 5 | 0 |
| facilitator guide | `facilitator.follow_up[]` | 4 | 0 | 0 | 4 | 0 |
| facilitator guide | `facilitator.version_notes.enterprise-services` | 1 | 0 | 0 | 1 | 0 |
| Sources list | `sources[].title` | 7 | 7 | 0 | 7 | 0 |
| transcript (the address of the original) | `sources[].url` | 4 | 0 | 0 | 4 | 0 |

A string can be in more than one place: a scene’s narration is in the narration and in the transcript; a practice setup is on its slide, in its narration and in the transcript.

## Every string whose wording changed

All of them are in the role practices or the facilitator guide. None is in the 34 scene narrations, so no scene narration needed new words.

| Where | It read | It reads now | Why |
|---|---|---|---|
| `simulations[0].intro` | In this scenario, a visitor | In this example, a visitor | Retired word: say "example", never "scenario" or "fictional". |
| `simulations[3].background` | belong to this fictional case; | belong to this example case; | Retired word: say "example", never "scenario" or "fictional". |
| `simulations[3].decisions[1].setup` | For this fictional case, the record | For this example case, the record | Retired word: say "example", never "scenario" or "fictional". |
| `simulations[3].decisions[2].choices[1].consequence` | In the scenario, an interpreter | In the example, an interpreter | Retired word: say "example", never "scenario" or "fictional". |
| `simulations[3].decisions[4].choices[0].consequence` | submission options for the fictional case. | submission options for the example case. | Retired word: say "example", never "scenario" or "fictional". |
| `simulations[4].background` | The case facts and proposed outcome are fictional; | The case facts and proposed outcome are an example; | Retired word: say "example", never "scenario" or "fictional". |
| `simulations[4].decisions[2].setup` | For this fictional decision exercise, | For this example decision exercise, | Retired word: say "example", never "scenario" or "fictional". |
| `simulations[4].decisions[2].choices[0].consequence` | On this fictional record, | On this example record, | Retired word: say "example", never "scenario" or "fictional". |
| `simulations[6].background` | A fictional DHS grant program | An example DHS grant program | Retired word: say "example", never "scenario" or "fictional". |
| `simulations[6].decisions[0].choices[1].consequence` | that this fictional applicant does not | that this example applicant does not | Retired word: say "example", never "scenario" or "fictional". |
| `simulations[6].decisions[4].choices[2].consequence` | in this fictional round, | in this example round, | Retired word: say "example", never "scenario" or "fictional". |
| `simulations[7].background` | This fictional licensing review | This example licensing review | Retired word: say "example", never "scenario" or "fictional". |
| `simulations[7].decisions[0].choices[0].consequence` | in twenty minutes in this scenario; | in twenty minutes in this example; | Retired word: say "example", never "scenario" or "fictional". |
| `simulations[7].decisions[0].choices[1].feedback[1].text` | is a scenario event, not a service guarantee. | is an event in this example, not a service guarantee. | Retired word: say "example", never "scenario" or "fictional". |
| `simulations[8].intro` | you examine a fictional notice requirement | you examine an example notice requirement | Retired word: say "example", never "scenario" or "fictional". |
| `simulations[8].background` | In this fictional program, a new law | In this example program, a new law | Retired word: say "example", never "scenario" or "fictional". |
| `simulations[8].background` | due to the division director in three weeks | due to your senior manager in three weeks | Owner ruling: "senior manager", never "division director". The cast label and every later mention of the same person follow, so the reader meets one name for one person. |
| `simulations[8].cast[4].label` | your director | your senior manager | Owner ruling: "senior manager", never "division director". The cast label and every later mention of the same person follow, so the reader meets one name for one person. |
| `simulations[8].decisions[1].setup` | In this fictional program, legal review | In this example program, legal review | Retired word: say "example", never "scenario" or "fictional". |
| `simulations[8].decisions[3].setup` | Your director asks for an update | Your senior manager asks for an update | Owner ruling: "senior manager", never "division director". The cast label and every later mention of the same person follow, so the reader meets one name for one person. |
| `simulations[8].decisions[3].prompt` | What goes to your director? | What goes to your senior manager? | Owner ruling: "senior manager", never "division director". The cast label and every later mention of the same person follow, so the reader meets one name for one person. |
| `simulations[8].decisions[3].choices[0].consequence` | with findings due to the director in six weeks | with findings due to your senior manager in six weeks | Owner ruling: "senior manager", never "division director". The cast label and every later mention of the same person follow, so the reader meets one name for one person. |
| `simulations[8].decisions[3].choices[0].feedback[2].text` | In updates to your director, try three parts | In updates to your senior manager, try three parts | Owner ruling: "senior manager", never "division director". The cast label and every later mention of the same person follow, so the reader meets one name for one person. |
| `simulations[8].decisions[3].choices[1].consequence` | Your director shares the success claim upward | Your senior manager shares the success claim upward | Owner ruling: "senior manager", never "division director". The cast label and every later mention of the same person follow, so the reader meets one name for one person. |
| `simulations[8].decisions[3].choices[2].consequence` | Your director asks county relations | Your senior manager asks county relations | Owner ruling: "senior manager", never "division director". The cast label and every later mention of the same person follow, so the reader meets one name for one person. |
| `simulations[8].decisions[3].choices[3].consequence` | Your update to the director slips. | Your update to your senior manager slips. | Owner ruling: "senior manager", never "division director". The cast label and every later mention of the same person follow, so the reader meets one name for one person. |
| `simulations[9].decisions[2].setup` | a fictional system field recording | an example system field recording | Retired word: say "example", never "scenario" or "fictional". |
| `facilitator.purpose` | focused on the fictional examples so | focused on the examples so | Retired word: say "example", never "scenario" or "fictional". |

Of these, 25 are inside words that are narrated, so their narration is a new recording (all practice narration is new in any case: the practice had no recording before).

Labels that changed with them:

- “People in this scenario” (the label read to screen-reader users above the standing figures) and “In this scenario:” (the transcript) now read “In this example:”, on each practice’s background slide. Reason: retired word.
- “Sources” is now the slide “Sources and guides”, because it also says where the facilitator guide and transcript are.
- The transcript’s own labels (“Narrator:”, “Question:”, “Choice:”, “A second chance”, “Decision”, “Try this week”) are replaced by the slide titles and panel headings the learner sees (“Choice A: what happens”, “adjust your approach 1”, “apply this in your work”). No content words are involved.

## What is not carried over, and why

| Field | Strings | Why it is not in the course |
|---|---:|---|
| `id` | 1 | the training’s id |
| `competencies[]` | 3 | catalogue tags, not on the page |
| `narrator.role` | 1 | production note |
| `narrator.voice_notes` | 1 | production note for the voice |
| `hero.src` | 1 | file address of the page picture (the picture itself is the course cover and title slide) |
| `hosts[]` | 2 | which standing figures spoke: figures are removed |
| `segments[].id` | 6 | id |
| `segments[].scenes[].id` | 33 | id |
| `segments[].scenes[].figure` | 33 | which standing figure: figures are removed |
| `segments[].scenes[].visual` | 33 | production note describing the old video frame and its standing figure; the slide title comes from its “Dark blue title” |
| `segments[].check.id` | 6 | id |
| `segments[].check.options[].id` | 19 | id |
| `segments[].check.options[].feedback[].style` | 34 | kind of coaching (not shown on checks today) |
| `segments[].sources[]` | 31 | reading ids, not shown |
| `simulations[].intro_by` | 11 | which standing figure: figures are removed |
| `simulations[].cast[].role` | 49 | id |
| `simulations[].cast[].portrait` | 49 | which standing figure: figures are removed |
| `simulations[].version` | 11 | id (its title is shown) |
| `simulations[].level` | 11 | id (its label, such as “Foundational”, is shown) |
| `simulations[].start` | 11 | id |
| `simulations[].decisions[].id` | 51 | id |
| `simulations[].decisions[].choices[].id` | 183 | id |
| `simulations[].decisions[].choices[].measures.learning` | 183 | not shown today |
| `simulations[].decisions[].choices[].measures.trust` | 183 | not shown today |
| `simulations[].decisions[].choices[].measures.engagement` | 183 | not shown today |
| `simulations[].decisions[].choices[].feedback[].style` | 426 | shown as its label (“What worked”, “Another way” and so on): the label is on the coaching panel |
| `simulations[].decisions[].choices[].next` | 183 | id of the next decision: it is the branch the Continue button follows |
| `simulations[].sources[]` | 75 | reading ids, not shown |
| `closing.id` | 1 | id |
| `closing.figure` | 1 | which standing figure |
| `closing.visual` | 1 | production note |
| `sources[].slug` | 7 | the address of each reading: it is the link on the Sources slide |

None of these is shown to a learner or facilitator today, except the standing figures themselves, which the owner asked to remove. Their labels (“the visitor”, “the team lead” and so on) are kept as the “In this example:” line.

The recording on the page today (two voices) is replaced by narration in one voice. Its words are the scene narrations, which are kept word for word.

## Words added for the slide course

These are not in the training today. They are slide titles, button labels and the few lines that explain the slide course. (Letters, numbers and role names are shown as placeholders.)

- (on screen) About this course
- (on screen) Attention to unequal influence
- (on screen) Partnership that gives people a real choice
- (on screen) About 52 minutes, in six parts, with practice for your role
- (on screen) How this course works
- (on screen) Select Next to move on, or Previous to go back.
- (on screen) Play narration reads each slide aloud. Captions show the words.
- (on screen) Slide text gives you the full words of any slide.
- (on screen) Contents and the course menu take you to any part.
- (on screen) The questions and the practice for your role are optional.
- (on screen) The course ends at slide 70. Slides 71 to 201 hold optional practice for other roles.
- (on screen) Course menu
- (on screen) (number). (part title) (about (its) minutes)
- (on screen) Practice for your role
- (on screen) Sources and guides
- (on screen) (number). (part title)
- (on screen) Check: Welcome and why it matters
- (on screen) Choose (letter)
- (on screen) Choice (letter)
- (on screen) Reflect: Welcome and why it matters
- (on screen) Check: What cultural humility is and is not
- (on screen) Reflect: What cultural humility is and is not
- (on screen) Check: Looking at your own assumptions
- (on screen) Reflect: Looking at your own assumptions
- (on screen) Check: Curiosity, listening and respect in practice
- (on screen) Reflect: Curiosity, listening and respect in practice
- (on screen) Check: When it goes wrong and how to recover
- (on screen) Reflect: When it goes wrong and how to recover
- (on screen) Check: Bringing it into your work
- (on screen) Reflect: Bringing it into your work
- (on screen) (Role name, on the role chooser and in section titles)
- (on screen) Practice: (Role)
- (on screen) (Role) practice: (its title)
- (on screen) (Level) · (Role)
- (on screen) (Role) practice: background
- (on screen) In this example: (the people in the example, from the labels under today’s standing figures)
- (on screen) (Role) practice: situation (number)
- (on screen) (Role) practice: decision (number)
- (on screen) Choice (letter): what happens
- (on screen) See the coaching for choice (letter)
- (on screen) Choice (letter): coaching
- (on screen) Continue: adjust your approach (number)
- (on screen) Continue: situation (number)
- (on screen) (Role) practice: adjust your approach (number)
- (on screen) (Role) practice: adjust your approach (number), decision
- (on screen) (Role) practice: what you practiced
- (on screen) (Role) practice: apply this in your work
- (on screen) Choose another role
- (on screen) Go to your action plan
- (on screen) Action plan and closing
- (on screen) Each title opens the reading in a new tab.
- (on screen) Where this fits. Learning takes hold when you try one idea on a real piece of work and notice what changes. How this connects to Learning and Development
- (on screen) The facilitator guide and the full transcript are under More, in Downloads and links.
- (on screen) More practice
- (on screen) Practice for another role
- (on screen) The same ideas, in the work of another role. Choose a role to begin.
- (on screen) (A description of each photograph: 47 descriptions, read by screen readers and listed in the transcript)
- (on screen) Full transcript, with every role's practice
- (narration) Cultural Humility. Learning what something means to the person, examining your own reading, and minding the influence your role carries.
- (narration) The course has six parts and takes about 52 minutes.
- (narration) Here is what you will practice.
- (narration) Here is how this course works. Select Next to move on, and Previous to go back. Every slide has narration. Select Play narration to hear it, and Captions to read along. Slide text gives you the full words of any slide. Contents, and the course menu on the next slide, take you to any part at any time. The questions in each part, and the practice for your role near the end, are optional. You can try every choice, as often as you like. The slide counter counts every slide, including optional practice for other roles. The course itself ends at slide 70.
- (narration) This is the course menu. Choose any part to go straight to it, or select Next to begin with part one. The menu also opens the practice for your role, your action plan, and the sources and guides.
- (narration) Reflect.
- (narration) This is the workplace simulation: practice for your role. Choose a version connected to your responsibilities, or explore how the same ideas apply in another role. The all-staff version provides a shared starting point. In each decision, choose a response to see what happens, then read the coaching. The practice is optional. Select Next for the all-staff version.
- (narration) What you practiced.
- (narration) Apply this in your work.
- (narration) Your action plan.
- (narration) This course draws on seven readings, listed on this slide. Each title opens the reading in a new tab. Where this fits: Learning takes hold when you try one idea on a real piece of work and notice what changes. The facilitator guide and the full transcript are under More, in Downloads and links. This is the end of the course. The slides that follow hold the practice for other roles.
- (narration) Choose another role to practice the same ideas in a different setting.

## Real people named

The only real people named are the authors of the course’s own sources, in the scene narrations and one facilitator line, exactly as today: Joshua Hook, Don Davis, Jesse Owen, Cirleen DeBlaere (part 1), “Tervalon and Murray-García” (part 2, twice), “the Hook reading” / “Hook and his colleagues” (parts 2, 4, 5, 6), and “the Hook, Davis, Owen and DeBlaere book and the Tervalon and Murray-García paper” (facilitator guide, after the session). They are kept because they are citations and the narration is word for word. The owner is not named anywhere. The reader is not named anywhere.

## Avoided words the Check panel lists as advice

The Check panel flags “required”, “mandatory” and “assigned” wherever they appear, because a course must not be called required. Here every one is part of an example about the work itself (“the required notice”, “no one is assigned to send the sign request”), not about the course: {'required': 45, 'assigned': 8, 'mandatory': 1} uses in the source text. They are kept word for word. The course is described as optional on the “How this course works” slide.

