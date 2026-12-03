import assert from 'node:assert/strict';
import { readFile, readdir, stat, unlink } from 'node:fs/promises';
import { dirname, join } from 'node:path';
import { test } from 'node:test';
import { assertInstallation, command, customSkillPaths, fixture, layouts, root, sourcePaths, succeeded } from './helpers.mjs';

const npmCli = process.env.npm_execpath;
const credential = /-----BEGIN (?:[A-Z]+ )*PRIVATE KEY-----|\b(?:AKIA|ASIA)[A-Z0-9]{16}\b|\bgh[pousr]_[A-Za-z0-9]{26,}\b|\bsk-(?:proj-)?[A-Za-z0-9_-]{24,}\b|\bnpm_[A-Za-z0-9]{30,}\b/u;
const workstationPath = /\/(?:home|Users)\/tushar(?:\/|\b)|[A-Z]:\\Users\\tushar(?:\\|\b)/iu;

test('packs the allowlisted runtime and runs the real tarball through npm and npx', { timeout: 120_000 }, async (t) => {
  assert.ok(npmCli, 'Run this test with npm run validate:package.');
  const npxCli = join(dirname(npmCli), 'npx-cli.js');
  const outputDir = await fixture(t, {});
  const pack = (...flags) => JSON.parse(succeeded(command(root, [
    npmCli, 'pack', '--json', '--pack-destination', outputDir, ...flags,
  ])))[0];
  const dry = pack('--dry-run');
  assert.deepEqual(await readdir(outputDir), []);
  const packed = pack();
  const tarball = join(outputDir, packed.filename);
  assert.equal((await stat(tarball)).size, packed.size);
  assert.ok(packed.unpackedSize > packed.size);

  const compiled = (await readdir(join(root, 'src'))).filter((name) => name.endsWith('.ts'))
    .map((name) => 'dist/' + name.replace(/\.ts$/, '.js'));
  const templates = (await Promise.all(Object.keys(layouts).map(async (id) =>
    (await sourcePaths(id)).map((path) => `${id}/${path}`)))).flat();
  const notices = (await readdir(root, { withFileTypes: true })).filter((entry) => entry.isFile() &&
    /^(?:(?:licen[cs]e|copying)(?:\..+)?$|NOTICE)/iu.test(entry.name)).map(({ name }) => name);
  const expected = ['README.md', 'package.json', 'dist/template-inventory.json', ...notices, ...compiled,
    ...templates, ...await customSkillPaths()].sort();
  assert.deepEqual(dry.files.map(({ path }) => path).sort(), expected);
  assert.deepEqual(packed.files.map(({ path }) => path).sort(), expected);
  if (process.platform !== 'win32') {
    assert.ok(packed.files.find(({ path }) => path === 'dist/cli.js').mode & 0o111);
  }

  const host = await fixture(t);
  succeeded(command(host, [npmCli, 'install', '--prefer-offline', '--omit=dev', '--ignore-scripts', '--no-audit',
    '--no-save', '--package-lock=false', tarball]));
  const installedPackage = join(host, 'node_modules', 'ai-agent-brain');
  const bin = await readFile(join(installedPackage, 'dist', 'cli.js'), 'utf8');
  assert.ok(bin.startsWith('#!/usr/bin/env node\n'));
  const metadata = JSON.parse(await readFile(join(installedPackage, 'package.json'), 'utf8'));
  assert.deepEqual(Object.keys(metadata.dependencies), ['@clack/prompts']);
  assert.ok(!(await readdir(join(host, 'node_modules'))).includes('typescript'));
  assert.equal(succeeded(command(host, [npxCli, '--offline', 'ai-agent-brain', '--version'])).trim(), metadata.version);
  for (const path of expected.filter((file) => /\.(?:js|json|mdc?|py|txt)$/iu.test(file))) {
    const contents = await readFile(join(installedPackage, path), 'utf8');
    assert.doesNotMatch(contents, credential, path);
    assert.doesNotMatch(contents, workstationPath, path);
  }

  for (const id of Object.keys(layouts)) {
    const project = await fixture(t, { 'package.json': '{"name":"tarball-consumer"}\n' });
    const run = command(project, [
      npxCli, '--yes', '--prefer-offline', '--package=' + tarball, 'ai-agent-brain', '--harness', id,
    ]);
    const counts = await assertInstallation(project, id);
    assert.match(succeeded(run), /Existing project detected: tarball-consumer/);
    assert.match(run.stdout, new RegExp(`${counts.files} files installed, 0 identical files kept`));
    assert.ok(!(await readdir(project)).includes('node_modules'));
    t.diagnostic(`${id}: ${counts.files} files, ${counts.agents} agents, ${counts.skills} skills`);
  }

  const conflicting = await fixture(t, { 'package.json': '{}', 'AGENTS.md': 'existing instructions' });
  const nonInteractive = command(conflicting, [
    npxCli, '--yes', '--prefer-offline', '--package=' + tarball, 'ai-agent-brain', '--harness', 'cursor',
  ]);
  assert.equal(nonInteractive.status, 1, nonInteractive.output);
  assert.match(nonInteractive.output, /AGENTS.md \(existing file differs\)[\s\S]*Rerun in an interactive terminal/);
  assert.deepEqual((await readdir(conflicting)).sort(), ['AGENTS.md', 'package.json']);
  assert.equal(await readFile(join(conflicting, 'AGENTS.md'), 'utf8'), 'existing instructions');

  const damagedProject = await fixture(t);
  await unlink(join(installedPackage, 'opencode', '.opencode', 'skills', 'shadcn', 'assets', 'shadcn.png'));
  const damaged = command(damagedProject, [join(installedPackage, 'dist', 'cli.js'), '--harness', 'opencode']);
  assert.equal(damaged.status, 1);
  assert.match(damaged.output, /Incomplete package assets/);
  assert.deepEqual(await readdir(damagedProject), ['package.json']);

  await unlink(join(installedPackage, 'skills', 'git-commit', 'references', 'examples.md'));
  const damagedSkill = command(damagedProject, [join(installedPackage, 'dist', 'cli.js'), '--harness', 'claude']);
  assert.equal(damagedSkill.status, 1);
  assert.match(damagedSkill.output, /Incomplete package assets/);
  assert.deepEqual(await readdir(damagedProject), ['package.json']);
  t.diagnostic(`${packed.filename}: ${packed.entryCount} files, ${packed.size} bytes compressed, ${packed.unpackedSize} bytes unpacked`);
});
