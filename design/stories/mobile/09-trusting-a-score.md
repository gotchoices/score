# User Story: Trusting a score

## Story Overview

As a player in a serious game  
I want scores to be checked by someone else  
So that we all accept the result.

Context: The group has agreed that tonight every score is checked by the person on the left. The app doesn't know this.

## Sequence

1. Bob enters 5 for round 3.
2. Carla has seen Bob's cards, and verifies the score.
3. Everyone sees that it is verified, and can find out by whom.
4. Later Bob edits the score. The mark disappears, because Carla verified the earlier number.
5. Carla verifies it again.

### Alternative Path A: with a photo

1.1. Bob adds a photo of the cards, taken there and then in the app.
1.2. Everyone sees that the score has proof, and can open the photo.

### Alternative Path B: the wrong photo

1.1. Bob's photo is blurred. Bob can add another, but can't remove the first.
1.2. To start again, Bob edits the score. The new version has its own photos, and the old one stays in the history.

### Alternative Path C: camera refused

1.1. Bob hasn't allowed Score to use the camera. The app explains why it is needed and how to allow it. Scoring works without it.

### Alternative Path D: scores nobody checked

3.1. The group doesn't bother with verifying. Unverified scores look normal, not wrong.

## Acceptance Criteria

- [ ] Any member can verify a score, except the person who entered it
- [ ] One verification is enough, and the app shows who gave it
- [ ] Editing a score clears its verification
- [ ] Photos can only be taken in the app, not chosen from the phone's pictures
- [ ] A photo can be added later, but not removed
- [ ] The app never calls a photo or a verification required

## Variants

- happy: verified, with one photo
- slow: a photo that hasn't arrived yet
- error: camera refused; photo can't be saved

## Open

- Can Carla take back a verification given by mistake? The draft schema has no way to record that. Suggested: yes, shown in the history, with a change to the schema.
