# Architecture

Score follows the structure Chat worked out, described in Chat's [app-family document](../../chat/docs/app-family.md). This document records what applies to Score and where it differs.

## Overview

```
   apps/mobile         apps/web          (apps/cli, possible later)
   React Native        SvelteKit
        │                  │
        └────── stores ────┘            ┐
                   │                    │
              ScoreModel                │  packages/core
                   │                    │
             ┌─────┴──────┐             │
           local         live           │
        sample games      │             ┘
                  a running Sereus node, built by each app
```

1. **All control logic lives in `packages/core`.** That includes queries, writes, signing, round and ranking calculations, invitations, and refresh. It uses no platform or UI code and is tested in Node.
2. **Screens are thin.** Each app has its own screens, bound to the core's stores. Screens never call Sereus.
3. **The app builds the node, and the core uses it.** Storage, transports, native crypto and background running differ by platform.
4. **One backend, two databases.** The same queries, signing and writes run on a local Quereus database holding sample games, or on a live strand. There is no separate mock ([below](#local-and-live)).
5. **A CLI should always be possible.** Nothing in the core may assume a screen. The Node test harness keeps this honest from the start.

## Repository layout

```
score/
  apps/
    mobile/        React Native (bare), TypeScript: Android and iOS
    web/           SvelteKit, TypeScript: phone, tablet and desktop browsers
  packages/
    core/          schema, model, backend, sample games, stores
    resources/     text strings, colors, logo
  design/          Appeus stories and specs
  site/            the sereus.org/score pages and app-link files
  test/            Node harness and multi-device tests
  docs/
```

As in Chat, each app keeps its own lockfile and links to the built packages. Yarn is used throughout. Each app must bundle exactly one copy of the Sereus packages; Chat's document explains the bundler rules.

## Technology

| Part | Choice | Reason |
|---|---|---|
| Mobile | React Native, bare | Chat and Taleus already run Sereus on it. It has working iOS support and secure key storage. Direct connections between phones exist in Sereus but aren't reliable yet, and are a [later project](Sereus.md#phones-and-a-relay-only). |
| Web | SvelteKit | Used by Health and Bonum |
| Data | Quereus on a Sereus strand | The purpose of the project |

NativeScript with Svelte was the first choice for mobile. Sereus's NativeScript support currently has no direct (WebRTC) connections, no secure key storage and no established iOS support. A NativeScript app can be added later on the same core once those exist.

## The core

### Folders

| Folder | Holds |
|---|---|
| `protocol/` | The schema, app id, schema version, invitation link format, and the exact field list each signature covers |
| `model/` | The `ScoreModel` interface, result and error types, and pure calculations |
| `backend/` | Queries, signing and writes, over any Quereus database that holds the schema |
| `local/` | An in-memory database, and the sample games that fill it |
| `sereus/` | Strands, joining and connection state, over a running node |
| `stores/` | Screen-level state that any UI framework can subscribe to |

### `ScoreModel`

| Area | Covers |
|---|---|
| `strands` | List, create, rename, leave, connection state |
| `invitations` | Create for members or a manager, show, inspect, accept, confirm manager claims |
| `members` | List, remove, make manager |
| `players` | Register self, edit name and picture, add stand-ins |
| `activities` | Create, edit, finish, reopen, remove, restore |
| `scores` | The sheet, enter, edit, clear, fill blanks with zero, history, suspend, hide |
| `trust` | Verify a score, take that back, add and open proof |
| `feedback` | Topics, answers, totals |
| `profile` | Default name and picture |
| `settings` | Relay, preferences |

Expected failures come back as results with a stable error kind, such as `not-keeper`, `activity-finished` or `invitation-expired`. The app turns these into text.

### Local and live

| | Local | Live |
|---|---|---|
| Database | Quereus in memory | A Sereus strand |
| Used for | Building screens, screenshots, tests | The real app |
| Contents | Sample games, written as signed rows | Real data |

Local runs therefore meet the same database rules as real ones. They can't show joining, invitations, connection state or unsent scores. A small stand-in supplies each of those states for screens, and trials on live strands test the real behavior.

### Pure calculations

These need no database, so they are written and tested first:

- **Sheet:** the rounds to show, each player's open blanks, and which blanks are missing, mildly or strongly.
- **Standings:** totals, ranks with ties, the average, and the target notice.
- **Verification:** whether the current version of a score is verified.
- **Totals:** counts for a topic, after fading and the three-answer minimum.

### Writing and signing

Every write goes through one path in the core:

1. Read the row's current revision.
2. Build the row and the field list from `protocol/`.
3. Sign with the member's key for this strand, or with the topic key for an anonymous answer.
4. Write, and report whether another device holds it yet.

The field lists in `protocol/` must match the schema exactly. A test signs and writes every kind of row to catch any difference.

If the outcome of a write is unclear, the core reads the row before trying again. Row ids are created once per action, never per attempt.

### Reading

Stores watch the tables they depend on and re-query when those change. Sereus's change notifications between devices stay off for now, because our trials and Chat's found them slower. Check this again with larger groups.

A strand's database runs one query at a time, and on an old phone each can take 0.3 seconds. So `ReadCache` keeps what a screen read until one of that query's tables changes. Without it, every change made each open screen read everything again, and a save waited behind those reads for up to 40 seconds.

- Screens read with `SignedRows.look`, which uses the cache. A write reads the row's revision with `read`, which doesn't.
- Some changes arrive without a notification, so everything expires after 4 seconds, or later on a device where reading is slow.

Scores are written in Sereus's offline mode, saved on the device first and sent in the background. Trials took 0.1 to 0.4 seconds on a phone that way, against 2 to 6 seconds when several people score at once ([more](Sereus.md#saving-scores)). The app marks a score until it has been sent.

## Data outside the strand

| Data | Where | Reason |
|---|---|---|
| Hidden players | Private to the member | Nobody else should see it |
| Default profile | Private to the member | Copied into a strand on joining |
| Keys for anonymous topics | This device, in secure storage where available | They link a person to an answer |
| Relay and app preferences | This device | |

Hidden players and the profile could follow a person across their devices through a Sereus extension, which is private replicated storage. The first version keeps them on the device. A person with two devices can therefore answer an anonymous topic twice; this is a known limit.

## Joining

1. The creator's app makes an invitation and shows it as a QR code and a link: `https://sereus.org/score/invite#<invitation>`. Because the invitation follows the `#`, browsers don't send it to the web server.
2. The page offers the app or the browser. If the app is installed and the phone recognizes the link, the app may open directly.
3. The app or web app redeems the invitation. The newcomer enters a name meanwhile.
4. When the strand is ready, the core writes the newcomer's player row, and the score sheet opens.

Two points need early testing. Sereus says its strand invitations are sized for links, not QR codes, so the code may be too dense to scan easily. And the choice made on the landing page must survive installing the app, or the person has to scan again.

## Testing

| Level | What it shows |
|---|---|
| Pure calculations | Rounds, ranking and totals |
| Schema rules in local Quereus | Who may write what |
| Backend tests on a local database | Every operation, against the real rules |
| Node harness with several parties | Joining, syncing, offline entry |
| Load test, 30 or more parties | Classroom use |
| Real devices | Join time, same-Wi-Fi connections, Safari |

Browser use on an iPhone depends on Safari, which Sereus has not tested, so that check comes early.
