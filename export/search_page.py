"""The Library search results page each unit serves (site/<unit>/search-page.html.zst): the crawled page for
/library?q=equity with its scripts removed and the query and results replaced by the markers site.rs fills in.
The Ask panel is removed because it needs the page's scripts; the menu button gets the small script below."""
import json, os, re
import zstandard as zstd
C = os.environ.get("CRAWL_DIR", "/tmp/crawl"); SITE = os.environ.get("SITE_OUT", "/tmp/rustroot/site")
KEY, WORD = "/library?q=equity", "equity"
MENU = """<script>(function(){var b=document.querySelector('.menu-button'),n=document.getElementById('site-nav');if(!b||!n)return;b.addEventListener('click',function(){var o=n.classList.toggle('is-open');b.setAttribute('aria-expanded',o?'true':'false');});})();</script>"""

def once(s, pattern, repl, flags=0):
    out, n = re.subn(pattern, repl, s, count=1, flags=flags)
    assert n == 1, pattern
    return out

for u in ("dsd", "dhs"):
    idx = json.load(open(f"{C}/{u}/index2.json" if os.path.exists(f"{C}/{u}/index2.json") else f"{C}/{u}/index.json"))
    s = open(f"{C}/{u}/{idx[KEY]['f']}", encoding="utf-8").read()
    s = re.sub(r"<script\b[^>]*>.*?</script>", "", s, flags=re.S)
    s = re.sub(r'<link rel="preload" as="script"[^>]*/>', "", s)
    s = re.sub(r'<section id="page-ask".*?</section>', "", s, flags=re.S)
    s = once(s, f"<title>Search results for “{WORD}”", "<title>Search results for “<!--PAC:Q-->”")
    s = s.replace(f'href="/library?q={WORD}&amp;scope=all"', 'href="/library?q=<!--PAC:QURL-->&amp;scope=all"')   # One DSD only
    s = once(s, f'name="q" value="{WORD}"', 'name="q" value="<!--PAC:Q-->"')
    s = once(s, f"<h2>(Top matching resources|Library results) for “{WORD}”</h2>", r"<h2>\1 for “<!--PAC:Q-->”</h2>")
    # The results list (One DSD puts a count line above it); site.rs writes both.
    if re.search(r'<!--PAC:Q-->”</h2><p class="meta">Showing ', s): s = once(s, r'<p class="meta">Showing .*?</ul>', "<!--PAC:META--><!--PAC:RESULTS-->", re.S)
    else: s = once(s, r'(<!--PAC:Q-->”</h2>)<ul class="list">.*?</ul>', r"\1<!--PAC:RESULTS-->", re.S)
    s = once(s, r"</body>", MENU + "</body>")
    assert "<script" not in s.replace(MENU, "") and f"q={WORD}" not in s and f"“{WORD}”" not in s, u
    os.makedirs(f"{SITE}/{u}", exist_ok=True)
    open(f"{SITE}/{u}/search-page.html.zst", "wb").write(zstd.ZstdCompressor(level=19).compress(s.encode()))
    print(u, "search page", len(s), "characters")
