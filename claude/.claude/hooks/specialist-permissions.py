"""Restrict specialist delegation and shell commands in Claude Code."""

import json
import re
import sys
from pathlib import Path

GIT_READ = {
    "git -c core.fsmonitor=false --no-optional-locks status --short",
    "git -c core.fsmonitor=false --no-optional-locks --no-pager diff --no-ext-diff --no-textconv",
    "git -c core.fsmonitor=false --no-optional-locks --no-pager diff --no-ext-diff --no-textconv --staged",
}
CHECK = re.compile(
    r"(?:npm|pnpm|yarn|bun) (?:test|run (?:format:check|typecheck|lint|test|build))"
    r"|(?:python3? -m )?pytest"
    r"|npm ls --depth=0|pnpm list --depth=0|\./node_modules/\.bin/tsc --noEmit"
    r"|go (?:test|vet) \./\.\.\."
    r"|cargo (?:test|check|fmt --check)"
    r"|\./gradlew (?:test|check)"
    r"|dotnet (?:test|build) --no-restore"
)
FORMATTER = re.compile(
    r"(?:pnpm exec prettier|\./node_modules/\.bin/prettier)"
    r" --(?P<operation>check|write) --(?P<paths>(?: [\w./-]+)+)"
)


def decision(event, mode, allowed_targets):
    tool = event["tool_name"]
    arguments = event["tool_input"]
    if mode == "agent" and tool in {"Agent", "Task"}:
        if arguments.get("subagent_type") in allowed_targets:
            return None
        return "deny", "Use the configured child roles or return a request to the primary."
    if tool != "Bash":
        return "deny", "This tool is outside the specialist policy."

    command = arguments.get("command", "")
    if arguments.get("dangerouslyDisableSandbox"):
        return "deny", "Specialist checks use the inherited sandbox."
    if command in GIT_READ and mode == "git-read":
        return None
    if mode == "checks":
        if CHECK.fullmatch(command):
            return None
        match = FORMATTER.fullmatch(command)
        if match:
            paths = match["paths"].split()
            if all(not path.startswith(("/", "-")) and
                   all(part not in {"", ".", ".."} for part in path.split("/"))
                   for path in paths):
                if match["operation"] == "write":
                    cwd = Path(event["cwd"]).resolve()
                    files = [(cwd / path).resolve() for path in paths]
                    if all(path.is_relative_to(cwd) and path.is_file() for path in files):
                        return "ask", "Confirm these are the explicitly assigned files."
                    return "deny", "Formatting writes require existing local files."
                return None
    return "deny", "Use an approved local check or return the command to the primary."


if __name__ == "__main__":
    mode, *targets = sys.argv[1:]
    result = decision(json.load(sys.stdin), mode, targets)
    if result:
        effect, reason = result
        print(json.dumps({"hookSpecificOutput": {
            "hookEventName": "PreToolUse",
            "permissionDecision": effect,
            "permissionDecisionReason": reason,
        }}))
