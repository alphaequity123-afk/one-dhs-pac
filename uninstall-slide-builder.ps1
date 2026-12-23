# Slide Builder for Windows: remove an installed copy.
#
#   powershell -NoProfile -ExecutionPolicy Bypass -File ".\uninstall-slide-builder.ps1"
#
#   -InstallTo <folder>   Where Slide Builder was installed. Left out: "Programs\Slide Builder" in your own local
#                         application data folder, which is where the installer puts it.
#
# What it removes, and all it removes:
#   1. The install folder, if it is a Slide Builder install (the installer leaves a small file in it that says so).
#   2. The Electron runtime the installer kept beside it, in "<install folder> runtime".
#   3. The two shortcuts named "Slide Builder", on the Desktop and in the Start menu, if they open this copy.
#
# It stops, changing nothing, if Slide Builder is open, or if the install folder holds courses (a folder named
# Courses, Slide courses or Published): it says where they are, and removes nothing until they have been moved
# somewhere else. It needs no administrator rights.
#
# Course Builder is another program: this script leaves it, the runtime it keeps and its shortcuts as they are.
#
# It never touches your courses. They stay where Slide Builder kept them: in Documents\Slide Builder, unless you
# chose another place. Slide Builder's own small data folder is left alone as well; this script says where it is.
#
# Windows PowerShell 5.1 or later. Plain ASCII.

param(
  [string] $InstallTo = ""
)

$ErrorActionPreference = "Stop"

$AppName = "Slide Builder"
$InstallMarker = "slide-builder-install.json"
$BuildingMarker = "slide-builder-installing.txt"

function Say([string] $Words) { Write-Host $Words }

function Get-Reason($Problem) {
  $inner = $Problem.Exception
  while ($inner.InnerException) { $inner = $inner.InnerException }
  return $inner.Message
}

function Get-FullPath([string] $Path) {
  if (-not [System.IO.Path]::IsPathRooted($Path)) { $Path = Join-Path -Path (Get-Location).ProviderPath -ChildPath $Path }
  return [System.IO.Path]::GetFullPath($Path).TrimEnd([char[]] @([char] 92, [char] 47))
}

function Test-Inside([string] $Path, [string] $Folder) {
  if (-not $Path) { return $false }
  return $Path.StartsWith($Folder + [System.IO.Path]::DirectorySeparatorChar, [System.StringComparison]::OrdinalIgnoreCase)
}

function Join-Names($Names) { return (@($Names) -join ", ") }

# The folders Slide Builder keeps courses in. A folder that holds them is never removed.
function Get-CourseFolders([string] $Folder) {
  $found = @()
  foreach ($name in @("Courses", "Slide courses", "Published")) {
    $at = Join-Path -Path $Folder -ChildPath $name
    if (Test-Path -LiteralPath $at) { $found += $at }
  }
  return $found
}

function Move-Folder([string] $From, [string] $To) {
  $last = $null
  foreach ($wait in @(0, 200, 500, 1000, 2000, 4000)) {
    if ($wait -gt 0) { Start-Sleep -Milliseconds $wait }
    try { [System.IO.Directory]::Move($From, $To); return } catch { $last = $_ }
  }
  throw (Get-Reason $last)
}

# Removes one shortcut, if it is there and opens the copy being removed. A shortcut that opens something else is left alone.
function Remove-Shortcut([string] $Folder, [string] $Installed, [string] $Where) {
  if (-not $Folder) { return $false }
  $path = Join-Path -Path $Folder -ChildPath ($AppName + ".lnk")
  if (-not (Test-Path -LiteralPath $path -PathType Leaf)) { return $false }
  $shell = New-Object -ComObject WScript.Shell
  $there = $shell.CreateShortcut($path)
  if (Test-Inside $there.TargetPath $Installed) {
    Remove-Item -LiteralPath $path -Force
    Say "  Removed the shortcut in the ${Where}: $path"
    return $true
  }
  Say "  The shortcut named ""$AppName"" in the $Where opens something else ($($there.TargetPath)). It was left as it is."
  return $false
}

try {
  if (-not $InstallTo) {
    $local = [System.Environment]::GetFolderPath([System.Environment+SpecialFolder]::LocalApplicationData)
    if (-not $local) { throw "Windows did not say where your local application data folder is. Run this again with -InstallTo ""<the folder Slide Builder is installed in>""." }
    $InstallTo = Join-Path -Path (Join-Path -Path $local -ChildPath "Programs") -ChildPath $AppName
  }
  $target = Get-FullPath $InstallTo
  $parent = Split-Path -Path $target -Parent
  $leaf = Split-Path -Path $target -Leaf
  if ((-not $parent) -or (-not $leaf)) { throw """$InstallTo"" is not a folder Slide Builder could have been installed in. Nothing was removed." }
  # Course Builder is another program. A folder with its name, or a name that starts with it, is never removed from here.
  if (($leaf -ieq "Course Builder") -or ($leaf -like "Course Builder *")) { throw """$target"" is Course Builder's by its name, and Course Builder is another program: its own uninstall script removes it. Nothing was removed." }
  $runtimeFolder = Join-Path -Path $parent -ChildPath ($leaf + " runtime")

  if (@(Get-Process -Name $AppName -ErrorAction SilentlyContinue).Count -gt 0) {
    throw "Slide Builder is open. Close it, then run this again. Nothing was removed."
  }

  $removed = $false
  if ((Test-Path -LiteralPath $target) -and (-not (Test-Path -LiteralPath (Join-Path -Path $target -ChildPath $InstallMarker) -PathType Leaf))) {
    throw """$target"" does not look like a Slide Builder install: the file $InstallMarker, which the installer leaves there, is missing. Nothing was removed."
  }
  if (Test-Path -LiteralPath $target) {
    $held = @(Get-CourseFolders $target)
    if ($held.Count -gt 0) {
      throw "The folder ""$target"" holds courses: $(Join-Names $held). Removing Slide Builder removes everything in that folder, so it was stopped before anything was removed. Your courses are still there, exactly as they were. Move those folders somewhere else first (for example into ""Slide Builder"" in your Documents folder), then run this again. Nothing was removed."
    }
    # The folder is moved aside whole before anything in it is deleted. If something has one of its files open, the
    # move is refused and the install is left complete, never half removed.
    $aside = Join-Path -Path $parent -ChildPath ($leaf + " old " + [System.Guid]::NewGuid().ToString("N").Substring(0, 8))
    try { Move-Folder $target $aside } catch {
      throw "Slide Builder in ""$target"" could not be removed, because something has one of its files open ($(Get-Reason $_)). Close Slide Builder and any window showing that folder, then run this again. Nothing was removed."
    }
    try { Remove-Item -LiteralPath $aside -Recurse -Force } catch {
      throw "Slide Builder was taken out of ""$target"", but what is left of it in ""$aside"" could not all be deleted ($(Get-Reason $_)). That folder is safe to delete."
    }
    Say "  Removed the install folder: $target"
    $removed = $true
  }
  # The shortcuts that opened that copy. Windows is asked where the Desktop is: it is often inside OneDrive.
  if (Remove-Shortcut ([System.Environment]::GetFolderPath([System.Environment+SpecialFolder]::DesktopDirectory)) $target "Desktop") { $removed = $true }
  if (Remove-Shortcut ([System.Environment]::GetFolderPath([System.Environment+SpecialFolder]::Programs)) $target "Start menu") { $removed = $true }

  # The runtime the installer kept, and nothing else that may be in that folder.
  if (Test-Path -LiteralPath $runtimeFolder -PathType Container) {
    foreach ($file in @(Get-ChildItem -LiteralPath $runtimeFolder -File | Where-Object { $_.Name -match "^electron-v[0-9.]+-win32-x64\.zip(\.part)?$" })) {
      Remove-Item -LiteralPath $file.FullName -Force
      Say "  Removed the kept runtime: $($file.FullName)"
      $removed = $true
    }
    if (@(Get-ChildItem -LiteralPath $runtimeFolder -Force).Count -eq 0) { Remove-Item -LiteralPath $runtimeFolder -Force }
    else { Say "  ""$runtimeFolder"" holds other files, which this script did not put there. They were left as they are." }
  }

  # Folders an install left unfinished, and only those: each carries the installer's mark.
  if (Test-Path -LiteralPath $parent -PathType Container) {
    $pattern = "^" + [System.Text.RegularExpressions.Regex]::Escape($leaf) + " (new|old) [0-9a-f]{8}$"
    foreach ($left in @(Get-ChildItem -LiteralPath $parent -Directory | Where-Object { $_.Name -match $pattern })) {
      $mine = (Test-Path -LiteralPath (Join-Path -Path $left.FullName -ChildPath $BuildingMarker)) -or (Test-Path -LiteralPath (Join-Path -Path $left.FullName -ChildPath $InstallMarker))
      $held = @()
      if ($mine) { $held = @(Get-CourseFolders $left.FullName) }
      if ($held.Count -gt 0) {
        Say "  A folder an earlier install left behind holds courses, so it was left exactly as it is: $(Join-Names $held)."
      } elseif ($mine) {
        Remove-Item -LiteralPath $left.FullName -Recurse -Force
        Say "  Removed a folder an earlier install left unfinished: $($left.FullName)"
        $removed = $true
      }
    }
  }

  if ($removed) { Say "Slide Builder was removed." } else { Say "Slide Builder is not installed in ""$target"". Nothing was removed." }
  Say "Your courses were not touched. They are where Slide Builder kept them: in Documents\Slide Builder, unless you chose another place."
  $settings = [System.Environment]::GetFolderPath([System.Environment+SpecialFolder]::ApplicationData)
  if ($settings) {
    $data = Join-Path -Path $settings -ChildPath $AppName
    Say "Slide Builder's own data (the size of its window, and where your courses are kept) is in ""$data"". That folder was left alone too."
    $notKept = Join-Path -Path $data -ChildPath "Courses not kept"
    $waiting = @()
    if (Test-Path -LiteralPath $notKept -PathType Container) { $waiting = @(Get-ChildItem -LiteralPath $notKept -File) }
    if ($waiting.Count -gt 0) { Say "It holds a copy of a course that could not be kept when Slide Builder last closed, in ""$notKept"". Keep that folder if you want that copy." }
    else { Say "It holds no course, and you can delete it yourself." }
  }
  exit 0
} catch {
  Say "Slide Builder was not removed, or not all of it."
  Say (Get-Reason $_)
  exit 1
}
