# Course Builder on this computer, in steps.
#   -Step get      Downloads the delivery files from the project's GitHub and checks every one. Installs nothing.
#   -Step install  Runs the delivery's own installer on the checked files. -NoShortcuts makes no icons.
#   -Step check    Runs the installed copy's own self-check in a throwaway folder and prints its report.
#   -Step look     Says what is installed: folder, version file, shortcuts, courses folder.
#   -Step all      get, install, check, look, stopping at the first step that fails.
param(
  [Parameter(Mandatory = $true)] [string] $Step,
  [string] $Commit = '',
  [string] $PayloadName = '',
  [string] $PayloadHash = '',
  [string] $InstallHash = '',
  [string] $UninstallHash = '',
  [switch] $NoShortcuts
)
$ErrorActionPreference = 'Stop'
$dir = Join-Path $env:LOCALAPPDATA 'Course Builder delivery'
$installTo = Join-Path $env:LOCALAPPDATA 'Programs\Course Builder'
$exe = Join-Path $installTo 'Course Builder.exe'

function Get-Sum([string] $Path) { return (Get-FileHash -LiteralPath $Path -Algorithm SHA256).Hash.ToLowerInvariant() }

if ($Step -eq 'all') {
  $me = $PSCommandPath
  '=== get'
  & $me -Step get -Commit $Commit -PayloadName $PayloadName -PayloadHash $PayloadHash -InstallHash $InstallHash -UninstallHash $UninstallHash
  if ($LASTEXITCODE -ne 0) { exit $LASTEXITCODE }
  '=== install'
  & $me -Step install -PayloadName $PayloadName -PayloadHash $PayloadHash -NoShortcuts:$NoShortcuts
  if ($LASTEXITCODE -ne 0) { exit $LASTEXITCODE }
  '=== check'
  & $me -Step check
  $checked = $LASTEXITCODE
  '=== look'
  & $me -Step look
  exit $checked
}

if ($Step -eq 'get') {
  if (-not $Commit -or -not $PayloadName -or -not $PayloadHash -or -not $InstallHash -or -not $UninstallHash) { 'STOPPED: get needs Commit, PayloadName and the three hashes.'; exit 2 }
  $base = 'https://raw.githubusercontent.com/alphaequity123-afk/one-dhs-pac/' + $Commit + '/'
  if (-not (Test-Path -LiteralPath $dir)) { New-Item -ItemType Directory -Path $dir | Out-Null }
  $curl = Join-Path $env:SystemRoot 'System32\curl.exe'
  $names = @($PayloadName, ($PayloadName + '.sha256'), 'install-course-builder.ps1', 'uninstall-course-builder.ps1', 'INSTALL.txt')
  foreach ($n in $names) {
    $to = Join-Path $dir $n
    & $curl --fail --location --proto '=https' --tlsv1.2 --retry 3 --retry-delay 2 --connect-timeout 30 --silent --show-error --output $to ($base + $n)
    if ($LASTEXITCODE -ne 0) { "DOWNLOAD FAILED: $n, curl exit $LASTEXITCODE"; exit 3 }
    "got $n  $((Get-Item -LiteralPath $to).Length) bytes"
  }
  $want = @{}
  $want[$PayloadName] = $PayloadHash
  $want['install-course-builder.ps1'] = $InstallHash
  $want['uninstall-course-builder.ps1'] = $UninstallHash
  $ok = $true
  foreach ($k in $want.Keys) {
    $s = Get-Sum (Join-Path $dir $k)
    if ($s -eq $want[$k].ToLowerInvariant()) { "hash ok     $k" } else { "HASH WRONG  $k  got $s"; $ok = $false }
  }
  if (-not $ok) { 'STOPPED: a file is not the one that was sent. Nothing was installed.'; exit 4 }
  'All files are the ones that were sent. Nothing is installed yet.'
  exit 0
}

if ($Step -eq 'install') {
  if (-not $PayloadName -or -not $PayloadHash) { 'STOPPED: install needs PayloadName and PayloadHash.'; exit 2 }
  $payload = Join-Path $dir $PayloadName
  if ((Get-Sum $payload) -ne $PayloadHash.ToLowerInvariant()) { 'STOPPED: the payload on disk is not the one that was sent.'; exit 4 }
  $list = @('-NoProfile', '-ExecutionPolicy', 'Bypass', '-File', (Join-Path $dir 'install-course-builder.ps1'), '-Payload', $payload, '-PayloadSha256', $PayloadHash)
  if ($NoShortcuts) { $list += '-NoShortcuts' }
  $began = Get-Date
  & powershell.exe @list
  $code = $LASTEXITCODE
  "installer exit code: $code   took $([int] ((Get-Date) - $began).TotalSeconds) seconds"
  exit $code
}

if ($Step -eq 'check') {
  if (-not (Test-Path -LiteralPath $exe)) { "STOPPED: not installed: $exe"; exit 2 }
  $folder = Join-Path $env:TEMP ('course-builder-self-check-' + [Guid]::NewGuid().ToString('N'))
  New-Item -ItemType Directory -Path $folder | Out-Null
  $quoted = [char] 34 + $folder + [char] 34
  $began = Get-Date
  $p = Start-Process -FilePath $exe -ArgumentList @('--self-check', $quoted) -PassThru
  if (-not $p.WaitForExit(270000)) {
    'SELF-CHECK DID NOT FINISH in four and a half minutes. Its process was stopped.'
    try { $p.Kill() } catch {}
    exit 6
  }
  $code = $p.ExitCode
  "self-check exit code: $code   took $([int] ((Get-Date) - $began).TotalSeconds) seconds"
  $report = Join-Path $folder 'self-check.json'
  if (Test-Path -LiteralPath $report) { Get-Content -LiteralPath $report -Raw } else { 'no self-check.json was written' }
  "files left in the throwaway folder: $((Get-ChildItem -LiteralPath $folder -Recurse -File | Measure-Object).Count)  ($folder)"
  exit $code
}

if ($Step -eq 'look') {
  "install folder there: $(Test-Path -LiteralPath $installTo)"
  if (Test-Path -LiteralPath $installTo) {
    "program file there: $(Test-Path -LiteralPath $exe)"
    $marker = Join-Path $installTo 'course-builder-install.json'
    if (Test-Path -LiteralPath $marker) { Get-Content -LiteralPath $marker -Raw }
    $size = (Get-ChildItem -LiteralPath $installTo -Recurse -File | Measure-Object -Property Length -Sum).Sum
    "installed size: $([math]::Round($size / 1MB, 1)) MB"
  }
  $desk = [Environment]::GetFolderPath('DesktopDirectory')
  $prog = [Environment]::GetFolderPath('Programs')
  "desktop icon there: $(Test-Path -LiteralPath (Join-Path $desk 'Course Builder.lnk'))"
  "Start menu entry there: $(Test-Path -LiteralPath (Join-Path $prog 'Course Builder.lnk'))"
  $docs = [Environment]::GetFolderPath('MyDocuments')
  $courses = Join-Path $docs 'Course Builder'
  "courses folder there: $(Test-Path -LiteralPath $courses)  ($courses)"
  $running = Get-Process -Name 'Course Builder' -ErrorAction SilentlyContinue
  "Course Builder running now: $([bool] $running)"
  exit 0
}

"STOPPED: unknown step: $Step"
exit 2
