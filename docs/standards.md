# Standards

- **Keep it simple.** Write the least code that does the job, and use a mature library before writing your own.
- **Test what you change.** Add or update tests with each change, and run `npm run check` before calling it done.
- **Keep the spec true.** When a change alters what the product does or how it is built, update `docs/spec.md` with it.
- **Handle failure.** When something goes wrong, show a plain message and don't lose what the user typed.
- **No raw SQL.** Use SQLAlchemy Core. The one exception is the line that switches on foreign keys.
- **Protect data.** Never commit secrets, databases or real personal data.
