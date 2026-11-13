import pickle, re, collections, sys, os
sys.path.insert(0, os.path.dirname(__file__)); from readlevel import sents
SUB = r"(Minn\. ?Stat|Minnesota Statutes?|Minnesota Rules?|§|\bstatute|Human Rights Act|\bMMB\b|Minnesota Management and Budget|\bMAPE\b|\bAFSCME\b|\bMMA\b|labor agreement|bargaining|Olmstead|Executive Order 23-12|Connect 700|MnCHOICES|\bwaivers?\b|\bCADI\b|\bCFSS\b|\bPCA\b|\bHCBS\b|Medical Assistance|MinnesotaCare|\bSNAP\b|\bMFIP\b|lead agenc|\bcount(y|ies)\b|Tribal Nation|\bADSA\b|Equity Analysis Toolkit|DHS Equity Policy|Respectful Workplace Policy|\bCLAS\b|\bADA\b|Title II\b|Title VI\b|Section 504|\bEEOC\b|Centers for Medicare|\bCMS\b|245D|\blicens|\bbulletin|\beDocs\b|\bCBSM\b|Legislature|legislative|fiscal note|Jensen|Positive Supports Rule|Employment First|Hennepin|Ramsey|Saint Paul|St\. Paul|Minneapolis|Twin Cities|Duluth|Rochester|Office of Indian Affairs|ombuds|Equal Opportunity and Access|commissioner|case manager|assessor|rate setting|provider enrollment|program integrity|grievance|appeal)"
NAME = r"(\bDHS\b|\bDSD\b|Disability Services Division|Department of Human Services|Minnesota|Minnesotan)"
NUM = r"(\b\d{4}\b|\b\d+ ?(percent|%|days|months|years|hours)\b|\$\d)"
def score(r):
  t = r["text"]; W = r["words"]
  return 1000 * len(re.findall(SUB, t)) / W, 1000 * len(re.findall(NAME, t)) / W, 1000 * len(re.findall(NUM, t)) / W
if __name__ == "__main__":
  rows = pickle.load(open(sys.argv[1], "rb"))
  g = collections.defaultdict(list)
  for r in rows:
    if r["series"]: r["sub"], r["name"], r["num"] = score(r); g[r["series"]].append(r)
  print("series      n   sub/1000 name/1000 num/1000  %lessons<1 sub  %lessons>=5 sub")
  for k, v in sorted(g.items(), key=lambda kv: sum(r["sub"]*r["words"] for r in kv[1])/sum(r["words"] for r in kv[1])):
    W = sum(r["words"] for r in v); f = lambda key: sum(r[key]*r["words"] for r in v)/W
    print(f"{k:11s}{len(v):4d} {f('sub'):8.1f} {f('name'):8.1f} {f('num'):8.1f} {100*sum(1 for r in v if r['sub']<1)/len(v):10.0f}% {100*sum(1 for r in v if r['sub']>=5)/len(v):10.0f}%")
  def show(series, lo=True, k=3):
    rs = sorted(g[series], key=lambda r: r["sub"], reverse=not lo)[:40]
    import random; random.seed(1); random.shuffle(rs)
    for r in rs[:k]:
      ss = sents(r["text"]); best = None
      for i in range(6, max(7, len(ss) - 4)):
        p = " ".join(ss[i:i+3]); n = len(re.findall(SUB, p))
        if 250 < len(p) < 520 and (best is None or (n < best[0] if lo else n > best[0])): best = (n, p)
      if best: print(f"\n[{series} | {r['course']} | {r['sub']:.1f}] {best[1]}")
  for s in ("dc-t", "dc-i", "dc-s", "dc-l"): show(s, True, 2)
  for s in ("sm", "pi", "dsd", "dc-l", "ipe"): show(s, False, 2)
