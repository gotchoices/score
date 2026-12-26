# User Story: Correcting a score

## Story Overview

As a player who mistyped  
I want to fix my score in the open  
So that the total is right and nobody wonders what happened.

Context: Bob entered 51 for round 4 and meant 15.

## Sequence

1. Bob opens the round 4 score and changes it to 15.
2. Totals and ranks update for everyone.
3. The score is marked as edited, for everyone.
4. Carla is curious and opens its history. It shows 51, then 15, with the times and Bob's name.

### Alternative Path A: someone else's mistake

1. Carla notices that Bob's score looks wrong, but can't change it. Carla tells Bob, who does.

### Alternative Path B: after the finish

1. The game is marked finished. Bob has to reopen it before changing a score. → [10](10-finishing-and-clearing.md)

### Alternative Path C: entered in the wrong round

1. Bob entered a score in round 5 that belongs in round 4. Bob clears round 5 and enters the score in round 4.
2. Round 5 is a blank again. Its history shows the score and the clearing.

## Acceptance Criteria

- [ ] I can edit any of my own scores, and those of stand-ins I keep, while the game is unfinished
- [ ] I can clear a score, which leaves a blank and a history entry
- [ ] Any change, including clearing, removes the score's verification
- [ ] An edited score is visibly marked
- [ ] Anyone can see every earlier version, with who and when
- [ ] The history says that times come from the writer's own device
- [ ] No version can be removed

## Variants

- happy: one correction
- edge: a score edited five times; a score changed back to what it was
