# Agent documentation index

Read the documents below before the corresponding work. Follow links explicitly;
this index does not load their contents. Paths are relative to this repository.

## Mandatory rule: no comments in code

Never write a single comment in source code: no `//`, `/* */`, JSDoc `/** */`,
`<!-- -->` in HTML/Astro templates, `{/* */}` in JSX, `#`. This includes tests,
config files and scripts.

- If a comment would excuse or explain confusing code, fix the code instead in
  the simplest way (rename, extract, simplify).
- If it would record a technical decision that is not obvious from the code, add
  a short ADR in [.agents/decisions/](.agents/decisions/) instead.
- When you change code that carries an existing comment, remove the comment.

Why: agents read comments instead of the code, trust them and stop reviewing the
code critically, so bugs that contradict a comment go unnoticed. Details in
[.agents/general.md](.agents/general.md).

## Current state

The repository is intentionally empty (only `.gitignore`, an empty `README.md`
and `.idea`). It will be rebuilt as an Astro SSR app with React islands. Do not
assume any structure, command or CI exists until the scaffold lands.

## Topics

| When | Read |
| --- | --- |
| Every task | [.agents/general.md](.agents/general.md) |
| Branching, committing or opening a PR | [.agents/workflow.md](.agents/workflow.md) |
| Scaffolding or changing application code, auth, sessions or API calls | [.agents/architecture.md](.agents/architecture.md) |
| Changing documentation, agent instructions or recording a decision | [.agents/documentation.md](.agents/documentation.md) |

## Decisions

| Topic | Read |
| --- | --- |
| Why the web is a BFF with server-side session | [0001-bff-with-server-side-session.md](.agents/decisions/0001-bff-with-server-side-session.md) |
