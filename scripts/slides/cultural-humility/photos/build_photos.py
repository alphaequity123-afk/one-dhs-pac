#!/usr/bin/env python3
"""Put the course's pictures in place and write build/photos.json.
Pictures made for this course, and two repo pictures that were too large as they are, go to public/images/cultural-humility/.
Other reused repo pictures are used where they already are."""
import os, json, sys
sys.path.insert(0, os.path.dirname(__file__))
from choose import CHOICE, ALT
from PIL import Image
REPO = '/home/user/ch-slides'; PUB = f'{REPO}/public'; OUT = f'{PUB}/images/cultural-humility'
os.makedirs(OUT, exist_ok=True)
photos = {}
for key, (path, fx, fy) in CHOICE.items():
    reused_in_place = path.startswith(f'{PUB}/images/leading-others/')
    if reused_in_place:
        site = path[len(PUB):]; target = path
    else:
        target = f'{OUT}/{key}.webp'; site = f'/images/cultural-humility/{key}.webp'
        im = Image.open(path).convert('RGB'); w, h = im.size
        if w > 1600: im = im.resize((1600, round(h * 1600 / w)), Image.LANCZOS)
        im.save(target, 'WEBP', quality=80, method=6)
    w, h = Image.open(target).size
    photos[key] = {'src': site, 'type': 'image/webp', 'bytes': os.path.getsize(target), 'width': w, 'height': h, 'alt': ALT[key],
                   'focus': f'{fx}% {fy}%', 'origin': 'made for this course' if '/photos/web/' in path else 'repo picture reused', 'from': path.replace(PUB, '').replace('/tmp/claude-0/s/497655249612/scratchpad/ch-slides/photos/web/', 'new: ')}
    assert len(ALT[key]) <= 300
assert len({p['src'] for p in photos.values()}) == len(photos), 'a picture repeats'
json.dump(photos, open('/tmp/claude-0/s/497655249612/scratchpad/ch-slides/build/photos.json', 'w'), indent=1)
print(len(photos), 'pictures;', sum(p['bytes'] for p in photos.values()), 'bytes;', sum(1 for p in photos.values() if p['origin'].startswith('made')), 'made for this course')
