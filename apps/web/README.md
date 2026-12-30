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

```
yarn publish:web --dry-run    # build and check only
yarn publish:web              # build, and copy to https://sereus.org/score/app/
```

The site's pages link to that address ([site notes](../../site/README.md)). Publish the app before the site.

On `https`, the app starts with the WebRTC-Direct address of `relay.sereus.org`, set in `src/lib/sereus/host.ts` ([why](../../docs/Sereus.md#reaching-a-relay-from-a-web-page)). The address holds the relay's IP address and the hash of its certificate. If either changes, the app needs the new address and publishing again, and people who already use the app must set it themselves under Settings. The relay prints the address when it starts. `VITE_RELAY_ADDR` replaces it when building.
