#!/usr/bin/env bash
# The iOS run only (.github/workflows/e2e-ios.yml, second pass): placeholder Firebase files, so
# React Native Firebase is linked on iOS (react-native.config.js, app.config.ts → firebaseIos)
# and the flows get past the phone screen. Without the files the first iOS run closed the app
# there: firebaseLogin.ts imports @react-native-firebase/app, whose native module is not linked
# ("Native module NativeRNFBTurboApp is not registered"). The values are well-formed and point
# nowhere; the local stack answers `login` with the Supabase code (no LOGIN_MODE), so Firebase
# never sends anything. Firebase checks only their form (the API key starts with A and is 39
# characters). Never in a real build.
set -euo pipefail
cd apps/mobile
test ! -e GoogleService-Info.plist && test ! -e google-services.json
cat > GoogleService-Info.plist << 'EOF'
<?xml version="1.0" encoding="UTF-8"?>
<!DOCTYPE plist PUBLIC "-//Apple//DTD PLIST 1.0//EN" "http://www.apple.com/DTDs/PropertyList-1.0.dtd">
<plist version="1.0">
<dict>
  <key>API_KEY</key><string>Ae2e-placeholder-not-a-key-000000000000</string>
  <key>GCM_SENDER_ID</key><string>123456789012</string>
  <key>PLIST_VERSION</key><string>1</string>
  <key>BUNDLE_ID</key><string>app.kabuk.mobile</string>
  <key>PROJECT_ID</key><string>skall-e2e-placeholder</string>
  <key>STORAGE_BUCKET</key><string>skall-e2e-placeholder.appspot.com</string>
  <key>IS_ADS_ENABLED</key><false/>
  <key>IS_ANALYTICS_ENABLED</key><false/>
  <key>IS_APPINVITE_ENABLED</key><false/>
  <key>IS_GCM_ENABLED</key><true/>
  <key>IS_SIGNIN_ENABLED</key><true/>
  <key>GOOGLE_APP_ID</key><string>1:123456789012:ios:0000000000000000000000</string>
</dict>
</plist>
EOF
cat > google-services.json << 'EOF'
{
  "project_info": {
    "project_number": "123456789012",
    "project_id": "skall-e2e-placeholder",
    "storage_bucket": "skall-e2e-placeholder.appspot.com"
  },
  "client": [
    {
      "client_info": {
        "mobilesdk_app_id": "1:123456789012:android:0000000000000000000000",
        "android_client_info": { "package_name": "app.kabuk.mobile" }
      },
      "api_key": [{ "current_key": "Ae2e-placeholder-not-a-key-000000000000" }]
    }
  ],
  "configuration_version": "1"
}
EOF
echo "placeholder Firebase files written"
