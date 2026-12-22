/**
 * The package checker (scripts/courses/check-packages.mjs) opens each package in a browser of its own and asks Playwright
 * for one. This gives it Playwright's own browser when the one this Playwright expects is installed; otherwise another
 * that is already on the computer, so the run downloads nothing: an older browser Playwright installed, then Chrome,
 * Chromium or Edge. Name one yourself with COURSE_CHECK_BROWSER=/path/to/chrome.
 *
 * A full browser asks every web address for /favicon.ico on its own account. No package holds one and the checker counts
 * any failed load as a problem, so that one request is answered here with "nothing", which is what it is.
 */
const { existsSync, readdirSync } = require("node:fs");
const { join } = require("node:path");
const playwright = require("playwright");

const own = (() => { try { return playwright.chromium.executablePath(); } catch { return ""; } })();
const installed = (() => {
  const folder = process.env.PLAYWRIGHT_BROWSERS_PATH;
  if (!folder || !existsSync(folder)) return [];
  return readdirSync(folder).filter(name => /^chromium(_headless_shell)?-\d+$/.test(name)).sort().reverse().flatMap(name =>
    ["chrome-headless-shell-linux64/chrome-headless-shell", "chrome-linux64/chrome", "chrome-linux/chrome", "chrome-win/chrome.exe", "chrome-win64/chrome.exe"].map(inside => join(folder, name, inside)));
})();
const elsewhere = [
  process.env.COURSE_CHECK_BROWSER, ...installed, process.env.CHROME_BIN, process.env.CHROME_PATH,
  "/usr/bin/google-chrome", "/usr/bin/chromium", "/usr/bin/chromium-browser",
  "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome",
  "C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe", "C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe",
];
const found = own && existsSync(own) ? undefined : elsewhere.find(path => path && existsSync(path));

async function launch(options = {}) {
  const browser = await playwright.chromium.launch({ ...(found ? { executablePath: found } : {}), ...options });
  const newContext = browser.newContext.bind(browser);
  browser.newContext = async (...given) => {
    const context = await newContext(...given);
    await context.route("**/favicon.ico", route => route.fulfill({ status: 204, body: "" }));
    return context;
  };
  return browser;
}

module.exports = { ...playwright, chromium: { launch } };
