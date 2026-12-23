# Slide Builder for Windows: install it, or update a copy that is already installed.
#
#   powershell -NoProfile -ExecutionPolicy Bypass -File ".\install-slide-builder.ps1" -Payload ".\slide-builder-app-<version>.zip" -PayloadSha256 "<sha-256 of that file>"
#
#   -Payload <zip>        The Slide Builder application, as "npm run slide-builder:package" makes it. Required.
#   -PayloadSha256 <hex>  The SHA-256 of that file, as it was given to you with the payload. Required: a payload that
#                         has not been checked against it is not installed.
#   -PayloadNotChecked    Install without -PayloadSha256. Only for a payload you built yourself on this computer. The
#                         ".sha256" file beside the payload, if there is one, is then used: it shows a damaged file,
#                         but not a file that was swapped for another, since it comes from the same place.
#   -InstallTo <folder>   Where to install. Left out: "Programs\Slide Builder" in your own local application data folder.
#                         Never the folder your courses are kept in (Documents\Slide Builder), or a folder inside it.
#   -Runtime <zip>        The official Electron zip named below, if you have already downloaded it. Left out: it is
#                         copied from the runtime Course Builder keeps, if that program is installed and has it, or
#                         downloaded once from the Electron project's own release page. It is kept for the next update.
#   -NoShortcuts          Make no shortcuts.
#
# What it does, and all it does:
#   1. Stops, changing nothing, if Slide Builder is open, or if the install folder holds courses (a folder named
#      Courses, Slide courses or Published): an update replaces everything in the install folder, so courses are never
#      kept there.
#   2. Gets the one Electron runtime named below (with curl.exe, or from -Runtime), checks its SHA-256 against the value
#      written in this file, and keeps a copy in "<install folder> runtime" so an update needs no download.
#      Course Builder runs on the same runtime. Where it is installed in its usual place and keeps that file, the
#      file is copied from there in place of a download, after the same check.
#   3. Checks the payload's SHA-256.
#   4. Builds the new copy in a new folder beside the install folder, and swaps it in only when it is complete. If
#      anything fails before that, the copy you already had is untouched and still works.
#   5. Makes two shortcuts named "Slide Builder": on the Desktop and in the Start menu.
#
# It needs no administrator rights. It writes only to the install folder, to folders beside it whose names start with
# the install folder's name ("... runtime", "... new ...", "... old ..."), and to its two shortcuts. It never touches
# the folder your courses are kept in, or anything else on the computer.
# Course Builder is another program: this script reads one file of it at most, and changes nothing of it.
#
# Windows PowerShell 5.1 or later. Plain ASCII.

param(
  [Parameter(Mandatory = $true)] [string] $Payload,
  [string] $InstallTo = "",
  [switch] $NoShortcuts,
  [string] $Runtime = "",
  [string] $PayloadSha256 = "",
  [switch] $PayloadNotChecked
)

$ErrorActionPreference = "Stop"
# TLS 1.2 for anything this script itself asks the network for. curl.exe is told the same below.
[Net.ServicePointManager]::SecurityProtocol = [Net.SecurityProtocolType]::Tls12

$AppName = "Slide Builder"
$ExeName = "Slide Builder.exe"
# The one Electron runtime this installer installs. The payload says which one it was built for, and the two must agree.
$ElectronVersion = "45.8.2"
$ElectronSha256 = "995589212d0daceb6e37e828dcc565765c343aba9bf2b7acbc4f912c8b1be3b3"
$ElectronFile = "electron-v${ElectronVersion}-win32-x64.zip"
$ElectronUrl = "https://github.com/electron/electron/releases/download/v${ElectronVersion}/${ElectronFile}"
# A file with this name marks a folder as a Slide Builder install. Only a folder that has it is ever replaced.
$InstallMarker = "slide-builder-install.json"
# A file with this name marks a folder this installer is still building.
$BuildingMarker = "slide-builder-installing.txt"

Add-Type -AssemblyName System.IO.Compression
Add-Type -AssemblyName System.IO.Compression.FileSystem

function Say([string] $Words) { Write-Host $Words }

# The plain reason inside an error, without PowerShell's own wrapping.
function Get-Reason($Problem) {
  $inner = $Problem.Exception
  while ($inner.InnerException) { $inner = $inner.InnerException }
  return $inner.Message
}

function Get-Sha256([string] $Path) {
  return (Get-FileHash -LiteralPath $Path -Algorithm SHA256).Hash.ToLowerInvariant()
}

# A full path from what was typed, whether or not anything is there yet.
function Get-FullPath([string] $Path) {
  if (-not [System.IO.Path]::IsPathRooted($Path)) { $Path = Join-Path -Path (Get-Location).ProviderPath -ChildPath $Path }
  return [System.IO.Path]::GetFullPath($Path).TrimEnd([char[]] @([char] 92, [char] 47))
}

function Test-Inside([string] $Path, [string] $Folder) {
  if (-not $Path) { return $false }
  return $Path.StartsWith($Folder + [System.IO.Path]::DirectorySeparatorChar, [System.StringComparison]::OrdinalIgnoreCase)
}

function Join-Names($Names) { return (@($Names) -join ", ") }

# The folders Slide Builder keeps courses in. An install folder never holds them: an update or a removal replaces
# everything in it. A folder that does hold them is left exactly as it is, and the person is told where they are.
function Get-CourseFolders([string] $Folder) {
  $found = @()
  foreach ($name in @("Courses", "Slide courses", "Published")) {
    $at = Join-Path -Path $Folder -ChildPath $name
    if (Test-Path -LiteralPath $at) { $found += $at }
  }
  return $found
}

function New-Token {
  return [System.Guid]::NewGuid().ToString("N").Substring(0, 8)
}

# Moves a folder to a new name in the same place. A virus checker or a sync program can hold a new file open for a
# moment, so a refusal is tried again a few times before it is believed.
function Move-Folder([string] $From, [string] $To) {
  $last = $null
  foreach ($wait in @(0, 200, 500, 1000, 2000, 4000)) {
    if ($wait -gt 0) { Start-Sleep -Milliseconds $wait }
    try { [System.IO.Directory]::Move($From, $To); return } catch { $last = $_ }
  }
  throw (Get-Reason $last)
}

function Remove-Folder([string] $Folder) {
  if (Test-Path -LiteralPath $Folder) { Remove-Item -LiteralPath $Folder -Recurse -Force }
}

# The names in a zip file, each checked: none may name a place outside the folder it is unpacked into.
function Get-ZipNames([string] $Zip) {
  $names = @()
  try { $archive = [System.IO.Compression.ZipFile]::OpenRead($Zip) } catch { throw "The file ""$Zip"" is not a whole zip file ($(Get-Reason $_)). Get it again. Nothing was unpacked." }
  try {
    foreach ($entry in $archive.Entries) {
      $name = $entry.FullName
      $parts = @($name -split "[/\\]")
      if ($name.StartsWith("/") -or $name.StartsWith("\") -or $name.Contains(":") -or ($parts -contains "..")) {
        throw "The zip file $Zip holds a file named ""$name"", which is not a safe name. Nothing was unpacked."
      }
      $names += $name
    }
  } finally { $archive.Dispose() }
  return $names
}

function Expand-Zip([string] $Zip, [string] $Into) {
  [System.IO.Compression.ZipFile]::ExtractToDirectory($Zip, $Into)
}

# Makes one shortcut, unless a shortcut of that name is already there and opens something else: that one is left alone.
function Set-Shortcut([string] $Folder, [string] $Target, [string] $Icon, [string] $StartIn, [string] $Where) {
  if (-not $Folder) { throw "Windows did not say where the $Where is, so no shortcut was made there." }
  if (-not (Test-Path -LiteralPath $Folder -PathType Container)) { throw "The $Where folder ""$Folder"" is not there, so no shortcut was made there." }
  $path = Join-Path -Path $Folder -ChildPath ($AppName + ".lnk")
  $shell = New-Object -ComObject WScript.Shell
  if (Test-Path -LiteralPath $path) {
    $there = $shell.CreateShortcut($path)
    if ($there.TargetPath -and (-not (Test-Inside $there.TargetPath $StartIn))) {
      Say "  A shortcut named ""$AppName"" is already in the $Where and opens something else ($($there.TargetPath)). It was left as it is."
      return $false
    }
  }
  $link = $shell.CreateShortcut($path)
  $link.TargetPath = $Target
  $link.WorkingDirectory = $StartIn
  $link.IconLocation = $Icon + ",0"
  $link.Description = $AppName
  $link.Save()
  Say "  Shortcut: $path"
  return $true
}

# Course Builder is another program, and it runs on the same Electron runtime. Where it is installed in its usual
# place it keeps that file in "Programs\Course Builder runtime" in your local application data folder. When the file
# there is the one this installer installs (its SHA-256 says so), a copy is taken in place of a download. The file is
# only read. If anything about it is not as expected, it is left alone and the runtime is downloaded instead.
function Copy-CourseBuilderRuntime([string] $Into, [string] $As) {
  try {
    $data = [System.Environment]::GetFolderPath([System.Environment+SpecialFolder]::LocalApplicationData)
    if (-not $data) { return $false }
    $theirs = Join-Path -Path (Join-Path -Path (Join-Path -Path $data -ChildPath "Programs") -ChildPath "Course Builder runtime") -ChildPath $ElectronFile
    if (-not (Test-Path -LiteralPath $theirs -PathType Leaf)) { return $false }
    if ((Get-Sha256 $theirs) -ne $ElectronSha256) { return $false }
    if (-not (Test-Path -LiteralPath $Into)) { New-Item -ItemType Directory -Path $Into -Force | Out-Null }
    $part = $As + ".part"
    if (Test-Path -LiteralPath $part) { Remove-Item -LiteralPath $part -Force }
    Copy-Item -LiteralPath $theirs -Destination $part -Force
    if ((Get-Sha256 $part) -ne $ElectronSha256) { Remove-Item -LiteralPath $part -Force; return $false }
    Move-Item -LiteralPath $part -Destination $As -Force
    return $true
  } catch {
    return $false
  }
}

$building = ""
$installed = $false
try {
  # ---- Where everything goes ------------------------------------------------------------------------------------
  if (-not $InstallTo) {
    $local = [System.Environment]::GetFolderPath([System.Environment+SpecialFolder]::LocalApplicationData)
    if (-not $local) { throw "Windows did not say where your local application data folder is. Run this again with -InstallTo ""<a folder of your own>""." }
    $InstallTo = Join-Path -Path (Join-Path -Path $local -ChildPath "Programs") -ChildPath $AppName
  }
  $target = Get-FullPath $InstallTo
  $parent = Split-Path -Path $target -Parent
  $leaf = Split-Path -Path $target -Leaf
  if ((-not $parent) -or (-not $leaf)) { throw "Slide Builder cannot be installed into ""$InstallTo"". Choose a folder inside another folder." }
  # Course Builder is another program. A folder with its name, or a name that starts with it, is never installed into.
  if (($leaf -ieq "Course Builder") -or ($leaf -like "Course Builder *")) { throw "Slide Builder cannot be installed into ""$target"": that name is Course Builder's, and Course Builder is another program. Leave -InstallTo out, or choose another folder. Nothing was changed." }
  $runtimeFolder = Join-Path -Path $parent -ChildPath ($leaf + " runtime")
  $kept = Join-Path -Path $runtimeFolder -ChildPath $ElectronFile
  $exe = Join-Path -Path $target -ChildPath $ExeName

  # ---- Never the folder courses are kept in -------------------------------------------------------------------------
  # Slide Builder keeps courses in "Slide Builder" in your Documents folder. Windows is asked where Documents is.
  $documents = [System.Environment]::GetFolderPath([System.Environment+SpecialFolder]::MyDocuments)
  if ($documents) {
    $coursesHome = Join-Path -Path (Get-FullPath $documents) -ChildPath $AppName
    if (($target -ieq $coursesHome) -or (Test-Inside $target $coursesHome)) {
      throw "Slide Builder cannot be installed into ""$target"": that is where Slide Builder keeps your courses (""$coursesHome""), and an update replaces everything in the install folder. Leave -InstallTo out, or choose another folder. Nothing was changed."
    }
  }
  $held = @(Get-CourseFolders $target)
  if ($held.Count -gt 0) {
    throw "The folder ""$target"" holds courses: $(Join-Names $held). An install or an update replaces everything in the install folder, so it was stopped before anything was changed. Your courses are still there, exactly as they were. Move those folders somewhere else first (for example into ""Slide Builder"" in your Documents folder), or choose another folder with -InstallTo. Nothing was changed."
  }

  if (-not (Test-Path -LiteralPath $Payload -PathType Leaf)) { throw "The payload ""$Payload"" is not there. Give the Slide Builder zip file with -Payload." }
  $payloadPath = (Resolve-Path -LiteralPath $Payload).ProviderPath

  # ---- Slide Builder must be closed ------------------------------------------------------------------------------
  if (@(Get-Process -Name $AppName -ErrorAction SilentlyContinue).Count -gt 0) {
    throw "Slide Builder is open. Close it, then run this again. Nothing was changed."
  }

  # ---- The payload, checked before anything is written or downloaded ---------------------------------------------
  $wanted = $PayloadSha256.Trim().ToLowerInvariant()
  $beside256 = $payloadPath + ".sha256"
  if ((-not $wanted) -and (-not $PayloadNotChecked)) {
    throw "No SHA-256 was given for the payload, so it cannot be checked and was not installed. Run this again with -PayloadSha256 ""<the 64 letters and numbers that came with the payload>"". They are in INSTALL.txt. (For a payload you built yourself on this computer, add -PayloadNotChecked instead.) Nothing was changed."
  }
  # Without -PayloadSha256 the file beside the payload is all there is. It comes from the same place as the payload, so
  # it shows a damaged file, and cannot show a file that was swapped for another.
  $fromBeside = $false
  if ((-not $wanted) -and (Test-Path -LiteralPath $beside256 -PathType Leaf)) {
    $wanted = (@(Get-Content -LiteralPath $beside256)[0] -split "\s+")[0].Trim().ToLowerInvariant()
    $fromBeside = $true
  }
  $sum = Get-Sha256 $payloadPath
  if ($wanted) {
    if ($wanted -notmatch "^[0-9a-f]{64}$") { throw "The SHA-256 given for the payload is not 64 letters and numbers: ""$wanted"". Nothing was changed." }
    if ($sum -ne $wanted) { throw "The payload ""$payloadPath"" is not the file expected. Its SHA-256 is $sum, and $wanted was expected. Get the file again. Nothing was changed." }
    if ($fromBeside) { Say "The payload is not damaged: it matches the .sha256 file beside it. It was not checked against a SHA-256 of your own (-PayloadNotChecked)." }
    else { Say "The payload was checked (SHA-256 matches)." }
  } else {
    Say "The payload was not checked, as asked (-PayloadNotChecked), and no .sha256 file is beside it. Its SHA-256 is $sum"
  }
  $payloadNames = @(Get-ZipNames $payloadPath)
  foreach ($needed in @("package.json", "main.cjs", "preload.cjs", "icon.ico", "app/index.html")) {
    if ($payloadNames -notcontains $needed) { throw "The payload ""$payloadPath"" is not a Slide Builder payload: it holds no $needed. Nothing was changed." }
  }

  # ---- The folder to install into ---------------------------------------------------------------------------------
  $pattern = "^" + [System.Text.RegularExpressions.Regex]::Escape($leaf) + " (new|old) [0-9a-f]{8}$"
  $beside = @()
  if (Test-Path -LiteralPath $parent -PathType Container) { $beside = @(Get-ChildItem -LiteralPath $parent -Directory | Where-Object { $_.Name -match $pattern }) }
  # An install that was cut short between its last two steps left the earlier copy under its "old" name: put it back.
  if (-not (Test-Path -LiteralPath $target)) {
    $earlier = @($beside | Where-Object { ($_.Name -match " old [0-9a-f]{8}$") -and (Test-Path -LiteralPath (Join-Path -Path $_.FullName -ChildPath $InstallMarker)) } | Sort-Object -Property LastWriteTime -Descending)
    if ($earlier.Count -gt 0) {
      Move-Folder $earlier[0].FullName $target
      Say "An earlier install was cut short. The copy you had before it was put back: $target"
      $beside = @(Get-ChildItem -LiteralPath $parent -Directory | Where-Object { $_.Name -match $pattern })
    }
  }
  # Folders an earlier run of this installer left behind are cleared away, and only those: each carries this installer's mark.
  foreach ($old in $beside) {
    $mine = (Test-Path -LiteralPath (Join-Path -Path $old.FullName -ChildPath $BuildingMarker)) -or (Test-Path -LiteralPath (Join-Path -Path $old.FullName -ChildPath $InstallMarker))
    if (-not $mine) { continue }
    # A leftover that holds courses is never cleared away.
    $held = @(Get-CourseFolders $old.FullName)
    if ($held.Count -gt 0) { Say "A folder an earlier install left behind holds courses, so it was left exactly as it is: $(Join-Names $held)."; continue }
    Remove-Folder $old.FullName
    Say "A folder an earlier install left unfinished was cleared away: $($old.FullName)"
  }
  $updating = $false
  if (Test-Path -LiteralPath $target) {
    if (-not (Test-Path -LiteralPath $target -PathType Container)) { throw """$target"" is a file, not a folder. Choose another folder with -InstallTo. Nothing was changed." }
    if (Test-Path -LiteralPath (Join-Path -Path $target -ChildPath $InstallMarker)) { $updating = $true }
    elseif (@(Get-ChildItem -LiteralPath $target -Force).Count -gt 0) {
      throw """$target"" already holds something that is not Slide Builder. Choose another folder with -InstallTo. Nothing was changed."
    }
  }

  # ---- The Electron runtime: the one handed over, the kept copy, the copy Course Builder keeps, or a download ----------
  if ($Runtime) {
    if (-not (Test-Path -LiteralPath $Runtime -PathType Leaf)) { throw "The runtime ""$Runtime"" is not there. Give the file $ElectronFile with -Runtime, or leave -Runtime out to download it. Nothing was changed." }
    $given = (Resolve-Path -LiteralPath $Runtime).ProviderPath
    $sum = Get-Sha256 $given
    if ($sum -ne $ElectronSha256) { throw "The runtime ""$given"" is not the file this installer installs. Its SHA-256 is $sum, and $ElectronFile has $ElectronSha256. Nothing was changed." }
    if (-not (Test-Path -LiteralPath $runtimeFolder)) { New-Item -ItemType Directory -Path $runtimeFolder -Force | Out-Null }
    if ($given -ne $kept) { Copy-Item -LiteralPath $given -Destination $kept -Force }
    Say "The Electron $ElectronVersion runtime you gave was checked (SHA-256 matches) and a copy is kept in $runtimeFolder"
  } elseif ((Test-Path -LiteralPath $kept -PathType Leaf) -and ((Get-Sha256 $kept) -eq $ElectronSha256)) {
    Say "The Electron $ElectronVersion runtime kept from last time was checked (SHA-256 matches). Nothing needs downloading."
  } elseif (Copy-CourseBuilderRuntime $runtimeFolder $kept) {
    Say "The Electron $ElectronVersion runtime that Course Builder keeps on this computer was checked (SHA-256 matches) and copied. Nothing needs downloading. The copy is kept in $runtimeFolder"
  } else {
    # Windows comes with curl.exe. Its full name is used, because "curl" alone means something else in Windows PowerShell.
    $curl = ""
    if ($env:SystemRoot) { $curl = Join-Path -Path (Join-Path -Path $env:SystemRoot -ChildPath "System32") -ChildPath "curl.exe" }
    if ((-not $curl) -or (-not (Test-Path -LiteralPath $curl -PathType Leaf))) {
      $found = Get-Command -Name "curl.exe" -CommandType Application -ErrorAction SilentlyContinue | Select-Object -First 1
      if ($found) { $curl = $found.Source } else { $curl = "" }
    }
    if (-not $curl) { throw "curl.exe was not found on this computer, so the runtime cannot be downloaded here. Download $ElectronUrl in a browser, then run this again with -Runtime ""<that file>"". Nothing was changed." }
    if (-not (Test-Path -LiteralPath $runtimeFolder)) { New-Item -ItemType Directory -Path $runtimeFolder -Force | Out-Null }
    $part = $kept + ".part"
    if (Test-Path -LiteralPath $part) { Remove-Item -LiteralPath $part -Force }
    Say "Downloading the Electron $ElectronVersion runtime (about 160 MB) from the Electron project's release page. This can take a few minutes:"
    Say "  $ElectronUrl"
    # curl.exe says nothing unless it fails. What it prints then must not stop this script before it has cleared up.
    $ErrorActionPreference = "Continue"
    & $curl --fail --location --proto "=https" --proto-redir "=https" --tlsv1.2 --retry 3 --retry-delay 2 --connect-timeout 30 --speed-limit 1000 --speed-time 120 --silent --show-error --output $part $ElectronUrl
    $code = $LASTEXITCODE
    $ErrorActionPreference = "Stop"
    if ($code -ne 0) {
      if (Test-Path -LiteralPath $part) { Remove-Item -LiteralPath $part -Force }
      throw "The runtime could not be downloaded (curl.exe ended with code $code). Check the internet connection and run this again. Or download $ElectronUrl in a browser, then run this again with -Runtime ""<that file>"". Nothing was changed."
    }
    $sum = Get-Sha256 $part
    if ($sum -ne $ElectronSha256) {
      Remove-Item -LiteralPath $part -Force
      throw "The file that was downloaded is not the one this installer installs. Its SHA-256 is $sum, and $ElectronFile has $ElectronSha256. It was removed. Nothing else was changed."
    }
    Move-Item -LiteralPath $part -Destination $kept -Force
    Say "Downloaded and checked (SHA-256 matches). A copy is kept in $runtimeFolder"
  }

  $runtimeNames = @(Get-ZipNames $kept)
  if ($runtimeNames -notcontains "electron.exe") { throw "The runtime ""$kept"" holds no electron.exe. Nothing was changed." }

  # ---- The new copy, built beside the install folder ----------------------------------------------------------------
  $building = Join-Path -Path $parent -ChildPath ($leaf + " new " + (New-Token))
  $longest = 0
  foreach ($name in $runtimeNames) { if ($name.Length -gt $longest) { $longest = $name.Length } }
  foreach ($name in $payloadNames) { if (($name.Length + 14) -gt $longest) { $longest = $name.Length + 14 } }
  if (($building.Length + 1 + $longest) -gt 240) { throw "The folder ""$target"" is too deep for Windows to hold Slide Builder's files. Choose a folder with a shorter path with -InstallTo. Nothing was changed." }
  New-Item -ItemType Directory -Path $building -Force | Out-Null
  Set-Content -LiteralPath (Join-Path -Path $building -ChildPath $BuildingMarker) -Value "Slide Builder is being installed into this folder. If no install is running, this folder can be deleted." -Encoding ASCII
  Say "Unpacking the runtime and the application into a new folder beside the install folder..."
  Expand-Zip $kept $building
  $resources = Join-Path -Path $building -ChildPath "resources"
  Rename-Item -LiteralPath (Join-Path -Path $building -ChildPath "electron.exe") -NewName $ExeName
  # The runtime comes with a stand-in application of its own. It is removed, so the only application here is Slide Builder.
  $standIn = Join-Path -Path $resources -ChildPath "default_app.asar"
  if (Test-Path -LiteralPath $standIn) { Remove-Item -LiteralPath $standIn -Force }
  $app = Join-Path -Path $resources -ChildPath "app"
  if (Test-Path -LiteralPath $app) { throw "The runtime already holds an application of its own, which is not expected. Nothing was changed." }
  Expand-Zip $payloadPath $app

  # ---- The new copy is checked before it replaces anything ----------------------------------------------------------
  $about = Get-Content -LiteralPath (Join-Path -Path $app -ChildPath "package.json") -Raw | ConvertFrom-Json
  if ($about.productName -ne $AppName) { throw "The payload is not Slide Builder (it calls itself ""$($about.productName)""). Nothing was changed." }
  if ($about.electronVersion -and ($about.electronVersion -ne $ElectronVersion)) { throw "This payload was built for Electron $($about.electronVersion), and this installer installs Electron $ElectronVersion. Use the installer that came with the payload. Nothing was changed." }
  foreach ($needed in @($ExeName, "resources\app\main.cjs", "resources\app\preload.cjs", "resources\app\icon.ico", "resources\app\app\index.html")) {
    $at = $building
    foreach ($piece in ($needed -split "\\")) { $at = Join-Path -Path $at -ChildPath $piece }
    if (-not (Test-Path -LiteralPath $at -PathType Leaf)) { throw "The new copy is not complete: $needed is missing. Nothing was changed." }
  }
  $record = [ordered] @{ application = $AppName; version = [string] $about.version; electron = $ElectronVersion; installed = (Get-Date).ToString("yyyy-MM-dd HH:mm") }
  Set-Content -LiteralPath (Join-Path -Path $building -ChildPath $InstallMarker) -Value ($record | ConvertTo-Json) -Encoding ASCII
  Remove-Item -LiteralPath (Join-Path -Path $building -ChildPath $BuildingMarker) -Force

  # ---- The swap: the copy you had is moved aside, the new one takes its place, and only then is the old one removed ----
  $aside = ""
  if (Test-Path -LiteralPath $target) {
    $aside = Join-Path -Path $parent -ChildPath ($leaf + " old " + (New-Token))
    try { Move-Folder $target $aside } catch {
      throw "The copy of Slide Builder in ""$target"" could not be replaced, because something has one of its files open ($(Get-Reason $_)). Close Slide Builder and any window showing that folder, then run this again. The copy you have was not changed."
    }
  }
  try { Move-Folder $building $target } catch {
    $why = Get-Reason $_
    if (-not $aside) { throw "The new copy could not be put in place ($why). Nothing else was changed." }
    try { Move-Folder $aside $target } catch {
      throw "The new copy could not be put in place ($why), and the copy you had could not be moved back yet. It is whole, in ""$aside"". Run this again: it puts that copy back before it does anything else."
    }
    throw "The new copy could not be put in place ($why). The copy you had was put back and still works."
  }
  $building = ""
  $installed = $true
  if ($aside) {
    try { Remove-Folder $aside } catch { Say "The earlier copy could not be cleared away and is left in ""$aside"". It is safe to delete." }
  }
  # Runtimes kept for other versions are no longer needed.
  foreach ($other in @(Get-ChildItem -LiteralPath $runtimeFolder -File | Where-Object { ($_.Name -match "^electron-v[0-9.]+-win32-x64\.zip(\.part)?$") -and ($_.Name -ne $ElectronFile) })) { Remove-Item -LiteralPath $other.FullName -Force }

  if ($updating) { Say "Slide Builder was updated to version $($about.version)." } else { Say "Slide Builder $($about.version) is installed." }
  Say "  Program:  $exe"
  Say "  Runtime:  Electron $ElectronVersion, kept for the next update in $runtimeFolder"

  # ---- The two shortcuts -----------------------------------------------------------------------------------------
  if ($NoShortcuts) {
    Say "  No shortcuts were made, as asked."
  } else {
    $icon = Join-Path -Path (Join-Path -Path (Join-Path -Path $target -ChildPath "resources") -ChildPath "app") -ChildPath "icon.ico"
    # Windows is asked where the Desktop and the Start menu are: the Desktop is often inside OneDrive.
    $desktop = [System.Environment]::GetFolderPath([System.Environment+SpecialFolder]::DesktopDirectory)
    $programs = [System.Environment]::GetFolderPath([System.Environment+SpecialFolder]::Programs)
    try {
      Set-Shortcut $desktop $exe $icon $target "Desktop" | Out-Null
      Set-Shortcut $programs $exe $icon $target "Start menu" | Out-Null
    } catch {
      throw "Slide Builder is installed in ""$target"" and works, but a shortcut could not be made: $(Get-Reason $_) Open ""$exe"" to start it."
    }
  }
  Say "Your courses were not touched. Slide Builder keeps them in Documents\Slide Builder unless you chose another place."
  exit 0
} catch {
  if ($building) { try { Remove-Folder $building } catch { Say "The unfinished folder ""$building"" could not be cleared away. It is safe to delete." } }
  if ($installed) { Say "Slide Builder was installed, with one thing to put right:" } else { Say "Slide Builder was not installed." }
  Say (Get-Reason $_)
  exit 1
}
