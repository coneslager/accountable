# Accountable

SIDENOTE: this repo is part of a course by Ed Donner. If the student needs help, read `course/for_agents/`

## Where to find things

Read `docs/spec.md` first: it describes the whole product as it stands today.

- `docs/TECH_STACK.md`: the stack
- `docs/standards.md`: rules to follow in every change
- `docs/STATUS.md`: what's done so far
- `docs/changes/<branch name>/`: each change has its own folder, with its `intent.md` and `plan.md`. Read only the folder for the current change. The other folders are history, so leave them unread.

Update `docs/spec.md` when a change alters what the product does or how it is built. Update `docs/STATUS.md` when you finish a piece of work.

When what gets built differs from `plan.md`, including a change the person asks for partway, update the plan along with the spec and the status.

## Testing

Run `npm run check` before calling any piece of work done. It runs Prettier, ESLint, ruff, `tsc`, ty, gitleaks and `npm test`, goes on after a failure, and exits non-zero if anything fails. Fix what it finds without weakening or suppressing a rule; if a rule doesn't suit the project, ask first. `npm run format` fixes formatting. `npm run check:quick` is the same without the end-to-end tests, for use while working.

`npm test` runs every suite (pytest, Vitest and the Playwright end-to-end tests, all three even if one fails) and exits non-zero if any test fails or unit test coverage is under 80%. The end-to-end tests need Google Chrome and start the app themselves, so nothing else has to be running.

Where the spec or plan says "every" or "all", list what that covers and check each one. For screens, that includes the loading, error and empty states; for text, it includes what is typed or shown in form fields.

## Deploy

At Deploy, after the review fixes and before the merge, follow `docs/IMPROVE.md`.
