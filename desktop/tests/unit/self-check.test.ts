import { mkdirSync, readdirSync, readFileSync, writeFileSync } from "node:fs";
import { join, resolve } from "node:path";
import { describe, expect, it } from "vitest";
import { manifest } from "@/scripts/courses/package/manifest";
import { NODE_ZIP } from "@/scripts/courses/export";
import { zip } from "@/scripts/courses/package/zip";
import { parseNetRecord, readNetRecord } from "../../main/net-record";
import { checkOnDisk, makeReport, networkStep, placesIn, readPageResult, readyFolder, REPORT, selfCheckAsked, writeReport, type About } from "../../main/self-check";
import { zipFile, zipFiles } from "../../main/zip-read";
import type { PageResult } from "../../shared/self-check";
import { scratch } from "./help";

// "Course Builder.exe" --self-check <folder>: what the main process decides and checks for itself (main/self-check.ts).
// The whole check, in the real application, is run by the end-to-end run (tests/e2e/journey.ts).
const folder = scratch();
const text = (words: string) => new TextEncoder().encode(words);

describe("asking for a self-check on the command line", () => {
  it("takes the folder after --self-check, or after an equals sign, wherever it comes", () => {
    expect(selfCheckAsked(["Course Builder.exe", "--self-check", "/tmp/check"])).toEqual({ folder: resolve("/tmp/check") });
    expect(selfCheckAsked(["Course Builder.exe", "--self-check=/tmp/a folder with spaces"])).toEqual({ folder: resolve("/tmp/a folder with spaces") });
    expect(selfCheckAsked(["electron", "--no-sandbox", ".", "--self-check", "relative"])).toEqual({ folder: resolve("relative") });
  });

  it("is not asked for by anything else", () => {
    expect(selfCheckAsked(["Course Builder.exe"])).toBeUndefined();
    expect(selfCheckAsked(["Course Builder.exe", "--self-checking", "/tmp/check"])).toBeUndefined();
    expect(selfCheckAsked(["Course Builder.exe", "C:\\Users\\someone\\course.json"])).toBeUndefined();
  });

  it("says what it needs when no folder is named", () => {
    for (const argv of [["app", "--self-check"], ["app", "--self-check="], ["app", "--self-check", "--no-sandbox"]])
      expect(selfCheckAsked(argv)).toEqual({ problem: "--self-check needs a folder after it: --self-check <folder>" });
  });
});

describe("the folder a self-check runs in", () => {
  it("is made if it is not there, with a courses folder and a data folder of its own inside it", () => {
    const places = placesIn(join(folder(), "not made yet", "check"));
    const step = readyFolder(places);
    expect(step.result).toBe("pass");
    expect(readdirSync(places.folder).sort()).toEqual(["courses", "user-data"]);
    expect(places.report).toBe(join(places.folder, REPORT));
  });

  it("may be there already and empty, or hold other things, as long as it holds no earlier run", () => {
    const places = placesIn(folder());
    writeFileSync(join(places.folder, "notes.txt"), "mine");
    mkdirSync(places.courses);
    expect(readyFolder(places).result).toBe("pass");
    expect(readFileSync(join(places.folder, "notes.txt"), "utf8")).toBe("mine");
  });

  it("is refused, and nothing in it is touched, when it holds an earlier run", () => {
    for (const inside of ["courses", "user-data"]) {
      const places = placesIn(folder());
      mkdirSync(join(places.folder, inside, "Courses", "course-a"), { recursive: true });
      writeFileSync(join(places.folder, inside, "Courses", "course-a", "course.json"), "{}");
      const step = readyFolder(places);
      expect(step.result).toBe("fail");
      expect(step.reason).toContain("already holds something");
      expect(step.reason).toContain("Give the self-check a new or empty folder.");
      expect(readFileSync(join(places.folder, inside, "Courses", "course-a", "course.json"), "utf8")).toBe("{}");
      // Nothing was made beside it either.
      expect(readdirSync(places.folder)).toEqual([inside]);
    }
  });

  it("is refused when a file stands where one of its folders would be", () => {
    const places = placesIn(folder());
    writeFileSync(places.courses, "a file");
    expect(readyFolder(places).result).toBe("fail");
    expect(readFileSync(places.courses, "utf8")).toBe("a file");
  });
});

describe("reading a zip file", () => {
  const made = zip([
    { name: "index.html", data: text(`<!doctype html><html lang="en"><title>A course</title>${"<p>Words.</p>".repeat(200)}</html>`) },
    { name: "course-media/in-file/photo-1a2b3c4d.webp", data: Uint8Array.from({ length: 300 }, (_, n) => n % 251) },
    { name: "empty.txt", data: new Uint8Array() },
  ], NODE_ZIP);

  it("lists the files a package holds, packed or not, and reads each one back whole", () => {
    const files = zipFiles(made);
    expect(files.map(file => file.name)).toEqual(["index.html", "course-media/in-file/photo-1a2b3c4d.webp", "empty.txt"]);
    expect(files.map(file => file.method)).toEqual([8, 0, expect.any(Number)]);
    expect(Buffer.from(zipFile(made, "index.html")!).toString("utf8")).toMatch(/^<!doctype html><html lang="en">.*<\/html>$/);
    expect([...zipFile(made, "course-media/in-file/photo-1a2b3c4d.webp")!]).toEqual(Array.from({ length: 300 }, (_, n) => n % 251));
    expect(zipFile(made, "empty.txt")).toHaveLength(0);
    expect(zipFile(made, "not-there.txt")).toBeUndefined();
  });

  it("refuses a file that is not a zip, or is not whole, rather than guess", () => {
    expect(() => zipFiles(text("This is not a zip file at all, however long it goes on."))).toThrow("This is not a zip file, or it is not whole.");
    expect(() => zipFiles(new Uint8Array())).toThrow("not whole");
    expect(() => zipFiles(made.subarray(0, made.length - 30))).toThrow("not whole");
    // The list at the end is there, but the start of the file has gone: the list no longer fits in front of its end.
    expect(() => zipFiles(made.subarray(400))).toThrow("not whole");
  });
});

/** A folder as a self-check leaves it, made by hand: a kept course, its photograph, and the three published files. */
function published(change: { web?: string[]; scorm?: string[]; starts?: string; course?: object; photo?: Uint8Array; outside?: boolean; leftover?: boolean } = {}) {
  const places = placesIn(folder());
  const id = "course-1a2b3c4d5e6f", photo = "self-check-picture-0a1b2c3d.webp", bytes = Uint8Array.from([82, 73, 70, 70, 1, 2, 3, 4]);
  const course = { title: "Self-check course", lessons: [{ id: "lesson-1", blocks: [{ kind: "text" }] }, { id: "lesson-2", blocks: [{ kind: "text" }, { kind: "image" }, { kind: "check" }] }] };
  const kept = join(places.courses, "Courses", id), out = change.outside ? join(places.folder, "elsewhere") : join(places.courses, "Published", "Self-check course");
  mkdirSync(join(kept, "files"), { recursive: true });
  mkdirSync(out, { recursive: true });
  writeFileSync(join(kept, "course.json"), JSON.stringify({ id, title: course.title, file: { format: "course-builder", course } }));
  writeFileSync(join(kept, "files", photo), bytes);
  if (change.leftover) writeFileSync(join(kept, "course.json.0a1b2c3d4e5f.tmp"), "half");
  const page = text('<!doctype html><html lang="en"><title>Self-check course</title></html>');
  const web = (change.web ?? ["index.html", "course-copy/app.js"]).map(name => ({ name, data: name.endsWith(".html") ? page : text("x") }));
  const names = change.scorm ?? ["imsmanifest.xml", "index.html", "adlcp_rootv1p2.xsd"];
  const scorm = names.map(name => ({ name, data: name === "imsmanifest.xml" ? text(manifest({ id: "self-check-course", title: course.title, files: names.filter(one => one !== "imsmanifest.xml") }).replace('href="index.html"', `href="${change.starts ?? "index.html"}"`)) : name.endsWith(".html") ? page : text("x") }));
  writeFileSync(join(out, "self-check-course-web.zip"), zip(web, NODE_ZIP));
  writeFileSync(join(out, "self-check-course-scorm12.zip"), zip(scorm, NODE_ZIP));
  writeFileSync(join(out, "self-check-course.course.json"), JSON.stringify({ format: "course-builder", version: 2, course: change.course ?? course, media: { [photo]: { type: "image/webp", name: "Self-check picture.png", data: Buffer.from(change.photo ?? bytes).toString("base64") } } }));
  const result: PageResult = { steps: [], course: { id, title: course.title }, published: { folder: out, files: [{ kind: "web", name: "self-check-course-web.zip", bytes: 1 }, { kind: "scorm", name: "self-check-course-scorm12.zip", bytes: 1 }, { kind: "course", name: "self-check-course.course.json", bytes: 1 }] } };
  return { places, result };
}
const results = (steps: { result: string }[]) => steps.map(step => step.result);

describe("what the files on the disk show", () => {
  it("passes when both packages are whole and the kept course is the published course", () => {
    const { places, result } = published();
    const steps = checkOnDisk(places, result);
    expect(steps.map(step => step.step)).toEqual([
      "The web copy is a zip file that holds index.html",
      "The TrainLink file (SCORM 1.2) holds imsmanifest.xml and the page it starts",
      "The course kept in the folder is the course that was published",
      "Nothing was left half-written",
    ]);
    expect(results(steps)).toEqual(["pass", "pass", "pass", "pass"]);
    expect(steps[1].reason).toContain("imsmanifest.xml, which starts index.html");
    expect(steps[2].reason).toContain("2 lessons, 4 blocks");
  });

  it("fails the web copy when it holds no index.html", () => {
    const { places, result } = published({ web: ["start.html", "course-copy/app.js"] });
    const steps = checkOnDisk(places, result);
    expect(results(steps)).toEqual(["fail", "pass", "pass", "pass"]);
    expect(steps[0].reason).toBe("self-check-course-web.zip holds no index.html.");
  });

  it("fails the TrainLink file when it has no manifest, or its manifest starts a page that is not in the file", () => {
    const none = published({ scorm: ["index.html"] });
    expect(checkOnDisk(none.places, none.result)[1]).toMatchObject({ result: "fail", reason: "self-check-course-scorm12.zip holds no imsmanifest.xml." });
    const other = published({ starts: "launch.html" });
    expect(checkOnDisk(other.places, other.result)[1]).toMatchObject({ result: "fail", reason: "imsmanifest.xml in self-check-course-scorm12.zip starts launch.html, which is not in the file." });
  });

  it("fails when the published course is not the kept course, or the photograph is not the kept photograph", () => {
    const changed = published({ course: { title: "Another course", lessons: [] } });
    expect(checkOnDisk(changed.places, changed.result)[2]).toMatchObject({ result: "fail", reason: "The course in the courses folder and the published course file do not hold the same course." });
    const photo = published({ photo: Uint8Array.from([1, 2, 3]) });
    expect(checkOnDisk(photo.places, photo.result)[2].reason).toContain("is not the photograph kept beside the course");
  });

  it("fails when a file was left half-written, and names it", () => {
    const { places, result } = published({ leftover: true });
    const last = checkOnDisk(places, result)[3];
    expect(last.result).toBe("fail");
    expect(last.reason).toContain("course.json.0a1b2c3d4e5f.tmp");
  });

  it("fails every look at the published files when they were written outside the check's own courses folder", () => {
    const { places, result } = published({ outside: true });
    const steps = checkOnDisk(places, result);
    expect(results(steps)).toEqual(["fail", "fail", "fail", "pass"]);
    expect(steps[0].reason).toBe("The files were published outside the self-check's own courses folder.");
  });

  it("fails in plain words when the page never published, or a file it named is not there", () => {
    const { places } = published();
    expect(checkOnDisk(places, { steps: [] }).slice(0, 3).map(step => step.reason)).toEqual([
      "The page did not publish, so there is no file to look at.", "The page did not publish, so there is no file to look at.", "The page did not say which course it wrote.",
    ]);
    const gone = published();
    gone.result.published!.files[0].name = "not-written-web.zip";
    expect(checkOnDisk(gone.places, gone.result)[0]).toMatchObject({ result: "fail", reason: "not-written-web.zip is not there." });
  });
});

describe("what the page gives back", () => {
  it("is taken as it is when it is as expected", () => {
    const given = { steps: [{ step: "A course is created and kept", result: "pass", reason: "Kept." }], course: { id: "course-1a2b3c", title: "Self-check course" }, published: { folder: "/check/courses/Published/Self-check course", files: [{ kind: "web", name: "self-check-course-web.zip", bytes: 10 }] } };
    expect(readPageResult(given)).toEqual(given);
  });

  it("is checked, not trusted: anything that is not as expected is left out", () => {
    expect(readPageResult(undefined)).toEqual({ steps: [] });
    expect(readPageResult("passed")).toEqual({ steps: [] });
    const read = readPageResult({
      steps: [{ step: "One", result: "pass", reason: "Fine.", more: "dropped" }, { step: "Two", result: "passed", reason: "Not a result." }, { step: 3, result: "pass", reason: "" }, null],
      course: { id: "../../somewhere else", title: "A course" },
      published: { folder: "/check/courses/Published/A", files: [{ kind: "web", name: "../outside.zip", bytes: 1 }, { kind: "other", name: "a.zip", bytes: 1 }, { kind: "scorm", name: "a-scorm12.zip", bytes: 5 }] },
    });
    expect(read).toEqual({ steps: [{ step: "One", result: "pass", reason: "Fine." }], published: { folder: "/check/courses/Published/A", files: [{ kind: "scorm", name: "a-scorm12.zip", bytes: 5 }] } });
  });
});

/** A net log as the engine writes one, with the names this check goes by. */
const netLog = (events: { type: number; source: number; params?: Record<string, unknown> }[], whole = true) => {
  const start = `{"constants":{"logEventTypes":{"REQUEST_ALIVE":1,"URL_REQUEST_START_JOB":2,"HOST_RESOLVER_MANAGER_REQUEST":3,"COOKIE_STORE_ALIVE":4,"TCP_CONNECT":5,"PROXY_CONFIG_CHANGED":6,"WPAD_DHCP_WIN_FETCH":7,"PAC_FILE_DECIDER_FETCH_PAC_SCRIPT":8,"UDP_CONNECT":9,"NETWORK_QUALITY_CHANGED":10},"logSourceType":{"NONE":0,"URL_REQUEST":1,"COOKIE_STORE":2,"SOCKET":3,"PAC_FILE_DECIDER":4,"UDP_SOCKET":5,"NETWORK_QUALITY_ESTIMATOR":6}},\n"events":[\n`;
  const lines = events.map(event => JSON.stringify({ type: event.type, source: { type: event.source, id: 1 }, phase: 0, time: "1", ...(event.params ? { params: event.params } : {}) }));
  return whole ? `${start}${lines.join(",\n")}]}` : `${start}${lines.map(line => `${line},\n`).join("")}`;
};

describe("the engine's own record of its network use", () => {
  it("holds no network use when it holds only housekeeping", () => {
    expect(parseNetRecord(netLog([{ type: 4, source: 2 }, { type: 4, source: 2 }]))).toEqual({ events: 2, network: [], noted: [], addresses: [] });
    expect(parseNetRecord(netLog([]))).toEqual({ events: 0, network: [], noted: [], addresses: [] });
  });

  it("names every request, name looked up and connection, and every address", () => {
    const seen = parseNetRecord(netLog([
      { type: 4, source: 2 },
      { type: 2, source: 1, params: { url: "https://example.org/update", method: "GET" } },
      { type: 3, source: 0, params: { host: "example.org:443" } },
      { type: 5, source: 3, params: { address: "203.0.113.5:443" } },
    ]));
    expect(seen.events).toBe(4);
    expect(seen.network).toEqual(["URL_REQUEST_START_JOB (URL_REQUEST)", "HOST_RESOLVER_MANAGER_REQUEST (NONE)", "TCP_CONNECT (SOCKET)"]);
    expect(seen.addresses).toEqual(["https://example.org/update", "example.org:443", "203.0.113.5:443"]);
  });

  it("counts the engine's note of its proxy settings only when the settings are anything but a direct connection", () => {
    // Nothing is sent when the engine notes its settings. Settings that say to connect directly ask nothing of the network.
    const direct = parseNetRecord(netLog([{ type: 6, source: 0, params: { new_config: {} } }, { type: 6, source: 0, params: { old_config: { auto_detect: true }, new_config: { from_system: true } } }]));
    const directly = "PROXY_CONFIG_CHANGED (NONE): settings that say to connect directly";
    expect(direct).toEqual({ events: 2, network: [], noted: [directly, directly], addresses: [] });
    // Any other settings are what send the engine looking for a proxy, and a note with no settings in it proves nothing.
    const looking = parseNetRecord(netLog([
      { type: 6, source: 0, params: { new_config: { auto_detect: true } } },
      { type: 6, source: 0, params: { new_config: { pac_url: "http://wpad/wpad.dat", from_system: true } } },
      { type: 6, source: 0, params: { new_config: { single_proxy: ["proxy.example.org:8080"] } } },
      { type: 6, source: 0, params: { new_config: [] } },
      { type: 6, source: 0 },
    ]));
    expect(looking.network).toEqual([
      'PROXY_CONFIG_CHANGED (NONE): the settings were {"auto_detect":true}',
      'PROXY_CONFIG_CHANGED (NONE): the settings were {"pac_url":"http://wpad/wpad.dat","from_system":true}',
      'PROXY_CONFIG_CHANGED (NONE): the settings were {"single_proxy":["proxy.example.org:8080"]}',
      "PROXY_CONFIG_CHANGED (NONE): the settings were []",
      "PROXY_CONFIG_CHANGED (NONE): the settings were not written down",
    ]);
  });

  it("names the engine's own estimate of the connection and does not count it, and counts every other entry about the network's quality", () => {
    const estimate = "NETWORK_QUALITY_CHANGED (NETWORK_QUALITY_ESTIMATOR)";
    // What the second run on Windows recorded: the one entry, with housekeeping around it.
    const windows = parseNetRecord(netLog([{ type: 4, source: 2 }, { type: 10, source: 6, params: { effective_connection_type: "4G", http_rtt: "175 ms", transport_rtt: "125 ms", downstream_throughput: "1600 kbps" } }, { type: 4, source: 2 }]));
    expect(windows).toEqual({ events: 3, network: [], noted: [estimate], addresses: [] });
    // Only that entry from that source is set aside: the same entry from anything else counts, and so does any other entry of the estimator's.
    const others = parseNetRecord(netLog([{ type: 10, source: 0 }, { type: 4, source: 6 }, { type: 10, source: 3 }]));
    expect(others.network).toEqual(["NETWORK_QUALITY_CHANGED (NONE)", "COOKIE_STORE_ALIVE (NETWORK_QUALITY_ESTIMATOR)", "NETWORK_QUALITY_CHANGED (SOCKET)"]);
    expect(others.noted).toEqual([]);
    // It never stands in for the traffic that would change an estimate: a request beside it is counted as ever.
    const used = parseNetRecord(netLog([{ type: 2, source: 1, params: { url: "https://example.org/" } }, { type: 10, source: 6 }, { type: 5, source: 3, params: { address: "203.0.113.5:443" } }]));
    expect([used.network, used.noted, used.addresses]).toEqual([["URL_REQUEST_START_JOB (URL_REQUEST)", "TCP_CONNECT (SOCKET)"], [estimate], ["https://example.org/", "203.0.113.5:443"]]);
  });

  it("counts every step of a search for a proxy, as the first run on Windows recorded one", () => {
    const seen = parseNetRecord(netLog([
      { type: 6, source: 0, params: { new_config: { auto_detect: true, from_system: true } } },
      { type: 7, source: 4 },
      { type: 7, source: 0 },
      { type: 8, source: 4, params: { source: "WPAD DNS" } },
      { type: 3, source: 4, params: { host: "wpad:80" } },
      { type: 9, source: 5, params: { address: "[2001:4860:4860::8888]:443" } },
    ]));
    expect(seen.network).toEqual([
      'PROXY_CONFIG_CHANGED (NONE): the settings were {"auto_detect":true,"from_system":true}',
      "WPAD_DHCP_WIN_FETCH (PAC_FILE_DECIDER)",
      "WPAD_DHCP_WIN_FETCH (NONE)",
      "PAC_FILE_DECIDER_FETCH_PAC_SCRIPT (PAC_FILE_DECIDER)",
      "HOST_RESOLVER_MANAGER_REQUEST (PAC_FILE_DECIDER)",
      "UDP_CONNECT (UDP_SOCKET)",
    ]);
    expect(seen.addresses).toEqual(["wpad:80", "[2001:4860:4860::8888]:443"]);
  });

  it("reads a record the engine did not get to finish", () => {
    const seen = parseNetRecord(netLog([{ type: 4, source: 2 }, { type: 2, source: 1, params: { url: "https://example.org/" } }], false));
    expect([seen.events, seen.network.length, seen.addresses]).toEqual([2, 1, ["https://example.org/"]]);
  });

  it("reads a record whose last entry was cut off part-way, as a run that is stopped dead leaves it: every entry before it counts", () => {
    const unfinished = netLog([{ type: 4, source: 2 }, { type: 2, source: 1, params: { url: "https://example.org/" } }, { type: 3, source: 0, params: { host: "example.org:443" } }], false);
    // Cut in the middle of the last entry.
    const seen = parseNetRecord(unfinished.slice(0, unfinished.length - 30));
    expect([seen.events, seen.network, seen.addresses]).toEqual([2, ["URL_REQUEST_START_JOB (URL_REQUEST)"], ["https://example.org/"]]);
    // Cut before the first entry was whole: nothing was recorded, and that reads as an empty record, not as a failure.
    const start = unfinished.indexOf('"events":[') + '"events":[\n'.length;
    expect(parseNetRecord(unfinished.slice(0, start + 12))).toEqual({ events: 0, network: [], noted: [], addresses: [] });
    expect(parseNetRecord(unfinished.slice(0, start))).toEqual({ events: 0, network: [], noted: [], addresses: [] });
    // Cut before its names were all written: no entry had been written yet.
    expect(parseNetRecord(unfinished.slice(0, 40))).toEqual({ events: 0, network: [], noted: [], addresses: [] });
  });

  it("reads a record stopped while it was being finished: every entry counts, whatever came after the list was closed", () => {
    const entries = [{ type: 4, source: 2 }, { type: 2, source: 1, params: { url: "https://example.org/" } }, { type: 5, source: 3, params: { address: "203.0.113.5:443" } }];
    const finished = netLog(entries);
    const list = finished.slice(0, finished.length - 1);
    const expected = [3, ["URL_REQUEST_START_JOB (URL_REQUEST)", "TCP_CONNECT (SOCKET)"], ["https://example.org/", "203.0.113.5:443"]];
    // The list of entries was closed and nothing more was written; then with what the engine adds at the end, cut off or whole but for the last bracket.
    for (const text of [list, `${list},\n"polledData": [{"activeFieldTrialGroups":[],"spdyStatus":{"enable_http2":true}}]`, `${list},\n"polledData": [{"activeFieldTrialGroups":[],"spdySta`]) {
      const seen = parseNetRecord(text);
      expect([seen.events, seen.network, seen.addresses], text.slice(-40)).toEqual(expected);
    }
  });

  it("does not pass over an entry it cannot read in the middle of a record", () => {
    const unfinished = netLog([{ type: 4, source: 2 }, { type: 2, source: 1, params: { url: "https://example.org/" } }, { type: 4, source: 2 }], false);
    const lines = unfinished.split("\n");
    lines[lines.length - 3] = lines[lines.length - 3].slice(0, 25);
    expect(() => parseNetRecord(lines.join("\n"))).toThrow("is not whole");
    expect(() => parseNetRecord("Not a record of anything.")).toThrow("it is not a net log");
    expect(() => parseNetRecord("")).toThrow("it is not a net log");
  });

  it("says so when no record was written", () => {
    expect(() => readNetRecord(join(folder(), "none.json"))).toThrow("No net log was written at");
  });
});

describe("the network step and the report", () => {
  const quiet = { events: 2, network: [], noted: [], addresses: [] };
  const about: About = { name: "Course Builder", version: "0.1.0", electron: "45.8.2", chromium: "156.0.0.0", node: "24.0.0", platform: "win32", arch: "x64", system: "10.0.26100", packaged: true };
  const pass = { step: "A course is created and kept", result: "pass" as const, reason: "Kept." };

  it("passes only when the application refused nothing and the record holds nothing", () => {
    expect(networkStep([], quiet)).toMatchObject({ outbound: 0, step: { result: "pass" } });
    const refused = networkStep(["https://example.org/a"], quiet);
    expect(refused.outbound).toBe(1);
    expect(refused.step).toMatchObject({ result: "fail", reason: "The application refused 1 request to other addresses, and the engine's own network record holds 0 entries of the network being used or asked. Refused: https://example.org/a." });
    const recorded = networkStep([], { events: 9, network: ["URL_REQUEST_START_JOB (URL_REQUEST)", "TCP_CONNECT (SOCKET)"], noted: [], addresses: ["https://example.org/"] });
    expect([recorded.outbound, recorded.step.result]).toEqual([2, "fail"]);
    expect(recorded.step.reason).toBe("The application refused 0 requests to other addresses, and the engine's own network record holds 2 entries of the network being used or asked. In the record: URL_REQUEST_START_JOB (URL_REQUEST); TCP_CONNECT (SOCKET). Addresses named there: https://example.org/.");
  });

  it("says what was counted: entries of the record, not requests, and the first ten of a long list", () => {
    const many = Array.from({ length: 54 }, (_, at) => `PAC_FILE_DECIDER (PAC_FILE_DECIDER) ${at + 1}`);
    const searched = networkStep([], { events: 80, network: many, noted: [], addresses: ["wpad:80"] });
    expect(searched.outbound).toBe(54);
    expect(searched.step.reason).toContain("holds 54 entries of the network being used or asked. In the record, the first 10 of 54: PAC_FILE_DECIDER (PAC_FILE_DECIDER) 1; ");
    expect(searched.step.reason).not.toContain("PAC_FILE_DECIDER (PAC_FILE_DECIDER) 11");
    expect(searched.step.reason).not.toContain("requests were seen");
    expect(searched.step.reason.endsWith("Addresses named there: wpad:80.")).toBe(true);
    expect(networkStep([], { events: 3, network: [], noted: [], addresses: [] }).step.reason).toBe("The application refused 0 requests to other addresses, and the engine's own network record (3 entries) holds no request, no search for a proxy, no name looked up and no connection.");
  });

  it("names what was seen and not counted, when it passes and when it does not", () => {
    const estimate = "NETWORK_QUALITY_CHANGED (NETWORK_QUALITY_ESTIMATOR)", directly = "PROXY_CONFIG_CHANGED (NONE): settings that say to connect directly";
    // The second run on Windows: one entry, the engine's own estimate of the connection. Nothing was sent.
    const windows = networkStep([], { events: 13, network: [], noted: [estimate], addresses: [] });
    expect([windows.outbound, windows.step.result]).toEqual([0, "pass"]);
    expect(windows.step.reason).toBe(`The application refused 0 requests to other addresses, and the engine's own network record (13 entries) holds no request, no search for a proxy, no name looked up and no connection. Seen and not counted, because nothing is sent when the engine writes them: ${estimate}.`);
    expect(networkStep([], { events: 9, network: [], noted: [estimate, directly, estimate], addresses: [] }).step.reason).toContain(`Seen and not counted, because nothing is sent when the engine writes them: ${estimate}, 2 times; ${directly}.`);
    // They are named beside what did count, and change nothing about it.
    const used = networkStep([], { events: 9, network: ["URL_REQUEST_START_JOB (URL_REQUEST)"], noted: [estimate], addresses: ["https://example.org/"] });
    expect([used.outbound, used.step.result]).toEqual([1, "fail"]);
    expect(used.step.reason).toBe(`The application refused 0 requests to other addresses, and the engine's own network record holds 1 entry of the network being used or asked. In the record: URL_REQUEST_START_JOB (URL_REQUEST). Addresses named there: https://example.org/. Seen and not counted, because nothing is sent when the engine writes them: ${estimate}.`);
  });

  it("does not pass when the record could not be read, because nothing was proved", () => {
    const unread = networkStep([], { problem: "No net log was written at /check/network-record.json." });
    expect(unread.step.result).toBe("fail");
    expect(unread.step.reason).toContain("could not be read, so this could not be proved");
  });

  it("passes only when every step passed, nothing left the computer and no window was shown", () => {
    const places = placesIn("/check");
    const made = makeReport(about, places, 1_000, [pass, pass], 0, false, 3_500);
    expect(made).toMatchObject({ check: "Course Builder self-check", passed: true, application: "Course Builder", version: "0.1.0", electron: "45.8.2", platform: "win32", arch: "x64", system: "10.0.26100", packaged: true, milliseconds: 2_500, outboundRequests: 0, windowShown: false, started: "1970-01-01T00:00:01.000Z" });
    expect(made.steps).toEqual([pass, pass]);
    expect(makeReport(about, places, 0, [pass, { ...pass, result: "fail" }], 0, false).passed).toBe(false);
    expect(makeReport(about, places, 0, [pass], 1, false).passed).toBe(false);
    expect(makeReport(about, places, 0, [pass], 0, true).passed).toBe(false);
    expect(makeReport(about, places, 0, [], 0, false).passed).toBe(false);
  });

  it("is written whole, as text a person can read, with nothing left beside it", () => {
    const places = placesIn(folder());
    writeReport(places, makeReport(about, places, 0, [pass], 0, false, 10));
    expect(readdirSync(places.folder)).toEqual([REPORT]);
    const read = JSON.parse(readFileSync(places.report, "utf8"));
    expect([read.passed, read.steps.length, read.milliseconds]).toEqual([true, 1, 10]);
    expect(readFileSync(places.report, "utf8")).toMatch(/^\{\n  "check": "Course Builder self-check",\n/);
  });
});
