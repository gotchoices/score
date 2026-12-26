# User Story: Starting a strand

## Story Overview

As the person organizing a game  
I want to set up a shared scoreboard and get everyone onto it  
So that we can start playing instead of fiddling with phones.

Context: Ann, Bob, Carla and Grandpa Joe are at the table. Ann has done [01](01-first-look.md).

## Sequence

1. Ann starts a strand and names it "Friends Rummy Group".
2. The strand opens at once, with Ann as its only member and its manager. The app explains that a manager can create activities and remove members.
3. Ann invites the others. The app offers a **member** invitation first, and says that any number of people can use it until it expires.
4. The app shows a QR code large enough to scan across a table, with the time it expires. Ann can also send it as a link.
5. Ann holds up the phone. As each person joins, their name appears, so Ann can see who is still missing.
6. Everyone with a device is in. Ann closes the invitation and creates a game. → [04](04-scoring-a-game.md)

### Alternative Path A: inviting another manager

3. Ann chooses a **manager** invitation instead. → [11](11-sharing-the-managing.md)

### Alternative Path B: the invitation expires

5.1. Someone tries the code after it has expired. Ann's phone shows that it has expired and offers a new one.
5.2. Ann shows the new code.

### Alternative Path C: no connection

4.1. Ann's phone is offline. The strand still works on Ann's phone, but the app says nobody can join until there is a connection.

## Acceptance Criteria

- [ ] A strand needs only a name
- [ ] The creator is a manager straight away
- [ ] Member and manager invitations can't be mistaken for each other, and member is the default
- [ ] An invitation shows when it expires, and can be replaced in one step
- [ ] It can be shown as a QR code or sent as a link
- [ ] New members appear by name while the invitation is on screen
- [ ] The app says so when nobody can join because of the connection

## Variants

- happy: three people join from one code
- empty: a strand with only its creator
- error: offline; invitation expired

## Open

- Sereus has no way to cancel an invitation early. Should the app say that closing the QR code doesn't stop a link that was already sent?
