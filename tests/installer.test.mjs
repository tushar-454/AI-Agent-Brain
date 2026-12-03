import assert from 'node:assert/strict';
import { spawn, spawnSync } from 'node:child_process';
import fs, { lstat, mkdir, readFile, readdir, readlink, symlink, writeFile } from 'node:fs/promises';
import { syncBuiltinESMExports } from 'node:module';
import { join } from 'node:path';
import { test } from 'node:test';
import { install, planInstallation, planReset } from '../dist/installer.js';
import { validateProject } from '../dist/project.js';
import { harnesses } from '../dist/registry.js';
import { loadTemplate } from '../dist/templates.js';
import { assertInstallation, cliPath, fixture, layouts, manifest, run, succeeded } from './helpers.mjs';

test('requires a manifest in the invocation directory without prompting or writing', async (t) => {
  const parent = await fixture(t, { 'package.json': manifest, 'nested/keep': 'keep' });
  const nested = join(parent, 'nested');
  const result = run(nested);
  assert.equal(result.status, 1);
  assert.match(result.output, /No package.json found.*existing projects.*project root/);
  assert.doesNotMatch(result.output, /Which coding harness/);
  assert.deepEqual(await readdir(nested), ['keep']);
  assert.deepEqual((await readdir(parent)).sort(), ['nested', 'package.json']);
});

test('rejects invalid JSON, non-objects and nonregular project manifests', async (t) => {
  const malformedUtf8 = Buffer.concat([Buffer.from('{"name":"'), Buffer.from([0xff]), Buffer.from('"}')]);
  for (const [text, pattern] of [['{', /invalid JSON/], [malformedUtf8, /invalid JSON/], ['[]', /JSON object/], ['null', /JSON object/]]) {
    const dir = await fixture(t, { 'package.json': text });
    const result = run(dir, '--harness', 'opencode');
    assert.equal(result.status, 1);
    assert.match(result.output, pattern);
    assert.deepEqual(await readdir(dir), ['package.json']);
  }
  const dir = await fixture(t, { 'package.json/file': '{}' });
  const result = run(dir, '--harness', 'opencode');
  assert.equal(result.status, 1);
  assert.match(result.output, /regular file/);
  assert.deepEqual(await readdir(dir), ['package.json']);
});

test('reports a read failure on an unreadable regular manifest', async (t) => {
  const dir = await fixture(t);
  const originalOpen = fs.open;
  t.mock.method(fs, 'open', async (...args) => {
    if (args[0] === join(dir, 'package.json')) throw Object.assign(new Error('Permission denied'), { code: 'EACCES' });
    return originalOpen(...args);
  });
  syncBuiltinESMExports();
  try {
    await assert.rejects(validateProject(dir), /Could not read package.json/);
  } finally {
    t.mock.restoreAll();
    syncBuiltinESMExports();
  }
});

test('infers the package manager without blocking ambiguous or nameless projects', async (t) => {
  const dir = await fixture(t, { 'package.json': '{}', 'bun.lock': '' });
  assert.equal((await validateProject(dir)).packageManager, 'bun');
  await writeFile(join(dir, 'yarn.lock'), '');
  assert.equal((await validateProject(dir)).packageManager, undefined);
  succeeded(run(dir, '--harness', 'claude', '--dry-run'));
});

for (const [id, paths] of Object.entries(layouts)) {
  test(`installs the complete ${id} template and reports actual counts`, async (t) => {
    const original = {
      'package.json': manifest,
      'pnpm-lock.yaml': 'keep lockfile',
      'README.md': 'project docs',
      'src/index.ts': 'export {}',
      [`${paths.at(-1)}/my-local-file.txt`]: 'keep local config',
    };
    const dir = await fixture(t, original);
    const stdout = succeeded(run(dir, '--harness', id));
    const counts = await assertInstallation(dir, id);

    assert.match(stdout, /Existing project detected: example-project \(pnpm\)/);
    assert.match(stdout, new RegExp(`${counts.agents} specialist agents, ${counts.skills} skills`));
    assert.match(stdout, new RegExp(`${counts.files} files installed, 0 identical files kept`));
    assert.match(stdout, /npx skills install --agent \S+ --no-frozen-lockfile/);
    assert.match(stdout, /Installation complete/);
    for (const [path, content] of Object.entries(original)) {
      assert.equal(await readFile(join(dir, path), 'utf8'), content, path);
    }

    const installedPath = join(dir, 'AGENTS.md');
    const before = await lstat(installedPath);
    const repeated = succeeded(run(dir, '--harness', id));
    const after = await lstat(installedPath);
    assert.match(repeated, new RegExp(`0 files installed, ${counts.files} identical files kept`));
    assert.match(repeated, /already up to date/);
    assert.equal(after.mtimeMs, before.mtimeMs);
    assert.equal(after.ino, before.ino);
    assert.ok(!(await readdir(dir)).some((path) => path.startsWith('.ai-agent-brain-')));
  });
}

test('preserves modified config, user lock entries, and another installed harness', async (t) => {
  const dir = await fixture(t, { 'package.json': manifest, 'skills-lock.json': '{"version":1,"skills":{"my-skill":{}}}' });
  const first = run(dir, '--harness', 'cursor');
  assert.equal(first.status, 1);
  assert.match(first.output, /skills-lock.json \(existing file differs\)/);
  assert.match(first.output, /Rerun in an interactive terminal/);
  assert.doesNotMatch(first.output, /Exit without changes/);
  assert.doesNotMatch(first.output, /Installation complete/);
  assert.deepEqual((await readdir(dir)).sort(), ['package.json', 'skills-lock.json']);
  assert.match(await readFile(join(dir, 'skills-lock.json'), 'utf8'), /my-skill/);

  const fresh = await fixture(t);
  succeeded(run(fresh, '--harness', 'opencode'));
  await writeFile(join(fresh, 'AGENTS.md'), 'Existing local instructions');
  const repeat = run(fresh, '--harness', 'opencode');
  assert.equal(repeat.status, 1);
  assert.match(repeat.output, /AGENTS.md \(existing file differs\)/);

  const other = run(fresh, '--harness', 'claude');
  assert.equal(other.status, 1);
  assert.match(other.output, /AGENTS.md/);
  assert.deepEqual((await readdir(fresh)).sort(), ['.opencode', 'AGENTS.md', 'package.json', 'skills-lock.json']);
  assert.equal(await readFile(join(fresh, 'AGENTS.md'), 'utf8'), 'Existing local instructions');
});

test('reports alternate OpenCode config and mismatched destination types in the plan', async (t) => {
  const dir = await fixture(t, { 'package.json': '{}', '.opencode/opencode.jsonc': '{}', 'AGENTS.md/keep': 'keep' });
  const result = run(dir, '--harness', 'opencode', '--dry-run');
  assert.equal(result.status, 1);
  assert.match(result.output, /\.opencode\/opencode\.jsonc \(alternate settings file\)/);
  assert.match(result.output, /AGENTS\.md \(expected a regular file\)/);
  assert.match(result.output, /Conflicts block installation/);
  assert.deepEqual(await readdir(join(dir, '.opencode')), ['opencode.jsonc']);
});

test('supports dry runs, validates harness IDs, and requires a harness without a terminal', async (t) => {
  const dir = await fixture(t);
  assert.match(succeeded(run(dir, '--harness=antigravity', '--dry-run')), /Plan: \d+ new, 0 identical, 0 conflicting/);
  const invalid = run(dir, '--harness', 'other');
  assert.equal(invalid.status, 1);
  assert.match(invalid.output, /Unknown harness "other".*opencode, claude, cursor, antigravity/);
  const nonInteractive = run(dir);
  assert.equal(nonInteractive.status, 1);
  assert.match(nonInteractive.output, /Use --harness <id> in a non-interactive terminal/);
  assert.deepEqual(await readdir(dir), ['package.json']);
});

test('exposes help and version outside a project', async (t) => {
  const dir = await fixture(t, {});
  assert.match(succeeded(run(dir, '--help')), /Usage[\s\S]*--harness <id>.*--dry-run/);
  const metadata = JSON.parse(await readFile(new URL('../package.json', import.meta.url), 'utf8'));
  assert.equal(succeeded(run(dir, '--version')).trim(), metadata.version);
  assert.deepEqual(await readdir(dir), []);
});

test('rejects symbolic links and never follows links outside the project', async (t) => {
  const outside = await fixture(t, { 'external.json': '{}' });
  const dir = await fixture(t, {});
  try {
    await symlink(join(outside, 'external.json'), join(dir, 'package.json'), 'file');
  } catch (error) {
    if (process.platform === 'win32' && error.code === 'EPERM') return t.skip('Creating file symlinks requires Windows privileges.');
    throw error;
  }
  assert.match(run(dir, '--harness', 'opencode').output, /regular file/);
  const project = await fixture(t);
  await symlink(outside, join(project, '.opencode'), 'junction');
  await symlink(join(outside, 'external.json'), join(project, 'AGENTS.md'), 'file');
  const result = run(project, '--harness', 'opencode');
  assert.equal(result.status, 1);
  assert.match(result.output, /\.opencode \(symbolic link\)/);
  assert.match(result.output, /AGENTS\.md \(symbolic link\)/);
  assert.deepEqual(await readdir(outside), ['external.json']);
});

test('rejects traversal, absolute paths and Windows special paths in an installation plan', async (t) => {
  const dir = await fixture(t);
  const project = await validateProject(dir);
  for (const path of ['../escape', '/escape', 'x/../outside', 'x\\..\\outside', 'C:/outside', 'CON.txt', 'x/thing.', 'x//file']) {
    await assert.rejects(planInstallation(project, harnesses[0], [{ path, contents: Buffer.alloc(0), executable: 0 }]),
      /Unsafe relative path/);
  }
  assert.deepEqual(await readdir(dir), ['package.json']);
});

test('preserves executable bits on a template asset and distinguishes missing execute permission', {
  skip: process.platform === 'win32',
}, async (t) => {
  const dir = await fixture(t);
  const project = await validateProject(dir);
  const assets = [{ path: '.opencode/script.sh', contents: Buffer.from('#!/bin/sh\n'), executable: 0o111 }];
  await install(await planInstallation(project, harnesses[0], assets));
  const script = join(dir, assets[0].path);
  assert.equal((await lstat(script)).mode & 0o111, 0o111);
  assert.equal((await planInstallation(project, harnesses[0], assets)).files[0].state, 'identical');
  await fs.chmod(script, 0o644);
  assert.equal((await planInstallation(project, harnesses[0], assets)).files[0].state, 'conflicting');
});

test('rolls back an injected write failure and preserves unrelated files and concurrent changes', async (t) => {
  const dir = await fixture(t, { 'package.json': '{}', 'source.ts': 'source' });
  const harness = harnesses.find(({ id }) => id === 'opencode');
  const plan = await planInstallation(await validateProject(dir), harness, await loadTemplate(harness));
  const link = fs.link;
  let calls = 0;
  t.mock.method(fs, 'link', async (staged, target) => {
    calls++;
    if (calls === 6) {
      await writeFile(join(dir, 'AGENTS.md'), 'concurrent edit');
      await writeFile(join(dir, '.opencode', 'new-local-file'), 'concurrent file');
      throw Object.assign(new Error('simulated disk write failure'), { code: 'ENOSPC' });
    }
    await link(staged, target);
  });
  syncBuiltinESMExports();
  try {
    await assert.rejects(install(plan), /simulated disk write failure[\s\S]*Paths created[\s\S]*Check paths left in place/);
  } finally {
    t.mock.restoreAll();
    syncBuiltinESMExports();
  }
  assert.deepEqual((await readdir(dir)).sort(), ['.opencode', 'AGENTS.md', 'package.json', 'source.ts']);
  assert.deepEqual(await readdir(join(dir, '.opencode')), ['new-local-file']);
  assert.equal(await readFile(join(dir, 'AGENTS.md'), 'utf8'), 'concurrent edit');
  assert.equal(await readFile(join(dir, 'source.ts'), 'utf8'), 'source');
});

test('rechecks a plan before writing and rolls back a cancelled installation', async (t) => {
  const dir = await fixture(t);
  const harness = harnesses[0];
  const assets = await loadTemplate(harness);
  const project = await validateProject(dir);
  const plan = await planInstallation(project, harness, assets);
  await writeFile(join(dir, 'AGENTS.md'), 'created after plan');
  await assert.rejects(install(plan), /Configuration changed after planning at AGENTS.md/);
  assert.deepEqual((await readdir(dir)).sort(), ['AGENTS.md', 'package.json']);

  await fs.unlink(join(dir, 'AGENTS.md'));
  const controller = new AbortController();
  const link = fs.link;
  t.mock.method(fs, 'link', async (staged, target) => {
    await link(staged, target);
    if (target.endsWith('opencode.json')) controller.abort(new Error('cancelled'));
  });
  syncBuiltinESMExports();
  try {
    await assert.rejects(install(plan, controller.signal), /cancelled[\s\S]*rolled back/);
  } finally {
    t.mock.restoreAll();
    syncBuiltinESMExports();
  }
  assert.deepEqual(await readdir(dir), ['package.json']);
});

test('serializes overlapping installs and leaves a complete configuration', async (t) => {
  const dir = await fixture(t);
  const harness = harnesses[0];
  const project = await validateProject(dir);
  const assets = await loadTemplate(harness);
  const initial = await planInstallation(project, harness, assets);
  const writeStarted = Promise.withResolvers();
  const resume = Promise.withResolvers();
  const link = fs.link;
  t.mock.method(fs, 'link', async (staged, target) => {
    await link(staged, target);
    writeStarted.resolve();
    await resume.promise;
  });
  syncBuiltinESMExports();
  const first = install(initial);
  try {
    await Promise.race([writeStarted.promise, first]);
    const overlapping = await planInstallation(project, harness, assets);
    await assert.rejects(install(overlapping), /Another install is running/);
  } finally {
    resume.resolve();
    try {
      await first;
    } finally {
      t.mock.restoreAll();
      syncBuiltinESMExports();
    }
  }
  assert.equal((await first).written, assets.length);
  assert.equal((await assertInstallation(dir, 'opencode')).files, assets.length);
  assert.ok(!(await readdir(dir)).includes('.ai-agent-brain-installing'));
});

const hasLinuxPty = process.platform === 'linux' && spawnSync('script', ['--version'], { encoding: 'utf8' }).status === 0;
const shellQuote = (value) => "'" + value.replaceAll("'", "'\\''") + "'";
function terminal(cwd, steps, ...args) {
  return new Promise((resolve, reject) => {
    const command = [process.execPath, cliPath, ...args].map(shellQuote).join(' ');
    const child = spawn('script', ['-qec', `stty rows 30 cols 100 && ${command}`, '/dev/null'], {
      cwd, env: { ...process.env, TERM: 'xterm', NO_COLOR: '1', FORCE_COLOR: '0' },
      stdio: ['pipe', 'pipe', 'pipe'],
    });
    let output = '';
    let index = 0;
    const timeout = setTimeout(() => {
      child.kill();
      reject(new Error(`Timed out waiting for the interactive CLI.\n${output}`));
    }, 10_000);
    child.stdout.on('data', (chunk) => {
      output += chunk;
      const [expected, key] = steps[index] ?? [];
      if (expected && output.includes(expected)) {
        index++;
        child.stdin.write(key);
      }
    });
    child.stderr.on('data', (chunk) => { output += chunk; });
    child.on('error', (error) => { clearTimeout(timeout); reject(error); });
    child.on('close', (status) => { clearTimeout(timeout); resolve({ status, output }); });
  });
}

test('offers all harnesses in one interactive prompt and accepts keyboard selection', { skip: !hasLinuxPty }, async (t) => {
  const dir = await fixture(t);
  const result = await terminal(dir, [['Google Antigravity', '\x1b[B\r']]);
  assert.equal(result.status, 0, result.output);
  for (const label of ['OpenCode', 'Claude Code', 'Cursor', 'Google Antigravity']) assert.match(result.output, new RegExp(label));
  assert.match(result.output, /Which coding harness do you use\?/);
  assert.match(result.output, /Selected harness: Claude Code/);
  assert.match(result.output, /Installation complete/);
  assert.ok((await lstat(join(dir, 'CLAUDE.md'))).isFile());
});

test('cancels an interactive prompt without writing or reporting success', { skip: !hasLinuxPty }, async (t) => {
  const dir = await fixture(t);
  const result = await terminal(dir, [['Google Antigravity', '\x03']]);
  assert.equal(result.status, 0, result.output);
  assert.match(result.output, /Installation cancelled/);
  assert.doesNotMatch(result.output, /Installation complete/);
  assert.deepEqual(await readdir(dir), ['package.json']);
});

const conflictPrompt = 'Exit without changes';
const resetPrompt = 'Back up these paths and start fresh?';
const up = '\x1b[A';
const down = '\x1b[B';

async function backupDirectory(dir) {
  const entries = (await readdir(dir)).filter((path) => path.startsWith('.ai-agent-brain-backup-'));
  assert.equal(entries.length, 1, entries.join(', '));
  return join(dir, entries[0]);
}

test('keeps current files through the interactive conflict menu', { skip: !hasLinuxPty }, async (t) => {
  const dir = await fixture(t, {
    'package.json': manifest, 'AGENTS.md': 'custom instructions', 'opencode.jsonc': '{/* custom */}',
  });
  const result = await terminal(dir, [[conflictPrompt, `${down}\r`]], '--harness', 'opencode');
  assert.equal(result.status, 0, result.output);
  for (const label of ['Keep current files', 'Use incoming files', 'Start fresh', conflictPrompt]) {
    assert.ok(result.output.includes(label), result.output);
  }
  assert.match(result.output, /2 template files skipped/);
  assert.match(result.output, /Skipped bundled configuration[\s\S]*\.opencode\/opencode.json/);
  assert.equal(await readFile(join(dir, 'AGENTS.md'), 'utf8'), 'custom instructions');
  assert.equal(await readFile(join(dir, 'opencode.jsonc'), 'utf8'), '{/* custom */}');
  assert.ok((await lstat(join(dir, '.opencode', 'agents', 'architect.md'))).isFile());
  await assert.rejects(lstat(join(dir, '.opencode', 'opencode.json')), { code: 'ENOENT' });
  assert.ok(!(await readdir(dir)).some((path) => path.startsWith('.ai-agent-brain-')));
});

test('keeps a conflicting first-party skill intact or installs the incoming version with a backup', async (t) => {
  const skill = '.opencode/skills/git-commit';
  const definition = `${skill}/SKILL.md`;
  const examples = `${skill}/references/examples.md`;
  const local = '---\nname: git-commit\ndescription: My local commit workflow.\n---\n';
  const dir = await fixture(t, { 'package.json': manifest, [definition]: local, [`${skill}/notes.md`]: 'local notes' });
  const project = await validateProject(dir);
  const harness = harnesses[0];
  const assets = await loadTemplate(harness);
  const keep = await install(await planInstallation(project, harness, assets), undefined, { action: 'keep' });
  assert.ok(keep.skipped.includes(examples));
  assert.equal(await readFile(join(dir, definition), 'utf8'), local);
  await assert.rejects(lstat(join(dir, examples)), { code: 'ENOENT' });

  const incoming = await install(await planInstallation(project, harness, assets), undefined, { action: 'incoming' });
  assert.equal(await readFile(join(incoming.backup, definition), 'utf8'), local);
  assert.equal(await readFile(join(dir, `${skill}/notes.md`), 'utf8'), 'local notes');
  await assertInstallation(dir, 'opencode');
});

test('uses incoming files and backs up just the conflicting paths', { skip: !hasLinuxPty }, async (t) => {
  const dir = await fixture(t, {
    'package.json': manifest, 'AGENTS.md': 'my instructions', '.opencode/opencode.jsonc': '{}',
    '.opencode/mine.txt': 'local setting', '.cursor/mine.txt': 'another harness', 'src/index.js': 'source',
  });
  const result = await terminal(dir, [[conflictPrompt, `${up}${up}\r`]], '--harness', 'opencode');
  assert.equal(result.status, 0, result.output);
  assert.match(result.output, /Backup saved at.*\.ai-agent-brain-backup-/);
  assert.match(result.output, /Installation complete/);
  const backup = await backupDirectory(dir);
  assert.deepEqual((await readdir(backup)).sort(), ['.opencode', 'AGENTS.md']);
  assert.equal(await readFile(join(backup, 'AGENTS.md'), 'utf8'), 'my instructions');
  assert.equal(await readFile(join(backup, '.opencode', 'opencode.jsonc'), 'utf8'), '{}');
  assert.equal(await readFile(join(dir, '.opencode', 'mine.txt'), 'utf8'), 'local setting');
  assert.equal(await readFile(join(dir, '.cursor', 'mine.txt'), 'utf8'), 'another harness');
  assert.equal(await readFile(join(dir, 'src', 'index.js'), 'utf8'), 'source');
  await assert.rejects(lstat(join(dir, '.opencode', 'opencode.jsonc')), { code: 'ENOENT' });
  assert.ok((await lstat(join(dir, '.opencode', 'opencode.json'))).isFile());
});

test('previews a reset, then backs up all the registered configuration and installs the selected harness', {
  skip: !hasLinuxPty,
}, async (t) => {
  const original = {
    'AGENTS.md': 'instructions', 'CLAUDE.md': 'Claude instructions', '.mcp.json': 'MCP settings',
    'skills-lock.json': 'lock data', '.agents/custom.md': 'antigravity', '.claude/custom.md': 'claude',
    '.cursor/custom.md': 'cursor', '.opencode/custom.md': 'opencode', '.opencode/opencode.jsonc': 'nested alternate',
    'opencode.json': 'root settings', 'opencode.jsonc': 'root alternate',
  };
  const outside = { 'package.json': manifest, 'package-lock.json': 'npm data', '.codex/config.toml': 'other tool', 'src/index.js': 'source' };
  const dir = await fixture(t, { ...original, ...outside });
  const result = await terminal(dir, [[conflictPrompt, `${up}\r`], [resetPrompt, '\x1b[D\r']], '--harness', 'cursor');
  assert.equal(result.status, 0, result.output);
  const preview = result.output.slice(result.output.indexOf('Start fresh will move'), result.output.indexOf(resetPrompt));
  for (const path of ['AGENTS.md', 'CLAUDE.md', '.mcp.json', 'skills-lock.json', '.agents', '.claude', '.cursor', '.opencode', 'opencode.json', 'opencode.jsonc']) {
    assert.ok(preview.includes(path), preview);
  }
  assert.doesNotMatch(preview, /\.codex|package-lock/);
  const backup = await backupDirectory(dir);
  for (const [path, content] of Object.entries(original)) {
    assert.equal(await readFile(join(backup, path), 'utf8'), content, path);
    if (!['AGENTS.md', 'skills-lock.json'].includes(path)) await assert.rejects(lstat(join(dir, path)), { code: 'ENOENT' });
  }
  for (const [path, content] of Object.entries(outside)) assert.equal(await readFile(join(dir, path), 'utf8'), content, path);
  await assertInstallation(dir, 'cursor');
});

test('defaults to exiting and leaves files untouched when the prompt or reset is cancelled', { skip: !hasLinuxPty }, async (t) => {
  const dir = await fixture(t, { 'package.json': manifest, 'AGENTS.md': 'original' });
  for (const steps of [
    [[conflictPrompt, '\r']], [[conflictPrompt, '\x1b']], [[conflictPrompt, '\x03']],
    [[conflictPrompt, `${up}\r`], [resetPrompt, '\r']],
  ]) {
    const result = await terminal(dir, steps, '--harness', 'cursor');
    assert.equal(result.status, 0, result.output);
    assert.match(result.output, /Installation cancelled/);
    assert.doesNotMatch(result.output, /Backup saved|Installation complete/);
    assert.deepEqual((await readdir(dir)).sort(), ['AGENTS.md', 'package.json']);
    assert.equal(await readFile(join(dir, 'AGENTS.md'), 'utf8'), 'original');
  }
  const dry = await terminal(dir, [], '--harness', 'cursor', '--dry-run');
  assert.equal(dry.status, 1, dry.output);
  assert.match(dry.output, /Conflicts block installation/);
  assert.doesNotMatch(dry.output, /Exit without changes/);
});

test('keep skips a blocked subtree and incoming backs up file and directory symlinks without following them', async (t) => {
  const outside = await fixture(t, { 'outside.txt': 'untouched' });
  const dir = await fixture(t);
  const externalFile = join(outside, 'outside.txt');
  try {
    await symlink(externalFile, join(dir, 'AGENTS.md'), 'file');
  } catch (error) {
    if (process.platform === 'win32' && error.code === 'EPERM') return t.skip('Creating file symlinks requires Windows privileges.');
    throw error;
  }
  await symlink(outside, join(dir, '.opencode'), 'junction');
  const project = await validateProject(dir);
  const harness = harnesses[0];
  const assets = await loadTemplate(harness);
  const keep = await install(await planInstallation(project, harness, assets), undefined, { action: 'keep' });
  assert.equal(keep.written, 1);
  assert.equal(keep.skipped.length, assets.length - 1);
  assert.equal(await readlink(join(dir, 'AGENTS.md')), externalFile);
  const originalLink = await readlink(join(dir, '.opencode'));

  const incoming = await install(await planInstallation(project, harness, assets), undefined, { action: 'incoming' });
  assert.equal(await readlink(join(incoming.backup, 'AGENTS.md')), externalFile);
  assert.equal(await readlink(join(incoming.backup, '.opencode')), originalLink);
  assert.deepEqual(await readdir(outside), ['outside.txt']);
  assert.equal(await readFile(externalFile, 'utf8'), 'untouched');
  await assertInstallation(dir, 'opencode');
});

test('rechecks changed conflicts and the approved reset paths before backing up originals', async (t) => {
  const dir = await fixture(t, { 'package.json': manifest, 'AGENTS.md': 'original', '.cursor/local.md': 'custom' });
  const project = await validateProject(dir);
  const harness = harnesses[0];
  const assets = await loadTemplate(harness);
  const initial = await planInstallation(project, harness, assets);
  await writeFile(join(dir, 'AGENTS.md'), 'newer edits');
  await assert.rejects(install(initial, undefined, { action: 'incoming' }), /changed after planning at AGENTS.md/);
  const plan = await planInstallation(project, harness, assets);
  const paths = await planReset(project);
  await mkdir(join(dir, '.claude'));
  await assert.rejects(install(plan, undefined, { action: 'reset', paths }), /Reset paths changed after review at .claude/);
  assert.equal(await readFile(join(dir, 'AGENTS.md'), 'utf8'), 'newer edits');
  assert.equal(await readFile(join(dir, '.cursor', 'local.md'), 'utf8'), 'custom');
  assert.ok(!(await readdir(dir)).some((path) => path.startsWith('.ai-agent-brain-')));
});

test('incoming replaces a directory at a file path and backs up hard-linked conflicts', async (t) => {
  const dir = await fixture(t, {
    'package.json': manifest, 'AGENTS.md': 'shared original', '.opencode/opencode.json/custom.txt': 'custom data',
  });
  await fs.link(join(dir, 'AGENTS.md'), join(dir, 'skills-lock.json'));
  const project = await validateProject(dir);
  const harness = harnesses[0];
  const plan = await planInstallation(project, harness, await loadTemplate(harness));
  const { backup } = await install(plan, undefined, { action: 'incoming' });
  const instructions = join(backup, 'AGENTS.md');
  assert.equal(await readFile(instructions, 'utf8'), 'shared original');
  assert.equal((await lstat(instructions)).ino, (await lstat(join(backup, 'skills-lock.json'))).ino);
  assert.equal(await readFile(join(backup, '.opencode', 'opencode.json', 'custom.txt'), 'utf8'), 'custom data');
  await assertInstallation(dir, 'opencode');
});

test('restores originals after reset fails and retains originals whose paths have concurrent edits', async (t) => {
  for (const concurrent of [false, true]) {
    const dir = await fixture(t, { 'package.json': manifest, 'AGENTS.md': 'original', '.opencode/local.md': 'custom' });
    const project = await validateProject(dir);
    const harness = harnesses[0];
    const plan = await planInstallation(project, harness, await loadTemplate(harness));
    const paths = await planReset(project);
    const originalLink = fs.link;
    let published = 0;
    t.mock.method(fs, 'link', async (...args) => {
      if (args[0].includes('.ai-agent-brain-installing')) {
        if (++published === 2) throw new Error('injected publish failure');
      } else if (concurrent && args[1] === join(dir, 'AGENTS.md')) {
        await writeFile(args[1], 'concurrent edits', { flag: 'wx' });
      }
      await originalLink(...args);
    });
    syncBuiltinESMExports();
    try {
      await assert.rejects(install(plan, undefined, { action: 'reset', paths }), concurrent
        ? /injected publish failure[\s\S]*AGENTS.md[\s\S]*Backup retained at/
        : /injected publish failure[\s\S]*Changes were rolled back/);
    } finally {
      t.mock.restoreAll();
      syncBuiltinESMExports();
    }
    assert.equal(await readFile(join(dir, 'AGENTS.md'), 'utf8'), concurrent ? 'concurrent edits' : 'original');
    assert.equal(await readFile(join(dir, '.opencode', 'local.md'), 'utf8'), 'custom');
    if (concurrent) assert.equal(await readFile(join(await backupDirectory(dir), 'AGENTS.md'), 'utf8'), 'original');
    else assert.deepEqual((await readdir(dir)).sort(), ['.opencode', 'AGENTS.md', 'package.json']);
  }
});
