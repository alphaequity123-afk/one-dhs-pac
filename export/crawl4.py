# Every Ask link on every page (each resource and practice page opens Ask with its own context).
import sys, re, json, hashlib, html, threading, time, os, glob
from concurrent.futures import ThreadPoolExecutor
from urllib.parse import urlsplit, parse_qsl, urlencode
import requests
unit = sys.argv[1]; HOST = os.environ.get("CR_HOST_" + unit.upper(), f"https://one-{unit}-pac-web-757049950222.us-central1.run.app"); OUT = os.environ.get("CRAWL_DIR", "/tmp/crawl") + f"/{unit}"
idx = json.load(open(f"{OUT}/index2.json"))
A = re.compile(r'<a\b[^>]*?\shref="(/ask\?[^"]+)"', re.I)
keys = set()
for k, v in idx.items():
    if "f" in v and "html" in v.get("t", ""):
        for m in A.finditer(open(f"{OUT}/{v['f']}", encoding="utf-8", errors="replace").read()):
            u = urlsplit(html.unescape(m.group(1))); keys.add("/ask?" + urlencode(sorted(parse_qsl(u.query, keep_blank_values=True))))
keys = sorted(k for k in keys if k not in idx)
print(unit, len(keys), "ask links to fetch", flush=True)
S = threading.local()
def work(key):
    if not hasattr(S, "s"): S.s = requests.Session(); S.s.headers.update({"Cookie": "pac_welcomed=1", "Accept": "text/html"})
    for attempt in range(4):
        try:
            r = S.s.get(HOST + key, timeout=90, allow_redirects=False)
            if r.status_code >= 500 and attempt < 3: time.sleep(3); continue
            rec = {"s": r.status_code, "t": r.headers.get("content-type", "")}
            if r.status_code == 200:
                name = hashlib.sha1(key.encode()).hexdigest()[:20]; open(f"{OUT}/{name}", "wb").write(r.content); rec["f"] = name; rec["n"] = len(r.content)
            return key, rec
        except Exception as e:
            if attempt == 3: return key, {"s": 0}
            time.sleep(3)
t0 = time.time()
with ThreadPoolExecutor(12) as pool:
    for i, (k, rec) in enumerate(pool.map(work, keys)):
        idx[k] = rec
        if i % 2000 == 0: print(unit, i, int(time.time() - t0), flush=True)
json.dump(idx, open(f"{OUT}/index2.json", "w"))
from collections import Counter
print(unit, "FINISHED", Counter(v["s"] for k, v in idx.items() if k.startswith("/ask?")))
