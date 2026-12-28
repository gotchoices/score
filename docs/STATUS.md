# Status

**The Android app keeps score. People can start a strand, invite others, play, correct and verify scores, keep score for a stand-in, step away and leave. Four phones have played with no computer involved. It also does feedback: topics that people answer by name or anonymously. Feedback has been tried on four phones. The web app does all of this, but can't be published until the relay accepts secure connections. It works best when the strand's creator has a [cadron](Sereus.md#a-cadron-instead-of-a-relay). Next: manual testing, and faster joining for groups.**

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
- [x] Load test with 30 people, simulated on one computer ([results](Sereus.md#large-groups))
- [ ] Load test with real phones, and with more than 30
- [ ] Check that the public relay has room for a class: two places for each person. Sereus’s standalone relay has 500, but takes only 5 new connections a second from one address, holds 300 devices, and links each to 32 others ([sereus #104](https://github.com/gotchoices/sereus/issues/104))
- [ ] Two relay faults in js-libp2p, with fixes offered: places kept after a device leaves ([PR 3824](https://github.com/libp2p/js-libp2p/pull/3824)), and a device that changes network can't be reached for up to a minute ([PR 3825](https://github.com/libp2p/js-libp2p/pull/3825)). Once released, Sereus's relay needs the new version
- [x] Topics and answers (mobile and web), tested with sample data and on a live strand of two computers
- [x] Anonymous topics
- [x] Live totals for the presenter, and topics in the presentation view (web)
- [x] Try it on phones: three people, through the public relay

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
- **Teams or partnerships,** as an option in regular scoring first, since most common games that Score handles badly today are played in pairs. A player could stand for a team.
- **Results across activities,** such as season standings or win counts.
- **Trend chart** for continuous feedback topics.
- **A NativeScript mobile app** on the same core.
- **A command-line version,** useful for testing.
- **Notifications** while the app is closed.
- **Carrying private settings** across a person's devices.

### Possible activity types

These differ in how results are recorded, not in the rules of any game. Regular scoring already suits card, dice, word and trivia games, golf, and anything else counted in rounds. The rest are listed with the most useful first.

| Type | What is recorded |
|---|---|
| Tally | A counter that anyone, or each person, taps up and down. No rounds, so nobody is ever "missing". Table tennis, cornhole, laps, habits |
| Judged | Several people score each entrant, combined by average or total. Cook-offs, talent shows, class presentations. Needs its own tables, because the scorer isn't the one being scored |
| Win/loss | Who won each game, with a running count. Chess, pool, a board game evening |
| Ranking | Finishing order in each round, turned into points |
| Timed | Times instead of points. Could be a setting of regular scoring, with low winning |
| Bracket | Pairings and who advances. Close to game rules, so last |

Two smaller settings for regular scoring would cover more games: starting everyone at a number and counting down (darts), and a bid beside each score (spades, oh hell).
| Bid and result | Two numbers per round, with points still entered by hand |
| Checklist | Items each person has completed |
