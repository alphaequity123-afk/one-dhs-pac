# Both programs on this computer, in one go: Slide Builder is installed, and then Course Builder is brought up to date.
#   Slide Builder    claude-slides.ps1, every part of it. If it fails, nothing is done to Course Builder.
#   Course Builder   Only if it is not open: claude-builder.ps1 (get, install, check, look), then a picture of its window.
#                    If it is open, it is left exactly as it is, and this says so.
# The two scripts are beside this one. What to install is written in claude-both.json, beside it too.
# -ByHand is for the person at this computer: Slide Builder stays open at the end, and Course Builder's window is not shown.
param([string] $Only = '', [switch] $ByHand)
$ErrorActionPreference = 'Stop'
$here = Split-Path -Parent $PSCommandPath
$what = Get-Content -LiteralPath (Join-Path $here 'claude-both.json') -Raw -Encoding UTF8 | ConvertFrom-Json
$run = @('-NoProfile', '-ExecutionPolicy', 'Bypass', '-File')

function Get-Courses {
  $folder = Join-Path ([Environment]::GetFolderPath('MyDocuments')) 'Course Builder'
  if (-not (Test-Path -LiteralPath $folder)) { return @() }
  return @(Get-ChildItem -LiteralPath $folder -Recurse -File | ForEach-Object { $_.FullName.Substring($folder.Length) + ' ' + (Get-FileHash -LiteralPath $_.FullName -Algorithm SHA256).Hash })
}

'################ SLIDE BUILDER'
$s = $what.slides
$list = $run + @((Join-Path $here 'claude-slides.ps1'), '-Commit', $s.commit, '-PayloadName', $s.payload, '-PayloadHash', $s.payloadHash, '-InstallHash', $s.installHash, '-UninstallHash', $s.uninstallHash, '-CourseName', $s.course, '-CourseHash', $s.courseHash)
if ($Only) { $list += @('-Only', $Only) }
if ($ByHand) { $list += '-Leave' }
& powershell.exe @list
$slides = $LASTEXITCODE
"SLIDE BUILDER: exit $slides"
if ($slides -ne 0) { 'Course Builder was not touched.'; exit $slides }
if ($Only) { exit 0 }

''
'################ COURSE BUILDER'
$c = $what.courses
$exe = Join-Path $env:LOCALAPPDATA 'Programs\Course Builder\Course Builder.exe'
if (-not (Test-Path -LiteralPath $exe)) { 'COURSE BUILDER: not installed here, so there is nothing to bring up to date.'; exit 0 }
if (Get-Process -Name 'Course Builder' -ErrorAction SilentlyContinue) { 'COURSE BUILDER: it is open, so it was left exactly as it is. Its update is still to do.'; exit 0 }
$before = Get-Courses
"files in its courses folder: $($before.Count)"
$list = $run + @((Join-Path $here 'claude-builder.ps1'), '-Step', 'all', '-Commit', $c.commit, '-PayloadName', $c.payload, '-PayloadHash', $c.payloadHash, '-InstallHash', $c.installHash, '-UninstallHash', $c.uninstallHash)
& powershell.exe @list
$courses = $LASTEXITCODE
"COURSE BUILDER: exit $courses"
$after = Get-Courses
$lost = @($before | Where-Object { $after -notcontains $_ })
"files in its courses folder: $($after.Count)   changed or gone: $($lost.Count)"
foreach ($one in $lost) { "  $one" }
if ($courses -ne 0) { exit (20 + $courses) }
if ($lost.Count -gt 0) { exit 30 }
$window = 0
if (-not $ByHand) {
  $list = $run + @((Join-Path $here 'claude-builder-window.ps1'), '-Close')
  & powershell.exe @list
  $window = $LASTEXITCODE
}
Get-ChildItem -LiteralPath $env:TEMP -Directory -Filter 'course-builder-self-check-*' -ErrorAction SilentlyContinue | ForEach-Object { try { Remove-Item -LiteralPath $_.FullName -Recurse -Force -ErrorAction Stop } catch { "could not remove $($_.Name)" } }
if ($window -ne 0) { exit (40 + $window) }
'BOTH PROGRAMS ARE DONE'
exit 0
