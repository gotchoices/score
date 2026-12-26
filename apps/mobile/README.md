# Sereus Score: mobile

React Native (bare, TypeScript) for Android and iOS. App id `org.sereus.score`. The screens follow the stories in `design/stories/mobile/`, and all logic is in `packages/core`.

```bash
yarn install
yarn start           # Metro
yarn android:emu     # build for one device type, boot the emulator if needed, install, launch

cd ios && pod install && cd ..
yarn ios
```

| Command | What it does |
|---|---|
| `yarn typecheck`, `yarn lint`, `yarn test` | Checks |
| `yarn icons:android`, `yarn icons:ios` | Remake the icons from `packages/resources/brand/logo.svg` |

**Working on screens.** A development build can run on sample games, without Sereus. The names are in [samples.ts](../../packages/core/src/local/samples.ts), and `none` is a first start:

```bash
adb shell am start -a android.intent.action.VIEW -d sereus-score://sample/fridayRummy org.sereus.score
```

**Devices and ports.** Put your own settings in `.env.ports.local`, which git ignores. [env-defaults.sh](env-defaults.sh) lists them.

**If `pod install` fails with "no such file" under `ios/build/generated`,** delete `ios/build` and `ios/Pods` and run it again. The generated folder holds absolute paths, so it breaks when the project is moved.

## Release

**Once:**

1. `bundle install`
2. Set these in your shell. Keep them out of the repo.

| Variable | Value |
|---|---|
| `STORE_FILE_SCORE` | Full path of the release keystore |
| `STORE_PASSWORD_SCORE` | Its password |
| `KEY_ALIAS_SCORE` | Only if the key's alias is not `org.sereus.score` |
| `KEY_PASSWORD_SCORE` | Only if the key has its own password |

**Android:**

| Command | What it does |
|---|---|
| `yarn build:android:apk` | Builds the APK, signed with the release key |
| `yarn publish:apk --dry-run` | Checks the APK without contacting the server |
| `yarn publish:apk` | Uploads it to `https://sereus.org/score/score.apk` (needs ssh access) |
| `yarn ship:apk` | Builds, then publishes if the build succeeded |
| `yarn build:android:aab` | Builds the bundle for the Play Store |
| `yarn build:android:apk:debug-key` | Tests the build without the release key |

A plain `./gradlew assembleRelease` always signs with the debug key, and `publish` refuses that. A phone that has a build signed with one key must uninstall it before taking one signed with the other.

For a new release, raise `versionCode` and `versionName` in `android/app/build.gradle`.

**iOS:** `yarn build:ios:sim`, `yarn build:ios:ipa` and `yarn build:ios:beta` (TestFlight). [The Fastfile](ios/fastlane/Fastfile) lists the variables they need.
