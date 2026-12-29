# Web screens

Each follows the mobile screen of the same name ([mobile screens](../../mobile/screens/index.md)) and its stories. Only the differences are listed. All are built.

| Screen | Address (after `#`) | Also relies on mobile stories | Differences |
|---|---|---|---|
| Strands, welcome | `/` | 01, 07 | |
| New strand | `/new` | 01 | |
| Join | `/join` | 03 | An invitation in the address is moved out of it. No scanner: paste a link |
| Strand | `/s/:id` | 02, 12 | Says once that this browser keeps the person's place |
| Invite | `/s/:id/invite` | 02, 03 | Copies the link |
| Members | `/s/:id/members` | 02, 12 | |
| New activity, change a game | `/s/:id/game/new`, `/s/:id/game/:game/edit` | 04, 06 | |
| Score sheet | `/s/:id/game/:game` | 04, 05, 06, 08, 09, 10, 12 | A table that uses the full width. A round can be entered from the keyboard alone. Photos open in a dialog |
| Players | `/s/:id/game/:game/players` | 06, 08 | |
| Presentation view | `/s/:id/game/:game/present` | web 03 | Web only. Large, best first, no controls. Escape leaves |
| Feedback, change its name | `/s/:id/feedback/:activity`, `…/edit` | 13, 14, 17 | |
| Add a topic | `/s/:id/feedback/:activity/topic` | 13, 17 | |
| Presentation view of feedback | `/s/:id/feedback/:activity/present` | 17, web 03 | Web only. Starts by choosing the topics, the ranking, or both, and whether to show names. Nothing is shown until then. Escape leaves |
| Settings | `/settings` | | |
