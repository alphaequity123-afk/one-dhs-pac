"""Slide plan for the Storyline version of "African American and Black Minnesotans".

Source: the course's own text (content.json: the course data; blocks.json: each block's text as shown).
Every piece of course text lands somewhere: on a slide, on a layer, in the narration, in the practice
questions or in the full brief. Writes plan.json next to this file.
Usage: python3 -I plan.py
"""
import json, os, re

HERE = os.path.dirname(os.path.abspath(__file__))
C = json.load(open(f"{HERE}/content.json"))
DATA, PARTS = C["data"], C["parts"]
B = json.load(open(f"{HERE}/blocks.json"))
ALT = {it["i"]: it["alt"] for items in PARTS.values() for it in items if it["t"] == "img" and it.get("alt")}


def para(block, start):
    """The paragraph in a block that starts with `start`."""
    for p in re.split(r"\n\s*\n|\n", block):
        p = p.strip()
        if p.startswith(start):
            return p
    raise KeyError(start)


def item(part, kind, start):
    for it in PARTS[part]:
        if it["t"] == kind and it.get("x", "").startswith(start):
            return it["x"]
    raise KeyError((part, kind, start))


def narr(part):
    return B[part][1].split("\n", 1)[1].strip()


def photo(i, side="left", caption=None):
    return {"file": f"{i}.jpg", "alt": ALT[i], "caption": caption, "side": side}


TITLE = "African American and Black Minnesotans"
SUB = "One DSD — People, Access and Culture"

# ---------- welcome ----------
w = PARTS["welcome"]
lead = item("welcome", "p", "A practical, honest learning space")
note = item("welcome", "p", "I'm glad you're taking time")
lpa = [x["x"] for x in w if x["t"] == "p" and x["x"].startswith(("Understand the four-century", "Walk through realistic", "Connect what you learn"))]
lpa_heads = [x["x"] for x in w if x["t"] == "h3"][:3]
rule = item("welcome", "blockquote", "“The brief")
rule_cap = item("welcome", "figcaption", "Read a community brief").replace("Learning here is voluntary.", "").strip()
cover_cards = [x["x"] for x in w if x["t"] == "button" and not x["x"].startswith(("Begin", "Go to"))]
map_titles = ["Where We Start: Shared Values, History & Place", "Family, Faith, Names, Education & Voice",
              "Trust, Health & Everyday Agency Decisions", "Walking Through Denise's Story & Your Own Work"]
map_text = [c[len(t):].strip() for c, t in zip(cover_cards, map_titles)]
fits = [x["x"] for x in w if x["t"] == "p" and x["x"].startswith(("One DSD — People, Access and Culture brings", "As you move through"))]

slides = []
S = slides.append

S({"id": "w1", "scene": "Welcome", "kind": "cover", "title": TITLE, "lead": lead, "time": "About 40 minutes",
   "photo": photo(0, "right"), "buttons": [{"label": "Begin", "action": "Jump to next slide"}],
   "narration": note})
S({"id": "w2", "scene": "Welcome", "kind": "cards", "title": "How the course works",
   "cards": [{"tag": k, "title": h, "text": t.split("—")[0].rstrip(" ,") + "."} for k, h, t in zip(["Learn", "Practice", "Act"], lpa_heads, lpa)],
   "narration": "Here is how the course works.\n" + "\n".join(f"{k}. {h}. {t}" for k, h, t in zip(["Learn", "Practice", "Act"], lpa_heads, lpa)),
   "keep": lpa})
S({"id": "w3", "scene": "Welcome", "kind": "quote", "title": "Our ground rule", "quote": rule, "caption": rule_cap,
   "extra": "Learning here is voluntary.", "narration": f"Our ground rule. {rule} {rule_cap} Learning here is voluntary."})
S({"id": "w4", "scene": "Welcome", "kind": "map", "title": "What we’ll cover together",
   "cards": [{"title": t, "photo": f"{i}.jpg", "alt": ALT[i]} for t, i in zip(map_titles, [5, 7, 12, 15])],
   "buttons": [{"label": "How this course fits in One DSD", "layer": "How this course fits"}],
   "narration": "Here is what we'll cover together.\n" + "\n".join(f"{t}. {x}" for t, x in zip(map_titles, map_text)),
   "layers": [{"name": "How this course fits", "heading": "Part of a living platform—not a standalone slide deck",
               "body": [fits[0], fits[1].replace("in the Read the Full Background drawer and downloadable chapter brief", "in the full brief, ready to open in the Resources tab"),
                        "Related in One DSD, all in the Resources tab: How to Use One DSD, the Full Culture Profile, the Equity Analysis Toolkit, and Across One DHS."]}],
   "keep": map_text})

# ---------- part openers ----------
def opener(pid, part, scene):
    head = B[part][0].split("\n")[0].strip()
    lead = B[part][0].split("\n\n")[1].split("\n")[0].strip()
    return {"id": pid, "scene": scene, "kind": "section", "title": head, "lead": lead, "narration": f"{head}.\n{lead}\n{narr(part)}"}

# ---------- part 1 ----------
SC1 = "Where we start"
S(opener("a1", "p1", SC1))
V = DATA["SHARED_VALUES"]
S({"id": "a2", "scene": SC1, "kind": "tabs", "title": "Five shared values that steady our daily work", "tag": "Learn", "topic": "Begin With Equity",
   "intro": "Click each value to see what it sounds like in real DSD conversations and decisions.",
   "tabs": [v["name"] for v in V], "panel": {"name": V[0]["name"], "head": V[0]["summary"], "text": V[0]["practice"]},
   "layers": [{"name": v["name"], "panel": {"name": v["name"], "head": v["summary"], "text": v["practice"]}} for v in V[1:]],
   "narration": f"Five shared values that steady our daily work: Dignity, Fairness, Access, Belonging, and Accountability. Select each value to see what it sounds like in real DSD conversations and decisions.\nDignity. {V[0]['summary']} {V[0]['practice']}"})
b = B["p1"][3]
scope = para(b, "One of the first habits")
lm = [l.strip() for l in b.split("Learn more", 1)[1].strip().split("\n") if l.strip()]
# Storytelling, not statistics (program owner, 2026-12-24): the voice and the slide tell whose story this is; the
# figures, with their sources, wait under Learn more for anyone who wants to go deeper.
S({"id": "a3", "scene": SC1, "kind": "photo", "title": "Knowing who a brief speaks about—and who it doesn't", "tag": "Learn",
   "topic": "Scope, Origins & The Great Migration", "photo": photo(5, "left", b.split("\n")[0].strip()),
   "body": ["This brief centers African Americans—descendants of enslaved Africans in the United States.",
            "Their family stories often carry Southern roots, Great Migration journeys, and generations of Minnesota life.",
            "Separate One DSD briefs cover Somali, Ethiopian, Liberian, Nigerian, and other African diaspora neighbors."],
   "buttons": [{"label": "Learn more", "layer": "Learn more: four centuries"}, {"label": "See the numbers", "layer": "The numbers"}],
   "layers": [{"name": "Learn more: four centuries", "items": [l.split(":", 1) for l in lm]},
              {"name": "The numbers", "heading": "Who this brief centers", "body": [scope]}],
   "narration": "One of the first habits of good cross-cultural work is precision. This brief centers African Americans—"
                "descendants of enslaved Africans in the United States. Picture a family album: Southern roots, Great Migration "
                "journeys, and generations of Minnesota life. Separate One DSD briefs cover Somali, Ethiopian, Liberian, Nigerian, "
                "and other African diaspora neighbors, so we never lump distinct histories into one box.",
   "keep": [scope]})
b = B["p1"][4]
rondo = para(b, "Think about a place")
touch = b.split("Shared cultural touchstones (remembering \"not one life\")", 1)[1].split("Dates to plan around")[0].strip()
rows = [r.split("\t") for r in b.split("Dates to plan around", 1)[1].strip().split("\n") if "\t" in r]
S({"id": "a4", "scene": SC1, "kind": "photo", "title": "A street address never tells the whole story of a neighborhood", "tag": "Learn",
   "topic": "Place, Memory & Core Touchstones", "photo": photo(6, "right", b.strip().split("\n")[-1].strip()),
   "body": ["In Minnesota, Black families built thriving communities across North and South Minneapolis, Saint Paul's Rondo neighborhood, and diversifying suburbs.",
            "Before Interstate 94 cut through Rondo and displaced hundreds of families, it was a vibrant center of Black-owned businesses, churches, and civic pride. Today, ReConnect Rondo works toward a land bridge and cultural enterprise district to repair that harm."],
   "buttons": [{"label": "Shared cultural touchstones", "layer": "Shared cultural touchstones"}, {"label": "Dates to plan around", "layer": "Dates to plan around"}],
   "layers": [{"name": "Shared cultural touchstones", "heading": "Shared cultural touchstones (remembering \"not one life\")", "body": [touch]},
              {"name": "Dates to plan around", "heading": "Dates to plan around", "table": rows}],
   "narration": rondo, "keep": [rondo]})
S({"kind": "question", "id": "m1", "scene": SC1})
def act(pid, part, scene, i):
    t = B[part][i]
    return {"id": pid, "scene": scene, "kind": "act", "title": "One small shift this week", "tag": "Act", "topic": "One Small Shift This Week",
            "text": t.split("\n\n", 1)[1].strip(), "narration": "One small shift this week.\n" + t.split("\n\n", 1)[1].strip()}
S(act("a5", "p1", SC1, 6))

# ---------- part 2 ----------
SC2 = "Family, faith and voice"
S(opener("b1", "p2", SC2))
b = B["p2"][2]
kin = para(b, "In many Black Minnesotan households")
S({"id": "b2", "scene": SC2, "kind": "photo", "title": "Honor family closeness without assuming who holds the mic", "tag": "Learn",
   "topic": "Family, Kinship & Clarifying Roles", "photo": photo(7, "left", b.split("\n")[0].strip()),
   "body": ["In many Black Minnesotan households, kinship reaches well beyond biological boxes on an intake form—embracing extended relatives, elders, godparents, and chosen family.",
            "That warmth is a real strength. At the same time, someone who helps open a door is not automatically the person who should receive a private service call."],
   "narration": kin, "keep": [kin]})
roles = re.findall(r"\d\. ([^\n]+)\n\n([^\n]+)", b)
S({"id": "b3", "scene": SC2, "kind": "cards", "title": "Three roles that should never be blurred",
   "cards": [{"title": t, "text": x} for t, x in roles],
   "narration": "Three roles that should never be blurred.\n" + "\n".join(f"{t}. {x}" for t, x in roles)})
b = B["p2"][3]
faith = para(b, "Pilgrim Baptist Church")
greet = [l.strip().split(":", 1) for l in b.split("Greetings and names", 1)[1].strip().split("\n")[:2]]
S({"id": "b4", "scene": SC2, "kind": "photo", "title": "Small courtesies signal respect before policy ever comes up", "tag": "Learn",
   "topic": "Faith Traditions, Greetings & Names", "photo": photo(8, "right", b.strip().split("\n")[-1].strip()),
   "body": ["Black churches have long anchored civic life and mutual aid across Minnesota—Pilgrim Baptist Church was founded in Saint Paul in 1866.",
            "Never assume faith—simply leave room for it if the person brings it forward."],
   "buttons": [{"label": "Greetings and names", "layer": "Greetings and names"}, {"label": "Learn more", "layer": "Learn more: faith"}],
   "layers": [{"name": "Greetings and names", "heading": "Greetings and names", "items": greet},
              {"name": "Learn more: faith", "heading": "Faith in community life", "body": [faith]}],
   "narration": "Pilgrim Baptist Church was founded in Saint Paul in 1866 by Robert Thomas Hickman and fellow worshippers, and "
                "Black churches have long anchored civic life and mutual aid across Minnesota. Faith runs deep for many families. "
                "Others hold no religion, or follow Muslim and African spiritual traditions. Never assume faith—simply leave room "
                "for it if the person brings it forward.",
   "keep": [faith]})
S({"kind": "question", "id": "m2", "scene": SC2})
S({"kind": "question", "id": "m3", "scene": SC2})
b = B["p2"][5]
rich = re.findall(r"([^\n]+)\n\n([^\n]+)", b.split("\n", 2)[2])
TOLD = {  # the same cards told as a story, without figures; the figures stay in Learn more
    "Roughly 30% of Black adults hold a bachelor's degree versus ~40% of white adults (Pew), alongside the proud legacy of HBCUs.":
        "Education carries deep family and community pride, with the proud legacy of HBCUs at its heart.",
    ", and sports leadership (NBA ~70%, NFL ~58%, MLB ~7%), ": ", and leadership on the court and the field, ",
}
def told(x):
    for a, b2 in TOLD.items(): x = x.replace(a, b2)
    return x
rich_told = [(t, told(x)) for t, x in rich]
S({"id": "b5", "scene": SC2, "kind": "cards", "title": "Seeing the full richness of community life", "tag": "Learn",
   "topic": "Education, Communication & Cultural Vitality",
   "cards": [{"title": t, "text": x, "photo": f"{i}.jpg", "alt": ALT[i]} for (t, x), i in zip(rich_told, [9, 10, 11])],
   "buttons": [{"label": "Learn more", "layer": "Learn more: community life"}],
   "layers": [{"name": "Learn more: community life", "heading": "Seeing the full richness of community life", "items": [[t, x] for t, x in rich]}],
   "narration": "Seeing the full richness of community life.\n" + "\n".join(f"{t}. {x}" for t, x in rich_told)})
S(act("b6", "p2", SC2, 6))

# ---------- part 3 ----------
SC3 = "Trust and everyday decisions"
S(opener("c1", "p3", SC3))
# Spoken, the brief's section name "the 40%" sounds like a statistic; the voice leaves it out, the slide keeps it.
slides[-1]["narration"] = slides[-1]["narration"].replace('—what our brief calls "the 40%."', ".")
assert "40%" not in slides[-1]["narration"]
trio = re.findall(r"([^\n]+)\n\n([^\n]+)", B["p3"][2])
TOLD.update({" (Black patients make up 1/3 of U.S. dialysis patients)": "",
             "compounding stress from anti-Black racism (~2.5x police violence rate)": "compounding stress from anti-Black racism, including police violence,"})
trio_told = [(t, told(x)) for t, x in trio]
S({"id": "c2", "scene": SC3, "kind": "cards", "title": "Trust is earned through everyday choices",
   "cards": [{"title": t, "text": x, "photo": f"{i}.jpg", "alt": ALT[i]} for (t, x), i in zip(trio_told, [12, 13, 14])],
   "buttons": [{"label": "Learn more", "layer": "Learn more: everyday choices"}],
   "layers": [{"name": "Learn more: everyday choices", "heading": "Trust is earned through everyday choices", "items": [[t, x] for t, x in trio]}],
   "narration": "\n".join(f"{t}. {x}" for t, x in trio_told)})
G = DATA["AGENCY_GATES"]
S({"id": "c3", "scene": SC3, "kind": "gates", "title": "Six everyday agency moments that make or break trust", "tag": "Learn & Act",
   "topic": "Where Policy Meets People (The 40%)", "intro": "Pick a part of our work below to compare what happens on autopilot versus what builds genuine trust.",
   "tabs": [g["title"] for g in G], "panel": {"name": G[0]["title"], "risk": G[0]["risk"], "move": G[0]["move"]},
   "layers": [{"name": g["title"], "panel": {"name": g["title"], "risk": g["risk"], "move": g["move"]}} for g in G[1:]],
   "narration": f"Six everyday agency moments that make or break trust. Select a part of our work to compare what happens on autopilot versus what builds genuine trust.\nChild welfare. {G[0]['risk']} What builds real trust: {G[0]['move']}"})
S({"kind": "question", "id": "m4", "scene": SC3})
S(act("c4", "p3", SC3, 5))

# ---------- part 4 ----------
SC4 = "Denise’s story and your plan"
S(opener("d1", "p4", SC4))
b = B["p4"][2]
den = para(b, "Denise records")
side = para(b, "Where things went sideways")
S({"id": "d2", "scene": SC4, "kind": "photo", "title": "What did Denise actually turn down?", "tag": "Denise’s story", "topic": "Saint Paul Conversation",
   "photo": photo(15, "left"), "quote": "“I said no to six thirty. I still need a ride.” — Denise",
   "body": ["Denise records her neighbors' oral histories in Saint Paul and uses a power wheelchair. Her aunt Jo knows half the block and gladly makes introductions, while Denise handles her own recording and travel.",
            "Before neighbors head home, Denise plays back their recordings until 7:00 p.m. so they can correct a name, add a memory, or ask her to leave something out."],
   "narration": f"What did Denise actually turn down? Denise says: I said no to six thirty. I still need a ride.\n{den}", "keep": [den]})
S({"id": "d3", "scene": SC4, "kind": "file", "title": "Where things went sideways", "tag": "Denise’s story", "topic": "Saint Paul Conversation",
   "file": "“Declined transportation.”", "body": ["The only ride offered leaves at 6:30 p.m., and her file now simply says “Declined transportation.”",
                                                   "If you were the next person opening that file, what would you assume?"],
   "narration": side, "keep": [side]})
for q in ("d1", "d2", "d3"):
    S({"kind": "question", "id": q, "scene": SC4})
b = B["p4"][4]
inst = para(b, "Rewrite the vague note")
S({"id": "d4", "scene": SC4, "kind": "entry", "title": "Fix the file entry so the next colleague gets it right", "tag": "Practice", "topic": "Try Writing the Note Yourself",
   "intro": inst, "start": "Declined transportation. Family involved.",
   "buttons": [{"label": "See the recommended note", "layer": "Recommended note"}],
   "layers": [{"name": "Recommended note", "heading": "Recommended case note",
               "body": ["“Denise declined the 6:30 pickup. She requests an accessible ride at 7:15 from the side entrance. Contact Denise directly.”",
                        "Notice how plain and respectful that is—the next colleague can act right away without guessing or bypassing Denise."],
               "list_head": "A strong note:", "list": ["Clearly states the time (declined 6:30 / needs 7:15)", "Includes accessibility and the level side entrance",
                                                        "Tells the next colleague to contact Denise directly", "Removes vague 'family involved' or shifting rides onto Aunt Jo"]}],
   "narration": f"Try writing the note yourself. {inst}", "keep": [inst]})
steps = re.findall(r"\d\. ([^\n]+)\n\n([^\n]+)", B["p4"][5])
S({"id": "d5", "scene": SC4, "kind": "steps", "title": "A simple 5-step conversation guide for everyday work", "tag": "Act", "topic": "Keep These Five Questions Close",
   "steps": [{"title": t, "text": x} for t, x in steps],
   "narration": "Keep these five questions close. A simple five-step conversation guide for everyday work.\n" + "\n".join(f"{t}. {x}" for t, x in steps)})
fields = [x["x"] for x in PARTS["p4"] if x["t"] == "label"]
S({"id": "d6", "scene": SC4, "kind": "form", "title": "Turn this learning into one concrete commitment", "tag": "Act", "topic": "Bring One Real Decision From Your Own Work",
   "intro": "Pick one live notice, meeting, service, or policy in your unit and map it to the Equity Analysis Toolkit.", "fields": fields,
   "buttons": [{"label": "See the DHS areas", "layer": "DHS areas"}, {"label": "See the Toolkit parts", "layer": "Toolkit parts"},
               {"label": "Download the commitment card", "action": "Open the Word card from Resources"}],
   "layers": [{"name": "DHS areas", "heading": "Your division or partner DHS area", "columns": [["", DATA["DHS_AREAS"]]]},
              {"name": "Toolkit parts", "heading": "Where you are in the Equity Analysis Toolkit", "columns": [["", DATA["TOOLKIT_PARTS"]]]}],
   "narration": "Turn this learning into one concrete commitment. Pick one live notice, meeting, service, or policy in your unit and map it to the Equity Analysis Toolkit. Write down the decision in front of you, the assumption you want to check directly with people, how you'll make participation accessible, and who owns the next step."})
bia = re.findall(r"(Before the Work|In the Room|After the Work)\n\n([^\n]+)", B["p4"][6])
S({"id": "d7", "scene": SC4, "kind": "cards", "title": "Before, in the room, and after", "cards": [{"title": t, "text": x} for t, x in bia],
   "narration": "\n".join(f"{t}. {x}" for t, x in bia)})

# ---------- practice questions (imported into Storyline from questions.txt) ----------
questions = []
for key in ("m1", "m2", "m3", "m4", "d1", "d2", "d3"):
    sc = DATA["SCENARIOS"][key]
    tag = sc["tag"].split(" · ")
    questions.append({"id": key, "title": sc["title"], "prompt": sc["prompt"], "label": "Denise’s story" if tag[0].startswith("Denise") else "Practice",
                      "topic": [t for t in tag[1:] if not re.match(r"Step \d+ of \d+", t)][-1],
                      "options": [{"label": o["label"], "recommended": o["recommended"],
                                   "feedback": ("Why this works: " if o["recommended"] else "Pause and look closer: ") + o["consequence"]} for o in sc["options"]]})

# "Always date evidence before citing." stays out, as in the redesigned course (no source-check dating).
brief = [{"part": p, "sections": [{"title": s["title"], "body": s["body"].replace(" Always date evidence before citing.", "")}
                                  for s in DATA["REFERENCE_DRAWERS"][p]]} for p in ("p1", "p2", "p3")]
part_names = {"p1": map_titles[0], "p2": map_titles[1], "p3": map_titles[2]}

plan = {"course": TITLE, "sub": SUB, "music": "sunshine", "slides": slides, "questions": questions,
        "brief": [dict(b, name=part_names[b["part"]]) for b in brief],
        "card": {"ground_rule": rule.strip("“”"), "fields": fields, "toolkit": DATA["TOOLKIT_PARTS"], "areas": DATA["DHS_AREAS"],
                 "steps": [{"title": t, "text": x} for t, x in steps], "before": [{"title": t, "text": x} for t, x in bia]},
        "resources": [{"label": "How to Use One DSD", "url": "https://dsd.peopleaccessculture.com/user-guide"},
                      {"label": "Full Culture Profile", "url": "https://dsd.peopleaccessculture.com/r/cultural-intelligence-african-american"},
                      {"label": "Equity Analysis Toolkit", "url": "https://dsd.peopleaccessculture.com/learn/equity-toolkit/curriculum"},
                      {"label": "Across One DHS", "url": "https://dhs.peopleaccessculture.com/areas"}]}
json.dump(plan, open(f"{HERE}/plan.json", "w"), indent=1, ensure_ascii=False)
print(len([s for s in slides if s["kind"] != "question"]), "slides,", sum(len(s.get("layers", [])) for s in slides), "layers,", len(questions), "questions")
