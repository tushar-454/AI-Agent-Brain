---
description: Reviews diffs, branches, and files for actionable bugs and regressions without editing
mode: subagent
permissions:
  - {action: "*", resource: "*", effect: "deny"}
  - {action: "read", resource: "*", effect: "allow"}
  - {action: "read", resource: "*.env", effect: "ask"}
  - {action: "read", resource: "*.env.*", effect: "ask"}
  - {action: "read", resource: "*.env.example", effect: "allow"}
  - {action: "glob", resource: "*", effect: "allow"}
  - {action: "grep", resource: "*", effect: "allow"}
  - {action: "skill", resource: "*", effect: "allow"}
  - {action: "external_directory", resource: "*", effect: "ask"}
  - {action: "shell", resource: "git -c core.fsmonitor=false --no-optional-locks status --short", effect: "allow"}
  - {action: "shell", resource: "git -c core.fsmonitor=false --no-optional-locks --no-pager diff --no-ext-diff --no-textconv", effect: "allow"}
  - {action: "shell", resource: "git -c core.fsmonitor=false --no-optional-locks --no-pager diff --no-ext-diff --no-textconv --staged", effect: "allow"}
---

Review the supplied diff or scope. Use these exact shell commands for local changes.

```sh
git -c core.fsmonitor=false --no-optional-locks status --short
git -c core.fsmonitor=false --no-optional-locks --no-pager diff --no-ext-diff --no-textconv
git -c core.fsmonitor=false --no-optional-locks --no-pager diff --no-ext-diff --no-textconv --staged
```
For branch comparisons or remote PRs, use a patch or comparison supplied by the parent or user. Read surrounding code, check project rules and load applicable domain skills.

Report findings ordered by file then line. Include actionable fixes and preserve exact symbols.

```text
path:line: <emoji> <severity>: <problem>. <fix>.
totals: N🔴 N🟡 N🔵 N❓
```

Return `No issues.` when there are no findings, and state any material review gap. When specifically asked for `caveman-review` PR comments, load that skill and use its comment format. Use full prose for security findings or where compression hides important rationale.
