param([string]$PreviewRoot = (Join-Path $env:LOCALAPPDATA 'OneDSDComparison/staff-decisions-20261210'))
$ErrorActionPreference = 'Stop'
$package = (Resolve-Path (Join-Path $PSScriptRoot '../../.next/standalone')).Path
$cluster = Join-Path $PreviewRoot 'catalog-db'
$pgCtl = Join-Path $PreviewRoot 'postgresql/bin/pg_ctl.exe'
& $pgCtl status -D $cluster *> $null
if ($LASTEXITCODE -ne 0) {
  & $pgCtl start -w -D $cluster -l (Join-Path $PreviewRoot 'postgres.log')
  if ($LASTEXITCODE -ne 0) { throw 'The local staff catalog could not start.' }
}
$address = 'http://127.0.0.1:19593'
if (-not (Get-NetTCPConnection -LocalPort 19593 -State Listen -ErrorAction SilentlyContinue)) {
  $start = New-Object System.Diagnostics.ProcessStartInfo
  $start.FileName = (Get-Command node.exe).Source
  $start.Arguments = 'server.js'
  $start.WorkingDirectory = $package
  $start.UseShellExecute = $false
  $start.CreateNoWindow = $true
  $start.EnvironmentVariables['HOSTNAME'] = '127.0.0.1'
  $start.EnvironmentVariables['PORT'] = '19593'
  $start.EnvironmentVariables['PAC_UNIT'] = 'dsd'
  $start.EnvironmentVariables['DATABASE_URL'] = 'postgres://staff_preview@127.0.0.1:19580/postgres'
  $start.EnvironmentVariables['COMBINED_LOCAL_PREVIEW'] = '1'
  foreach ($name in @('PAC_FORWARD_ORIGIN','DHS_DSD_ZONE_ORIGIN','ZONE_AUTH','DB_AUTH')) { $start.EnvironmentVariables.Remove($name) }
  [void][System.Diagnostics.Process]::Start($start)
}
for ($attempt = 0; $attempt -lt 15; $attempt++) {
  try {
    $page = Invoke-WebRequest -UseBasicParsing -Uri "$address/staff-scenarios/cfss-notice" -TimeoutSec 5
    if ($page.Content.Contains('Check the program source')) { Write-Output "One DSD combined preview is ready at $address"; return }
  } catch { }
  Start-Sleep -Seconds 1
}
throw "The combined scenario did not answer at $address."
