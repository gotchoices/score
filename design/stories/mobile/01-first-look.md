# User Story: First look

## Story Overview

As someone who has just installed Score  
I want to see what it is for and how to begin  
So that I can be keeping score within a minute or two.

Context: Ann's friends play rummy on Fridays and keep score on whatever paper is nearby. Ann has installed Score to try it tonight.

## Sequence

1. Ann opens Score for the first time.
2. The app asks for the name other players should see. A picture is optional. It says that no account is being created.
3. Ann enters a name and continues.
4. There are no strands yet, and the app says so. It explains in a sentence that a strand is a group and the scores it shares.
5. Two ways forward are offered: start a strand, or join one with an invitation.
   - Start → [02](02-starting-a-strand.md)
   - Join → [03](03-joining-a-strand.md)

### Alternative Path A: arriving with an invitation

2. Someone who opens Score from an invitation goes straight to joining, and gives a name there. → [03](03-joining-a-strand.md)

### Alternative Path B: coming back

1. Ann opens Score another day and sees a list of strands, with the most recently active first.
2. A strand with an unfinished game says so. Ann opens it and is back at the score sheet.

## Acceptance Criteria

- [ ] Only a name is required, and the app says no account is created
- [ ] An empty list of strands explains what a strand is and offers both ways to begin
- [ ] Opening an invitation skips the empty list
- [ ] A returning user reaches a game in progress in at most two steps

## Variants

- happy: name given, then a strand started
- empty: no strands
- error: the name can't be saved
