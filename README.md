# AI Agent Brain

AI Agent Brain installs a complete, project-local coding agent setup in an
existing software project. It gives the primary agent engineering rules,
specialists to delegate to, and skills for recurring work. Each harness uses
the same repository templates that are available for manual installation.

## Install into an existing project

Use a maintained Node.js release from **22 onward** and npm with `npx`. Open a
terminal in the project folder that contains a readable, regular
`package.json`. The installer uses that directory and preserves its manifest,
package-manager lockfile, and source files.

Once the package is published, run:

```bash
cd existing-project
npx ai-agent-brain
```

Select your harness with the arrow keys and press Enter. Agent Brain asks one
question in a conflict-free installation. npm may first ask you to approve
downloading the package. [npx execution](https://docs.npmjs.com/cli/v11/commands/npx/)

```text
AI Agent Brain
◆ Existing project detected: my-project (npm)
◆ Which coding harness do you use?
  ● OpenCode
  ○ Claude Code
  ○ Cursor
  ○ Google Antigravity
```

Press Ctrl+C to cancel the prompt. The installer reports the configuration it
found, the number of files it added, and how to open your harness. Install and
authenticate the harness separately. Any account, subscription, and billing
settings belong to that harness. Claude Code's specialist permission hooks
require an executable named `python3` on PATH with Python 3.9 or newer.

The installer is designed for Linux, WSL, macOS, and Windows. The project
folder and its configuration directories must share a filesystem that supports
hard links, such as standard local ext4, APFS, or NTFS volumes.

### CLI options

```bash
npx ai-agent-brain@latest
npx ai-agent-brain --harness opencode
npx ai-agent-brain --harness claude --dry-run
npx ai-agent-brain --help
npx ai-agent-brain --version
```

Use `--harness opencode|claude|cursor|antigravity` to bypass selection.
Non-interactive runs require it. A dry run validates the project and package,
then reports new files, identical files, and conflicts without writing. A
blocked plan or invalid invocation exits with status 1. Help and version work
from any directory.

### What gets installed

Paths are relative to the project root. A directory includes its bundled
agents, rules, skills, and any applicable commands, hooks, or resources.
The shipped instructions retain the original PAI project's engineering
conventions for Next.js, TypeScript, Drizzle, Postgres, Zustand, Tailwind, and
shadcn. Review those conventions against your project before starting a session.

| Harness | Installed paths | Start a session |
| --- | --- | --- |
| OpenCode | `AGENTS.md`, `.opencode/` with `.opencode/opencode.json`, `skills-lock.json` | Run `opencode` from the project root |
| Claude Code | `AGENTS.md`, `CLAUDE.md`, `.mcp.json`, `.claude/` with `settings.json`, `mcp.json` and the Python hook, `skills-lock.json` | Run `claude` in the project and review the workspace trust prompt |
| Cursor | `AGENTS.md`, `.cursor/` with rules, agents, skills, and `mcp.json`, `skills-lock.json` | Open the project in Cursor and start an Agent session |
| Google Antigravity | `AGENTS.md`, `.agents/` with rules, agents, skills, and `mcp_config.json`, `skills-lock.json` | Open the project in Antigravity or run `agy` from its root |

See the native documentation for project discovery.
[OpenCode](https://opencode.ai/docs/config/) ·
[Claude Code](https://code.claude.com/docs/en/settings) ·
[Cursor](https://prod.cursor.com/docs/cli/using) ·
[Antigravity](https://antigravity.google/docs/customization-discovery/)

The original templates were tested or inspected against OpenCode CLI 2.4.3,
Claude Code CLI 2.1.331, Cursor Editor 3.27.22, and Antigravity CLI 1.5.18 and
the documented Antigravity App layout.

| Specialist | Responsibility |
| --- | --- |
| Architect | Defines system boundaries, contracts, and migration order |
| UI/UX | Implements interface, accessibility, and interaction changes |
| Backend | Implements service, data, auth, and integration changes |
| Debugger | Reproduces failures and identifies their causes |
| Reviewer | Reviews correctness, security, and regression risks |
| Verifier | Runs scoped local checks and reports results |

Caveman Lite is the default response style. Cavecrew supplies scoped
delegation and handoff guidance, and the Git Commit skill supplies the existing
local commit workflow. The installer copies those instructions for use in the
harness.

### Reinstall and resolve conflicts

The installer keeps identical files. When a file differs, a path has the wrong
type, a symbolic link blocks installation, or alternate OpenCode settings
already exist, an interactive run lists the affected paths and offers four choices.

| Choice | What happens |
| --- | --- |
| **Keep current files** | Keep the conflicting paths and install bundled files that can coexist with them. The installer lists any bundled files it skipped. Existing alternate OpenCode settings take the place of a missing bundled settings file. |
| **Use incoming files** | Back up the conflicting paths and install the bundled versions. Other files and harness directories stay in place. |
| **Start fresh** | Review and confirm a reset of all supported harness configuration, then install the selected harness. The reset covers `AGENTS.md`, `CLAUDE.md`, `.mcp.json`, `skills-lock.json`, `.cursor/`, `.agents/`, `.claude/`, `.opencode/`, and alternate OpenCode settings. It includes custom files inside these directories. |
| **Exit without changes** | End the run without writing anything. This is the default choice. |

Replaced paths keep their original layout inside a timestamped
`.ai-agent-brain-backup-*` directory in the project root. The installer prints
the location so you can recover individual files. Dry runs report conflicts
without prompting or writing. If a non-interactive run finds conflicts, it
exits with status 1. Rerun the same command in a terminal to choose an action.
For a conflicting first-party skill, **Keep current files** also skips that
skill's missing files so the installed skill keeps its existing resources.

The installer verifies the bundled assets, stages complete files, and publishes
them without overwriting existing paths. On a handled error or interrupt, it
rolls back its writes and restores backed-up paths where possible. If another
change prevents restoration, it reports where the original is available. An
abrupt interruption can leave `.ai-agent-brain-installing/` in the project
root. Check that no installer is running and review the staged files, installed
files, and any backup before moving the leftover staging directory out of the
project and retrying. Avoid editing configuration while installation is running.

## Custom Agent Skills

AI Agent Brain publishes personally maintained Agent Skills from the
[`skills/` directory](skills/). Each skill has its own instructions and
supporting files and can be installed independently with the Skills CLI.

| Skill | Description | Documentation |
| --- | --- | --- |
| `git-commit` | Write commit messages that explain the behavior change, its rationale, implementation decisions, and verified evidence. Draft messages or create local commits on request. | [Usage](skills/git-commit/README.md) · [Skill instructions](skills/git-commit/SKILL.md) |

From the project where you want to use the skills, run the command for the
scope you need. Add `--global` for a user-wide installation. Use `--agent`
to select a specific harness.

```bash
npx skills add tushar-454/AI-Agent-Brain --list
npx skills add tushar-454/AI-Agent-Brain --skill git-commit
npx skills add tushar-454/AI-Agent-Brain --skill '*'
```

The AI Agent Brain installer includes the first-party collection in the
selected harness's native skill directory, alongside the existing rules and
bundled third-party snapshots. Run a newer build or package to update those
bundled copies. If files differ, review the installer conflicts and choose
**Use incoming files** to back them up and apply the new version. Use the
standalone Skills CLI commands when you want to manage these skills separately.

The expected Skills.sh pages after publication and indexing are the
[AI Agent Brain collection](https://skills.sh/tushar-454/ai-agent-brain) and
[`git-commit`](https://skills.sh/tushar-454/ai-agent-brain/git-commit).
[Agent Skills specification](https://agentskills.io/specification) ·
[Skills CLI](https://github.com/vercel-labs/skills) ·
[Add a custom skill](CONTRIBUTING.md#add-a-first-party-skill)

## Manage skills

The bundled skills are available as soon as the selected harness loads its
project folder. Installation uses the bundled snapshot and performs no
Skills CLI downloads or updates. Each checked-in `skills-lock.json` is a
legacy version 1 Skills CLI lock with upstream source, path, and hash
information for 13 of the 16 skills. The supplied hashes are upstream metadata
and may differ from customized bundles. The first-party collection and the
template-only `production-auth-architecture` and `production-stripe-billing`
skills are installed from package files outside that upstream lock.

```bash
npx skills list
npx skills find
npx skills check
npx skills update --project <upstream-skill-name>
npx skills update --project git-commit
npx skills add owner/repo --agent opencode
```

The `git-commit` update command applies to projects where the Skills CLI
installed and recorded the published skill.
Select the relevant Skills CLI agent ID from `opencode`, `claude-code`,
`cursor`, and `antigravity`. The Skills CLI may use a shared
`.agents/skills/` location, so compare its listing with the bundle's native
skills directory and your harness's skill picker. Adding a skill with the
same name as a bundled one can lead to duplicate discoveries or overrides.

Use selective updates only for upstream-managed skills you have reviewed in
a separate checkout. Preserve the custom Caveman Lite, Cavecrew,
Caveman Review, Git Commit, and other modified copies. Treat an unverified
bundled copy as customized until you have compared it with upstream. The
untracked local skills do not participate in upstream updates.

Skills CLI's upstream restoration command is:

```bash
npx skills install --agent opencode --no-frozen-lockfile
```

Run that command in a scratch project or disposable checkout when you want to
compare or restore upstream skills. It can fetch different bytes for locally
modified skills, create shared copies or links, and does not re-create the
exact Agent Brain bundle. The current CLI can migrate legacy version 1 hashes
when restoring in non-frozen mode. Use the matching Agent Brain package
version for the original bundle. Keep project lockfile changes under review.
The legacy `high-end-visual-design` entry points to an upstream path that
has been removed. The Agent Brain bundle still supplies its snapshot.
[Skills CLI command reference](https://github.com/vercel-labs/skills/blob/main/docs/commands.md) ·
[Agent IDs and paths](https://github.com/vercel-labs/skills/blob/main/docs/agents.md) ·
[Skills directory](https://skills.sh/)

## Develop and test

```bash
npm ci
npm run typecheck
npm test
npm run validate:package
npm pack --dry-run
npm pack
```

`src/cli.ts` handles prompts and command options. A typed registry declares the
four template layouts. Project validation, template inventory, and
filesystem planning and installation live in their own modules. The build
compiles the executable and creates a path and content inventory from the
harness templates and `skills/`. The npm package ships both and has a single
runtime dependency, `@clack/prompts`.

The installer tests use isolated project fixtures. Package validation packs a
real tarball, installs it with production dependencies, and checks all four
harnesses through `npx`. npm uses its cache when possible and fetches missing
entries from the registry. With a fully populated cache, run
`npm --offline run validate:package` to check without registry access.
To try the exact artifact yourself, open a scratch directory with a
`package.json` and run:

```bash
npx --yes --package=/absolute/path/ai-agent-brain-0.1.0.tgz ai-agent-brain
```

### Manual installation and older templates

Copy the paths from the table for one harness, including its dot directory
and any root dotfiles. Copy each skill directory from [`skills/`](skills/)
into that harness's native `skills/` directory. Review overlapping
instructions, settings, MCP configuration, and lockfiles before combining
them. Keep your local changes
and approval settings, then open a fresh harness session. Existing
harness guides remain available in the repository.
[Claude Code](https://github.com/tushar-454/AI-Agent-Brain/tree/main/claude) ·
[Google Antigravity](https://github.com/tushar-454/AI-Agent-Brain/tree/main/antigravity)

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


## Publish to npm

The repository has a root MIT license and the npm metadata is currently
`UNLICENSED`. Before a public release, confirm the package license metadata
and verify redistribution terms for each bundled skill and resource.
Retain required attribution and notices, including the bundled
frontend-design license. Skills lockfiles record provenance and hashes.
They do not establish redistribution rights.
[GitHub licensing guidance](https://docs.github.com/en/repositories/managing-your-repositorys-settings-and-features/customizing-your-repository/licensing-a-repository) ·
[npm license metadata](https://docs.npmjs.com/cli/v11/configuring-npm/package-json/#license)

After setting release licensing and confirming access to the package name,
build and inspect the release tarball, then publish that exact file:

```bash
npm view ai-agent-brain --registry=https://registry.npmjs.org
npm ci
npm run typecheck
npm test
npm run validate:package
npm pack --dry-run
npm pack
npm login
npm publish ./ai-agent-brain-0.1.0.tgz --access public
```

A registry 404 means the package currently has no public listing. If the name
is taken before release, choose an available scope and update the package and
installation instructions before publishing.
[npm pack](https://docs.npmjs.com/cli/v11/commands/npm-pack/) ·
[npx execution](https://docs.npmjs.com/cli/v11/commands/npx/) ·
[npm publish](https://docs.npmjs.com/cli/v11/commands/npm-publish/)
