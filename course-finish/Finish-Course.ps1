param(
  [Parameter(Mandatory = $true)][string]$Zip,
  [string]$Out = "",
  [string]$Assets = (Join-Path $PSScriptRoot "dhs")
)
# Adds the DHS header, the green title bars and the course colours to a course package downloaded from Rise.
# Works on the Web download and on the LMS (SCORM) download. The original file is never changed: a finished copy is written.
$ErrorActionPreference = "Stop"
Add-Type -AssemblyName System.IO.Compression, System.IO.Compression.FileSystem
$utf8 = New-Object Text.UTF8Encoding($false)

if (-not $Out) { $Out = Join-Path (Split-Path $Zip) ([IO.Path]::GetFileNameWithoutExtension($Zip) + "-finished.zip") }
if ([IO.Path]::GetFullPath($Zip) -eq [IO.Path]::GetFullPath($Out)) { throw "The finished file needs a different name from the original." }
Copy-Item $Zip $Out -Force

$archive = [IO.Compression.ZipFile]::Open($Out, [IO.Compression.ZipArchiveMode]::Update)
try {
  $page = $archive.Entries | Where-Object { $_.FullName -match '^(content|scormcontent)/index\.html$' } | Select-Object -First 1
  if (-not $page) { throw "This does not look like a Rise package: no content/index.html or scormcontent/index.html inside." }
  $folder = $page.FullName.Substring(0, $page.FullName.LastIndexOf('/') + 1)

  $reader = New-Object IO.StreamReader($page.Open(), $utf8); $html = $reader.ReadToEnd(); $reader.Dispose()
  if ($html -match 'dhs/course\.css') { throw "This package already has the DHS header." }
  $header = [IO.File]::ReadAllText((Join-Path $Assets "header.html"), $utf8).Trim()

  $headEnd = $html.IndexOf('</head>'); $app = $html.IndexOf('<div id="app">')
  if ($headEnd -lt 0 -or $app -lt $headEnd) { throw "The Rise page is laid out differently than expected. Nothing was changed." }
  $html = $html.Insert($app, $header + "`n    ").Insert($headEnd, "  <link rel=`"stylesheet`" href=`"dhs/course.css`">`n  ")

  $name = $page.FullName; $page.Delete()
  $writer = New-Object IO.StreamWriter($archive.CreateEntry($name).Open(), $utf8); $writer.Write($html); $writer.Dispose()

  # Colour: every lesson gets the same background for the same kind of block (look.json). Words, pictures and sound are not touched.
  $look = Get-Content (Join-Path $PSScriptRoot "look.json") -Raw -Encoding UTF8 | ConvertFrom-Json
  $data = $archive.GetEntry($folder + "runtime-data.js")
  if (-not $data) { $data = $archive.GetEntry($name) }
  $reader = New-Object IO.StreamReader($data.Open(), $utf8); $text = $reader.ReadToEnd(); $reader.Dispose()
  $found = [regex]::Match($text, '"([A-Za-z0-9+/=]{2000,})"')
  if (-not $found.Success) { throw "The course text was not found where Rise normally keeps it. Nothing was changed." }
  Add-Type -AssemblyName System.Web.Extensions
  $json = New-Object Web.Script.Serialization.JavaScriptSerializer; $json.MaxJsonLength = [int]::MaxValue; $json.RecursionLimit = 1000
  $course = $json.DeserializeObject($utf8.GetString([Convert]::FromBase64String($found.Groups[1].Value)))
  $coloured = 0
  foreach ($lesson in $course["course"]["lessons"]) {
    foreach ($block in $lesson["items"]) {
      $kind = $look.blocks.PSObject.Properties["$($block["family"])/$($block["variant"])"]
      if (-not $kind) { continue }
      $settings = $block["settings"]
      $given = $look.($kind.Value)
      if (-not $settings.ContainsKey("backgroundType")) {
        $settings["backgroundType"] = $given.backgroundType
        if ($given.backgroundColor) { $settings["backgroundColor"] = $given.backgroundColor }
        $coloured++
      }
      $settings["v"] = 2; $settings["paddingTop"] = $given.paddingTop; $settings["paddingBottom"] = $given.paddingBottom; $settings["paddingLinked"] = $true
      foreach ($key in "markerColorContrast", "snippetColorContrast") { if (-not $settings.ContainsKey($key)) { $settings[$key] = "AUTO" } }
    }
  }
  # Rise writes the account holder's name into every download, even when the course shows no author. Take it out.
  foreach ($person in $course["course"]["authors"]) { $person["authorName"] = ""; $person["avatar"] = "" }
  # Wording safety net: phrases in look.json "words" are replaced wherever they still appear.
  $written = $json.Serialize($course); $reworded = 0
  foreach ($word in $look.words.PSObject.Properties) { $reworded += ([regex]::Matches($written, [regex]::Escape($word.Name))).Count; $written = $written.Replace($word.Name, $word.Value) }
  $packed = [Convert]::ToBase64String($utf8.GetBytes($written))
  $text = $text.Remove($found.Groups[1].Index, $found.Groups[1].Length).Insert($found.Groups[1].Index, $packed)
  $dataName = $data.FullName; $data.Delete()
  $writer = New-Object IO.StreamWriter($archive.CreateEntry($dataName).Open(), $utf8); $writer.Write($text); $writer.Dispose()

  $added = @()
  foreach ($file in Get-ChildItem $Assets -File | Where-Object { $_.Name -ne "header.html" }) {
    $target = $folder + "dhs/" + $file.Name
    [void][IO.Compression.ZipFileExtensions]::CreateEntryFromFile($archive, $file.FullName, $target)
    $added += $target
  }

  # A SCORM package lists its files. When this one does, list the new files too.
  $manifest = $archive.GetEntry("imsmanifest.xml")
  if ($manifest) {
    $reader = New-Object IO.StreamReader($manifest.Open(), $utf8); $xml = $reader.ReadToEnd(); $reader.Dispose()
    $close = $xml.IndexOf('</resource>')
    if ($close -gt 0 -and $xml -match '<file\s+href=') {
      $lines = ($added | ForEach-Object { "<file href=`"$_`" />" }) -join "`n      "
      $xml = $xml.Insert($close, "$lines`n    ")
      $manifest.Delete()
      $writer = New-Object IO.StreamWriter($archive.CreateEntry("imsmanifest.xml").Open(), $utf8); $writer.Write($xml); $writer.Dispose()
    }
  }
} finally { $archive.Dispose() }
"Finished: $Out ($coloured blocks coloured, $reworded phrases reworded)"
