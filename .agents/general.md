# General rules

- Write code, documentation, commits, branch names and PR text in English.
- Keep changes within the requested scope. Make the minimal change that solves
  the task; no unrequested refactors, renames or "while I was in there" fixes.
- Do not repeat logic (DRY). Extract or reuse existing code before adding a copy.
- Once the project is scaffolded, follow its architecture and the syntax
  patterns of the surrounding code. Report conflicting instructions rather than
  silently choosing a weaker rule.
- Never log credentials, tokens, cookies or request bodies that carry them.
- Keep secrets out of versioned files. The Turnstile site key is public; the
  Turnstile secret lives only in the API and must never appear in this repository.
- Do not commit, push, open a PR or merge unless explicitly requested. Git
  actions follow [workflow.md](workflow.md).

## No comments in code

Never write a single comment in source code: no `//`, `/* */`, JSDoc `/** */`,
`<!-- -->` in HTML/Astro templates, `{/* */}` in JSX, `#`. This applies to
application code, tests, config files and scripts, without exception.

- If a comment would excuse or explain confusing code, fix the code instead in
  the simplest way (rename, extract, simplify), following minimal change and DRY.
- If it would record a technical decision, add a short ADR in
  [decisions/](decisions/) instead. Only for decisions that are not obvious from
  the code; do not document what the code already says.
- When you change code that carries an existing comment, remove the comment.

Why: agents tend to read comments instead of the code, trust them, and stop
reviewing the code critically, so bugs that contradict a comment go unnoticed.
