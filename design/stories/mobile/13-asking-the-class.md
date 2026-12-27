# User Story: Asking the class

## Story Overview

As a teacher  
I want to see how the whole class is doing while I teach  
So that I can speed up, slow down or stop to explain.

Context: Ms. Rivera has 28 students with phones, tablets and laptops. Ms. Rivera made a strand called "Period 3" and showed a member invitation on the board.

## Sequence

1. Ms. Rivera creates a feedback activity called "Tuesday" and adds these topics:
   - "Did you do the reading?": yes/no, named, one-time
   - "Slow down / go faster": two-ended scale, anonymous, continuous
   - "Do you have a question?": raised hand, named, continuous
2. For each topic, the app makes plain which settings can't be changed later: named or anonymous, and one-time or continuous.
3. Ms. Rivera opens the topics, and they appear for the class.
4. Answers to the first come in. Ms. Rivera sees the count, and who answered what.
5. During the lesson, the pace leans towards "slow down". Ms. Rivera sees the lean, and how many answers it comes from, but no names.
6. A hand goes up, with a comment: "What is a denominator?" Ms. Rivera answers it aloud. Sam lowers the hand.
7. Old answers about pace stop counting after 5 minutes, so the picture stays current.
8. At the end, Ms. Rivera closes the topics and finishes the activity.

### Alternative Path A: too few answers

5.1. Only two students have answered the anonymous topic. The app shows that it is waiting for more, and not the result.

### Alternative Path B: hold back the totals

1.1. For one topic, Ms. Rivera chooses that students see totals only after they answer, so that they aren't swayed.

### Alternative Path C: forgotten hands

6.1. Sam forgets to lower the hand. Ms. Rivera can't lower it, and asks Sam to.

## Acceptance Criteria

- [ ] A topic needs only its text and its kind; everything else has a sensible default
- [ ] The app marks the settings that can't be changed later, before the topic is created
- [ ] Named topics show who answered what, and anonymous topics never do
- [ ] Anonymous results are withheld until three people have answered
- [ ] Continuous results show how many current answers they are based on
- [ ] Raised hands are listed in the order they went up
- [ ] Results can be read at a glance, from standing height
- [ ] The creator can add, reword, reorder, open and close topics during the activity

## Variants

- happy: 28 students, three topics
- empty: topics open, no answers
- large: 100 people

## Open

- Rewording a topic after people have answered could change what their answers mean. Built that way: it is allowed, and the topic is marked as reworded.
- Can the teacher save a set of topics for the next lesson? Not in the design. Suggested: later.
