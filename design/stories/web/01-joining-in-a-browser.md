# User Story: Joining in a browser

## Story Overview

As someone invited to a game who has never heard of Score  
I want to join from the page that opens  
So that I can play without installing anything.

Context: Carla scanned Ann's QR code with a phone's camera, as in mobile [03](../mobile/03-joining-a-strand.md), path A. The invitation page is open.

## Sequence

1. Carla chooses to join in the browser.
2. The web app opens with the invitation. It shows what Carla is joining and starts connecting. There is no welcome tour, and no empty list of strands.
3. Carla has no profile, so the app asks for a name. A picture is optional.
4. Carla is in, and sees the game.
5. The app mentions once that this browser holds Carla's place in the strand, and that clearing its data would lose it. → [02](02-coming-back.md)

### Alternative Path A: an unsuitable browser

2.1. Carla's browser can't run Score, or is a private window that will forget everything. The app says so before Carla joins, and suggests another browser or the phone app.

### Alternative Path B: inside another app

1.1. Carla opened the link from a message, and it appeared in that app's own small browser. The page suggests opening it in the phone's normal browser, where Carla's place will be kept.

### Alternative Path C: pasting a link

1. Bob is at a laptop and has the invitation as a link. Bob opens Score in the browser and pastes it.

## Acceptance Criteria

- [ ] From the invitation page to the game takes one choice and one name
- [ ] The invitation never appears in a request to a server
- [ ] A browser that can't work is detected before joining, not after
- [ ] Private windows and in-app browsers get a warning
- [ ] The app says where Carla's place is kept, once and in plain words
- [ ] Everything works on a phone-sized screen

## Variants

- happy: phone browser, first visit
- returning: a browser that already has a profile
- error: unsupported browser

## Open

- Safari hasn't been tested with Sereus. An iPhone scan normally opens Safari, so this story depends on that trial.
