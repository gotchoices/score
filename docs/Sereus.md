# Sereus notes

Testing and improving Sereus is one of Score's goals. This document lists what Score depends on, what to measure, and what to ask for. It reflects Sereus 3.0.2, read in December 2026. Recheck an item before relying on it or filing it.

## What Score relies on

- **Closed strands,** which record members and managers.
- **One invitation used by many people,** with an expiry.
- **Constraints that check signatures** and can read the `Strand` tables.
- **Offline entry,** with reporting of which writes another device holds.
- **Photos** stored beside the database and referenced from it.

## Limits that affect the design

| Limit | Effect on Score |
|---|---|
| Phones and browser tabs can't accept connections | A relay is needed, even for a table of friends |
| The inviter must be reachable while others join | The creator keeps the app open, or has an always-on machine |
| Joining can't also make someone a manager | Manager invitations finish in a second step |
| Only the founding party can make a shareable invitation | Other managers can't show the QR code |
| An invitation can't be cancelled early | Use short expiry times |
| Invitations are sized for links, not QR codes | The code may be hard to scan |
| All members must be on the same schema version | Change the schema rarely |
| Sleeping devices still count as part of the strand | A game may slow down when several phones lock |
| By default each block of data is held by four devices | In a large strand, no phone holds everything, so sleeping phones matter more |
| Change notifications are off by default | Each app must turn them on |
| Firefox and Safari are untested | iPhone browser use is a risk |
| Android 17 asks the user before an app may reach devices on the local network (iOS already does) | Same-Wi-Fi connections need a permission, with an explanation, and must fall back to the relay if refused |

The effect of sleeping devices is our reading of the documentation and needs measuring.

## What to measure

| Test | Goal or question |
|---|---|
| Time from scan to score sheet | Under 15 seconds on a recent phone. Chat measured about 6 to 28 seconds on a Galaxy S21, and up to 93 on an old S7. |
| Several people joining at the same moment | Does the creator's phone keep up? |
| Time for a score to appear on other screens | A few seconds at most |
| Four phones and a relay, nothing always on | Does a whole game work? What happens as phones lock? |
| Same Wi-Fi | Are connections direct? What still works if the internet drops? |
| 30 to 100 parties answering at once | Is Feedback practical, and does it need an always-on machine? |
| Safari on iPhone | Can someone join and play? |
| QR code | Does it scan easily from another phone's screen? |

The first two tests and the QR code should happen before much UI is built. The large test should happen before Feedback is built.

## Requests

Candidates to raise with the Sereus project. None has been filed.

1. **"Only the owner may write this" as a built-in.** Each app now signs rows itself, repeats the field list in the schema, and handles revisions. A verified "current writer" available to constraints, or a helper that does the signing, would make this simpler and safer.
2. **Keeping an identity when a key is replaced.** Apps need a way to recognize that a new member key continues an old one.
3. **Shareable invitations from any manager,** not just the founder.
4. **Cancelling a shareable invitation** before it expires.
5. **A compact invitation for QR codes.**
6. **NativeScript support** for direct connections, secure key storage and iOS.
7. **Safari and Firefox testing.**
8. **Invitations that make the newcomer a manager.** Score needs a claim table and a second step, which waits until a manager's app is open.
