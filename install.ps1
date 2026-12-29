# Gets what is too big for GitHub: Node.js (always) and, with -Voice, the parts for hearing and speaking.
#   powershell -ExecutionPolicy Bypass -File install.ps1
#   powershell -ExecutionPolicy Bypass -File install.ps1 -Voice
# Every file is checked against its known fingerprint before it is used.
param([switch]$Voice, [string]$To = $PSScriptRoot)
$ErrorActionPreference = 'Stop'; $ProgressPreference = 'SilentlyContinue'; [Net.ServicePointManager]::SecurityProtocol = 'Tls12'
function Get-Checked([string]$Url, [string]$File, [string]$Hash) {
  if (Test-Path -LiteralPath $File) { if ((Get-FileHash -LiteralPath $File -Algorithm SHA256).Hash -eq $Hash) { return } }
  Write-Host "Getting $Url"; $t = "$File.part"; (New-Object Net.WebClient).DownloadFile($Url, $t)
  if ((Get-FileHash -LiteralPath $t -Algorithm SHA256).Hash -ne $Hash) { Remove-Item -LiteralPath $t; throw "The file from $Url is damaged or was changed. Nothing was installed from it." }
  Move-Item -LiteralPath $t -Destination $File -Force
}
$run = Join-Path $To 'runtime'; New-Item -ItemType Directory -Force $run | Out-Null
Get-Checked 'https://nodejs.org/dist/v26.15.1/win-x64/node.exe' (Join-Path $run 'node.exe') 'b1ace379282a421fdd144e7b4b6870bec23daba268f8919e3405b307d7c5500e'
Write-Host 'Node.js is there.'
if ($Voice) {
  $v = Join-Path $To 'voice'; $tmp = Join-Path $v 'parts'; New-Item -ItemType Directory -Force $tmp | Out-Null; $tar = Join-Path $env:SystemRoot 'System32\tar.exe'; $r = 'https://github.com/k2-fsa/sherpa-onnx/releases/download/'
  $parts = @(
    @('hear', 'asr-models/sherpa-onnx-nemotron-3.5-asr-streaming-0.6b-560ms-int8-2026-06-11.tar.bz2', 'c6bf5e0df765f9d5b43bc9e0536d4b4b3e7d40bdf5ecf13e45f134c51c05ae3a'),
    @('hear-bn', 'asr-models/sherpa-onnx-streaming-zipformer-bn-vosk-2026-02-09.tar.bz2', '1bc89d81ee33ba7ddef8454736aeeb55e3cc1593274272485c6da342202b4b18'),
    @('speak', 'tts-models/sherpa-onnx-supertonic-3-tts-int8-2026-05-11.tar.bz2', '82fa96f91c4ef8abaae3a14a3f4153facf88bed821d1f7331cec2700f432c427'),
    @('speak-bn', 'tts-models/vits-coqui-bn-custom_female.tar.bz2', 'a03292d7da03650e892bb1989b40dc2c62574c0d6c34c8bef185fbb3151417a1'))
  foreach ($p in $parts) { $d = Join-Path $v $p[0]; if (Test-Path (Join-Path $d 'tokens.txt')) { continue }; if ($p[0] -eq 'speak' -and (Test-Path (Join-Path $d 'voice.bin'))) { continue }; $f = Join-Path $tmp ($p[1].Split('/')[1]); Get-Checked ($r + $p[1]) $f $p[2]; New-Item -ItemType Directory -Force $d | Out-Null; & $tar -xf $f -C $d --strip-components 1; if ($LASTEXITCODE) { throw "$($p[0]) could not be unpacked." }; Remove-Item -LiteralPath $f; Write-Host "$($p[0]) is there." }
  foreach ($e in @(@('sherpa-onnx-node', '0e843137db4beaf61519041dbb3e319055e1c5e6f89f89f47fe69f8f3a806c8a'), @('sherpa-onnx-win-x64', 'c06fd841b2b3c62b2c4f31b47a5262c4924d30872c2f4b6ba415f8cc40e44cee'))) { $d = Join-Path $v "engine\node_modules\$($e[0])"; if (Test-Path (Join-Path $d 'package.json')) { continue }; $f = Join-Path $tmp "$($e[0]).tgz"; Get-Checked "https://registry.npmjs.org/$($e[0])/-/$($e[0])-2.0.4.tgz" $f $e[1]; New-Item -ItemType Directory -Force $d | Out-Null; & $tar -xf $f -C $d --strip-components 1; if ($LASTEXITCODE) { throw "$($e[0]) could not be unpacked." }; Remove-Item -LiteralPath $f }
  Write-Host 'The voice is there.'
}
Write-Host 'Ready. Start "Home AI.exe".'
