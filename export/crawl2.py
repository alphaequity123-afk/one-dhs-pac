# Phase 2: pages the Cloud Run copies hand to the division program ("zone"), fetched from the complete site.
import sys, re, json, hashlib, html, threading, time, os
from concurrent.futures import ThreadPoolExecutor, as_completed
from urllib.parse import urlsplit, urljoin, parse_qsl, urlencode
import requests
ZONE = os.environ.get("ZONE_SOURCE", "https://dsd-web-production-3080eb48.up.railway.app")
CR = {u: f"https://one-{u}-pac-web-757049950222.us-central1.run.app" for u in ("dsd", "dhs")}
C = os.environ.get("CRAWL_DIR", "/tmp/crawl")
OUT = f"{C}/zone"; os.makedirs(OUT, exist_ok=True)
for u in CR: os.makedirs(f"{C}/{u}", exist_ok=True)
idx = {u: json.load(open(f"{C}/{u}/index.json")) for u in CR}
zone = json.load(open(f"{OUT}/index.json")) if os.path.exists(f"{OUT}/index.json") else {}
S = threading.local()
def sess():
    if not hasattr(S, "s"):
        S.s = requests.Session(); S.s.headers.update({"Cookie": "pac_welcomed=1", "Accept": "text/html,application/xhtml+xml,*/*;q=0.8", "User-Agent": "pac-rust-export/1.0"})
    return S.s
A = re.compile(r'<a\b[^>]*?\shref="([^"]+)"', re.I)
def norm(base, href):
    href = html.unescape(href).strip()
    if not href or href.startswith(("#", "mailto:", "tel:", "javascript:", "data:")): return None
    u = urlsplit(urljoin("https://x" + base, href))
    if u.netloc != "x": 
        if f"{u.scheme}://{u.netloc}" not in (ZONE, CR["dsd"], CR["dhs"], "https://one-people-access-culture.up.railway.app", "https://web-production-50d04b26.up.railway.app"): return None
    path = u.path or "/"
    if len(path) > 1 and path.endswith("/"): path = path.rstrip("/") or "/"
    q = urlencode(sorted(parse_qsl(u.query, keep_blank_values=True)))
    return path + ("?" + q if q else "")
def get(url):
    for attempt in range(4):
        try:
            r = sess().get(url, allow_redirects=False, timeout=90)
            if r.status_code in (429, 500, 502, 503, 504) and attempt < 3: time.sleep(2 + attempt * 3); continue
            return r
        except Exception as e:
            if attempt == 3: return e
            time.sleep(2 + attempt * 3)
def google404(rec): return rec["s"] == 404 and "UTF-8" in rec.get("t", "")
def skip(key):
    p = key.split("?")[0]
    return p.startswith(("/api/", "/_next/", "/dsd-static/", "/dsd-api/", "/manage"))
per_path = {}
def capped(key):
    if "?" not in key: return False
    p = key.split("?")[0]; n = per_path.get(p, 0)
    if n >= 40: return True
    per_path[p] = n + 1; return False
def links(text, base):
    out = set()
    for m in A.finditer(text):
        n = norm(base, m.group(1))
        if n and not skip(n): out.add(n)
    return out
def work(kind, key):
    host = ZONE if kind == "zone" else CR[kind]
    r = get(host + key)
    if isinstance(r, Exception): return kind, key, {"s": 0, "e": str(r)[:200]}, set()
    ct = r.headers.get("content-type", ""); rec = {"s": r.status_code, "t": ct}; found = set()
    if 300 <= r.status_code < 400:
        loc = r.headers.get("location", "")
        for h in (ZONE, CR["dsd"], CR["dhs"]):
            if loc.startswith(h): loc = loc[len(h):] or "/"
        rec["l"] = loc
        n = norm(key.split("?")[0], loc)
        if n and not skip(n): found.add(n)
    elif r.status_code == 200:
        name = hashlib.sha1(key.encode()).hexdigest()[:20]
        d = OUT if kind == "zone" else f"{C}/{kind}"
        open(f"{d}/{name}", "wb").write(r.content); rec["f"] = name; rec["n"] = len(r.content)
        if "text/html" in ct: found = links(r.content.decode("utf-8", "replace"), key.split("?")[0])
    return kind, key, rec, found
seen = set(); tasks = []
def need(key, pool, pending):
    """Make sure key is answered for both units: owned by the unit's app, or supplied by the zone."""
    if skip(key): return
    for u in CR:
        rec = idx[u].get(key)
        if rec is None:
            if (u, key) not in seen and not capped(key):
                seen.add((u, key)); pending.add(pool.submit(work, u, key))
        elif google404(rec) and key not in zone and ("zone", key) not in seen:
            seen.add(("zone", key)); pending.add(pool.submit(work, "zone", key))
# The division program's own "page not found" page, served for every address neither unit nor the zone has.
nf = get(ZONE + "/__not_found__")
if not isinstance(nf, Exception) and nf.status_code == 404 and "dsd-static" in nf.text: open(f"{OUT}/notfound-page", "wb").write(nf.content)
else: sys.exit("The division program's not-found page could not be fetched.")
t0 = time.time(); done = 0
with ThreadPoolExecutor(int(os.environ.get("WORKERS", "10"))) as pool:
    pending = set()
    for u in CR:
        for key, rec in list(idx[u].items()):
            if google404(rec): need(key, pool, pending)
    for key in list(zone):  # resume
        pass
    while pending:
        for fut in as_completed(list(pending)):
            pending.discard(fut)
            kind, key, rec, found = fut.result(); done += 1
            if kind == "zone": zone[key] = rec
            else:
                idx[kind][key] = rec
                if google404(rec): need(key, pool, pending)
            for n in found: need(n, pool, pending)
            if done % 250 == 0:
                print(f"{done} done, {len(pending)} pending, zone {len(zone)}, {int(time.time()-t0)}s", flush=True)
                json.dump(zone, open(f"{OUT}/index.json", "w"))
            break
json.dump(zone, open(f"{OUT}/index.json", "w"))
for u in CR: json.dump(idx[u], open(f"{C}/{u}/index2.json", "w"))
from collections import Counter
print("FINISHED zone", len(zone), Counter(v["s"] for v in zone.values()), {u: len(idx[u]) for u in CR}, int(time.time()-t0), "s")
