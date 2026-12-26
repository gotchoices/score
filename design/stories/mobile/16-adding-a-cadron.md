# User Story: Adding a cadron

## Story Overview

As someone who starts strands for a group  
I want a machine that is always on to look after them  
So that people can join and scores arrive even when my phone is asleep.

Context: Ann runs the Friends Rummy Group. A friend helped Ann to set up a Sereus node on a small server, and its screen shows a code. Sereus calls a person's machines their cadre, and each machine a cadron. Ann's phone is one already.

## Sequence

1. In the settings, Ann opens "Your cadrons". The app explains in two sentences what a cadron is and what an always-on one is for. Only this phone is listed.
2. Ann chooses to add one, and scans the code on the server's screen, or pastes it as text.
3. The app shows which machine the code names, and whether it can be reached from anywhere or only from the home network. It asks Ann to approve.
4. Ann approves. The app adds the machine, which can take a minute, and shows it in the list as connected.
5. From then on the cadron keeps a copy of every strand Ann is in. New invitations name it, so that people can join while Ann's phone is asleep.

### Alternative Path A: a code that doesn't work

3.1. The text isn't a cadron's code, or the machine is already in the list. The app says which.
4.1. The machine doesn't answer, or refuses. The app says so and nothing has changed. Ann can try again.

### Alternative Path B: removing one

1. Ann gives up the server and removes it from the list. The app says what will happen: it stops receiving anything new, and invitations that relied on it may stop working.
2. Ann confirms, and it goes from the list. The strands stay on Ann's phone.

## Acceptance Criteria

- [ ] The app explains a cadron before offering to add one
- [ ] A code never adds a machine without the person's approval
- [ ] The list shows each machine and whether it is connected now
- [ ] Strands that were started before the cadron was added are looked after as well
- [ ] With an always-on cadron that others can reach, joining and scoring work without a relay
- [ ] Removing one is confirmed, and explained first

## Variants

- happy: one server connected
- empty: only this phone
- error: a machine that doesn't answer

## Open

- Naming a cadron, and backing up the key that controls them, are left for later.
