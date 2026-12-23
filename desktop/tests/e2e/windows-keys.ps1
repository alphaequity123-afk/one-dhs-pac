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
}
"@
$codes = @{ ctrl = 0x11; shift = 0x10; alt = 0x12; plus = 0xBB; equal = 0xBB; minus = 0xBD }
$keys = @(foreach ($part in $Chord.Split('+')) {
  if ($codes.ContainsKey($part)) { [byte] $codes[$part] }
  elseif ($part -match '^[a-z0-9]$') { [byte] [char] $part.ToUpperInvariant() }
  else { Write-Output "No key named $part."; exit 1 }
})
$window = (Get-Process -Id $Program).MainWindowHandle
for ($try = 0; $try -lt 20 -and [PressKeys]::GetForegroundWindow() -ne $window; $try++) { [PressKeys]::SetForegroundWindow($window) | Out-Null; Start-Sleep -Milliseconds 100 }
if ([PressKeys]::GetForegroundWindow() -ne $window) { Write-Output 'The window of the program is not in front, so no key was pressed.'; exit 1 }
foreach ($key in $keys) { [PressKeys]::keybd_event($key, 0, 0, [UIntPtr]::Zero); Start-Sleep -Milliseconds 30 }
[Array]::Reverse($keys)
foreach ($key in $keys) { [PressKeys]::keybd_event($key, 0, 2, [UIntPtr]::Zero); Start-Sleep -Milliseconds 30 }
