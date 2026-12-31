# Status

The MVP and dark mode are built and the automated tests pass. `docs/spec.md` describes the product as it stands, and the MVP's intent and plan are in `docs/changes/mvp/`. Success criterion 8 of that intent, a person using every screen in a real browser, is still to do (see "Still to do").

## How to run it

You need Node.js 24 or later and [uv](https://docs.astral.sh/uv/) (it installs Python 3.12 or later when needed). To run the checks you also need [gitleaks](https://github.com/gitleaks/gitleaks) on your PATH (`winget install Gitleaks.Gitleaks` or `brew install gitleaks`).

```
npm install      # once
uv sync          # once
npm run dev
```

Then open http://127.0.0.1:5173. The first start creates `backend/data/accountable.db` and fills it with sample data. Stop with Ctrl+C.

| Command | What it does |
| --- | --- |
| `npm run dev` | Starts the API (port 8000) and the web app (port 5173). A busy port gives a message that names it. Set `ACCOUNTABLE_API_PORT` or `ACCOUNTABLE_WEB_PORT` to use others. |
| `npm test` | Runs the backend, frontend and end-to-end suites in turn, and fails if any test fails. Needs Google Chrome installed. Nothing else needs to be running. |
| `npm run check` | Formatting, lint, types, secrets and all tests with coverage. Fails if any of them fails. |
| `npm run check:quick` | The same without the end-to-end tests. |
| `npm run format` | Fixes the formatting. |
| `npm run seed` | Replaces everything in the database with the sample data. |

`npm install` also installs a git pre-commit hook (lefthook) that formats the staged files and runs lint, types and gitleaks. Claude Code has two hooks of its own: `npm run check:quick` when it finishes a turn, and a block on editing `.env`.

At Deploy, after the review fixes and before the merge, `docs/IMPROVE.md` is followed to improve the harness (AGENTS.md).

Run one suite with `npm test backend`, `npm test frontend` or `npm test end-to-end`.

The sample data uses dates relative to today, so late deals and overdue follow-ups are there every time. `ACCOUNTABLE_DB` sets the database file and `ACCOUNTABLE_TODAY` (a `YYYY-MM-DD` date) fixes the date. The tests use both.

## What is built

- **Backend** (`backend/app`): FastAPI and SQLAlchemy Core over SQLite. Every endpoint in the spec's API table, the stage-change rule, positions, the delete rules with their impact counts, the dashboard figures, and the seed.
- **Frontend** (`frontend/src`): React, Vite, Tailwind with the brand tokens, bundled fonts, TanStack Query and Table, React Hook Form with Zod, `@hello-pangea/dnd`, Recharts.
- **Screens**: Dashboard, Organizations, Contacts (with status tabs), Deals, Pipeline, and a detail page for each record type. Activities are logged from the contact and deal pages, and edited and deleted there and on the organization page.
- **Tests**: 61 pytest, 174 Vitest and 13 Playwright specs (43 tests). They cover the Proof sections of `docs/changes/mvp/plan.md` and `docs/changes/dark-mode/plan.md`, and the review fixes below.

## Dark mode (30 December 2026)

Built to `docs/changes/dark-mode/plan.md` (R70 to R73). Screenshots of the dashboard and pipeline in both modes are in that folder.

- **Light mode against the baseline.** After the colors moved to tokens, 19 screenshots taken before the change matched pixel for pixel. With the switch added, the sticky sidebar changes how Chrome smooths a little text (the row menu) and shades some chart pixels by up to 2 levels in 255. No color or layout differs apart from the switch.
- **Shadows.** Tailwind fixes a shadow token's value when it builds the class, so the tokens are the shadow colors, and each component keeps its shadow's shape.
- **Tints** are written as `rgba()`: Chrome rounds `rgb(... / 0.3)` one level differently.
- **Additions for dark mode** that the plan didn't list: tokens for placeholder text, the chart hover line and the fade on timeline details. The last was needed for faded links to reach 4.5:1.
- **Not checked.** The open date picker, open select list and scrollbars in dark mode: the page sets `color-scheme: dark`, but screenshots don't show these. Look at them by hand.

## Decisions and differences from the plan

- **One line of raw SQL.** `PRAGMA foreign_keys=ON` runs on every new connection (`backend/app/db.py`), as the plan's risk table said. Nothing else uses raw SQL.
- **"Today" comes from the server.** `GET /api/meta` returns today's date and the browser uses it for the late and overdue rules. On one computer this matches the browser's date, and it keeps the board, the tables and the dashboard consistent and testable.
- **Wide tables below 1280px.** The deals table needs more than 728px, so at 1024px it scrolls sideways inside its own panel, the same way the pipeline board does. The page itself never scrolls sideways. At 1280px and wider, no table scrolls.
- **Row menus** are drawn on the page, not inside the table panel, so they are never clipped.
- **Concerns 1 to 12** are built as the spec assumed them. The funnel counts value at each stage or later, Lost excluded (Concern 3). A contact's timeline includes activity on deals where they are the main contact (Concern 4). The delete prompt for an organization names its won deals and their value (Concern 5).
- **The MVP's intent is unchanged.** The plan said to move the Activity record up under "Four kinds of record" only if you agree. The spec was fixed as planned: R30 and the mockup names.
- **Seed counts.** 12 organizations, 30 contacts (10 leads, 8 qualified, 12 customers, 3 with no organization), 35 deals (8 won, 4 lost, 23 open, 4 late, 2 with a hand-set probability), 60 activities (3 overdue and 5 upcoming follow-ups).
- **The end-to-end tests** run the app on ports 8101 and 5274 with their own database in `e2e/.tmp`, and fix today at 2026-06-15 in both the server and the browser. Each test starts from freshly seeded data. Vite is started with `--bypass-lock` so the tests also run while `npm run dev` is open.

## Mockup comparison

The Dashboard and Pipeline were compared with `docs/mockups/mockup-d-combined.html` at 1440px and the differences fixed: straight revenue line with a larger latest point, follow-up checkboxes and overdue labels, one-row recent activity, white late cards, no dots in column headings, two sidebar icons and small spacing. Below 1280px the sales funnel takes its own row.

Kept on purpose, mostly because the spec overrides the mockup: 10 recent entries, Cerulean links, 12px panel corners, month ranges with years under the charts, and years on dates outside the current year.

## Review findings (27 December 2026)

From a review of `mvp` against `main` using `docs/review.md`.

| # | Finding | Status |
| --- | --- | --- |
| 1 | Editing a contact from the table could erase their organization | Fixed: the form waits for the organizations |
| 2 | Moving a contact to another organization broke editing their deals, and the form dropped the main contact | Fixed: the deal keeps its contact; only a new pairing is checked |
| 3 | A deal marked Won kept its expected close date, so it could miss this month's figures | Fixed: Won and Lost set the close date to today, editable |
| 4 | Hand-set probabilities were overwritten | Fixed |
| 5 | "Today" went stale in a tab left open | Fixed: checked each minute and on return to the tab |
| 6 | The sales funnel's small bars were wider than their share (R63) | Fixed: the value moved under the stage name, so bars are exactly their share |
| 7 | The API accepted any `Host` header (DNS rebinding) | Fixed: only `127.0.0.1` and `localhost` are answered |
| 8a | A failed "Mark done" showed no message (R7) | Fixed |
| 8b | Delete stayed enabled when the linked-record counts failed to load (R5) | Fixed |
| 8c | The activity form had no contact or deal field (R50) | Fixed |
| Nit | A relative `ACCOUNTABLE_DB` pointed `seed` and `dev` at different files | Fixed: read from the repo root |
| Nit | `.claude/` and `.mcp.json` were committed against the plan, and `@playwright/mcp` was unpinned | Fixed: the plan now says they are committed; pinned to 0.0.88 |
| Nit | The spec still said "today" comes from the browser (Concern 11) | Fixed |
| Nit | The organization page's timeline had no edit or delete (R51) | Fixed |

## Second review (27 December 2026)

Another review of the working tree against `main` using `docs/review.md`.

| # | Finding | Status |
| --- | --- | --- |
| I1 | Undoing a Won or Lost move on the board lost the deal's expected close date, so it showed as late the next day | Fixed: reopening a deal puts back the date it had before closing (new `reopen_dates` table). Deals closed before this change, and the sample ones, have no saved date and keep their close date |
| I2 | Add deal and Edit deal stayed on "Loading…" if organizations or contacts couldn't be fetched | Fixed: it shows the error and a retry |
| N1 | Some empty lists offered no add action (R6): a contact's deals, an organization's activity, the dashboard's follow-ups and recent activity | Fixed: each now offers to add. An organization with no contacts or deals points to those add buttons first |
| N2 | A new deal switched from Won back to an open stage kept today as its close date | Fixed: the form takes back only the dates it filled in |
| N3 | Sample data seeded on the 1st, 3rd or 9th could include a stage change dated later than now | Fixed |
| N4 | A late card dragged to Won or Lost kept its "Late" badge until the server answered | Fixed |
| N5 | A failed background refresh replaced a screen that had data, and could close an open form | Fixed: the screen and any open form stay, with an "out of date" message |

## Still to do

- **Criterion 8.** The tests and my own screenshot checks at 1280px and 1024px (saved in `e2e/.tmp/screens` after each `npm test`) are not a substitute for someone using every section and action by hand and comparing the other screens with the look of `docs/mockups/mockup-d-combined.html`.
