"""Replace one page in one unit's published index, fetched from a tagged front-door revision.
Usage: refresh_one_page.py <unit> <path> <tagged_url> <base_index.json.zst> <out_dir> <pack_name> [--new]
--new adds a page the published index does not have yet.
Every other entry is kept exactly; the new page goes in its own small pack."""
import difflib, json, re, sys
from pathlib import Path
import requests, zstandard as zstd
unit, PATH, origin, base, out, pack_name = sys.argv[1:7]; NEW = "--new" in sys.argv[7:]
ROOT = Path(__file__).resolve().parents[1]; OUT = Path(out)
LIVE = f"https://one-{unit}-pac-web-757049950222.us-central1.run.app"
s = requests.Session(); s.headers.update({"Cookie": "pac_welcomed=1", "Accept": "text/html,application/xhtml+xml,*/*;q=0.8", "User-Agent": "pac-rust-export/1.0"})
new = s.get(origin.rstrip("/") + PATH, timeout=120, allow_redirects=False); new.raise_for_status(); assert new.status_code == 200
old = s.get(LIVE + PATH, timeout=120, allow_redirects=False)
strip = lambda t: re.sub(r"<script.*?</script>", "", re.sub(r"/_next/static/[^\"' )]+|[a-zA-Z0-9_-]{20,}", "", t), flags=re.S)
diff = ["(new page)"] if NEW else [d for d in difflib.unified_diff(strip(old.text).split(">"), strip(new.text).split(">"), lineterm="", n=0) if d[:1] in "+-" and not d.startswith(("+++", "---"))]
dictionary = (ROOT / "site/packs/zone.dict").read_bytes()
(OUT / "site/packs").mkdir(parents=True, exist_ok=True)
(OUT / "site/packs" / (pack_name + ".dict")).write_bytes(dictionary)
blob = zstd.ZstdCompressor(level=19, dict_data=zstd.ZstdCompressionDict(dictionary)).compress(new.content)
(OUT / "site/packs" / (pack_name + ".000.bin")).write_bytes(blob)
original = json.loads(zstd.ZstdDecompressor().decompress(Path(base).read_bytes()))
index = json.loads(json.dumps(original))
index["packs"].append({"name": pack_name, "chunks": 1})
kind = new.headers["Content-Type"]
if kind not in index["types"]: index["types"].append(kind)
assert (PATH in original["entries"]) != NEW
index["entries"][PATH] = [200, index["types"].index(kind), len(index["packs"]) - 1, 0, 0, len(blob)]
assert all(index["entries"][k] == v for k, v in original["entries"].items() if k != PATH)
t = OUT / "site" / unit / "index.json.zst"; t.parent.mkdir(parents=True, exist_ok=True)
t.write_bytes(zstd.ZstdCompressor(level=19).compress(json.dumps(index, separators=(",", ":")).encode()))
print(json.dumps({"entries": len(index["entries"]), "visible_differences": diff}, indent=1))
