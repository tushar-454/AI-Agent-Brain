import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { lstat, mkdir, mkdtemp, readFile, readdir, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { dirname, isAbsolute, join, relative, resolve, sep } from 'node:path';
import { fileURLToPath } from 'node:url';

export const root = fileURLToPath(new URL('../', import.meta.url));
export const cliPath = join(root, 'dist', 'cli.js');
export const manifest = '{"name":"example-project","packageManager":"pnpm@10.0.0"}\n';
export const layouts = {
  opencode: ['AGENTS.md', 'skills-lock.json', '.opencode'],
  claude: ['AGENTS.md', 'CLAUDE.md', '.mcp.json', 'skills-lock.json', '.claude'],
  cursor: ['AGENTS.md', 'skills-lock.json', '.cursor'],
  antigravity: ['AGENTS.md', 'skills-lock.json', '.agents'],
};

export async function fixture(t, initial = { 'package.json': manifest }) {
  const dir = await mkdtemp(join(tmpdir(), 'agent-brain-test-'));
  t.after(() => rm(dir, { recursive: true, force: true }));
  for (const [path, content] of Object.entries(initial)) {
    const full = join(dir, path);
    await mkdir(join(full, '..'), { recursive: true });
    await writeFile(full, content);
  }
  return dir;
}

export function run(cwd, ...args) {
  return command(cwd, [cliPath, ...args]);
}

export function command(cwd, args) {
  const { status, stdout, stderr, error, signal } = spawnSync(process.execPath, args, {
    cwd, encoding: 'utf8', timeout: 45_000, env: { ...process.env, NO_COLOR: '1', FORCE_COLOR: '0' },
  });
  if (error) throw error;
  return { status, output: stdout + stderr, stdout, stderr, signal };
}

export function succeeded(result) {
  assert.equal(result.status, 0, result.output);
  return result.stdout;
}

export async function tree(dir, path) {
  const stat = await lstat(join(dir, path));
  if (stat.isFile()) return [path];
  assert.ok(stat.isDirectory(), path);
  return (await Promise.all((await readdir(join(dir, path))).map((name) =>
    tree(dir, path + '/' + name)))).flat().sort();
}

export async function sourcePaths(id) {
  return (await Promise.all(layouts[id].map((path) => tree(join(root, id), path)))).flat().sort();
}

export function customSkillPaths() {
  return tree(root, 'skills');
}

export async function assertInstallation(project, id) {
  const directory = layouts[id].at(-1);
  const paths = [
    ...(await sourcePaths(id)).map((path) => [path, `${id}/${path}`, project]),
    ...(await customSkillPaths()).map((path) => [
      `${directory}/${path}`, path, join(project, directory, ...path.split('/').slice(0, 2)),
    ]),
  ];
  for (const [path, sourcePath, referenceRoot] of paths) {
    const source = join(root, sourcePath);
    const installed = join(project, path);
    const contents = await readFile(installed);
    assert.deepEqual(contents, await readFile(source), path);
    if (process.platform !== 'win32') {
      assert.equal((await lstat(installed)).mode & 0o111, (await lstat(source)).mode & 0o111, path);
    }
    if (/\.mdc?$/u.test(path)) {
      for (const match of contents.toString().matchAll(/\]\(([^\s)#]+)(?:#[^\s)]*)?\)/gu)) {
        if (/^\w+:|^\//u.test(match[1])) continue;
        const target = resolve(dirname(installed), decodeURIComponent(match[1]));
        const within = relative(referenceRoot, target);
        assert.ok(within !== '..' && !within.startsWith('..' + sep) && !isAbsolute(within), `${path}: ${match[1]}`);
        assert.ok(await lstat(target), `${path}: ${match[1]}`);
      }
    }
  }

  const rootContents = await readdir(project);
  for (const paths of Object.values(layouts)) {
    const other = paths.at(-1);
    if (other !== directory) assert.ok(!rootContents.includes(other), other);
  }
  assert.ok(!rootContents.includes(id), 'no template wrapper folder');
  const agentNames = (await readdir(join(project, directory, 'agents'))).sort();
  assert.deepEqual(agentNames, ['architect.md', 'backend.md', 'debugger.md', 'reviewer.md', 'ui-ux.md', 'verifier.md']);

  const skillDirectories = await readdir(join(project, directory, 'skills'));
  const skillCount = (await Promise.all(skillDirectories.map(async (name) =>
    (await lstat(join(project, directory, 'skills', name, 'SKILL.md'))).isFile()))).filter(Boolean).length;
  const lock = JSON.parse(await readFile(join(project, 'skills-lock.json'), 'utf8'));
  assert.equal(lock.version, 2);
  const firstParty = lock.skills['git-commit'];
  assert.equal(firstParty.source, 'tushar-454/AI-Agent-Brain');
  assert.equal(firstParty.sourceType, 'github');
  assert.equal(firstParty.skillPath, 'skills/git-commit/SKILL.md');
  assert.match(firstParty.commit, /^[0-9a-f]{40}$/u);
  assert.match(firstParty.computedHash, /^[0-9a-f]{64}$/u);
  const opencodeLock = JSON.parse(await readFile(join(root, 'opencode', 'skills-lock.json'), 'utf8'));
  assert.deepEqual(firstParty, opencodeLock.skills['git-commit']);
  for (const name of Object.keys(lock.skills)) assert.ok(skillDirectories.includes(name), name);

  if (id === 'opencode') {
    const config = JSON.parse(await readFile(join(project, directory, 'opencode.json'), 'utf8'));
    for (const path of config.instructions) assert.ok((await lstat(join(project, path))).isFile(), path);
    for (const agent of Object.values(config.agents)) assert.match(agent.model, /^opencode\/[^#]+-free(?:#.*)?$/);
    assert.equal(config.experimental.subagent_depth, 2);
  }
  if (id === 'claude') {
    const frontmatters = await Promise.all(agentNames.map((name) =>
      readFile(join(project, directory, 'agents', name), 'utf8')));
    const hookPaths = frontmatters.flatMap((text) =>
      [...text.matchAll(/\$\{CLAUDE_PROJECT_DIR\}\/([^"\s]+)/g)].map((match) => match[1]));
    assert.ok(hookPaths.length > 0);
    for (const path of hookPaths) assert.ok((await lstat(join(project, path))).isFile(), path);
  }
  return { files: paths.length, agents: agentNames.length, skills: skillCount };
}
