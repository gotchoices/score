# User Story: Stepping away

## Story Overview

As a player who has to stop  
I want to step out without my blanks nagging everyone  
So that the others can carry on.

Context: "Friday rummy" is in round 10. Carla has to put the children to bed.

## Sequence

1. Carla suspends playing in this game.
2. Everyone sees that Carla is suspended. The highlights on Carla's column stop. The scores, total and rank stay.
3. The others play rounds 11 and 12.
4. Carla comes back and resumes. The blanks for rounds 11 and 12 count as missing again.
5. Carla fills them however the group agrees. → [05](05-arriving-late.md)

### Alternative Path A: someone leaves without a word

1. Dan goes home and never suspends. Dan's column stays strongly highlighted.
2. Ann finds it distracting and hides Dan, on Ann's own device only.
3. Ann's sheet shows "1 hidden". The ranks still count Dan, so Ann and Bob see the same standings.
4. Ann can show Dan again at any time. Dan is not told.

### Alternative Path B: a stand-in stops

1. Bob suspends Grandpa Joe, whose scores Bob keeps.

## Acceptance Criteria

- [ ] I can suspend and resume myself, and any stand-in I keep, but nobody else
- [ ] Suspending is seen by everyone, stops the highlights, and changes no score or rank
- [ ] Hiding affects only my own view
- [ ] The sheet always says how many players I have hidden, and lets me show them again
- [ ] Hidden players count in the ranks and the average
- [ ] Both apply to one activity only

## Variants

- happy: suspend, then resume
- edge: everyone but one player is suspended or hidden

## Open

- What if a suspended player enters a score? Suggested: they resume automatically.
