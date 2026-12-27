# Screens (mobile)

Each screen is specified by its stories. A separate spec file is added only when a screen needs decisions that the stories and [the UI rules](../global/ui.md) don't cover.

| Screen | Route | Stories | Status |
|---|---|---|---|
| Welcome | `Welcome` | 01 | built |
| Strands | `Strands` | 01, 02 | built |
| Start a strand | `NewStrand` | 02 | built |
| Join | `Join`, `Scan` | 03 | built |
| Strand | `Strand` | 02, 04, 10 | built |
| Invite | `Invite` | 02, 03 | built |
| Members | `Members` | 11 | built |
| New activity | `NewGame` | 04, 06, 13 | built; also changes a game, or renames a feedback activity |
| Score sheet | `Sheet` ([spec](sheet.md)) | 04, 05, 06, 08, 09, 10, 12 | built; photos are taken on `Photo` |
| Players | `Players` | 06, 07 | built |
| Settings | `Settings` | 15 | built |
| Cadrons | `Cadrons`, `Scan` | 16 | built |
| Feedback | `Feedback` ([spec](feedback.md)) | 13, 14 | built |
| Add a topic | `NewTopic` | 13 | built |

Sample states for screenshots and tests come from `packages/core/src/local/samples.ts`, not from Appeus mock files. See [project.md](../../project.md).
