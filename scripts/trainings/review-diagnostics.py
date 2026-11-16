"""Separate narrative diagnostics from instructions and assessment choices; never infer editorial acceptance."""
from pathlib import Path
import hashlib
import json
import re
import sys
from collections import Counter

ROOT = Path(__file__).resolve().parents[2]
sys.path.insert(0, str(ROOT / "scripts/curation"))
from readlevel import measure, sents

def diagnostics(text):
    metrics = measure(text)
    counts = Counter(sentence.strip().lower() for sentence in sents(text))
    return {"metrics": metrics, "repeatedSentences": [{"text": sentence, "count": count} for sentence, count in counts.items() if count > 1],
            "namedWorkReferences": len(re.findall(r"\b(?:DHS|Disability Services Division|Minnesota Management and Budget|MMB|ADA Coordinator|Equity Analysis Toolkit|Policy 143[236])\b", text))}

reports = []
for source in sorted((ROOT / "data/trainings/built").glob("*.json")):
    raw = source.read_bytes()
    training = json.loads(raw)
    reports.append({"id": training["id"], "sourceSha256": hashlib.sha256(raw).hexdigest(),
        "scope": "Narration and scenario prose measured separately from assessment options, feedback, menus, sources and instructions. Quoted dialogue remains in context; source wording must not be rewritten to change a score.",
        "editorialAcceptanceInferred": False,
        "narration": diagnostics("\n\n".join(scene["narration"] for segment in training["segments"] for scene in segment["scenes"])),
        "simulations": [{"version": sim["version"], **diagnostics("\n\n".join([sim["intro"], sim["background"], *[part for decision in sim["decisions"] for part in [decision["setup"], *[choice["consequence"] for choice in decision["choices"]]]]]))} for sim in training["simulations"]]})
destination = ROOT / "data/editorial/reviews/2026-11-16-training-diagnostics.json"
destination.write_text(json.dumps({"date": "2026-11-16", "reports": reports}, indent=2) + "\n", encoding="utf-8")
for report in reports:
    print(json.dumps({"id": report["id"], "narration": report["narration"]["metrics"], "versions": len(report["simulations"])}))
