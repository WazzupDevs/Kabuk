// Firebase's phone sign-in (src/features/auth/firebaseLogin.ts) on iOS needs Firebase's
// GoogleService-Info.plist (app.config.ts → firebaseIos, GOOGLE_SERVICE_INFO_PLIST). Without it React
// Native Firebase is not linked on iOS (its Swift packages would want dynamic frameworks for
// nothing) and iOS signs in with the Supabase code (docs/decisions/firebase-sms.md).
const { existsSync } = require('node:fs');
const { resolve } = require('node:path');

const plist = process.env.GOOGLE_SERVICE_INFO_PLIST ?? './GoogleService-Info.plist';
const googleServices = process.env.GOOGLE_SERVICES_JSON ?? './google-services.json';
const iosFirebase =
  existsSync(resolve(__dirname, plist)) && existsSync(resolve(__dirname, googleServices));
const ios = iosFirebase ? {} : { platforms: { ios: null } };

module.exports = {
  dependencies: {
    '@react-native-firebase/app': ios,
    '@react-native-firebase/auth': ios,
  },
};
