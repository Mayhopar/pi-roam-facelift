# Pi Roam facelift: design

Status: awaiting preview approval. Approach: **tokens only**. Look: **bb structure with Onlook polish**.

## Outcome
A Pi Roam plugin that restyles the whole app by overriding Elanor's design tokens. Turning it off restores the stock look.
No fork, no replaced components, no edits to the installed Pi Roam.

## Direction
- **Contrast:** soft ink instead of pure black/white; borders are light tints. Body text still meets WCAG AA (4.5:1).
- **Dimmed whites (user request):** no pure white. Light canvas about 97% lightness, raised surfaces 98.6%, sidebar 95.4%.
  Dark-mode text about 85% and main buttons 81%.
- **Accent:** neutral main buttons and hovers. One accent, only for links, focus and selection.
- **Type:** Inter for UI and prose, bundled with the plugin. Default UI text 14px, secondary 13px. Phone fields stay 16px.
- **Shape and density:** 8px medium radius, slightly smaller controls and one consistent spacing scale.
- **Dark:** near-black neutral canvas with subtly raised surfaces. System, Light and Dark settings keep working.
- **Status colours:** red, green and amber keep their meaning, slightly muted.

## Mechanism
A web facet importing one plain, unlayered stylesheet that overrides `--semantic-*` variables at `:root`, for the
light, dark and system schemes. Fonts are served from the plugin (the page's CSP allows own-origin fonts).

## Limits
Tokens can even out spacing, control heights and type. They cannot move elements whose offsets are fixed in component
CSS. Those are recorded with evidence, not patched, and need a separate decision.

## Verification
- Every overridden token exists in the installed Pi Roam; the light, dark and system sets match.
- Automated contrast checks for text, buttons and focus.
- Before/after screenshots in light and dark, on desktop and phone, in an isolated Pi rather than the live one.
- Turning the plugin off restores the stock look.
