# Paradev Facelift

A calmer look for [Pi Roam](https://github.com/earendil-works/pi): softer greys, the system font and neutral buttons, in light and dark. It uses the default colors of [Paradev](https://github.com/paradevai/paradev) 2.0.16. Every control and the Pi logo stay where they are.

| Before | After |
|---|---|
| ![Pi Roam before, light](docs/screenshots/desktop-light-stock.png) | ![Pi Roam after, light](docs/screenshots/desktop-light-on.png) |
| ![Pi Roam before, dark](docs/screenshots/desktop-dark-stock.png) | ![Pi Roam after, dark](docs/screenshots/desktop-dark-on.png) |

## Install

Needs Pi Roam 1.10 or later. Tested on 1.10.0.

In Pi Roam, open **Plugins → Add plugin** and enter:

```text
git:github.com/Mayhopar/pi-roam-facelift
```

Or run `pi-roam plugin install git:github.com/Mayhopar/pi-roam-facelift`.

It follows your System, Light or Dark setting. To get the original look back, turn off **Paradev Facelift** on the Plugins page.

## How it works

One stylesheet, `facelift.css`, overrides Pi Roam's design tokens. There is no server code, no replaced component and no bundled font. It can't move elements whose position is fixed in Pi Roam's own styles.

[Verification, alignment and screenshots](docs/verification.md)

## License

[MIT](LICENSE). The color values come from Paradev, also MIT licensed: see [third-party notices](THIRD-PARTY-NOTICES.md).

## Development and checks

Use Pi Roam 1.10.0 (Node ≥26.15.1). The standalone folder contains `plugin.json`, `package.json`, `plugin.ts`, `web.tsx`, `facelift.css`, this README and the changelog. There is no runtime dependency to install. In a separate disposable Pi, the folder would go under its private plugins directory. The owner can apply and toggle `local.facelift` in Plugins; disabling restores stock styling. Run the checks against a disposable Pi, never your own.

From the checkout under the isolated launcher, use the bundled Node from `<runtime>/node/bin/node` for `--check test/tokens.mjs`, `test/tokens.mjs --test` and `test/parity.mjs`. Set `FACELIFT_PW` to the absolute Playwright Core 1.65.2 `index.mjs` and `FACELIFT_CHROME` to the Chromium headless shell 1255 executable, with a private checkout-local TMPDIR. No downloads. The plugin checker only reads this checkout, **not** a Pi target. The parity page is offline and tests the installed token definitions, page override and Elanor controls, not authentication or live switching.

## Mapping limits

- Canvas/card, body/muted foregrounds, 4% coral activity wash and blue links follow `docs/plans/paradev-values.md`. Edge and divider use border; the stronger primary border uses input. Some actual inputs share edge with buttons. Information shares link (including Elanor’s outlined neutral button); status borders retain exact source colors. Stock transparent ghost rests inherit their surfaces. Hover uses fill-hover and pressed/selected uses fill-selected; checkbox, radio and tab indicators use solid primary with primary-foreground content. Switch and slider use solid primary for progress. No separate link-hover slot.
- Neutral primary and inverse mix 90%/80% primary into canvas for hover/press. Status buttons retain their dedicated solid hues across states; all share one content color. Neutral and information secondary use secondary → accent → tertiary-active. Positive, negative and warning mix success, destructive and warning into canvas in OKLab at 12/18/24% light or 18/24/30% dark. This keeps changed-line selection (warning) distinct from additions and removals. The logo, heading scale, data colors and syntax categories remain stock.
- Desktop default text buttons use Paradev’s small control height: 20 + 2×6 = 32px. New, Search and Archive all stay 32px. Below 48rem, UI primary (including composer, input and search) becomes 16/24, also enlarging other consumers; 6px padding keeps 36px. Compact has fixed zero padding. Medium icon controls are 32px, large 40px. Keep size-small stock because it also sizes the rail Pi mark box. Neither a separate 28px button nor a 14px radius slot exists; x-small sizes icons and checkboxes, not buttons. Full pills stay full. No layout or alignment patches.

## Contrast exceptions

Worst painted sRGB ratios before → after (rounded here only). **body**, **secondary** and **notice** text and matching icons all use the same 4.5:1 test: canvas, card, neutral/information, negative, positive and warning secondary fills (rest, hover and active), both ghost washes over canvas and card, and information, negative and warning Notices with the faint activity wash (all 256 mask levels). This includes Changes counts and diff signs and Remove hover/press. **focus** tests rings and halos against that entire set at 3:1, including a hovered composer. **button** compares primary-foreground against each solid state over canvas and card at 4.5:1; adjust the fill only because the text is shared. Decorative borders stay exact.

Search both OKLab rays toward black and white in 0.1 percentage-point increments, keeping alpha constant. Choose the closest passing step by Euclidean OKLab distance; parity checks every closer step, both schemes, and logs individual pairs. This table gives the ordinary minima. The oracle groups identical uses; keys in a row share a solution.

| Theme | Semantic keys | Source | Final | Adjacent set | Minimum |
|---|---|---|---|---|---|
| light | `--semantic-color-text-link`, `--semantic-color-icon-link` | link: oklch(0.51 0.169 255.985) | color-mix(in oklab, oklch(0.51 0.169 255.985), black 4.7%) | body | 4.0844 → 4.5511 |
| light | `--semantic-color-focus-ring` | ring: #878482 | color-mix(in oklab, #878482, black 5.8%) | focus | 2.5963 → 3.0180 |
| light | `--semantic-color-focus-halo` | ring: #878482 | color-mix(in oklab, #878482, black 5.8%) | focus | 2.5963 → 3.0180 |
| light | `--semantic-color-text-information`, `--semantic-color-icon-information` | link: oklch(0.51 0.169 255.985) | color-mix(in oklab, oklch(0.51 0.169 255.985), black 4.7%) | body | 4.0844 → 4.5511 |
| light | `--semantic-color-text-on-secondary-fill-information`, `--semantic-color-icon-on-secondary-fill-information` | link: oklch(0.51 0.169 255.985) | color-mix(in oklab, oklch(0.51 0.169 255.985), black 4.7%) | notice | 4.0844 → 4.5511 |
| light | `--semantic-color-text-negative`, `--semantic-color-icon-negative` | destructive: oklch(0.577 0.245 27.325) | color-mix(in oklab, oklch(0.577 0.245 27.325), black 12.9%) | body | 3.3337 → 4.5239 |
| light | `--semantic-color-text-on-secondary-fill-negative`, `--semantic-color-icon-on-secondary-fill-negative` | destructive: oklch(0.577 0.245 27.325) | color-mix(in oklab, oklch(0.577 0.245 27.325), black 12.9%) | notice | 3.3337 → 4.5239 |
| light | `--semantic-color-text-warning`, `--semantic-color-icon-warning` | warning: #906d00 | color-mix(in oklab, #906d00, black 12.3%) | body | 3.3561 → 4.5007 |
| light | `--semantic-color-text-on-secondary-fill-warning`, `--semantic-color-icon-on-secondary-fill-warning` | warning: #906d00 | color-mix(in oklab, #906d00, black 12.3%) | notice | 3.3561 → 4.5007 |
| light | `--semantic-color-text-positive`, `--semantic-color-icon-positive` | success: #00c950 | color-mix(in oklab, #00c950, black 35.5%) | body | 1.5498 → 4.5008 |
| light | `--semantic-color-background-fill-primary-positive`, `--semantic-color-background-fill-primary-positive-hover`, `--semantic-color-background-fill-primary-positive-active` | success: #00c950 | color-mix(in oklab, #00c950, black 25.7%) | button | 2.1218 → 4.5077 |
| light | `--semantic-color-text-on-secondary-fill-positive`, `--semantic-color-icon-on-secondary-fill-positive` | success: #00c950 | color-mix(in oklab, #00c950, black 35.5%) | secondary | 1.5498 → 4.5008 |
| light | `--semantic-color-focus-ring-positive` | success: #00c950 | color-mix(in oklab, #00c950, black 22.9%) | focus | 1.5498 → 3.0180 |
| dark | `--semantic-color-text-link`, `--semantic-color-icon-link` | link: oklch(0.754 0.139 232.661 / 90%) | color-mix(in oklab, oklch(0.754 0.139 232.661 / 90%), rgb(from white r g b / 90%) 9%) | body | 4.1521 → 4.5241 |
| dark | `--semantic-color-focus-ring` | ring: #3a3837 | color-mix(in oklab, #3a3837, white 44.7%) | focus | 1.0252 → 3.0128 |
| dark | `--semantic-color-focus-halo` | ring: #3a3837 | color-mix(in oklab, #3a3837, white 44.7%) | focus | 1.0252 → 3.0128 |
| dark | `--semantic-color-text-information`, `--semantic-color-icon-information` | link: oklch(0.754 0.139 232.661 / 90%) | color-mix(in oklab, oklch(0.754 0.139 232.661 / 90%), rgb(from white r g b / 90%) 9%) | body | 4.1521 → 4.5241 |
| dark | `--semantic-color-text-on-secondary-fill-information`, `--semantic-color-icon-on-secondary-fill-information` | link: oklch(0.754 0.139 232.661 / 90%) | color-mix(in oklab, oklch(0.754 0.139 232.661 / 90%), rgb(from white r g b / 90%) 9%) | notice | 4.1521 → 4.5241 |
| dark | `--semantic-color-text-negative`, `--semantic-color-icon-negative` | destructive: #cc4444 | color-mix(in oklab, #cc4444, white 42%) | body | 2.1847 → 4.5033 |
| dark | `--semantic-color-background-fill-primary-negative`, `--semantic-color-background-fill-primary-negative-hover`, `--semantic-color-background-fill-primary-negative-active` | destructive: #cc4444 | color-mix(in oklab, #cc4444, white 6.6%) | button | 3.9996 → 4.5234 |
| dark | `--semantic-color-text-on-secondary-fill-negative`, `--semantic-color-icon-on-secondary-fill-negative` | destructive: #cc4444 | color-mix(in oklab, #cc4444, white 42%) | notice | 2.1847 → 4.5033 |
| dark | `--semantic-color-focus-ring-negative`, `--semantic-color-focus-halo-negative` | destructive: #cc4444 | color-mix(in oklab, #cc4444, white 17.5%) | focus | 2.1847 → 3.0030 |

### Exact muted text and icons

`text-secondary` and `icon-secondary` stay #625f5d light and #a8a5a3 dark. Full-opacity pairs below 4.5:1 (stock → plugin):

| Scheme | Secondary fill | Stock | Facelift |
|---|---|---:|---:|
| light | negative-active | 4.995 | 4.428 |
| light | warning-active | 5.007 | 4.429 |
| dark | warning-active | 4.796 | 4.184 |

### Viewed-file opacity limit

Pi 1.10.0’s Changes tree applies `opacity: 0.55` to the entire viewed row. Measured on canvas, with primary text and the secondary-information fill when current:

| Scheme | State | Stock | Facelift |
|---|---|---:|---:|
| light | rest | 4.126 | 3.389 |
| light | current | 3.863 | 3.143 |
| dark | rest | 5.606 | 5.192 |
| dark | current | 4.968 | 4.635 |

Light loses about 0.72–0.74 contrast points. Both stay above 3 but below 4.5; even black cannot reach 4.5 on the current light row. Dark retains 4.5. These measurements are report-only, not contrast gates. This component limitation is not a text-color exception: changing the shared foreground would affect every row, and changing group opacity would require a component override.

#### Viewed status letters and line counts

The file row is viewed, not stale. Paint the row, then the badge fill and letter (or just the count), then composite that group at 55% over canvas. Rest is unselected; badges have opaque fills so hover and current give the same badge results. M uses information; renamed/copied use warning. All stock results below fail 4.5. On dark viewed rows A and M fall below 3, as do both hover and current counts. We retain ordinary contrast solutions for shared tokens and report the dimming without adjusting it.

| Scheme | State and label | Stock | Facelift |
|---|---|---:|---:|
| light | rest D | 2.545 | 2.810 |
| light | rest A | 2.248 | 2.417 |
| light | rest M | 2.282 | 2.366 |
| light | rest R/C | 2.303 | 2.240 |
| light | rest −1 | 2.737 | 3.070 |
| light | rest +1 | 2.421 | 2.534 |
| light | hover −1 | 2.464 | 2.742 |
| light | hover +1 | 2.179 | 2.264 |
| light | current −1 | 2.545 | 2.842 |
| light | current +1 | 2.251 | 2.346 |
| dark | rest D | 3.543 | 3.051 |
| dark | rest A | 3.539 | 2.886 |
| dark | rest M | 3.523 | 2.861 |
| dark | rest R/C | 3.519 | 3.475 |
| dark | rest −1 | 3.061 | 3.270 |
| dark | rest +1 | 3.254 | 3.261 |
| dark | hover −1 | 2.585 | 2.919 |
| dark | hover +1 | 2.748 | 2.911 |
| dark | current −1 | 2.712 | 2.919 |
| dark | current +1 | 2.883 | 2.911 |
