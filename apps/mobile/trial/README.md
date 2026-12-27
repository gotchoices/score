# Phone trial

Measures joining and scoring on real phones. It is a separate entry file, so none of it is in the app. The computer starts a strand and a relay; the phones join it over the local network.

1. In the repo root: `yarn build && node packages/core/scripts/phone-trial.mjs <this computer's local address> <number of phones>`. Set `TOGETHER=1` to make the phones join at the same moment, and `DIRECT=1` to turn direct connections on and shut the relay down before the last round.
2. In `apps/mobile/android`: `ENTRY_FILE=trial/index.js ./gradlew assembleRelease -PreactNativeArchitectures=arm64-v8a`
3. For each phone: `adb -s <phone> install -r app/build/outputs/apk/release/app-release.apk`, then
   `adb -s <phone> shell am start -n org.sereus.score/.MainActivity -a android.intent.action.VIEW -d http://<this computer's local address>:8790`

`adb logcat -s ReactNativeJS` shows how long each direct connection lasted and what closed it (`[link …]` lines, from `watch-links.ts`). The build doesn't notice changes inside `node_modules`: delete `app/build/generated/assets/react/release/index.android.bundle` first.

Build again without `ENTRY_FILE` to get the app back. Each run makes new databases on the phone; clear the app's data to remove them.
