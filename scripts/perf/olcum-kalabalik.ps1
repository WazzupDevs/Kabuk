# Measuring the crowded venue chat (docs/decisions/kapsul-hareket-yontemi.md) on the emulator or a
# phone: opens `olcum/kalabalik` with the given extra query, lets it settle, measures 10 s standing
# and 12 flings, and prints the frame and memory figures. Run after `. C:\dev\tools\env.ps1`.
param(
  [string]$Name = 'olcum',
  [string]$Query = '',
  [int]$Settle = 20
)
$pkg = 'app.kabuk.mobile'
$n = Get-Random -Maximum 100000
$url = "masa:///gorsel?durum=olcum%2Fkalabalik&tema=light&n=$n$Query"
adb shell am start -a android.intent.action.VIEW -d "'$url'" $pkg | Out-Null
Start-Sleep $Settle

function Frames([string]$label) {
  $g = adb shell dumpsys gfxinfo $pkg
  $total = ($g | Select-String 'Total frames rendered: (\d+)').Matches[0].Groups[1].Value
  $jank = ($g | Select-String 'Janky frames: (\d+) \(([\d.]+)%\)').Matches[0]
  $p50 = ($g | Select-String '50th percentile: (\d+)ms').Matches[0].Groups[1].Value
  $p90 = ($g | Select-String '90th percentile: (\d+)ms').Matches[0].Groups[1].Value
  $p99 = ($g | Select-String '99th percentile: (\d+)ms').Matches[0].Groups[1].Value
  "{0,-10} kare {1,5}  gec {2,4} (%{3,5})  p50 {4,3} ms  p90 {5,3} ms  p99 {6,3} ms" -f $label, $total, $jank.Groups[1].Value, $jank.Groups[2].Value, $p50, $p90, $p99
}

# Standing: the faces' and balloons' motion alone.
adb shell dumpsys gfxinfo $pkg reset | Out-Null
Start-Sleep 10
$stand = Frames 'durgun'

# Scrolling: 12 flings, up into the older messages and back down.
adb shell dumpsys gfxinfo $pkg reset | Out-Null
for ($i = 0; $i -lt 6; $i++) { adb shell input swipe 540 700 540 1900 180; Start-Sleep -Milliseconds 700 }
for ($i = 0; $i -lt 6; $i++) { adb shell input swipe 540 1900 540 700 180; Start-Sleep -Milliseconds 700 }
Start-Sleep 2
$scroll = Frames 'kaydirma'

$m = adb shell dumpsys meminfo $pkg
$gl = ($m | Select-String 'GL mtrack\s+(\d+)').Matches
$gfx = ($m | Select-String 'Graphics:\s+(\d+)').Matches
$tot = ($m | Select-String 'TOTAL PSS:\s+(\d+)').Matches
"== $Name"
$stand
$scroll
"bellek     PSS {0} MB  Graphics {1} MB  GL {2} MB" -f [math]::Round([int]$tot[0].Groups[1].Value / 1024), [math]::Round([int]$gfx[0].Groups[1].Value / 1024), $(if ($gl.Count) { [math]::Round([int]$gl[0].Groups[1].Value / 1024) } else { '-' })
