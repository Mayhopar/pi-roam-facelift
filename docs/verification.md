# Pi Roam verification

One disposable Pi Roam 1.10.0, Node 26.15.1, Playwright Core 1.65.2, Chromium 159.0.8154.6 (shell 1255). Coding start, desktop 1440×900 and touch phone 390×844, DPR 1. Only the account label is masked. No provider, prompt or model call. No transcript, answer or usage statistics could be evaluated.

## Reproduce

From the checkout, use the [README prerequisites](../README.md#local-layout-and-checks) and isolated launcher for **each** invocation. With N the absolute bundled Node path, W and B the pinned Playwright module and shell paths, run `env FACELIFT_PW="$W" FACELIFT_CHROME="$B" "$N" test/<case>.mjs [argument]` in order:

1. `host --self-test`, `smoke`: reject unsafe targets and verify real stock sign-in, fonts, Appearance and teardown.
2. `tokens --test`, `parity`: check the standalone plugin and compare the installed cascade against both Paradev source blocks. Includes the 767/768px boundary, contrast search and the [exception tables](../README.md#contrast-exceptions).
3. `inventory --self-test`, `roam`, `evidence`: reject contradictory captures, replay against a fresh host, then verify the committed files independently. Compare the new `.pipeline-artifacts/facelift/replay/run-*/records.json` and `samples.json` with the observations below. Hashes identify this run only.

## Reversal and paint

Both devices passed forced Light under dark OS and forced Dark under light OS. Reload preserved the explicit choice. System removed the attribute; light → dark → light and reversed order agreed with forced observations without reload. CLI absent → loaded → off → loaded → off matched 0 → 1 → 0 → 1 → 0 theme sheets. Both off transitions restored the stock token map, field, controls and focus on open pages and after reload.

| Both devices | Canvas stock → on → off | Secondary on | Tab to Attach, 3px outline stock → on → off |
|---|---|---|---|
| Light | #fcfcfc → #fafaf8 → #fcfcfc | #625f5d | 1.510 → 3.599 → 1.510 |
| Dark | #1b1b1b → #151110 → #1b1b1b | #a8a5a3 | 2.154 → 4.314 → 2.154 |

Disabled Send retains stock opacity 0.4. Its composite icon contrast is 1.800 → 1.857 light and 2.146 → 2.155 dark. See README for the separate viewed-file text opacity measurements. Neither component opacity nor the Pi artwork is overridden.

## Landmark comparison

Each cell describes **both stock and on**, in light and dark. Same presence, visibility, DOM parent path, reading order, containing landmarks and relative sides in all pairs. The replay compares edge separation within regions and uses a 6px center alignment band. It rejected a moved model, swapped ends and hidden Share in memory. Phone rail measurements include a separate open-drawer observation; the images show it closed.

| Landmark | Desktop | Phone |
|---|---|---|
| New, Search, tree with Archive | left rail, top to bottom | hidden until drawer opens, same order |
| Pinned | absent | absent |
| Rail foot Pi mark, Collapse, Inbox, Things, Settings | bottom left, listed order | drawer bottom, same except Collapse absent |
| Title bar and end | account right, More hidden | opener left, account right, More hidden |
| Title Pi mark | absent | absent |
| Session tabs, + and Share | absent | absent |
| Start Pi mark | above heading | above heading |
| Composer field, Attach, Send | above actions, Attach left, Send right | same |
| Composer footer and model | below field, model at start | below field, model at start |
| Thinking at start, location and figures at end | absent | absent |

“Choose a model” is not in the title bar. The project choice above the field is distinct from footer location. The start screen has no active session or configured model; absent controls are not claims about a populated session. Pi SVG markup, computed fills, region and bounds were identical: 52×52 start, 20×20 rail foot centered at (32,872) desktop and (27,819) phone drawer.

## Alignment and limits

CSS px, stock → on. Label offset is text Range center Y minus icon center Y (negative = higher), not a guessed glyph baseline. Model uses its button center. Each row applies to the corresponding captures below; drawer values are from the same replay.

| Pair | New/Search offset | Archive offset | Model offset | Field type size/line | New/Search/Archive height | Attach and Send center Y |
|---|---|---|---|---|---|---|
| desktop-light | −0.5 → −0.5 | −1 → −0.5 | −0.992 → −0.5 | 16/24 → 14/20 | 32 → 32 | 409.16 → 401.17 |
| desktop-dark | −0.5 → −0.5 | −1 → −0.5 | −0.992 → −0.5 | 16/24 → 14/20 | 32 → 32 | 409.16 → 401.17 |
| phone-light | −0.5 → 0 | −0.5 → 0 | −0.992 → −0.5 | 16/24 → 16/24 | 40 → 40 | 287.97 → 283.98 |
| phone-dark | −0.5 → 0 | −0.5 → 0 | −0.992 → −0.5 | 16/24 → 16/24 | 40 → 40 | 287.97 → 283.98 |

- Both themes: desktop New/Search block padding 4 → 6; Archive center Y stays 92. Phone drawer rows stay 40 (New/Search padding 4 → 6). Rail foot icons center exactly on their buttons, 8.5px below the foot center desktop and 4.5px phone in both states due to asymmetric padding. Stock `coding/rail.module.css` centers row contents, not individual glyphs.
- Both sizes and themes: project label relative to chevron −0.992 → −0.492px. Heading relative to its box +0.008 → −0.492px. Account label relative to its control −0.5 → −0.5 desktop, 0 → −0.5 phone. Phone title opener and account remain 0.5px above bar center. These font and rounding differences have no independent semantic offset.
- Attach and Send stay 32×32 with centered 20px icons, radius 3 → 6. Field padding stays 6px 15px; model padding 0 7px. The footer follows the shorter lines (`transcript/composer-footer.module.css` uses baseline alignment); model center Y 450.15 → 440.17 desktop, 328.96 → 322.98 phone. No per-control adjustments. Compact zero padding and shared icon sizes limit independent height changes.
- Scroll overflow flags persist for start, project label/choice, footer and model, plus desktop account and phone composer. The desktop panel extends 16px each side beyond start; phone footer extends 6px beyond composer. These stock margins are unchanged. No visible truncation of unmasked labels or icons in the pairs. The masked account text cannot be inspected visually.

## Captures

| Coding start | SHA-256 |
|---|---|
| [desktop-dark-stock](screenshots/desktop-dark-stock.png) | `7d01f2622b28d466e97e5d021cd318635cc9af6fc6acd0978051cf05f3bdf746` |
| [desktop-dark-on](screenshots/desktop-dark-on.png) | `eda5e46de1fa1fb8f40640bb2ce7ff282d432aa1d583e4a69ecdb7e22446017b` |
| [desktop-light-stock](screenshots/desktop-light-stock.png) | `60bf202d6aedc73582ad66942874937d6d405939703ada8512e8e44d0f08c233` |
| [desktop-light-on](screenshots/desktop-light-on.png) | `ce0baba4a9ce38dec768cf2f10b6cf02ca4afe2683fe4353662c523cff27e2da` |
| [phone-dark-stock](screenshots/phone-dark-stock.png) | `10ebcf7cb2e2699a0870ae5f252a8a1a4f09951add17f228758e0de69b3f65b3` |
| [phone-dark-on](screenshots/phone-dark-on.png) | `6190ccf716b9ba397936c08fb073d073239c3a0343f25fbab4555726fe3d8b1a` |
| [phone-light-stock](screenshots/phone-light-stock.png) | `a120967555b46d9f2f5c3abb9c89871e2cdb3cf1fa38477378994bb6df076216` |
| [phone-light-on](screenshots/phone-light-on.png) | `4c1e58cd4060f70c59cbacb015aafe47e7ffd9be3449383c536c5ff648cb9cd4` |
