# Sereus Score

A shared scoreboard for any group of people, with no server and no accounts.

Someone starts a strand and shows a QR code. Everyone at the table scans it, and each person keeps their own score while seeing everyone else's. In a classroom, the same app lets a teacher ask questions and watch the answers arrive.

Score records what people enter and who entered it. It does not know the rules of any game.

## What it does

- **Regular scoring:** running totals over any number of rounds, with ranking.
- **Feedback:** topics that people vote on or respond to, with names or anonymously, once or continuously.
- **Trust when you want it:** a neighbor can verify a score, and a photo can back it up. Every edit stays in the history.
- **Stand-ins:** you can keep score for someone who has no device.

It is planned for Android, iOS and the web.

## How it works

Score is built on [Sereus](https://sereus.org). Each group's data is a *strand*: a small SQL database shared among the members' own devices. The database itself refuses a score that isn't signed by the person entitled to enter it.

## Status

**Design stage. There is no app to run yet.** The draft schema's rules have been checked in a local database, but not yet on a live strand. Progress and next steps are in [docs/STATUS.md](docs/STATUS.md).

## Documentation

| Document | What it covers |
|---|---|
| [Design](docs/Design.md) | What the app does and why. Start here. |
| [Architecture](docs/Architecture.md) | The shared core, the apps, and the repository layout |
| [Schema](docs/Schema.md) | How the data is modeled and protected ([draft SQL](design/specs/domain/schema.qsql)) |
| [Sereus notes](docs/Sereus.md) | What Score needs from Sereus: limits, tests and requests |
| [Status](docs/STATUS.md) | Development stages, open questions and future ideas |

[Brainstorm](docs/Brainstorm.md) and [Questions](docs/Questions.md) are the original notes and the decisions made from them. Where they differ from the documents above, the documents above are current.

## License

MIT
