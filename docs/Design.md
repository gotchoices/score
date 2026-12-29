# Sereus Score: design

This document describes what Score does and why. How it is built is in [Architecture.md](Architecture.md), the data model is in [Schema.md](Schema.md), and what remains to be done is in [STATUS.md](STATUS.md).

## Principles

1. **A scoreboard, not a referee.** The app never learns game rules. It doesn't decide what a late arrival starts with, whether scores must be verified, or when a game is over. The group decides, and the app makes the facts easy to see.
2. **You own what you enter.** Only you can enter or change your scores. The database enforces this, not just the app.
3. **Nothing is quietly changed.** Edits are kept and everyone can see them.
4. **Joining is the first impression.** Scan, give a name, play.
5. **Exercise Sereus.** Score is also a test of the Sereus stack. Where a feature belongs in Sereus, we ask for it there instead of working around it ([Sereus.md](Sereus.md)).

## Terms

| Term | Meaning |
|---|---|
| **Strand** | A group and its shared data, such as "Friends Rummy Group" |
| **Member** | A person who has joined the strand with their own device |
| **Manager** | A member who can create activities, and admit and remove others. The creator is the first manager. |
| **Player** | Anyone who can have a score: a member, or a stand-in |
| **Stand-in** | A player without a device, added and scored by a member |
| **Keeper** | The member who enters a player's scores. You are your own keeper. |
| **Activity** | One game or feedback session in a strand. Each has a type. |
| **Round** | One numbered row of scores in a regular activity |
| **Topic** | One question in a feedback activity |

## Strands

### Creating and joining

- Anyone can create a strand and name it. The creator becomes its manager.
- Strands are **closed**: Sereus records who the members are. Ownership of scores depends on that record, so open strands are not offered.
- The creator shares an invitation as a QR code or a link. There are two kinds ([below](#two-kinds-of-invitation)). Either expires after a few hours by default, and the creator can make a new one at any time.
- The link leads to a page at `sereus.org/score` that offers to open or download the app, or to join in the browser. The web app works on phones, tablets and computers.
- While the connection is being made, the newcomer sets a name and, optionally, a picture. A default profile fills these in for later strands and can be changed for any one strand.

A person who joins on a second, unrelated device or after clearing their browser is a new member. The app does not try to merge them with their earlier self.

### Two kinds of invitation

| | Member invitation | Manager invitation |
|---|---|---|
| For | Any number of people | One person |
| They can | Score, verify and answer | Also create activities and manage members |
| Default choice | Yes | No |

This gives the creator control over who sets things up. A teacher hands out member invitations; a group of friends might make everyone a manager.

A manager invitation works for one person because a manager can remove anyone, so a stray copy would be risky. The newcomer joins as a member at once and becomes a manager a moment later, when a manager's app is open to confirm it automatically. Until then the app shows "Waiting to become a manager".

### Managers

- A manager can create activities, remove a member, and make an existing member a manager.
- Managers are equal: any manager can remove any other, including the creator. The app says so before promoting someone or sharing a manager invitation.
- For now, only the creator's devices can produce a shareable invitation, a Sereus limit that the app states plainly.

### Leaving

Leaving takes you off the strand's member list, and then your app forgets the strand. Your name and scores stay for the others. Highlighting of your blanks stops, nobody can add to your scores, and you no longer count when an activity is being deleted. Coming back takes a new invitation, and makes you a new member.

- **Stand-ins you keep** stay too, and nobody can add to their scores either. The app says so first.
- **Managers** stop being managers as part of leaving. If you are the only manager, the app suggests making someone else one first, because otherwise nobody could create activities or remove members.
- **The last member** can't leave the list. The app just forgets the strand.
- **Without a connection,** the others can't be told. The app offers to wait, or to forget the strand anyway. If you forget it, you remain on the list until a manager removes you.
- **Unsent scores** would be lost, so the app says so before you leave.

Someone a manager removes is told so on every screen of the strand, if the news reaches their device. It may not: the others stop talking to it at once. Then the strand looks as if nobody else is there until the app restarts, and leaving offers to forget it after about half a minute. After a restart the old scores can no longer be opened.

### Staying connected

- The app ships with a default relay, which the user can change. A relay passes traffic between devices that can't reach each other directly.
- Devices on the same Wi-Fi should connect directly where possible.
- An always-on machine makes a strand more dependable, but a game should work with only phones and a relay while everyone has the app open.
- Joining needs a connection. After that, scores entered while offline are kept and sent later, and the app shows which ones have not been sent.

## Activities

Any manager can create an activity by choosing a type and a name. Everyone on the strand sees it and is assumed to be taking part. If only some of the group is present, the natural choice is a new strand for those people.

- **Finishing:** any member can mark an activity finished or reopen it. Both are recorded with a name. The app stops offering score entry on a finished activity.
- **Presenting:** the web app has a presentation view of any activity, for a projector or a tablet on the table. It is large, updates by itself and has no controls. For a game it shows the standings and scores; for feedback, only the topics the presenter picks, without names unless the presenter chooses to show them.
- **Removing:** removing an activity hides it from your own list, and you can bring it back. When every current member has removed it, its data and photos are deleted for good. The last person is warned before that happens. People who have [left](#leaving) don't count.

## Regular scoring

### The score sheet

Players are columns and rounds are rows, with totals and rank always visible. With 2 to 10 players it should fit comfortably; larger groups scroll, and your own column stays in view.

- The creator chooses whether high or low wins, or neither. An optional target score shows a notice when someone reaches it and does nothing else.
- Scores are whole numbers and can be negative.
- Ties share a rank. A player is ranked once they have a score.
- The average total of the players who have scores is shown, which gives a late arrival a sensible number to consider.

### Rounds

Rounds are not created by anyone. They follow from the scores:

- You see every round that anyone has a score for.
- You can fill any of your own blanks in those rounds. Once they are full, you get one new blank for the next round.
- So nobody waits for anyone else. New rounds open one at a time, each when you fill the one before. A fast player can run ahead, which shows as missing scores for the others.

The same applies to each stand-in you keep.

**Example.** Ann and Bob have both filled rounds 1 to 3. Ann enters round 4. Ann now has a blank for round 5, and Bob sees Ann's round 4 beside his own blank.

### Missing scores

A blank in a round that someone else has filled is missing. The player is highlighted for everyone, with no sound or pop-up:

- **Mild** when only the latest round is missing, which is normal while people are still entering scores.
- **Strong** when an earlier round is missing.

The highlight uses an icon or text as well as color.

On a finished activity nothing is highlighted, and players without any scores are left out.

### Late arrivals

A late arrival sees the earlier rounds as blanks and fills them however the group agrees, for example the average in round 1 and zeros after it. A **Fill my blanks with zero** button saves the typing. There is no special rule or starting score.

### Suspending and hiding

| | Suspend | Hide |
|---|---|---|
| Who | You, for yourself or a stand-in you keep | Anyone, for any player |
| Who sees it | Everyone | Only you |
| Scope | One activity | One activity |
| Effect | Highlighting stops. Scores and rank remain. | The player's column is not shown to you. |
| Undo | Resume at any time. Blanks count as missing again. | Show again at any time. |

Hidden players still count in the ranking, with a note such as "1 hidden", so that everyone sees the same standings.

Hiding also covers someone who left without suspending.

### Stand-ins

A member can add a player by name and keep score for them. The stand-in belongs to the strand, but takes part only in the activities its keeper adds it to. When a new game starts, the app offers the stand-ins you already keep.

If that person later gets a device, they join as a new member and start from there. The keeper can suspend the stand-in, whose scores remain. The two are not merged, and a stand-in can't be handed to another keeper.

### Verifying

Any member can verify a score except its keeper. One verification is enough to mark it, and the app shows who verified it. Any change to the score clears the mark, because the verification was for the earlier number. A verifier can also take a verification back, and the history shows both. Whether verification is expected is up to the group.

### Proof

The keeper can attach photos to a score, taken in the app at the time. Others see that proof exists and can open it. Photos can be added later but not removed. To replace one, the keeper edits the score, which starts a new version with its own photos.

"Taken in the app" is a rule of our app. It can't be proved to others that a photo is fresh.

### Editing and history

A keeper can change a score until the activity is finished, or clear it if it was entered in the wrong round. A cleared score is a blank again, so it counts as missing if others have scored that round. Every version, including a clearing, is kept, with its time, and anyone can view the history. Times come from the writer's own device, so they are helpful but not proof.

## Feedback

Feedback is designed for 20 to 100 people. The creator of the activity adds topics, and members answer. Stand-ins don't take part, and there is no highlighting of people who haven't answered.

### Topics

| Kind | Answer | Example |
|---|---|---|
| Yes/no | One of two | Did you do your homework? |
| Level | A position on a short scale | Are you understanding this? |
| Raised hand | Up or down, with an optional comment | Do you have a question? |
| Two-ended scale | A position between two opposites | Slow down / go faster |
| Choice | One of several | Which topic next? |
| Score several entries | 1 to 5 or 1 to 10, for each entry | How good was this act? |

Each topic also has these settings:

- **Named or anonymous.** Fixed when the topic is created, so an anonymous topic can't be turned into a named one.
- **One-time or continuous.** Also fixed. A one-time answer is final. A continuous answer can be changed at any time, and only the current one counts.
- **Fade.** On a continuous topic, answers can stop counting after a while. The default is 5 minutes for a two-ended scale and no fade for the rest.
- **When totals are shown.** To everyone at once, or to each person after they answer. The creator always sees them.

A raised hand is always continuous and has no fade. On a named topic, everyone on the strand can see who answered what, not only the creator: the answers are on their devices anyway, so the app says so before anyone answers.

A topic that has never been opened or answered is shown only to its creator. Once someone has answered a topic, rewording it marks it as reworded.

The creator can reword, reorder, open and close topics. Only the student can lower their own raised hand.

### Contests

"Score several entries" lets an audience or a panel score acts, dishes or projects. The creator lists the entries, and up to five questions that are asked about every one of them.

- **An entry is handled as a whole.** Opening, closing, renaming or moving it covers all its questions. Entries start closed, so that the creator can open each one when its turn comes.
- **Its result** is the average of its questions' averages, so each question counts the same.
- **The ranking** lists the entries that have a result, best first. Equal averages share a place.
- **Who sees results:** by default those who have scored the entry, and everyone once it closes, so that a person who missed an act still sees how it did. Anonymous results still need three people.
- **Named scores** suit a panel of judges, and anonymous ones an audience. Anonymous is the default.

### Anonymous answers

An anonymous answer is stored without a name, a member key, or anything else in Score's data that leads back to the member. What users should be told is: **"Names are not recorded."** That is as far as the promise goes:

- The storage layer beneath the app may allow a determined person to work out which device wrote something. We accept that.
- A modified app could answer more than once.
- In a small group, a total can give someone away. The app withholds anonymous totals until three people have answered. A raised hand is the exception. It asks to be noticed, so it shows at once, without a name.
- Comments can identify their writer, so the comment box carries a reminder.

"When totals are shown" and the three-answer minimum are choices about display. The answers themselves are on every member's device.

## Limits of enforcement

| Enforced by the database | Enforced by the app only |
|---|---|
| Only a manager creates an activity | No score entry after an activity is finished |
| Only a keeper enters, edits, suspends or adds proof | Manager invitations expire on time |
| Nobody verifies a score they entered | New rounds open one at a time |
| Edits can't replace or erase earlier versions | Photos are taken live |
| Only the creator changes an activity or its topics | When totals are revealed |
| A one-time answer can't be changed | One anonymous answer per person |
| Data is deleted only after every member removes it | |

One rule decided the split: the database protects who wrote what, and the app handles the flow of play.

## Look and language

- **Words:** the app gently teaches Sereus terms. It says "strand", with a short explanation where a newcomer first meets it.
- **Base color:** burnt orange, `#C2410C`, distinct from the other Sereus apps. It is close to the red used for errors, so errors and missing scores must never rely on color alone.
- **Logo:** a hand holding up a "10" score paddle, cut out of a pentagon, in the same foreground/background style as Chat and Taleus. See [images/](images/README.md).
- **Language:** English at first, with all text kept in string files.
- **Accessibility:** score entry must work with large text and screen readers, and be quick to use one-handed.

## Privacy and terms

Names, pictures, scores and answers are copied to every member's device. Removing a member stops further sharing but can't erase what they already have.

A strand's creator accepts terms that make them responsible for inviting people appropriately, including getting any consent needed for minors. Such terms may not cover every legal duty, so this needs legal review before Score is promoted to schools.

## Out of scope for now

- Game rules, automatic scoring, betting or payments
- Notifications while the app is closed
- Merging players, or handing over a stand-in
- Results across several activities
- Teams

Later possibilities are listed in [STATUS.md](STATUS.md#future-ideas).
