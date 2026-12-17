#!/usr/bin/env bash
# The iOS run only (.github/workflows/e2e-ios.yml), after `expo prebuild --platform ios`: the
# simulator app talks to the local stack over plain HTTP at 127.0.0.1 (scripts/e2e/ios/
# tunnel-proxy.mjs) and never fetches an OTA update; the iOS twin of scripts/e2e/patch-android.sh.
set -euo pipefail
cd apps/mobile/ios
plist=$(find . -maxdepth 2 -name Info.plist -not -path './Pods/*' | head -n 1)
expo=$(find . -maxdepth 3 -name Expo.plist -not -path './Pods/*' | head -n 1)
test -n "$plist" && test -n "$expo"
pb=/usr/libexec/PlistBuddy
"$pb" -c 'Delete :NSAppTransportSecurity' "$plist" 2> /dev/null || true
"$pb" -c 'Add :NSAppTransportSecurity dict' "$plist"
"$pb" -c 'Add :NSAppTransportSecurity:NSAllowsLocalNetworking bool true' "$plist"
"$pb" -c 'Add :NSAppTransportSecurity:NSAllowsArbitraryLoads bool true' "$plist"
"$pb" -c 'Delete :EXUpdatesEnabled' "$expo" 2> /dev/null || true
"$pb" -c 'Add :EXUpdatesEnabled bool false' "$expo"
echo "$plist, $expo patched"
