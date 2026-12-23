# Slide Builder on this Windows computer: everything a person's computer will go through, one after another.
param([Parameter(Mandatory = $true)] [string] $Commit)
$ErrorActionPreference = 'Stop'
$here = Split-Path -Parent $PSCommandPath
$bad = @()
function Get-Sum([string] $File) { return (Get-FileHash -LiteralPath (Join-Path $here $File) -Algorithm SHA256).Hash.ToLowerInvariant() }
function Show-Picture([string] $Name, [string] $Path) {
  if (-not (Test-Path -LiteralPath $Path)) { "no picture: $Path"; return }
  $all = [Convert]::ToBase64String([IO.File]::ReadAllBytes($Path))
  "PICTURE-BEGIN $Name"
  for ($i = 0; $i -lt $all.Length; $i += 4000) { $all.Substring($i, [Math]::Min(4000, $all.Length - $i)) }
  'PICTURE-END'
}
function Save-Screen([string] $Path) {
  Add-Type -AssemblyName System.Windows.Forms, System.Drawing
  $b = [System.Windows.Forms.Screen]::PrimaryScreen.Bounds
  $bmp = New-Object System.Drawing.Bitmap $b.Width, $b.Height
  $g = [System.Drawing.Graphics]::FromImage($bmp)
  try { $g.CopyFromScreen(0, 0, 0, 0, $bmp.Size); $bmp.Save($Path, [System.Drawing.Imaging.ImageFormat]::Png) } finally { $g.Dispose(); $bmp.Dispose() }
}
$payload = (Get-ChildItem -LiteralPath $here -Filter 'slide-builder-app-*.zip' | Select-Object -First 1).Name
$course = (Get-ChildItem -LiteralPath $here -Filter '*.slide-course.zip' | Select-Object -First 1).Name
$given = @('-Commit', $Commit, '-PayloadName', $payload, '-PayloadHash', (Get-Sum $payload), '-InstallHash', (Get-Sum 'install-slide-builder.ps1'), '-UninstallHash', (Get-Sum 'uninstall-slide-builder.ps1'), '-CourseName', $course, '-CourseHash', (Get-Sum $course))
function Start-Whole([string] $Title, [int] $Expect, [string[]] $More = @()) {
  ''
  "################ $Title"
  $list = @('-NoProfile', '-ExecutionPolicy', 'Bypass', '-File', (Join-Path $here 'claude-slides.ps1')) + $given + $More
  & powershell.exe @list
  $code = $LASTEXITCODE
  "---- exit $code, expected $Expect"
  if ($code -ne $Expect) { $script:bad += "$Title (exit $code)" }
}
"Windows: $([Environment]::OSVersion.VersionString)   PowerShell: $($PSVersionTable.PSVersion)   user: $env:USERNAME   language: $((Get-Culture).Name)"
$exe = Join-Path $env:LOCALAPPDATA 'Programs\Slide Builder\Slide Builder.exe'
$kept = Join-Path $env:LOCALAPPDATA 'Programs\Slide Builder runtime'
$docs = Join-Path ([Environment]::GetFolderPath('MyDocuments')) 'Slide Builder'

Start-Whole 'LOOK ONLY' 0 @('-Only', 'before')
"nothing was made: $(-not (Test-Path -LiteralPath $exe))"
Start-Whole 'FIRST INSTALL, WITH A DOWNLOAD OF THE RUNTIME' 0
Show-Picture 'window-first.png' (Join-Path $env:TEMP 'slide-builder-window.png')
try { $s = Join-Path $env:TEMP 'desktop.png'; Save-Screen $s; Show-Picture 'desktop.png' $s } catch { "no picture of the desktop: $($_.Exception.Message)" }

Start-Whole 'THE SAME AGAIN: AN UPDATE IN PLACE' 0
Show-Picture 'window-second.png' (Join-Path $env:TEMP 'slide-builder-window.png')

''
'################ WHILE IT IS OPEN'
Start-Process -FilePath $exe
Start-Sleep -Seconds 8
$before = @(Get-Process -Name 'Slide Builder' -ErrorAction SilentlyContinue).Count
Start-Whole 'IT IS OPEN, SO NOTHING MAY CHANGE' 2
$after = @(Get-Process -Name 'Slide Builder' -ErrorAction SilentlyContinue).Count
"its processes before: $before   after: $after"
if ($before -eq 0 -or $after -eq 0) { $bad += 'the open program was not left open' }
Get-Process -Name 'Slide Builder' -ErrorAction SilentlyContinue | Where-Object { $_.MainWindowHandle -ne [IntPtr]::Zero } | ForEach-Object { $_.CloseMainWindow() | Out-Null }
for ($i = 0; $i -lt 40; $i++) { Start-Sleep -Milliseconds 500; if (-not (Get-Process -Name 'Slide Builder' -ErrorAction SilentlyContinue)) { break } }
"closed the ordinary way: $(-not (Get-Process -Name 'Slide Builder' -ErrorAction SilentlyContinue))"

''
'################ REMOVE IT'
$aside = Join-Path $env:TEMP 'runtime-aside'
New-Item -ItemType Directory -Force -Path $aside | Out-Null
Copy-Item -Path (Join-Path $kept '*.zip') -Destination $aside
$coursesBefore = @(Get-ChildItem -LiteralPath $docs -Recurse -File).Count
& powershell.exe -NoProfile -ExecutionPolicy Bypass -File (Join-Path $here 'uninstall-slide-builder.ps1')
"---- exit $LASTEXITCODE"
if ($LASTEXITCODE -ne 0) { $bad += 'the removal' }
$coursesAfter = @(Get-ChildItem -LiteralPath $docs -Recurse -File).Count
"program there: $(Test-Path -LiteralPath $exe)   kept runtime there: $(Test-Path -LiteralPath $kept)   files in the courses folder: $coursesBefore before, $coursesAfter after"
foreach ($where in @('DesktopDirectory', 'Programs')) { "shortcut left in $where : $(Test-Path -LiteralPath (Join-Path ([Environment]::GetFolderPath($where)) 'Slide Builder.lnk'))" }
if ((Test-Path -LiteralPath $exe) -or ($coursesBefore -ne $coursesAfter) -or ($coursesBefore -eq 0)) { $bad += 'what the removal left' }

''
'################ ON A COMPUTER THAT ALREADY HAS COURSE BUILDER''S RUNTIME'
$theirs = Join-Path $env:LOCALAPPDATA 'Programs\Course Builder runtime'
New-Item -ItemType Directory -Force -Path $theirs | Out-Null
Copy-Item -Path (Join-Path $aside '*.zip') -Destination $theirs
$sum = (Get-ChildItem -LiteralPath $theirs -File | Get-FileHash -Algorithm SHA256).Hash
# The courses of the copy that was removed are still in Documents. On a computer where Slide Builder was never
# installed that stops the script, so they are moved aside first: here, that is this trial's own folder.
Move-Item -LiteralPath $docs -Destination (Join-Path $env:TEMP 'courses-aside')
Remove-Item -LiteralPath (Join-Path $env:LOCALAPPDATA 'Slide Builder delivery') -Recurse -Force
Remove-Item -LiteralPath (Join-Path $env:APPDATA 'Slide Builder') -Recurse -Force -ErrorAction SilentlyContinue
Start-Whole 'INSTALL WITH THE RUNTIME COPIED FROM COURSE BUILDER''S' 0
"Course Builder's runtime is as it was: $((Get-ChildItem -LiteralPath $theirs -File | Get-FileHash -Algorithm SHA256).Hash -eq $sum)"
''
if ($bad.Count -gt 0) { "NOT RIGHT: $($bad -join '; ')"; exit 1 }
'EVERYTHING WENT AS EXPECTED'
exit 0
