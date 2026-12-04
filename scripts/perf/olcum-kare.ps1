# Frame times of one gate state while it stands still (docs/decisions/kapsul-hareket-yontemi.md):
# the app started fresh, the state opened twice, then 10 s untouched and gfxinfo. A still screen
# should draw few frames, each under 16 ms. Run after `. C:\dev\tools\env.ps1`, with Metro running.
param(
  [string]$Name = 'olcum',
  [string]$State = 'olcum%2Fkalabalik-sade',
  [string]$Query = '',
  [int]$Wait = 45
)
$pkg = 'app.kabuk.mobile'
adb shell am force-stop $pkg
adb shell am start -a android.intent.action.VIEW -d "exp+masa://expo-development-client/?url=http%3A%2F%2F127.0.0.1%3A8081" $pkg | Out-Null
Start-Sleep $Wait
foreach ($n in 1, 2) {
  adb shell am start -a android.intent.action.VIEW -d "'masa:///gorsel?durum=$State&tema=light&n=$n$Query'" $pkg 2>$null | Out-Null
  Start-Sleep 15
}
adb shell dumpsys gfxinfo $pkg reset | Out-Null
Start-Sleep 10
$g = adb shell dumpsys gfxinfo $pkg
function Get-Num($label) { ($g | Select-String "$label\s*:?\s*(\d+)").Matches[0].Groups[1].Value }
"{0,-26} kare {1,5}  p50 {2,4} ms  p90 {3,4} ms  p99 {4,4} ms  gpu50 {5,4} ms  yavas-UI {6,4}  yavas-cizim {7,4}" -f $Name,
  (Get-Num 'Total frames rendered'), (Get-Num '50th percentile'), (Get-Num '90th percentile'),
  (Get-Num '99th percentile'), (Get-Num '50th gpu percentile'), (Get-Num 'Number Slow UI thread'),
  (Get-Num 'Number Slow issue draw commands')
