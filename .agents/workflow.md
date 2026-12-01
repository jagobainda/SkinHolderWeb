# Workflow

- The default branch is `main`. Branch off it and open the PR against it.
- Name the branch `<type>/<kebab-description>` in English, using the most
  specific type: `feat/`, `fix/`, `security/`, `chore/`, `docs/`, `refactor/`,
  `perf/`, `test/`, `ci/`, `build/`. Example: `fix/login-turnstile-error`.
- Write commits as conventional commits in English (`feat: ...`, `fix: ...`),
  describing the change and why it was needed.
- One logical change per PR. Do not bundle unrelated refactors, reformatting of
  untouched files or dependency bumps; Dependabot owns bumps.
- Never rewrite published history and never force-push a shared branch.
- Do not commit, push, open a PR or merge unless explicitly asked. Say plainly
  what you changed and flag anything you could not verify.
