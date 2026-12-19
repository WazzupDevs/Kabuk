#!/usr/bin/env bash
# The iOS run (.github/workflows/e2e-ios.yml) on the Mac: boots an iPhone simulator, installs the
# app and runs the shard's flows one by one (not the shard file at once), so a flow that fails on
# iOS does not hide the ones after it. Every flow's result goes to the job summary; the screenshots
# go to the artifact and, small, into the job's log as `SHOT <shard>/<flow>/<name> <base64 jpeg>`
# lines (the artifact store is not reachable from every environment that reads the run).
# Env: APP (the .app), FLOW (e2e/maestro/shard-<n>.yaml), SHARD, OUT, INSIDE_LAT/INSIDE_LNG,
# OUTSIDE_LAT/OUTSIDE_LNG.
set -uo pipefail
mkdir -p "$OUT"
export MAESTRO_DRIVER_STARTUP_TIMEOUT=${MAESTRO_DRIVER_STARTUP_TIMEOUT:-240000}

# The newest iOS runtime's plain or Pro iPhone.
udid=$(xcrun simctl list devices available -j | node -e '
  let s = ""; process.stdin.on("data", (d) => (s += d)).on("end", () => {
    const rt = Object.entries(JSON.parse(s).devices)
      .filter(([k, v]) => /iOS/.test(k) && v.some((d) => /^iPhone/.test(d.name)))
      .sort(([a], [b]) => a.localeCompare(b, "en", { numeric: true }));
    const [key, list] = rt.at(-1);
    const d = list.find((d) => /^iPhone \d+ Pro$/.test(d.name)) ??
      list.find((d) => /^iPhone \d+$/.test(d.name)) ?? list.find((d) => /^iPhone/.test(d.name));
    console.error(`simulator: ${d.name}, ${key}`);
    console.log(d.udid);
  });')
test -n "$udid" || { echo "no iPhone simulator"; exit 1; }
xcrun simctl boot "$udid"
xcrun simctl bootstatus "$udid" -b
xcrun simctl ui "$udid" appearance light
# As on the Android emulator (animations off, which the app reads as reduce motion).
xcrun simctl spawn "$udid" defaults write com.apple.Accessibility ReduceMotionEnabled -bool true || true
xcrun simctl install "$udid" "$APP"
xcrun simctl spawn "$udid" log stream --level error --style compact \
  --predicate 'process == "skall"' > "$OUT/simulator.log" 2>&1 &
logpid=$!

summary="$OUT/summary.md"
{
  echo "### iOS, parça $SHARD"
  echo
  echo "| Akış | Sonuç | Düşen adım |"
  echo "| --- | --- | --- |"
} > "$summary"

# The flows as written for Android, with one change for iOS: `hideKeyboard` runs on Android only.
# iOS's number pad has no key that closes it, and Maestro fails the step there ("Couldn't hide the
# keyboard", #838's fourth run); the buttons the flows tap next stay visible above the keyboard.
# `back` and `pressKey: back` (Android's back key; Maestro does nothing with them on iOS) become
# the page's own back button ("Geri", its label) where one is on screen, else iOS's own back: a
# swipe from the screen's left edge (the swipe alone sometimes left Ayarlar open, #838's 19 Aralık
# run). A menu, sheet or dialog that only Android's key closes stays open, and the flow fails there.
flowdir="${RUNNER_TEMP:-/tmp}/maestro-ios"
rm -rf "$flowdir"
cp -R e2e/maestro "$flowdir"
find "$flowdir" -name '*.yaml' -exec perl -i -pe \
  's/^(\s*)- hideKeyboard\s*$/$1- runFlow:\n$1    when:\n$1      platform: Android\n$1    commands:\n$1      - hideKeyboard\n/' {} +
find "$flowdir" -name '*.yaml' -exec perl -i -pe \
  's/^(\s*)- (back|pressKey: back)\s*$/$1- runFlow:\n$1    when:\n$1      visible: Geri\n$1    commands:\n$1      - tapOn: Geri\n$1- runFlow:\n$1    when:\n$1      notVisible: Geri\n$1    commands:\n$1      - swipe:\n$1          start: 1%, 50%\n$1          end: 80%, 50%\n$1          duration: 400\n/' {} +
# A tap on the tab bar is sometimes lost on iOS (#838's runs, 19 Aralık: Profil and Mekan stayed
# shut; a shrunk bar takes the first tap to open): tapped again, up to twice, while the tab is not
# the selected one (the buttons say so, accessibilityState).
find "$flowdir" -name '*.yaml' -exec perl -0777 -i -pe \
  's/^([ \t]*)- tapOn:\n\1    id: (tab-[a-z]+)\n/$1- tapOn:\n$1    id: $2\n$1- repeat:\n$1    times: 2\n$1    while:\n$1      notVisible:\n$1        id: $2\n$1        selected: true\n$1    commands:\n$1      - waitForAnimationToEnd\n$1      - tapOn:\n$1          id: $2\n/mg' {} +
echo "tab taps made retrying: $(grep -rc 'selected: true' "$flowdir" | awk -F: '{ s += $2 } END { print s }')"
echo "back steps made edge swipes: $(grep -rc 'start: 1%, 50%' "$flowdir" | awk -F: '{ s += $2 } END { print s }')"
echo "hideKeyboard steps made Android-only: $(grep -rc 'platform: Android' "$flowdir" | awk -F: '{ s += $2 } END { print s }')"

status=0
flows=$(sed -nE 's/^- runFlow: (flows\/[^ ]+\.yaml)$/\1/p' "$FLOW")
for f in $flows; do
  name=$(basename "$f" .yaml)
  dir="$OUT/$name"
  mkdir -p "$dir/screenshots" "$dir/maestro"
  echo "::group::$name"
  # Maestro's driver on the simulator can miss its start-up window on a busy runner (#838's
  # second run, shard 2): then, and only then, the flow is run once more.
  for attempt in 1 2; do
    maestro --device "$udid" test "$flowdir/$f" \
      --test-output-dir "$dir/screenshots" \
      -e INSIDE_LAT="$INSIDE_LAT" -e INSIDE_LNG="$INSIDE_LNG" \
      -e OUTSIDE_LAT="$OUTSIDE_LAT" -e OUTSIDE_LNG="$OUTSIDE_LNG" \
      -e SCHEME=light \
      --format junit --output "$dir/report.xml" \
      --debug-output "$dir/maestro" > "$dir/console.txt" 2>&1
    rc=$?
    if [ "$rc" -eq 0 ] || ! grep -q 'IOSDriverTimeoutException' "$dir/console.txt"; then break; fi
    echo "Maestro's iOS driver did not start: $name once more"
    cp "$dir/console.txt" "$dir/console-driver-timeout.txt"
  done
  tail -n 60 "$dir/console.txt"
  step=""
  if [ "$rc" -ne 0 ]; then
    status=1
    # Maestro's own line for the failing step.
    step=$(grep -m1 -E '\[Failed\]' "$dir/console.txt" | sed -E 's/.*\[Failed\] //' | head -c 300)
    echo "--- failed step: $step"
    echo "--- screen (id | text)"
    maestro --device "$udid" hierarchy 2> /dev/null | jq -r '
      .. | objects | select(.attributes?) | .attributes
      | [(."resource-id" // ""), (.accessibilityText // .text // "")] | select(.[0] != "" or .[1] != "")
      | join(" | ")' 2> /dev/null | head -n 80 || true
  fi
  result=$([ "$rc" -eq 0 ] && echo "geçti" || echo "düştü")
  printf '| %s | %s | %s |\n' "$name" "$result" "$(echo "$step" | tr '|\n' '/ ' | sed 's/`//g')" >> "$summary"
  echo "::endgroup::"
done

kill "$logpid" 2> /dev/null || true
# The app's crash reports, if any (a native crash, a fatal JS error in release).
mkdir -p "$OUT/crashes"
find "$HOME/Library/Logs/DiagnosticReports" -name 'skall*' -exec cp {} "$OUT/crashes/" \; 2> /dev/null || true
crashes=$(find "$OUT/crashes" -type f | wc -l | tr -d ' ')
{
  echo
  echo "- Uygulama çökme raporu: $crashes"
} >> "$summary"
if [ "$crashes" -gt 0 ]; then
  echo "::group::crash reports"
  for c in "$OUT"/crashes/*; do echo "== $c"; head -c 6000 "$c"; echo; done
  echo "::endgroup::"
fi
echo "::group::simulator log (errors, last 200)"
tail -n 200 "$OUT/simulator.log"
echo "::endgroup::"

# Every screenshot (the flows' own and Maestro's at a failure), small, into the log.
echo "::group::screenshots (base64)"
mkdir -p "$OUT/small"
find "$OUT" -name '*.png' -not -path "$OUT/small/*" | sort | while read -r p; do
  rel=${p#"$OUT"/}
  key="$SHARD/$(echo "$rel" | sed -E 's#/(screenshots|maestro)/#/#; s#\.png$##' | tr ' ' '_')"
  jpg="$OUT/small/$(echo "$key" | tr '/' '_').jpg"
  sips -s format jpeg -s formatOptions 55 -Z 900 "$p" --out "$jpg" > /dev/null 2>&1 || continue
  echo "SHOT $key $(base64 -i "$jpg" | tr -d '\n')"
done
echo "::endgroup::"

cat "$summary" >> "${GITHUB_STEP_SUMMARY:-/dev/null}"
cat "$summary"
exit "$status"
