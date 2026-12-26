# User Story: Profile and settings

## Story Overview

As a regular user  
I want to change how I appear and how the app connects  
So that it suits me without my having to learn how it works.

Context: Bob has used Score for a month and is in three strands.

## Sequence

1. Bob changes the picture in the profile. The app says that it will be used for new strands, and asks whether to change it in the current ones as well.
2. Bob chooses one strand only, where the others know Bob as "Bobby".
3. Bob looks at the settings and finds the relay. The app explains that a relay passes traffic between devices that can't reach each other directly, and that one is already set.
4. A friend runs a relay, and Bob enters its address. The app checks that it can be reached before using it.

### Alternative Path A: a relay that doesn't answer

4.1. The app can't reach the new relay. It says so, and keeps the old one unless Bob insists.
4.2. Bob can go back to the default in one step.

### Alternative Path B: about

3. Bob wants to know what others can see. The app explains it in a few sentences: names, pictures, scores and answers are copied to every member's device.

## Acceptance Criteria

- [ ] The profile holds a name and an optional picture
- [ ] A name or picture can differ from strand to strand
- [ ] Changing the profile never changes existing strands without asking
- [ ] A default relay is set from the start, and can be changed and restored
- [ ] A relay is tested before it replaces a working one
- [ ] The app explains in plain words what other members can see

## Variants

- happy: a new picture everywhere
- error: relay can't be reached
