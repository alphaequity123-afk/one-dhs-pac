"""Narration text for the owner-voice recorder: written text in, words to speak out.

speech() turns symbols, citations in brackets and short forms into words the voice reads well.
caption() turns the spoken words back into normal writing for captions (it undoes only the
letter-by-letter spellings, so captions match what is said).
"""
import re

# Short forms read letter by letter. (written, spoken)
LETTERS = ["AAVE", "HBCUs", "NBA", "NFL", "MLB", "LGBTQ", "DSD", "ERGs", "ERG", "BIPOC"]
SPOKEN = {w: " ".join(w[:-1]) + "'s" if w.endswith("s") and w[:-1].isupper() else " ".join(w) for w in LETTERS}

WORDS = [
    (r"\s*\(Pew\)", ", according to Pew,"),
    (r";\s*U\.S\. Census Bureau", ", according to the U.S. Census Bureau"),
    (r";\s*Minnesota Compass", ", according to Minnesota Compass"),
    (r"the the ", "the "),
    (r"\bCROWN Act\b", "Crown Act"),
    (r"\bReConnect\b", "Reconnect"),
    (r"\beList\b", "e-list"),
    (r"\bSt\. Paul\b", "Saint Paul"),
    (r"\bW\.E\.B\.", "W. E. B."),
    (r"(\d)\s*[–-]\s*(\d)", r"\1 to \2"),
    (r"\b1/3\b", "one third"),
    (r"~\s*(\d[\d.,]*)x\b", r"about \1 times"),
    (r"(\d[\d.,]*)x\b", r"\1 times"),
    (r"~\s*", "about "),
    (r"(\d)%", r"\1 percent"),
    (r"\s*&\s*", " and "),
    (r"\s*—\s*", ", "),
    (r"\s*\(\s*", ", "),
    (r"\s*\)", ","),
    (r";", ","),
    (r"/", " or "),
]


def speech(text: str) -> str:
    out = []
    for line in text.split("\n"):
        t = line
        for pat, rep in WORDS:
            t = re.sub(pat, rep, t)
        for w, s in SPOKEN.items():
            t = re.sub(rf"\b{re.escape(w)}\b", s, t)
        t = re.sub(r",\s*,", ",", t)
        t = re.sub(r",\s*([.!?])", r"\1", t)
        t = re.sub(r"\s+,", ",", t)
        t = re.sub(r"\s{2,}", " ", t).strip()
        out.append(t)
    return "\n".join(out)


def caption(text: str) -> str:
    for w, s in sorted(SPOKEN.items(), key=lambda x: -len(x[1])):
        text = text.replace(s, w)
    return text


if __name__ == "__main__":
    import sys
    print(speech(sys.stdin.read()))
