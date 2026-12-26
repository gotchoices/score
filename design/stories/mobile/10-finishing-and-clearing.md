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

### Alternative Path D: leaving the strand

3.1. Dan is moving away and leaves the strand. The app explains that it will forget the strand, that Dan's name and scores stay for the others, and that Dan would need a new invitation to come back.
3.2. One game is unfinished, so the app offers to suspend Dan in it first.
3.3. Dan never removed "Friday rummy", so the others can't delete it until Ann removes Dan from the strand. The app tells them who hasn't removed it.

## Acceptance Criteria

- [ ] Any member can finish or reopen a game, and everyone sees who did
- [ ] A finished game shows its final standings and offers no score entry
- [ ] Removing affects only my own list, and can be undone
- [ ] A game is deleted only when every current member has removed it
- [ ] Members who have removed a game can see who still has it
- [ ] Leaving a strand explains what stays behind, and warns about unsent scores and about being the only manager
- [ ] Leaving offers to suspend me, and my stand-ins, in unfinished games
- [ ] The last person is told clearly before that happens, and can stop

## Variants

- happy: finished with one winner
- edge: a tie for first; finished with scores missing
- empty: every game removed from my list
