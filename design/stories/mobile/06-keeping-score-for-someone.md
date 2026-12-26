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
4. Next Friday, a new game starts without Grandpa Joe. Bob is offered him as a stand-in, but doesn't add him, so nobody sees him as missing.
5. When he does play, Grandpa Joe is ranked, and highlighted when a score is missing, like anyone else.

### Alternative Path A: he gets a phone

5.1. One week, Grandpa Joe has a phone and joins as himself. He has a new column, and the two are not combined.
5.2. Bob simply doesn't add the stand-in to new games. In a game already under way, Bob suspends it, which keeps its scores and stops being highlighted. → [07](07-stepping-away.md)

### Alternative Path B: the keeper leaves early

4.1. Bob has to go. Nobody else can take over the stand-in, and the app says so when Bob suspends it.
4.2. Carla adds a new stand-in for Grandpa Joe and enters his total so far in round 1.

## Acceptance Criteria

- [ ] Any member can add a stand-in with only a name
- [ ] Everyone can see that a player is a stand-in, and who keeps the scores
- [ ] Only the keeper can enter or change a stand-in's scores
- [ ] A keeper moves between their own entry and a stand-in's in one step
- [ ] A stand-in takes part only in the games its keeper adds it to, and earlier stand-ins are offered in a new game
- [ ] A stand-in is never combined with a member who joins later

## Variants

- happy: one keeper with one stand-in
- edge: one keeper with four stand-ins; two players with the same name
