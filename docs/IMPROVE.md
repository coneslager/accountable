# Improve the harness

Run this at Deploy, after the review fixes and before the merge.

1. Look at what went wrong on this change: the review's findings, what the person corrected and what the checks caught. Review findings and corrections aren't saved in the repo, so if you weren't there for them, ask the person.
2. For a mistake that has happened twice, counting the ones under "Seen once", add the correction to AGENTS.md or docs/review.md, or suggest a change to docs/standards.md for the person to make. If a tool can catch it, add it to the checks instead. Add a mistake that has happened once to "Seen once", and take it off that list when it moves into a rule or a check.
3. Remove anything out of date.
4. Improve this file, so that the next round makes a better change. Keep this as the last step.

## Seen once

- Dark mode: the switch was planned for the sidebar, and the person moved it after seeing it built. Show where a new control goes before building it.
- Dark mode: a backend left running from an earlier `npm run dev` held port 8000, so the app wouldn't start.
