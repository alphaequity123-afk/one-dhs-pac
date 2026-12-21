// Browser check for Talk with Ask (owner, 2026-12-21), with Kelly's voice service stood in by
// scripts/kelly-live-voice-mock.mjs and Ask's answers stood in by a scripted stream (no AI service is called).
// Chrome hears a recording through a fake microphone, so the real listening files (public/ask-live/vad) run.
//
// Needs: a production build (npm run build), playwright-core (npm i --no-save playwright-core, or set
// PLAYWRIGHT_CORE to its path), Chrome (CHROME, default /usr/bin/google-chrome), and a WAV with a few seconds of
// speech followed by silence (SPEECH_WAV). Run: node scripts/e2e/ask-live.mjs
import { spawn } from "node:child_process";
import { strict as assert } from "node:assert";
import { startKellyMock } from "../kelly-live-voice-mock.mjs";

const { chromium } = await import(process.env.PLAYWRIGHT_CORE || "playwright-core");
const CHROME = process.env.CHROME || "/usr/bin/google-chrome";
const WAV = process.env.SPEECH_WAV;
if (!WAV) throw new Error("Set SPEECH_WAV to a WAV file with a few seconds of speech, then silence.");
const PORT = Number(process.env.E2E_PORT || 8941);
const BASE = `http://127.0.0.1:${PORT}`;
const PAGE = process.env.E2E_PAGE || "/ask";

const mock = await startKellyMock({ token: "e2e-token", transcript: "What does this page offer?" });
const server = spawn(process.execPath, [".next/standalone/server.js"], {
  env: { ...process.env, PORT: String(PORT), HOSTNAME: "127.0.0.1", KELLY_LIVE_VOICE_URL: mock.url, KELLY_LIVE_VOICE_TOKEN: "e2e-token" },
  stdio: ["ignore", "pipe", "pipe"],
});
let serverLog = "";
server.stdout.on("data", d => { serverLog += d; }); server.stderr.on("data", d => { serverLog += d; });
for (let i = 0; i < 60; i++) { try { await fetch(`${BASE}/api/health`); break; } catch { await new Promise(r => setTimeout(r, 500)); } }

const results = [];
const check = async (name, run) => {
  try { await run(); results.push(`PASS ${name}`); }
  catch (error) { results.push(`FAIL ${name}: ${error instanceof Error ? error.message : error}`); }
};

// Ask's answer, written in pieces like the real stream.
const ANSWER = "Thanks for asking. This page gathers the learning paths for staff in one place. You can start with a short reading, then try a practice that fits your work. Many teams begin with the person-centered planning guide, because it connects directly to everyday decisions. When you are ready, the next step is to bring one question from your own work into the practice.";
async function scriptedAnswers(page, asked) {
  await page.route("**/api/ask", async route => {
    const body = route.request().postDataJSON();
    asked.push(body);
    const words = ANSWER.split(/(?<= )/);
    const lines = [];
    for (let i = 0; i < words.length; i += 3) lines.push(JSON.stringify({ type: "text", delta: words.slice(i, i + 3).join("") }));
    lines.push(JSON.stringify({ type: "done", answer: ANSWER, outcome: "answered", citations: [{ n: 1, slug: "person-centered-planning", title: "Person-centered planning", parentTitle: null, excerpt: "", sourceUrl: null }], related: [], followUps: [] }));
    await route.fulfill({ status: 200, headers: { "content-type": "application/x-ndjson" }, body: lines.join("\n") + "\n" });
  });
}

async function phases(page) {
  await page.evaluate(() => {
    window.__phases = [];
    const record = () => { const el = document.querySelector(".ask-live"); const p = el?.getAttribute("data-phase"); if (p && window.__phases.at(-1) !== p) window.__phases.push(p); };
    new MutationObserver(record).observe(document.body, { subtree: true, attributes: true, attributeFilter: ["data-phase"], childList: true });
    record();
  });
}

const browser = await chromium.launch({
  executablePath: CHROME, headless: true,
  args: ["--use-fake-ui-for-media-stream", "--use-fake-device-for-media-stream", `--use-file-for-fake-audio-capture=${WAV}`, "--autoplay-policy=no-user-gesture-required"],
});
try {
  await check("a live conversation: hear, answer in Kelly's voice, interrupt, keep listening, Escape ends", async () => {
    const context = await browser.newContext();
    const page = await context.newPage();
    const asked = [], speech = [], transcribed = [];
    page.on("request", r => { if (r.url().endsWith("/api/ask/kelly-live")) speech.push({ at: Date.now(), text: r.postDataJSON().text }); if (r.url().endsWith("/api/ask/transcribe-live")) transcribed.push(Date.now()); });
    const external = [];
    page.on("request", r => { const u = new URL(r.url()); if (u.host !== `127.0.0.1:${PORT}`) external.push(u.host); });
    await scriptedAnswers(page, asked);
    await page.goto(`${BASE}${PAGE}`, { waitUntil: "load" });
    await phases(page);
    const start = page.getByRole("button", { name: "Talk with Ask" }).first();
    await start.focus();
    await page.keyboard.press("Enter");
    await page.waitForFunction(() => window.__phases.includes("listening"), null, { timeout: 30000 });
    await page.getByText("What does this page offer?").first().waitFor({ timeout: 20000 });
    await page.waitForFunction(() => window.__phases.includes("speaking"), null, { timeout: 20000 });
    assert.ok(asked.length >= 1, "Ask was asked");
    assert.equal(asked[0].question, "What does this page offer?");
    assert.equal(asked[0].spoken, true);
    assert.ok(Array.isArray(asked[0].history));
    assert.ok(speech.length >= 1, "Kelly was asked to read");
    assert.equal(speech[0].text, "Thanks for asking. This page gathers the learning paths for staff in one place.");
    // The recording loops: the person talks again while Kelly is speaking, and Kelly stops.
    await page.waitForFunction(() => { const p = window.__phases; const s = p.lastIndexOf("speaking"); return s >= 0 && p.slice(s).includes("hearing"); }, null, { timeout: 30000 });
    await page.waitForFunction(() => document.querySelectorAll(".ask-live-you").length >= 2, null, { timeout: 30000 });
    await page.waitForFunction(n => n >= 2, asked.length, { timeout: 1 }).catch(() => {});
    for (let i = 0; i < 40 && asked.length < 2; i++) await page.waitForTimeout(250);
    assert.ok(asked.length >= 2, "the second turn was asked");
    assert.ok(asked[1].history.length >= 1 || asked[1].question.includes("What does this page offer?"), "the conversation so far went with the second turn");
    results.push(`INFO readings requested: ${speech.length}; readings the voice service saw cancelled: ${mock.state.cancelled}`);
    const log = await page.locator('.ask-live [role="log"]').getAttribute("aria-live");
    assert.equal(log, "polite");
    assert.equal(await page.locator(".ask-live-draft").getAttribute("aria-hidden").catch(() => "true"), "true");
    await page.keyboard.press("Escape");
    await page.waitForFunction(() => document.querySelector(".ask-live")?.getAttribute("data-phase") === "idle", null, { timeout: 5000 });
    await page.getByRole("button", { name: "Talk with Ask again" }).waitFor();
    assert.deepEqual([...new Set(external)], [], "nothing was fetched from another site");
    results.push(`INFO phases: ${(await page.evaluate(() => window.__phases)).join(" → ")}`);
    results.push(`INFO first reading requested ${speech[0].at - transcribed[0]} ms after the utterance was sent to be heard`);
    await context.close();
  });

  await check("Kelly's voice unavailable: captions stay, plain notice, no other voice", async () => {
    mock.state.fail = "speech";
    const context = await browser.newContext();
    const page = await context.newPage();
    const asked = [];
    const otherAudio = [];
    page.on("request", r => { if (/\/api\/ask\/(speak|read-aloud)/.test(r.url())) otherAudio.push(r.url()); });
    await scriptedAnswers(page, asked);
    await page.goto(`${BASE}${PAGE}`, { waitUntil: "load" });
    await page.getByRole("button", { name: "Talk with Ask" }).first().click();
    await page.getByText("Kelly’s voice is not available right now. Ask’s answers appear in writing below, and you can keep talking.").waitFor({ timeout: 40000 });
    await page.locator(".ask-live-ask", { hasText: "This page gathers the learning paths" }).first().waitFor({ timeout: 20000 });
    assert.deepEqual(otherAudio, []);
    await page.getByRole("button", { name: "Stop", exact: true }).click();
    mock.state.fail = null;
    await context.close();
  });

  await check("a written answer read aloud in Kelly's voice, sentence by sentence", async () => {
    const context = await browser.newContext();
    const page = await context.newPage();
    const asked = [], speech = [];
    page.on("request", r => { if (r.url().endsWith("/api/ask/kelly-live")) speech.push(r.postDataJSON().text); });
    await scriptedAnswers(page, asked);
    await page.goto(`${BASE}${PAGE}`, { waitUntil: "load" });
    await page.locator("#ask-question").first().fill("What does this page offer?");
    await page.getByRole("button", { name: "Send" }).first().click();
    await page.getByRole("button", { name: "Listen" }).first().click();
    for (let i = 0; i < 40 && speech.length < 2; i++) await page.waitForTimeout(250);
    assert.ok(speech.length >= 2, "readings were requested");
    assert.equal(speech[0], "Thanks for asking. This page gathers the learning paths for staff in one place.");
    await context.close();
  });
} finally {
  await browser.close();
}

await check("a blocked microphone is explained plainly and typed Ask stays", async () => {
  const blocked = await chromium.launch({ executablePath: CHROME, headless: true, args: ["--use-fake-device-for-media-stream", "--deny-permission-prompts"] });
  try {
    const page = await (await blocked.newContext()).newPage();
    await page.goto(`${BASE}${PAGE}`, { waitUntil: "load" });
    await page.getByRole("button", { name: "Talk with Ask" }).first().click();
    await page.getByRole("alert").filter({ hasText: "microphone" }).first().waitFor({ timeout: 15000 });
    assert.ok(await page.locator("#ask-question").first().isVisible());
  } finally { await blocked.close(); }
});

server.kill();
await mock.close();
console.log(results.join("\n"));
if (results.some(line => line.startsWith("FAIL"))) { console.log(serverLog.split("\n").filter(l => /error|kelly/i.test(l)).slice(-20).join("\n")); process.exit(1); }
