# User Story: Sharing the managing

## Story Overview

As the person who started a strand  
I want others to be able to manage it  
So that a game can start when I'm not there.

Context: Ann will miss next Friday. Bob is already a member. Eve is not.

## Sequence

1. Ann opens the list of members and makes Bob a manager.
2. First the app explains what that means: Bob can create activities and remove any member, including Ann.
3. Ann confirms. Bob is a manager, and everyone can see who the managers are.
4. On Friday, Bob creates the game.
5. Bob wants to invite someone new, but the app says that only Ann, who created the strand, can make invitations for now.

### Alternative Path A: a manager invitation

1. Ann makes a manager invitation for Eve. The same explanation is shown, and the invitation works for one person.
2. Eve joins as a member at once, and sees "Waiting to become a manager".
3. A manager's app is open, so a moment later Eve is a manager. If none is, Eve waits, and can play in the meantime.

### Alternative Path B: used already

2. Someone else uses the invitation first. Eve still joins, as a member, and is told why. Ann can see who used it.

### Alternative Path C: removing a member

1. A stranger has got in with a forwarded link. Ann removes them.
2. The app says that this stops new information reaching them, but that they keep what they have. Their scores stay on the sheet.

## Acceptance Criteria

- [ ] A manager can make another member a manager, after an explanation of what that allows
- [ ] A manager invitation works for one person and is clearly marked
- [ ] Someone waiting to become a manager can take part as a member, and can see that they are waiting
- [ ] Everyone can see who the managers are
- [ ] A manager can remove a member, and is told what removal does and doesn't do
- [ ] A manager who can't make invitations is told why, and who can

## Variants

- happy: a member is made a manager
- waiting: no manager's app is open
- error: invitation already used or expired

## Open

- In path B, does Sereus let the second person join at all, or does the invitation fail? This needs testing on a live strand.
