# Web navigation

Every address follows the `#`, so one file serves the whole app: see [the screens](screens/index.md). The back arrow goes up one level, and the browser's own back button works as usual.

- **Invitations:** `<app address>#<invitation>`. The invitation is moved into the tab's session storage and the address becomes `#/join`, so that it stays out of the history.
- **Samples:** `?sample=<name>#/`, with `&as=<player>`, in development and test builds only.
