# User Story: Scoring a game

## Story Overview

As a player  
I want to enter my score each round and see where everyone stands  
So that nobody has to be the scorekeeper.

Context: Ann, Bob and Carla have joined "Friends Rummy Group" and are ready to play.

## Sequence

1. Ann creates an activity: regular scoring, called "Friday rummy". Ann chooses that the low score wins, and sets no target.
2. It appears for everyone. All the members are in it, with nothing to sign up for.
3. The first hand ends. Bob enters 15 for round 1.
4. The others see Bob's 15. Their own blanks for round 1 are waiting, and they are mildly highlighted as missing.
5. Ann and Carla enter theirs. The highlights go, and totals and ranks are up to date on every device.
6. Play goes on. Carla is quick and enters round 2 before anyone else. Carla then has a blank for round 3, but nothing beyond it.
7. Bob forgets round 2 and enters round 3 instead. Bob's round 2 is now strongly highlighted for everyone, so Ann mentions it across the table.
8. Bob fills in round 2.
9. At any time, anyone can see the totals, the ranks and the average.

### Alternative Path A: a target score

1.1. Ann sets a target of 500.
9.1. When someone reaches it, everyone sees a notice. The game carries on until the group decides to stop.

### Alternative Path B: nobody wins

1.1. Ann chooses neither high nor low. Totals are shown, without ranks.

### Alternative Path C: a tie

9.1. Bob and Carla have the same total and share a rank.

### Alternative Path D: a member who isn't a manager

1. Bob would like to start another game. The app says that a manager can create one, and names the managers.

## Acceptance Criteria

- [ ] Creating a game needs a name and which score wins; a target is optional
- [ ] Every member is in the game without doing anything
- [ ] Entering a score takes one tap to begin and one to save, besides the digits
- [ ] Negative whole numbers can be entered as easily as positive ones
- [ ] Nobody can enter a score in another member's column
- [ ] Every round that has a score offers me my own blank, plus one new round once mine are full
- [ ] A blank in the latest round is highlighted mildly, and in an earlier round strongly
- [ ] Highlights don't depend on color alone, and never make a sound or interrupt
- [ ] My own column, the totals and the ranks stay in view while scrolling
- [ ] Reaching a target changes nothing but the notice

## Variants

- happy: three players, five rounds
- empty: a new game with no scores
- large: twelve players, thirty rounds
- error: a score that can't be saved

## Open

- Can the creator change the name, the target or which score wins after play starts? Suggested: yes, and everyone can see that it changed.
