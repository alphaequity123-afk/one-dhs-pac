# Starts the installed Course Builder the ordinary way, waits for its window, takes a picture of that window only,
# says what it found, and with -Close closes the window again the ordinary way.
param([switch] $Close, [int] $WaitSeconds = 25)
$ErrorActionPreference = 'Stop'
$exe = Join-Path $env:LOCALAPPDATA 'Programs\Course Builder\Course Builder.exe'
$png = Join-Path $env:TEMP 'course-builder-window.png'
if (-not (Test-Path -LiteralPath $exe)) { "STOPPED: not installed: $exe"; exit 2 }
if (Test-Path -LiteralPath $png) { Remove-Item -LiteralPath $png -Force }
Add-Type -AssemblyName System.Drawing
Add-Type @'
using System;
using System.Runtime.InteropServices;
public static class CbWin {
  [StructLayout(LayoutKind.Sequential)] public struct RECT { public int Left, Top, Right, Bottom; }
  [DllImport("user32.dll")] public static extern bool GetWindowRect(IntPtr h, out RECT r);
  [DllImport("user32.dll")] public static extern bool PrintWindow(IntPtr h, IntPtr dc, uint flags);
  [DllImport("user32.dll")] public static extern bool IsWindowVisible(IntPtr h);
  [DllImport("user32.dll")] public static extern bool SetProcessDPIAware();
}
'@
[CbWin]::SetProcessDPIAware() | Out-Null

$before = Get-Process -Name 'Course Builder' -ErrorAction SilentlyContinue
"running before start: $([bool] $before)"
if ($before) { 'SKIPPED: Course Builder is already open, so it was left alone. Nothing was started or closed.'; exit 0 }
$began = Get-Date
Start-Process -FilePath $exe
$win = $null
for ($i = 0; $i -lt ($WaitSeconds * 2); $i++) {
  Start-Sleep -Milliseconds 500
  $win = Get-Process -Name 'Course Builder' -ErrorAction SilentlyContinue | Where-Object { $_.MainWindowHandle -ne [IntPtr]::Zero } | Select-Object -First 1
  if ($win) { break }
}
if (-not $win) {
  "NO WINDOW after $WaitSeconds seconds. Course Builder processes: $((Get-Process -Name 'Course Builder' -ErrorAction SilentlyContinue | Measure-Object).Count)"
  exit 7
}
"window appeared after $([math]::Round(((Get-Date) - $began).TotalSeconds, 1)) seconds"
Start-Sleep -Seconds 5
$win.Refresh()
"title: $($win.MainWindowTitle)"
$r = New-Object 'CbWin+RECT'
[CbWin]::GetWindowRect($win.MainWindowHandle, [ref] $r) | Out-Null
$w = $r.Right - $r.Left
$h = $r.Bottom - $r.Top
"window: $w by $h at $($r.Left),$($r.Top)   visible: $([CbWin]::IsWindowVisible($win.MainWindowHandle))"
if ($w -gt 0 -and $h -gt 0) {
  $bmp = New-Object System.Drawing.Bitmap $w, $h
  $g = [System.Drawing.Graphics]::FromImage($bmp)
  $dc = $g.GetHdc()
  $drawn = [CbWin]::PrintWindow($win.MainWindowHandle, $dc, 2)
  $g.ReleaseHdc($dc)
  $g.Dispose()
  $out = $bmp
  if ($w -gt 1600) {
    $nh = [int] ($h * 1600 / $w)
    $out = New-Object System.Drawing.Bitmap 1600, $nh
    $g2 = [System.Drawing.Graphics]::FromImage($out)
    $g2.InterpolationMode = [System.Drawing.Drawing2D.InterpolationMode]::HighQualityBicubic
    $g2.DrawImage($bmp, 0, 0, 1600, $nh)
    $g2.Dispose()
  }
  $out.Save($png, [System.Drawing.Imaging.ImageFormat]::Png)
  "picture: $png   drawn: $drawn   $((Get-Item -LiteralPath $png).Length) bytes"
  $bmp.Dispose()
}
"Course Builder processes: $((Get-Process -Name 'Course Builder' -ErrorAction SilentlyContinue | Measure-Object).Count)"
$docs = [Environment]::GetFolderPath('MyDocuments')
$courses = Join-Path $docs 'Course Builder'
"courses folder there: $(Test-Path -LiteralPath $courses)  ($courses)"
if (Test-Path -LiteralPath $courses) { Get-ChildItem -LiteralPath $courses -Force | ForEach-Object { "   $($_.Mode)  $($_.Name)" } }
$data = Join-Path $env:APPDATA 'Course Builder'
"own data folder there: $(Test-Path -LiteralPath $data)  ($data)"
if (Test-Path -LiteralPath $data) { Get-ChildItem -LiteralPath $data -Force | Select-Object -First 30 | ForEach-Object { "   $($_.Mode)  $($_.Name)" } }

if ($Close) {
  $win.CloseMainWindow() | Out-Null
  $gone = $false
  for ($i = 0; $i -lt 50; $i++) {
    Start-Sleep -Milliseconds 500
    if (-not (Get-Process -Name 'Course Builder' -ErrorAction SilentlyContinue)) { $gone = $true; break }
  }
  "closed the ordinary way and every process ended: $gone"
}
exit 0
