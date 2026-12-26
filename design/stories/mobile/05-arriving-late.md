# User Story: Arriving late

## Story Overview

As someone who turns up after the game has started  
I want to join in without holding things up  
So that I can play from here on.

Context: "Friday rummy" is in round 8 when Dan arrives.

## Sequence

1. Dan joins the strand. → [03](03-joining-a-strand.md)
2. Dan sees the game, with a column of blanks for the rounds already played. Everyone else sees Dan's column highlighted.
3. The group decides what Dan should start with. The app shows the average total, 64, but doesn't suggest a rule.
4. They agree on the average. Dan enters 64 in round 1.
5. Dan uses **Fill my blanks with zero** for the other rounds. The app shows how many blanks it will fill, and Dan confirms.
6. The highlights clear. Dan plays round 8 with everyone else.

### Alternative Path A: starting from nothing

4. They agree that Dan starts at zero. Dan goes straight to step 5.

### Alternative Path B: leaving it

3. Nobody can be bothered. Dan just enters round 8. The earlier blanks stay highlighted, and nothing stops anyone from playing.

## Acceptance Criteria

- [ ] A late arrival has blanks for every round already played
- [ ] The average total is easy to find, and is not presented as a rule
- [ ] One action fills all of my own blanks in rounds others have scored
- [ ] It says how many it will fill, and never changes a score already entered
- [ ] Zeros filled this way can be edited like any other score
- [ ] Unfilled blanks don't prevent entering later rounds that others have scored

## Variants

- happy: average, then zeros
- edge: arriving in round 1 with nothing to fill
