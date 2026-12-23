# The one line a person can paste, on a Windows computer where the earlier Course Builder is in use, with courses in it.
# line.txt beside this holds exactly that line. claude-both.json beside it says what it should have installed.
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
$line = (Get-Content -LiteralPath (Join-Path $here 'line.txt') -Raw).Trim()
$docs = [Environment]::GetFolderPath('MyDocuments')
$courses = Join-Path $docs 'Course Builder'
$courseExe = Join-Path $env:LOCALAPPDATA 'Programs\Course Builder\Course Builder.exe'
$courseMarker = Join-Path $env:LOCALAPPDATA 'Programs\Course Builder\course-builder-install.json'
$slideMarker = Join-Path $env:LOCALAPPDATA 'Programs\Slide Builder\slide-builder-install.json'
function Get-Prints { return (@(Get-ChildItem -LiteralPath $courses -Recurse -File | Sort-Object FullName | ForEach-Object { $_.FullName.Substring($courses.Length) + ' ' + (Get-FileHash -LiteralPath $_.FullName -Algorithm SHA256).Hash }) -join "`n") }
function Read-Whole([string] $Path) { if (Test-Path -LiteralPath $Path) { return (Get-Content -LiteralPath $Path -Raw) } else { return 'not there' } }
function Test-Right([string] $What, [bool] $Is) { "$(if ($Is) { 'right' } else { 'NOT RIGHT' })   $What"; if (-not $Is) { $script:bad += $What } }
function Test-Window([string] $Name) { return [bool] (Get-Process -Name $Name -ErrorAction SilentlyContinue | Where-Object { $_.MainWindowHandle -ne [IntPtr]::Zero }) }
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
# The line, typed into each kind of window a person's computer may open: Windows PowerShell as Windows sets it up (scripts
# from files are not allowed in it), the Command Prompt, and PowerShell 7.
# For the last two the line is put in a file first: handing it over directly puts an invisible mark before its first word.
function Invoke-Line([string] $Title, [string] $Window) {
  $script:said = @()
  Write-Host ''; Write-Host "################ $Title, in $Window"; Write-Host "> $line"
  $began = Get-Date
  if ($Window -eq 'Windows PowerShell') { $line | & powershell.exe -NoProfile -ExecutionPolicy Restricted -Command - | ForEach-Object { $script:said += $_; Write-Host "    $_" } }
  elseif ($Window -eq 'PowerShell 7') { $typed = Join-Path $env:TEMP 'typed.ps1'; Set-Content -LiteralPath $typed -Value $line -Encoding ASCII; & pwsh.exe -NoProfile -File $typed | ForEach-Object { $script:said += $_; Write-Host "    $_" } }
  else { $typed = Join-Path $env:TEMP 'typed.cmd'; Set-Content -LiteralPath $typed -Value ('@' + $line) -Encoding ASCII; & cmd.exe /d /c $typed | ForEach-Object { $script:said += $_; Write-Host "    $_" } }
  Write-Host "---- $([int] ((Get-Date) - $began).TotalSeconds) seconds"
  $script:said = $script:said -join "`n"
}

& powershell.exe -NoProfile -ExecutionPolicy Bypass -File (Join-Path $here 'claude-builder.ps1') -Step all -Commit 773302552f5c9cb5ec5e9cde5d071a11464314ec -PayloadName course-builder-app-0.1.0.zip -PayloadHash 00b5b82d2f04f27f279cccbabb894854238f1fed4982b7652c83ab5e084fd10e -InstallHash 68c76cef53bc86bb2a50cfce6a7e551c022256f0daad08f053f04340ce7a0407 -UninstallHash e33ee85b382ff905098618a554c15c4ecc7b493720bd04e714e8db49c9392f70 | Select-Object -Last 12
Test-Right 'the earlier Course Builder is there' ($LASTEXITCODE -eq 0)
Expand-Archive -LiteralPath (Join-Path $here 'earlier-courses.zip') -DestinationPath $docs -Force
$prints = Get-Prints

Invoke-Line 'THE LINE, THE FIRST TIME' 'Windows PowerShell'
Test-Right 'it says Slide Builder is there' ($said -like '*Done. Slide Builder is open now*')
Test-Right 'it says Course Builder is up to date' ($said -like '*Course Builder is up to date too*')
Test-Sent 'Slide Builder' 'slide-builder' $both.slides.payloadHash
Test-Sent 'Course Builder' 'course-builder' $both.courses.payloadHash
Test-Right 'every course file is as it was' ((Get-Prints) -eq $prints)
Test-Right 'Slide Builder is open' (Test-Window 'Slide Builder')
Test-Right 'Course Builder is not' (-not (Test-Window 'Course Builder'))
foreach ($where in @('DesktopDirectory', 'Programs')) { foreach ($one in @('Course Builder', 'Slide Builder')) { Test-Right "$one has its icon in $where" (Test-Path -LiteralPath (Join-Path ([Environment]::GetFolderPath($where)) ($one + '.lnk'))) } }
Test-Right 'nothing of its own is left but its notes' (@(Get-ChildItem -LiteralPath $env:TEMP -Directory | Where-Object { $_.Name -like 'slide-builder-*' -or $_.Name -like 'course-builder-self-check-*' }).Count -eq 0)
try { $s = Join-Path $env:TEMP 'desktop-line.png'; Save-Screen $s; Show-Picture 'line-1-desktop.png' $s } catch { "no picture of the desktop: $($_.Exception.Message)" }
Show-Picture 'line-2-slide-builder.png' (Join-Path $env:TEMP 'slide-builder-window.png')

$was = Read-Whole $slideMarker
$now = Read-Whole $courseMarker
Invoke-Line 'AGAIN, WITH SLIDE BUILDER STILL OPEN' 'the Command Prompt'
Test-Right 'it asks for Slide Builder to be closed' ($said -like '*Slide Builder is open. Close it, and paste the same line again.*')
Test-Right 'and changed nothing' (((Read-Whole $slideMarker) -eq $was) -and ((Read-Whole $courseMarker) -eq $now) -and (Test-Window 'Slide Builder'))
Close-Program 'Slide Builder'

Start-Process -FilePath $courseExe
Start-Sleep -Seconds 8
Invoke-Line 'AGAIN, WITH COURSE BUILDER OPEN' 'PowerShell 7'
Test-Right 'it says Slide Builder is there' ($said -like '*Done. Slide Builder is open now*')
Test-Right 'it says Course Builder was left as it is' ($said -like '*Course Builder is open, so it was left as it is*')
Test-Right 'Course Builder is still open' (Test-Window 'Course Builder')
Test-Right 'and as it was' ((Read-Whole $courseMarker) -eq $now)
Close-Program 'Course Builder'
Close-Program 'Slide Builder'
Test-Right 'the Toolkit slides are in the list once' (@(Get-ChildItem -LiteralPath (Join-Path $docs 'Slide Builder\Slide courses') -Directory).Count -eq 1)
Test-Right 'every course file is still as it was' ((Get-Prints) -eq $prints)

''
'################ ITS NOTES'
Read-Whole (Join-Path $env:TEMP 'slide-builder-start.txt')
if ($bad.Count -gt 0) { "NOT RIGHT: $($bad -join '; ')"; exit 1 }
'EVERYTHING WENT AS EXPECTED'
exit 0
