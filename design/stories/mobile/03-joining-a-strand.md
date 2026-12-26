# User Story: Joining a strand

## Story Overview

As someone invited to a game  
I want to scan a code, give my name and be in  
So that nobody has to wait for me.

Context: Ann is holding up a QR code ([02](02-starting-a-strand.md)). Bob has Score. Carla doesn't.

## Sequence

1. Bob scans the code, with the phone's camera or from inside Score.
2. Score opens and shows what Bob is joining. It starts connecting straight away.
3. While it connects, Bob checks the name and picture that this strand will see. They are already filled in from Bob's profile, and can be changed for this strand only.
4. The app shows progress in words, such as "Finding the strand". If it takes longer than usual, it says so and keeps trying.
5. Bob is in, and sees the strand and any game in progress.

### Alternative Path A: without the app

1. Carla scans the code with the phone's camera. A web page opens and says Carla is invited to a strand on Score.
2. It offers three choices: open the app, get the app, or join in the browser.
3. Carla joins in the browser. → [web 01](../web/01-joining-in-a-browser.md)

### Alternative Path B: installing first

2. Carla chooses to get the app instead, and installs it.
3. Carla goes back to the page, or scans the code again, and opens the app with the invitation. Continue at 2 of the main sequence.

### Alternative Path C: it doesn't work

4.1. The invitation has expired, has already been used, or is incomplete. The app says which, as far as it can tell, and suggests asking for a new one.
4.2. Or no connection can be made. The app says that, and offers to try again without a new scan.

### Alternative Path D: already a member

2. Bob scans a code for a strand Bob is already in. The app simply opens the strand.

## Acceptance Criteria

- [ ] Scanning works from the phone's camera and from inside the app
- [ ] Connecting starts before the name is confirmed, so typing costs no extra time
- [ ] A name is required, and a picture is optional
- [ ] A name or picture can be changed for one strand without changing the profile
- [ ] Progress is always visible, and a slow join is explained
- [ ] Each kind of failure has its own message and a next step
- [ ] Someone without the app can join without installing anything
- [ ] Scanning a strand you are already in opens it

## Variants

- happy: joins from the app
- slow: joining takes over 30 seconds
- error: expired, used, incomplete, or no connection
