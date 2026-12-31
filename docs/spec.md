# Spec: Accountable

This spec describes the whole product as it stands today: what it does and how it is built. A change that alters either updates this file. The stack is set out in `docs/TECH_STACK.md`.

## Problem

A small business keeps track of its customers and sales in spreadsheets, inboxes and people's heads. Nobody can see at a glance which companies it deals with, who its contacts are, what's in the sales pipeline, what happened last with a customer or what needs doing next.

## The product

Accountable is a business management system: a sales CRM that will grow into a full Business OS, including ERP. Today it is a sales CRM for one person, running on their own computer: a private Salesforce that does the everyday CRM essentials well. It should feel sharp, modern and professional, and be a pleasure to use.

It serves one salesperson who uses it every day, with a book of business of up to a few hundred records. Tables have no pagination. No other systems are involved.

It has five sections:

- **Dashboard**, the landing page: how sales are going at a glance.
- **Organizations**: the companies the business works with.
- **Contacts**: the people it deals with, including leads and customers.
- **Deals**: the potential sales.
- **Pipeline**: the deals as cards on a board, one column per stage.

There are four kinds of record:

- **Organization**: a company. Name, website, industry and notes. It has many contacts and many deals.
- **Contact**: a person. Name, email, phone, job title, organization (optional, so a freelancer or a lead with no company yet is fine) and status (lead, qualified or customer). A lead is a contact with the lead status, so there's no separate list of leads.
- **Deal**: a potential sale. Name, organization (required), main contact (optional), stage (New, Qualified, Proposal, Negotiation, Won or Lost), value in US dollars, probability of close, and expected or actual close date. The usual probabilities are New 10%, Qualified 25%, Proposal 50%, Negotiation 75%, Won 100% and Lost 0%.
- **Activity**: something that happened, or needs to happen, with a contact or a deal. A note, call, email or stage change, with a description, when it happened, and optionally a follow-up date and whether that is done.

It does not have: sign-in, user accounts or several users; a phone layout; following the device's own dark mode setting; AI features; email, calendar or phone integrations; currencies other than US dollars; reports beyond the dashboard; tags or custom fields; a way to change the pipeline stages; importing or exporting data.

## Judgement calls

Choices that aren't obvious, with their reasons. Code and tests refer to them by number, so the numbers stay as they are (there is no Concern 1).

**Concern 2. Stage changes are a fourth activity type.** Users log notes, calls and emails. Only the app creates `stage_change` entries, such as "Moved from Proposal to Negotiation". Nobody edits them. They can be deleted, like any activity.

**Concern 3. The funnel is worked out from current stages.** The app keeps only each deal's current stage, not where it has been. For each stage from New to Won, the funnel shows the total value of deals now at that stage or a later one. Lost deals are left out, because we don't know how far they got.

**Concern 4. Contact timelines include deal activity.** An activity belongs to a contact, a deal, or both. A contact's timeline shows activities linked to the contact, plus activities on deals where they're the main contact. Logging from a deal page links the activity to the deal. Deleting a contact deletes only the activities linked to that contact.

**Concern 5. Deleting an organization can change past results.** Its deals go with it, so won revenue in earlier months drops. The delete prompt names the won deals and their value.

**Concern 6. Some brand colors have weak contrast.** White on Raspberry (about 3.7:1) and white on Cerulean (about 4:1) are under the 4.5:1 that small text needs. They're used for badges and buttons in bold, and smaller text on Raspberry tints is Midnight. Sea Green and Marigold are too bright for text on white, so they appear as fills with Midnight text, or as darker shades for text (Sea Green `#04806A`, Marigold `#8A5F00`). In dark mode Sea Green and Marigold are light enough to be text as they are, and Cerulean text is lightened to `#3FB0D6`, because `#118AB2` is only about 4.1:1 on the dark page. White on solid Raspberry and Cerulean is the same in both modes.

**Concern 7. Six stages, five brand colors.** The first four stages take the first four brand colors in order, Won gets Midnight and Lost gets Sea Mist. Raspberry is kept for "late" and destructive actions so it keeps its meaning. Midnight barely shows on black, so in dark mode Won is Sea Mist and Lost a dimmer grey-teal.

**Concern 8. Fonts are bundled.** The brand fonts come from `@fontsource` packages, not Google Fonts, so the app works offline.

**Concern 9. Sample data moves with the calendar.** Its dates are written as offsets from the day of seeding, so some deals are always late and some follow-ups due.

**Concern 10. Won and Lost are closed.** Won is 100% and Lost is 0%. They're left out of the open pipeline totals. Their columns show a value but no expected revenue.

**Concern 11. Dates and time zones.** Close dates and follow-up dates are plain dates. Today is the server's local date (`GET /api/meta`), which the browser checks every minute and on return to the tab. When the day changes, everything is fetched again. Activity times are stored in UTC and shown in local time.

**Concern 12. Money is stored in whole cents** and always shows its currency: `US$12,500`, with no decimals from `US$1,000` up, two below it, and `US$0` for nothing. Chart axes use short labels such as `US$12.5k`, and tooltips show the full figure.

**Concern 13. The mode belongs to the browser.** The choice between light and dark is kept in the browser's `localStorage`, not on the server, so R3 does not apply to it. Another browser starts in light mode, as does one that can't store the choice. The device's own setting is ignored.

## Requirements

Numbered so code, tests and the status file can refer to them.

### General

- R1. One command, `npm run dev`, starts the API and the web app. It works on Mac, Linux and Windows and needs no internet. If a port is busy, a message names it.
- R2. The first start creates the SQLite database and fills it with sample data. `npm run seed` resets it to the sample data. Tests use their own database.
- R3. Every change is saved on the server straight away and is there after a refresh or restart.
- R4. Light mode by default, with a dark mode (R70 to R73). Laptop and desktop widths (1280px and up is the target, 1024px must work). No sign-in.
- R5. Every delete opens a confirmation that names the record and counts what else goes with it (see Deleting). Until the counts have loaded, and if they can't be loaded, Delete is disabled.
- R6. Empty states: an empty table or list says what's missing, and the add action is on it or beside it. A search with no results says there are no matches.
- R7. Failed saves show a message and keep the form open with what was typed. A failed "Mark done" shows a message.
- R8. If the data can't be loaded, the screen shows an error with a retry. If a later refresh fails, the screen and any open form stay, with a message that they may be out of date.
- R9. Text is trimmed, and an empty optional field is stored as nothing. Names and activity descriptions are required. The forms check that an email looks like one.

### Organizations

- R10. Table columns: name, industry, website, contacts (count), open deals (count), open value. Search covers name, industry and website.
- R11. Add and edit in a side panel: name (required), website, industry, notes.
- R12. The detail page shows the fields, its contacts, its deals, and a timeline of activity across them. It has buttons to add a contact and a deal for this organization. It has a button to log an activity once there is a contact or a deal, and a new activity offers only this organization's contacts and deals.

### Contacts

- R20. Table columns: name, organization, job title, email, phone, status. Search covers name, email, phone, job title and organization name.
- R21. A status filter (All, Lead, Qualified, Customer) sits above the table, with counts.
- R22. Add and edit: name (required), email, phone, job title, organization (optional), status (default Lead).
- R23. The detail page shows the fields, the organization (linked), their deals, and the timeline. It has buttons to log an activity and to add a deal with this contact and their organization filled in.

### Deals

- R30. Table columns: name, organization, main contact, stage, value, probability, expected value, close date. Search covers name, organization and contact. Late deals show the close date in bold with a "Late" badge.
- R31. Add and edit: name and organization (required), main contact (optional), stage (default New), value (zero if left empty, never negative), probability (a whole number from 0 to 100, filled from the stage, editable), close date. The contacts on offer are the organization's, or those with no organization if it has none. A deal's saved contact stays on offer if they later change organization. A new deal started from a contact with no organization can keep them for any organization. A contact who works at a different organization can't be newly paired with a deal.
- R32. Changing the stage, in the form or on the board, sets the probability to the new stage's usual figure and writes a `stage_change` activity. Editing the probability alone leaves it as typed until the stage changes. A probability sent along with a new stage is kept.
- R33. The detail page shows the fields, the organization and contact (linked), the timeline, and a button to log an activity.
- R34. A deal is late if it's open (not Won or Lost) and its close date is before today.
- R35. Choosing a stage in the form fills the probability, and choosing Won or Lost fills the close date with today. Going back to the deal's saved stage puts its saved figures back. A close date the user typed is not undone.

### Pipeline

- R40. One column per stage, in order, with the deals as cards (name, organization, value, probability, close date, late badge).
- R41. Dragging a card to another column changes its stage (R32 applies). A card can be dropped at any position, in its own column or another, and the position is saved.
- R42. Each column header shows the deal count, total value and, for open stages, expected revenue. Above the board, the page shows the open value, expected revenue and open deal count, and a bar split by stage showing each stage's share of the total value of all deals. All of these update at once on a drop, before the server replies. If the save fails, the card goes back and a message says so.
- R43. Every column, Won and Lost included, ends with an "Add deal" button that opens the deal form with that stage chosen. New cards go to the bottom of the column, as does a deal whose stage is changed in the form. A page-level "Add deal" button sits beside the totals and opens the form at New.
- R44. Clicking a card, or pressing Enter on it, opens the deal. The board works by mouse and by keyboard.

### Activities

- R50. Users log notes, calls and emails: type, description, date and time (default now), contact and/or deal (at least one), optional follow-up date. When editing, a done flag.
- R51. Edit and delete from the timeline on contact, deal and organization pages. Stage-change entries can be deleted but not edited.
- R52. Timelines list newest first. Entries with a follow-up show the date, marked "Overdue" if it has passed, and a done checkbox that can be ticked and unticked.
- R53. Marking a follow-up done takes it off the dashboard at once.

### Dashboard

- R60. Four white cards: revenue won this month (with the difference from last month), deals won this month (with the difference from last month), open pipeline value (with the open deal count), and expected revenue (each open deal's value times its probability).
- R61. Line chart: revenue won per month for the last 12 months, this month included.
- R62. Bar chart: deals won and deals lost per month for the same months.
- R63. Sales funnel (Concern 3) as horizontal bars, one per stage from New to Won, in the stage colors, each showing its value and deal count. A bar's length is its value as a share of the New bar.
- R64. Follow-ups not yet done: overdue first (marked in Raspberry), then those due within 14 days, each linked to its contact or deal, with a done checkbox. When there are none, an "Add follow-up" button opens the activity form.
- R65. Recent activity: the latest 10 entries, including stage changes, each linked to its deal or contact.
- R66. A deal counts as won or lost in the month of its close date. Moving a deal to Won or Lost sets the close date to today, unless another date is entered with the change. Figures match the data and update after any change, with no refresh.
- R67. Reopening a Won or Lost deal puts back the close date it had before it was closed, unless another date is entered with the change. A deal with no saved date keeps its close date. That is so for a deal created already Won or Lost, and for the sample deals.

### Dark mode

- R70. Every page has a "Dark mode" switch at the top right, above the date. It changes the mode at once, without a reload, and works by mouse and by keyboard.
- R71. The app starts in light mode and remembers the choice (Concern 13). A reload in dark mode shows no flash of light.
- R72. Everything follows the mode: pages, the sidebar, tables, cards, drawers, dialogs, menus, forms and their controls (date pickers and scrollbars included), charts and their tooltips, badges, messages, empty states, errors and loading skeletons.
- R73. Text in dark mode has a contrast of at least 4.5:1, with the same exception as light mode (Concern 6). Light mode looks as it would without dark mode, apart from the switch.

### Deleting

| Delete | Also deleted | Kept, changed |
| --- | --- | --- |
| Organization | its deals, and those deals' activities | its contacts, which lose their organization |
| Contact | activities linked to it | deals where it was main contact, which lose that contact |
| Deal | its activities | organization and contacts |
| Activity | nothing | nothing |

The confirmation counts each row of this table that applies, such as "This also deletes 3 deals and 12 activities. 4 contacts stay, with no organization." Deleting from a detail page returns to the list.

## Design

### Architecture

```
accountable/
  package.json          npm workspace root: dev, test, check, format, seed
  eslint.config.js      lint rules for the frontend
  pyproject.toml        uv project (backend)
  uv.lock
  scripts/              dev, test, check and seed launchers (Node)
  backend/
    app/
      main.py           FastAPI app, host check, error messages, router mounting
      clock.py          today and now, in one place
      db.py             SQLAlchemy Core engine and tables
      schemas.py        Pydantic request models
      seed.py           sample data and reset
      routes/           organizations contacts deals activities dashboard meta
      services/         deals (stage and position rules), deletes, activities, stats (dashboard)
    data/               the SQLite file (git-ignored)
    tests/              pytest
  frontend/
    src/
      api/              typed fetch client, TanStack Query hooks, optimistic move
      components/       DataTable, Drawer, ConfirmDialog, Timeline, badges, Money
      forms/            the four forms and their Zod schemas
      lib/              money, dates, stages, board totals, delete wording, light or dark mode
      pages/            Dashboard, Organizations, Contacts, Deals, Pipeline, detail pages
      styles/           brand tokens for both modes
    tests/              Vitest
  e2e/                  Playwright Test
```

The frontend talks to the backend only through the JSON API under `/api`. The Vite dev server proxies `/api` to the backend. Both listen on `127.0.0.1` only. There is no sign-in, so the API answers only requests addressed to `127.0.0.1` or `localhost`, which stops a web page that points its own name at this computer.

Settings come from environment variables:

| Variable | Sets |
| --- | --- |
| `ACCOUNTABLE_DB` | the database file, read from the repo root if relative. Default `backend/data/accountable.db` |
| `ACCOUNTABLE_TODAY` | a fixed date (`YYYY-MM-DD`) to use as today, for tests |
| `ACCOUNTABLE_API_PORT` | the API port. Default 8000 |
| `ACCOUNTABLE_WEB_PORT` | the web app port. Default 5173 |

### Libraries

| Need | Choice |
| --- | --- |
| Routing | React Router |
| Server data, caching, optimistic updates | TanStack Query |
| Tables (sort, filter) | TanStack Table |
| Drag and drop | `@hello-pangea/dnd` |
| Charts | Recharts |
| Forms and validation | React Hook Form with Zod |
| Styling | Tailwind CSS, with brand colors as theme tokens |
| Fonts | `@fontsource/instrument-sans`, `@fontsource/instrument-serif`, `@fontsource/jetbrains-mono` |
| Icons | Lucide |
| Backend validation | Pydantic |

### Data model

All ids are integers. Timestamps are UTC. Dates are `YYYY-MM-DD`.

| Table | Columns |
| --- | --- |
| `organizations` | id, name (not null), website, industry, notes, created_at, updated_at |
| `contacts` | id, name (not null), email, phone, job_title, organization_id (null, foreign key), status (`lead`, `qualified`, `customer`), created_at, updated_at |
| `deals` | id, name (not null), organization_id (not null), contact_id (null), stage, value_cents, probability (0 to 100), close_date (null), position, created_at, updated_at |
| `reopen_dates` | deal_id (foreign key, deleted with the deal), close_date (null): the date a closed deal had before closing |
| `activities` | id, type (`note`, `call`, `email`, `stage_change`), description, occurred_at, contact_id (null), deal_id (null), follow_up_date (null), done (boolean), created_at, updated_at |

Rules:

- Foreign keys are enforced (`PRAGMA foreign_keys=ON` on each connection, the only raw SQL). Each request runs in one transaction. The service layer applies the delete rules.
- `activities` needs at least one of `contact_id` and `deal_id`. A check constraint enforces it.
- `position` orders deals within a stage. Positions are whole numbers, and a move rewrites the positions in that column.
- Tables are created at start-up if missing.
- The usual stage probabilities are held in `services/deals.py` and served by `GET /api/meta`, so the form and the API can't drift.

### API

JSON over HTTP under `/api`. Errors have a plain-English `detail`: 404 for a record that no longer exists, 409 for editing a stage change, 422 for input that breaks a rule.

| Method and path | Purpose |
| --- | --- |
| `GET /health` | says the API is up |
| `GET /meta` | stages with their usual probabilities, contact statuses, activity types, today |
| `GET/POST /organizations` | list (with contact count, open deal count, open value) and create |
| `GET/PATCH/DELETE /organizations/{id}` | read (with contacts, deals), update, delete |
| `GET/POST /contacts` | list (optional `status`) and create |
| `GET/PATCH/DELETE /contacts/{id}` | read (with organization, deals), update, delete |
| `GET/POST /deals` | list and create (new deals go to the bottom of their stage) |
| `GET/PATCH/DELETE /deals/{id}` | read, update (a changed stage applies R32), delete |
| `POST /deals/{id}/move` | body `{stage, index}`: set stage and place at that index in the column, return the deals in the affected columns |
| `GET /deals/pipeline` | deals grouped by stage in position order, with column and board totals |
| `GET /{kind}/{id}/delete-impact` | the counts for the confirmation, for `organizations`, `contacts`, `deals` |
| `GET/POST /activities` | list (filter by `contact_id`, `deal_id`, `organization_id`) and create |
| `PATCH/DELETE /activities/{id}` | update (including `done`), delete |
| `GET /dashboard` | every figure and series on the dashboard in one response |

Searching and sorting happen in the browser. The list endpoints return everything. Stage and probability rules sit in the backend, so the API and the board give the same answer.

### Frontend

- **Shell**: a left sidebar, 232px wide and the color of a panel, with the Accountable name, and the five sections, each with an icon. The current section has a light Sea Green background and bold text. The content area is on the page background, with the "Dark mode" switch in its top margin at the right. The switch is there while the app loads and when it can't reach the server, too. An unknown address goes to the dashboard.
- **Tables**: one `DataTable` component gives search (every word typed must match), click-to-sort headings with an arrow, and a row menu with Edit and Delete. Tables start sorted by name. Clicking a row opens the record. A button above the table adds one.
- **Forms**: open in a right-hand drawer, so the page stays visible. Escape, the close button, Cancel or a click outside closes it. Fields are checked on leaving them and again on save.
- **Detail pages**: a summary panel on the left, linked records and the timeline on the right.
- **Timeline**: one component for contact, deal and organization pages and for recent activity. Each entry has a type icon, text and time.
- **Pipeline**: on a drop the board updates first, then sends `/move`, then fetches again. If the call fails, it restores the old order and shows an error.
- **Money and numbers**: a `Money` component formats US dollars. Figures and dates use JetBrains Mono. Dates read like "9 Dec", with the year when it isn't the current one.
- **Loading**: skeletons while loading.

### Look and feel

The brand skill (`.claude/skills/brand`) takes priority over any general design guidance. The layout follows the mockup `docs/mockups/mockup-d-combined.html` (screenshots beside it). The mockup's sample figures and wording are placeholders, and where it differs from this spec, this spec rules.

- **Fonts**: Instrument Sans for headings and body. Instrument Serif only for one short accent line, the dashboard greeting. JetBrains Mono for figures, dates and the stage probability.
- **Color tokens**: every color is a token in `styles/`, with a light and a dark value. Components and charts use the tokens and never their own color values or per-mode overrides. Dark mode swaps the values.
- **Surfaces**: page `#F0F4F5`, panels and cards white (dark values are under Dark mode below), rounded (12px panels, 8px to 10px cards and inputs), no outlines, a soft shadow on cards being dragged. No one-sided borders and no hairline at the top of the page.
- **Ink**: Midnight `#073B4C` for text and icons.
- **Actions**: the primary button is Sea Green with Midnight text. Destructive confirm buttons are Raspberry with white bold text. Links and focus rings are Cerulean.
- **Stage colors**: New Sea Green, Qualified Marigold, Proposal Coral, Negotiation Cerulean, Won Midnight, Lost Sea Mist. Won and Negotiation take white text. The same colors are used on badges, board columns and funnel bars.
- **Contact status colors**: Lead Marigold, Qualified Cerulean, Customer Sea Green. Badges use a light tint of the color with Midnight text.
- **Charts**: won is Sea Green and lost is Coral. Gridlines are light grey and thin. No gradients, except a faint fill under the line chart.
- **Late and overdue**: Midnight text on a light Raspberry tint, with the word "Late" or "Overdue", so color isn't the only signal. Badges also have a Raspberry dot, and overdue follow-ups on the dashboard a Raspberry-tinted checkbox.
- **Board columns**: each column is tinted with its stage color (12 to 22% strength, Lost 55%). Cards are white. A card being dragged lifts with a shadow and a slight tilt. The bar above the board uses the solid stage colors.
- **Dark mode**: follows the brand skill. Anything not listed here is the same as in light mode.

| Use | Light | Dark |
| --- | --- | --- |
| Page | `#F0F4F5` | `#04232E` |
| Panels, cards, sidebar, drawers, dialogs, menus, tooltips | white | black `#000000` |
| Fields, secondary buttons, hover, skeletons, funnel track, table stripes | the light values in use today | shades of `#0B3444` |
| Ink (text and icons) | Midnight `#073B4C` | Sea Mist `#CDD8DB` |
| Links and focus rings | Cerulean `#118AB2` | `#3FB0D6` |
| Sea Green and Marigold text | `#04806A`, `#8A5F00` | `#06D6A0`, `#FFC145` |
| Won stage, with its text | Midnight, white | Sea Mist, Midnight |
| Lost stage, with its text | Sea Mist, Midnight | `#5B737B`, white |
| Gridlines | `#E3EAEC` | `#17333D` |

  Text on a solid Sea Green, Marigold or Coral fill stays Midnight in both modes. Text on a tint (status badges, late badges, messages, column headers) is the mode's ink. Board column, badge and activity icon tints are the mode's stage, status and activity colors laid over black. The bar chart's hover fill is a faint Sea Mist. Behind a drawer or dialog the page is veiled in Midnight. A dark shadow can't be seen on black, so dialogs, drawers, menus, tooltips and a dragged card cast a faint Sea Mist one. To stay readable on black, placeholder text and the faded details under timeline entries are a little stronger than in light mode. The charts' hover line takes the gridline color.
- **Wording**: plain business English and short labels, such as "Add deal", "Log activity", "Mark done". No exclamation marks. The empty state for deals reads "No deals yet. Add one to start your pipeline."

### Screens

**Dashboard.** The page title with a greeting and one-line summary in Instrument Serif ("Good morning. Sales this month are ahead of November."), and the date at the right. Below, the four cards in a row. Under them, two panels side by side: revenue won per month (the wider one) and deals won against lost per month. The last row has the sales funnel, follow-ups and recent activity: three equal panels, or below 1280px the funnel on its own row.

**Organizations, Contacts, Deals.** Page title and date, search box, add button (and the status tabs on Contacts), then the table panel. Below 1280px a wide table scrolls sideways inside its panel.

**Pipeline.** The page title and date. Under them, a row with the open value, expected revenue and open deal count in large type, and the "Add deal" button at the right. Below that, the bar split by stage, then the six tinted columns. At 1280px and up they fit without scrolling. Below that the board scrolls sideways.

**Detail pages.** Breadcrumb back to the list, the record's name, Edit and Delete buttons, then the panels.

### Sample data

Written by `seed.py`, using dates relative to today (Concern 9). Names and companies are made up.

- 12 organizations across several industries.
- 30 contacts: 10 leads, 8 qualified, 12 customers. 3 have no organization.
- 35 deals across all six stages: 8 won and 4 lost over the past 6 months, and 23 open with close dates up to about 3 months ahead, of which 4 are late. 2 have a probability set by hand.
- 60 activities of every type, with stage changes, 5 follow-ups due in the next 14 days, 3 overdue and some done.

### Testing

`npm test` runs all three suites and fails if any test fails. The pytest and Vitest suites also fail below 80% coverage: of lines and branches together for the backend, and of lines, statements, functions and branches each for the frontend.

`npm run check` runs every check, and fails if any one fails:

- Prettier and ESLint on `frontend/`, with the recommended JavaScript, TypeScript, React Hooks and accessibility rules.
- `ruff format` and `ruff check` on `backend/`.
- A cyclomatic complexity of at most 15 per function (ESLint `complexity`, ruff `C901`).
- `tsc` on the frontend and `ty` on the backend.
- gitleaks on the git history and on the working tree. The working tree scan skips the git-ignored `.env` and `.venv`.
- `npm test`.

`npm run check:quick` is the same without the end-to-end tests. `npm run format` fixes formatting. gitleaks is installed separately; everything else comes with `npm install` and `uv sync`. `tsc` is TypeScript 7. ESLint uses TypeScript 6 alongside it, because typescript-eslint doesn't support 7 yet.

On every push to any branch, GitHub Actions (`.github/workflows/ci.yml`) scans the git history with gitleaks first, then runs `npm run check`, using the runner's Google Chrome. A failed run keeps the Playwright report, if the tests got that far.

Hooks run some of this automatically:

- **Git pre-commit** (lefthook, `lefthook.yml`, installed by `npm install`): formats the staged files, then runs lint, types and gitleaks on the staged changes. No tests.
- **Claude Code, end of a turn** (`.claude/settings.json`, `.claude/hooks/`): runs `npm run check:quick` and sends a failure back to the agent once.
- **Claude Code, before a tool runs**: blocks edits to `.env`, and any shell command that names it.

The suites:

- **pytest** (`backend/tests/`): stage and probability rules, moves, every delete rule and its counts, activity rules, dashboard figures against known data, the sample data.
- **Vitest** (`frontend/tests/`): money and date formatting, the late rule, board totals after a move, table sort and search, pages, forms and dialogs.
- **Playwright** (`e2e/`, installed Chrome): each section and action, and the dark mode switch with its memory across a reload, end to end against a throwaway database with a fixed date. Each test fails on any console error.

Passing tests isn't enough for a screen change: someone also checks the screens by eye in a real browser, in both modes.
