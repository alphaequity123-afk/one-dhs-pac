// How large Windows makes a window that was asked to be a certain size, and what the engine then says its size is.
// Usage: electron window-size.cjs [--force-device-scale-factor=2.25] : one line of JSON for each way of making it.
const { app, BrowserWindow, screen } = require("electron");
const { execFileSync } = require("node:child_process"), { appendFileSync, writeFileSync } = require("node:fs"), { join } = require("node:path"), { tmpdir } = require("node:os");
app.setPath("userData", join(tmpdir(), `window-size-${process.pid}`));
const ps = join(tmpdir(), `rects-${process.pid}.ps1`);
writeFileSync(ps, `param([Int64]$h)
Add-Type @"
using System; using System.Runtime.InteropServices;
public class W { public struct R { public int L, T, Ri, B; } public struct P { public int len, flags, show, a, b, c, d; public R n; }
[DllImport("user32.dll")] public static extern bool SetProcessDpiAwarenessContext(IntPtr v);
[DllImport("user32.dll")] public static extern bool GetWindowRect(IntPtr h, out R r);
[DllImport("user32.dll")] public static extern bool GetClientRect(IntPtr h, out R r);
[DllImport("user32.dll")] public static extern bool GetWindowPlacement(IntPtr h, ref P p);
[DllImport("user32.dll")] public static extern int GetDpiForWindow(IntPtr h);
[DllImport("dwmapi.dll")] public static extern int DwmGetWindowAttribute(IntPtr h, int a, out R r, int s); }
"@
[W]::SetProcessDpiAwarenessContext([IntPtr](-4)) | Out-Null
$h = [IntPtr]$h; $r = New-Object W+R; $c = New-Object W+R; $d = New-Object W+R; $p = New-Object W+P; $p.len = 44
[W]::GetWindowRect($h, [ref]$r) | Out-Null; [W]::GetClientRect($h, [ref]$c) | Out-Null; [W]::DwmGetWindowAttribute($h, 9, [ref]$d, 16) | Out-Null; [W]::GetWindowPlacement($h, [ref]$p) | Out-Null
"outer $($r.Ri-$r.L)x$($r.B-$r.T) at $($r.L),$($r.T); seen $($d.Ri-$d.L)x$($d.B-$d.T) at $($d.L),$($d.T); inside $($c.Ri)x$($c.B); placed $($p.n.Ri-$p.n.L)x$($p.n.B-$p.n.T) at $($p.n.L),$($p.n.T); dpi $([W]::GetDpiForWindow($h))"
`);
const tell = words => { console.log(words); if (process.env.OUT) appendFileSync(process.env.OUT, `${words}\n`); };
const box = b => `${b.width}x${b.height} at ${b.x},${b.y}`, wait = ms => new Promise(done => setTimeout(done, ms));
const says = own => `bounds ${box(own.getBounds())}; normal ${box(own.getNormalBounds())}; content ${box(own.getContentBounds())}`;
const win = own => { try { return execFileSync("powershell.exe", ["-NoProfile", "-ExecutionPolicy", "Bypass", "-File", ps, "-h", String(own.getNativeWindowHandle().readBigInt64LE())], { encoding: "utf8" }).trim(); } catch (error) { return `no answer: ${String(error).slice(0, 200)}`; } };
app.on("window-all-closed", () => undefined);
app.whenReady().then(async () => {
  const shown = screen.getPrimaryDisplay(); tell(`screen: scale ${shown.scaleFactor}, size ${shown.size.width}x${shown.size.height}, work area ${box(shown.workArea)}`);
  const open = async (name, options, then) => { const own = new BrowserWindow({ show: false, ...options }); const before = says(own); then?.(own); const set = says(own); await own.loadURL("data:text/html,<p>size</p>"); own.show(); await wait(700); tell(`${name}\n   asked ${JSON.stringify(options)}\n   made  ${before}\n${then ? `   set   ${set}\n` : ""}   shown ${says(own)}\n   Windows: ${win(own)}`); const kept = own.getNormalBounds(); own.destroy(); await wait(200); return kept; };
  const size = { width: 640, height: 400 };
  await open("A size alone", size);
  await open("A size and a place", { ...size, x: 40, y: 30 });
  await open("A size and a place, with a least size, as the programs do", { ...size, x: 40, y: 30, minWidth: 480, minHeight: 360 });
  await open("The same, then set once more", { ...size, x: 40, y: 30, minWidth: 480, minHeight: 360 }, own => own.setBounds({ ...size, x: 40, y: 30 }));
  let kept = { ...size, x: 40, y: 30 };
  for (let turn = 1; turn <= 4; turn++) kept = await open(`Opened again as it was kept, time ${turn}`, { ...kept, minWidth: 480, minHeight: 360 });
  app.exit(0);
});
