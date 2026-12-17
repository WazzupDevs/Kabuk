// Firebase sign-in is Android only for now (src/features/auth/firebaseLogin.ts): iOS would need
// GoogleService-Info.plist, static frameworks and APNs, so its native side is not linked there and
// iOS keeps the Supabase code sign-in (docs/decisions/firebase-sms.md).
module.exports = {
  dependencies: {
    '@react-native-firebase/app': { platforms: { ios: null } },
    '@react-native-firebase/auth': { platforms: { ios: null } },
  },
};
