# User Story: Scoring a contest

## Story Overview

As the host of a talent show  
I want everyone in the audience to score each act  
So that the room decides who wins, and we can see the result at once.

Context: Ms. Rivera's class holds a talent show with six acts. Everyone in the room is on the "Period 3" strand.

## Sequence

1. Ms. Rivera creates a feedback activity called "Talent show" and adds a topic of the kind **Score several entries**.
2. Ms. Rivera lists the acts, one on each line, and what to score: "Skill" and "Fun". The app asks the same questions about every act. Scores run from 1 to 10.
3. The acts are added closed. When the first act finishes, Ms. Rivera opens it, and it appears for the class.
4. Sam gives it 8 for skill and 9 for fun, and then sees its average so far.
5. Ms. Rivera closes the act and opens the next. The open act is always at the top of Sam's list.
6. As acts are scored, a ranking builds up: each act's place, its average, and how many people scored it.
7. At the end, Ms. Rivera shows the ranking on the projector.

### Alternative Path A: a panel of judges

2.1. Three judges score by name. Ms. Rivera chooses to show names, and everyone sees who gave what.

### Alternative Path B: a late entry

5.1. A seventh act signs up. Ms. Rivera adds it. The questions and settings are filled in from last time.

### Alternative Path C: a tie

6.1. Two acts have the same average. They share a place, and the next place is skipped.

### Alternative Path D: a change of order

5.1. The fourth act isn't ready. Ms. Rivera moves it down the list.

## Acceptance Criteria

- [ ] All the entries can be added in one step, with one set of questions
- [ ] Opening, closing, renaming or moving an entry covers all its questions at once
- [ ] An entry's result is the average of its questions' averages, so each question counts the same
- [ ] An entry is ranked only once each of its questions has a result that this person may see
- [ ] Equal averages share a place
- [ ] The number of people who scored an entry is shown beside its average
- [ ] The presentation view can show the ranking alone

## Variants

- happy: six acts, two questions, a class of 28
- small: three judges, by name
- edge: one question, 30 entries

## Open

- Questions that count for more than others. Not built. A group that needs it can add up the averages by hand.
- An audience larger than a class. Everyone has to join the strand first, which limits the size for now.
