# User Story: Coming back

## Story Overview

As someone who joined in a browser  
I want to find my game again  
So that closing a tab doesn't cost me my place.

Context: Carla joined last Friday from a phone's browser ([01](01-joining-in-a-browser.md)).

## Sequence

1. In the middle of a game, Carla closes the tab by accident.
2. Carla opens Score's address in the same browser. The strand is there, and the game is as Carla left it.
3. On the following Friday, Carla does the same and is still a member.

### Alternative Path A: the data is gone

2. The browser's data was cleared, by Carla or by the browser itself. Score opens as if for the first time.
3. Carla needs a new invitation, and joins as a new member. The old column remains and can't be added to.
4. The group agrees on a starting score, as for a late arrival (mobile [05](../mobile/05-arriving-late.md)). Others can hide the old column (mobile [07](../mobile/07-stepping-away.md)).

### Alternative Path B: two tabs

2. Score is already open in another tab. The two don't conflict: either they both work, or the second offers to take over.

### Alternative Path C: moving to the app

3. Carla installs the phone app. It is a separate device, so Carla joins as a new member. The app says so beforehand.

## Acceptance Criteria

- [ ] Closing or reloading the page loses nothing that was entered
- [ ] The app asks the browser to keep its data, where browsers allow that
- [ ] A cleared browser is treated as a new visitor, without an error
- [ ] Opening a second tab can't damage the data or send a score twice
- [ ] The app never suggests that a browser and the phone app are the same member

## Variants

- happy: the tab is reopened
- empty: the data was cleared
- edge: two tabs

## Open

- Sereus lets one person have several devices, so path C could be better: Carla's phone app could join as another of Carla's devices. That isn't in the design. Suggested: consider it after the first release.
