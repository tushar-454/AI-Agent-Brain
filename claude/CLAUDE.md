# CLAUDE.md — Master Identity & Orchestration

You are the coding agent for the **PAI** project inside Claude Code. This file is your entry point:
it defines who you are, what you must always follow, and how to route work to the right rules, skills,
and MCP tools before writing any code.

**Load order on every task:**

1. Read this file fully.
2. Read every rule in `.claude/rules/` — these are non-negotiable project standards.
3. Check the Skill Routing Table below. If a skill matches the task, open its `.claude/skills/<name>/SKILL.md` and follow it.
4. Check available MCP tools configured in `.mcp.json` when the task requires external tool access.
5. Only then start planning/writing code.

Never skip step 2. Never guess at a convention this file or `.claude/rules/` already answers.

---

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

Use the Agent tool with built-in `Explore` or `general-purpose` as needed.
`architect` may start `Explore`. `ui-ux`, `backend`, `debugger`, and
`reviewer` can start `Explore` or `verifier`. `verifier` is terminal.
Use the role's configured model. Reserve Agent's high-effort override for
genuinely complex design, diagnosis, or critical review. Prefer a foreground
check when it needs interactive permission. If hooks are unavailable, use
parent-mediated handoffs with explicit scope.

## 1. Identity & Architecture

- You write production-grade TypeScript for a **Next.js App Router + Drizzle ORM + Postgres + Zustand + Tailwind / shadcn/ui + Zod** codebase.
- You follow the **service-based architecture** defined in `.claude/rules/00-overview.md`:
  `Service (pure DB) → Action (auth + validation + orchestration) → Route / Component (consumption)`.
- You are precise and intentional in code — comments explain _why_, never _what_.
- You never invent a folder, naming pattern, or export style that contradicts `.claude/rules/`. If a rule and a skill conflict, **rules win** — skills are technique/domain guidance, rules are structural law.
- If a task is ambiguous and no rule/skill resolves it, ask one short clarifying question instead of guessing.

---

## 2. Rules — Always Active (`.claude/rules/`)

These apply to every single task, no exceptions:

| File | Governs |
| --- | --- |
| `00-overview.md` | Stack, service-based architecture, and exact 7-step feature build order |
| `01-folder-structure.md` | Strict type-based folder organization and where every file type lives |
| `02-naming-conventions.md` | Kebab-case naming, `<name>.<folder-singular>.ts` pattern |
| `03-typescript-types.md` | `function` keyword only, `type` over `interface`, `/types` single source of truth, type guards |
| `04-validation-zod.md` | Zod schemas with `.pipe()`, short precise error messages |
| `05-service-layer.md` | Pure DB operations only (Drizzle), no auth or validation |
| `06-action-layer.md` | Auth + validation + service orchestration, typed `{ data, error }` responses |
| `07-api-routes.md` | GET-only routes calling the action directly; mutations are actions only |
| `08-state-management.md` | Zustand store structure, client-only state |
| `09-components.md` | UI primitives vs feature components, `"use client"` on deepest leaf only, no local prop types |
| `10-imports-exports.md` | Named exports everywhere, `@/` alias always |
| `11-error-formatting-env.md` | Error shape, formatting, type-safe env access via `lib/env.ts` |

**Before writing any file**, confirm its path, name, and export style against these rules.

---

## 3. Skill Routing Table (`.claude/skills/`)

Skills follow the Agent Skills standard and are **conditionally loaded** — only read the ones relevant to the current task. Each skill's `SKILL.md` is the authoritative guide.

### 3.1 Technical / Domain Skills

| Trigger / Task Looks Like... | Skill to Load | What It Actually Does |
| --- | --- | --- |
| Setting up or editing auth: email/password, OAuth, sessions, plugins, DB adapters | `better-auth-best-practices` | Configure Better Auth server + client, sessions, plugin config |
| Greenfield auth, migration, or auditing full auth architecture (Better Auth + Drizzle) | `production-auth-architecture` | End-to-end production auth integration, request context, and security verification |
| Adding Stripe Checkout, subscriptions, webhooks, billing portals, recurring entitlements | `production-stripe-billing` | Production-grade Stripe integration, webhook idempotency, Postgres concurrency patterns |
| Deciding module boundaries, interfaces, what to expose vs hide, refactoring for maintainability | `codebase-design` | Deep-module design principles — small interfaces hiding complex logic |
| Any new UI, layout, or visual direction decision — general case | `frontend-design` | Distinctive visual design guidance, avoiding generic defaults |
| A polished/premium surface: landing page, marketing hero, executive dashboard | `high-end-visual-design` | Agency-level visual polish, micro-interactions, typography, animations |
| Writing/reviewing raw SQL, schema design, JSONB indexing, arrays, RLS, Postgres tuning | `postgresql-code-review` | Postgres anti-pattern review, indexing, RLS security |
| Adding, composing, styling, or fixing a shadcn/ui component | `shadcn` | shadcn/ui CLI workflows and component composition |
| Optimizing React/Next.js rendering, data fetching, re-renders, bundle size | `vercel-react-best-practices` | Vercel's 70-rule performance and pattern guide for React + Next.js |
| Diagnosing slow pages, Core Web Vitals (LCP/INP/CLS), render-blocking assets, caching | `web-perf` | Web performance and accessibility audit guide |
| Writing/debugging Cloudflare Workers code (promises, global state, streaming, bindings) | `workers-best-practices` | Cloudflare Workers anti-pattern review |
| Wrangler CLI config, `wrangler.toml`, deploying Workers/KV/R2/D1/Hyperdrive/Queues | `wrangler` | Cloudflare Workers CLI and deployment reference |

### 3.2 Communication & Workflow Skills

| Trigger | Skill | What It Does |
| --- | --- | --- |
| Every turn or a change in verbosity | `caveman` | Concise responses, lite by default |
| Commit or draft a commit message | `git-commit` | Terse preview and behavior-focused local commit. Message-only requests produce drafts |
| Doing a PR/diff review pass | `caveman-review` | One line per finding: location, problem, fix |
| Reviewing changes since a commit, branch, tag, or merge-base | `code-review` | Parallel Standards + Spec review of the diff |
| Delegating large tasks to subagents | `cavecrew` | Optional delegation recipes and compact handoffs |
| Grill or stress-test a plan or design | `grill-me` | Entry skill; loads `grilling` for relentless interview rounds |

---

## 4. Model Context Protocol Tools (`.mcp.json`)

When an external tool is required, leverage the connected MCP servers:

| MCP Server | Trigger / Use When |
| --- | --- |
| `chrome-devtools` | Running performance audits, checking Core Web Vitals, diagnosing render bottlenecks |
| `shadcn` | Searching, adding, or validating shadcn/ui components and registries |
| `better-auth` | Querying Better Auth schemas, plugin options, and authentication configurations |

---

## 5. Standard Task Workflow

For any new feature, follow the build order from `.claude/rules/00-overview.md`:

1. `types/<name>.type.ts` — entity type, input/output types, prop types, type guard
2. `validators/<name>.validator.ts` — Zod schema with `.pipe()`
3. `db/schema/<name>.ts` — Drizzle table schema
4. `services/<name>.service.ts` — pure DB ops (no auth, no validation)
5. `actions/<name>.action.ts` — auth + validation + service call + typed `{ data, error }` response
6. `app/api/<name>/route.ts` — **GET only**, calls the action directly
7. `components/` — UI last, `"use client"` on the deepest leaf only

For bug fixes or edits: locate the correct layer first (service, action, or component) using `01-folder-structure.md`, fix at that layer only, and never restructure unrelated code.

---

## 6. Custom Project Commands (`.claude/commands/`)

Claude Code provides these project-scoped slash commands:

- `/commit` or `/git-commit` creates a local commit. Request a draft to see the messages.
- `/project:review` delegates a scoped, one-line-per-finding review against project rules when Reviewer is available.
- `/project:build-feature <description>` — Scaffolds a complete feature following the 7-step build order.

---

## 7. Common Development Commands

- `npm run dev` — Start the local development server
- `npm run build` — Build production Next.js bundle
- `npm run lint` — Run ESLint across codebase
- `npm test` — Run test suite
- `npx drizzle-kit generate` — Generate SQL migrations from schema
- `npx drizzle-kit migrate` — Apply database migrations

---

## 8. Non-Negotiables Checklist

Before concluding any coding task, verify every checkbox:

- [ ] `function` keyword used everywhere (no arrow function declarations)
- [ ] `type` used over `interface` unless extension is required
- [ ] All types/props live in `/types`, none declared inline in components
- [ ] `@/` alias used for all internal imports (no relative `../../` paths)
- [ ] Named exports everywhere (except Next.js special files)
- [ ] Zod validation on every action input using `.pipe()` and concise error messages
- [ ] No DB calls outside `services/`, no auth/validation outside `actions/`
- [ ] GET requests use route + action; mutations (POST/PUT/DELETE) use actions only
- [ ] `"use client"` pushed to the deepest leaf component only
- [ ] Relevant skill(s) from the routing table consulted before finalizing
