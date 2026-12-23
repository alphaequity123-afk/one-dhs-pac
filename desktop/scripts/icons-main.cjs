// Runs inside Electron (scripts/icons.mjs starts it): draws the icon at each size and writes icon.png and icon.ico.
const { app, BrowserWindow } = require("electron");
const { copyFileSync, mkdirSync, writeFileSync } = require("node:fs");
const { join } = require("node:path");

// scripts/icons.mjs says which program's icon to draw and where it goes. With nothing said it is Course Builder's.
const assets = process.env.ICON_INTO || join(__dirname, "../assets");
const slides = process.env.ICON_OF === "slide-builder";
const work = app.getPath("userData");
// A navy tile (#003865) with the letters CB in white, and nothing else. The letters are in the program's own typeface.
const page = `<!doctype html><html><head><meta charset="utf-8"><style>
@font-face{font-family:Tile;src:url(sans.woff2) format("woff2");font-weight:100 1000}
html,body{margin:0;overflow:hidden;background:#fff}
div{display:flex;align-items:center;justify-content:center;background:#003865;color:#fff;font-family:Tile,Arial,sans-serif;line-height:1}
</style></head><body><div id="tile">CB</div></body></html>`;
const draw = size => `(() => { const tile = document.getElementById("tile").style; tile.width = tile.height = "${size}px"; tile.fontSize = "${Math.round(size * 0.56)}px"; tile.fontWeight = "${size <= 24 ? 800 : 700}"; tile.letterSpacing = "${size <= 24 ? 0 : -size * 0.02}px"; return document.fonts.ready.then(() => new Promise(done => requestAnimationFrame(() => requestAnimationFrame(() => done(document.fonts.check("700 20px Tile")))))); })()`;

// Slide Builder: the same navy tile, and on it a white slide with a green title bar across its top. From 32 pixels up
// the slide also carries two lines of text in navy. Every edge is placed on a whole pixel at every size, so the 16
// pixel picture is as sharp as the large one: a 12 by 9 slide, its top 3 rows green.
const slidePage = `<!doctype html><html><head><meta charset="utf-8"><style>
html,body{margin:0;overflow:hidden;background:#fff}
#tile{position:relative;background:#003865}
#slide{position:absolute;background:#fff;overflow:hidden}
#bar{position:absolute;left:0;top:0;right:0;background:#78BE21}
#slide i{position:absolute;background:#003865}
</style></head><body><div id="tile"><div id="slide"><div id="bar"></div><i id="one"></i><i id="two"></i></div></div></body></html>`;
const slideShape = size => {
  const width = Math.round(size * 0.75), height = Math.round(size * 0.5625), bar = Math.max(2, Math.round(height * 0.3));
  const left = Math.round((size - width) / 2), top = Math.round((size - height) / 2), inset = Math.max(2, Math.round(width * 0.11));
  // Two lines of text under the title bar, where there is room for them and for the white around them.
  const line = Math.max(2, Math.round(height * 0.1)), room = height - bar, gap = Math.round((room - 2 * line) / 3);
  return { width, height, bar, left, top, radius: Math.max(1, Math.round(size * 0.04)), lines: size >= 32, inset, line, first: bar + gap, second: bar + 2 * gap + line };
};
const drawSlide = size => {
  const at = slideShape(size), px = value => `${value}px`;
  const set = { tile: { width: px(size), height: px(size) }, slide: { left: px(at.left), top: px(at.top), width: px(at.width), height: px(at.height), borderRadius: px(at.radius) }, bar: { height: px(at.bar) },
    one: { display: at.lines ? "block" : "none", left: px(at.inset), top: px(at.first), width: px(Math.round(at.width * 0.56)), height: px(at.line) },
    two: { display: at.lines ? "block" : "none", left: px(at.inset), top: px(at.second), width: px(Math.round(at.width * 0.36)), height: px(at.line), opacity: "0.55" } };
  return `(() => { const set = ${JSON.stringify(set)}; for (const [id, styles] of Object.entries(set)) Object.assign(document.getElementById(id).style, styles); return new Promise(done => requestAnimationFrame(() => requestAnimationFrame(() => done(true)))); })()`;
};

app.whenReady().then(async () => {
  mkdirSync(work, { recursive: true });
  copyFileSync(join(__dirname, "../../public/equity-toolkit-player/sans.woff2"), join(work, "sans.woff2"));
  writeFileSync(join(work, "tile.html"), slides ? slidePage : page);
  const window = new BrowserWindow({ width: 640, height: 640, useContentSize: true, frame: false, webPreferences: { sandbox: true } });
  await window.loadFile(join(work, "tile.html"));
  const pngs = new Map();
  for (const size of [16, 24, 32, 48, 64, 128, 256, 512]) {
    if (!await window.webContents.executeJavaScript(slides ? drawSlide(size) : draw(size))) throw new Error("The typeface did not load.");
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
