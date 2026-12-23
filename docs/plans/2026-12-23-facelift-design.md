# Pi Roam facelift: design

Status: awaiting preview approval. Approach: **tokens only**. Look: **bb's own values**.

## Outcome
A Pi Roam plugin that restyles the whole app by overriding Elanor's design tokens. Turning it off restores the stock look.
No fork, no replaced components, no edits to the installed Pi Roam.

## Direction
Copy bb's default theme values exactly; `bb-values.md` is the source of truth (user decision, supersedes earlier colours,
the dimmed whites and the accent choice). Map each bb value to the matching Elanor semantic token.
- Colours, borders, hover and active states, status colours, shadows: bb's light and dark values.
- Accent: bb's neutral primary for main buttons, focus and selection; its muted blue (hue 250) for links and activity.
- Type: Inter, bundled; 15px base, 13px small, 12px extra small. Phone fields stay at least 16px. Code uses bb's mono stack.
- Shape: 8px base radius; 28px sidebar rows where tokens allow it.
- System, Light and Dark settings keep working.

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
