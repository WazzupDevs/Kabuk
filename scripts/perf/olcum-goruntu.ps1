# A screenshot of gate states in the measuring release build (app.kabuk.mobile.olcum), to see that
# each way draws before it is measured (docs/decisions/kapsul-hareket-yontemi.md → Stres).
# Run after `. C:\dev\tools\env.ps1`. -States: 'state|query' pairs; -Out: the folder for the PNGs.
param(
  [string[]]$States,
  [string]$Out = 'C:\dev\cache\stres-goruntu',
  [string]$Package = 'app.kabuk.mobile.olcum'
)
New-Item -ItemType Directory -Force $Out | Out-Null
foreach ($pair in $States) {
  $state, $query = $pair.Split('|')
  adb shell am force-stop $Package
  adb shell monkey -p $Package -c android.intent.category.LAUNCHER 1 2>$null | Out-Null
  Start-Sleep 6
  $uri = 'masa:///gorsel?durum=' + [uri]::EscapeDataString($state) + '&tema=light&canli=1' + $query
  foreach ($n in 1, 2) {
    adb shell am start -a android.intent.action.VIEW -d "'$uri&n=$n'" $Package 2>$null | Out-Null
    Start-Sleep 6
  }
  $name = ($state + $query) -replace '[^\w-]', '_'
  # Through a file on the device: PowerShell 5.1's redirection would garble the PNG's bytes.
  adb shell screencap -p /sdcard/olcum.png
  adb pull /sdcard/olcum.png "$Out\$name.png" | Out-Null
}
adb shell am force-stop $Package
