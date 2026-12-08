# AutoBrowser installer for Windows. Verifies the release signature before installing.
$ErrorActionPreference = "Stop"
$key = "ssh-ed25519 AAAAC3NzaC1lZDI1NTE5AAAAIL821GF2jC5Y1M279HNAoTsbWSdvK/1CgNMs9zjuIcVD"
$base = "https://github.com/mkalmousli/AutoBrowser/releases/latest/download"

function Install-AutoBrowser {
  $dir = Join-Path $env:LOCALAPPDATA "AutoBrowser"
  foreach ($tool in "node", "tar", "ssh-keygen") {
    if (-not (Get-Command $tool -ErrorAction SilentlyContinue)) { throw "$tool is required" }
  }
  if ((Test-Path $dir) -and -not (Test-Path "$dir\.managed") -and (Get-ChildItem $dir)) {
    throw "$dir exists and was not made by this installer"
  }
  $tmp = Join-Path $env:TEMP ("abr-" + [guid]::NewGuid())
  New-Item -ItemType Directory $tmp | Out-Null
  try {
    foreach ($file in "autobrowser.tar.gz", "autobrowser.tar.gz.sig") {
      Invoke-WebRequest "$base/$file" -OutFile "$tmp\$file" -UseBasicParsing
    }
    Set-Content "$tmp\signers" "mkalmousli $key" -Encoding Ascii
    # cmd redirects the raw bytes; a PowerShell pipe would alter them.
    $check = "ssh-keygen -Y verify -f signers -I mkalmousli -n autobrowser " +
      "-s autobrowser.tar.gz.sig < autobrowser.tar.gz"
    Push-Location $tmp
    try { cmd /c $check | Out-Null } finally { Pop-Location }
    if ($LASTEXITCODE -ne 0) { throw "signature check failed; nothing was installed" }

    New-Item -ItemType Directory $dir -Force | Out-Null
    tar -xzf "$tmp\autobrowser.tar.gz" -C $dir
    New-Item -ItemType File "$dir\.managed" -Force | Out-Null
  } finally {
    Remove-Item $tmp -Recurse -Force
  }
  Set-Content "$dir\abr.cmd" "@node `"%~dp0cli\abr.js`" %*" -Encoding Ascii
  $path = [Environment]::GetEnvironmentVariable("Path", "User")
  if (($path -split ";") -notcontains $dir) {
    [Environment]::SetEnvironmentVariable("Path", "$path;$dir", "User")
  }
  node "$dir\cli\abr.js" install --keep-banner
  Write-Host "installed in $dir"
  Write-Host "after loading the extension, copy its ID from the popup and run:"
  Write-Host "  abr install --keep-banner --id <ID>   (in a new terminal)"
}

Install-AutoBrowser
