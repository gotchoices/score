# Sereus Score: website

The public site for Sereus Score, to be served at **https://sereus.org/score/**. It is a folder on the existing `sereus.org` host, like Chat's and Taleus's. It has three jobs:

1. **Explain** what Score is. It offers an early Android test build, `score.apk`, which [`apps/mobile/publish`](../apps/mobile/README.md#release) uploads.
2. **Handle invitation links** that the phone did not hand to the app (`/score/invite#<invitation>`).
3. **Contribute Score's deep-link entries**, so that an invitation link can open the installed app directly.

## Contents

| Path | What |
|------|------|
| `index.html`, `styles.css` | The landing page, and the styles for both pages (light and dark) |
| `invite/index.html` | The page an invitation link opens |
| `images/logo.svg` | App-icon composite: peach tile and mark. The mark is copied from the master, [`../packages/resources/brand/logo.svg`](../packages/resources/brand/logo.svg) |
| `.well-known/assetlinks.json` | Score's Android App Links statement |
| `.well-known/apple-app-site-association` | Score's iOS Universal Links entry |
| `server.sh` | Local preview |
| `publish.sh` | Publishes to `sereus.org/score` and merges the `.well-known` entries |

There are no relay pages. The landing page links to [Chat's](https://sereus.org/chat/relays.html).

## Still missing

| What | Where | Until then |
|------|-------|-----------|
| Score's App ID registered with Apple | Apple Developer account | Not confirmed. The entry uses the Sereus Team ID that Chat and Taleus use |
| iOS Universal Links in the app | `../apps/mobile/ios` | On an iPhone, links open the page, and its "Open the app" button opens the app |

Notes on these:

- **Android fingerprint.** `assetlinks.json` lists the release key only. The standard React Native debug key is public, so it is not listed, and links open the page rather than a debug build. To check a build's fingerprint, run `apksigner verify --print-certs <apk>`.
- **App-side link handling.** Android handles `https://sereus.org/score/invite`, with and without the final slash, and `sereus-score://invite/`. iOS handles only `sereus-score://` until the Associated Domains capability (`applinks:sereus.org`) is added, which needs the App ID registered.
- **Web app.** Both pages link to `/score/app/`, which [`apps/web/publish`](../apps/web/README.md#publishing) uploads. `publish.sh` leaves that folder alone. Publish the app first, or the links lead nowhere.
- **iPhone and iPad.** The invitation page offers only the browser there, because there is no app yet. Change `apple` in `invite/index.html` when there is one.

## The invitation page

The invitation follows the `#`, so browsers never send it to the server and it stays out of the access log. The page keeps it that way:

- It never puts the invitation in a request, a query string, or the visible page.
- It treats the invitation as opaque. Manager invitations have an extra key and work the same way.
- **Open the app** passes it to the app as `sereus-score://invite/<invitation>`, percent-encoded once. On Android this is a Chrome `intent://` URL, because browsers there drop custom-scheme links.
- **Get the app** opens the landing page's download section in a new tab, so the invitation is still in the first one. The invitation is not passed on. Don't use Google Play's `referrer` parameter for it, because that is sent to Google.
- **Join in the browser** adds the same fragment to the web app's address.

`/score/invite` redirects to `/score/invite/`, as the web server does for any folder. Browsers keep the fragment across the redirect. No rewrite rules are needed.

## Shared `.well-known` files

Phones read the association files only at the root of the host, `https://sereus.org/.well-known/`, which all Sereus apps share. This folder holds Score's entries only. `publish.sh` merges them into the shared files, matching on the Android package name and the iOS bundle id, and leaves other apps' entries alone.

The shared files must be served over HTTPS with no redirect or login, and `apple-app-site-association` needs `Content-Type: application/json`.

## Preview locally

```bash
./server.sh          # http://localhost:8080/score/
./server.sh 8123     # another port
```

Open `/score/invite#DEMO` to see the invitation page. To try a choice that is not ready, set its constant temporarily.

## Publish

```bash
./publish.sh root@gotchoices.org                     # sereus.org's files are in /var/www/sereus.org
./publish.sh user@host /var/www/sereus.org           # another host or folder
```

Name the user. Without one, the script uses your local login name, not `root`.

This needs ssh access, `rsync` here, and `python3` on the server. It replaces everything in `sereus.org/score` except `score.apk` and `app/`, which are published separately.
