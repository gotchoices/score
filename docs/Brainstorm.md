# Sereus Score
An application for keeping score in a variety of ways with an ad-hoc group of participants.

## Tasks
- Process this file, organize into design documents
- Build real file scaffold
- Set up project to use appeus
- Write stories

## Goals
- Support android, ios, web
- Score records live on strands
- Someone forms a strand
- Others can easily, quickly join the strand (link in a message, scan a QR from the creator's device)
- Can name the strand (Friends Rummy Group)
- Each strand supports any number of activities (games)
- An activity has a scoring type.  Some possible types:
  - Regular: Everyone keeps an accumulating score through multiple rounds.  Optional: low/high score wins
  - Feedback: Someone posts topics/questions, everyone else votes, scores, weighs in.  The totals are all visible.  Optional: anonymous/attributed
  - Other?
- Each person identifies themselves (their name, tag, handle, etc)
- Each person who joins gets registered as a participant in the activity
- Each person can add their own round score
- A neighbor can verify (vouch for) one's score
- A person can attach proof (typically a photo/blob) to a round score
- People can, optionally, register another participant who they will score for (example: someone at the game table does not have their phone.  The person next to them keeps their score for them)
- The app keeps track of attribution (who logged what) as well as edits (audit history)
- Verifications are good until/unless a score is edited/changed
- Activities can be deleted but they are only removed from one's view until/unless everyone on the strand deletes.  Until then, it is possible to see hidden activities and un-hide them.
- Participants can see the score, ranking of the current activity/game
- Participants can create an avatar/picture that is shown on everyone's display with their scores.

## Scenario 1
- Participants begin to play a card game
- One person launches a strand and a single invitation
- Everyone scans/clicks the same invitation and are quickly joined to the strand
- Someone creates an activity and names it.  They choose regular scoring.
- Others see the activity appear and navigate to it
- A first round is visible
- They play a round of cards
- Everyone registers their score
- If they are serious about cheating, they show their cards to a neighbor and ask the neighbor to verify
- If they are more serious, they shoot a photo (in the app) of their hand to prove their score.  Others can see that their is proof and/or view the proof if they want.
- Any time someone fills in their score for a given round, a new round appears.
- It is obvious to everyone if someone fails to enter their score.  Play _can_ proceed, but the missing data is kept prominant for everyone.
- People can enter scores only for themselves or the additional members they have added.

## Scenario 2
- A teacher creates a strand
- She creates an invitation and posts the QR in front of the class
- Students scan the QR and are added to the strand
- She creates an activity for the lecture/lesson and titles it
- She chooses Feedback type
- She creates several topics:
  - Did you do your homework (anonymous, one-time)
  - Are you understanding what I am presenting (anonymous, continuous)
  - Do you have a question (attributed, continuous)
  - Slow down vs Go Faster (anonymous, continuous)
- As she teaches, she can see a "score" on each of the posted topics
