# Plan: building the Accountable MVP

This plan follows `docs/intent.md` and `docs/spec.md` (R-numbers and Concern numbers refer to the spec). No code has been written. Almost everything is new, because the project has not started.

## Files that change

### Folder layout

The finished layout. `package.json` and `pyproject.toml` sit at the repo root, as `docs/TECH_STACK.md` says. Tests live in a `tests/` folder in each part, as the spec says, not beside the code.

```
accountable/
  package.json  pyproject.toml  uv.lock  .gitignore  .gitattributes
  scripts/                    dev, test and seed launchers (Node)
  backend/
    app/
      main.py  db.py  schemas.py  seed.py
      routes/                 organizations contacts deals activities dashboard meta
      services/               deals deletes stats
    data/                     the SQLite file (git-ignored)
    tests/                    11 pytest files
  frontend/
    package.json  vite.config.ts  tsconfig*.json  index.html
    public/                   favicon.svg
    src/
      api/  components/  forms/  lib/  pages/  styles/
    tests/                    9 Vitest files
  e2e/                        playwright.config.ts  fixtures.ts  11 specs
  docs/                       intent  spec  plan  STATUS  TECH_STACK  mockups/
```

The tables below say what each file does.

### Changed files

| File | Change |
| --- | --- |
| `.gitignore` | Add `node_modules/`, `.venv/`, `backend/data/`, `frontend/dist/`, Playwright reports and test databases, and `.playwright-mcp/`. |
| `docs/STATUS.md` | Replaced after each phase: what's done, how to run the app, how to run the tests. |
| `docs/intent.md` | Move the Activity record up under "Four kinds of record" (Concern 1). Only if you agree. |
| `docs/spec.md` | Fix two small contradictions: R30 says late close dates show in Raspberry, but the look and feel rules say Midnight on a Raspberry tint. The header still says "mockup A and mockup C", and those files are gone. |

`README.md` stays as it is, as `docs/TECH_STACK.md` says.

### New files, by area

**Root**

| File | Purpose |
| --- | --- |
| `package.json` | npm workspace root with `frontend/` as a workspace. Scripts `dev`, `test` and `seed`. |
| `pyproject.toml`, `uv.lock` | Python 3.12 project with FastAPI, SQLAlchemy, pytest. |
| `.gitattributes` | Keep line endings consistent across Windows, Mac and Linux. Git already warns about CRLF on this machine. |
| `scripts/` | Small Node scripts that npm scripts call: start both servers, run all three test suites in order, run the seed. Keeps the commands identical on all three systems. |

**Backend (`backend/`)**

| File | Purpose |
| --- | --- |
| `app/main.py` | FastAPI app, router mounting, listens on `127.0.0.1`. |
| `app/db.py` | Engine, `foreign_keys` switched on per connection, table definitions, create tables on first start. |
| `app/schemas.py` | Request and response models. |
| `app/routes/organizations.py`, `contacts.py`, `deals.py`, `activities.py`, `dashboard.py`, `meta.py` | The endpoints in the spec's API table, plus `delete-impact`. |
| `app/services/deals.py` | Stage probabilities, stage-change rule (R32), move and reorder, late rule. |
| `app/services/deletes.py` | Delete rules and impact counts, in one transaction (R5, Deleting table). |
| `app/services/stats.py` | Every dashboard figure and series, and the pipeline totals. |
| `app/seed.py` | Sample data with dates relative to today, and the reset entry point. |
| `tests/` | pytest files listed under Proof. |

**Frontend (`frontend/`)**

| File | Purpose |
| --- | --- |
| `package.json`, `vite.config.ts`, `tsconfig*.json`, `index.html` | Vite and React setup, `/api` proxy, Vitest config. |
| `src/styles/` | Tailwind theme with the brand tokens, bundled font imports. |
| `src/api/` | Typed fetch client and TanStack Query hooks per record type. |
| `src/components/` | `DataTable`, `Drawer`, `ConfirmDialog`, `Timeline`, `StageBadge`, `StatusBadge`, `LateBadge`, `Money`, `Sidebar`, `PageHeader`, empty and error states. |
| `src/pages/` | Dashboard, Organizations, Contacts, Deals, Pipeline, and the three detail pages. |
| `src/forms/` | Organization, contact, deal and activity forms with their Zod schemas. |
| `src/lib/` | Money and date formatting, the late rule, board totals. |
| `public/favicon.svg` | Stops the browser's missing-favicon console error. |
| `tests/` | Vitest files listed under Proof. |

**End-to-end (`e2e/`)**

| File | Purpose |
| --- | --- |
| `playwright.config.ts` | Uses installed Chrome, starts the app on its own port with a throwaway database. |
| `fixtures.ts` | Fresh database per run, a fixed "today", and a check that fails any test on a console error. |
| `*.spec.ts` | The specs listed under Proof. |

## Order of work

Each phase ends in something that runs, passes its own tests and gets a `docs/STATUS.md` update and a commit. Commits name their files. `AGENTS.md`, `.claude/` (which holds the brand skill, once `docs/BRAND.md`) and `.mcp.json` are project files and are committed.

### Phase 0: Scaffold and commands

- Check Node and Python versions, set up the workspace, `uv`, Vite, Tailwind, Vitest, pytest and Playwright.
- Wire `npm run dev`, `npm test` and `npm run seed` as empty shells that already work on Windows.
- One FastAPI health route and one placeholder page that reads it.
- **Done when:** `npm run dev` shows the page with the health result, and `npm test` runs all three suites (nearly empty) and passes.

### Phase 1: Database and sample data

- Tables, constraints, indexes, foreign keys on.
- The deal service: stage probabilities, the stage-change rule, positions.
- The delete service with impact counts.
- Seed with relative dates, and the `npm run seed` reset.
- **Done when:** pytest covers the rules in R32, R34 and the Deleting table, and a seeded database has the counts the spec asks for.

### Phase 2: API

- Every endpoint in the spec, including `move`, `pipeline`, `delete-impact`, `meta` and `dashboard`.
- Plain-English error messages.
- **Done when:** the API tests pass and the dashboard endpoint matches hand-computed figures on a small known data set.

### Phase 3: Frontend foundation

- Brand tokens, bundled fonts, sidebar shell, routing, API client.
- Shared components: `DataTable` (search, sort, row menu), `Drawer`, `ConfirmDialog`, `Money`, badges, `Timeline`, empty and error states.
- **Done when:** the shell matches `mockup-d-combined.html` in a real browser, and the component tests pass.

### Phase 4: Organizations, Contacts, Deals

- The three tables with search, sort, add, edit, delete and confirmation counts. The contact status filter.
- Detail pages with linked records.
- Activities: log from a contact or deal, edit, delete, follow-up and done, timelines newest first.
- **Done when:** every action in success criteria 2, 3 and 5 works in the browser except the board and the dashboard.

### Phase 5: Pipeline

- Board with six columns, drag across and within columns, position saved, optimistic totals with rollback, "Add deal" per column, keyboard moves.
- **Done when:** success criterion 4 passes by hand and in the end-to-end spec.

### Phase 6: Dashboard

- KPI cards, revenue line chart, won and lost bars, funnel, follow-ups with done checkboxes, recent activity.
- **Done when:** the figures match the data and change after a deal is won or a follow-up is added (criteria 6 and 7).

### Phase 7: End-to-end, polish, walkthrough

- Finish the end-to-end specs, fix what they find, check layouts at 1280px and 1024px, check every screen against the brand and the mockup by eye.
- Update `docs/STATUS.md` with the final run and test instructions.
- **Done when:** `npm test` passes from a clean checkout, and someone has used every section and action in a real browser with no console errors (criterion 8).

## Risks

| Risk | What could go wrong | What I'll do |
| --- | --- | --- |
| **One command on three systems** | `npm run dev` has to start Python and Node together. Paths, shells, ports and `uv` behave differently on Windows, Mac and Linux. | Do it in phase 0 and test on this Windows machine. Use Node scripts, not shell syntax. Pick fixed ports and say so in `STATUS.md`. A busy port gives a clear message. |
| **No raw SQL, but SQLite needs one line of it** | Foreign keys in SQLite are off until a `PRAGMA` runs on each connection. `TECH_STACK.md` says SQLAlchemy Core with no raw SQL. | Use the one `PRAGMA` through a connection event, and test that it's on. It's the single exception, so I'll flag it in `STATUS.md`. If you'd rather not allow it, the service layer has to do all the cascading itself. |
| **Drag and drop** | The library may not support the React version Vite installs. Dropping in the right place, saving it, and rolling back on failure are easy to get subtly wrong. Playwright dragging can be flaky with this library. | Check the library against the React version first, and pin React if needed. Test the move rules in the backend, where they're quick and exact. Drive the end-to-end drags with mouse steps and also test the keyboard route. |
| **Totals computed twice** | The board updates totals before the server answers, so the browser does its own sums. They could disagree with the server's. | One small function for board totals, tested, and an end-to-end check that compares the board's figures with `/deals/pipeline` after a refresh. |
| **"Today" in tests** | Late deals, overdue follow-ups and "this month" all depend on the date. Tests that pass today can fail tomorrow. | The backend reads today from one place, with an override for tests. Sample data uses dates relative to that day. |
| **Dashboard figures wrong in quiet ways** | Month boundaries, deals without a close date in range, won deals deleted with an organization (Concern 5). | One stats service, tested against a small data set worked out by hand. Spec rule R66 (won in the month of its close date) is the reference. |
| **Open decisions in the spec** | Concerns 1 to 5 are assumptions. If you disagree with one, the data model or a screen changes. | Decide them before phase 1. The funnel definition (Concern 3) and the contact timeline (Concern 4) are the two that would change code most. |
| **Console errors fail every test** | The end-to-end tests fail on any console message. Missing favicon, React warnings and failed font loads all count. | Favicon in phase 0. The check is on from the first end-to-end test, so problems show up as they appear. |
| **Brand contrast and fonts** | White on Raspberry and Cerulean is below 4.5:1 for small text (Concern 6). Fonts must load offline. | Follow the spec's rules for text sizes. Fonts come from npm packages, and an end-to-end check runs with the network blocked. |
| **Size of the job** | Seven phases of work and about 30 test files. Late phases are tempting to rush. | Each phase is usable on its own. The "not in the MVP" list in the intent is the reference when something looks like a good addition. |
| **Messy working tree** | Uncommitted files from earlier, plus `.playwright-mcp/` from the mockup screenshots, could be committed by accident. | Stage files by name. Add `.playwright-mcp/` to `.gitignore` in phase 0. |

## Proof

The spec says what is tested. This section lists the tests, and which requirements and success criteria each one backs. Every test must pass for `npm test` to pass.

### Backend unit tests (pytest, `backend/tests/`)

| File | Tests | Covers |
| --- | --- | --- |
| `test_db.py` | Foreign keys are on. An activity with neither contact nor deal is refused. Data survives closing and reopening the database. | R2, R3 |
| `test_meta.py` | Stages, probabilities, statuses and activity types come back as specified. | R32 |
| `test_deals_service.py` | Stage change sets the stage's probability and writes a `stage_change` activity with the right text. A hand-set probability stays until the stage changes. Won and Lost probabilities are 100 and 0. Late rule: open and past due is late; won, lost or future is not. | R32, R34 |
| `test_deals_move.py` | Move across columns. Move up and down within a column. Drop at the top, middle and bottom. Positions stay whole numbers and in order. Moving to Won or Lost writes the entry. | R41 |
| `test_deals_api.py` | Create, read, update, delete. A new deal goes to the bottom of its stage. Organization is required. Contact must be optional. The pipeline endpoint returns column and board totals, with expected revenue for open stages only. | R30 to R34, R42, R43 |
| `test_organizations_api.py` | CRUD. List counts (contacts, open deals, open value). Detail includes contacts and deals. Name is required. | R10 to R12 |
| `test_contacts_api.py` | CRUD. Organization is optional. Status filter. Detail includes organization and deals. | R20 to R23 |
| `test_activities_api.py` | Create on a contact, on a deal. Filters by contact, deal and organization. Edit, mark done. A stage-change entry can't be edited. Follow-up date handling. | R50 to R53 |
| `test_delete_impact.py` | Each row of the Deleting table: the counts and what is deleted, kept or unlinked. Includes the won-deals note from Concern 5. Everything happens in one transaction, so a failure leaves nothing half-deleted. | R5, Deleting |
| `test_dashboard.py` | On a small known data set: revenue and deals won per month, this month against last, open value, expected revenue, funnel values and counts, overdue and upcoming follow-ups, done follow-ups excluded, latest 10 activities. | R60 to R66 |
| `test_seed.py` | Counts and spread match the spec. Dates are relative to the day. Late deals and overdue follow-ups exist. Reset replaces edited data. | R2, Sample data |

### Frontend unit tests (Vitest, `frontend/tests/`)

| File | Tests | Covers |
| --- | --- | --- |
| `money.test.ts` | `US$12,500`, decimals under `US$1,000`, compact chart labels, negative differences, zero. | Concern 12 |
| `dates.test.ts` | Late and overdue against a given today. Date display. Month labels for the 12-month charts. | R34, R64 |
| `boardTotals.test.ts` | Totals and expected revenue after a move across columns, within a column, into Won and Lost. Closed columns have no expected revenue. | R42 |
| `DataTable.test.tsx` | Search matches the right columns. Click-to-sort toggles ascending and descending. Empty state shows the add action. | R6, R10, R20, R30 |
| `forms.test.ts` | Required fields. Probability filled from stage and still editable. Contact choices limited to the organization. Errors keep what was typed. | R7, R22, R31 |
| `ConfirmDialog.test.tsx` | Names the record and shows each count. Cancel does nothing. Confirm calls delete once. | R5 |
| `Timeline.test.tsx` | Newest first. Follow-up and done controls. No edit on a stage-change entry. | R51, R52 |
| `StageBadge.test.tsx` | Every stage has the colors from the spec, including the Won text color. | Look and feel |
| `api.test.ts` | Error messages from the API show up. Failed move triggers rollback. | R7, R42 |

### End-to-end tests (Playwright, `e2e/`)

Run in the installed Chrome against a throwaway database. Every test fails on any console error.

| Spec | What it does | Covers |
| --- | --- | --- |
| `start.spec.ts` | Open the app. It lands on the dashboard. Every section has sample data. No console errors on any screen. Fonts load with the network blocked. | Criterion 1, R1, R4 |
| `organizations.spec.ts` | Add, search, sort, edit, delete. Detail page shows contacts and deals. Change is still there after a reload. | Criteria 2, 3 |
| `contacts.spec.ts` | Add a lead, a qualified contact and a customer, one with no organization. Search, sort, edit, delete. Filter by each status. Detail page shows the organization and timeline. | Criteria 2, 3 |
| `deals.spec.ts` | Add, search, sort, edit, delete. Probability follows the stage. A past-due open deal shows "Late" in the table. | Criteria 2, 4 |
| `deleting.spec.ts` | Every delete asks first and shows the counts from the Deleting table. Cancel keeps everything. Confirm removes the right records and leaves the right ones. | Criterion 2, R5 |
| `pipeline.spec.ts` | Drag a card to another column. Stage and probability change in the deals table. Drag within a column, reload, order stays. Totals change as the card moves. Add a deal in a column and it starts at that stage. Late card stands out. Keyboard move works. A failed save puts the card back and shows a message. | Criterion 4 |
| `activities.spec.ts` | Log a note, call and email on a contact and on a deal. Edit and delete them. A follow-up appears in the timeline. A stage change adds an entry. Newest first. | Criterion 5 |
| `dashboard.spec.ts` | Compare each figure and chart value with the API. Mark a deal won and see the figures change. Add a follow-up and see it listed. Mark it done and it goes. | Criteria 5, 6 |
| `persistence.spec.ts` | Make changes, restart the app on the same database, check every change is still there. | Criterion 2, R3 |
| `reset.spec.ts` | Change and delete data, run `npm run seed`, check the sample data is back. | Criterion 2, R2 |
| `layout.spec.ts` | Each screen at 1280px and 1024px: no horizontal scroll except the pipeline below 1280px, nothing clipped. Screenshots saved for the walkthrough. | R4, criterion 7 |

### By eye

Automated tests can't judge whether a screen looks sharp. After they pass, someone uses the app end to end in a real browser, section by section, and compares each screen with `docs/mockups/mockup-d-combined.html` and the brand. Anything off is fixed and the check repeated. This is success criterion 8, and the MVP isn't called done until it's finished.
