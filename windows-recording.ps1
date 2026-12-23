# Makes two M4A recordings with Windows' own encoder, in the form Windows' own programs record in, from a recording that is there already.
param([string]$From, [string]$To)
$ErrorActionPreference = 'Stop'
New-Item -ItemType Directory -Force $To | Out-Null
$From = (Resolve-Path $From).Path; $To = (Resolve-Path $To).Path
Add-Type -AssemblyName System.Runtime.WindowsRuntime
$null = [Windows.Storage.StorageFile, Windows.Storage, ContentType = WindowsRuntime]
$null = [Windows.Storage.StorageFolder, Windows.Storage, ContentType = WindowsRuntime]
$null = [Windows.Media.Transcoding.MediaTranscoder, Windows.Media.Transcoding, ContentType = WindowsRuntime]
$null = [Windows.Media.MediaProperties.MediaEncodingProfile, Windows.Media.MediaProperties, ContentType = WindowsRuntime]
$methods = [System.WindowsRuntimeSystemExtensions].GetMethods() | Where-Object { $_.Name -eq 'AsTask' -and $_.GetParameters().Count -eq 1 }
$ofResult = $methods | Where-Object { $_.GetParameters()[0].ParameterType.Name -eq 'IAsyncOperation`1' } | Select-Object -First 1
$ofProgress = $methods | Where-Object { $_.GetParameters()[0].ParameterType.Name -eq 'IAsyncActionWithProgress`1' } | Select-Object -First 1
function Wait-Result($operation, [type]$type) { $task = $ofResult.MakeGenericMethod($type).Invoke($null, @($operation)); $task.Wait(); $task.Result }
$source = Wait-Result ([Windows.Storage.StorageFile]::GetFileFromPathAsync($From)) ([Windows.Storage.StorageFile])
$folder = Wait-Result ([Windows.Storage.StorageFolder]::GetFolderFromPathAsync($To)) ([Windows.Storage.StorageFolder])
foreach ($quality in 'Medium', 'High') {
  $target = Wait-Result ($folder.CreateFileAsync("Recording $quality.m4a", [Windows.Storage.CreationCollisionOption]::ReplaceExisting)) ([Windows.Storage.StorageFile])
  $form = [Windows.Media.MediaProperties.MediaEncodingProfile]::CreateM4a([Windows.Media.MediaProperties.AudioEncodingQuality]::$quality)
  $ready = Wait-Result ((New-Object Windows.Media.Transcoding.MediaTranscoder).PrepareFileTranscodeAsync($source, $target, $form)) ([Windows.Media.Transcoding.PrepareTranscodeResult])
  "$quality can be made: $($ready.CanTranscode) $($ready.FailureReason)"
  $task = $ofProgress.MakeGenericMethod([double]).Invoke($null, @($ready.TranscodeAsync())); $task.Wait()
}
Get-ChildItem $To | Select-Object Name, Length | Format-Table | Out-String
