import json, re, os, sys, hashlib, html, random, subprocess, time, shutil
from multiprocessing import Pool
import zstandard as zstd
C = os.environ.get("CRAWL_DIR", "/tmp/crawl"); SITE = os.environ.get("SITE_OUT", "/tmp/rustroot/site")
UNITS = ("dsd", "dhs")
# Each unit's public folder, from the image the Dockerfile pins (files there are served as files, not pages).
PUBLIC = {u: os.environ.get("PUBLIC_" + u.upper(), f"/home/claude/wt-batch1-{u}/public") for u in UNITS}
for u in UNITS: assert os.path.isdir(PUBLIC[u]), PUBLIC[u]
zone = json.load(open(f"{C}/zone/index.json")); zone.update(json.load(open(f"{C}/zone/api-index.json")))
idx = {u: json.load(open(f"{C}/{u}/index2.json")) for u in UNITS}
def text_type(t):
    t = t.lower()
    return t.startswith("text/") or any(x in t for x in ("json", "xml", "javascript", "calendar"))
def google404(rec): return rec["s"] == 404 and "UTF-8" in rec.get("t", "")
# Pages the old front door served itself are not part of the division program.
for k, v in list(zone.items()):
    if "f" in v and "html" in v.get("t", ""):
        s = open(f"{C}/zone/{v['f']}", encoding="utf-8", errors="replace").read()
        if '"/_next/static/' in s and "/dsd-static/_next/static/chunks/" not in s: del zone[k]
# ---- choose what each unit serves
plan = {u: {} for u in UNITS}   # key -> ("page", src, file, type, status) | ("redirect", status, to)
zone_files = set()
def zone_entry(key):
    rec = zone.get(key)
    if not rec: return None
    if 300 <= rec["s"] < 400 and rec.get("l"): return ("redirect", rec["s"], rec["l"])
    if rec["s"] == 200 and "f" in rec:
        if text_type(rec.get("t", "")): return ("page", "zone", rec["f"], rec["t"], 200)
        if "?" not in key: zone_files.add(key)
    return None
for u in UNITS:
    for key, rec in idx[u].items():
        path = key.split("?")[0]
        e = None
        if key == "/__not_found__": e = ("page", "zone", "notfound-page", "text/html; charset=utf-8", 404)
        elif 300 <= rec["s"] < 400 and rec.get("l"): e = ("redirect", rec["s"], rec["l"])
        elif rec["s"] == 200 and "f" in rec:
            if os.path.isfile(PUBLIC[u] + path) and "?" not in key: continue
            if text_type(rec.get("t", "")): e = ("page", u, rec["f"], rec["t"], 200)
        elif google404(rec): e = zone_entry(key)
        if e: plan[u][key] = e
    for key in zone:
        if key not in idx[u]:
            e = zone_entry(key)
            if e: plan[u][key] = e
    print(u, len(plan[u]), "entries", flush=True)
# ---- packs
blobs = {"cr": {}, "zone": {}}   # (src, file) -> None
for u in UNITS:
    for e in plan[u].values():
        if e[0] == "page": blobs["zone" if e[1] == "zone" else "cr"][(e[1], e[2])] = None
def read(src, f): return open(f"{C}/{src}/{f}", "rb").read()
dicts = {}
os.makedirs(f"{SITE}/packs", exist_ok=True)
for name in blobs:
    keys = list(blobs[name]); random.seed(7); sample = random.sample(keys, min(2500, len(keys)))
    d = zstd.train_dictionary(1_000_000, [read(*k) for k in sample]); dicts[name] = d.as_bytes()
    open(f"{SITE}/packs/{name}.dict", "wb").write(d.as_bytes()); print(name, len(keys), "blobs; dictionary trained", flush=True)
def squeeze(args):
    name, part = args
    c = zstd.ZstdCompressor(level=19, dict_data=zstd.ZstdCompressionDict(dicts[name]))
    out = []
    for src, f in part:
        raw = read(src, f); out.append(((src, f), hashlib.sha1(raw).hexdigest(), c.compress(raw), len(raw)))
    return out
where = {}   # (src,file) -> (pack index, chunk, offset, len)
packs_meta = []
LIMIT = 40_000_000
for pi, name in enumerate(blobs):
    keys = list(blobs[name]); parts = [(name, keys[i:i + 200]) for i in range(0, len(keys), 200)]
    by_hash = {}; chunk = 0; offset = 0; out = open(f"{SITE}/packs/{name}.{chunk:03}.bin", "wb"); raw_total = 0; t0 = time.time()
    with Pool(int(os.environ.get("PACK_WORKERS", "2"))) as pool:
        for n, res in enumerate(pool.imap(squeeze, parts)):
            for key, digest, data, rawlen in res:
                raw_total += rawlen
                if digest in by_hash: where[key] = by_hash[digest]; continue
                if offset + len(data) > LIMIT:
                    out.close(); chunk += 1; offset = 0; out = open(f"{SITE}/packs/{name}.{chunk:03}.bin", "wb")
                out.write(data); where[key] = by_hash[digest] = (pi, chunk, offset, len(data)); offset += len(data)
            if n % 20 == 0: print(name, n * 200, "of", len(keys), int(time.time() - t0), "s", flush=True)
    out.close(); packs_meta.append({"name": name, "chunks": chunk + 1})
    print(name, "raw", raw_total // 1_000_000, "MB ->", sum(os.path.getsize(f"{SITE}/packs/{name}.{i:03}.bin") for i in range(chunk + 1)) // 1_000_000, "MB", flush=True)
# ---- per-unit index, search, search page
MENU = """<script>(function(){var b=document.querySelector('.menu-button'),n=document.getElementById('site-nav');if(!b||!n)return;b.addEventListener('click',function(){var o=n.classList.toggle('is-open');b.setAttribute('aria-expanded',o?'true':'false');});})();</script>"""
def strip(s): return re.sub(r"\s+", " ", html.unescape(re.sub(r"<[^>]+>", " ", s))).strip()
def doc(slug, s):
    m = re.search(r"<main[^>]*>(.*?)</main>", s, re.S)
    if not m: return None
    main = m.group(1)
    h1 = re.search(r"<h1[^>]*>(.*?)</h1>", main, re.S)
    if not h1: return None
    crumbs = re.search(r'<p class="crumbs">(.*?)</p>', main, re.S)
    parent = ""
    if crumbs:
        ps = re.findall(r'<a href="/r/[^"]+">(.*?)</a>', crumbs.group(1), re.S)
        if ps: parent = strip(ps[-1])
    head = main[main.find("</header>"):][:6000]
    kind = re.search(r'<span class="pill">(.*?)</span>', head, re.S)
    tier = re.search(r'<span class="pill (foundational|intermediate|advanced)">(.*?)</span>', head, re.S)
    body = re.sub(r'<p class="crumbs">.*?</p>', " ", main, flags=re.S)
    body = re.sub(r"<aside\b.*?</aside>", " ", body, flags=re.S)
    body = re.sub(r'<div class="downloads".*?</div>', " ", body, flags=re.S)
    body = re.sub(r"<(script|style|svg|nav|form|button)\b.*?</\1>", " ", body, flags=re.S)
    body = re.sub(r'<span class="pill[^"]*">.*?</span>', " ", body, flags=re.S)
    text = strip(body)
    title = strip(h1.group(1))
    if text.startswith(title): text = text[len(title):].strip()
    return {"slug": slug, "title": title, "parent": parent, "kind": strip(kind.group(1)) if kind else "", "tier": strip(tier.group(2)) if tier else "", "tierClass": tier.group(1) if tier else "", "text": text[:5000]}
cz = zstd.ZstdCompressor(level=19)
for u in UNITS:
    types = []; entries = {}
    for key, e in plan[u].items():
        if e[0] == "redirect": entries[key] = [e[1], e[2]]; continue
        t = e[3]
        if t not in types: types.append(t)
        pi, chunk, offset, n = where[(e[1], e[2])]
        entries[key] = [e[4], types.index(t), pi, chunk, offset, n]
    os.makedirs(f"{SITE}/{u}", exist_ok=True)
    open(f"{SITE}/{u}/index.json.zst", "wb").write(cz.compress(json.dumps({"types": types, "packs": packs_meta, "entries": entries}, separators=(",", ":")).encode()))
    docs = []
    for key, e in plan[u].items():
        if e[0] == "page" and e[1] == u and key.startswith("/r/") and "?" not in key:
            d = doc(key[3:], read(u, e[2]).decode("utf-8", "replace"))
            if d and d["title"]: docs.append(d)
    open(f"{SITE}/{u}/search.json.zst", "wb").write(cz.compress(json.dumps(docs, separators=(",", ":")).encode()))
    print(u, "entries", len(entries), "docs", len(docs), "types", types, flush=True)
json.dump(sorted(zone_files), open(f"{C}/zone-binary-keys.json", "w"))
print("zone binary files", len(zone_files))
