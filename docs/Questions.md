# Questions before Design.md

These come from reading [Brainstorm.md](Brainstorm.md) against the Sereus docs and the chat, health, bonum and taleus projects.

Each question has a **Proposed** answer. Write on the **Answer** line only where you disagree or want to add something; a blank line accepts the proposal. Questions marked **no proposal** need your answer.

Part 1 decides the architecture, so those answers matter most. Part 2 shapes the schema and screens. Part 3 only affects the scaffold.

## Part 1: Decisions that shape the architecture

### 1. How anonymous is "anonymous"?

Every member's device can hold and query the strand's data. If an anonymous vote is stored with its author, a student with a modified app could read who said what, even though our screens never show it. "One-time" makes this harder, because something must stop a second vote without naming the voter.

- **a. Hidden by the app only.** Simple. The author is in the data, and the app says so honestly.
- **b. Author left out of the row.** Votes carry a random per-topic id. Casual inspection shows nothing, but a modified app can vote twice, and the network may still reveal which device wrote a row.
- **c. Cryptographic anonymity.** One vote per member, unlinkable to the voter. This is a substantial piece of design work with no example that I found in the sibling projects.

**Proposed:** b for the first version, described to users as "names are not recorded", with c left as a later option.

**Answer:**

### 2. How strongly are the scoring rules enforced?

Examples are "you can only enter scores for yourself or people you added" and "you can't verify your own score". The app can enforce these, or the database schema can, using signed rows as taleus does. Schema enforcement stops a modified app from cheating, but costs more design and slower writes.

**Proposed:** Schema-enforced signatures on scores, edits and verifications, since attribution is a central feature. Everything else is enforced by the app.

**Answer:**

### 3. Open or closed strands?

A strand's type is fixed when it is created.

- **Open:** anyone with the link can join, and nobody can be removed.
- **Closed:** membership is recorded, and a manager can remove people. Joining takes an extra step, and shareable invitations can only come from the person who founded the strand.

One invitation that many people scan is supported for both types.

**Proposed:** Closed, using one multi-use invitation with an expiry. The founder can reissue or cancel it. This allows removing a stranger who scanned the classroom QR.

**Answer:**

### 4. How does a new group get connected when nobody has an always-on machine?

Phones and browser tabs can't accept connections directly, so they need a relay. The founder's device must also be awake while people join, unless the founder has an always-on node.

- Can the app ship with a default public relay, such as relay.sereus.org?
- Must a game work with no internet at all, such as at a campsite with phones on the same Wi-Fi or none?

**Proposed:** Ship a default relay. Joining needs internet. After joining, you can enter scores offline and they sync later.

**Answer:**

### 5. How fast must joining be?

Brainstorm says "quickly". In chat's test notes, getting from Join to the conversation took about 6 to 28 seconds on a Galaxy S21, and 18 to 93 seconds on an old Galaxy S7. That does not include installing the app.

- What is the longest acceptable wait at a card table? In a classroom?
- Is a "joining…" screen where you can already set your name and avatar good enough?

**Proposed:** Target under 15 seconds on a recent phone, with name and avatar setup filling the wait.

**Answer:**

### 6. What happens when someone scans the QR without the app?

This decides how important the web app is. If a scan opens a working web page, a class can start immediately. If not, 30 students must first install an app.

A web participant is reachable only while the tab is open, and clearing browser data loses their identity. The Sereus docs also list Firefox and Safari as untested, and Safari is what an iPhone scan would normally open.

**Proposed:** The link opens the app if installed, otherwise the web app, with an offer to install. This makes the web app part of the first release and Safari testing an early task.

**Answer:**

### 7. How large can a group get?

Card tables are 3 to 8 people and a class is about 30. Are lecture halls (200+) or public events in scope? I found no measurements of 30 devices joining and voting at once, so I would test that before promising it.

**Proposed:** Design for up to 40 participants, and run a 30-device test before building Feedback screens.

**Answer:**

## Part 2: Product behavior

### Rounds and scoring

**8. When does a new round appear?** Brainstorm says "any time someone fills in their score", so one fast player could open round 5 while others are still on round 2. Is that intended?

**Proposed:** Yes, but each person can only be one round ahead of their own last entry. Missing scores stay highlighted. Rounds are worked out from the scores, not stored, so two phones can't create the same round twice.

**Answer:**

**9. What can a score be?** Negative numbers, decimals, or a deliberate "pass" that differs from a missing entry?

**Proposed:** Whole numbers, including negatives, plus an explicit "sat out". No decimals at first.

**Answer:**

**10. How does a game end?** Options include a target score, a fixed number of rounds, or someone declaring it finished. Can a finished game be reopened?

**Proposed:** Anyone can mark it finished or reopen it, and both are logged. An optional target score only prompts; it never ends the game.

**Answer:**

**11. Are teams needed?** Partnership games such as Spades and Pinochle keep one score per pair.

**Proposed:** Not in the first version, but the schema scores a "player" rather than a member, so a player could later be a team.

**Answer:**

**12. What about people who arrive late or leave early?** Does a late player start at zero, at the average, or at a chosen score? Is an early leaver still ranked?

**Proposed:** Start at zero, with an optional starting score. Leavers are marked inactive, keep their total, and stop showing as missing.

**Answer:**

**13. Does everyone in the strand play every activity?** Brainstorm says each person who joins is registered in the activity, but a group of eight may have two games running.

**Proposed:** Opening an activity offers "Join" or "Just watch". Only those who join appear in the scores.

**Answer:**

### Trust, edits and proxies

**14. Who can verify a score?** Can the person who entered a score for someone else also verify it? Is one verification enough? Can someone dispute a score?

**Proposed:** Anyone except the player and whoever entered the score. One is enough, and the app shows who verified. No dispute feature at first.

**Answer:**

**15. How long can scores be edited?** At any time, or only until the game is finished? Can the activity's creator correct someone else's score?

**Proposed:** Only the person allowed to enter a score can edit it, until the game is finished. Every edit is kept in the history, visible to everyone, and clears any verifications.

**Answer:**

**16. What happens to a proxy player later?** If their phone turns up, can they take over their own scores? If the scorekeeper leaves, can someone else take over?

**Proposed:** Both are allowed. The current scorekeeper hands over, or anyone can take over if that person has left. Past entries keep their original attribution.

**Answer:**

**17. How is proof handled?** Can proof be added or replaced after entry? Should photos be camera-only, so an old picture can't be used?

**Proposed:** Photos only, taken in the app, one or more per score. They can be added later but not removed; replacing one is logged as an edit.

**Answer:**

### Feedback activities

**18. What answer types are needed?** Scenario 2 implies yes/no (homework), a level (understanding), a raised hand (question), and a two-ended scale (slower/faster).

**Proposed:** Those four, plus multiple choice. "Do you have a question" can include optional text.

**Answer:**

**19. What does "continuous" show?** I read it as each person having one current answer they can change, with the display showing the present total. Should old answers fade, for example a "slow down" from 20 minutes ago? Should the teacher see a trend over the lesson?

**Proposed:** One current answer each, with an adjustable fade that defaults to 5 minutes for pace and none for the others. The trend chart comes later.

**Answer:**

**20. Who can create topics and see results?** Brainstorm says totals are visible to all, but a teacher may want students to answer before seeing the totals. In a small group, a total can also reveal an individual's answer.

**Proposed:** Only the activity's creator adds topics. The creator chooses "everyone sees totals" or "totals after you answer". Anonymous totals stay hidden until 3 people have answered.

**Answer:**

### Strands and identity

**21. How does deletion work?** Must the people who left, or who never return, also delete an activity before it is really gone? Is a real deletion permanent, including photos?

**Proposed:** Only current members count. When the last one deletes it, the activity and its photos are removed permanently, after a warning to that person.

**Answer:**

**22. Is a person's profile shared between strands?** Is it one name and avatar everywhere, or one per group? Should it carry over from chat?

**Proposed:** One default profile, changeable per strand. No link to chat at first.

**Answer:**

**23. Do people want results across games?** Examples are "Friends Rummy Group" season standings or win counts.

**Proposed:** Not in the first version, but keep finished games queryable so it can be added.

**Answer:**

**24. Are notifications needed when the app is closed?** An example is "Your score is missing for round 4".

**Proposed:** No. In-app highlights only.

**Answer:**

**25. Will students under 18 use this, and is that a concern for you?** Names, photos and answers would be stored on classmates' devices. School use may bring legal and app-store requirements. **No proposal.**

**Answer:**

## Part 3: Scope and scaffold

**26. What is in the first release?** **Proposed:** Scenario 1 (regular scoring) on mobile and web first. Feedback follows as the second release, with its needs allowed for in the schema.

**Answer:**

**27. Are there other scoring types you already have in mind?** Examples are win/loss, tournament brackets, timed events, golf-style par, or bidding games where the app computes the score. **No proposal.** Even a rough list would keep the schema from ruling them out.

**Answer:**

**28. Which mobile framework?** Chat and health use React Native. Bonum plans NativeScript-Svelte with React Native as its fallback. **Proposed:** React Native (bare) and TypeScript, because chat has already solved the Sereus integration, QR scanning, camera and deep links there.

**Answer:**

**29. Which web framework?** **Proposed:** SvelteKit, as in health and bonum.

**Answer:**

**30. Which repository layout?** **Proposed:** Chat's [app-family layout](../../chat/docs/app-family.md): `apps/mobile`, `apps/web`, `packages/core` for the schema and shared logic, `packages/resources`, `design/`, `mock/`, `site/` and `test/`. Yarn throughout. Screens run on mock data first, then on Sereus.

**Answer:**

**31. Where does the design live?** Appeus keeps decisions in `design/specs/project.md` and the schema in `design/specs/domain/`. **Proposed:** `docs/Design.md` holds the overview, concepts and reasoning, and links to those files without repeating them.

**Answer:**

**32. What are the names and addresses?** **Proposed:** App id `org.sereus.score`, displayed as "Sereus Score", with links at `sereus.org/score`, matching the sibling apps.

**Answer:**

**33. How should the repository be set up?** `score/` is not a git repository yet. Which GitHub organization, public or private, and which license? **No proposal** on those three. I would run Appeus's init script, which also creates the git repository unless told not to.

**Answer:**

**34. What should it look like?** Do you want to reuse chat's colors and logo style, or give Score its own identity? Which languages at launch? **Proposed:** Share the Sereus family look with its own icon. English only, with text kept in string files for translation.

**Answer:**

## What happens next

Once Part 1 is answered, I can write `docs/Design.md` and a draft schema. Parts 1 and 3 together are enough to run Appeus and create the scaffold. Part 2 answers feed the stories and can arrive in any order.
