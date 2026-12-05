# Frame times of every gate state (the goal: no screen over 16 ms a frame; docs/decisions/
# kapsul-hareket-yontemi.md): each state of the gate's registry opened in turn in the measuring
# release build (app.kabuk.mobile.olcum, built with EXPO_PUBLIC_APP_ENV=e2e), measured 5 s
# untouched and over 4 swipes; a table worst first, and a CSV. Run after `. C:\dev\tools\env.ps1`.
param(
  [string]$Package = 'app.kabuk.mobile.olcum',
  [string]$Filter = '',
  [string]$Out = 'C:\dev\Kabuk\.yerel-goruntu\kare-tarama.csv'
)
$registry = Get-Content -Raw 'C:\dev\Kabuk\apps\mobile\src\features\design\gorsel\registry.tsx'
$states = [regex]::Matches($registry, "(?m)^\s+'([a-z0-9][a-z0-9/\-]*)':\s*\{") |
  ForEach-Object { $_.Groups[1].Value } | Where-Object { $_ -like "*$Filter*" } | Select-Object -Unique

function Read-Frames($label) {
  $g = adb shell dumpsys gfxinfo $Package
  function n($l) {
    $m = ($g | Select-String "$l\s*:?\s*(\d+)").Matches
    if ($m.Count) { [int]$m[0].Groups[1].Value } else { -1 }
  }
  $count = n 'Total frames rendered'
  # No frame drawn (a still screen): the percentiles gfxinfo prints then mean nothing.
  if ($count -le 0) { return [pscustomobject]@{ kare = 0; p50 = 0; p90 = 0; p99 = 0 } }
  [pscustomobject]@{ kare = $count; p50 = n '50th percentile'; p90 = n '90th percentile'; p99 = n '99th percentile' }
}

adb shell am force-stop $Package
adb shell monkey -p $Package -c android.intent.category.LAUNCHER 1 2>$null | Out-Null
Start-Sleep 8
$rows = foreach ($s in $states) {
  $uri = 'masa:///gorsel?durum=' + [uri]::EscapeDataString($s) + '&tema=light'
  adb shell am start -a android.intent.action.VIEW -d "'$uri'" $Package 2>$null | Out-Null
  Start-Sleep 6
  adb shell dumpsys gfxinfo $Package reset | Out-Null
  Start-Sleep 5
  $still = Read-Frames
  adb shell dumpsys gfxinfo $Package reset | Out-Null
  foreach ($i in 1..2) {
    adb shell input swipe 540 1700 540 700 250; Start-Sleep -Milliseconds 700
    adb shell input swipe 540 700 540 1700 250; Start-Sleep -Milliseconds 700
  }
  $moving = Read-Frames
  $row = [pscustomobject]@{
    durum = $s
    bos_kare = $still.kare; bos_p50 = $still.p50; bos_p90 = $still.p90
    kay_kare = $moving.kare; kay_p50 = $moving.p50; kay_p90 = $moving.p90; kay_p99 = $moving.p99
  }
  "{0,-40} bos {1,4} kare p50 {2,4} p90 {3,4} | kaydirma {4,4} kare p50 {5,4} p90 {6,4} p99 {7,4}" -f $s,
    $row.bos_kare, $row.bos_p50, $row.bos_p90, $row.kay_kare, $row.kay_p50, $row.kay_p90, $row.kay_p99 | Write-Host
  $row
}
$rows | Export-Csv -NoTypeInformation -Encoding UTF8 $Out
''
'En kotuden (kaydirma p90, sonra bos p90):'
$rows | Sort-Object @{ Expression = { [math]::Max($_.kay_p90, $_.bos_p90) }; Descending = $true } |
  Select-Object -First 25 | Format-Table -AutoSize | Out-String -Width 200
