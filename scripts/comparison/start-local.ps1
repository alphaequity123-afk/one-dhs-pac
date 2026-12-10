param([string]$PreviewRoot = (Join-Path $env:LOCALAPPDATA 'OneDSDComparison/staff-decisions-20261210'))
$ErrorActionPreference = 'Stop'
$preview = (Resolve-Path -LiteralPath $PreviewRoot).Path
$pg = Join-Path $preview 'postgresql/bin'
$cluster = Join-Path $preview 'catalog-db'
$databasePort = 19580
& (Join-Path $pg 'pg_ctl.exe') status -D $cluster *> $null
if ($LASTEXITCODE -ne 0) {
  & (Join-Path $pg 'pg_ctl.exe') start -w -D $cluster -l (Join-Path $preview 'postgres.log')
  if ($LASTEXITCODE -ne 0) { throw 'The local comparison catalog could not start.' }
}
$installedNode = (Get-Command node.exe).Source
foreach ($site in @(@{unit='dsd';port=19591},@{unit='dhs';port=19592})) {
  $port = $site.port
  $unit = $site.unit
  $address = "http://127.0.0.1:$port"
  $occupied = Get-NetTCPConnection -LocalPort $port -State Listen -ErrorAction SilentlyContinue
  if (-not $occupied) {
    $siteDirectory = Join-Path $preview $unit
    $start = New-Object System.Diagnostics.ProcessStartInfo
    $start.FileName = $installedNode
    $start.Arguments = 'server.js'
    $start.WorkingDirectory = $siteDirectory
    $start.UseShellExecute = $false
    $start.CreateNoWindow = $true
    $start.EnvironmentVariables['PAC_UNIT'] = $unit
    $start.EnvironmentVariables['PORT'] = [string]$port
    $start.EnvironmentVariables['HOSTNAME'] = '127.0.0.1'
    $start.EnvironmentVariables['DATABASE_URL'] = "postgres://staff_preview@127.0.0.1:$databasePort/postgres"
    foreach ($name in @('PAC_FORWARD_ORIGIN','DHS_DSD_ZONE_ORIGIN','ZONE_AUTH','DB_AUTH')) { $start.EnvironmentVariables.Remove($name) }
    [void][System.Diagnostics.Process]::Start($start)
  }
  $available = $false
  for ($attempt = 0; $attempt -lt 15; $attempt++) {
    try {
      $response = Invoke-WebRequest -UseBasicParsing -Uri $address -TimeoutSec 3
      $expected = 'One ' + $unit.ToUpperInvariant() + ' People, Access and Culture'
      $available = $response.Content.Contains($expected) -and $response.Content.Contains('What are you working on?')
    } catch { $available = $false }
    if ($available) { break }
    Start-Sleep -Seconds 1
  }
  if (-not $available) { throw "The comparison site did not answer at $address." }
  Write-Output "$expected is ready at $address"
}
