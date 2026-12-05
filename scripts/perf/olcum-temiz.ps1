# A clean measure of one gate state (docs/decisions/kapsul-hareket-yontemi.md): the app started
# fresh, the state opened twice (the first link after a start is sometimes not taken), then its
# native views and memory. Run after `. C:\dev\tools\env.ps1`, with Metro running.
param(
  [string]$Name = 'olcum',
  [string]$State = 'olcum%2Fkalabalik',
  [string]$Query = ''
)
$pkg = 'app.kabuk.mobile'
adb shell am force-stop $pkg
adb shell am start -a android.intent.action.VIEW -d "exp+masa://expo-development-client/?url=http%3A%2F%2F127.0.0.1%3A8081" $pkg | Out-Null
Start-Sleep 45
foreach ($n in 1, 2) {
  adb shell am start -a android.intent.action.VIEW -d "'masa:///gorsel?durum=$State&tema=light&n=$n$Query'" $pkg 2>$null | Out-Null
  Start-Sleep 20
}
$m = adb shell dumpsys meminfo $pkg
$views = ($m | Select-String 'Views:\s+(\d+)').Matches[0].Groups[1].Value
$native = ($m | Select-String 'Native Heap:\s+(\d+)').Matches[0].Groups[1].Value
$pss = ($m | Select-String 'TOTAL PSS:\s+(\d+)').Matches[0].Groups[1].Value
"{0,-22} gorunum {1,6}  yerel {2,5} MB  PSS {3,5} MB" -f $Name, $views, [math]::Round([int]$native / 1024), [math]::Round([int]$pss / 1024)
