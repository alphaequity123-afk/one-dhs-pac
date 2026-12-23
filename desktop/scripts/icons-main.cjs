// Runs inside Electron (scripts/icons.mjs starts it): draws the icon at each size and writes icon.png and icon.ico.
const { app, BrowserWindow } = require("electron");
const { copyFileSync, mkdirSync, writeFileSync } = require("node:fs");
const { join } = require("node:path");

const assets = join(__dirname, "../assets");
const work = app.getPath("userData");
// A navy tile (#003865) with the letters CB in white, and nothing else. The letters are in the program's own typeface.
const page = `<!doctype html><html><head><meta charset="utf-8"><style>
@font-face{font-family:Tile;src:url(sans.woff2) format("woff2");font-weight:100 1000}
html,body{margin:0;overflow:hidden;background:#fff}
div{display:flex;align-items:center;justify-content:center;background:#003865;color:#fff;font-family:Tile,Arial,sans-serif;line-height:1}
</style></head><body><div id="tile">CB</div></body></html>`;
const draw = size => `(() => { const tile = document.getElementById("tile").style; tile.width = tile.height = "${size}px"; tile.fontSize = "${Math.round(size * 0.56)}px"; tile.fontWeight = "${size <= 24 ? 800 : 700}"; tile.letterSpacing = "${size <= 24 ? 0 : -size * 0.02}px"; return document.fonts.ready.then(() => new Promise(done => requestAnimationFrame(() => requestAnimationFrame(() => done(document.fonts.check("700 20px Tile")))))); })()`;

app.whenReady().then(async () => {
  mkdirSync(work, { recursive: true });
  copyFileSync(join(__dirname, "../../public/equity-toolkit-player/sans.woff2"), join(work, "sans.woff2"));
  writeFileSync(join(work, "tile.html"), page);
  const window = new BrowserWindow({ width: 640, height: 640, useContentSize: true, frame: false, webPreferences: { sandbox: true } });
  await window.loadFile(join(work, "tile.html"));
  const pngs = new Map();
  for (const size of [16, 24, 32, 48, 64, 128, 256, 512]) {
    if (!await window.webContents.executeJavaScript(draw(size))) throw new Error("The typeface did not load.");
    const image = await window.webContents.capturePage({ x: 0, y: 0, width: size, height: size });
    const { width, height } = image.getSize();
    pngs.set(size, (width === size && height === size ? image : image.resize({ width: size, height: size, quality: "best" })).toPNG());
  }
  writeFileSync(join(assets, "icon.png"), pngs.get(512));
  // An .ico file is a short list of pictures; each one here is a PNG, which Windows has read since Vista.
  const sizes = [16, 24, 32, 48, 64, 128, 256];
  const head = Buffer.alloc(6 + 16 * sizes.length);
  head.writeUInt16LE(0, 0); head.writeUInt16LE(1, 2); head.writeUInt16LE(sizes.length, 4);
  let at = head.length;
  sizes.forEach((size, index) => {
    const data = pngs.get(size), entry = 6 + 16 * index;
    head.writeUInt8(size === 256 ? 0 : size, entry); head.writeUInt8(size === 256 ? 0 : size, entry + 1);
    head.writeUInt8(0, entry + 2); head.writeUInt8(0, entry + 3);
    head.writeUInt16LE(1, entry + 4); head.writeUInt16LE(32, entry + 6);
    head.writeUInt32LE(data.length, entry + 8); head.writeUInt32LE(at, entry + 12);
    at += data.length;
  });
  writeFileSync(join(assets, "icon.ico"), Buffer.concat([head, ...sizes.map(size => pngs.get(size))]));
  app.quit();
}).catch(error => { console.error(error); app.exit(1); });
