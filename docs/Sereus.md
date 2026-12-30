# How Score uses Sereus

Score has no server. Each group's data lives in a Sereus strand, held by its members' devices. This document covers what Score uses, the limits it works within, and how it behaves when people come and go. It describes Sereus 3.0.2.

## What Score relies on

- **Closed strands,** which record members and managers.
- **One invitation used by many people,** with an expiry.
- **Constraints that check signatures** and can read the `Strand` tables.
- **Offline entry,** with reporting of which writes another device holds.
- **Photos** stored beside the database and referenced from it.

## Limits that affect the design

| Limit | Effect on Score |
|---|---|
| Phones and browser tabs can't accept connections | A strand needs a relay, or one [always-on machine](#a-cadron-instead-of-a-relay) that can be reached |
| The inviter must be reachable while others join | The creator keeps the app open, or has an always-on machine |
| Joining can't also make someone a manager | Manager invitations finish in a second step |
| Only the founding party can make a shareable invitation | Other managers can't show the QR code |
| An invitation can't be cancelled early | Use short expiry times |
| Invitations are sized for links, not QR codes | The code may be hard to scan |
| All members must be on the same schema version | Change the schema rarely |
| Sleeping devices still count as part of the strand | A game may slow down when several phones lock |
| By default each block of data is held by four devices | In a large strand, no phone holds everything, so sleeping phones matter more |
| Change notifications are optional | They made joining and writing slower, so they are off |
| An iPhone is untested. Safari's engine works on a computer | iPhone browser use is a risk |
| A device accepts 16 connections, and few new ones a second, unless told otherwise | Both apps raise this (`CONNECTIONS`); before that, a 17th person could not join |
| Each person takes two places on a relay, one for the device and one for each strand | A relay needs room for the whole group. libp2p's own default is 15 places, enough for seven people |
| Android 17 asks the user before an app may reach devices on the local network (iOS already does) | Same-Wi-Fi connections need a permission, with an explanation, and must fall back to the relay if refused |

## Joining

An invitation is a link of about 630 characters, also shown as a QR code. It names the machines that can let people in. Joining takes a few seconds on a recent phone, and 10 to 20 on an old one.

**Large groups should join a few seconds apart.** When several people join at the same moment, some can wait a minute or more. The app keeps trying by itself.

### Large groups

`packages/core/scripts/class-trial.mjs` simulates a class on one computer, with a process for each person and a relay with plenty of room. Expect real phones to be slower. In one run, everyone joined and no answer was lost:

| People | Joining, one at a time | Last answer arrives, all answering at once | Last answer sent, answering over 20 s |
|---|---|---|---|
| 10 | 2 s each | 9 s | 0.3 s |
| 20 | 10 s each | 23 s | 0.6 s |
| 30 | 13 s each | 80 s | 37 s |

Sereus accepts one change to a table at a time. When two meet, one waits about 4 seconds before it tries again.

## Being removed

Members refuse a removed member's device from the moment they learn of the removal, so that device may never hear of it. Sereus raises `strand:revoked` when it does. On the next start it also finds that the member has no seat (`not-admitted`), and after that it forgets the strand and never offers it again. Score treats any of these as a removal, as well as two readings in a row of the member list that lack this member, and records it itself so that the notice outlasts a restart. In phone trials one device heard of it within seconds, and another only after a restart.

## Saving scores

Score uses Sereus's offline mode. A score is saved on the device at once and sent in the background, so entering one never waits for other people. The app shows which scores nobody else has yet (`Unsent.held`).

## When someone disappears

Closing the app, sleeping and losing the network all look the same to the others. No scores are lost.

| Who is gone | What the others notice |
|---|---|
| A minority | The first score afterwards can take up to about 15 s to reach the others. Then it is back to normal |
| Half or more, with no cadron | Scores can wait on the device, and joining can fail, until enough people return |
| Anyone, with a cadron | Scoring carries on, and new people can join |

Reading `Strand.Member` or `Strand.Manager` can wait for people who are gone, so the app reads membership in the background (`ScoreStrand.membership`).

## A cadron instead of a relay

A **cadron** is one of a person's own machines. An always-on one that others can reach replaces the relay: invitations name it, it lets people in, and it holds a copy of every strand its owner is in. The strand's creator can then close the app.

Add one under **Settings → Your cadrons**, with the code that the cadron prints. Invitations made earlier don't name it, so the app makes a new one. `cadron.live.test.ts` covers this with no relay at all.

A web page served over `https` can reach a cadron directly only if its owner runs an `https` proxy in front of it ([below](#reaching-a-relay-from-a-web-page)).

## Reaching a relay from a web page

Browsers don't let a page served over `https` open a plain `ws` connection to another machine on the internet, so the web app can't use the addresses that phones use. There are two ways around it:

| | Secure WebSocket (`wss`) | WebRTC-Direct |
|---|---|---|
| Certificate | From a certificate authority, for a domain name | Made by the relay itself. Its hash is part of the address, so no authority is involved |
| The operator needs | A domain name and an `https` proxy | One open UDP port and a public IP address |
| Relays | Works, with a proxy | Sereus's relay does it since 2026-12-29. A running relay has to be updated |
| Cadrons | Since cadre-host 3.0, with a proxy | Not supported ([sereus #87](https://github.com/gotchoices/sereus/issues/87)) |

The web app already includes the browser half of WebRTC-Direct. Through `relay.sereus.org`, over the internet, a game between two people worked from an `https` page in Chrome, Firefox and WebKit. So did a game between a browser on `https` and one on plain `ws`, as phones use, whichever of them started the strand. It has not been tried on an iPhone. Networks that block UDP would stop it, so `wss` remains useful as an option.

A relay that advertises this address makes every invitation about 290 characters longer, and its QR code denser. `relay.sereus.org` doesn't advertise it (2026-12-29), and doesn't need to while everyone in a strand uses that relay, because each device reaches the others over the connection it already has. A browser on `https` that uses a different relay would need it.

## Phones and a relay only

A strand works without a cadron, but less well, as the table above shows. These would improve it, and are left for later:

- Scoring and joining while half of a small group is away.
- Direct connections between phones, over WebRTC. The relay introduces two devices, which then talk directly and can carry on if the relay goes away. In trials this always worked between computers, but between phones the connections stall after a minute or two. Score leaves them off until that is solved. They don't make scoring faster when the relay is nearby.
- A game on one Wi-Fi network with no internet. Direct connections would allow it once everyone has joined; joining still needs a relay or a cadron.
