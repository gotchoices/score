# Brand images

| File | What |
|---|---|
| `logo_1.png` | The chosen concept, as generated (1254 px square): a hand holding up a "10" score paddle, cut out of a burnt-orange pentagon |
| [`../../packages/resources/brand/logo.svg`](../../packages/resources/brand/logo.svg) | **The master copy.** A vector trace of `logo_1.png`, filled with the brand color `#C2410C`, transparent elsewhere. All icons are made from this. |

The hand and paddle are holes in the pentagon, so the icon is the whole pentagon on a light background, not a white drawing on orange.

## Remaking the SVG

```bash
magick logo_1.png -colorspace gray -threshold 60% -trim +repage logo.pbm
potrace -s --flat -t 20 -a 1.1 -O 0.4 -C '#C2410C' -o logo.svg logo.pbm
```

Then remove the fixed `width` and `height`, and the `<metadata>` block.

## Making the app icons

```bash
cd ../../apps/mobile
yarn icons:android
yarn icons:ios
```

Both scripts read the master SVG. Background color and size are set at the top of each.
