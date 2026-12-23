# Slide Builder on this computer, start to finish. Each part says what it did. The first part that fails stops the rest.
#   1 before    Looks first, and changes nothing. Stops if Slide Builder is open, or if anything of that name here is not ours.
#   2 get       Downloads the delivery files, and the course file, from the project's GitHub and checks every one.
#   3 install   Runs the delivery's own installer on the checked files.
#   4 check     Runs the installed copy's own check of itself in a throwaway folder, and prints what it says.
#   5 course    Adds the course file to the list of courses, once.
#   6 window    Opens Slide Builder the ordinary way, takes a picture of that window only, and closes it the ordinary way.
#   7 after     Says what is there now, and removes the throwaway folders this script made.
# -Only before  does the first part and nothing else.
# -Leave        leaves Slide Builder open at the end, for the person at this computer.
param(
  [string] $Commit = '',
  [string] $PayloadName = '',
  [string] $PayloadHash = '',
  [string] $InstallHash = '',
  [string] $UninstallHash = '',
  [string] $CourseName = '',
  [string] $CourseHash = '',
  [string] $Only = '',
  [switch] $Leave
)
$ErrorActionPreference = 'Stop'
$name = 'Slide Builder'
$delivery = Join-Path $env:LOCALAPPDATA 'Slide Builder delivery'
$installTo = Join-Path $env:LOCALAPPDATA 'Programs\Slide Builder'
$exe = Join-Path $installTo 'Slide Builder.exe'
$marker = Join-Path $installTo 'slide-builder-install.json'
$data = Join-Path $env:APPDATA $name
$desk = [Environment]::GetFolderPath('DesktopDirectory')
$menu = [Environment]::GetFolderPath('Programs')
$docs = [Environment]::GetFolderPath('MyDocuments')
$courses = Join-Path $docs $name
$added = Join-Path $delivery 'course-added.txt'
$png = Join-Path $env:TEMP 'slide-builder-window.png'
$mine = @()

function Get-Sum([string] $Path) { return (Get-FileHash -LiteralPath $Path -Algorithm SHA256).Hash.ToLowerInvariant() }
function Test-Open { return [bool] (Get-Process -Name $name -ErrorAction SilentlyContinue) }
function Get-Target([string] $Link) { return (New-Object -ComObject WScript.Shell).CreateShortcut($Link).TargetPath }
function Get-Inside([string] $Folder) {
  if (-not (Test-Path -LiteralPath $Folder)) { return 'not there' }
  $inside = @(Get-ChildItem -LiteralPath $Folder -Force | Select-Object -First 12 | ForEach-Object { $_.Name })
  if ($inside.Count -eq 0) { return 'there, and empty' }
  return 'there, holding: ' + ($inside -join ', ')
}

# ---- 1 before -------------------------------------------------------------------------------------------------------
'=== 1 before'
$stop = @()
if (Test-Open) { $stop += 'Slide Builder is open. It was left as it is.' }
"install folder: $(Get-Inside $installTo)"
if ((Test-Path -LiteralPath $installTo) -and -not (Test-Path -LiteralPath $marker)) { $stop += "the folder $installTo is there and is not a copy this installer made." }
foreach ($place in @($desk, $menu)) {
  $link = Join-Path $place ($name + '.lnk')
  if (Test-Path -LiteralPath $link) {
    $to = Get-Target $link
    "shortcut there: $link   opens: $to"
    if ($to -ne $exe) { $stop += "the shortcut $link opens something else: $to" }
  } else { "no shortcut of that name in $place" }
}
"courses folder: $courses   $(Get-Inside $courses)"
if ((Test-Path -LiteralPath $courses) -and -not (Test-Path -LiteralPath $marker)) {
  $strange = @(Get-ChildItem -LiteralPath $courses -Force | Where-Object { $_.Name -ne 'desktop.ini' })
  if ($strange.Count -gt 0) { $stop += "the folder $courses already holds something, and Slide Builder was never installed here." }
}
"own data folder: $data   $(Get-Inside $data)"
"Course Builder: installed $(Test-Path -LiteralPath (Join-Path $env:LOCALAPPDATA 'Programs\Course Builder\Course Builder.exe'))   open $([bool] (Get-Process -Name 'Course Builder' -ErrorAction SilentlyContinue))"
Add-Type -AssemblyName System.Windows.Forms, System.Drawing
Add-Type @'
using System;
using System.Runtime.InteropServices;
public static class SbWin {
  [StructLayout(LayoutKind.Sequential)] public struct RECT { public int Left, Top, Right, Bottom; }
  [DllImport("user32.dll")] public static extern bool GetWindowRect(IntPtr h, out RECT r);
  [DllImport("user32.dll")] public static extern bool PrintWindow(IntPtr h, IntPtr dc, uint flags);
  [DllImport("user32.dll")] public static extern bool IsWindowVisible(IntPtr h);
  [DllImport("user32.dll")] public static extern bool SetProcessDPIAware();
  [DllImport("user32.dll")] public static extern uint GetDpiForSystem();
}
'@
[SbWin]::SetProcessDPIAware() | Out-Null
$screen = [System.Windows.Forms.Screen]::PrimaryScreen
"screen: $($screen.Bounds.Width) by $($screen.Bounds.Height), room for windows $($screen.WorkingArea.Width) by $($screen.WorkingArea.Height), scale $([int] ([SbWin]::GetDpiForSystem() / 0.96)) percent"
"free on this disk: $([math]::Round((Get-PSDrive -Name $env:SystemDrive.Substring(0, 1)).Free / 1GB, 1)) GB"
if ($stop.Count -gt 0) { 'STOPPED, and nothing was changed:'; foreach ($why in $stop) { "  $why" }; exit 2 }
'Nothing here stands in the way.'
if ($Only -eq 'before') { exit 0 }

# ---- 2 get ----------------------------------------------------------------------------------------------------------
'=== 2 get'
if (-not $Commit -or -not $PayloadName -or -not $PayloadHash -or -not $InstallHash -or -not $UninstallHash) { 'STOPPED: Commit, PayloadName and the three hashes are needed.'; exit 2 }
if ($CourseName -and -not $CourseHash) { 'STOPPED: the course file came with no hash.'; exit 2 }
$base = 'https://raw.githubusercontent.com/alphaequity123-afk/one-dhs-pac/' + $Commit + '/'
if (-not (Test-Path -LiteralPath $delivery)) { New-Item -ItemType Directory -Path $delivery | Out-Null }
$curl = Join-Path $env:SystemRoot 'System32\curl.exe'
$want = [ordered] @{}
$want[$PayloadName] = $PayloadHash
$want['install-slide-builder.ps1'] = $InstallHash
$want['uninstall-slide-builder.ps1'] = $UninstallHash
if ($CourseName) { $want[$CourseName] = $CourseHash }
$wrong = 0
foreach ($file in (@($want.Keys) + @(($PayloadName + '.sha256'), 'INSTALL.txt'))) {
  $to = Join-Path $delivery $file
  if ($want.Contains($file) -and (Test-Path -LiteralPath $to) -and ((Get-Sum $to) -eq $want[$file].ToLowerInvariant())) { "have already  $file"; continue }
  & $curl --fail --location --proto '=https' --tlsv1.2 --retry 3 --retry-delay 2 --connect-timeout 30 --silent --show-error --output $to ($base + $file)
  if ($LASTEXITCODE -ne 0) { "DOWNLOAD FAILED: $file, curl exit $LASTEXITCODE. Nothing was installed."; exit 3 }
  $said = 'got'
  if ($want.Contains($file)) { if ((Get-Sum $to) -eq $want[$file].ToLowerInvariant()) { $said = 'got, checked' } else { $said = 'NOT THE FILE THAT WAS SENT'; $wrong++ } }
  "$said  $file  $((Get-Item -LiteralPath $to).Length) bytes"
}
if ($wrong -gt 0) { 'STOPPED: a file is not the one that was sent. Nothing was installed.'; exit 4 }

# ---- 3 install ------------------------------------------------------------------------------------------------------
'=== 3 install'
$began = Get-Date
& powershell.exe -NoProfile -ExecutionPolicy Bypass -File (Join-Path $delivery 'install-slide-builder.ps1') -Payload (Join-Path $delivery $PayloadName) -PayloadSha256 $PayloadHash
$code = $LASTEXITCODE
"installer exit code: $code   took $([int] ((Get-Date) - $began).TotalSeconds) seconds"
if ($code -ne 0) { exit $code }

# ---- 4 check --------------------------------------------------------------------------------------------------------
'=== 4 check'
$folder = Join-Path $env:TEMP ('slide-builder-self-check-' + [Guid]::NewGuid().ToString('N').Substring(0, 8))
New-Item -ItemType Directory -Path $folder | Out-Null
$mine += $folder
$began = Get-Date
$p = Start-Process -FilePath $exe -ArgumentList @('--self-check', ([char] 34 + $folder + [char] 34)) -PassThru
$null = $p.Handle
if (-not $p.WaitForExit(240000)) { 'THE CHECK DID NOT FINISH in four minutes. Its process was stopped.'; try { $p.Kill() } catch {}; exit 6 }
"self-check exit code: $($p.ExitCode)   took $([int] ((Get-Date) - $began).TotalSeconds) seconds"
$report = Join-Path $folder 'self-check.json'
if (Test-Path -LiteralPath $report) {
  $read = Get-Content -LiteralPath $report -Raw -Encoding UTF8 | ConvertFrom-Json
  foreach ($s in $read.steps) { "  $($s.result)  $($s.step)$(if ($s.result -ne 'pass') { '   ' + $s.reason })" }
} else { 'no self-check.json was written' }
if ($p.ExitCode -ne 0) { "The throwaway folder was kept: $folder"; exit 7 }

# ---- 5 course -------------------------------------------------------------------------------------------------------
'=== 5 course'
if (-not $CourseName) { 'no course file was sent' }
elseif ((Test-Path -LiteralPath $added) -and ((Get-Content -LiteralPath $added -Raw).Trim() -eq $CourseHash.ToLowerInvariant())) { 'this course file was added before, so it was not added again' }
else {
  $result = Join-Path $env:TEMP ('slide-builder-add-' + [Guid]::NewGuid().ToString('N').Substring(0, 8))
  New-Item -ItemType Directory -Path $result | Out-Null
  $mine += $result
  $began = Get-Date
  $p = Start-Process -FilePath $exe -ArgumentList @('--add-course-file', ([char] 34 + (Join-Path $delivery $CourseName) + [char] 34), ([char] 34 + $result + [char] 34)) -PassThru
  $null = $p.Handle
  if (-not $p.WaitForExit(180000)) { 'ADDING THE COURSE DID NOT FINISH in three minutes. Its process was stopped.'; try { $p.Kill() } catch {}; exit 8 }
  "add exit code: $($p.ExitCode)   took $([math]::Round(((Get-Date) - $began).TotalSeconds, 1)) seconds"
  $said = Join-Path $result 'add-course-file.json'
  if (Test-Path -LiteralPath $said) { Get-Content -LiteralPath $said -Raw -Encoding UTF8 }
  if ($p.ExitCode -ne 0) { exit 9 }
  Set-Content -LiteralPath $added -Value $CourseHash.ToLowerInvariant() -Encoding ASCII
}

# ---- 6 window -------------------------------------------------------------------------------------------------------
'=== 6 window'
if (Test-Open) { 'Slide Builder is open already, so it was left alone and no picture was taken.' }
else {
  if (Test-Path -LiteralPath $png) { Remove-Item -LiteralPath $png -Force }
  $began = Get-Date
  Start-Process -FilePath (Join-Path $desk ($name + '.lnk'))
  $win = $null
  for ($i = 0; $i -lt 60; $i++) {
    Start-Sleep -Milliseconds 500
    $win = Get-Process -Name $name -ErrorAction SilentlyContinue | Where-Object { $_.MainWindowHandle -ne [IntPtr]::Zero } | Select-Object -First 1
    if ($win) { break }
  }
  if (-not $win) { 'NO WINDOW after 30 seconds.'; exit 10 }
  "opened from the desktop icon; its window appeared after $([math]::Round(((Get-Date) - $began).TotalSeconds, 1)) seconds"
  Start-Sleep -Seconds 6
  $win.Refresh()
  "title: $($win.MainWindowTitle)"
  $r = New-Object 'SbWin+RECT'
  [SbWin]::GetWindowRect($win.MainWindowHandle, [ref] $r) | Out-Null
  $w = $r.Right - $r.Left
  $h = $r.Bottom - $r.Top
  "window: $w by $h at $($r.Left),$($r.Top)   visible: $([SbWin]::IsWindowVisible($win.MainWindowHandle))"
  if ($w -gt 0 -and $h -gt 0) {
    $bmp = New-Object System.Drawing.Bitmap $w, $h
    $g = [System.Drawing.Graphics]::FromImage($bmp)
    $dc = $g.GetHdc()
    $drawn = [SbWin]::PrintWindow($win.MainWindowHandle, $dc, 2)
    $g.ReleaseHdc($dc)
    $g.Dispose()
    $out = $bmp
    if ($w -gt 1800) {
      $nh = [int] ($h * 1800 / $w)
      $out = New-Object System.Drawing.Bitmap 1800, $nh
      $g2 = [System.Drawing.Graphics]::FromImage($out)
      $g2.InterpolationMode = [System.Drawing.Drawing2D.InterpolationMode]::HighQualityBicubic
      $g2.DrawImage($bmp, 0, 0, 1800, $nh)
      $g2.Dispose()
    }
    $out.Save($png, [System.Drawing.Imaging.ImageFormat]::Png)
    "picture: $png   drawn: $drawn   $((Get-Item -LiteralPath $png).Length) bytes"
    $out.Dispose()
    $bmp.Dispose()
  }
  if ($Leave) { 'left open' }
  else {
    $win.CloseMainWindow() | Out-Null
    $gone = $false
    for ($i = 0; $i -lt 50; $i++) { Start-Sleep -Milliseconds 500; if (-not (Test-Open)) { $gone = $true; break } }
    "closed the ordinary way, and every process ended: $gone"
  }
}

# ---- 7 after --------------------------------------------------------------------------------------------------------
'=== 7 after'
Get-Content -LiteralPath $marker -Raw
"installed size: $([math]::Round((Get-ChildItem -LiteralPath $installTo -Recurse -File | Measure-Object -Property Length -Sum).Sum / 1MB, 1)) MB"
foreach ($place in @($desk, $menu)) { $link = Join-Path $place ($name + '.lnk'); if (Test-Path -LiteralPath $link) { "shortcut: $link   opens: $(Get-Target $link)" } else { "NO SHORTCUT: $link" } }
"courses folder: $courses   $(Get-Inside $courses)"
"course folders: $(Get-Inside (Join-Path $courses 'Slide courses'))"
$removed = 0
foreach ($made in $mine) { try { Remove-Item -LiteralPath $made -Recurse -Force; $removed++ } catch { "could not remove $made" } }
"throwaway folders removed: $removed of $($mine.Count)"
"Course Builder's program file still there: $(Test-Path -LiteralPath (Join-Path $env:LOCALAPPDATA 'Programs\Course Builder\Course Builder.exe'))"
'DONE'
exit 0
