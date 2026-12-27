<img src="packages/resources/brand/logo.svg" alt="" width="96" align="right">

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

**Early development.** The Android app and the web app do regular scoring and feedback. The web app is not published yet. Phones become slow when a player disappears. Several people joining at the same moment is still slow. The iOS app shares the same code and has had little testing. Feedback, photos and the web app are not built. Progress and next steps are in [docs/STATUS.md](docs/STATUS.md).

## Documentation

| Document | What it covers |
|---|---|
| [Design](docs/Design.md) | What the app does and why. Start here. |
| [Architecture](docs/Architecture.md) | The shared core, the apps, and the repository layout |
| [Schema](docs/Schema.md) | How the data is modeled and protected ([draft SQL](design/specs/domain/schema.qsql)) |
| [Sereus](docs/Sereus.md) | How Score uses Sereus, and the limits it works within |
| [Status](docs/STATUS.md) | Development stages, open questions and future ideas |

[Brainstorm](docs/Brainstorm.md) and [Questions](docs/Questions.md) are the original notes and the decisions made from them. Where they differ from the documents above, the documents above are current.

## Development

You need Node.js 22.11 or later, Yarn, and the usual React Native tools for Android or iOS.

The project uses [Appeus](https://github.com/gotchoices/appeus), a design-first workflow. Its links are not in git, so create them after cloning, from the project folder:

```bash
/path/to/appeus/scripts/init-project.sh
```

The shared core holds everything that isn't a screen. From the project folder:

```bash
yarn install && yarn test
yarn test:live        # several people on real strands; about a minute
```

Each app has its own dependencies:

```bash
# Web
cd apps/web && yarn install && yarn dev

# Mobile
cd apps/mobile && yarn install
yarn start            # in one terminal
yarn android          # in another; or, after `pod install` in ios/, yarn ios
```

To choose the Android device, emulator or port, set `DEVICE_SERIAL`, `AVD_NAME`, `EMULATOR_PORT` or `METRO_PORT` in `apps/mobile/.env.ports.local`. [env-defaults.sh](apps/mobile/env-defaults.sh) explains each.

## License

MIT
