# User Story: Keeping score for someone else

## Story Overview

As a player sitting beside someone without a device  
I want to enter their scores as well as mine  
So that they are part of the game.

Context: Grandpa Joe is playing, but has no phone.

## Sequence

1. Bob adds a player called "Grandpa Joe" to the game. The app calls this a stand-in, and says that Bob will keep the scores.
2. Everyone sees Grandpa Joe's column, marked as kept by Bob.
3. After each hand, Bob enters two scores. Moving from one to the other takes no searching.
4. Grandpa Joe is ranked, and highlighted when a score is missing, like anyone else.

### Alternative Path A: he gets a phone

4.1. Next week, Grandpa Joe has a phone and joins as himself. He has a new column, and the two are not combined.
4.2. Bob suspends the stand-in, which keeps its scores and stops being highlighted. → [07](07-stepping-away.md)

### Alternative Path B: the keeper leaves early

4.1. Bob has to go. Nobody else can take over the stand-in, and the app says so when Bob suspends it.
4.2. Carla adds a new stand-in for Grandpa Joe and enters his total so far in round 1.

## Acceptance Criteria

- [ ] Any member can add a stand-in with only a name
- [ ] Everyone can see that a player is a stand-in, and who keeps the scores
- [ ] Only the keeper can enter or change a stand-in's scores
- [ ] A keeper moves between their own entry and a stand-in's in one step
- [ ] A stand-in is never combined with a member who joins later

## Variants

- happy: one keeper with one stand-in
- edge: one keeper with four stand-ins; two players with the same name

## Open

- In the draft schema a stand-in belongs to the strand, so Grandpa Joe would appear in every later game, highlighted until Bob suspends him there. Suggested: a stand-in counts as playing only once the keeper adds them to that game.
