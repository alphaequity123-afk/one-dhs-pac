import sys, re, json, gzip, hashlib, html, threading, time, os
from concurrent.futures import ThreadPoolExecutor, as_completed
from urllib.parse import urlsplit, urljoin, parse_qsl, urlencode
import requests
unit = sys.argv[1]
HOST = os.environ.get("CR_HOST_" + unit.upper(), f"https://one-{unit}-pac-web-757049950222.us-central1.run.app")
C = os.environ.get("CRAWL_DIR", "/tmp/crawl")
OUT = f"{C}/{unit}"; os.makedirs(OUT, exist_ok=True)
S = threading.local()
def sess():
    if not hasattr(S, "s"):
        S.s = requests.Session(); S.s.headers.update({"Cookie": "pac_welcomed=1", "Accept": "text/html,application/xhtml+xml,*/*;q=0.8", "User-Agent": "pac-rust-export/1.0"})
    return S.s
A = re.compile(r'<a\b[^>]*?\shref="([^"]+)"', re.I)
ASSET = re.compile(r'\s(?:src|poster|data-src)="([^"]+)"|<link\b[^>]*?\shref="([^"]+)"|<a\b[^>]*?\shref="([^"]+\.(?:pdf|docx|pptx|xlsx|vtt|txt|mp3|mp4|m4a|webm|json|csv|png|jpg|jpeg|webp|svg))"', re.I)
SKIP = ("/api/", "/_next/", "/manage")
def norm(base, href):
    href = html.unescape(href).strip()
    if not href or href.startswith(("#", "mailto:", "tel:", "javascript:", "data:")): return None
    u = urlsplit(urljoin(HOST + base, href))
    if f"{u.scheme}://{u.netloc}" != HOST: return None
    path = u.path or "/"
    if len(path) > 1 and path.endswith("/"): path = path.rstrip("/") or "/"
    q = urlencode(sorted(parse_qsl(u.query, keep_blank_values=True)))
    return path + ("?" + q if q else "")
def fetch(key):
    for attempt in range(4):
        try:
            r = sess().get(HOST + key, allow_redirects=False, timeout=90)
            if r.status_code in (429, 500, 502, 503, 504) and attempt < 3: time.sleep(2 + attempt * 3); continue
            return r
        except Exception as e:
            if attempt == 3: return e
            time.sleep(2 + attempt * 3)
index, assets, apis = {}, {}, {}
seen = set(); per_path = {}
lock = threading.Lock()
def want(key):
    path = key.split("?")[0]
    if path == "/manage" or path.startswith("/manage/"): return False   # never the management pages
    if path.startswith(("/api/", "/_next/")): return False
    if "?" in key:
        n = per_path.get(path, 0)
        if n >= 600: return False
        per_path[path] = n + 1
    return True
def work(key):
    r = fetch(key)
    if isinstance(r, Exception): return key, {"s": 0, "e": str(r)[:200]}, []
    ct = r.headers.get("content-type", "")
    rec = {"s": r.status_code, "t": ct}
    found = []
    if 300 <= r.status_code < 400:
        loc = r.headers.get("location", "")
        rec["l"] = loc.replace(HOST, "") if loc.startswith(HOST) else loc
        n = norm(key.split("?")[0], loc)
        if n: found.append(n)
    else:
        body = r.content
        if r.status_code == 200 or key == "/__not_found__":
            name = hashlib.sha1(key.encode()).hexdigest()[:20]
            with open(f"{OUT}/{name}", "wb") as f: f.write(body)
            rec["f"] = name; rec["n"] = len(body)
        if "text/html" in ct and r.status_code == 200:
            text = body.decode("utf-8", "replace"); base = key.split("?")[0]
            for m in A.finditer(text):
                raw = html.unescape(m.group(1))
                n = norm(base, raw)
                if n:
                    if n.split("?")[0].startswith("/api/"):
                        with lock: apis[n] = apis.get(n, 0) + 1
                    found.append(n)
            for m in ASSET.finditer(text):
                raw = m.group(1) or m.group(2) or m.group(3)
                n = norm(base, raw)
                if n:
                    with lock: assets[n] = assets.get(n, 0) + 1
    return key, rec, found
seeds = ["/", "/welcome", "/__not_found__"] + [l.strip() for l in open(os.environ.get("SEEDS", f"{C}/seeds.txt")) if l.strip()]
def allowed(key):   # seeds are not capped per path, but never management pages or API addresses
    path = key.split("?")[0]
    return not (path == "/manage" or path.startswith(("/manage/", "/api/", "/_next/")))
seeds = [s for s in seeds if allowed(s)]
queue = []
for s in seeds:
    if s not in seen: seen.add(s); queue.append(s)
t0 = time.time(); done = 0
with ThreadPoolExecutor(int(os.environ.get("WORKERS", "12"))) as pool:
    pending = {pool.submit(work, k) for k in queue}
    while pending:
        for fut in as_completed(list(pending)):
            pending.discard(fut)
            key, rec, found = fut.result(); index[key] = rec; done += 1
            for n in found:
                if n not in seen and want(n):
                    seen.add(n); pending.add(pool.submit(work, n))
            if done % 250 == 0:
                print(f"{unit} {done} done, {len(pending)} pending, {int(time.time()-t0)}s", flush=True)
                json.dump(index, open(f"{OUT}/index.json", "w"))
            break
json.dump(index, open(f"{OUT}/index.json", "w")); json.dump(assets, open(f"{OUT}/assets.json", "w")); json.dump(apis, open(f"{OUT}/apis.json", "w"))
from collections import Counter
print(unit, "FINISHED", len(index), "in", int(time.time()-t0), "s", Counter(v["s"] for v in index.values()))
