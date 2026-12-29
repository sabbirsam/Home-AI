# First time on a laptop: opens port 8787 for the home Wi-Fi and starts Home AI with Windows.
$ErrorActionPreference = 'Stop'; $here = Split-Path -Parent $MyInvocation.MyCommand.Path; $node = Join-Path $here 'runtime\node.exe'
try {
  Get-NetFirewallRule -DisplayName 'Home AI' -ErrorAction SilentlyContinue | Remove-NetFirewallRule
  # an earlier "Cancel" in the question of Windows leaves a rule that blocks this program
  Get-NetFirewallApplicationFilter -Program $node -ErrorAction SilentlyContinue | Get-NetFirewallRule | Where-Object { $_.Action -eq 'Block' } | Remove-NetFirewallRule
  New-NetFirewallRule -DisplayName 'Home AI' -Direction Inbound -Program $node -Protocol TCP -LocalPort 8787 -Action Allow -Profile Private -RemoteAddress LocalSubnet | Out-Null
  Write-Host 'Done: devices in your home Wi-Fi may open Home AI.'
  $p = Get-NetConnectionProfile | Where-Object { $_.IPv4Connectivity -ne 'Disconnected' }
  foreach ($x in $p) { if ($x.NetworkCategory -eq 'Public') { Write-Host "`n'$($x.Name)' is set to Public in Windows, so other devices cannot reach this laptop."; $a = Read-Host 'Is this your own home Wi-Fi? Type yes to set it to Private'; if ($a -match '^(y|yes)$') { Set-NetConnectionProfile -InterfaceIndex $x.InterfaceIndex -NetworkCategory Private; Write-Host 'Done.' } } }
} catch { Write-Host "It did not work: $($_.Exception.Message)" }
Read-Host "`nPress Enter to close"
