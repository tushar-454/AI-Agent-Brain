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
6. Run `npm test` and `npm run validate:package`. In a scratch project with a
   `package.json`, run `node /path/to/AI-Agent-Brain/dist/cli.js --harness claude`
   and verify the new skill and its resources in `.claude/skills/`. Repeat the
   command to check that the files are recognized as identical.
7. Review, commit, and push the changes manually. Verify the published catalog
   with `npx skills add tushar-454/AI-Agent-Brain --list`, then install the new
   skill from the same repository with `--skill <new-skill-name>`.

Keep published first-party sources under `skills/`. Keep third-party sources
and hashes in the existing harness lockfiles, with any bundled snapshots in
their harness templates.
