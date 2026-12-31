# Intent: dark mode

## Problem

Accountable only has a light mode, and some people prefer a dark screen.

## Proposed outcome

A dark mode with a toggle on every page, across every section.

## Constraints

- Light mode stays the default, and the app remembers the choice.
- Light mode looks exactly as it does today, apart from the toggle.
- Colors stay in one place, as tokens, with no scattered overrides.
- Text in dark mode meets the same contrast rules as spec.md.
- Charts, dialogs and messages follow the mode too.
- No new dependencies unless the plan makes the case for one.
- Dark surfaces follow the brand skill: a `#04232E` page, black panels and cards, and Sea Mist ink. The sidebar, drawers, dialogs and menus count as panels.
- The Won stage is Midnight in light mode, which barely shows on black. In dark mode it is a light Sea Mist neutral with Midnight text, and Lost is a dimmer grey-teal so the two stay distinct.
- The choice is remembered in the browser (localStorage), with no change to the backend. Another browser starts in light mode. A reload in dark mode shows no flash of light.

## Not in this change

- Following the device's own dark mode setting.
- A layout for phones.

## Success criteria

1. npm run check passes.
2. A new end-to-end test proves that the toggle works and is remembered after a reload.
3. Screenshots of the dashboard and the pipeline in both modes are saved in docs/changes/dark-mode/.
