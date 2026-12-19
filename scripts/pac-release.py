"""Release only a Railway-verified PAC revision. Standard library only."""
import json
import os
import re
import subprocess
import sys
import time
from urllib.parse import urlsplit
from urllib.request import build_opener, HTTPRedirectHandler

env = os.environ
unit = env["UNIT"]
sha = env["GITHUB_SHA"]
branch, context, rail = {
    "dsd": ("release/essentials-rail-dsd-3e177d84", "dsd-web", "dsd-web-production-3080eb48"),
    "dhs": ("main", "web", "web-production-50d04b26"),
}[unit]
service = f"one-{unit}-pac-web"
dsd_project = "gen-lang-client-0102498259"
public = f"https://{unit}.peopleaccessculture.com"
repo = "alphaequity123-afk/one-dhs-pac"


def require(ok, reason):
    if not ok:
        raise RuntimeError(reason)


def github(path):
    return json.loads(subprocess.check_output(
        ["gh", "api", f"repos/{repo}/{path}"], timeout=30))


def current():
    require(env["GITHUB_REPOSITORY"] == repo and env["GITHUB_REF"] == "refs/heads/" + branch,
            "Unexpected release source")
    require(github("git/ref/heads/" + branch)["object"]["sha"] == sha, "Superseded release")


class SameHost(HTTPRedirectHandler):
    def redirect_request(self, req, fp, code, msg, headers, newurl):
        require(urlsplit(req.full_url).netloc == urlsplit(newurl).netloc
                and urlsplit(newurl).scheme == "https", "Unexpected host redirect")
        return super().redirect_request(req, fp, code, msg, headers, newurl)


def read(url):
    with build_opener(SameHost).open(url, timeout=15) as response:
        require(response.status == 200, "Unexpected HTTP status")
        return response.read(5000000).decode("utf8")


def verify(host, marker=True):
    require(host.startswith("https://"), "Invalid site")
    if marker:
        require(read(f"{host}/pac-release-{sha}.txt").strip() == sha, "Unexpected revision")
    page = read(host + "/program-introduction")
    require("One " + unit.upper() in page and "We could not find that page" not in page,
            "Incorrect application or missing introduction")
    if unit == "dsd":
        visible = " ".join(re.sub(r"<[^>]+>", " ", page).split())
        require("Property of Gary Banks" not in visible and
                "Gary Banks, Equity and Inclusion Operations Consultant" in visible,
                "Unexpected DSD footer")
        link = re.search(r'href="(/dsd-equity-practice[.]html(?:[?]v=[a-zA-Z0-9._-]+)?)"', page)
        require(link, "Missing practice link")
        lesson = read(host + link[1])
        require("Equity in practice" in lesson and "What the DHS Equity Policy asks of us" in lesson,
                "Missing practice lesson")
    print("Verified", host, flush=True)


def railway():
    current()
    for _ in range(60):
        statuses = github(f"commits/{sha}/status")["statuses"]
        check = next((s for s in statuses if s["context"] == "one-dhs-pac - " + context), {})
        if check.get("state") == "success":
            verify(f"https://{rail}.up.railway.app", False)
            return
        require(check.get("state") not in ("failure", "error"), "Railway failed")
        time.sleep(15)
    raise RuntimeError("No matching Railway success within 15 minutes")


def cloud(action, *args):
    cmd = ["gcloud", "run", "services", action, service, "--project", env["PROJECT"],
           "--region", "us-central1", "--quiet", "--format=json", *args]
    data = subprocess.check_output(cmd, timeout=480)
    if action == "describe":
        return json.loads(data)["status"]


def serving(status):
    active = [t for t in status["traffic"] if t.get("percent", 0)]
    require(len(active) == 1 and active[0]["percent"] == 100, "Preserve existing split traffic")
    return active[0]["revisionName"]


def route(revision):
    cloud("update-traffic", "--to-revisions=" + revision + "=100")


def promote():
    current()
    if unit == "dsd":
        require(env["PROJECT"] == dsd_project, "Unexpected DSD project")
    initial = cloud("describe")
    old = serving(initial)
    run = initial["url"].rstrip("/")
    require(re.fullmatch(r"https://[a-z0-9.-]+[.]run[.]app", run), "Invalid Cloud Run URL")
    tag = "check-" + env["GITHUB_RUN_ID"] + "-" + env["GITHUB_RUN_ATTEMPT"]
    print("Previous revision", old, flush=True)
    cloud("update", "--image=" + env["IMAGE"] + ":" + sha, "--no-traffic", "--tag=" + tag)
    staged = cloud("describe")
    candidate = next(t for t in staged["traffic"] if t.get("tag") == tag)
    new = candidate["revisionName"]
    require(new != old and staged["latestReadyRevisionName"] == new, "Candidate not ready")
    print("Candidate revision", new, flush=True)
    try:
        verify(candidate["url"])
        current()
        latest = cloud("describe")
        require(serving(latest) == old and latest["latestReadyRevisionName"] == new,
                "Service changed during verification")
        try:
            route(new)
            require(serving(cloud("describe")) == new, "Traffic transition not confirmed")
            verify(run)
            verify(public)
        except Exception:
            if serving(cloud("describe")) == new:
                route(old)
                require(serving(cloud("describe")) == old, "Rollback needs intervention")
                print("Restored", old)
            raise
    finally:
        cloud("update-traffic", "--remove-tags=" + tag)


if __name__ == "__main__":
    {"railway": railway, "promote": promote}[sys.argv[1]]()
