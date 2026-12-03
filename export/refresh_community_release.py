"""Refresh only the two approved release pages; retain all other packed entries."""
import hashlib
import json
import re
import shutil
import sys
from pathlib import Path
from urllib.parse import unquote
import requests
import zstandard as zstd

ROOT = Path(__file__).resolve().parents[1]
SITE = ROOT / "site"
OUT = Path(sys.argv[1]).resolve()
ORIGIN = "https://dsd-web-production-3080eb48.up.railway.app"
PATHS = ["/minnesota-communities/african-american", "/approaches-to-equity"]
session = requests.Session()
session.headers.update({"Cookie": "pac_welcomed=1", "User-Agent": "pac-release-verification/1.0"})

def fetch(path):
    response = session.get(ORIGIN + path, timeout=90, allow_redirects=False)
    response.raise_for_status()
    assert response.status_code == 200, (path, response.status_code)
    return response

pages = {path: fetch(path) for path in PATHS}
assert 'id="release-listen"' in pages[PATHS[0]].text
assert all(f'id="approach-{i}"' in pages[PATHS[1]].text for i in range(1, 15))
assert all('/dsd-static/_next/static/' in page.text for page in pages.values())
OUT.mkdir(parents=True, exist_ok=True)
pattern = re.compile(r'(?:/dsd-static/_next/)?(static/(?:chunks|css|media)/[A-Za-z0-9_\-./%\[\]@()]+?\.(?:js|css|woff2?|ttf|png|jpe?g|webp|svg|gif|ico|mp3|mp4|json))')
todo = set().union(*(set(pattern.findall(page.text)) for page in pages.values()))
assets = {}
while todo:
    rel = todo.pop()
    if rel in assets:
        continue
    response = fetch('/dsd-static/_next/' + rel)
    body = response.content
    assert not response.headers.get('Content-Type', '').startswith('text/html'), rel
    target = OUT / 'site/zone/files/dsd-static/_next' / unquote(rel)
    target.parent.mkdir(parents=True, exist_ok=True)
    target.write_bytes(body)
    assets[rel] = hashlib.sha256(body).hexdigest()
    if rel.endswith(('.js', '.css')):
        text = body.decode('utf-8')
        todo.update(set(pattern.findall(text)) - assets.keys())
        if rel.endswith('.css'):
            for name in re.findall(r'url\(["\']?(?:/dsd-static/_next/)?/?(?:\.\./)*((?:static/)?media/[^)"\']+)', text):
                todo.add(name if name.startswith('static/') else 'static/' + name)
        if 'webpack-' in rel:
            names_match = re.search(r'\(\(\{([^}]*)\}\)\[e\]\|\|e\)', text)
            names = dict(re.findall(r'(\d+):"([0-9a-f]{6,})"', names_match.group(1))) if names_match else {}
            hashes = re.search(r'\+"\."\+\(\{([^}]*)\}\)\[e\]\+"\.js"', text)
            todo.update(f'static/chunks/{names.get(cid, cid)}.{h}.js' for cid, h in re.findall(r'(\d+):"([0-9a-f]+)"', hashes.group(1) if hashes else ''))
            css = re.search(r'miniCssF=e=>"static/css/"\+\(\{([^}]*)\}\)\[e\]\+"\.css"', text)
            todo.update(f'static/css/{h}.css' for _, h in re.findall(r'(\d+):"([0-9a-f]+)"', css.group(1) if css else ''))

pack_name = 'aa-release1-20261202'
pack_dir = OUT / 'site/packs'
pack_dir.mkdir(parents=True, exist_ok=True)
dictionary = (SITE / 'packs/zone.dict').read_bytes()
(pack_dir / (pack_name + '.dict')).write_bytes(dictionary)
compressor = zstd.ZstdCompressor(level=19, dict_data=zstd.ZstdCompressionDict(dictionary))
packed = bytearray()
offsets = {}
for path, response in pages.items():
    blob = compressor.compress(response.content)
    offsets[path] = (len(packed), len(blob))
    packed.extend(blob)
(pack_dir / (pack_name + '.000.bin')).write_bytes(packed)
counts = {}
for unit in ['dsd', 'dhs']:
    original = json.loads(zstd.ZstdDecompressor().decompress((SITE / unit / 'index.json.zst').read_bytes()))
    index = json.loads(json.dumps(original))
    pi = len(index['packs'])
    index['packs'].append({'name': pack_name, 'chunks': 1})
    for path, response in pages.items():
        kind = response.headers['Content-Type']
        if kind not in index['types']:
            index['types'].append(kind)
        offset, length = offsets[path]
        index['entries'][path] = [200, index['types'].index(kind), pi, 0, offset, length]
    assert all(index['entries'][k] == v for k, v in original['entries'].items() if k not in PATHS)
    target = OUT / 'site' / unit / 'index.json.zst'
    target.parent.mkdir(parents=True, exist_ok=True)
    target.write_bytes(zstd.ZstdCompressor(level=19).compress(json.dumps(index, separators=(',', ':')).encode()))
    counts[unit] = {'before': len(original['entries']), 'after': len(index['entries'])}

audio_path = '/learning-media/communities/african-american-minnesotans-complete-hybrid.mp3'
audio = SITE / 'photo-fix/files' / audio_path.lstrip('/')
assert len(audio.read_bytes()) == 6954093
assert hashlib.sha256(fetch(audio_path).content).digest() == hashlib.sha256(audio.read_bytes()).digest()
target = OUT / 'site/photo-fix/files' / audio_path.lstrip('/')
target.parent.mkdir(parents=True, exist_ok=True)
shutil.copyfile(audio, target)
receipt = {'origin': ORIGIN, 'pages': {p: hashlib.sha256(r.content).hexdigest() for p, r in pages.items()}, 'assets': assets, 'entries': counts, 'audioSha256': hashlib.sha256(audio.read_bytes()).hexdigest()}
(OUT / 'receipt.json').write_text(json.dumps(receipt, indent=2))
print(json.dumps({'pages': list(pages), 'assets': len(assets), 'entries': counts, 'audioSha256': receipt['audioSha256']}, indent=2))
