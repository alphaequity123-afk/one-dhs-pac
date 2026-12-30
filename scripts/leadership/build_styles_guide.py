"""Builds lib/leadership/styles/guide.json from the owner's leadership styles guide (.docx).

Usage: python -I scripts/leadership/build_styles_guide.py <guide.docx> lib/leadership/styles/guide.json

The guide's substance is kept as written. This script only:
  - splits it into the parts each style page shows,
  - applies the program's wording rules (People, Access and Culture language instead of the DEI/DEIA acronyms,
    "unexamined assumptions" for "unconscious bias"), and
  - calms a short list of alarm phrases so the voice stays direct, warm and consultative.
The one-line summaries, openers and related styles are written for the site and live in EDITORIAL below.
"""
import json
import re
import sys

import docx

SRC, OUT = sys.argv[1:3]

# Ordered: the most specific phrases first.
WORDING = [
    # Teach through decisions and their effects while preserving source headings for import.
    ("The structural weaknesses of authoritarianism compound over time.", "When disagreement carries a penalty, the costs build over time."),
    ("The greatest threat of directive leadership is contextual blindness.", "A quick directive can miss important details about the work."),
    ("The core weakness of bureaucratic leadership is rigidity in the face of complexity.", "Complex situations can call for more flexibility than a standard procedure allows."),
    ("The core weakness of charismatic leadership is the gap between inspiration and execution.", "A promising idea needs a plan for delivery."),
    ("The primary weakness of transformational leadership is operational and human overextension.", "Teams can run out of time and capacity when several changes arrive together."),
    ("The most acute threat is institutional pushback and political vulnerability.", "Changes to long-standing rules can meet resistance, especially when resources are at stake."),
    ("Two major threats can derail democratic leadership. The first is time-critical crisis: attempting to convene a consensus committee during an acute operational emergency or safety breach creates dangerous paralysis. The second, more corrosive threat is performative consultation (pseudo-participation). If a leader asks for staff input on a decision that has already been privately finalized, employees recognize it immediately. Once trust is broken by fake participation, staff disengage from future feedback channels entirely.", "Two questions can help a team decide how to involve people. How much time is available? Waiting for consensus during an emergency can delay action that protects people. What can participants still influence? Asking staff to weigh in after a decision is final can cost the team their trust and their input the next time."),
    ("The primary threat is unequal or politicized delegation.", "Look at how the team distributes assignments that can open doors."),
    ("Two major threats undermine distributed models.", "Shared leadership needs clear agreements about emergencies and who takes a turn leading."),
    ("and treats burnout as a systemic risk rather than an individual weakness.", "and looks at workload and working conditions when signs of burnout appear."),
    ("The primary structural weakness of servant leadership is boundary erosion.", "Supporting the team becomes harder when the boundaries of the role are unclear."),
    ("The primary organizational threat is uneven access.", "Check who has regular access to coaching."),
    ("The most subtle threat to ethical leadership is moral licensing and blind spots.", "Even a decision made with care can produce an unfair result."),
    ("The greatest threat to inclusive leadership is performative tokenism.", "An invitation carries more weight when people can influence the outcome."),
    ("Staff see unfair rules named and changed; without practical tools, middle managers can feel blamed rather than equipped.", "Staff can name unfair rules and help change them. Managers need practical tools and the authority to act on what staff identify."),
    ("Diversity, Equity, Inclusion, and Accessibility (DEIA)", "equity, access and inclusion"),
    ("Diversity, Equity, Inclusion, and Accessibility", "equity, access and inclusion"),
    ("diversity, equity, and inclusion", "equity, access and inclusion"),
    ("Organizational DEIA", "equity, access and inclusion"),
    ("DEIA hazard", "equity hazard"),
    ("DEIA failure", "equity failure"),
    ("DEIA committees", "equity committees"),
    ("DEIA efforts", "equity efforts"),
    ("DEIA standards", "equity and accessibility standards"),
    ("When DEIA is", "When equity work is"),
    ("view DEIA purely", "view equity work purely"),
    ("DEIA collapses", "equity work collapses"),
    ("embedding DEIA directly", "embedding equity directly"),
    ("shifting DEIA from", "shifting equity work from"),
    ("Advancing DEIA", "Advancing equity"),
    ("harms DEIA is", "harms equity work is"),
    ("of DEIA are", "of equity work are"),
    ("advances DEIA equitably", "advances equity fairly"),
    ("advances DEIA rather", "advances equity rather"),
    ("advances DEIA across", "advances equity across"),
    ("organizational DEIA goals", "organizational equity goals"),
    ("a DEIA initiative", "an equity initiative"),
    ("DEIA initiatives", "equity initiatives"),
    ("DEIA initiative", "equity initiative"),
    ("DEIA strategies", "Equity strategies"),
    ("DEIA programs", "Equity programs"),
    ("DEIA advisory work", "equity and access advisory work"),
    ("DEIA speech", "speech about equity"),
    ("DEIA work", "equity, access and inclusion work"),
    ("DEIA goals", "equity goals"),
    ("DEIA impact", "equity impact"),
    ("DEIA blind spot", "equity blind spot"),
    ("Elevating DEIA", "Elevating equity"),
    ("Moving DEIA", "Moving equity"),
    ("Turning DEIA", "Turning equity"),
    ("for DEIA", "for equity, access and inclusion"),
    ("to DEIA", "to equity, access and inclusion"),
    ("advance DEIA", "advance equity, access and inclusion"),
    ("advances DEIA", "advances equity, access and inclusion"),
    ("If DEIA", "If equity work"),
    ("put DEIA", "put equity"),
    ("make DEIA", "make equity"),
    ("helps DEIA", "helps equity work"),
    ("DEIA", "equity, access and inclusion"),
    ("unconscious bias", "unexamined assumptions"),
    ("Unconscious Bias", "Unexamined Assumptions"),
]

CALM = [
    ("creates massive institutional risk", "carries serious institutional risk"),
    ("is fundamentally incompatible with genuine", "works against genuine"),
    ("Destruction of Psychological Safety", "Loss of Psychological Safety"),
    ("is rooted in domination and ego", "is rooted in control for its own sake"),
    ('"Tyranny of the Majority" and Marginalized Outvoting', "When the Majority Outvotes the People Most Affected"),
    ("is quietly, pervasively destructive to", "is quietly and steadily harmful to"),
    ("it has zero durability", "it does not last"),
    ("Zero Traction on Equity Goals", "Equity Goals That Never Gain Traction"),
    ("Severe Disadvantage for", "A Heavier Burden on"),
    ("creates severe operational and legal exposure", "creates serious operational and legal exposure"),
    ("The most dangerous failure mode", "The most serious failure mode"),
    ("toxic, controlling environments", "controlling environments"),
    ("toxic behavior", "harmful behavior"),
    ("One of the fastest ways to destroy an inclusive culture", "One of the fastest ways to undo an inclusive culture"),
    ("when internal dissent is crushed", "when internal dissent is shut down"),
    ("recognize the theater immediately", "recognize it immediately"),
    ("Organizations cannot \"coach around\" entrenched authoritarianism with surface-level workshops.",
     "Workshops alone will not change entrenched authoritarian habits."),
]

SMALL = {"a", "an", "and", "as", "at", "by", "for", "from", "in", "into", "of", "on", "or", "over", "the", "to", "with", "without", "before", "through", "than", "rather", "beyond", "toward", "up", "when", "who", "that", "is", "are", "be"}
KEEP = {"ADA", "WCAG", "LGBTQ+", "Deaf", "HR", "DHS", "DSD", "I", "PTO", "SOPs", "360-Degree"}


def fix(text: str) -> str:
    for old, new in WORDING + CALM:
        text = text.replace(old, new)
    text = text.replace("“", '"').replace("”", '"').replace("’", "'").replace("‘", "'")
    return re.sub(r"\s+", " ", text).strip()


def sentence_case(title: str) -> str:
    words = title.split(" ")
    out = []
    for i, w in enumerate(words):
        bare = w.strip('"()')
        if bare in KEEP or (bare.isupper() and len(bare) > 1):
            out.append(w)
        elif i == 0:
            low = w.lower()
            out.append('"' + low[1:2].upper() + low[2:] if low.startswith('"') else low[:1].upper() + low[1:])
        else:
            out.append(w.lower())
    return " ".join(out)


def split_label(text: str):
    if ": " in text:
        label, rest = text.split(": ", 1)
        if len(label) < 90:
            return label, rest
    return "", text


EDITORIAL = {
    "Authoritarian": dict(
        slug="authoritarian", group="command",
        summary="Authority held for its own sake, with obedience treated as loyalty.",
        staff="Staff learn that silence is safer than candor, so problems reach the leader late or not at all.",
        opener="Most leaders who drift toward this style do so under pressure, not by design. If some of these patterns feel familiar, this page is a place to look at them honestly and choose a different path.",
        related=["directive", "ethical"]),
    "Autocratic or Directive": dict(
        slug="directive", group="command",
        summary="The leader sets the goal, the method and the deadline, and checks the work closely.",
        staff="Clear direction steadies staff in a crisis; as a permanent habit, it leaves experienced people waiting for instructions.",
        opener="Directive leadership is a tool, and a good one in the right moment. The question this page helps you answer is when to use it, and when to put it down.",
        related=["authoritarian", "adaptive-situational"]),
    "Transactional": dict(
        slug="transactional", group="command",
        summary="Clear expectations, measured results and consequences that follow from them.",
        staff="Staff know exactly what counts; work that is not measured, including much of the care in the job, can go unseen.",
        opener="Clear expectations are a kindness to staff. This page looks at how to keep that clarity while making sure the measures reward the work that matters most.",
        related=["procedural", "transformational"]),
    "Bureaucratic or Procedural": dict(
        slug="procedural", group="command",
        summary="Leadership through rules, procedures and documented process.",
        staff="Consistent rules protect staff and the public from favoritism; rigid rules can turn people into case numbers.",
        opener="In public service, procedure protects people. This page helps you tell the rules that protect from the rules that only protect the routine.",
        related=["transactional", "ethical"]),
    "Charismatic": dict(
        slug="charismatic", group="vision",
        summary="Influence that comes from personal conviction, presence and story.",
        staff="Staff feel energy and pride; when the follow-through does not match the words, trust falls further than it rose.",
        opener="The ability to move a room is a real gift. This page is about turning that energy into work that lasts after the speech ends.",
        related=["transformational", "transformative"]),
    "Transformational": dict(
        slug="transformational", group="vision",
        summary="Connecting daily work to a shared purpose while developing the people who carry it.",
        staff="Staff grow and find meaning in the work; without limits on pace, the same staff can wear out from constant change.",
        opener="Transformational leadership is one of the most studied and effective approaches. This page also names the blind spot it shares with good intentions: a vision that does not look at who is left out.",
        related=["transformative", "charismatic"]),
    "Transformative or Equity-Centered": dict(
        slug="transformative", group="vision",
        summary="Leadership that examines power and redesigns the systems that produce unequal results.",
        staff="Staff see unfair rules named and changed; without practical tools, middle managers can feel blamed rather than equipped.",
        opener="This style asks leaders to look closely at who is served well and who is not, and to treat the gap as a design problem they can fix. This page shows how to do that steadily and practically.",
        related=["transformational", "inclusive"]),
    "Adaptive and Situational": dict(
        slug="adaptive-situational", group="vision",
        summary="Matching the approach to the challenge and to each person's readiness.",
        staff="Staff get the support that fits them; if readiness is judged through unexamined assumptions, some staff are held back.",
        opener="Good leaders read the moment. This page helps you check that your reading of people's readiness is fair, and that patience never becomes a reason to wait on urgent fixes.",
        related=["directive", "coaching"]),
    "Democratic or Participative": dict(
        slug="participative", group="participation",
        summary="Inviting structured input before a decision, while the leader keeps the final call.",
        staff="Staff own the decisions they helped shape; open discussion can still favor the loudest voices.",
        opener="Asking for input is one of the most respectful things a leader can do. This page shows how to make sure every voice has a real chance to count.",
        related=["shared", "inclusive"]),
    "Laissez-Faire": dict(
        slug="laissez-faire", group="participation",
        summary="Little direction, little feedback and decisions left to drift.",
        staff="Without guidance, informal power fills the gap, and the staff with the least insider knowledge pay the most.",
        opener="Hands-off leadership often grows from overload or a wish to avoid conflict, not from indifference. This page helps you notice it early and move toward real, supported delegation.",
        related=["empowering", "shared"]),
    "Empowering or Delegative": dict(
        slug="empowering", group="participation",
        summary="Handing over real authority, with clear goals, resources and support.",
        staff="Staff grow by owning real decisions; trust that is extended unevenly holds some of them back.",
        opener="Real delegation is one of the strongest ways to grow people. This page looks at how to extend that trust fairly, and how to set people up to succeed.",
        related=["laissez-faire", "coaching"]),
    "Shared or Distributed": dict(
        slug="shared", group="participation",
        summary="Leadership spread across many people, each leading where they know the most.",
        staff="More staff get to lead and be seen; unrecognized leadership work can become a quiet source of burnout.",
        opener="Leadership does not have to sit with one person. This page helps you spread it widely while keeping clear who answers for the outcome.",
        related=["participative", "empowering"]),
    "Servant": dict(
        slug="servant", group="people",
        summary="The leader's first job is to remove barriers and help people grow.",
        staff="Staff feel backed and cared for; kindness without accountability can leave unfair systems in place.",
        opener="Servant leadership fits the heart of human services work. This page helps you pair that care with the firmness that fairness sometimes requires.",
        related=["coaching", "inclusive"]),
    "Coaching or Developmental": dict(
        slug="coaching", group="people",
        summary="Growing people through questions, feedback and stretch opportunities.",
        staff="Staff build skill and confidence; coaching time that goes mostly to people like the leader widens gaps.",
        opener="Coaching is how leaders multiply what their teams can do. This page helps you make sure that development reaches everyone, not only the people it comes easiest with.",
        related=["servant", "empowering"]),
    "Ethical": dict(
        slug="ethical", group="people",
        summary="Leading by clear values, applied the same way to everyone.",
        staff="Staff trust that rules apply to everyone; treating every situation the same can miss real differences in need.",
        opener="Integrity is the foundation of trust in public service. This page explores what it takes to hold that standard consistently, including when the person challenged is you.",
        related=["inclusive", "procedural"]),
    "Inclusive": dict(
        slug="inclusive", group="people",
        summary="Making sure everyone is invited in, can take part fully and can influence the result.",
        staff="Staff feel they belong and can contribute their best; warmth alone does not fix unfair structures.",
        opener="Inclusive leadership shows up in small daily choices: who is asked, who is heard and who gets credit. This page helps you make those choices on purpose.",
        related=["transformative", "participative"]),
}

GROUPS = [
    dict(id="command", title="Command, structure and compliance",
         description="How leaders hold authority, set rules and keep work reliable."),
    dict(id="vision", title="Vision, inspiration and systemic change",
         description="How leaders set direction, inspire and change the systems people work within."),
    dict(id="participation", title="Participation, empowerment and shared power",
         description="How leaders share decisions, hand over authority and spread leadership across a team."),
    dict(id="people", title="People, values and culture",
         description="How leaders serve, develop and include people, and hold to shared values."),
]

SWOT = {"Strengths": "helps", "Weaknesses": "falls_short", "Opportunities": "on_purpose", "Threats": "at_risk"}

doc = docx.Document(SRC)
styles, cur, part, sub = [], None, None, None
for p in doc.paragraphs:
    text = p.text.strip()
    if not text or text.startswith("CLUSTER "):
        continue
    kind = p.style.name
    if kind == "Heading 1":
        m = re.match(r"Style \d+: (.+?) Leadership$", text)
        if not m:
            cur = None
            continue
        name = m.group(1)
        cur = dict(name=(name + " leadership").lower().capitalize(), key=name,
                   look=dict(paragraphs=[], behaviors_intro="", behaviors=[]),
                   swot={}, impact=dict(intro=[], points=[], what_to_do_intro="", what_to_do=[]))
        styles.append(cur)
        part = sub = None
        continue
    if cur is None:
        continue
    if kind == "Heading 2":
        part = "look" if text.startswith("Part 1") else "swot" if text.startswith("Part 2") else "impact"
        sub = None
        continue
    if kind == "Heading 3":
        if part == "swot":
            sub = SWOT[text.split(" ")[0]]
            cur["swot"][sub] = []
        elif text.startswith("Practical Mitigation"):
            sub = "what_to_do"
        else:
            m = re.match(r"\d+\.\s*(?:(Positive Lever|Negative Risk):\s*)?(.+)$", text)
            tone = "help" if m.group(1) == "Positive Lever" else "risk" if m.group(1) == "Negative Risk" else "risk"
            cur["impact"]["points"].append(dict(tone=tone, title=sentence_case(fix(m.group(2))), text=[]))
            sub = "point"
        continue
    body = fix(text)
    if part == "look":
        if kind == "List Bullet":
            label, rest = split_label(body)
            cur["look"]["behaviors"].append(dict(label=label, text=rest))
        elif body.endswith("include:"):
            cur["look"]["behaviors_intro"] = body
        else:
            cur["look"]["paragraphs"].append(body)
    elif part == "swot":
        cur["swot"][sub].append(body)
    elif part == "impact":
        if sub == "what_to_do":
            if kind == "List Bullet":
                label, rest = split_label(body)
                cur["impact"]["what_to_do"].append(dict(label=label, text=rest))
            else:
                cur["impact"]["what_to_do_intro"] = body
        elif sub == "point":
            cur["impact"]["points"][-1]["text"].append(body)
        else:
            cur["impact"]["intro"].append(body)

assert len(styles) == 16, len(styles)
for s in styles:
    e = EDITORIAL[s.pop("key")]
    s.update(e)
    assert len(s["swot"]) == 4, s["name"]
    assert len(s["impact"]["points"]) == 5, s["name"]
    assert s["impact"]["what_to_do"], s["name"]

order = [e["slug"] for e in EDITORIAL.values()]
styles.sort(key=lambda s: order.index(s["slug"]))
slugs = {s["slug"] for s in styles}
for s in styles:
    assert all(r in slugs for r in s["related"]), s["slug"]

blob = json.dumps(styles)
for bad in ("DEIA", "DEI ", "Unconscious", "unconscious bias", "massive", "toxic", "zero durability"):
    assert bad not in blob, bad

with open(OUT, "w", encoding="utf-8", newline="\n") as f:
    json.dump(dict(groups=GROUPS, styles=styles), f, ensure_ascii=False, indent=1)
print("styles", len(styles), "chars", len(blob))
