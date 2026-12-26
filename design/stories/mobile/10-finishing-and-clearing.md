# User Story: Finishing and clearing away

## Story Overview

As a player at the end of the night  
I want to see who won, and later clear old games from my list  
So that results are settled and the app stays tidy.

Context: The group has decided that round 14 was the last.

## Sequence

1. Bob marks the game finished. Any member can.
2. Everyone sees that it is finished and that Bob did it. The final standings are shown. Score entry is no longer offered.
3. Weeks later, Ann removes the game from the list. It goes from Ann's list only, and Ann can bring it back.
4. Bob, Dan and Carla remove it too. Carla is last, and is told that this will delete the game and its photos for good, for everyone.
5. Carla confirms, and it is gone.

### Alternative Path A: finished too soon

2.1. Carla still has a score to enter, and reopens the game. Everyone sees who reopened it.
2.2. Carla enters the score and marks the game finished again.

### Alternative Path B: a score that was on its way

2.1. Dan entered a score while offline, before Bob finished the game. It arrives afterwards and is counted. → [12](12-losing-the-connection.md)

### Alternative Path C: changing your mind

4.1. Ann brings the game back before everyone has removed it. It can't be deleted while anyone still has it.

## Acceptance Criteria

- [ ] Any member can finish or reopen a game, and everyone sees who did
- [ ] A finished game shows its final standings and offers no score entry
- [ ] Removing affects only my own list, and can be undone
- [ ] A game is deleted only when every current member has removed it
- [ ] The last person is told clearly before that happens, and can stop

## Variants

- happy: finished with one winner
- edge: a tie for first; finished with scores missing
- empty: every game removed from my list

## Open

- How does someone leave a strand altogether? The design counts people who have left but doesn't describe leaving. Suggested: anyone can leave, their scores stay, and the last manager is asked to make someone else a manager first.
