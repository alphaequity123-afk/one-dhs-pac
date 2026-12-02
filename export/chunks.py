# Every script, style and font file the division pages can load.
import json, re, os, requests, collections
C = os.environ.get("CRAWL_DIR", "/tmp/crawl")
ZONE = os.environ.get("ZONE_SOURCE", "https://dsd-web-production-3080eb48.up.railway.app"); OUT = f"{C}/zone"; DEST = f"{C}/zone-static"
zone = json.load(open(f"{OUT}/index.json"))
todo = set()
pages = [v["f"] for v in zone.values() if "f" in v and "html" in v.get("t", "")]
if os.path.exists(f"{OUT}/notfound-page"): pages.append("notfound-page")   # the not-found page crawl2 saved
for f in pages:
    s = open(f"{OUT}/{f}", encoding="utf-8", errors="replace").read()
    for m in re.finditer(r'(?:/dsd-static/_next/)?(static/(?:chunks|css|media)/[A-Za-z0-9_\-./%\[\]@()]+?\.(?:js|css|woff2?|ttf|png|jpe?g|webp|svg|gif|ico|mp3|mp4|json))', s): todo.add(m.group(1))
print("from pages", len(todo))
s = requests.Session(); done = {}; missing = []
def fetch(rel):
    r = s.get(f"{ZONE}/dsd-static/_next/{rel}", timeout=60)
    if r.status_code != 200: missing.append((rel, r.status_code)); return None
    path = f"{DEST}/dsd-static/_next/{requests.utils.unquote(rel)}"; os.makedirs(os.path.dirname(path), exist_ok=True); open(path, "wb").write(r.content); return r.content
while todo:
    rel = todo.pop()
    if rel in done: continue
    body = fetch(rel); done[rel] = len(body) if body else 0
    if not body or not rel.endswith((".js", ".css")): continue
    text = body.decode("utf-8", "replace")
    for m in re.finditer(r'(static/(?:chunks|css|media)/[A-Za-z0-9_\-./%\[\]@()]+?\.(?:js|css|woff2?|ttf|png|jpe?g|webp|svg|gif|ico|mp3|mp4|json))', text):
        if m.group(1) not in done: todo.add(m.group(1))
    if rel.endswith(".css"):
        for m in re.finditer(r'url\((?:/dsd-static/_next/)?/?(?:\.\./)*((?:static/)?media/[^)"\']+)\)', text):
            r2 = m.group(1) if m.group(1).startswith("static/") else "static/" + m.group(1)
            if r2 not in done: todo.add(r2)
    if "webpack-" in rel:
        names = dict(re.findall(r'(\d+):"([0-9a-f]{6,})"', re.search(r'\(\(\{([^}]*)\}\)\[e\]\|\|e\)', text).group(1))) if re.search(r'\(\(\{([^}]*)\}\)\[e\]\|\|e\)', text) else {}
        hashes = re.search(r'\+"\."\+\(\{([^}]*)\}\)\[e\]\+"\.js"', text)
        for cid, h in re.findall(r'(\d+):"([0-9a-f]+)"', hashes.group(1) if hashes else ""):
            todo.add(f"static/chunks/{names.get(cid, cid)}.{h}.js")
        css = re.search(r'miniCssF=e=>"static/css/"\+\(\{([^}]*)\}\)\[e\]\+"\.css"', text)
        for cid, h in re.findall(r'(\d+):"([0-9a-f]+)"', css.group(1) if css else ""): todo.add(f"static/css/{h}.css")
print("files", len(done), "bytes", sum(done.values()), "missing", missing[:20], len(missing))
