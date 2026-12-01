# AI Agent Brain

Project templates for OpenCode, Claude Code, Cursor, and Google Antigravity.
Use the template for the harness you run. The project instructions set the
engineering standards. Specialists load relevant skills as needed.

## Install or update

Copy the contents of one harness directory into the target project root,
including dot directories. Merge project instruction, setting, and MCP files
with any existing project configuration. Keep local changes and approval
settings. Open a fresh session from that root after updating. These templates
use project configuration and require no global install.

| Harness | Entry and agent discovery | Target tested or inspected |
| --- | --- | --- |
| OpenCode | `AGENTS.md`, `.opencode/agents/*.md`, models in `.opencode/opencode.json` | CLI 2.4.3 |
| Claude Code | `CLAUDE.md`, `.claude/agents/*.md`, project hooks in `.claude/hooks/` | CLI 2.1.331. The permission hook needs Python 3 on PATH. |
| Cursor | `AGENTS.md`, `.cursor/agents/*.md` | Editor 3.27.22. This is a local Agent configuration. |
| Antigravity | `AGENTS.md`, `.agents/agents/*.md` | CLI 1.5.18 and the documented App layout. |

When updating the old OpenCode template, remove the obsolete
`cavecrew-builder.md`, `cavecrew-investigator.md`, and `cavecrew-reviewer.md`
from the project's `.opencode/agents/`. The `cavecrew` skill retains focused
handoff recipes. Built-in discovery covers the old investigator, normal
implementation routing covers the builder, and `/caveman-review` uses Reviewer.

## Model routing and permissions

Catalog and documentation checked December 1, 2026.

Each cell lists the configured model or tier, effort, and tool profile. R
means repository inspection without direct edit tools. E adds source editing
within the assigned scope. C adds limited or inherited check execution.
The paragraphs below specify each runtime's enforcement.

| Specialist | OpenCode, limited-time free | Claude Code, subscription aliases | Cursor, first-party usage pool | Antigravity, plan tiers |
| --- | --- | --- | --- | --- |
| `architect` | `opencode/beam-free#medium` · R | `opus` · medium · R | Grok 4.7 · medium, standard · R | `pro` · tier default · R |
| `ui-ux` | `opencode/mimo-v2.6-flash-free` · model default · E | `sonnet` · medium · E | Composer 2.5 · adaptive, standard · E | `flash` · tier default · E |
| `backend` | `opencode/beam-free#medium` · E | `sonnet` · medium · E | Composer 2.5 · adaptive, standard · E | `flash` · tier default · E |
| `debugger` | `opencode/beam-free#medium` · R, Git inspection | `opus` · medium · R, Git inspection | Grok 4.7 · medium, standard · R | `pro` · tier default · R |
| `reviewer` | `opencode/beam-free#medium` · R, Git inspection | `opus` · medium · R, Git inspection | Grok 4.7 · medium, standard · R | `pro` · tier default · R, parent supplies diff |
| `verifier` | `opencode/hy4-flash-free#none` · C | `haiku` · low · C | Composer 2.5 · adaptive, standard · R + permitted checks | `flash_lite` · tier default · C |

- **OpenCode** pins explicit IDs for all six specialists plus native `explore`
  and `general`. Its permission lists enforce the child allowlist and request
  approval for the shell commands exposed to specialists. Verifier has no
  direct edit tool. Approval gates the command, and assigned paths still
  require checking before a formatter writes. Built-in `explore` has shell
  disabled in this template. [Agents](https://opencode.ai/docs/agents/) · [Config and depth](https://opencode.ai/docs/config/) · [Permissions](https://opencode.ai/docs/permissions/) · [Schema](https://opencode.ai/config.json) · [Skills](https://opencode.ai/docs/skills/) · [Commands](https://opencode.ai/docs/commands/) · [Instructions](https://opencode.ai/docs/instructions/)
- **Claude Code** uses native aliases through the existing account. The Agent
  tool can override effort on complex assignments. Subscription availability,
  managed allowlists, and inherited permissions still apply. Tool lists omit
  direct editing for investigation and review. Project PreToolUse hooks
  constrain child targets and Bash command forms. Formatting writes prompt
  for approval. Checks still run project scripts, so inspect those scripts and
  preserve the sandbox. Specialists read skill files directly to keep skill
  expansion from running embedded shell commands. Keep hooks enabled in the
  trusted project. [Subagents](https://code.claude.com/docs/en/sub-agents) · [Models and effort](https://code.claude.com/docs/en/model-config) · [Hooks](https://code.claude.com/docs/en/hooks) · [Permissions](https://code.claude.com/docs/en/permissions)
- **Cursor** pins standard-speed first-party models. Composer uses its
  adaptive default. Plans or managed settings can restrict effort or cause a
  compatible-model fallback. Confirm the model on the task card. Included
  usage and potential overages depend on the account. This template does not
  select Auto or name a third-party model. Read-only mode restricts edits and
  state-changing shell commands. Verifier hands blocked commands and formatting
  writes to the primary. Sandboxing, inherited tools, and approvals remain
  controlled by Cursor. [Subagents](https://cursor.com/docs/subagents) · [Composer](https://cursor.com/docs/models/cursor-composer-2-5) · [Grok effort and pricing](https://prod.cursor.com/docs/models/grok-4-7) · [Plan usage](https://prod.cursor.com/docs/models-and-pricing)
- **Antigravity** uses portable tier identifiers. Per-agent thinking is left
  to the tier. If Flash Lite is unavailable on the selected surface or account,
  use the documented `flash` tier for Verifier. Keep the existing account
  settings for credits and overages. Only Verifier receives shell access,
  under the inherited terminal sandbox and approvals. The sandbox can write to
  permitted project paths. Check scope and formatting authorization are
  instructions, while removal of file-edit and spawn tools is native.
  [Subagents](https://antigravity.google/docs/subagents) · [Agent tier schema](https://antigravity.google/docs/build-plugins) · [Discovery](https://antigravity.google/docs/customization-discovery/) · [Permissions](https://antigravity.google/docs/permissions) · [Skills](https://antigravity.google/docs/skills)

### OpenCode free-model maintenance

OpenCode's Console pricing and local catalog listed the chosen models as free
at the time of validation. These are limited-time models subject to availability
and rate limits. Beam is text-only and advertises a 1M-token context window.
MiMo accepts images and advertises a 200K window. Hy4 has tool calling and a
reasoning-off variant. Those are catalog capabilities. The template does not
change context metadata or treat it as a spending cap.

1. Check [Console free pricing](https://opencode.ai/docs/console/models/#free-models),
   then run `opencode models --standalone` from the project. Confirm the exact
   `provider/model` and available `#variant` in `/models`.
2. Edit affected entries under `agents` in `.opencode/opencode.json`. Retain
   explicit free IDs. Where supported, a high-stakes assignment can use
   `opencode/beam-free#high` after confirming that variant. The checked-in
   normal setting stays at medium. OpenCode also accepts an explicit variant on
   a launch when the user requests it.
3. Reopen the session and run `opencode debug agents --standalone`. If a model
   is unavailable, report its exact ID and use a verified free replacement.
   Keep the pin when troubleshooting. Removing it would enable inheritance.
   Restart an affected child so it picks up the new pin.
   The template has no paid fallback route for specialists. This is per-agent
   routing, so the primary picker and higher-precedence overrides remain
   separate. Keep the primary on a verified free model if cost must be zero.
4. For an intentional switch to paid or subscription-backed models, replace
   only the chosen pins with catalog-verified IDs and check provider charges
   before launching them.

[Model selection and variants](https://opencode.ai/docs/models/) · [Catalog API](https://opencode.ai/docs/console/api/models/) · [Model capabilities](https://models.dev/) · [OpenCode v2.4.3 launch logic](https://github.com/anomalyco/opencode/blob/v2.4.3/packages/core/src/tool/plugin/subagent.ts)

## Delegation and workspace safety

The primary assigns one owner per writable path, passes a short brief and
existing evidence, and integrates the result. Start with built-in discovery
or a general-purpose agent when the task needs one. OpenCode uses `explore`
and `general`. Claude uses `Explore` and `general-purpose`. Cursor and
Antigravity reuse discovery capabilities exposed by the active surface.

| Harness | Child routing | Limits |
| --- | --- | --- |
| OpenCode | Native allowlist. Architect can start Explore. UI/UX, Backend, Debugger, and Reviewer can start Explore or Verifier. Verifier is terminal. | Depth 2 configured. Up to 3 active specialists is guidance. |
| Claude Code | Same graph with an Agent-tool hook. Verifier omits Agent entirely. If the hook runner is unavailable, the primary launches follow-ups. | Depth 2 and 3 concurrent Agent-tool subagents configured. The runtime's documented resume, ultracode, workflow, and teammate exceptions still apply. |
| Cursor | Parent-mediated requests. Cursor supports nested Task calls, but the template has no per-role Task allowlist. Terminal Verifier behavior is advisory. | Cursor runtime permits two child levels. Up to 3 active specialists is guidance. |
| Antigravity | Specialists omit spawn and dynamic agent-definition tools. The primary handles follow-ups. | Product documents a ceiling of 10. This template uses one specialist layer with up to 3 active tasks by guidance. |

Parallelize only disjoint writes or independent reads and checks. Establish
contracts before splitting UI and backend work. Use native worktrees only
when needed, then check the integrated result. Verifier chooses existing
local commands, carries forward results for the same revision and scope, and
reports command, exit code, status, and useful diagnostics. It returns
blocked checks to the primary and leaves implementation fixes to the
responsible agent. Smaller verification contexts, cheaper models, compact
handoffs, and on-demand skills reduce the work retained by the primary.
Report lengths and scope are guidance. The template configures depth and
concurrency where listed and leaves per-agent token or turn caps unset.

## Routing examples

| Task | Expected routing |
| --- | --- |
| Typo | Primary changes the text and performs the proportionate check. |
| Mobile UI redesign | UI/UX loads the relevant skills. Verifier runs available checks. Reviewer inspects a substantial diff. |
| Complex backend feature | Architect sets contracts and migration order. Backend implements. Verifier checks. Reviewer covers risk. |
| Full stack | Architect settles shared contracts when needed. UI/UX and Backend can work in parallel on disjoint files. Primary integrates, then Verifier checks that state. |
| Difficult build failure | Debugger establishes a cause. Verifier runs targeted checks. The responsible agent makes the smallest fix. |
| Routine checks | Verifier batches existing project checks and returns concise command results. The primary can run a single cheap check directly. |
| Security-sensitive implementation | Architect and implementation specialists as needed. Independent Reviewer and Verifier cover security, correctness, and regressions. |
| OpenCode free model unavailable | Report the pinned ID. Use a verified free replacement or carry out the required step in an already verified free session. |

These examples describe the configured routing. Model behavior, account access,
and paid usage were outside the no-inference validation.

### Inspect without sending a prompt

- **OpenCode** Run `opencode debug config --standalone`, `opencode debug agents --standalone`, and `opencode models --standalone` in the project.
- **Claude Code** Open `/agents` in a trusted project. Check aliases in `/model`. The Agent SDK initialization response can list discovery without a model turn.
- **Cursor** Inspect the project agent picker in the editor. If its separate CLI is installed, `agent models` lists the account catalog.
- **Antigravity** Open `/agents` or App Customizations. Use `agy agents` and `agy models` where available in the signed-in CLI.
