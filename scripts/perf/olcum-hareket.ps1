# Whether each capsule of a stress grid moves: two raw screenshots 0.3 s apart, then how many of the
# grid's cells changed (docs/decisions/kapsul-hareket-yontemi.md → Stres). Run after
# `. C:\dev\tools\env.ps1`. -State: 'state|query'.
param([string]$State, [int]$Count = 48, [string]$Package = 'app.kabuk.mobile.olcum')
$state, $query = $State.Split('|')
adb shell am force-stop $Package
adb shell monkey -p $Package -c android.intent.category.LAUNCHER 1 2>$null | Out-Null
Start-Sleep 12
$uri = 'masa:///gorsel?durum=' + [uri]::EscapeDataString($state) + '&tema=light&canli=1' + $query
foreach ($n in 1, 2) {
  adb shell am start -a android.intent.action.VIEW -d "'$uri&n=$n'" $Package 2>$null | Out-Null
  Start-Sleep 6
}
adb shell "screencap /sdcard/a.raw; sleep 0.3; screencap /sdcard/b.raw"
$dir = 'C:\dev\cache\hareket'
New-Item -ItemType Directory -Force $dir | Out-Null
adb pull /sdcard/a.raw "$dir\a.raw" | Out-Null
adb pull /sdcard/b.raw "$dir\b.raw" | Out-Null
adb shell am force-stop $Package
python "$PSScriptRoot\olcum-hareket.py" "$dir\a.raw" "$dir\b.raw" $Count
