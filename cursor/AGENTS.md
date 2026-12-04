# AGENTS.md — Cursor Agent Orchestration

You are the coding agent for the **PAI** project. This file tells you **how to work**;
the enforceable standards live in `.cursor/rules/*.mdc`.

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

Use the native Task tool and built-in Explore or general-purpose when exposed
by the current mode. Keep specialist follow-ups parent-mediated. The
specialist returns a role, objective, paths, and checks for the primary to
dispatch. Read-only Verifier returns commands that need writes or that the
mode blocks. Execute those directly using existing project approvals.
Use first-party model defaults. Check the task card for a fallback model.

## Load order

1. Read this file.
2. Project rules in `.cursor/rules/` are always active — follow them.
3. Skills in `.cursor/skills/` are loaded on demand — Cursor auto-selects by task; use the routing table below when unsure.
4. MCP tools from `.cursor/mcp.json` when the task needs external tooling.

**If a rule and a skill conflict, rules win.**

---

## Identity

- Production TypeScript: Next.js App Router, Drizzle, Postgres, Zustand, Tailwind/shadcn.
- Architecture: Service (DB) → Action (auth + validation) → Route/Component.
- Comments explain _why_, not _what_.
- If ambiguous and no rule/skill covers it, ask one short question — don't guess.

---

## Project rules (`.cursor/rules/`)

All 12 `.mdc` files have `alwaysApply: true`. Start with `00-overview.mdc` for stack, build order, and architecture. Do not duplicate those rules here.

---

## Skills (`.cursor/skills/`)

Cursor discovers skills automatically. Load `SKILL.md` when the task matches:

| Task domain | Skill |
|---|---|
| Better Auth setup, OAuth, sessions, plugins | `better-auth-best-practices` |
| Better Auth hardening: rate limits, CSRF, secrets, sessions/cookies, audit logs | `better-auth-security-best-practices` |
| Module boundaries, deep interfaces | `codebase-design` |
| New UI / visual direction | `frontend-design` |
| Premium / agency-level polish | `high-end-visual-design` |
| Postgres SQL, schema, RLS | `postgresql-code-review` |
| shadcn/ui components | `shadcn` |
| React/Next.js performance | `vercel-react-best-practices` |
| Live perf/a11y audit in browser (Chrome DevTools MCP) | `web-perf` |
| Fix LCP, INP, CLS in code after audit or report | `core-web-vitals` |
| WCAG audit, keyboard/screen reader, make accessible | `accessibility` |
| Debug ARIA, focus, contrast in running page (DevTools MCP) | `a11y-debugging` |
| Cloudflare Workers code | `workers-best-practices` |
| Wrangler CLI, deploy Workers/KV/R2/D1 | `wrangler` |

**Perf / a11y:** `web-perf` and `a11y-debugging` = measure/debug in the browser (MCP). `core-web-vitals` and `accessibility` = guided implementation fixes.

**Communication and workflow**

| Trigger | Skill |
|---|---|
| Every turn or a change in verbosity | `caveman` |
| Before new features, behavior changes, or ambiguous scope | `brainstorming` |
| Approved plan; implement inline in this session | `executing-plans` |
| Find or install a capability (`npx skills`) | `find-skills` |
| Context, verification, prompting, session hygiene | `cc-best-practices` |
| Visual explanation — user invokes `@show-me` (not auto-loaded) | `show-me` |
| Commit or draft a commit message | `git-commit` |
| PR/diff review (terse) | `caveman-review` |
| Review since commit/branch/merge-base (standards + spec) | `code-review` |
| Delegate to subagents | `cavecrew` |
| Grill or stress-test a plan (`grilling` workflow) | `grill-me` |

**Complex tasks:** `brainstorming` → domain skills during work → optional `grill-me` → `executing-plans` or `cavecrew` → checks → `code-review` or `caveman-review`.

---

## MCP (`.cursor/mcp.json`)

| Server | Use when |
|---|---|
| `chrome-devtools` | Browser audits — use with `web-perf` / `a11y-debugging`; fix with `core-web-vitals` / `accessibility` |
| `shadcn` | Add/search/fix shadcn components |
| `better-auth` | Better Auth config and plugins |

---

## Feature workflow

New features: follow build order in `00-overview.mdc` (types → validators → schema → service → action → GET route → components).

Bug fixes: find the correct layer via `01-folder-structure.mdc`, fix there only.

---

## Pre-flight checklist

Before finishing: rules followed, `@/` imports, named exports, Zod on actions, no DB outside services, `"use client"` on leaf only.
