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
| Phones and browser tabs can't accept connections | A strand needs a relay, or one [always-on machine](#a-cadron-instead-of-a-relay) that can be reached |
| The inviter must be reachable while others join | The creator keeps the app open, or has an always-on machine |
| Joining can't also make someone a manager | Manager invitations finish in a second step |
| Only the founding party can make a shareable invitation | Other managers can't show the QR code |
| An invitation can't be cancelled early | Use short expiry times |
| Invitations are sized for links, not QR codes | The code may be hard to scan |
| All members must be on the same schema version | Change the schema rarely |
| Sleeping devices still count as part of the strand | A game may slow down when several phones lock |
| By default each block of data is held by four devices | In a large strand, no phone holds everything, so sleeping phones matter more |
| Change notifications are optional | In our trials they made joining and writing slower, as Chat also found, so they are off |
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

## What the first trials showed

Run on 2026-12-26 with `yarn test:live`: several people as separate nodes in one Node.js process on a Mac, meeting only through a local relay. There is no network delay, so phones are slower (below).

**Works.** The schema runs unchanged on a live strand, `committed` reads included. Three people joined with one invitation, played, verified, corrected, promoted a manager and left, and the game was then deleted. This passed every time in four runs. A game also carried on after its creator left and switched off. An invitation is about 370 characters.

**One at a time, it is fast.** Joining took 1 to 3 seconds for the first few people. A score took about 0.3 seconds, and appeared elsewhere almost at once.

**At the same moment, it is not.**

| What | Result |
|---|---|
| 4 people: 3 join together | The last one took about 45 seconds, in three runs |
| 8 people: 7 join together | Two gave up with `FormationUnreachableError` after 25-second dial timeouts, in two runs. The others took up to 78 seconds. |
| 8 people: 7 join 4 seconds apart | The first four took 1 to 2 seconds, then 6, 13 and 25 |
| 4 people save a score together | 3 to 10 seconds each |
| The same in Sereus's offline mode | Saved in about 0.6 seconds. Three rounds, entered back to back, took 17 seconds to reach everyone. |

The processor was mostly idle during slow joins, and the delays come in steps of 20 to 25 seconds, so they look like timeouts. We have not found the cause.

**On real phones** (same day, release build): a Mac started the strand, and a Galaxy S21 and a 2016 Galaxy S7 joined it through a relay on the same Wi-Fi. Three runs with both phones, each complete:

| What | S21 | S7 |
|---|---|---|
| Start Sereus, with a new identity | 1.4 to 1.9 s | 7 s |
| Join | 4 to 5 s | 11 to 13 s |
| Save a score, nobody else writing | 0.6 to 0.8 s | 1.1 to 1.4 s |
| Save a score, all three at once | 2 to 5 s | 4 to 6 s |
| Save a score in offline mode | 0.1 s | 0.4 s |
| Deliver three such scores while the others do the same | 11 to 17 s | 5 to 10 s |
| Read a three-player sheet | under 0.1 s | 0.1 to 0.2 s |

Two phones joining together took no longer than one after the other. Larger groups on phones are not tested. The [trial](../apps/mobile/trial/README.md) can be repeated.

**With the app itself** (same day, release build): phones only, with no computer taking part, meeting through the public relay. One run, timed by reading the screens, so each figure can be a few seconds high.

| What | Result |
|---|---|
| Start a strand and show its QR code (S21) | about 3 s |
| Two S7s join together | about 30 s each |
| A fourth person joins during the game (emulator) | over 30 s, not timed exactly |
| A new game appears on the others | 5 s |
| Three scores saved together appear everywhere | about 20 s |
| A score entered offline arrives after reconnecting | 11 s on one phone, and longer on another |
| Leaving is seen by a manager | up to 45 s |

The link was 633 characters long. A computer read its QR code from the S21's screenshot at once. Scanning with a phone's camera is not tested.

**What this means for Score**

- **Scores use offline mode,** so that entering one never waits for the others.
- **Joining together must be fixed or managed** before a table of eight, let alone a class, scans one code. The app can retry by itself, but that only hides the delay.

## When someone disappears

Measured on 2026-12-26 with [vanish-trial.mjs](../packages/core/scripts/vanish-trial.mjs), which gives each person a process and then kills some (the app was closed) or freezes them (asleep, or out of range). Everyone uses offline mode.

| Who is gone | What the others notice, on a computer |
|---|---|
| 1 of 4 | Nothing: scores still arrive in about 1 s, and new people can join |
| 1 of 3 | The first score takes 7 to 15 s to arrive, and later ones under 1 s. New people can join |
| 2 of 3, or 1 of 2 | Scores are saved but wait, and **nobody can join**, until enough people return. Then they arrive in about 2 s |

So a change needs more than half of the group. The queue keeps each score on the device until then, and the app says that it is waiting (`Unsent.held`). A commit's durability events would add little: in offline mode a score counts as sent only once the others have taken it.

**On phones it is much worse.** With a Galaxy S21, an S7 and a browser on the public relay, once the browser had gone for good:

- Each read of `Strand.Member` or `Strand.Manager` on the S21 took about 4.1 s, and other reads waited behind it. The `App` tables answered in about 5 ms. These tables are tagged `"optimystic.offline" = 'network'`, so a read always tries the network first. The cause is not confirmed. Optimystic waits 3.5 s before it retries a read that a member left unanswered, which fits the figure. The simulation does not show the delay, even on the public relay, and the reason is not known.
- The app now reads membership in the background for its screens (`ScoreStrand.membership`). It was not enough. With the browser gone and the S7 present, saving one score kept the pad open for 39 s, and with both gone longer still. The schema's own rules probably cause the rest, since they read `Strand.Member` for each score.
- A new browser could not join within 90 s while one of the three was gone. The cause was not found.

## A cadron instead of a relay

A **cadron** is one of a person's own machines. An always-on one that others can reach replaces the relay: invitations name it, it lets people in, and it holds a copy of every strand its owner is in. `cadron.live.test.ts` shows this with nobody else reachable and no relay at all. A strand is started, a cadron added afterwards, and a second person joins and scores. The founder's device then stops, and a third person can still join and see the scores.

Measured on 2026-12-26 on a Mac, each person a process, the cadron being Sereus's own `cadre` program:

| No relay, one cadron | Result |
|---|---|
| Adding the cadron | 6 to 9 s |
| First person joins | 9 to 15 s, just after the cadron was added; those after them 1 to 8 s |
| Scores reach everyone, 2 to 3 people | 5 to 11 s |
| The same with 4 people | 14 to 36 s for the first round, then 4 to 10 s |
| One of two, or two of three, leave | The one who is left carries on, and scores are accepted within 1 s |
| Someone new after that | Joins in 1 to 4 s |

**With real phones** (same day, release build): a Galaxy S21 added a cadron on a public address, then its app was closed.

| | Result |
|---|---|
| Adding the cadron from its code | 9 s |
| Two S7s join at the same moment, the strand's creator gone | 17 and 22 s |
| Save a score | about 2 s, and on the others' screens about 2 s later |
| Save a score after one player, then both, had closed the app | about 3 s. Without a cadron it was 39 s or more |
| One S7 returns alone | It has every score. Its first save took 11 s |

**Still weak:** when two of three people *freeze* rather than close, as sleeping phones do, scoring goes on, but a newcomer was refused for 46 s.

Without the cadron, the last two rows fail. Delivery is slower than through a relay, where 4 people took about 3.5 s.

## Why joining together is slow

It is Sereus, not Score. [join-burst.mjs](upstream/join-burst.mjs) uses only Sereus, with a schema of one table, and shows the same delay. Two causes were found in the logs:

- **Newcomers' writes collide,** and the one refused waits 3.5 to 14 s before trying again, although the refusal came at once. This is most of it. The [report](upstream/join-burst.md) is drafted, not filed.
- **First connections are reset.** libp2p accepts 5 new connections per second from one host, and everybody behind one relay is one host. A device whose first connection is reset can wait 15 to 60 s. Sereus can raise the limit (`network.connectionCounts`), but in our trials that let more people collide and did not help, so Score leaves it alone.

Declaring a faster link (`network.linkRoundTripMs`) shortens the waits. Sereus warns that machines declaring different values cut each other off, so Score does not do that either.

Until this is fixed, a group should join a few seconds apart.

## Silent members

Is the whole strand meant to wait for one silent device? Partly.

- **Writes** stop waiting once the votes in hand decide the outcome. If the silent member's vote is needed, the first write waits for it: 42 to 62 s was measured in [Optimystic #72](https://github.com/gotchoices/optimystic/issues/72). After that the member is left out and writes are fast.
- **Reads** are meant to be answered from the device's own copy, checking with others in the background. A device that lacks the data waits for every member on purpose, since the silent one may hold the only copy.
- **A fault:** a read may be sent to a device that is connected but asleep, wait up to 42.5 s, and then pick it again. [Optimystic #75](https://github.com/gotchoices/optimystic/issues/75) reports this, with a repro and a patch. It probably explains the 39 s saves on our phones, though that was not traced.

## Later: phones and a relay only

The aim for now is a strand with a reachable cadron, usually its creator's. Working well with nothing but phones and a relay is a separate, later project. It needs:

- Scoring and joining when half of a small group is away. A change needs more than half of the devices.
- Fast reads on phones after someone disappears.
- **Direct connections between phones.** Sereus supports them over WebRTC, but Score hasn't turned them on. Chat tried them in November 2026: joining failed wherever a direct route couldn't be made. That is a fault to find, not a reason to avoid them.
- A game on one Wi-Fi network with no internet.

## Order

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
8. **Several people joining at the same moment.** See [Why joining together is slow](#why-joining-together-is-slow).
9. **Invitations that make the newcomer a manager.** Score needs a claim table and a second step, which waits until a manager's app is open.
10. **Membership reads that don't wait for people who are gone.** See [When someone disappears](#when-someone-disappears). For example: remember for a while that a member can't be reached, or let a constraint read the membership this device already holds. Optimystic #72 and #75 cover much of this.
