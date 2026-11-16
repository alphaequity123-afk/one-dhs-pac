# Brief: narrated branching trainings, built from the corpus

Owner-approved plan (2026-11-15). Read this whole file before writing anything.

## What a training is

A video course where a facilitator is the on-screen narrator. The learner moves through short concept segments,
then a workplace simulation where choices change what happens next. There are no scores. Each choice carries
three hidden measures (openness to learning, relationship trust, team engagement: low/medium/high) that are never
shown; they only decide which consequence the learner sees. Weaker choices get a second chance (a recovery
decision) rather than a dead end.

Every topic has **one all-staff version** and **job-family versions**. The concept segments, reflection, action
plan and facilitator material are shared. Each version has its own simulation set in that family's real work.

Format: `lib/trainings/schema.ts` (read it; every field is checked). Captions, transcript and decision map are
generated from the file, so do not write them.

Check every file you write and fix every problem until it prints ok:

    node scripts/trainings/check.ts data/trainings/<file>.json
    node scripts/trainings/check.ts --simulation data/trainings/drafts/<file>.json

## Coaching feedback: the six styles

- `affirm-extend`: name what the strong choice did well and what to build on.
- `compare-coach`: set the choice beside a stronger one and say what differs.
- `normalize-reframe`: say the reaction is common and why, then reframe it.
- `reflective-prompt`: one question that turns the learner to their own practice.
- `feed-forward`: one concrete thing to try next time, often with example words.
- `another-perspective`: how the same moment looks to someone else in the scene.

Every choice gets two to four of these. Every main decision has one strong choice (learning "high") with
`affirm-extend`. Write it as coaching, colleague to colleague, never as grading ("correct", "wrong", "score").

## Source rule: the corpus only

The subject matter comes only from the source readings for the topic (for Cultural Humility:
`data/trainings/sources/cultural-humility.json`, 29 records from 7 readings). Definitions, models, distinctions,
research and examples must be ones those readings contain; name the reading's slug in `sources` for each segment
and simulation. Do not bring in models from elsewhere (for example "Listen, Explore, Validate, Adapt" is not in
the corpus; do not use it unless a reading has it). The course design above is the only thing taken from outside.

**MMB's Leading with DEIA (also written DEAI) is held aside**: the owner is reviewing it first. Do not use, quote,
cite or paraphrase it, including the MMB Leadership Learning Hub page on cultural awareness, competence and humility.

## Job families (the versions)

From `data/workforce/dhs-workforce-and-job-competencies.txt`, sections 4 and 6. Each family's simulation must be
set in that family's real work at DHS, not a renamed generic meeting:

| id | Family | Typical roles | Work a scenario can be set in |
|---|---|---|---|
| executive | Executive leadership | Commissioner, deputies, assistant commissioners, inspector general | Setting direction, a budget or legislative proposal, consultation with Tribal Nations, public accountability |
| managers | Managers and directors | Human Services Manager 1 to 5, division directors | Running a statewide program, turning legislative requirements into services, staffing and budget choices |
| supervisors | Supervisors | Human Services Supervisor, program supervisors | One-to-ones, team meetings, feedback, assigning work, a team member's concern |
| policy-program | Policy and program professionals | Program Representative, Specialist, Consultant | Drafting a policy or bulletin, a stakeholder workgroup, county and lead-agency guidance |
| licensing-integrity | Licensing, investigations, program integrity | Licensors, investigators, auditors, background studies | A licensing visit, an interview, a correction order, a provider's or family's account |
| eligibility-public | Eligibility and direct public service | Eligibility operations, medical review, call lines | A call or an application, notices, a person who needs language help, a denial |
| data-research | Data, research and evaluation | Management Analyst, research and evaluation | Choosing categories, reporting disaggregated data, interpreting results with communities |
| finance-contracts | Finance, contracts and grants | Budget, accounting, contract and grant managers | A grant solicitation, scoring proposals, contract requirements for small community organizations |
| enterprise-services | Enterprise professional services | Legal, appeals, HR, equity, communications, training | An appeal hearing, an HR investigation or hiring panel, a public message, a training design |
| admin-support | Administrative and technical support | Office and Administrative Specialist, Customer Service Specialist | Front desk and phone contact, scheduling, arranging interpreters and accommodations, records |

Earlier DSD work names what each kind of role does (One DSD `lib/content/work-learning.ts`), for example
policy: "Examine who benefits from a rule, where it creates burden, and what evidence could support a better
alternative." Use these as grounding for what each family's work involves.

The all-staff version is `foundational`. Family versions are `intermediate` unless the source depth calls for advanced.

## The owner's wording rules (the checker enforces most)

- Never "AI" or "tutor".
- The narrator speaks to the learner as "you". No program voice: no "we", "us", "our" outside quoted dialogue.
- "the person or area responsible", never "the appropriate office" or similar.
- No notices about the system or about taking part: nothing about voluntary, optional, self-paced, saved, credit.
  Readers are colleagues; minimal instruction.
- Use People, Access and Culture wording; no DEI, DEIA or DEAI.
- No real staff names. Characters are fictional with first names only.
- Never infer a person's beliefs, needs, communication style or ability from a group they belong to. Scenarios
  model asking the person, not assuming. A community member raising a concern is never a stereotype.
- Disability: person-centered practice and informed choice, as the corpus frames them.
- Plain, warm, professional. Grade 9 to 11 for narration. Short sentences for speaking aloud.
- Not compliance training. People come to learn, grow and apply equity in their own work.

## Length

All-staff course about 45 to 60 minutes: shared segments about 30 to 35 minutes of narration (about 130 words a
minute when spoken), simulation about 15 minutes. Each family simulation about 12 to 15 minutes: three main
decisions with four choices each, at least one recovery decision, distinct consequences per choice.
