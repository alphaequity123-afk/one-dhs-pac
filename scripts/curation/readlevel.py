import json, re, math, collections, sys, os, pickle
sys.path.insert(0, os.path.dirname(__file__))
C = {c["slug"]: c for c in json.load(open(os.path.dirname(__file__) + "/../courses-plan.json"))}
def syl(w):
  w = re.sub(r"[^a-z]", "", w.lower())
  if not w: return 0
  if len(w) <= 3: return 1
  w = re.sub(r"(?:[^laeiouy]es|ed|[^laeiouy]e)$", "", w); w = re.sub(r"^y", "", w)
  return max(1, len(re.findall(r"[aeiouy]{1,2}", w)))
def clean(t):
  t = re.sub(r"<[^>]+>", " ", t); t = re.sub(r"\S*/\S+|\S+\.(webp|png|jpg|mp3|mp4|html)\S*", " ", t)
  t = re.sub(r"\b[a-z]+(?:-[a-z0-9]+){2,}\b", " ", t); t = re.sub(r"https?:\S+", " ", t)
  return re.sub(r"\s+", " ", t).strip()
def sents(t): return [s for s in re.split(r"(?<=[.!?])[\"”']?\s+(?=[A-Z0-9\"“])", t) if re.search(r"[a-zA-Z]", s)]
def measure(t):
  ss = sents(t); ws = [w for w in re.findall(r"[A-Za-z][A-Za-z'’-]*", t)]
  if len(ws) < 120 or len(ss) < 5: return None
  sy = [syl(w) for w in ws]; poly = sum(1 for x in sy if x >= 3); W = len(ws); S = len(ss)
  return dict(words=W, sents=S, asl=W / S, fk=0.39 * W / S + 11.8 * sum(sy) / W - 15.59, fog=0.4 * (W / S + 100 * poly / W),
    smog=1.043 * math.sqrt(poly * 30 / S) + 3.1291, poly=100 * poly / W, long=100 * sum(1 for w in ws if len(w) >= 7) / W,
    short=100 * sum(1 for s in ss if len(s.split()) <= 8) / S, ease=206.835 - 1.015 * W / S - 84.6 * sum(sy) / W)
def load(path):
  rows = []
  for l in open(path):
    d = json.loads(l); t = clean(d.get("text", "")); m = measure(t)
    if not m: continue
    slug = None; mm = re.match(r"/courses/([^/#?]+)", d["href"])
    if mm: slug = mm.group(1)
    c = C.get(slug)
    m.update(type=d["type"], title=d["title"], href=d["href"], series=c["series"] if c else None, tier=c["tier"] if c else None, course=c["title"] if c else None, text=t)
    rows.append(m)
  return rows
if __name__ == "__main__":
  rows = load(sys.argv[1]); pickle.dump(rows, open(sys.argv[2], "wb"))
  def agg(rs):
    W = sum(r["words"] for r in rs); f = lambda k: sum(r[k] * r["words"] for r in rs) / W
    g = sorted(r["fk"] for r in rs)
    return f"n={len(rs):5d} words={W:8d} FK={f('fk'):5.1f} Fog={f('fog'):5.1f} SMOG={f('smog'):5.1f} ASL={f('asl'):5.1f} poly={f('poly'):4.1f}% long={f('long'):4.1f}% short={f('short'):4.1f}% | p10={g[len(g)//10]:.1f} med={g[len(g)//2]:.1f} p90={g[len(g)*9//10]:.1f} <10: {100*sum(1 for x in g if x<10)/len(g):.0f}% 10-12: {100*sum(1 for x in g if 10<=x<12)/len(g):.0f}% 12+: {100*sum(1 for x in g if x>=12)/len(g):.0f}%"
  print("ALL      ", agg(rows))
  for key in ("type", "series", "tier"):
    print("--", key); g = collections.defaultdict(list)
    for r in rows:
      if r[key]: g[r[key]].append(r)
    for k, v in sorted(g.items(), key=lambda kv: -sum(r["words"] for r in kv[1])):
      if len(v) >= 5: print(f"{k[:26]:26s}", agg(v))
