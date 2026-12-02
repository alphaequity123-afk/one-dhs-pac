# Page-keyed data the division pages ask for (read-aloud text, course media, connected links).
import json, hashlib, threading, time, os
from concurrent.futures import ThreadPoolExecutor
from urllib.parse import urlencode
import requests
ZONE = os.environ.get("ZONE_SOURCE", "https://dsd-web-production-3080eb48.up.railway.app"); OUT = os.environ.get("CRAWL_DIR", "/tmp/crawl") + "/zone"
zone = json.load(open(f"{OUT}/index.json"))
S = threading.local()
def sess():
    if not hasattr(S, "s"): S.s = requests.Session(); S.s.headers.update({"Cookie": "pac_welcomed=1", "User-Agent": "pac-rust-export/1.0"})
    return S.s
paths = sorted({k.split("?")[0] for k, v in zone.items() if v["s"] == 200 and "text/html" in v.get("t", "")})
keys = []
for p in paths:
    keys += ["/api/page-text?" + urlencode({"route": p}), "/api/course-media?" + urlencode({"page": p}), "/api/connected?" + urlencode({"path": p})]
keys = [k for k in keys if k not in zone]
print(len(paths), "pages", len(keys), "to fetch", flush=True)
def work(key):
    for attempt in range(4):
        try:
            r = sess().get(ZONE + key, timeout=60, allow_redirects=False)
            if r.status_code >= 500 and attempt < 3: time.sleep(2 + 3 * attempt); continue
            rec = {"s": r.status_code, "t": r.headers.get("content-type", "")}
            if r.status_code == 200:
                name = hashlib.sha1(key.encode()).hexdigest()[:20]; open(f"{OUT}/{name}", "wb").write(r.content); rec["f"] = name; rec["n"] = len(r.content)
            return key, rec
        except Exception as e:
            if attempt == 3: return key, {"s": 0, "e": str(e)[:100]}
            time.sleep(2 + 3 * attempt)
t0 = time.time(); api = {}
with ThreadPoolExecutor(12) as pool:
    for i, (key, rec) in enumerate(pool.map(work, keys)):
        api[key] = rec
        if i % 2000 == 0: print(i, int(time.time() - t0), flush=True)
json.dump(api, open(f"{OUT}/api-index.json", "w"))
from collections import Counter
print("FINISHED", len(api), Counter(v["s"] for v in api.values()), int(time.time() - t0))
