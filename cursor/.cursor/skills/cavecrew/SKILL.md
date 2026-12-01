---
name: cavecrew
description: Plan a focused handoff or compact report when the user requests delegation or a task benefits from isolated investigation, implementation, review, or verification.
---

Follow the project delegation policy and each specialist's native permissions.
For a small direct answer or a straightforward edit, keep work in the primary
session. For an isolated lookup, use built-in discovery when available.

## Handoffs

- **Locate:** Supply the symbol or behavior and the relevant directories.
  Request `path:line`, exact symbol, short evidence, and missing scope. Return
  “No match” with the searched scope if nothing is found.
- **Surgical edit:** Hand the responsible session one or two known files and
  the exact change. Reread the diff and report what changed and how it was
  checked. Return scope expansion, ambiguity, or regression before doing more.
- **Design and build:** Settle disputed architecture with `architect`. Route
  substantial interface or service implementation to `ui-ux` or `backend`.
  Split writes only once ownership and interfaces are clear.
- **Review:** Give `reviewer` a concrete diff, behavior being verified, and
  earlier check results. Ask for evidence and a fix per significant finding.
  Use `caveman-review` for the PR comment format when requested.
- **Verify:** Give `verifier` the exact workspace state and required checks.
  Return only the command, status, decisive diagnostics, and outstanding work.
  The primary routes an unresolved failure to `debugger` when appropriate.

For a broad search, split independent angles such as definitions, callers,
and tests. Avoid repeated searches over the same scope. For a known edit
location, skip redundant discovery. Wait for results that unblock the next
step and preserve full prose for important risk or ambiguity.
