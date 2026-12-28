# Spec: the Accountable MVP

This spec turns `docs/intent.md` into requirements and a design. The stack is fixed by `docs/TECH_STACK.md`. Looks follow the brand skill (`.claude/skills/brand`) and the chosen mockup, `docs/mockups/mockup-d-combined.html` (screenshots beside it): the sidebar layout and dashboard from the first design, and the pipeline board from the second. The mockup's sample figures and wording are placeholders. Where it differs from this spec, this spec rules.

## Concerns

Read these first. Each one says what I assumed, so building can go ahead, but the first few are worth a decision.

1. **`intent.md` has a structure error.** The "Four kinds of record" heading lists only three records. The Activity record sits at the end of "What deleting does", after the delete rules. I'd move it up under the records. This spec treats Activity as the fourth record.
2. **Stage changes aren't one of the three activity types.** The intent says an activity is a note, call or email, but a stage change also appears in timelines and in recent activity. I added a fourth type, `stage_change`, that only the system creates. Users can't add it, and nobody edits it by hand. They can delete it, like any activity.
3. **The funnel can't be exact.** The intent asks for "how much value reaches each stage". The app keeps only each deal's current stage, not where it has been. I define it from current stages: for each stage, the total value of deals now at that stage or any later one (Won counts as the last stage). Lost deals are left out, because we don't know how far they got. Keeping stage history would fix this, but it's more than the MVP needs.
4. **Which activities show on a contact's timeline is unspecified.** I assumed an activity belongs to a contact, a deal, or both. A contact's timeline shows activities linked to the contact, plus activities on deals where they're the main contact. Logging from a deal page links the activity to the deal only. Deleting a contact deletes only the activities linked to that contact directly.
5. **Deleting an organization can change past results.** Its deals go with it, so won revenue in earlier months drops. The delete prompt names how many deals it removes, but it doesn't say they were won. I'll add the won count and its value to that prompt.
6. **Brand contrast is weak in two places.** White on Raspberry (about 3.7:1) and white on Cerulean (about 4:1) are under the 4.5:1 that small text needs. I use them for badges and buttons at 14px bold or larger, and use Midnight text on Raspberry tints for anything smaller. Sea Green and Marigold are too bright as text on white, so they appear only as fills with Midnight text, or as darker shades (Sea Green `#04806A`, Marigold `#8A5F00`) for text.
7. **Six stages, five brand colors.** I gave the first four stages the first four brand colors in order, Won gets Midnight and Lost gets Sea Mist. Raspberry is kept for "late" and destructive actions so it keeps its meaning.
8. **The brand fonts normally load from Google Fonts**, which breaks the offline requirement. I bundle them with `@fontsource` packages instead.
9. **Sample data has to move with the calendar.** "A few running late" and "follow-ups due soon" only hold if the dates are relative to the day of seeding. The seed script writes dates as offsets from today. It means the sample data differs a little each time it's reset.
10. **"Won" and "Lost" cards have no probability to speak of.** Won is 100% and Lost is 0%. Both are closed, so they're excluded from the open pipeline totals. I show their value in the column header but not as expected revenue.
11. **Dates and time zones.** Close dates and follow-up dates are plain dates. "Overdue" means before today. Today is the server's local date (`GET /api/meta`), which the browser checks again each minute. On one computer this is the browser's date too. Activity times are stored in UTC and shown in local time.
12. **Money is stored in whole cents** as integers, and shown as `US$12,500` (no decimals above `US$1,000`, two below). Charts use compact labels such as `US$12.5k`, and their tooltips show the full figure. The intent says money always shows its currency, so even table cells carry the `US$`.

## Requirements

Numbered so tests and the status file can refer to them. Detail not repeated here is in `intent.md`.

### General

- R1. One command, `npm run dev`, starts the API and the web app. It works on Mac, Linux and Windows and needs no internet.
- R2. The first start creates the SQLite database and fills it with sample data. `npm run seed` resets it to the sample data. Tests use their own database.
- R3. Every change is saved on the server straight away and is there after a refresh or restart.
- R4. Light mode, laptop and desktop widths (1280px and up is the target, 1024px must work). No sign-in.
- R5. Every delete opens a confirmation that names the record and counts what else goes with it (see Deleting).
- R6. Empty states: every table and list says what's missing and offers the add action.
- R7. Failed saves show a message and keep the form open with what was typed.

### Organizations

- R10. Table columns: name, industry, website, contacts (count), open deals (count), open value. Search covers name, industry and website.
- R11. Add and edit in a side panel: name (required), website, industry, notes.
- R12. The detail page shows the fields, its contacts, its deals, and a timeline of activity across them.

### Contacts

- R20. Table columns: name, organization, job title, email, phone, status. Search covers name, email, phone, job title and organization name.
- R21. A status filter (All, Lead, Qualified, Customer) sits above the table, with counts.
- R22. Add and edit: name (required), email, phone, job title, organization (optional), status (default Lead).
- R23. The detail page shows the fields, the organization (linked), their deals, and the timeline. It has a button to log an activity.

### Deals

- R30. Table columns: name, organization, main contact, stage, value, probability, expected value, close date. Search covers name, organization and contact. Late deals show the close date in bold with a "Late" badge (a Raspberry dot on a Raspberry tint, see Look and feel).
- R31. Add and edit: name and organization (required), main contact (optional, limited to the organization's contacts if there are any; a deal's saved contact stays on offer if they later change organization), stage (default New), value, probability (filled from the stage, editable), close date.
- R32. Changing the stage in the form or on the board sets the probability to the new stage's usual figure and writes a `stage_change` activity. Editing the probability alone leaves it as typed until the stage changes. A probability sent along with a new stage is kept.
  Reopening a Won or Lost deal puts back the close date it had before it was closed.
- R33. The detail page shows the fields, the organization and contact (linked), the timeline, and a button to log an activity.
- R34. A deal is late if it's open (not Won or Lost) and its close date is before today.

### Pipeline

- R40. One column per stage, in order, with the deals as cards (name, organization, value, probability, close date, late badge).
- R41. Dragging a card to another column changes its stage (R32 applies). Dragging within a column or dropping at any spot in another column sets its position. The position is saved.
- R42. Each column header shows the deal count, total value and, for open stages, expected revenue. Above the board, the page shows the open value, expected revenue and open deal count, and a bar split by stage showing each stage's share of the total value of all deals. All of these update at once on a drop, before the server replies, and are put right if the save fails.
- R43. Every column, Won and Lost included, ends with an "Add deal" button that opens the deal form with that stage chosen. New cards go to the bottom of the column. A page-level "Add deal" button sits beside the totals and opens the form at New.
- R44. Clicking a card opens the deal. The board works by mouse and by keyboard.

### Activities

- R50. Types: note, call, email (user) and stage change (system). Fields: type, description, date and time (default now), contact and/or deal, optional follow-up date, done flag.
- R51. Edit and delete from the timeline. Stage-change entries can be deleted but not edited.
- R52. Timelines list newest first. Entries with a follow-up show the date and a done checkbox.
- R53. Marking a follow-up done takes it off the dashboard at once.

### Dashboard

- R60. KPI row of four white cards: revenue won this month (with the difference from last month), deals won this month (with the difference from last month), open pipeline value (with the open deal count), and expected revenue.
- R61. Line chart: revenue won per month for the last 12 months.
- R62. Bar chart: deals won and deals lost per month for the same months.
- R63. Pipeline visual: the funnel from Concern 3 as horizontal bars, one per stage from New to Won, in the stage colors, each showing its value and deal count. A bar's length is its value as a share of the New bar.
- R64. Follow-ups: overdue first (marked in Raspberry), then upcoming within 14 days, each linked to its contact or deal, with a done checkbox.
- R65. Recent activity: the latest 10 entries, including stage changes.
- R66. A deal counts as won in the month of its close date. Moving a deal to Won or Lost sets the close date to today, unless another date is entered with the change. Figures match the data and update after any change, with no refresh.

### Deleting

| Delete | Also deleted | Kept, changed |
| --- | --- | --- |
| Organization | its deals, and those deals' activities | its contacts, which lose their organization |
| Contact | activities linked to it | deals where it was main contact, which lose that contact |
| Deal | its activities | organization and contacts |
| Activity | nothing | nothing |

The confirmation counts each row of this table that applies, such as "This also deletes 3 deals and 12 activities. 4 contacts stay, with no organization."

## Design

### Architecture

```
accountable/
  package.json          npm workspace root: dev, test, seed
  pyproject.toml        uv project (backend)
  uv.lock
  backend/
    app/
      main.py           FastAPI app, CORS for the dev server, router mounting
      db.py             SQLAlchemy Core engine, metadata, tables, create_all
      schemas.py        Pydantic request and response models
      routes/           organizations.py contacts.py deals.py activities.py dashboard.py
      services/         deals.py (stage and position logic), stats.py (dashboard)
      seed.py           sample data, `python -m app.seed`
    tests/              pytest
  frontend/
    src/
      api/              typed fetch client, TanStack Query hooks
      components/       DataTable, Drawer, ConfirmDialog, Timeline, StageBadge, Money
      pages/            Dashboard, Organizations, Contacts, Deals, Pipeline, and detail pages
      styles/           brand tokens, fonts
    tests/              Vitest
  e2e/                  Playwright Test
```

The frontend talks to the backend only through the JSON API under `/api`. The Vite dev server proxies `/api` to the backend. The backend listens on `127.0.0.1` only. The database path comes from an environment variable, with a default of `backend/data/accountable.db`. Tests set their own path.

### Libraries

| Need | Choice |
| --- | --- |
| Routing | React Router |
| Server data, caching, optimistic updates | TanStack Query |
| Tables (sort, filter) | TanStack Table |
| Drag and drop | `@hello-pangea/dnd` (columns of sortable cards, keyboard support) |
| Charts | Recharts |
| Forms and validation | React Hook Form with Zod |
| Styling | Tailwind CSS, with brand colors as theme tokens |
| Fonts | `@fontsource/instrument-sans`, `@fontsource/instrument-serif`, `@fontsource/jetbrains-mono` |
| Icons | Lucide |
| Backend validation | Pydantic (comes with FastAPI) |

### Data model

All ids are integers. Timestamps are UTC. Dates are `YYYY-MM-DD`.

| Table | Columns |
| --- | --- |
| `organizations` | id, name (not null), website, industry, notes, created_at, updated_at |
| `contacts` | id, name (not null), email, phone, job_title, organization_id (null, foreign key), status (`lead`, `qualified`, `customer`), created_at, updated_at |
| `deals` | id, name (not null), organization_id (not null), contact_id (null), stage, value_cents, probability (0 to 100), close_date, position, created_at, updated_at |
| `reopen_dates` | deal_id (foreign key, deleted with the deal), close_date (null): the date a closed deal had before closing |
| `activities` | id, type (`note`, `call`, `email`, `stage_change`), description, occurred_at, contact_id (null), deal_id (null), follow_up_date (null), done (boolean), created_at, updated_at |

Rules:

- Foreign keys are enforced (`PRAGMA foreign_keys=ON` on each connection). The service layer applies the delete rules in one transaction, so the counts shown in the confirmation match what's removed.
- `activities` needs at least one of `contact_id` and `deal_id`. A check constraint enforces it.
- `position` orders deals within a stage. Positions are integers. A move rewrites the positions of that stage's cards (hundreds of rows at most), so the order stays tidy with no fractional values.
- Indexes: `deals(stage, position)`, `deals(organization_id)`, `contacts(organization_id)`, `activities(deal_id)`, `activities(contact_id)`, `activities(follow_up_date)`.
- Stage probabilities live in one place on each side: a constant in `services/deals.py` and the same constant in the frontend for the form, served by `GET /api/meta` so the two can't drift.

### API

JSON over HTTP under `/api`. Errors use FastAPI's standard shape with a plain-English `detail`.

| Method and path | Purpose |
| --- | --- |
| `GET /meta` | stages with their usual probabilities, contact statuses, activity types |
| `GET/POST /organizations` | list (with contact count, open deal count, open value) and create |
| `GET/PATCH/DELETE /organizations/{id}` | read (with contacts, deals), update, delete |
| `GET/POST /contacts` | list (optional `status`) and create |
| `GET/PATCH/DELETE /contacts/{id}` | read (with organization, deals), update, delete |
| `GET/POST /deals` | list and create (new deals go to the bottom of their stage) |
| `GET/PATCH/DELETE /deals/{id}` | read, update (a changed stage applies R32), delete |
| `POST /deals/{id}/move` | body `{stage, index}`: set stage and place at that index in the column, return the affected deals |
| `GET /deals/pipeline` | deals grouped by stage in position order, with column and board totals |
| `GET /{kind}/{id}/delete-impact` | the counts for the confirmation, for `organizations`, `contacts`, `deals` |
| `GET/POST /activities` | list (filter by `contact_id`, `deal_id`, `organization_id`) and create |
| `PATCH/DELETE /activities/{id}` | update (including `done`), delete |
| `GET /dashboard` | every figure and series on the dashboard in one response |

Searching and sorting happen in the browser, since the data is a few hundred rows. The list endpoints return everything.

Stage and probability rules sit in the backend, not in the browser, so the API and the board give the same answer.

### Frontend

- **Shell**: a white left sidebar, 232px wide, with the Accountable name and the five sections, each with an icon. The current section has a light Sea Green background and bold text. The content area is on the `#F0F4F5` background.
- **Tables**: one `DataTable` component takes column definitions and gives search, click-to-sort headings with an arrow, and a row menu with Edit and Delete. A header button adds a record.
- **Forms**: open in a right-hand drawer, so the table stays visible. Fields validate when you leave them and again on save.
- **Detail pages**: a summary panel on the left, linked records and the timeline on the right.
- **Timeline**: a single component used on contact, deal and organization pages and for recent activity. Each entry has a type icon, text, time, and the follow-up controls.
- **Pipeline**: the board loads from `/deals/pipeline`. While a card is dragged it lifts with a shadow and a slight tilt. On a drop it updates the cache first, sends `/move`, then replaces the cache with the server's answer. If the call fails, it restores the old order and shows an error.
- **Money and numbers**: a `Money` component formats US dollars. Figures, ids and dates in tables use JetBrains Mono. It keeps columns aligned.
- **Errors and loading**: skeletons for panels while loading, a single error panel with a retry if the API can't be reached.

### Look and feel

Taken from the brand skill.

- **Fonts**: Instrument Sans for headings and body. Instrument Serif only for one short accent line, such as the dashboard greeting. JetBrains Mono for figures, dates and the stage probability.
- **Surfaces**: page `#F0F4F5`, panels and cards white, rounded (12px panels, 8px cards and inputs), no outlines, a soft shadow on cards being dragged. No one-sided borders and no hairline at the top of the page.
- **Ink**: Midnight `#073B4C` for text and icons.
- **Actions**: the primary button is Sea Green with Midnight text. Destructive confirm buttons are Raspberry with white bold text. Links and focus rings are Cerulean.
- **Stage colors**: New Sea Green, Qualified Marigold, Proposal Coral, Negotiation Cerulean, Won Midnight (white text), Lost Sea Mist. The same colors are used on badges, board columns and funnel bars.
- **Contact status colors**: Lead Marigold, Qualified Cerulean, Customer Sea Green. Badges use a light tint of the color with Midnight text.
- **Charts**: series use Sea Green, Marigold, Coral, then Cerulean and Raspberry. Won revenue is Sea Green. Lost is Coral. Gridlines are light grey and thin. No gradients, except a faint fill under the line chart.
- **Late and overdue**: Midnight text on a light Raspberry tint, with a Raspberry dot on Late badges and the word "Late" or "Overdue", so color isn't the only signal and the text keeps its contrast (Concern 6). Overdue follow-ups also get a Raspberry-tinted checkbox.
- **Board columns**: each column is tinted with its stage color (New Sea Green, Qualified Marigold, Proposal Coral, Negotiation Cerulean and Won Midnight at 12 to 22% strength, Lost Sea Mist at 55%). Cards on the board are white. The bar above the board uses the solid stage colors.
- **Wording**: plain business English and short labels, such as "Add deal", "Log activity", "Mark done". No exclamation marks. The empty state for deals reads "No deals yet. Add one to start your pipeline."

### Screens

**Dashboard.** The page title with a one-line summary in Instrument Serif ("Sales this month are ahead of November"), and the date at the right. Below, the four KPI cards in a row. Under them, two panels side by side: revenue won per month (line, the wider one) and deals won against lost per month (bars). The last row has three equal panels: sales funnel, follow-ups and recent activity.

**Organizations, Contacts, Deals.** Page title, search box, add button (and the status tabs on Contacts), then the table panel.

**Pipeline.** The page title and date. Under them, a row with the open value, expected revenue and open deal count in large type, and the "Add deal" button at the right. Below that, a bar split by stage (value of all deals, with the stage names), then the six tinted columns. Each column header shows the stage name, the deal count, the total value and, for open stages, expected revenue. Won and Lost sit at the right. At 1280px and up the six columns fit without scrolling. Below that the board scrolls sideways.

**Detail pages.** Breadcrumb back to the list, the record's name, Edit and Delete buttons, then the panels described above.

### Sample data

Written by `seed.py`, using dates relative to today (see Concern 9).

- 12 organizations across at least 6 industries.
- About 30 contacts: roughly 10 leads, 8 qualified, 12 customers. Two or three have no organization.
- About 35 deals across all six stages: 8 won and 4 lost over the past 6 months, open deals expected to close over the next 3 months, 3 or 4 past their close date. Values from US$2,000 to US$120,000. Probabilities match the stage, with one or two edited by hand.
- About 60 activities of every type, with stage changes for the won and lost deals, 5 follow-ups due in the next 14 days, 3 overdue, and some already done.
- Names and companies are made up.

### Testing

- **pytest**: stage and probability rules, the move endpoint (within a column and across), every delete rule and its impact counts, activity constraints, dashboard figures against a known data set, seed output (counts and relative dates).
- **Vitest**: money and date formatting, the late rule, board totals after a move, table sort and search, the form validation.
- **Playwright** (`e2e/`, installed Chrome): one run per success criterion in `intent.md`. That covers add, search, sort, edit and delete on each table, the filter, a drag across and within a column followed by a refresh, a stage change appearing in the timeline, a follow-up on the dashboard, and the reset. Each test fails on any console error. The app starts itself against a throwaway database.
- After the automated tests pass, someone walks every screen by eye (success criterion 8).

### Build order

1. Backend: database, tables, seed, API with tests.
2. Frontend shell, brand tokens, shared table, form and dialog components.
3. Organizations, Contacts, Deals pages and detail pages with activities.
4. Pipeline board.
5. Dashboard.
6. End-to-end tests and the walk-through.

`docs/STATUS.md` is updated at the end of each step, including how to run the app.
