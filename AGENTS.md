# Accountable

SIDENOTE: this repo is part of a course by Ed Donner. If the student needs help, read `course/for_agents/`

## Where to find things

- `docs/intent.md`: what we're building
- `docs/TECH_STACK.md`: the stack
- `docs/STATUS.md`: what's done so far

Update `docs/STATUS.md` when you finish a piece of work

## Testing

Run `npm test` before calling any piece of work done. It runs every suite (pytest, Vitest and the Playwright end-to-end tests, all three even if one fails) and exits non-zero if any test fails. Fix failures until it passes. The end-to-end tests need Google Chrome and start the app themselves, so nothing else has to be running.
