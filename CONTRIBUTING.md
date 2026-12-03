# Contributing

## Add a first-party skill

1. Create `skills/<new-skill-name>/` and add `SKILL.md`. Set its YAML `name`
   to the directory name and give it a `description` that explains when to use
   it. Use a name distinct from the existing catalog and bundled dependencies.
2. Include any references, scripts, assets, examples, and license notices the
   skill uses. Keep relative links within the skill directory and preserve
   executable bits on scripts. Create supporting directories only as needed.

   ```text
   skills/
   └── example-skill/
       ├── SKILL.md
       ├── references/
       ├── scripts/
       └── assets/
   ```

3. Validate the skill against the [Agent Skills specification](https://agentskills.io/specification).
   The official [reference validator](https://github.com/agentskills/agentskills/tree/main/skills-ref)
   runs as `skills-ref validate skills/<new-skill-name>` once installed.
4. From the AI Agent Brain root, run `npx skills add . --list` and verify that
   the new skill and the other catalog entries are the entire default list.
   The harness templates live under their own directories, outside the CLI's
   default root-level search. `--full-depth` also searches for template
   skills. Use the default discovery command to check the published catalog.
   [Skills CLI discovery rules](https://github.com/vercel-labs/skills/blob/main/docs/creating-skills.md#skill-discovery)
5. Add a row to the [Custom Agent Skills catalog](README.md#custom-agent-skills).
6. Review, commit, and push the canonical skill to GitHub. Verify discovery
   with `npx skills add tushar-454/AI-Agent-Brain --list`.
7. Generate and validate the lock entry using the workflow below.

## Add or refresh a first-party lock entry

After publishing the intended changes under `skills/<skill-name>/`, use a
fresh scratch project. Set `DISABLE_TELEMETRY=1` for test runs and run the
official CLI with the name of the skill you are adding or updating.

```bash
npx skills@latest add tushar-454/AI-Agent-Brain --skill git-commit --agent codex --yes
```

Copy that skill's complete entry from the generated version 2
`skills-lock.json` into the `skills` object in each applicable harness
template. These checked-in lockfiles are the sources for the CLI and npm
package. Use the generated `commit` and `computedHash` as a pair. When
refreshing a pin, verify that the published skill files include the intended
change and replace only that skill's entry.

In a second scratch project, use the new entry on its own and run
`npx skills install --frozen-lockfile`. Check `.agents/skills/` for
`SKILL.md` and all referenced files. Then copy the full harness lockfile
to a fresh scratch project and run `npx skills install` to check restoration
alongside the existing skills. Run `npm run typecheck`, `npm test`, and
`npm run validate:package` before committing the harness changes. Follow the
[npm release instructions](README.md#publish-to-npm) to publish them separately.
