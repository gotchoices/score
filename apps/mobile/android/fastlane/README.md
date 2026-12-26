fastlane documentation
----

# Installation

Make sure you have the latest version of the Xcode command line tools installed:

```sh
xcode-select --install
```

For _fastlane_ installation instructions, see [Installing _fastlane_](https://docs.fastlane.tools/#installing-fastlane)

# Available Actions

## Android

### android build_apk

```sh
[bundle exec] fastlane android build_apk
```

Build the release APK, signed with the real key

### android build_apk_debug_key

```sh
[bundle exec] fastlane android build_apk_debug_key
```

Build the release APK, signed with the debug key (for testing; cannot be published)

### android build_app_bundle

```sh
[bundle exec] fastlane android build_app_bundle
```

Build the app bundle for the Play Store, signed with the real key

----

This README.md is auto-generated and will be re-generated every time [_fastlane_](https://fastlane.tools) is run.

More information about _fastlane_ can be found on [fastlane.tools](https://fastlane.tools).

The documentation of _fastlane_ can be found on [docs.fastlane.tools](https://docs.fastlane.tools).
