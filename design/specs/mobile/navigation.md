# Navigation (mobile)

One native stack, with no tabs. A person is usually in one game, so the way back is always: game, strand, list of strands.

```
Welcome            first start only
Strands            root: the strands on this device
├─ NewStrand       → Strand, with Invite on top
├─ Join            → Strand
│  └─ Scan
├─ Settings
└─ Strand          one strand's games
   ├─ Invite
   ├─ Members
   ├─ NewGame      → Sheet or Feedback
   ├─ Sheet        one game
   │  └─ Players
   └─ Feedback     one feedback activity
      └─ NewTopic
```

Entering a score, a score's details and the game's options are panels over `Sheet`, not routes.

## Links

| Link | Opens |
|---|---|
| `https://sereus.org/score/invite#<invitation>~<strand name>` | `Join`, which starts joining at once |
| `sereus-score://invite/<the same text, percent-encoded once>` | The same. The website's button uses this one |
| `sereus-score://sample/<name>` | Development builds only: the whole app on a sample game, without Sereus. `none` is a first start, `feedback` a class seen by a student, and `teacher` the same class seen by its teacher; other names are in `packages/core/src/local/samples.ts` |

An invitation skips `Welcome`: the name is asked for on `Join`. Leaving `Join` goes back to `Strands`.
