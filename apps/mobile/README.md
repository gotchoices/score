# Sereus Score: mobile

React Native (bare, TypeScript) for Android and iOS. App id `org.sereus.score`. It is a scaffold: screens come after the stories in `design/stories/mobile/`.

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

**Devices and ports.** Put your own settings in `.env.ports.local`, which git ignores. [env-defaults.sh](env-defaults.sh) lists them.

**If `pod install` fails with "no such file" under `ios/build/generated`,** delete `ios/build` and `ios/Pods` and run it again. The generated folder holds absolute paths, so it breaks when the project is moved.
