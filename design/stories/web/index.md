# Stories: web

The browser version does everything the phone does, in the same words. The [mobile stories](../mobile/index.md) are the core stories and apply here too. These stories cover only what differs.

| # | Story | Adds to |
|---|---|---|
| [01](01-joining-in-a-browser.md) | Joining in a browser | mobile [01](../mobile/01-first-look.md), [03](../mobile/03-joining-a-strand.md) |
| [02](02-coming-back.md) | Coming back | mobile [01](../mobile/01-first-look.md), [12](../mobile/12-losing-the-connection.md) |
| [03](03-on-a-bigger-screen.md) | On a bigger screen | mobile [04](../mobile/04-scoring-a-game.md), [13](../mobile/13-asking-the-class.md) |

## Small differences

These need no story of their own.

| Mobile story | In a browser |
|---|---|
| [02](../mobile/02-starting-a-strand.md) Starting a strand | The same. A link is easier to copy, and a QR code can fill a large screen. |
| [03](../mobile/03-joining-a-strand.md) Joining | Scanning is done with the device's own camera app. A link can also be pasted. |
| [09](../mobile/09-trusting-a-score.md) Trusting a score | Photos need the browser's camera permission. A computer without a camera can view photos but not add them. |
| [12](../mobile/12-losing-the-connection.md) Losing the connection | The page must already be open, unless we make the web app work offline. Browsers may not reach other devices on the same Wi-Fi directly. |
| [15](../mobile/15-profile-and-settings.md) Profile and settings | The same, but kept separately in each browser. |
| [16](../mobile/16-adding-a-cadron.md) Adding a cadron | The code is pasted, not scanned. A page served over https says so when the cadron has no secure address. |

## When generating

Appeus lists only this folder's stories when it works out what a web screen depends on. Each web consolidation must also list the mobile stories it uses under `dependsOn`, or a change to one won't mark the web screen as stale.
