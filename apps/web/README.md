# Score: web app

Regular scoring in a browser, and the presentation view. It is a set of static files: the browser is itself a Sereus peer, so there is no server.

```
yarn install
yarn dev          # add ?sample=fridayRummy to open a sample game
yarn check        # types
yarn test:e2e     # Chromium, Firefox and WebKit, with a live game over a local relay
```

The first `yarn test:e2e` may need `yarn playwright install`.

- **Screens** are in `src/routes`. They follow the mobile stories; the differences are in [the web stories](../../design/stories/web/index.md).
- **Sereus** runs in `src/lib/sereus`. Scores and keys are kept in the browser's IndexedDB, so clearing the site's data loses the person's place.
- **One tab at a time** runs Score. Another tab offers to take over (`src/lib/tab.ts`).

## Publishing

**The relay must accept secure connections first.** A page on `https` may only open `wss` connections, and `relay.sereus.org` offers only plain ones. On 2026-12-26 its port 443 answered with the certificate for `gotchoices.org`. Once that is fixed:

```
BASE_PATH=/score/app yarn build
```

Copy the contents of `build` to `/score/app/` on the web server. Then set `WEB_APP_URL` in the site's invitation page and link it from the landing page ([site notes](../../site/README.md)).

The app uses `/dns4/relay.sereus.org/tcp/443/tls/ws/p2p/<relay id>` on `https`, and the plain address on `http`. `VITE_RELAY_ADDR` replaces both when building.
