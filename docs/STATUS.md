# Status

**The Android app keeps score. People can start a strand, invite others, play, correct and verify scores, keep score for a stand-in, step away and leave. Three phones have played a round with no computer involved. The web app does the same, but can't be published until the relay accepts secure connections. When a player disappears, phones become very slow ([details](Sereus.md#when-someone-disappears)). Next: that, then faster joining.**

## Stages

Each stage ends with something that works. Releases can be cut after any stage from 5 onward.

### 1. Design
- [x] Questions answered
- [x] Design, architecture, schema and Sereus notes
- [x] Draft schema checked in a local database
- [x] Reviewed by Kyle

### 2. Project setup
- [x] Run Appeus init
- [x] Fill in `design/specs/project.md` from the design documents
- [x] Move `schema.qsql` to `design/specs/domain/`
- [x] Trace the logo to SVG and make the app icons
- [x] Add the `mobile` and `web` targets
- [x] Add the MIT license file, and the Yarn workspace with `packages/core`
- [x] Stories for [mobile](../design/stories/mobile/index.md) and [web](../design/stories/web/index.md)

### 3. Core
- [x] Sheet and standings calculations, with tests
- [x] Schema tests
- [x] The list of columns each signature covers, and sample games
- [x] Signing with a member's Sereus key
- [x] Backend for regular scoring: queries and signed writes, tested on a local database
- [x] Backend for photos and manager invitations
- [ ] Backend for feedback
- [x] Link the core into the mobile app
- [x] Link the core into the web app

### 4. Early Sereus trials
Done in Node and with throwaway screens, before building much UI.
- [x] Several parties join one strand and keep score ([results](Sereus.md#what-the-first-trials-showed))
- [ ] Join time, and several people joining at once: too slow. The [cause](Sereus.md#why-joining-together-is-slow) is in Optimystic
- [x] Two Android phones join a strand and keep score with a computer
- [ ] QR code density: read from a screenshot, not yet by a phone's camera
- [ ] Safari on iPhone: WebKit on a computer works
- [x] A phone and a browser in one game, through the public relay
- [x] Someone disappearing mid-game, with a cadron
- [ ] Someone disappearing mid-game, without a cadron: nothing is lost, but phones become very slow
- [x] Phones only, with a relay
- [ ] iPhone, or its simulator: the app starts in the simulator; joining a strand is not tested

### 5. Regular scoring
- [x] Create, join and name a strand (mobile)
- [x] Score sheet, entry, editing and history (mobile)
- [x] Stand-ins, suspend and hide (mobile)
- [x] Finish and reopen (mobile)
- [x] Rename a game, or change its settings: covered by automated tests, not yet tried on a phone
- [x] Landing page
- [ ] App links: in the app; they need the site published again, and iOS needs Associated Domains
- [x] The same in the web app, tested in Chromium, Firefox and WebKit
- [x] Presentation view (web)
- [ ] Publish the web app: the relay needs a secure address first ([how](../apps/web/README.md#publishing))

### 6. Trust and housekeeping
- [x] Verification (mobile)
- [x] Photo proof
- [x] Add and remove an always-on cadron (mobile and web)
- [x] Remove, restore and delete activities (mobile)
- [x] Managers: remove members, promote (mobile)
- [x] Manager invitations
- [x] Offline entry with unsent markers (mobile)

### 7. Feedback
- [ ] Load test with 30 to 100 parties
- [ ] Topics and answers
- [ ] Anonymous topics
- [ ] Live totals for the presenter, and topics in the presentation view

### 8. Release preparation
- [ ] Android release: test build published with the real key ([how](../apps/mobile/README.md#release)); not in a store
- [ ] Terms of use, with legal advice
- [ ] Accessibility review
- [ ] Store listings

## Issues found in Appeus

Not yet reported or fixed.

- The React Native scaffold is built in a temporary folder and then moved, with `ios/build` and `ios/Pods` included. Those hold absolute paths, so the first `pod install` fails until they are deleted.
- It installs with npm even when yarn is chosen, leaving `package-lock.json` behind.
- The SvelteKit scaffold uses the older `<slot />` form in its layout, and an empty file as its favicon.

## Open questions

None of these blocks setup. Each story also lists its own under "Open", with a suggested answer where there is one.

- Who runs the default relay, and can it carry classroom traffic?

## Future ideas

- **Phones and a relay only:** make strands work well with no always-on machine ([what it needs](Sereus.md#later-phones-and-a-relay-only)). Deferred until strands with a cadron work well.
- **Teams or partnerships,** either as an option in regular scoring or as a new activity type. A player could stand for a team.
- **Results across activities,** such as season standings or win counts.
- **Trend chart** for continuous feedback topics.
- **A NativeScript mobile app** on the same core.
- **A command-line version,** useful for testing.
- **Notifications** while the app is closed.
- **Carrying private settings** across a person's devices.

### Possible activity types

These differ in how results are recorded, not in the rules of any game.

| Type | What is recorded |
|---|---|
| Win/loss | Who won each game, with a running count |
| Ranking | Finishing order in each round |
| Timed | Times instead of points |
| Tally | A counter that anyone, or each person, taps up and down |
| Judged | Several people score each entrant, combined by average or total |
| Bracket | Pairings and who advances |
| Bid and result | Two numbers per round, with points still entered by hand |
| Checklist | Items each person has completed |
