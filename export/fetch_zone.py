"""Collects the division program's pictures, audio, video and documents from the complete site at build time."""
import os, sys, threading, time, urllib.request, urllib.parse
from concurrent.futures import ThreadPoolExecutor

ORIGIN = os.environ.get("ZONE_SOURCE", "https://dsd-web-production-3080eb48.up.railway.app")
paths = [line.rstrip("\n") for line in open(sys.argv[1], encoding="utf-8") if line.strip()]
dest = sys.argv[2]

class NoRedirect(urllib.request.HTTPRedirectHandler):
    def redirect_request(self, *args, **kwargs):
        return None

opener = urllib.request.build_opener(NoRedirect)

def fetch(path):
    target = os.path.join(dest, path.lstrip("/"))
    for attempt in range(4):
        try:
            request = urllib.request.Request(ORIGIN + urllib.parse.quote(path), headers={"User-Agent": "pac-rust-export/1.0"})
            with opener.open(request, timeout=120) as reply:
                data = reply.read()
            os.makedirs(os.path.dirname(target), exist_ok=True)
            with open(target, "wb") as out:
                out.write(data)
            return path, len(data)
        except urllib.error.HTTPError as error:
            if error.code < 500 and error.code != 429:
                return path, -error.code
        except Exception:
            pass
        time.sleep(2 + attempt * 4)
    return path, 0

started = time.time()
got = failed = size = 0
with ThreadPoolExecutor(16) as pool:
    for path, n in pool.map(fetch, paths):
        if n > 0:
            got += 1; size += n
        else:
            failed += 1; print("not collected", n, path, flush=True)
print(f"collected {got} files, {size // 1_000_000} MB, {failed} not collected, {int(time.time() - started)} s", flush=True)
if failed > len(paths) * 0.03:
    sys.exit("Too many files could not be collected.")
