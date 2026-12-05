# Frame times of gate states in the measuring release build (app.kabuk.mobile.olcum; docs/
# decisions/kapsul-hareket-yontemi.md): each state opened fresh, 10 s untouched, then 6 swipes;
# the app is stopped at the end (a moving scene left open slows the whole emulator).
# Run after `. C:\dev\tools\env.ps1`. -States: 'state|query' pairs, e.g. 'olcum/kalabalik|&sinir=0'.
param(
  [string[]]$States = @('olcum/kalabalik-sade|', 'olcum/kalabalik-yuz|', 'olcum/kalabalik|&sinir=0', 'olcum/kalabalik|&sinir=0&resim=1'),
  [string]$Package = 'app.kabuk.mobile.olcum',
  # A folder: a screenshot of each state after its still part, to see that it drew.
  [string]$Shots = ''
)
if ($Shots) { New-Item -ItemType Directory -Force $Shots | Out-Null }
# The last frames' timings (framestats, up to 120 frames): the main thread's part of a frame (vsync
# to its hand over to the render thread) and the render thread's. On the emulator the render
# thread's part is mostly the GPU's way to the host (goldfish pipe) and does not stand for a
# phone; the main thread runs on a real CPU and does.
function Read-Frames {
  $lines = adb shell dumpsys gfxinfo $Package framestats
  $head = $lines | Where-Object { $_ -like 'Flags,*' } | Select-Object -First 1
  if (-not $head) { return '   0 kare' }
  $cols = $head.TrimEnd(',').Split(',')
  $at = @{}; for ($i = 0; $i -lt $cols.Count; $i++) { $at[$cols[$i]] = $i }
  $ui = @(); $rt = @()
  foreach ($l in $lines) {
    if ($l -notmatch '^0,') { continue }
    $v = $l.TrimEnd(',').Split(',')
    # From when the main thread starts on the frame (not the vsync: a late render thread makes
    # it start late) to its hand over: its own work only.
    $vsync = [double]$v[$at['HandleInputStart']]
    $queued = [double]$v[$at['SyncQueued']]
    $start = [double]$v[$at['SyncStart']]
    $done = [double]$v[$at['FrameCompleted']]
    if ($queued -le 0 -or $done -le 0) { continue }
    $ui += ($queued - $vsync) / 1e6
    $rt += ($done - $start) / 1e6
  }
  if ($ui.Count -eq 0) { return '   0 kare' }
  function pct($a, $p) { $s = $a | Sort-Object; $s[[math]::Min($s.Count - 1, [math]::Floor($s.Count * $p))] }
  '{0,4} kare | ana p50 {1,5:N1} p90 {2,5:N1} | cizim p50 {3,5:N1} p90 {4,5:N1}' -f $ui.Count,
    (pct $ui 0.5), (pct $ui 0.9), (pct $rt 0.5), (pct $rt 0.9)
}
foreach ($pair in $States) {
  $state, $query = $pair.Split('|')
  adb shell am force-stop $Package
  adb shell monkey -p $Package -c android.intent.category.LAUNCHER 1 2>$null | Out-Null
  # A cold start takes longer than a link's wait: a link that comes first is lost.
  Start-Sleep 12
  # `canli=1`: the state's motion runs as in the app (the gate holds it still for its shots).
  $uri = 'masa:///gorsel?durum=' + [uri]::EscapeDataString($state) + '&tema=light&canli=1' + $query
  foreach ($n in 1, 2) {
    adb shell am start -a android.intent.action.VIEW -d "'$uri&n=$n'" $Package 2>$null | Out-Null
    Start-Sleep 6
  }
  adb shell dumpsys gfxinfo $Package reset | Out-Null
  Start-Sleep 10
  $still = Read-Frames
  if ($Shots) {
    adb shell screencap -p /sdcard/olcum.png
    adb pull /sdcard/olcum.png ("$Shots\" + (("$state$query") -replace '[^\w-]', '_') + '.png') | Out-Null
  }
  adb shell dumpsys gfxinfo $Package reset | Out-Null
  foreach ($i in 1..3) {
    adb shell input swipe 540 1700 540 700 250; Start-Sleep -Milliseconds 800
    adb shell input swipe 540 700 540 1700 250; Start-Sleep -Milliseconds 800
  }
  $moving = Read-Frames
  '{0,-32} bos: {1} | kaydirma: {2}' -f "$state$query", $still, $moving
}
adb shell am force-stop $Package
