# Status

The MVP described in `docs/intent.md` and `docs/spec.md` is built, and the automated tests pass. Success criterion 8, a person using every screen in a real browser, is still to do (see "Still to do").

## How to run it

You need Node.js 24 or later and [uv](https://docs.astral.sh/uv/) (it installs Python 3.12 or later when needed).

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
| `npm run seed` | Replaces everything in the database with the sample data. |

Run one suite with `npm test backend`, `npm test frontend` or `npm test end-to-end`.

The sample data uses dates relative to today, so late deals and overdue follow-ups are there every time. `ACCOUNTABLE_DB` sets the database file and `ACCOUNTABLE_TODAY` (a `YYYY-MM-DD` date) fixes the date. The tests use both.

## What is built

- **Backend** (`backend/app`): FastAPI and SQLAlchemy Core over SQLite. Every endpoint in the spec's API table, the stage-change rule, positions, the delete rules with their impact counts, the dashboard figures, and the seed.
- **Frontend** (`frontend/src`): React, Vite, Tailwind with the brand tokens, bundled fonts, TanStack Query and Table, React Hook Form with Zod, `@hello-pangea/dnd`, Recharts.
- **Screens**: Dashboard, Organizations, Contacts (with status tabs), Deals, Pipeline, and a detail page for each record type. Activities are logged, edited and deleted from the contact and deal pages.
- **Tests**: 52 pytest, 78 Vitest and 11 Playwright specs (32 tests), matching the Proof section of `docs/plan.md`.

## Decisions and differences from the plan

- **One line of raw SQL.** `PRAGMA foreign_keys=ON` runs on every new connection (`backend/app/db.py`), as the plan's risk table said. Nothing else uses raw SQL.
- **"Today" comes from the server.** `GET /api/meta` returns today's date and the browser uses it for the late and overdue rules. The spec said the browser's date. On one computer they agree, and this keeps the board, the tables and the dashboard consistent and testable.
- **Wide tables below 1280px.** The deals table needs more than 728px, so at 1024px it scrolls sideways inside its own panel, the same way the pipeline board does. The page itself never scrolls sideways. At 1280px and wider, no table scrolls.
- **Row menus** are drawn on the page, not inside the table panel, so they are never clipped.
- **Concerns 1 to 12** are built as the spec assumed them. The funnel counts value at each stage or later, Lost excluded (Concern 3). A contact's timeline includes activity on deals where they are the main contact (Concern 4). The delete prompt for an organization names its won deals and their value (Concern 5).
- **`docs/intent.md` is unchanged.** The plan said to move the Activity record up under "Four kinds of record" only if you agree. The spec was fixed as planned: R30 and the mockup names.
- **Seed counts.** 12 organizations, 30 contacts (10 leads, 8 qualified, 12 customers, 3 with no organization), 35 deals (8 won, 4 lost, 23 open, 4 late, 2 with a hand-set probability), 60 activities (3 overdue and 5 upcoming follow-ups).
- **The end-to-end tests** run the app on ports 8101 and 5274 with their own database in `e2e/.tmp`, and fix today at 2026-06-15 in both the server and the browser. Each test starts from freshly seeded data. Vite is started with `--bypass-lock` so the tests also run while `npm run dev` is open.

## Mockup comparison

The Dashboard and Pipeline were compared with `docs/mockups/mockup-d-combined.html` at 1440px and the differences fixed: straight revenue line with a larger latest point, follow-up checkboxes and overdue labels, one-row recent activity, white late cards, no dots in column headings, two sidebar icons and small spacing. Below 1280px the sales funnel takes its own row.

Kept on purpose, mostly because the spec overrides the mockup: 10 recent entries, Cerulean links, 12px panel corners, month ranges with years under the charts, and years on dates outside the current year.

## Still to do

- **Criterion 8.** The tests and my own screenshot checks at 1280px and 1024px (saved in `e2e/.tmp/screens` after each `npm test`) are not a substitute for someone using every section and action by hand and comparing the other screens with the look of `docs/mockups/mockup-d-combined.html`.
- **Commit.** The mockup fixes are not committed.
