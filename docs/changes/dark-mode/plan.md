# Plan: dark mode

Builds R70 to R73 and the "Dark mode" table in `docs/spec.md`.

## Approach

- Every color becomes a token in `styles/index.css`. `<html data-theme="dark">` swaps the values. Components never ask which mode is on.
- Tokens are named for their job, because some light values that are the same today differ in dark:

| Token | Light | Dark | Takes over from |
| --- | --- | --- | --- |
| `page` | `#f0f4f5` | `#04232e` | the page background |
| `panel` | `#fff` | `#000` | `bg-white`, `#fff` on surfaces |
| `inset` | `#f0f4f5` | `#0b3444` | `bg-page` on fields, secondary buttons, hover, stripes, funnel track |
| `track` | `#e3eaec` | a lighter shade of `#0b3444` | skeletons, secondary hover, follow-up checkbox |
| `grid` | `#e3eaec` | `#17333d` | chart gridlines |
| `ink` | `#073b4c` | `#cdd8db` | text and icons |
| `on-fill` | `#073b4c` | `#073b4c` | text on solid Sea Green, Marigold and Coral |
| `link` | `#118ab2` | `#3fb0d6` | `text-cerulean`, focus rings |
| `scrim` | `#073b4c` | `#073b4c` | `bg-ink/30`, `bg-ink/40` |

- Stages get a fill, a text and a tint token each. Status badges, activity icons and shadows (drawer, dialog, menu, tooltip, dragged card) get tokens too. Tints keep today's `rgba` values in light. In dark they are mixed with black (`color-mix`), because a see-through tint on the board would otherwise sit on the teal page.
- The choice is stored under one `localStorage` key, read by a few lines of script in `index.html` before anything is drawn.
- The "Dark mode" switch is at the top right of every page, in the top margin of the content area, so nothing else moves. It scrolls away with the page. It was first planned for the bottom of the sidebar, and was moved during the build.
- No new dependencies and no backend change.

## Files that change

All under `frontend/` unless shown otherwise.

| File | Change |
| --- | --- |
| `index.html` | the script that sets `data-theme` before first paint, and a `<link>` to the stylesheet |
| `src/main.tsx` | drop the stylesheet import, now linked from `index.html` |
| `src/styles/index.css` | the tokens, their dark values, `color-scheme`, and `.panel`, `.btn-*`, `.field` moved onto them |
| `src/lib/theme.ts` (new) | read, set and remember the mode, and a hook for the switch |
| `src/components/ThemeSwitch.tsx` (new) | the "Dark mode" switch |
| `src/components/Layout.tsx` | the switch at the top right of the content area, and sidebar colors |
| `src/App.tsx` | the switch on the loading and "can't reach the server" screens |
| `src/lib/stages.ts` | stage and status colors become `var(--color-…)` references |
| `src/components/Badges.tsx` | check the tints and ink |
| `src/components/DataTable.tsx` | menu, search field, row stripes, hover |
| `src/components/Drawer.tsx`, `ConfirmDialog.tsx` | surface, scrim, shadow |
| `src/components/Timeline.tsx` | activity icon colors, links, hover |
| `src/pages/Dashboard.tsx` | charts (axes, gridlines, gradient, dots, cursor, tooltips), funnel track, links, checkbox |
| `src/pages/Pipeline.tsx` | cards, drag shadow, "Add deal" hover |
| `src/pages/Contacts.tsx`, `Deals.tsx`, `detail.tsx` | links, status tabs |
| `tests/theme.test.ts`, `tests/colors.test.ts` (new) | see Proof |
| `tests/StageBadge.test.tsx` | it asserts hex values, which become token names |
| `e2e/theme.spec.ts` (new) | see Proof |
| `docs/changes/dark-mode/*.png` (new) | the four screenshots |
| `docs/spec.md`, `docs/STATUS.md` | correct anything that turned out differently, and record the work as done |

`states.tsx` and `forms/Field.tsx` use only token classes (`bg-track`, `bg-raspberry/15`, `.btn-*`), so they should follow without edits.

## Order of work

Each phase ends with `npm run check:quick` passing.

**Phase 1. Baseline.** Before touching any code, take light-mode screenshots of every screen into a temporary folder outside the repo: the five sections, the three detail pages, a drawer, a delete dialog, a row menu, a chart tooltip and an empty state. Use a temporary Playwright spec with the sample data and fixed date.

**Phase 2. Tokens, light only.** Add the tokens with their light values and move every component onto them. Declare them with `@theme static`, so Tailwind keeps the ones only JavaScript refers to. Compare with the baseline: nothing should differ. Add the "no colors outside `styles/`" test.

**Phase 3. Switch and memory.** Add `theme.ts`, the script and stylesheet link in `index.html`, and the switch at the top right, including on the loading and "can't reach the server" screens. Check that a reload in dark mode shows no light frame under `npm run dev`. Add the unit tests for the mode.

**Phase 4. Dark values.** Add the dark block to `index.css`. Then check each screen from the phase 1 list by eye in dark mode, plus loading, error and save-failure messages, date pickers, selects and scrollbars. Add the contrast test.

**Phase 5. Proof.** Write `e2e/theme.spec.ts`. Compare light mode with the baseline once more, ignoring the switch. Save the dashboard and pipeline screenshots in both modes. Run `npm run check`. Update `docs/STATUS.md`.

## Risks

| Risk | How it is handled |
| --- | --- |
| Light mode shifts while colors are moved | Baseline first, a light-only phase, and a second comparison at the end |
| A light flash on reload. Under `npm run dev`, CSS imported from `main.tsx` arrives only after the script runs | The script and a linked stylesheet in `index.html`, with a test that holds the app's script back. Confirm in phase 3 that hot reload of styles still works |
| Tailwind drops tokens that no class uses, so charts and badges lose their color | `@theme static` |
| `var()` in SVG attributes or Recharts props doesn't apply | Check each chart part in phase 4. Fall back to `style` or CSS classes |
| `bg-page` means two things, so fields vanish into the page or panel in dark | The separate `page` and `inset` tokens |
| Midnight text on bright fills turns Sea Mist | The `on-fill` token for the logo, primary button and stage text |
| Black panels, menus and dialogs have faint edges on the dark page | The scrim and light shadows in the spec. Judge by eye in phase 4 |
| `localStorage` is blocked or holds something unexpected | Fall back to light, and the switch still works for the visit |

## Proof

### Unit tests (Vitest)

`tests/theme.test.ts`

- With nothing stored, or an unknown value, the mode is light.
- Setting dark puts `data-theme="dark"` on `<html>` and stores it. Setting light undoes both.
- A stored "dark" is read back.
- If `localStorage` throws, the app starts in light and the switch still changes the mode.
- The switch is named "Dark mode", reports on or off, and works by click, Enter and Space.

`tests/colors.test.ts`, which reads the source files

- No hex, `rgb()`, `white` or `black` color appears in `src/` outside `styles/`.
- Every color token with a light value that should change has a dark one.
- In dark, every pair of text and background (ink, links, sea and marigold text on page, panel and inset, and each stage's text on its fill) reaches 4.5:1. White on Cerulean and Raspberry is listed as the exception (Concern 6).

`tests/StageBadge.test.tsx`: each badge uses its stage's fill and text tokens.

### End-to-end tests (Playwright, `e2e/theme.spec.ts`)

- **Toggle and memory**: the app starts light. The switch turns it dark without a reload. After a reload it is still dark. Switching back and reloading gives light.
- **Every page**: the switch is at the top right of all five sections and the three detail pages, and on the loading and error screens, and the mode carries between them.
- **No flash**: in dark mode, reload with the app's script held back. The page is already `#04232E`.
- **Surfaces follow**: in dark, check the computed colors of the sidebar, a card, a drawer, a delete dialog, a row menu, a chart axis and tooltip, a board column and an error message.
- **Contrast**: on each page in dark mode, every visible text reaches 4.5:1 against what is behind it, apart from the Concern 6 pairs.
- **Light default**: with the device set to prefer dark, the app still starts light.

The existing suites must pass unchanged, apart from the `StageBadge` test.

### Checked by hand

- The light-mode comparison with the baseline (phases 2 and 5). It isn't kept as a test, because screenshots differ between Windows and the CI runner.
- Each screen in dark mode, in a real browser, at 1280px and 1024px.
- `dashboard-light.png`, `dashboard-dark.png`, `pipeline-light.png` and `pipeline-dark.png` saved in this folder.
- `npm run check` passes.
