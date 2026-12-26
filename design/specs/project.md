# Project Spec

Key decisions for the project. The reasoning is in [docs/Design.md](../../docs/Design.md) and [docs/Architecture.md](../../docs/Architecture.md).

## Purpose

**What problem does this project solve?**

A group that wants to keep score, or a presenter who wants live feedback, can share a scoreboard with no server and no accounts. Each person enters their own results, and the shared database enforces who may write what. Score records results; it does not know the rules of any game.

Score also exercises the Sereus stack and shows where it needs improving ([docs/Sereus.md](../../docs/Sereus.md)).

**Who are the target users?**

- Friends and families playing games, usually 2 to 10 people in one place
- Teachers and presenters with 20 to 100 participants

**Delivery posture:**

- Production / Industrial-strength — optimize for correctness, scalability, accessibility, maintainability

## Platforms

- [x] Mobile (iOS/Android)
- [x] Web (phone, tablet and desktop browsers)
- [ ] Desktop (Electron, Tauri)

**Are experiences different per platform?**

The same features and words on each, laid out to suit it. The web app must work well on a phone, because someone who scans an invitation without the app may join there.

## Identity (publisher + app id)

- **Publisher id (reverse-DNS domain)**: `org.sereus`
- **Preferred app name**: `score`
- **Display name**: Sereus Score
- **Default mobile app id (reverse-DNS)**: `org.sereus.score`
- **Links**: `https://sereus.org/score/`

## Apps

| App Name | Platform | Framework | Status |
|----------|----------|-----------|--------|
| mobile | iOS/Android | react-native | scaffold |
| web | browser | sveltekit | scaffold |
| cli | node | none (TypeScript) | possible later |

## Toolchain

### Mobile

- Framework: react-native
- Runtime: bare
- Language: typescript
- Package manager: yarn

### Web

- Framework: sveltekit, built as static files
- Language: typescript
- Package manager: yarn

## Data Strategy

- [x] Local-first with sync
- [ ] Cloud-only (backend API)
- [x] Offline support required
- [x] Real-time updates needed

**Backend:**

None. Data lives on closed Sereus strands and is read and written with Quereus SQL. The schema is [domain/schema.qsql](domain/schema.qsql), explained in [docs/Schema.md](../../docs/Schema.md).

## Shared Resources

- [x] Domain contract — `design/specs/domain/`
- [x] Sample data — `packages/core/src/local/`, loaded into a local Quereus database. There are no full mocks ([docs/Architecture.md](../../docs/Architecture.md#local-and-live)). A screen variant names a sample game, not a `mock/data/` file, so Appeus's `check-variants.sh` doesn't apply as is.
- [x] Shared code — `packages/core` holds all control logic, for every app. `packages/resources` holds text, colors and the logo. Apps contain screens and platform wiring only, and do not generate data code of their own.

## Notes

- **Words:** the app gently teaches Sereus terms, starting with "strand".
- **Must stay fast:** joining, entering a score, and seeing other people's scores arrive.
- **Expected scale:** 2 to 10 people for regular scoring, 20 to 100 for feedback. Larger groups scroll.
