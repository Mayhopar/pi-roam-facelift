# Pi Roam facelift: design

Status: approved for planning. Approach: **tokens only**. Look: **Paradev's own values**.

## Outcome
A Pi Roam plugin that restyles the whole app by overriding Elanor's design tokens. Turning it off restores the stock look.
No fork, no replaced components, no edits to the installed Pi Roam.

## Direction
Copy Paradev's default light and dark theme values exactly; `paradev-values.md` is the source of truth (user decision,
supersedes bb's values and every earlier colour or accent choice). Map each value to the matching Elanor semantic token.
- Colours: warm greys, faint borders, foreground washes for hover and selection; Paradev's status colours.
- Accent: neutral main buttons; Paradev's coral highlight for activity and its blue for links.
- Type: the system font, so nothing is bundled; 14px main, 12px secondary. Phone fields stay at least 16px.
- Shape: 6, 8 and 10px radii; 36, 32 and 28px controls where tokens allow it.
- System, Light and Dark settings keep working.

## Mechanism
A web facet importing one plain, unlayered stylesheet that overrides `--semantic-*` variables at `:root`, for the
light, dark and system schemes. No fonts are bundled.

## Limits
Tokens can even out spacing, control heights and type. They cannot move elements whose offsets are fixed in component
CSS. Those are recorded with evidence, not patched, and need a separate decision.

## Verification
- Every overridden token exists in the installed Pi Roam; the light, dark and system sets match.
- Automated contrast checks for text, buttons and focus.
- Before/after screenshots in light and dark, on desktop and phone, in an isolated Pi rather than the live one.
- Turning the plugin off restores the stock look.
