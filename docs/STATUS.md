# Status

**Stage 1 is done apart from review. Next: initialize Appeus.**

## Stages

Each stage ends with something that works. Releases can be cut after any stage from 5 onward.

### 1. Design
- [x] Questions answered
- [x] Design, architecture, schema and Sereus notes
- [x] Draft schema checked in a local database
- [ ] Reviewed by Kyle

### 2. Project setup
- [ ] Run Appeus init
- [ ] Fill in `design/specs/project.md` from the design documents
- [ ] Move `schema.qsql` to `design/specs/domain/` and update links
- [ ] Add the MIT license file and the Yarn workspace
- [ ] Add the `mobile` and `web` targets
- [ ] Write stories for joining and regular scoring

### 3. Core
- [ ] Sheet and standings calculations, with tests
- [ ] Schema tests, ported from the design check
- [ ] Signing for every kind of row
- [ ] Mock model and sample data

### 4. Early Sereus trials
Done in Node and with throwaway screens, before building much UI.
- [ ] Several parties join one strand and keep score
- [ ] Join time, and several people joining at once
- [ ] QR code density
- [ ] Safari on iPhone
- [ ] Phones only, with a relay

### 5. Regular scoring
- [ ] Create, join and name a strand
- [ ] Score sheet, entry, editing and history
- [ ] Stand-ins, suspend and hide
- [ ] Finish and reopen
- [ ] Landing page and app links
- [ ] Mobile and web

### 6. Trust and housekeeping
- [ ] Verification
- [ ] Photo proof
- [ ] Remove, restore and delete activities
- [ ] Owners: remove members, promote
- [ ] Offline entry with unsent markers

### 7. Feedback
- [ ] Load test with 30 to 100 parties
- [ ] Topics and answers
- [ ] Anonymous topics
- [ ] Live totals for the presenter

### 8. Release preparation
- [ ] Logo and icons
- [ ] Terms of use, with legal advice
- [ ] Accessibility review
- [ ] Store listings

## Open questions

None of these blocks setup.

- Should any member be able to create an activity, or only owners? The design says any member. A teacher may want a limit.
- Can a presenter lower a student's raised hand? The design has only the student doing so.
- Does the word "strand" appear in the app, as in Chat, or do we say "group"?
- Who runs the default relay, and can it carry classroom traffic?

## Future ideas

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
