# Paradev Facelift

A local web plugin that gives Pi Roam the light and dark colors, system type and control metrics of Paradev 2.0.16. It follows Pi’s Appearance setting without changing the Pi mark or adding UI.

## Local layout and checks

Use Pi Roam 1.10.0 (Node ≥26.15.1). The standalone folder contains `plugin.json`, `package.json`, `plugin.ts`, `web.tsx`, `facelift.css`, this README and the changelog. There is no runtime dependency to install. In a separate disposable Pi, the folder would go under its private plugins directory. The owner can apply and toggle `local.facelift` in Plugins; disabling restores stock styling. Do not install into a running personal Pi for verification.

From the checkout under the isolated launcher, use the bundled Node from `<runtime>/node/bin/node` for `--check test/tokens.mjs`, `test/tokens.mjs --test` and `test/parity.mjs`. Set `FACELIFT_PW` to the absolute Playwright Core 1.65.2 `index.mjs` and `FACELIFT_CHROME` to the Chromium headless shell 1255 executable, with a private checkout-local TMPDIR. No downloads. The plugin checker only reads this checkout, **not** a Pi target. The parity page is offline and tests the installed token definitions, page override and Elanor controls, not authentication or live switching.

## Mapping limits

- Canvas/card, body/muted foregrounds, 4% coral activity wash and blue links follow `docs/plans/paradev-values.md`. Edge and divider use border; the stronger primary border uses input. Some actual inputs share edge with buttons. Information shares link (including Elanor’s outlined neutral button); status borders retain exact source colors. Stock transparent ghost rests inherit their surfaces. Hover uses fill-hover and pressed/selected uses fill-selected; checkbox, radio and tab indicators use solid primary with primary-foreground content. Switch and slider use solid primary for progress. No separate link-hover slot.
- Neutral primary and inverse mix 90%/80% primary into canvas for hover/press. Status buttons retain their dedicated solid hues across states; all share one content color. Neutral and information secondary use secondary → accent → tertiary-active. Positive, negative and warning mix success, destructive and warning into canvas in OKLab at 12/18/24% light or 18/24/30% dark. This keeps changed-line selection (warning) distinct from additions and removals. The logo, heading scale, data colors and syntax categories remain stock.
- Default Button is 20 + 2×8 = 36px. Below 48rem, UI primary (including composer, input and search) becomes 16/24, also enlarging other consumers; 6px padding keeps 36px. Compact has fixed zero padding. Medium icon controls are 32px, large 40px. Keep size-small stock because it also sizes the rail Pi mark box. Neither a separate 28px button nor a 14px radius slot exists; x-small sizes icons and checkboxes, not buttons. Full pills stay full. No layout or alignment patches.

## Contrast exceptions

Worst painted sRGB ratios before → after (rounded here only). **body** covers canvas, card and secondary plus hover and selected washes over canvas and card. **secondary** checks the corresponding three fill states. **notice** also checks title and action on the corresponding rest fill, with and without ghost hover/press and across progress and all 256 activity sweep levels. Detail uses exact muted ink on those notice backgrounds without the action washes. **button** compares primary-foreground against each solid state over canvas and card; adjust the fill only because the text is shared. These text and matching icon pairs need 4.5:1. **focus** tests outlines and halos against canvas, card and secondary at 3:1. Decorative borders stay exact.

Search both OKLab rays toward black and white in 0.1 percentage-point increments, keeping alpha constant. Choose the closest passing step by Euclidean OKLab distance; parity checks every closer step, both schemes, and logs individual pairs. This table gives the ordinary minima; four dark text roles need a further step for viewed rows below. The oracle groups identical uses; keys in a row share a solution.

| Theme | Semantic keys | Source | Final | Adjacent set | Minimum |
|---|---|---|---|---|---|
| light | `--semantic-color-text-on-secondary-fill-information`, `--semantic-color-icon-on-secondary-fill-information` | link: oklch(0.51 0.169 255.985) | color-mix(in oklab, oklch(0.51 0.169 255.985), black 3.6%) | notice | 4.1644 → 4.5068 |
| light | `--semantic-color-text-negative`, `--semantic-color-icon-negative` | destructive: oklch(0.577 0.245 27.325) | color-mix(in oklab, oklch(0.577 0.245 27.325), black 5.5%) | body | 3.9751 → 4.5302 |
| light | `--semantic-color-text-on-secondary-fill-negative`, `--semantic-color-icon-on-secondary-fill-negative` | destructive: oklch(0.577 0.245 27.325) | color-mix(in oklab, oklch(0.577 0.245 27.325), black 12.9%) | notice | 3.3337 → 4.5239 |
| light | `--semantic-color-text-warning`, `--semantic-color-icon-warning` | warning: #906d00 | color-mix(in oklab, #906d00, black 5%) | body | 4.0018 → 4.5162 |
| light | `--semantic-color-text-on-secondary-fill-warning`, `--semantic-color-icon-on-secondary-fill-warning` | warning: #906d00 | color-mix(in oklab, #906d00, black 12.3%) | notice | 3.3562 → 4.5009 |
| light | `--semantic-color-text-positive`, `--semantic-color-icon-positive` | success: #00c950 | color-mix(in oklab, #00c950, black 30.1%) | body | 1.8479 → 4.5191 |
| light | `--semantic-color-background-fill-primary-positive`, `--semantic-color-background-fill-primary-positive-hover`, `--semantic-color-background-fill-primary-positive-active` | success: #00c950 | color-mix(in oklab, #00c950, black 25.7%) | button | 2.1218 → 4.5077 |
| light | `--semantic-color-text-on-secondary-fill-positive`, `--semantic-color-icon-on-secondary-fill-positive` | success: #00c950 | color-mix(in oklab, #00c950, black 30.9%) | secondary | 1.8021 → 4.5236 |
| light | `--semantic-color-focus-ring-positive` | success: #00c950 | color-mix(in oklab, #00c950, black 17%) | focus | 1.8479 → 3.0067 |
| dark | `--semantic-color-focus-ring` | ring: #3a3837 | color-mix(in oklab, #3a3837, white 31.3%) | focus | 1.2582 → 3.0124 |
| dark | `--semantic-color-focus-halo` | ring: #3a3837 | color-mix(in oklab, #3a3837, white 31.3%) | focus | 1.2582 → 3.0124 |
| dark | `--semantic-color-text-on-secondary-fill-information`, `--semantic-color-icon-on-secondary-fill-information` | link: oklch(0.754 0.139 232.661 / 90%) | color-mix(in oklab, oklch(0.754 0.139 232.661 / 90%), rgb(from white r g b / 90%) 6.2%) | notice | 4.2664 → 4.5349 |
| dark | `--semantic-color-text-negative`, `--semantic-color-icon-negative` | destructive: #cc4444 | color-mix(in oklab, #cc4444, white 28.5%) | body | 2.7222 → 4.5139 |
| dark | `--semantic-color-background-fill-primary-negative`, `--semantic-color-background-fill-primary-negative-hover`, `--semantic-color-background-fill-primary-negative-active` | destructive: #cc4444 | color-mix(in oklab, #cc4444, white 6.6%) | button | 3.9996 → 4.5234 |
| dark | `--semantic-color-text-on-secondary-fill-negative`, `--semantic-color-icon-on-secondary-fill-negative` | destructive: #cc4444 | color-mix(in oklab, #cc4444, white 33.9%) | notice | 2.4926 → 4.5327 |

### Viewed-file opacity limit

Pi 1.10.0’s Changes tree applies `opacity: 0.55` to the entire viewed row. Measured on canvas, with primary text and the secondary-information fill when current:

| Scheme | State | Stock | Facelift |
|---|---|---:|---:|
| light | rest | 4.126 | 3.389 |
| light | current | 3.863 | 3.143 |
| dark | rest | 5.606 | 5.192 |
| dark | current | 4.968 | 4.635 |

Light loses about 0.72–0.74 contrast points. Both stay above 3 but below 4.5; even black cannot reach 4.5 on the current light row. Dark retains 4.5. The test pins the exact palette’s measured results and guards against dropping a contrast tier. This component limitation is not a text-color exception: changing the shared foreground would affect every row, and changing group opacity would require a component override.

#### Viewed status letters and line counts

The file row is viewed, not stale. Paint the row, then the badge fill and letter (or just the count), then composite that group at 55% over canvas. Rest is unselected; badges have opaque fills so hover and current give the same badge results. M uses information; renamed/copied use warning. All stock results below fail 4.5. We guard both the 3:1 tier and a maximum 5% relative loss for these small labels.

| Scheme | State and label | Stock | Facelift |
|---|---|---:|---:|
| light | rest D | 2.545 | 2.810 |
| light | rest A | 2.248 | 2.278 |
| light | rest M | 2.282 | 2.322 |
| light | rest R/C | 2.303 | 2.240 |
| light | rest −1 | 2.737 | 2.898 |
| light | rest +1 | 2.421 | 2.344 |
| light | hover −1 | 2.464 | 2.588 |
| light | hover +1 | 2.179 | 2.094 |
| light | current −1 | 2.545 | 2.683 |
| light | current +1 | 2.251 | 2.170 |
| dark | rest D | 3.543 | 3.544 |
| dark | rest A | 3.539 | 3.556 |
| dark | rest M | 3.523 | 3.531 |
| dark | rest R/C | 3.519 | 3.475 |
| dark | rest −1 | 3.061 | 3.080 |
| dark | rest +1 | 3.254 | 3.261 |
| dark | hover −1 | 2.585 | 2.750 |
| dark | hover +1 | 2.748 | 2.911 |
| dark | current −1 | 2.712 | 2.750 |
| dark | current +1 | 2.883 | 2.911 |

The ordinary minima dropped four dark labels below 3. For those text tokens only, restore stock contrast at rest using the first passing 0.1% step toward white from the original Paradev source (D and −1 destructive, A success, M link). Darkening cannot reach stock against these dark backgrounds. Preserve link alpha. Parity checks every intervening step, plus ordinary text and notice contrast at the final colors. Matching icons retain the ordinary values. No row opacity or fill changes.

| Label | Dark text token | Final | Ordinary → restored (viewed) |
|---|---|---|---:|
| D | `--semantic-color-text-on-secondary-fill-negative` | color-mix(in oklab, #cc4444, white 54.8%) | 2.790 → 3.544 |
| A | `--semantic-color-text-on-secondary-fill-positive` | color-mix(in oklab, #00c950, white 29.4%) | 2.886 → 3.556 |
| M | `--semantic-color-text-on-secondary-fill-information` | color-mix(in oklab, oklch(0.754 0.139 232.661 / 90%), rgb(from white r g b / 90%) 45.9%) | 2.811 → 3.531 |
| −1 | `--semantic-color-text-negative` | color-mix(in oklab, #cc4444, white 36.6%) | 2.804 → 3.080 |
