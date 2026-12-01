---
description: Run the behavior-focused staged Git commit workflow
---

The user invoked the commit workflow. Load `git-commit` and follow its steps, including checking the staged diff, asking what to stage if it is empty, and verifying with `git log -1` after a commit. If the user requests a draft only, return the message. Do not push as part of this command.

Context: $ARGUMENTS
