# Schema

This explains the draft in [schema.qsql](../design/specs/domain/schema.qsql).

## Tables

| Table | One row for | Written by | Changes |
|---|---|---|---|
| `StrandInfo` | The strand's name | A manager | Updated |
| `Player` | Each member or stand-in | The keeper | Updated |
| `ManagerInvite` | Each manager invitation | A manager | Insert, or withdraw if unused |
| `ManagerClaim` | The member who used one | That member | Insert-only |
| `Activity` | Each game or feedback session | Its creator, a manager | Updated |
| `ActivityRemoval` | A member's removal of an activity | That member | Updated |
| `ActivityEvent` | Each finish or reopen | Any member | Insert-only |
| `Participation` | A stand-in added to an activity, or any player sitting out | The keeper | Updated |
| `ScoreEntry` | Each version of each score | The keeper | Insert-only |
| `Verification` | A member vouching for one version, or taking that back | The verifier | Insert-only |
| `Proof` | A photo for one version | The keeper | Insert-only |
| `Topic` | Each feedback question | The activity's creator | Updated |
| `Answer` | A person's answer to a topic | Whoever holds its key | Updated |

The strand's members and managers are not repeated here. They are in Sereus's own `Strand.Member` and `Strand.Manager` tables, which our constraints read. Hiding a player is private and never enters the strand.

## How ownership is enforced

Each member has a key for the strand, and its public half is listed in `Strand.Member`. Rows are signed, and a constraint accepts a row only when:

1. the owning key belongs to a current member, and
2. the signature over the row's contents was made with that key.

For a score, the owning key is looked up from the player. A claim in the score itself is never trusted:

```sql
constraint ByKeeper check on insert (exists (
    select 1 from Player P join Strand.Member M on M.Key = P.KeeperKey
    where P.Id = new.PlayerId
        and verify(digest('Score.ScoreEntry', …the row's columns…),
            new.Signature, P.KeeperKey, 'ed25519')
))
```

Taleus protects its chits the same way. Three details matter:

- **Table names are signed too,** so a signature for one kind of row can't be used on another.
- **Revisions are signed and must rise by one,** so an old signed row can't be put back.
- **A member's own player uses the member's key as its id.** Each member can therefore have only one, and nobody can take another's.

## Manager invitations

Sereus admits a newcomer as a member only. Making them a manager is a separate step, signed by an existing manager. Score joins the two:

1. The creator's app makes a one-time key pair and records the public half in `ManagerInvite`. The private half goes in the link, beside the Sereus invitation.
2. After joining, the newcomer's app adds a `ManagerClaim`: "this member used this invitation", signed with the key from the link.
3. The next manager's app to see the claim checks the expiry and promotes the member through Sereus.

The claim's primary key is the invitation, so the first person to use it wins. The claim by itself gives no rights: `Strand.Manager` remains the only record of who is a manager.

## Scores and history

An edit adds a row with the next `Revision`. The highest revision is the current score, and earlier ones are the history. Updating a score row is refused, and deleting one is refused until the whole activity is deleted.

Clearing a score adds a revision without points. The round is then a blank again, and the history keeps what was there.

Verifications and proofs name the revision they apply to, so any change to a score clears them without extra work. Taking a verification back adds a row with the next `Step`, so that stays in the history too. A cleared score can't be verified.

## Taking part

With no `Participation` row, a member takes part and a stand-in doesn't. A keeper adds a stand-in to an activity by writing its row, and suspends any player they keep by setting `Suspended`.

Different players never write the same row. If one person's two devices edit the same score at once, one is refused and tries again with the next revision.

Rounds have no table. They are worked out from the scores, as [Design.md](Design.md#rounds) describes.

## Finish and reopen

These are entries in `ActivityEvent`. Each has a sequence number one above the highest its writer had seen. The highest number is the current state, and ties are settled by id, so every device reaches the same answer.

The database doesn't refuse scores on a finished activity. A score entered offline before the finish would otherwise be lost.

## Anonymous answers

For each anonymous topic, a device creates a new key pair used for nothing else. The public half is the answer's `AnswerKey`, and it signs the answer.

- Nothing in the row leads to a member.
- Only the holder of that key can change the answer.
- The database refuses a member's own key on an anonymous topic, so a bug can't record a name by accident. It also refuses a throwaway key on a named topic.
- Times are rounded to the minute, which makes it harder to match answers to people.

A modified app could create several keys and vote several times. Preventing that without identifying voters needs cryptography that is out of scope.

## Deleting an activity

`PurgeableActivity` lists the activities that every current member has removed. Delete constraints on each activity-related table require the activity to be on that list. The app that records the last removal then deletes the rows, children first, in a second transaction.

The view judges the state before the transaction begins, so the removals and the activity can be deleted together. Someone who joins late counts as a current member and must remove the activity too. Someone who leaves doesn't count, because Sereus's `leaveStrand` removes them from `Strand.Member`. Someone whose app only forgot the strand does count, until a manager removes them.

Two devices that are out of contact may disagree for a while about who the members are. If someone restores an activity while another device is deleting it, the deletion may win.

## Settings

`Activity.Settings` and `Topic.Settings` hold JSON. New optional settings can then be added without changing the schema, which matters because **every member must update the app whenever the schema version rises**.

| For | Setting | Meaning |
|---|---|---|
| Regular activity | `win` | `high`, `low` or `none` |
| | `target` | Optional score that triggers a notice |
| Any topic | `fadeMinutes` | Optional; continuous topics only |
| | `showTotals` | `always` or `afterAnswer` |
| Level | `labels` | Text for each step |
| Two-ended scale | `low`, `high`, `steps` | End labels and number of positions |
| Choice | `options` | List of choices |
| Raised hand | `comments` | Whether a comment is allowed |
| Rating | `entry` | What is being scored. Topics with the same entry belong together |
| | `top` | The highest score, 5 or 10 |

An answer's `Value` is a whole number: 0 or 1 for yes/no and raised hand, and a position in the list or scale for the others, counting from 0. So a rating of 1 is stored as 0. Apps must ignore settings they don't know and tolerate invalid values, since the database checks neither.

## Adding activity types

`Activity.Type` accepts any text. An older app lists an activity of an unknown type and says an update is needed. A type that can reuse the existing tables needs no schema change. One that needs its own tables does, and then every member must update.

## What has been checked

`packages/core/src/protocol/schema.test.ts` loads the schema into a local Quereus database with stand-in `Strand` tables. It writes every kind of row, and checks that each forbidden write is refused by the rule meant to stop it:

- scoring, clearing, editing and verifying as the wrong person, and as a non-member
- adding players under another member's key
- creating activities without being a manager, and using a manager invitation twice or without its key
- reusing revisions and overwriting scores
- both kinds of answer, and changing a one-time answer
- deleting an activity before and after everyone had removed it

A trial on a live strand, with three people, also passed.

Not checked yet:

- the real photo column type (`blobref`), for which the test used Quereus's `contentref`
- speed, especially many answers arriving at once

## Known gaps

- **Replaced keys.** If a member removes one of their machines from Sereus, their strand key is replaced. Their player still names the old key, so they could no longer enter scores. Nothing in the draft handles this. It affects only people with several machines.
- **Removed members.** Their scores stay visible, and nobody can add to them.
- **Times.** They are whatever the writer's device claims.
