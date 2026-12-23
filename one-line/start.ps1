# Puts Slide Builder on this computer, with the Toolkit slides in its list, and brings Course Builder up to date if that
# is closed. One pasted line starts it. Everything it uses comes from one saved state of the project on GitHub, and the
# scripts it brings check every program file before anything is installed. No administrator rights are needed.
& {
  $ErrorActionPreference = 'Stop'
  $from = 'https://raw.githubusercontent.com/alphaequity123-afk/one-dhs-pac/f8a2a7f70c1f3dc542429d56369a90dec4820e14/one-line/'
  $files = [ordered] @{ 'claude-both.json' = 'b2979e4dc12317eba7d9e116cae593b40f902f58365490d7f49373172be4a8af'; 'claude-both.ps1' = 'c6c3e483e4ebcecc4dba063b26f72f743199f9342bb35059e0902f51307cf512'; 'claude-builder.ps1' = 'bd6fe8fd75c9b52056b347691c85cd747b96843702b8e4470ee68ae7f8f587ac'; 'claude-slides.ps1' = 'bc9656beda5cde86725dd4f093cf324f65dd86a4886b8bdb3240a65d059dd47f' }
  $folder = Join-Path $env:TEMP ('slide-builder-start-' + [Guid]::NewGuid().ToString('N').Substring(0, 8))
  $log = Join-Path $env:TEMP 'slide-builder-start.txt'
  $code = 1
  $courses = ''
  $why = @()
  ''
  'Slide Builder is being put on this computer. This can take a few minutes. Please leave this window open.'
  try {
    [Net.ServicePointManager]::SecurityProtocol = [Net.ServicePointManager]::SecurityProtocol -bor [Net.SecurityProtocolType]::Tls12
    New-Item -ItemType Directory -Path $folder | Out-Null
    $ProgressPreference = 'SilentlyContinue'
    foreach ($file in $files.Keys) {
      $to = Join-Path $folder $file
      Invoke-WebRequest -UseBasicParsing -Uri ($from + $file) -OutFile $to
      if ((Get-FileHash -LiteralPath $to -Algorithm SHA256).Hash -ne $files[$file]) { throw ('The file ' + $file + ' did not arrive whole.') }
    }
    Set-Content -LiteralPath $log -Value (Get-Date -Format 'yyyy-MM-dd HH:mm') -Encoding UTF8
    $ErrorActionPreference = 'Continue'
    & powershell.exe -NoProfile -ExecutionPolicy Bypass -File (Join-Path $folder 'claude-both.ps1') -ByHand 2>&1 | ForEach-Object {
      $line = [string] $_
      Add-Content -LiteralPath $log -Value $line -Encoding UTF8
      if ($line -like '=== 2*') { '  Getting the files' }
      elseif ($line -like '=== 3*') { '  Installing Slide Builder' }
      elseif ($line -like '=== 4*') { '  Checking that it works' }
      elseif ($line -like '=== 5*') { '  Adding the Toolkit slides' }
      elseif ($line -like '=== 6*') { '  Opening it' }
      elseif ($line -clike '#* COURSE BUILDER') { '  Looking at Course Builder' }
      elseif ($line -clike 'COURSE BUILDER: *') { $courses = $line }
      elseif ($line -like 'STOPPED, and nothing was changed:*') { $why = @('') }
      elseif ($why.Count -gt 0 -and $line -like '  *') { $why += $line.Trim() }
    }
    $code = $LASTEXITCODE
  } catch { $why = @('', $_.Exception.Message) }
  finally { Remove-Item -LiteralPath $folder -Recurse -Force -ErrorAction SilentlyContinue }
  ''
  if ($code -eq 0 -or $code -ge 20) {
    'Done. Slide Builder is open now, and its icon is on your Desktop. The Toolkit slides are in its list.'
    if ($code -ge 20) { 'Course Builder was not brought up to date. Tell Claude the number ' + $code + '.' }
    elseif ($courses -like '*it is open*') { 'Course Builder is open, so it was left as it is. To bring it up to date, close both programs and paste the same line again.' }
    elseif ($courses -like '*exit 0*') { 'Course Builder is up to date too, and your courses are as they were.' }
  } elseif ($why -match 'Slide Builder is open') {
    'Slide Builder is open. Close it, and paste the same line again.'
  } else {
    'It did not finish. Tell Claude the number ' + $code + '.'
    foreach ($one in $why) { if ($one) { '  ' + $one } }
  }
  ''
}
