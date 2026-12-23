# Presses real keys on this computer, for the end-to-end run on Windows (x-keys.py is its twin on Linux). A key press made
# this way reaches the program as one from a keyboard does, so the menu's own keys can be checked; a key press sent into
# the page by the test tool never reaches the menu. The keys go to the window of the program named, and to no other: when
# that window cannot be brought to the front, nothing is pressed.
# Usage: powershell -File windows-keys.ps1 -Program <process id> -Chord ctrl+shift+plus
param([Parameter(Mandatory)] [int] $Program, [Parameter(Mandatory)] [string] $Chord)
$ErrorActionPreference = 'Stop'
Add-Type @"
using System; using System.Runtime.InteropServices;
public static class PressKeys {
  [DllImport("user32.dll")] public static extern void keybd_event(byte key, byte scan, uint flags, UIntPtr extra);
  [DllImport("user32.dll")] public static extern bool SetForegroundWindow(IntPtr window);
  [DllImport("user32.dll")] public static extern IntPtr GetForegroundWindow();
  [DllImport("user32.dll")] public static extern uint GetWindowThreadProcessId(IntPtr window, out uint process);
  [DllImport("user32.dll")] public static extern bool ShowWindow(IntPtr window, int how);
}
"@
$codes = @{ ctrl = 0x11; shift = 0x10; alt = 0x12; plus = 0xBB; equal = 0xBB; minus = 0xBD }
$keys = @(foreach ($part in $Chord.Split('+')) {
  if ($codes.ContainsKey($part)) { [byte] $codes[$part] }
  elseif ($part -match '^[a-z0-9]$') { [byte] [char] $part.ToUpperInvariant() }
  else { Write-Output "No key named $part."; exit 1 }
})
$window = (Get-Process -Id $Program).MainWindowHandle
if ($window -eq [IntPtr]::Zero) { Write-Output "The program ($Program) has no window."; exit 1 }
function Test-Front { [PressKeys]::GetForegroundWindow() -eq $window }
# Windows lets a program come to the front once Alt was pressed, or when its window is put away and brought back.
$ways = [ordered] @{
  'asked' = { [PressKeys]::SetForegroundWindow($window) | Out-Null }
  'asked with Alt' = { [PressKeys]::keybd_event(0x12, 0, 0, [UIntPtr]::Zero); [PressKeys]::SetForegroundWindow($window) | Out-Null; [PressKeys]::keybd_event(0x12, 0, 2, [UIntPtr]::Zero) }
  'put away and brought back' = { [PressKeys]::ShowWindow($window, 6) | Out-Null; Start-Sleep -Milliseconds 300; [PressKeys]::ShowWindow($window, 9) | Out-Null }
}
$tried = @()
foreach ($way in $ways.Keys) {
  if (Test-Front) { break }
  & $ways[$way]; $tried += $way
  for ($wait = 0; $wait -lt 10 -and -not (Test-Front); $wait++) { Start-Sleep -Milliseconds 100 }
}
if (-not (Test-Front)) {
  $other = [uint32] 0; [PressKeys]::GetWindowThreadProcessId([PressKeys]::GetForegroundWindow(), [ref] $other) | Out-Null
  $who = Get-Process -Id $other -ErrorAction SilentlyContinue
  Write-Output "The window of the program is not in front, so no key was pressed. Tried: $($tried -join ', '). In front: $($who.ProcessName) ($other) '$($who.MainWindowTitle)'."; exit 1
}
if ($tried) { Write-Output "In front: $($tried -join ', ')." }
foreach ($key in $keys) { [PressKeys]::keybd_event($key, 0, 0, [UIntPtr]::Zero); Start-Sleep -Milliseconds 30 }
[Array]::Reverse($keys)
foreach ($key in $keys) { [PressKeys]::keybd_event($key, 0, 2, [UIntPtr]::Zero); Start-Sleep -Milliseconds 30 }
