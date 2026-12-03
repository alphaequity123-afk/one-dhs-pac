"""Replace only the Learn landing page (/learn) in the published indexes, fetched from a tagged
front-door revision. Every other entry is kept exactly. Usage: refresh_learn_page.py <out> <dsd_url> <dhs_url>"""
import difflib, hashlib, json, re, sys
from pathlib import Path
import requests, zstandard as zstd

ROOT = Path(__file__).resolve().parents[1]
SITE = ROOT / "site"
OUT = Path(sys.argv[1]).resolve()
ORIGINS = {"dsd": sys.argv[2].rstrip("/"), "dhs": sys.argv[3].rstrip("/")}
LIVE = {"dsd": "https://one-dsd-pac-web-757049950222.us-central1.run.app", "dhs": "https://one-dhs-pac-web-757049950222.us-central1.run.app"}
s = requests.Session()
s.headers.update({"Cookie": "pac_welcomed=1", "Accept": "text/html,application/xhtml+xml,*/*;q=0.8", "User-Agent": "pac-rust-export/1.0"})
PATH = "/learn"
pack_name = "learn-link-20261203"
pack_dir = OUT / "site/packs"; pack_dir.mkdir(parents=True, exist_ok=True)
dictionary = (SITE / "packs/zone.dict").read_bytes()
(pack_dir / (pack_name + ".dict")).write_bytes(dictionary)
comp = zstd.ZstdCompressor(level=19, dict_data=zstd.ZstdCompressionDict(dictionary))
packed, offsets, kinds, report = bytearray(), {}, {}, {}
strip = lambda t: re.sub(r"/_next/static/[^\"' )]+|\"buildId\":\"[^\"]+\"|[a-zA-Z0-9_-]{20,}", "", t)
for unit, origin in ORIGINS.items():
    new = s.get(origin + PATH, timeout=120, allow_redirects=False); new.raise_for_status(); assert new.status_code == 200
    old = s.get(LIVE[unit] + PATH, timeout=120, allow_redirects=False); old.raise_for_status()
    assert 'href="/approaches-to-equity"' in new.text and 'href="/approaches-to-equity"' not in old.text
    a = re.sub(r"<script.*?</script>", "", strip(old.text), flags=re.S); b = re.sub(r"<script.*?</script>", "", strip(new.text), flags=re.S)
    diff = [d for d in difflib.unified_diff(a.split(">"), b.split(">"), lineterm="", n=0) if d[:1] in "+-" and not d.startswith(("+++", "---"))]
    report[unit] = diff
    blob = comp.compress(new.content)
    offsets[unit] = (len(packed), len(blob)); kinds[unit] = new.headers["Content-Type"]; packed.extend(blob)
(pack_dir / (pack_name + ".000.bin")).write_bytes(packed)
counts = {}
for unit in ORIGINS:
    original = json.loads(zstd.ZstdDecompressor().decompress((SITE / unit / "index.json.zst").read_bytes()))
    index = json.loads(json.dumps(original))
    pi = len(index["packs"]); index["packs"].append({"name": pack_name, "chunks": 1})
    if kinds[unit] not in index["types"]: index["types"].append(kinds[unit])
    off, ln = offsets[unit]
    assert PATH in original["entries"]
    index["entries"][PATH] = [200, index["types"].index(kinds[unit]), pi, 0, off, ln]
    assert all(index["entries"][k] == v for k, v in original["entries"].items() if k != PATH)
    t = OUT / "site" / unit / "index.json.zst"; t.parent.mkdir(parents=True, exist_ok=True)
    t.write_bytes(zstd.ZstdCompressor(level=19).compress(json.dumps(index, separators=(",", ":")).encode()))
    counts[unit] = len(index["entries"])
print(json.dumps({"entries": counts, "visible_differences": report}, indent=1))
