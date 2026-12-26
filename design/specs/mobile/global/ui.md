# UI rules (mobile)

- **Theme:** follows the phone, light or dark. Colors are in `packages/resources/src/colors.ts`, shared with the web app. Text must have a contrast of at least 4.5:1.
- **Words:** all in `packages/resources/src/strings.en.ts`. Sereus's own words (strand, manager, relay) are explained where they first appear.
- **Components:** React Native's own, wrapped in `src/ui`. No UI kit and no icon set.
- **Main action:** one filled button at the bottom, within reach of a thumb.
- **Touch targets:** at least 48 points high.
- **Meaning is never color alone.** Pair it with a symbol or a word.
- **Text size** follows the phone's setting. The score grid stops growing at 1.6 times.
- **Waiting:** entering a score never waits for the network. Anything that does wait says what it is doing.
- **Status** is a line under the title, shown only when something is wrong or starting.
- **Asking first:** only for what can't be undone, or what changes things for everyone.
