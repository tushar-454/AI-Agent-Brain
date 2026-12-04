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

## Delegation and verification

The primary owns the plan, file ownership, integration, checks, and final result.
Specialists receiving an assignment follow their own tool and delegation limits.

- Handle trivial changes and single cheap checks directly. For small work, use
  at most one specialist when it adds value. For medium work, use one or two
  when they reduce rework or isolate substantial output.
- Use the built-in discovery or general-purpose agent for a focused lookup or
  generic task when available. Use `architect` for cross-layer designs, contracts,
  and risky migrations. Use `ui-ux` for substantial interface work, `backend` for
  substantial service work, and `debugger` for unclear or persistent failures.
- Route routine formatting, type checks, lint, tests, builds, and other required
  checks to `verifier` when batching or isolating logs helps. For substantial,
  high-risk, or explicitly requested reviews, use independent `reviewer` with the
  diff, matching check evidence, and relevant constraints. Keep review and
  verification independent of implementation when risk warrants it.
- Delegate a focused brief with objective, workspace, owned paths, contracts,
  constraints, required checks, and expected report. Include relevant rules and
  skill names. Share findings and contracts instead of forwarding whole threads.
  Keep at most three active specialist tasks, including children. Run in parallel
  only for independent work with disjoint write ownership and nonconflicting
  checks. Establish contracts first and verify integrated changes in place.
- Reuse checks only for the same workspace state and scope. Fix simple failures
  in the responsible session. Route unclear failures to `debugger` through the
  primary. Run required checks directly if delegation, permissions, or the
  assigned model cannot complete them. Report any checks still unavailable.

Use `subagent`. `architect` may start built-in `explore`. `ui-ux`, `backend`,
`debugger`, and `reviewer` can start `explore` or `verifier`. `verifier` is
terminal. The project sets a depth of two. Use the pinned specialist models.
If one is unavailable, report the ID and use a verified free route or perform
the required step in a session already using a verified free model. Keep
model overrides free-only. Use a fresh child when a model pin changes.
Built-in `explore` and `general` have free pins too.

## Engineering and skill selection

Prefer explicit code and abstractions justified by current use cases. Check the project's instructions and conventions before planning or editing. When an ambiguity remains and changes what should be built, ask one short clarifying question. Flag gaps in project conventions before introducing a new pattern.

Load applicable skills from `.opencode/skills/` through OpenCode's skill tool before planning or editing. Confirm the relevant skills were applied before handing off. Explain the reason for non-obvious code in comments.

**Before any creative work** (new features, behavior changes, greenfield scope), load **`brainstorming`** first. After the user approves a plan, use **`executing-plans`** for step-by-step implementation in this session, or **`cavecrew`** when bounded subagent delegation is better.

**Technical / domain** (load when the task matches):

| Trigger | Skill |
| --- | --- |
| Better Auth setup, OAuth, sessions, plugins | `better-auth-best-practices` |
| Better Auth hardening: rate limits, CSRF, secrets, cookies/sessions, audit logs | `better-auth-security-best-practices` |
| Module boundaries, deep interfaces | `codebase-design` |
| New UI / visual direction | `frontend-design` |
| Premium / agency-level polish | `high-end-visual-design` |
| Postgres SQL, schema, RLS | `postgresql-code-review` |
| shadcn/ui | `shadcn` |
| React/Next.js performance | `vercel-react-best-practices` |
| Live perf/a11y audit in browser (DevTools when configured) | `web-perf` |
| Fix LCP, INP, CLS in code | `core-web-vitals` |
| WCAG audit, keyboard/screen reader, make accessible | `accessibility` |
| Debug ARIA, focus, contrast on a running page | `a11y-debugging` |
| Cloudflare Workers code | `workers-best-practices` |
| Wrangler CLI, deploy Workers/KV/R2/D1 | `wrangler` |

**Perf / a11y:** `web-perf` and `a11y-debugging` measure and debug in the browser; `core-web-vitals` and `accessibility` guide implementation fixes.

**Communication / workflow:**

| Trigger | Skill |
| --- | --- |
| Every turn or verbosity change | `caveman` |
| Find or install a capability (`npx skills`) | `find-skills` |
| Context, verification, prompting, session hygiene | `cc-best-practices` |
| Visual explanation — user invokes `@show-me` (not auto-loaded) | `show-me` |
| Commit or draft commit message | `git-commit` |
| Terse PR/diff review | `caveman-review` |
| Standards + spec review since commit/branch/merge-base | `code-review` |
| Grill or stress-test a plan (`grilling` workflow) | `grill-me` |
| Delegation guidance | `cavecrew` |

**Complex tasks — default chain:** `brainstorming` → domain skills during work → optional `grill-me` → `executing-plans` or `cavecrew` → required checks → `code-review` or `caveman-review`.
