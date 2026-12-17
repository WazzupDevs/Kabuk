// Dynamic Expo config on top of app.json.
// - EAS_PROJECT_ID: the Expo project (@wazzupdevs/masa), fixed here rather than read from the
//   environment (push token registration and OTA updates use it).
// - GOOGLE_SERVICES_JSON: path to Firebase's google-services.json (default ./google-services.json);
//   added to the Android build only when the file exists.
// - GOOGLE_SERVICE_INFO_PLIST: path to Firebase's GoogleService-Info.plist (default
//   ./GoogleService-Info.plist). With it (and google-services.json) the build carries Firebase's
//   phone sign-in on iOS too: React Native Firebase's config plugins and the dynamic frameworks its
//   Swift packages need (firebaseIos below). Without it iOS stays as it was, React Native Firebase
//   is not linked there (react-native.config.js) and iOS signs in with the Supabase code.
// - runtimeVersion follows app.json's `version` (appVersion policy): an OTA update reaches only builds
//   of the same version. A change to native code (native dependency, config plugin, native field in
//   app.json) therefore bumps `version` and ships as a new build. The native fingerprint was dropped:
//   computed on Windows (where builds and updates start) and on the Linux build server it differed
//   (docs/arsiv/DECISIONS.md, "runtimeVersion").
// - Android's GWP-ASan is off for this app (withGwpAsanOff below).
// - Android draws the app at the screen's highest refresh rate (withHighRefreshRate below).
// - Android draws no shade of its own behind the navigation buttons (withClearNavigationBar).
// - Android's status bar icon follows the push's kind (withNotificationIcons).
// - The launcher's static shortcuts (withShortcuts).
// - The fast network stack keeps no HTTP cache on disk (withNoHttpDiskCache).
// This file imports no other .ts file: Node before 22.18 cannot load one (the Expo CLI and the EAS
// build server read this config with plain Node). The app name therefore lives in app.json;
// scripts/app-name.test.ts keeps it equal to APP_NAME (supabase/functions/_shared/pure/brand.ts).
// For the same reason the one config plugin of our own is written here, not in a file of its own.
import { copyFileSync, existsSync, mkdirSync, readdirSync, writeFileSync } from 'node:fs';
import { join, resolve } from 'node:path';

import type { ConfigContext, ExpoConfig } from 'expo/config';
import {
  AndroidConfig,
  type ConfigPlugin,
  withAndroidColorsNight,
  withAndroidManifest,
  withAndroidStyles,
  withAppBuildGradle,
  withDangerousMod,
  withGradleProperties,
  withMainActivity,
} from 'expo/config-plugins';

const EAS_PROJECT_ID = '9692ae9b-7826-4f6b-a41e-a0506d5992c2';

// <application android:gwpAsanMode="never">. Android 14's GWP-ASan samples allocations; when it
// records a backtrace on a free inside Hermes, its frame-pointer walk runs off Hermes's fiber stack
// and the app dies at launch now and then (facebook/hermes#1873; the fix is not in the Hermes
// React Native ships). docs/arsiv/DECISIONS.md → "Hermes çökmesi".
export const withGwpAsanOff: ConfigPlugin = (config) =>
  withAndroidManifest(config, (mod) => {
    const application = mod.modResults.manifest.application?.[0];
    if (!application) throw new Error('AndroidManifest.xml has no <application>');
    application.$['android:gwpAsanMode'] = 'never';
    return mod;
  });

// The screen's highest refresh rate at its current resolution (90, 120 Hz panels). Some phones keep
// an app at 60 Hz until it asks for more, and every scroll and animation then looks heavy (the
// owner's report, 27 Ekim). MainActivity asks for that display mode once it is created; the system
// still lowers it in battery saver.
const REFRESH_MARK = 'skall: highest refresh rate';
export const withHighRefreshRate: ConfigPlugin = (config) =>
  withMainActivity(config, (mod) => {
    if (mod.modResults.language !== 'kt') throw new Error('MainActivity is not Kotlin');
    let src = mod.modResults.contents;
    if (src.includes(REFRESH_MARK)) return mod;
    const onCreate = /super\.onCreate\([^)]*\)/;
    if (!onCreate.test(src)) throw new Error('MainActivity has no super.onCreate');
    src = src.replace(
      onCreate,
      (call) => `${call}\n    preferHighRefreshRate() // ${REFRESH_MARK}`,
    );
    const end = src.lastIndexOf('}');
    src =
      src.slice(0, end) +
      `
  // ${REFRESH_MARK}: the mode with the most Hz at the current resolution.
  private fun preferHighRefreshRate() {
    if (android.os.Build.VERSION.SDK_INT < android.os.Build.VERSION_CODES.M) return
    @Suppress("DEPRECATION")
    val screen = (if (android.os.Build.VERSION.SDK_INT >= android.os.Build.VERSION_CODES.R) display else windowManager.defaultDisplay) ?: return
    val current = screen.mode
    val best = screen.supportedModes
      .filter { it.physicalWidth == current.physicalWidth && it.physicalHeight == current.physicalHeight }
      .maxByOrNull { it.refreshRate } ?: return
    if (best.refreshRate <= current.refreshRate && best.modeId == current.modeId) return
    val attrs = window.attributes
    attrs.preferredDisplayModeId = best.modeId
    window.attributes = attrs
  }
` +
      src.slice(end);
    mod.modResults.contents = src;
    return mod;
  });

// <item name="android:enforceNavigationBarContrast">false</item> in the app's theme. Edge to edge,
// Android shades the navigation buttons' strip unless the theme says not to, and React Native
// reads the theme: every screen ended in a dark band at the bottom (the owner's report, 30 Ekim).
// The buttons' colour follows the app's theme instead (SkallGlass → setLightNavigationBar).
export const withClearNavigationBar: ConfigPlugin = (config) =>
  withAndroidStyles(config, (mod) => {
    mod.modResults = AndroidConfig.Styles.assignStylesValue(mod.modResults, {
      add: true,
      name: 'android:enforceNavigationBarContrast',
      value: 'false',
      targetApi: '29',
      parent: AndroidConfig.Styles.getAppThemeGroup(),
    });
    return mod;
  });

// The status bar icon per push kind (Aura BildirimSimgeleri, 3 Kasım). `pnpm icons` draws
// assets/notification/drawable-<density>/ic_bildirim_<kind>.png; they go into res/drawable-<density>
// as they are, and the patched expo-notifications (patches/expo-notifications@57.0.21.patch) picks
// one by the push's `kind` through getIdentifier. Nothing names them in code, so the release's
// resource shrinking is told to keep them (res/raw/skall_keep.xml). The icon's colour is --primary
// in the light scheme (app.json → expo-notifications `color`) and --accent in the dark one.
const NOTIFICATION_ICON_DARK = '#3DDC84';
export const withNotificationIcons: ConfigPlugin = (config) =>
  withAndroidColorsNight(
    withDangerousMod(config, [
      'android',
      (mod) => {
        const from = resolve(mod.modRequest.projectRoot, 'assets/notification');
        const res = join(mod.modRequest.platformProjectRoot, 'app/src/main/res');
        for (const dir of readdirSync(from)) {
          mkdirSync(join(res, dir), { recursive: true });
          for (const file of readdirSync(join(from, dir))) {
            copyFileSync(join(from, dir, file), join(res, dir, file));
          }
        }
        mkdirSync(join(res, 'raw'), { recursive: true });
        writeFileSync(
          join(res, 'raw', 'skall_keep.xml'),
          '<?xml version="1.0" encoding="utf-8"?>\n' +
            '<resources xmlns:tools="http://schemas.android.com/tools" ' +
            'tools:keep="@drawable/ic_bildirim_*" />\n',
        );
        return mod;
      },
    ]),
    (mod) => {
      mod.modResults = AndroidConfig.Colors.assignColorValue(mod.modResults, {
        name: 'notification_icon_color',
        value: NOTIFICATION_ICON_DARK,
      });
      return mod;
    },
  );

// The launcher's static shortcuts (long press on the app icon; the owner's call, 3 Aralık): each
// opens its screen by the app's own link (masa:///…), like a notification does. The labels are
// tr.ts → shortcuts (src/i18n/shortcuts.test.ts keeps them equal; this file imports no .ts file).
// `pnpm icons` draws assets/shortcuts (scripts/icon/shortcuts.ts): an adaptive icon from Android 8,
// the flat disc on Android 7.1.
export const SHORTCUTS = [
  { id: 'messages', path: 'messages', short: 'Mesajlar', long: 'Mesajlar' },
  { id: 'explore', path: 'explore', short: 'Keşfet', long: 'Keşfet' },
  { id: 'capsule', path: 'profile/capsule', short: 'Süsle', long: 'Kapsülünü süsle' },
  { id: 'activities', path: 'activities', short: 'Aktiviteler', long: 'Aktiviteler' },
] as const;
const SHORTCUT_BACKGROUND = '#FFFFFF';
const xml = (body: string) => `<?xml version="1.0" encoding="utf-8"?>
${body}
`;
export const withShortcuts: ConfigPlugin = (config) => {
  const pkg = config.android?.package;
  const scheme = Array.isArray(config.scheme) ? config.scheme[0] : config.scheme;
  if (!pkg || !scheme) throw new Error('app.json: android.package and scheme are needed');
  return withAndroidManifest(
    withDangerousMod(config, [
      'android',
      (mod) => {
        const from = resolve(mod.modRequest.projectRoot, 'assets/shortcuts');
        const res = join(mod.modRequest.platformProjectRoot, 'app/src/main/res');
        for (const dir of readdirSync(from)) {
          mkdirSync(join(res, dir), { recursive: true });
          for (const file of readdirSync(join(from, dir))) {
            copyFileSync(join(from, dir, file), join(res, dir, file));
          }
        }
        const adaptive = join(res, 'drawable-anydpi-v26');
        mkdirSync(adaptive, { recursive: true });
        for (const s of SHORTCUTS) {
          writeFileSync(
            join(adaptive, `ic_kisayol_${s.id}.xml`),
            xml(
              '<adaptive-icon xmlns:android="http://schemas.android.com/apk/res/android">' +
                '<background android:drawable="@color/skall_shortcut_background"/>' +
                `<foreground android:drawable="@drawable/ic_kisayol_${s.id}_fg"/>` +
                '</adaptive-icon>',
            ),
          );
        }
        mkdirSync(join(res, 'values'), { recursive: true });
        writeFileSync(
          join(res, 'values', 'skall_shortcuts.xml'),
          xml(
            '<resources>' +
              `<color name="skall_shortcut_background">${SHORTCUT_BACKGROUND}</color>` +
              SHORTCUTS.map(
                (s) =>
                  `<string name="kisayol_${s.id}_short">${s.short}</string>` +
                  `<string name="kisayol_${s.id}_long">${s.long}</string>`,
              ).join('') +
              '</resources>',
          ),
        );
        mkdirSync(join(res, 'xml'), { recursive: true });
        writeFileSync(
          join(res, 'xml', 'skall_shortcuts.xml'),
          xml(
            '<shortcuts xmlns:android="http://schemas.android.com/apk/res/android">' +
              SHORTCUTS.map(
                (s) =>
                  `<shortcut android:shortcutId="${s.id}" android:enabled="true" ` +
                  `android:icon="@drawable/ic_kisayol_${s.id}" ` +
                  `android:shortcutShortLabel="@string/kisayol_${s.id}_short" ` +
                  `android:shortcutLongLabel="@string/kisayol_${s.id}_long">` +
                  `<intent android:action="android.intent.action.VIEW" ` +
                  `android:targetPackage="${pkg}" android:targetClass="${pkg}.MainActivity" ` +
                  `android:data="${scheme}:///${s.path}"/>` +
                  '</shortcut>',
              ).join('') +
              '</shortcuts>',
          ),
        );
        return mod;
      },
    ]),
    (mod) => {
      // ManifestActivity's type lists no meta-data; the manifest's XML carries it like any element.
      const activity = AndroidConfig.Manifest.getMainActivityOrThrow(
        mod.modResults,
      ) as AndroidConfig.Manifest.ManifestActivity & {
        'meta-data'?: { $: Record<string, string> }[];
      };
      const meta = (activity['meta-data'] ??= []);
      if (!meta.some((m) => m.$['android:name'] === 'android.app.shortcuts')) {
        meta.push({
          $: {
            'android:name': 'android.app.shortcuts',
            'android:resource': '@xml/skall_shortcuts',
          },
        });
      }
      return mod;
    },
  );
};

// The start-up profile (Baseline Profile; the owner's call, 6 Aralık): the Java and Kotlin the
// launch and the first screens run (React Native's own, the modules'), compiled at install instead
// of interpreted on the first launches. assets/baseline-prof.txt was read from a release build on
// the emulator (`pm dump-profiles`, docs/OPS.md → Başlangıç profili); the build tools turn it
// into the APK's profile and profileinstaller installs it where Play does not.
export const withBaselineProfile: ConfigPlugin = (config) =>
  withAppBuildGradle(
    withDangerousMod(config, [
      'android',
      (mod) => {
        const from = resolve(mod.modRequest.projectRoot, 'assets/baseline-prof.txt');
        if (existsSync(from)) {
          const main = join(mod.modRequest.platformProjectRoot, 'app/src/main');
          mkdirSync(main, { recursive: true });
          copyFileSync(from, join(main, 'baseline-prof.txt'));
        }
        return mod;
      },
    ]),
    (mod) => {
      const dep = "implementation 'androidx.profileinstaller:profileinstaller:1.4.1'";
      if (!mod.modResults.contents.includes(dep)) {
        mod.modResults.contents = mod.modResults.contents.replace(/dependencies\s*\{/, (open) =>
          [open, `    ${dep}`].join(String.fromCharCode(10)),
        );
      }
      return mod;
    },
  );

// Firebase's phone sign-in on iOS (docs/decisions/firebase-sms.md): the plist, React Native
// Firebase's plugins (AppDelegate, the reCAPTCHA URL scheme) and dynamic frameworks, which Firebase's
// Swift packages need (rnfirebase.io/ios-spm).
function firebaseIos(config: ConfigContext['config'], plist: string): ConfigContext['config'] {
  type Plugins = NonNullable<ConfigContext['config']['plugins']>;
  const plugins: Plugins = (config.plugins ?? []).map((entry): Plugins[number] => {
    if (!Array.isArray(entry) || entry[0] !== 'expo-build-properties') return entry;
    const props = (entry[1] ?? {}) as { ios?: Record<string, unknown> };
    return ['expo-build-properties', { ...props, ios: { ...props.ios, useFrameworks: 'dynamic' } }];
  });
  return {
    ...config,
    ios: {
      ...config.ios,
      googleServicesFile: plist,
      // Firebase checks the app with a silent push before the SMS (firebase.google.com/docs/auth/ios/phone-auth).
      infoPlist: {
        ...config.ios?.infoPlist,
        UIBackgroundModes: [
          ...new Set([
            ...((config.ios?.infoPlist?.UIBackgroundModes as string[] | undefined) ?? []),
            'remote-notification',
          ]),
        ],
      },
    },
    plugins: [...plugins, '@react-native-firebase/app', '@react-native-firebase/auth'],
  };
}

// The fast network stack (react-native-nitro-fetch, lib/netFetch.ts) keeps no response on the
// phone's disk: its HTTP cache is off (the library's default is 50 MB). What the server answers
// (profiles, messages) stays only where the app itself decides to keep it (lib/keptQuery.ts).
export const withNoHttpDiskCache: ConfigPlugin = (config) =>
  withGradleProperties(config, (cfg) => {
    const key = 'NitroFetch_httpCacheSizeMB';
    cfg.modResults = cfg.modResults.filter((item) => item.type !== 'property' || item.key !== key);
    cfg.modResults.push({ type: 'property', key, value: '0' });
    return cfg;
  });

export default ({ config }: ConfigContext): ExpoConfig => {
  const googleServicesFile = process.env.GOOGLE_SERVICES_JSON ?? './google-services.json';
  const hasGoogleServices = existsSync(resolve(__dirname, googleServicesFile));
  const googleServiceInfoPlist =
    process.env.GOOGLE_SERVICE_INFO_PLIST ?? './GoogleService-Info.plist';
  // React Native Firebase's plugin copies google-services.json on Android too: both files or none.
  const iosFirebase = hasGoogleServices && existsSync(resolve(__dirname, googleServiceInfoPlist));
  if (!config.name) throw new Error('app.json: expo.name is missing');
  // The web preview of the visual gate (`pnpm web:onizleme`, scripts/visual/web-shot.ts) only:
  // web is a platform only when SKALL_WEB_ONIZLEME=1, so app.json and every Android and iOS build
  // stay as they are.
  const webPreview = process.env.SKALL_WEB_ONIZLEME === '1';

  return withNoHttpDiskCache(
    withBaselineProfile(
      withShortcuts(
        withNotificationIcons(
          withClearNavigationBar(
            withHighRefreshRate(
              withGwpAsanOff({
                ...(iosFirebase ? firebaseIos(config, googleServiceInfoPlist) : config),
                name: config.name,
                slug: config.slug ?? 'masa',
                ...(webPreview
                  ? {
                      platforms: [...(config.platforms ?? []), 'web'],
                      web: { bundler: 'metro', output: 'single' },
                    }
                  : {}),
                android: {
                  ...config.android,
                  ...(hasGoogleServices ? { googleServicesFile } : {}),
                },
                extra: {
                  ...config.extra,
                  eas: { projectId: EAS_PROJECT_ID },
                },
                runtimeVersion: { policy: 'appVersion' },
                updates: { url: `https://u.expo.dev/${EAS_PROJECT_ID}`, enabled: true },
              }),
            ),
          ),
        ),
      ),
    ),
  );
};
