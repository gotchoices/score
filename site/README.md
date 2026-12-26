# Sereus Score: website

The public site for Sereus Score, to be served at **https://sereus.org/score/**. It is a folder on the existing `sereus.org` host, like Chat's and Taleus's. It has three jobs:

1. **Explain** what Score is. The app is in development, so nothing is offered for download.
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
| Custom URL scheme | `APP_SCHEME` in `invite/index.html` | "Open the app" says "Coming soon" |
| Download page or store listing | `GET_APP_URL` in `invite/index.html` | "Get the app" says "Coming soon" |
| Web app address | `WEB_APP_URL` in `invite/index.html` | "Join in the browser" says "Coming soon" |
| **Android release signing fingerprint** | `sha256_cert_fingerprints` in `.well-known/assetlinks.json` | Only builds signed with the debug key can verify |
| Score's App ID registered with Apple | Apple Developer account | Not confirmed. The entry uses the Sereus Team ID that Chat and Taleus use |
| App-side link handling | `../apps/mobile` | Links always open the page |

Notes on these:

- **Debug fingerprint.** The one fingerprint listed is that of the standard React Native `debug.keystore`, which Score, Chat and Health all have in their repos. That key is public. Remove it when the release fingerprint goes in, unless debug builds still need to open links.
- **Release fingerprint.** Get it with `keytool -list -v -keystore <release.keystore> -alias <alias> | grep 'SHA256:'`, or from Play Console if Google signs the app.
- **App-side link handling.** Android needs an `autoVerify` intent filter for `https://sereus.org`, and iOS needs the Associated Domains capability with `applinks:sereus.org`. Handle both `/score/invite` and `/score/invite/`. Chat's Android filter covers only the form with the slash.
- **Web app address.** If the web app goes under `/score/`, add its folder to the excludes in `publish.sh`. Otherwise the next publish deletes it.

## The invitation page

The invitation follows the `#`, so browsers never send it to the server and it stays out of the access log. The page keeps it that way:

- It never puts the invitation in a request, a query string, or the visible page.
- It treats the invitation as opaque. Manager invitations have an extra key and work the same way.
- **Open the app** passes it to the app as `<scheme>://invite/<invitation>`, percent-encoded once. On Android this is a Chrome `intent://` URL, because browsers there drop custom-scheme links.
- **Get the app** opens in a new tab, so the invitation is still in the first one. The fragment is added only if the address is on this site, since a store's page could read it. Don't use Google Play's `referrer` parameter for it, because that is sent to Google.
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

This needs ssh access, `rsync` here, and `python3` on the server. It replaces everything in `sereus.org/score` except `score.apk`, a name reserved for a later download.
