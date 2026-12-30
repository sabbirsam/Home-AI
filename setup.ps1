# First time on a laptop, and after a change of the port: opens the port of Home AI (8787 if none was chosen) for the home Wi-Fi.
# -Forget: takes every rule about this program away and makes none, for Reset.exe.
# -Private: the person said that this is the own home network. -Quiet: started by Home AI.exe, which tells the result itself.
param([int]$Port = 0, [switch]$Private, [switch]$Quiet, [switch]$Forget)
$ErrorActionPreference = 'Stop'; $here = Split-Path -Parent $MyInvocation.MyCommand.Path; $node = Join-Path $here 'runtime\node.exe'
if (-not $Port) { $f = Join-Path $here 'data\port'; if (Test-Path -LiteralPath $f) { $Port = [int](Get-Content -LiteralPath $f -TotalCount 1) } else { $Port = 8787 } }
try {
  if ($Forget) { Get-NetFirewallApplicationFilter -Program $node -ErrorAction SilentlyContinue | Get-NetFirewallRule | Remove-NetFirewallRule; Write-Host 'Done.'; exit 0 }
  Get-NetFirewallRule -DisplayName 'Home AI' -ErrorAction SilentlyContinue | Remove-NetFirewallRule
  # an earlier "Cancel" in the question of Windows leaves a rule that blocks this program
  Get-NetFirewallApplicationFilter -Program $node -ErrorAction SilentlyContinue | Get-NetFirewallRule | Where-Object { $_.Action -eq 'Block' } | Remove-NetFirewallRule
  New-NetFirewallRule -DisplayName 'Home AI' -Direction Inbound -Program $node -Protocol TCP -LocalPort $Port -Action Allow -Profile Private -RemoteAddress LocalSubnet | Out-Null
  Write-Host 'Done: devices in your home Wi-Fi may open Home AI.'
  $p = Get-NetConnectionProfile | Where-Object { $_.IPv4Connectivity -ne 'Disconnected' }
  foreach ($x in $p) { if ($x.NetworkCategory -eq 'Public') { Write-Host "`n'$($x.Name)' is set to Public in Windows, so other devices cannot reach this laptop."; $a = if ($Private) { 'yes' } elseif ($Quiet) { 'no' } else { Read-Host 'Is this your own home Wi-Fi? Type yes to set it to Private' }; if ($a -match '^(y|yes)$') { Set-NetConnectionProfile -InterfaceIndex $x.InterfaceIndex -NetworkCategory Private; Write-Host 'Done.' } } }
} catch { Write-Host "It did not work: $($_.Exception.Message)"; if ($Quiet) { exit 1 } }
if (-not $Quiet) { Read-Host "`nPress Enter to close" }
