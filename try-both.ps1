# Both programs on a Windows computer where the earlier Course Builder is in use, with courses in it: the same scripts,
# from the same delivery, that a person's computer will be given. claude-both.json beside this says what they install.
$ErrorActionPreference = 'Stop'
$here = Split-Path -Parent $PSCommandPath
$bad = @()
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
$both = Get-Content -LiteralPath (Join-Path $here 'claude-both.json') -Raw -Encoding UTF8 | ConvertFrom-Json
$docs = [Environment]::GetFolderPath('MyDocuments')
$courses = Join-Path $docs 'Course Builder'
$courseExe = Join-Path $env:LOCALAPPDATA 'Programs\Course Builder\Course Builder.exe'
$slideExe = Join-Path $env:LOCALAPPDATA 'Programs\Slide Builder\Slide Builder.exe'
$courseMarker = Join-Path $env:LOCALAPPDATA 'Programs\Course Builder\course-builder-install.json'
$slideMarker = Join-Path $env:LOCALAPPDATA 'Programs\Slide Builder\slide-builder-install.json'
function Get-Prints { return (@(Get-ChildItem -LiteralPath $courses -Recurse -File | Sort-Object FullName | ForEach-Object { $_.FullName.Substring($courses.Length) + ' ' + (Get-FileHash -LiteralPath $_.FullName -Algorithm SHA256).Hash }) -join "`n") }
function Read-Whole([string] $Path) { if (Test-Path -LiteralPath $Path) { return (Get-Content -LiteralPath $Path -Raw) } else { return 'not there' } }
function Test-Right([string] $What, [bool] $Is) { "$(if ($Is) { 'right' } else { 'NOT RIGHT' })   $What"; if (-not $Is) { $script:bad += $What } }
function Start-Part([string] $Title, [string] $File, [string[]] $More, [int] $Expect) {
  ''
  "################ $Title"
  $list = @('-NoProfile', '-ExecutionPolicy', 'Bypass', '-File', (Join-Path $here $File)) + $More
  & powershell.exe @list
  $code = $LASTEXITCODE
  "---- exit $code, expected $Expect"
  if ($code -ne $Expect) { $script:bad += "$Title (exit $code)" }
}
# Every file of the program that was sent, compared with the one that is installed.
function Test-Sent([string] $Name, [string] $Short, [string] $Hash) {
  $zip = Join-Path $env:LOCALAPPDATA ($Name + ' delivery\' + $Short + '-app-0.1.0.zip')
  $folder = Join-Path $env:LOCALAPPDATA ('Programs\' + $Name + '\resources\app')
  $wrong = @()
  $count = 0
  if ((Get-FileHash -LiteralPath $zip -Algorithm SHA256).Hash -ne $Hash) { $wrong += 'the file that was sent' }
  Add-Type -AssemblyName System.IO.Compression.FileSystem
  $sha = [Security.Cryptography.SHA256]::Create()
  $open = [IO.Compression.ZipFile]::OpenRead($zip)
  try {
    foreach ($entry in $open.Entries) {
      if ($entry.FullName.EndsWith('/')) { continue }
      $count++
      $to = Join-Path $folder ($entry.FullName.Replace('/', '\'))
      if (-not (Test-Path -LiteralPath $to)) { $wrong += ($entry.FullName + ' (not there)'); continue }
      $stream = $entry.Open()
      try { $sent = [BitConverter]::ToString($sha.ComputeHash($stream)).Replace('-', '') } finally { $stream.Dispose() }
      if ((Get-FileHash -LiteralPath $to -Algorithm SHA256).Hash -ne $sent) { $wrong += $entry.FullName }
    }
  } finally { $open.Dispose() }
  Test-Right "$Name is the one that was sent: $count files compared, $($wrong.Count) not the same $($wrong -join ', ')" (($count -gt 5) -and ($wrong.Count -eq 0))
}
function Close-Program([string] $Name) {
  Get-Process -Name $Name -ErrorAction SilentlyContinue | Where-Object { $_.MainWindowHandle -ne [IntPtr]::Zero } | ForEach-Object { $_.CloseMainWindow() | Out-Null }
  for ($i = 0; $i -lt 40; $i++) { Start-Sleep -Milliseconds 500; if (-not (Get-Process -Name $Name -ErrorAction SilentlyContinue)) { break } }
  Test-Right "$Name closed the ordinary way" (-not (Get-Process -Name $Name -ErrorAction SilentlyContinue))
}

Start-Part 'THE EARLIER COURSE BUILDER IS INSTALLED' 'claude-builder.ps1' @('-Step', 'all', '-Commit', '773302552f5c9cb5ec5e9cde5d071a11464314ec', '-PayloadName', 'course-builder-app-0.1.0.zip', '-PayloadHash', '00b5b82d2f04f27f279cccbabb894854238f1fed4982b7652c83ab5e084fd10e', '-InstallHash', '68c76cef53bc86bb2a50cfce6a7e551c022256f0daad08f053f04340ce7a0407', '-UninstallHash', 'e33ee85b382ff905098618a554c15c4ecc7b493720bd04e714e8db49c9392f70') 0
Expand-Archive -LiteralPath (Join-Path $here 'earlier-courses.zip') -DestinationPath $docs -Force
Start-Part 'IT IS USED: IT OPENS WITH ITS COURSES' 'claude-builder-window.ps1' @('-Close') 0
Show-Picture 'both-1-earlier-course-builder.png' (Join-Path $env:TEMP 'course-builder-window.png')
$prints = Get-Prints
$earlier = Read-Whole $courseMarker
"files in the courses folder: $(@($prints -split "`n").Count)"

Start-Part 'LOOK ONLY' 'claude-both.ps1' @('-Only', 'before') 0
Test-Right 'looking installed nothing' (-not (Test-Path -LiteralPath $slideExe))
Test-Right 'looking left Course Builder as it was' ((Read-Whole $courseMarker) -eq $earlier)

Start-Part 'BOTH PROGRAMS' 'claude-both.ps1' @() 0
Show-Picture 'both-2-slide-builder.png' (Join-Path $env:TEMP 'slide-builder-window.png')
Show-Picture 'both-3-course-builder.png' (Join-Path $env:TEMP 'course-builder-window.png')
Test-Sent 'Slide Builder' 'slide-builder' $both.slides.payloadHash
Test-Sent 'Course Builder' 'course-builder' $both.courses.payloadHash
Test-Right 'every course file is as it was' ((Get-Prints) -eq $prints)
foreach ($where in @('DesktopDirectory', 'Programs')) { foreach ($one in @('Course Builder', 'Slide Builder')) { Test-Right "$one has its icon in $where" (Test-Path -LiteralPath (Join-Path ([Environment]::GetFolderPath($where)) ($one + '.lnk'))) } }
try { $s = Join-Path $env:TEMP 'desktop-both.png'; Save-Screen $s; Show-Picture 'both-4-desktop.png' $s } catch { "no picture of the desktop: $($_.Exception.Message)" }

''
'################ WITH COURSE BUILDER OPEN'
$now = Read-Whole $courseMarker
Start-Process -FilePath $courseExe
Start-Sleep -Seconds 8
$open = @(Get-Process -Name 'Course Builder' -ErrorAction SilentlyContinue).Count
Start-Part 'COURSE BUILDER IS OPEN, SO IT IS LEFT AS IT IS' 'claude-both.ps1' @() 0
$still = @(Get-Process -Name 'Course Builder' -ErrorAction SilentlyContinue).Count
Test-Right "Course Builder was left open ($open processes before, $still after)" (($open -gt 0) -and ($still -gt 0))
Test-Right 'and as it was' ((Read-Whole $courseMarker) -eq $now)
Close-Program 'Course Builder'

''
'################ WITH SLIDE BUILDER OPEN'
$was = Read-Whole $slideMarker
Start-Process -FilePath $slideExe
Start-Sleep -Seconds 8
Start-Part 'SLIDE BUILDER IS OPEN, SO NOTHING CHANGES' 'claude-both.ps1' @() 2
Test-Right 'Slide Builder was left open' (@(Get-Process -Name 'Slide Builder' -ErrorAction SilentlyContinue).Count -gt 0)
Test-Right 'and as it was' ((Read-Whole $slideMarker) -eq $was)
Test-Right 'and Course Builder too' ((Read-Whole $courseMarker) -eq $now)
Close-Program 'Slide Builder'
Test-Right 'every course file is still as it was' ((Get-Prints) -eq $prints)

''
if ($bad.Count -gt 0) { "NOT RIGHT: $($bad -join '; ')"; exit 1 }
'EVERYTHING WENT AS EXPECTED'
exit 0
