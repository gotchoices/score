# Status

**The Android app keeps score. People can start a strand, invite others, play, correct and verify scores, keep score for a stand-in, step away and leave. Four phones have played with no computer involved. It also does feedback: topics that people answer by name or anonymously. Feedback has been tried on four phones. An audience or a panel can also score the entries in a contest; that part has been tried only with sample data. The web app does all of this, but is ready to publish. It works best when the strand's creator has a [cadron](Sereus.md#a-cadron-instead-of-a-relay). Next: manual testing, and faster joining for groups.**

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
- [x] Backend for feedback
- [x] Link the core into the mobile app
- [x] Link the core into the web app

### 4. Early Sereus trials
Done in Node and with throwaway screens, before building much UI.
- [x] Several parties join one strand and keep score
- [ ] Join time, and several people joining at once: too slow. It happens with Sereus alone, reported as [sereus #102](https://github.com/gotchoices/sereus/issues/102)
- [x] Two Android phones join a strand and keep score with a computer
- [ ] QR code density: read from a screenshot, not yet by a phone's camera
- [ ] Safari on iPhone: WebKit on a computer works
- [x] A phone and a browser in one game, through the public relay
- [x] Someone disappearing mid-game, with a cadron
- [ ] Someone disappearing mid-game, without a cadron: nothing is lost, but phones become very slow
- [x] Phones only, with a relay
- [ ] Direct connections between phones ([why](Sereus.md#phones-and-a-relay-only)):
  - [x] Opening one: a libp2p bug, fixed with the patch in `apps/mobile/.yarn/patches`. Drop the patch once Sereus uses `@libp2p/webrtc` 8.0.5 or later ([sereus #103](https://github.com/gotchoices/sereus/issues/103))
  - [ ] Keeping it: data stops flowing after a minute or two while the connection still looks alive. Cause unknown
- [ ] iPhone, or its simulator: the app starts in the simulator; joining a strand is not tested

### 5. Regular scoring
- [x] Create, join and name a strand (mobile)
- [x] Score sheet, entry, editing and history (mobile)
- [x] Stand-ins, suspend and hide (mobile)
- [x] Finish and reopen (mobile)
- [x] Rename a game, or change its settings
- [x] Landing page
- [ ] App links: in the app; they need the site published again, and iOS needs Associated Domains
- [x] The same in the web app, tested in Chromium, Firefox and WebKit
- [x] Presentation view (web)
- [x] Publish the web app: it must be able to reach the relay from an `https` page ([how](../apps/web/README.md#publishing)). WebRTC-Direct does this without a certificate authority. `relay.sereus.org` does it since 2026-12-29, tested over the internet in Chrome, Firefox and WebKit. Published 2026-12-29 at `https://sereus.org/score/app/`, where a two-person game passed in all three. Next: try a real iPhone

### 6. Trust and housekeeping
- [x] Verification (mobile)
- [x] Photo proof
- [x] Add and remove an always-on cadron (mobile and web)
- [x] Remove, restore and delete activities (mobile)
- [x] Managers: remove members, promote (mobile)
- [x] Manager invitations
- [x] Offline entry with unsent markers (mobile)

### 7. Feedback
- [x] Load test with 30 people, simulated on one computer ([results](Sereus.md#large-groups))
- [ ] Load test with real phones, and with more than 30
- [ ] Check that the public relay has room for a class: two places for each person. Sereus’s standalone relay has 500, and since 2026-12-29 its other limits match ([sereus #104](https://github.com/gotchoices/sereus/issues/104)). `relay.sereus.org` has the update
- [ ] Two relay faults in js-libp2p, with fixes offered: places kept after a device leaves ([PR 3824](https://github.com/libp2p/js-libp2p/pull/3824)), and a device that changes network can't be reached for up to a minute ([PR 3825](https://github.com/libp2p/js-libp2p/pull/3825)). Once released, Sereus's relay needs the new version
- [x] Topics and answers (mobile and web), tested with sample data and on a live strand of two computers
- [x] Anonymous topics
- [x] Live totals for the presenter, and topics in the presentation view (web)
- [x] Try it on phones: three people, through the public relay
- [x] Contests: score several entries, with a ranking (mobile and web), tested with sample data
- [ ] Contests on a live strand, and on phones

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

- **What happens to a stand-in when their keeper leaves?** Today nobody can enter their scores any more, because each score is signed by the keeper. Another member could take them over from the next round, or add them again as a new stand-in.
- Who runs the default relay, and can it carry classroom traffic?
- **To review: ship without a default relay?** Both apps start with `relay.sereus.org` built in ([mobile](../apps/mobile/src/host/phone.ts), [web](../apps/web/src/lib/sereus/host.ts)), and only Settings says so. Kyle's instinct, for later: supply no default. Follow chat's pattern, where the app alerts the user that a relay or cadron is needed and sends them to a page on sereus.org to choose one, eventually from a list. The app must then also accept having no relay, for people with a reachable cadron.

## Future ideas

- **Phones and a relay only:** make strands work well with no always-on machine ([what it needs](Sereus.md#phones-and-a-relay-only)). Deferred until strands with a cadron work well.
- **Teams or partnerships** in regular scoring ([notes](#notes-on-teams)).
- **Contests:** questions that count for more than others, and audiences larger than a class.
- **Results across activities,** such as season standings or win counts.
- **Trend chart** for continuous feedback topics.
- **A NativeScript mobile app** on the same core.
- **A command-line version,** useful for testing.
- **Notifications** while the app is closed.
- **Carrying private settings** across a person's devices.
- Scan an invitation with a laptop's webcam in the web app. It would need a QR library, because several browsers have no reader built in. Try it on a real laptop first: the code is dense, and many webcams have fixed focus. Pasting the link works meanwhile

### Possible activity types

These differ in how results are recorded, not in the rules of any game. Regular scoring already suits card, dice, word and trivia games, golf, and anything else counted in rounds. Contests, where an audience or a panel scores each act, are part of feedback. The rest are listed with the most useful first. None is planned.

| Type | What is recorded |
|---|---|
| Tally | A counter tapped up and down ([notes](#notes-on-tallies)) |
| Win/loss | Who won each game, with a running count. Chess, pool, a board game evening |
| Ranking | Finishing order in each round, turned into points |
| Timed | Times instead of points. Could be a setting of regular scoring, with low winning |
| Bid and result | Two numbers per round, with points still entered by hand. Spades, oh hell |
| Checklist | Items each person has completed |
| Bracket | Pairings and who advances. Close to game rules, so last |

A smaller setting for regular scoring would cover more games: starting everyone at a number and counting down (darts).

### Notes on teams

- **What works today:** name one column for the whole team, such as "Kyle & Ann", as a player's own name or as a stand-in. One person enters its scores.
- **What a team feature would add:** any partner could enter the team's scores, and a person could change teams from one game to the next without changing their name.
- **What it would take:** each score is signed by the one person who keeps that column, so sharing a column changes the rules in the database. That means a new schema version, which every member must install.
- **Worth doing when** people ask to share the entering. Sharing a column would also settle who enters a stand-in's scores after their keeper leaves.

### Notes on tallies

- **What it is:** a counter for each person or thing, tapped up or down. There are no rounds, so nobody is ever "missing".
- **Uses with more than two:** laps, reps, goals by player, books read, chores, sightings on a trip, points handed out by a host.
- **What works today:** regular scoring, with a round for each change. That is clumsy when points come one at a time.
- **To decide:** whether anyone may tap any counter, or only their own. Two people tapping at once must both count, so each tap would be stored as its own entry, not as a new total.
- **Watch for:** many small writes. Saving a score already takes seconds to reach everyone, so taps should be gathered and sent together.
