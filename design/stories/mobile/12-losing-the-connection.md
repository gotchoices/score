# User Story: Losing the connection

## Story Overview

As a player somewhere with poor reception  
I want scoring to keep working  
So that the game doesn't stop for the network.

Context: The group is playing at a cabin. Carla's phone keeps losing its signal.

## Sequence

1. Carla's phone goes offline. The app shows this quietly, and everything already on the sheet stays.
2. Carla enters round 6. It is counted on Carla's sheet and marked as not yet sent.
3. The others see Carla's round 6 as missing.
4. The connection returns. Carla's score is sent and the mark goes. Carla also receives what was missed.

### Alternative Path A: the same Wi-Fi

1. The cabin has Wi-Fi but no internet. Phones that have already joined should find each other directly.
2. The first time, the phone asks whether Score may connect to nearby devices. The app has just explained why.
3. If Carla refuses, the app still works wherever a relay can be reached, and says what is lost.

### Alternative Path B: closed before sending

3.1. Carla closes the app before the score is sent. It is still there, and still marked, when Carla opens the app again.

### Alternative Path C: joining offline

1. Dan tries to join while offline. The app says that joining needs a connection. → [03](03-joining-a-strand.md)

## Acceptance Criteria

- [ ] Scores can be entered and edited while offline
- [ ] A score that hasn't been sent is marked until it has
- [ ] Unsent scores survive closing the app
- [ ] The connection state is visible but never blocks scoring
- [ ] The app explains nearby-device access before the phone asks for it, and works without it where a relay can be reached

## Variants

- happy: a short loss
- offline: a whole game entered offline
- error: a score is refused after reconnecting

## Open

- Whether phones find each other with Wi-Fi but no internet has not been tested. It is listed in [Sereus.md](../../../docs/Sereus.md).
