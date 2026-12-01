# Maintaining documentation

- Keep the root [AGENTS.md](../AGENTS.md) as the only agent index: reading
  conditions and links, not copies of topic rules. Keep the mandatory
  no-comments rule in it.
- Give each file in `.agents/` one coherent topic. Keep actionable instructions
  there; link shared rules instead of repeating them.
- Verify claims against source, build files and CI. Do not document commands,
  structure or CI that do not exist.
- When the project is scaffolded, add in the same change: build and validation
  docs, code-style docs, and any testing, infrastructure or UI topics the
  scaffold introduces, then register them in `AGENTS.md`.
- When moving or deleting a document, update inbound links and check that all
  relative links resolve.

## Decisions (ADRs)

Add an ADR in `.agents/decisions/` only for a technical decision that is not
obvious from the code. Do not record what the code already says.

- File name: `NNNN-kebab-title.md`, numbered sequentially.
- Sections, a few lines each: Status, Context, Decision, Consequences.
- Register it in the Decisions table of `AGENTS.md`.
