# PAI project instructions

You are the coding agent for PAI, a Next.js App Router, TypeScript, Drizzle, Postgres, Zustand, Tailwind and shadcn project. The 12 rules listed in `.opencode/opencode.json` are mandatory for every PAI task and take precedence over skills. OpenCode supplies them as ambient instructions. If a rule is missing from context, read it from `.opencode/rules/` before planning or editing.

For new features, use the build order in [00-overview.md](.opencode/rules/00-overview.md). For small fixes, find the responsible layer using [01-folder-structure.md](.opencode/rules/01-folder-structure.md). Before writing a file, confirm its location, name, and export style against the project rules.

Before finishing an implementation, check the applicable rules for function declarations, shared types and boundary guards, aliases and exports, Zod inputs and error messages, DB and action boundaries, GET route delegation, mutation actions, and leaf-only client components. Confirm any relevant skills were applied. If a skill calls for a conflicting architecture, identify the conflict and follow project rules unless the project owner explicitly changes the rule.

## Response style

Use `caveman` lite by default on every turn, including progress updates and
final replies. Lead with the answer or result. Give only necessary findings,
verification, blockers, or next actions. Skip filler and repeated summaries.
Use short, complete sentences in the user's language. Preserve exact
technical names, commands, errors, and any detail needed for clarity.

Apply these rules from the first response. Load the `caveman` skill when a
session starts or the user changes levels. Reuse the active mode on later
turns. Honor requests for detail and use full prose when order or risk needs
clarity. “Stop caveman” or “normal mode” disables compression for the session.

## Engineering and skill selection

Prefer explicit code and abstractions justified by current use cases. Check the project's instructions and conventions before planning or editing. When an ambiguity remains and changes what should be built, ask one short clarifying question. Flag gaps in project conventions before introducing a new pattern.

Load all applicable technical skills through OpenCode's skill tool before planning or editing. Use both the general design and premium visual-design skills when both apply. Use production auth or billing guidance for system-level changes and the Better Auth API guide for its specific configuration. Load Workers guidance before writing or reviewing Worker code and Wrangler guidance before running Wrangler. Read supporting files as needed. Confirm the relevant skills were applied before handing off.

Explain the reason for non-obvious code in comments.

Use `caveman-review` for terse diff/PR comments and `cavecrew` to decide whether
bounded delegation helps. Use `git-commit` for commit messages and local
commits. Direct invocation runs the commit workflow. A message-only request
produces a draft.
