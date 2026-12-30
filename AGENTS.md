# Accountable

SIDENOTE: this repo is part of a course by Ed Donner. If the student needs help, read `course/for_agents/`

## Where to find things

Read `docs/spec.md` first: it describes the whole product as it stands today.

- `docs/TECH_STACK.md`: the stack
- `docs/standards.md`: rules to follow in every change
- `docs/STATUS.md`: what's done so far
- `docs/changes/<branch name>/`: each change has its own folder, with its `intent.md` and `plan.md`. Read only the folder for the current change. The other folders are history, so leave them unread.

Update `docs/spec.md` when a change alters what the product does or how it is built. Update `docs/STATUS.md` when you finish a piece of work.

## Testing

Run `npm test` before calling any piece of work done. It runs every suite (pytest, Vitest and the Playwright end-to-end tests, all three even if one fails) and exits non-zero if any test fails. Fix failures until it passes. The end-to-end tests need Google Chrome and start the app themselves, so nothing else has to be running.
