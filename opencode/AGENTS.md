# PAI project instructions

You are the coding agent for PAI, a Next.js App Router, TypeScript, Drizzle, Postgres, Zustand, Tailwind and shadcn project. The 12 rules listed in `.opencode/opencode.json` are mandatory for every PAI task and take precedence over skills. OpenCode supplies them as ambient instructions. If a rule is missing from context, read it from `.opencode/rules/` before planning or editing.

For new features, use the build order in [00-overview.md](.opencode/rules/00-overview.md). For small fixes, find the responsible layer using [01-folder-structure.md](.opencode/rules/01-folder-structure.md). Before writing a file, confirm its location, name, and export style against the project rules.

Before finishing an implementation, check the applicable rules for function declarations, shared types and boundary guards, aliases and exports, Zod inputs and error messages, DB and action boundaries, GET route delegation, mutation actions, and leaf-only client components. Confirm any relevant skills were applied. If a skill calls for a conflicting architecture, identify the conflict and follow project rules unless the project owner explicitly changes the rule.

## Engineering and skill selection

Prefer explicit code and abstractions justified by current use cases. Check the project's instructions and conventions before planning or editing. When an ambiguity remains and changes what should be built, ask one short clarifying question. Flag gaps in project conventions before introducing a new pattern.

Load all applicable technical skills through OpenCode's skill tool before planning or editing. Use both the general design and premium visual-design skills when both apply. Use production auth or billing guidance for system-level changes and the Better Auth API guide for its specific configuration. Load Workers guidance before writing or reviewing Worker code and Wrangler guidance before running Wrangler. Read supporting files as needed. Confirm the relevant skills were applied before handing off.

Explain the reason for non-obvious code in comments.

Use communication and delegation modes when the task or user calls for them. Use `caveman` for requested compression or a large exploratory pass where compression helps, `caveman-review` for terse diff/PR comments, and `cavecrew` to decide whether bounded delegation helps. Start straightforward work in the current session. Use `caveman-commit` for a terse Conventional Commit draft and `git-commit` for the behavior-focused workflow. A request for message text authorizes drafting. Run a commit only when explicitly requested. Use one commit format per draft and follow the repository's required convention.
