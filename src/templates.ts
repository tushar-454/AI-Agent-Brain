import { createHash } from 'node:crypto';
import { readdir, readFile } from 'node:fs/promises';
import { join } from 'node:path';
import { inspect, jsonObject, projectPath, readRegular } from './filesystem.js';
import { type Harness, packageRoot } from './registry.js';

export interface Asset {
  path: string;
  contents: Buffer;
  executable: number;
  firstPartySkill?: string;
}

const specialists = ['architect', 'ui-ux', 'backend', 'debugger', 'reviewer', 'verifier'];
const privateName = /^(?:node_modules|\.git|\.github|\.npmrc|\.netrc|\.env(?:\..*)?|\.aws|\.ssh|\.cache|\.DS_Store|__pycache__|credentials(?:\..*)?|auth\.json|package-lock\.json|npm-shrinkwrap\.json|pnpm-lock\.yaml|yarn\.lock|bun\.lockb?)$|\.(?:pem|pfx|p12|key|pyc|tmp|log|tgz)$/iu;
const skillName = /^[a-z0-9]+(?:-[a-z0-9]+)*$/u;
const firstPartySkillSource = 'tushar-454/AI-Agent-Brain';

export async function scanTemplate(harness: Harness): Promise<Asset[]> {
  const root = projectPath(packageRoot, harness.template);
  if (!(await inspect(root))?.isDirectory()) {
    throw new Error(`Missing or unsafe package template directory ${harness.template}.`);
  }
  const assets: Asset[] = [];
  const paths = new Set<string>();

  async function collect(source: string, target: string, expected?: 'file' | 'directory', firstPartySkill?: string): Promise<void> {
    const key = target.normalize('NFC').toLowerCase();
    if (paths.has(key)) throw new Error(`Duplicate template path ${target} on case-insensitive filesystems.`);
    paths.add(key);
    if (source.split('/').some((segment) => privateName.test(segment))) {
      throw new Error(`Unexpected private or development path in package assets: ${source}.`);
    }
    const path = projectPath(packageRoot, source);
    const stat = await inspect(path);
    if (stat?.isDirectory() && expected !== 'file') {
      for (const name of (await readdir(path)).sort()) {
        await collect(`${source}/${name}`, `${target}/${name}`, undefined, firstPartySkill);
      }
    } else if (stat?.isFile() && expected !== 'directory') {
      assets.push({ path: target, contents: await readRegular(path, stat), executable: stat.mode & 0o111, firstPartySkill });
    } else {
      throw new Error(`Missing or unsafe package asset ${source}. Templates and skills require real files and directories.`);
    }
  }

  for (const file of [...harness.rootFiles, harness.lockfile]) await collect(`${harness.template}/${file}`, file, 'file');
  await collect(`${harness.template}/${harness.directory}`, harness.directory, 'directory');

  const catalog = join(packageRoot, 'skills');
  if (!(await inspect(catalog))?.isDirectory()) throw new Error('Missing or unsafe package skills directory.');
  const names = (await readdir(catalog)).sort();
  if (names.length === 0) throw new Error('The package skills directory is empty.');
  for (const name of names) {
    if (name.length > 64 || !skillName.test(name)) throw new Error(`Invalid first-party skill directory name ${JSON.stringify(name)}.`);
    const source = `skills/${name}`;
    const target = `${harness.directory}/skills/${name}`;
    if (paths.has(target.toLowerCase())) {
      throw new Error(`First-party skill ${name} conflicts with bundled path ${harness.template}/${target}.`);
    }
    if (!(await inspect(projectPath(packageRoot, source)))?.isDirectory()) {
      throw new Error(`Expected a real first-party skill directory at ${source}.`);
    }
    const definition = await inspect(projectPath(packageRoot, `${source}/SKILL.md`));
    if (!definition?.isFile() || definition.size === 0) throw new Error(`Missing, empty, or unsafe ${source}/SKILL.md.`);
    await collect(source, target, 'directory', target);
  }

  validateTemplate(assets, harness);
  return assets;
}

function validateTemplate(assets: Asset[], harness: Harness): void {
  const files = new Map(assets.map((asset) => [asset.path, asset.contents]));
  function requireAsset(path: string): Buffer {
    const contents = files.get(path);
    if (!contents?.length) throw new Error(`Missing or empty template asset ${harness.template}/${path}.`);
    return contents;
  }

  for (const file of harness.rootFiles) {
    const contents = requireAsset(file);
    if (file.endsWith('.json')) jsonObject(contents, file);
  }
  for (const entry of harness.entryPoints) jsonObject(requireAsset(entry), entry);
  for (const name of specialists) requireAsset(`${harness.directory}/agents/${name}.md`);

  const lock = jsonObject(requireAsset(harness.lockfile), harness.lockfile);
  if (!Number.isInteger(lock.version) || !lock.skills || typeof lock.skills !== 'object' || Array.isArray(lock.skills)) {
    throw new Error(`Invalid bundled ${harness.lockfile} for ${harness.label}.`);
  }
  for (const name of new Set([...Object.keys(lock.skills), 'caveman', 'cavecrew'])) {
    if (assets.some(({ firstPartySkill }) => firstPartySkill === `${harness.directory}/skills/${name}`)) {
      const entry = (lock.skills as Record<string, unknown>)[name];
      if (lock.version !== 2 || !entry || typeof entry !== 'object' || Array.isArray(entry) ||
        !('source' in entry) || entry.source !== firstPartySkillSource ||
        !('sourceType' in entry) || entry.sourceType !== 'github' ||
        !('skillPath' in entry) || entry.skillPath !== `skills/${name}/SKILL.md`) {
        throw new Error(`First-party skill ${name} conflicts with a dependency in ${harness.template}/${harness.lockfile}.`);
      }
    }
    requireAsset(`${harness.directory}/skills/${name}/SKILL.md`);
  }

  if (harness.pythonHook) {
    requireAsset(harness.pythonHook);
    for (const [path, contents] of files) {
      if (!path.startsWith(`${harness.directory}/agents/`)) continue;
      for (const match of contents.toString().matchAll(/\$\{CLAUDE_PROJECT_DIR\}\/([^"\s]+)/gu)) {
        if (match[1]) requireAsset(match[1]);
      }
    }
  }

  if (harness.id === 'opencode') {
    const path = `${harness.directory}/opencode.json`;
    const config = jsonObject(requireAsset(path), path);
    if (!Array.isArray(config.instructions) || config.instructions.length === 0) {
      throw new Error(`Missing rule references in ${path}.`);
    }
    for (const instruction of config.instructions) {
      if (typeof instruction !== 'string') throw new Error(`Invalid rule reference in ${path}.`);
      requireAsset(instruction);
    }
  }
}

export function assetHash(contents: Buffer): string {
  return createHash('sha256').update(contents).digest('hex');
}

export async function loadTemplate(harness: Harness): Promise<Asset[]> {
  const assets = await scanTemplate(harness);
  const inventory = jsonObject(await readFile(join(packageRoot, 'dist', 'template-inventory.json')), 'Template inventory');
  const expected = inventory[harness.id];
  if (!Array.isArray(expected) || expected.length !== assets.length) {
    throw new Error(`Incomplete package assets for ${harness.label}.`);
  }
  for (const [index, asset] of assets.entries()) {
    const entry: unknown = expected[index];
    if (!Array.isArray(entry) || entry[0] !== asset.path || entry[1] !== assetHash(asset.contents) ||
      typeof entry[2] !== 'number' || (entry[2] & 0o111) !== entry[2]) {
      throw new Error(`Package integrity check failed for ${harness.template}/${asset.path}.`);
    }
    // npm and Windows can normalize archive modes. Use the original template mode.
    asset.executable = entry[2];
  }
  return assets;
}

export function countAssets(harness: Harness, assets: readonly Asset[]): Array<[string, number]> {
  const files = assets.map(({ path }) => path);
  const inDirectory = (directory: string) => files.filter((path) => path.startsWith(`${harness.directory}/${directory}/`));
  return [
    ['instruction file', harness.rootFiles.filter((file) => file.endsWith('.md') && files.includes(file)).length],
    ['specialist agent', inDirectory('agents').filter((path) => path.endsWith('.md')).length],
    ['skill', inDirectory('skills').filter((path) => path.split('/').length === 4 && path.endsWith('/SKILL.md')).length],
    ['rule', inDirectory('rules').filter((path) => /\.mdc?$/u.test(path)).length],
    ['command', inDirectory('commands').filter((path) => path.endsWith('.md')).length],
    ['workflow', inDirectory('workflows').filter((path) => path.endsWith('.md')).length],
    ['configuration file', [...harness.entryPoints, ...harness.rootFiles.filter((file) => file.endsWith('.json'))]
      .filter((path) => files.includes(path)).length],
    ['hook', inDirectory('hooks').length],
    ['skills lockfile', Number(files.includes(harness.lockfile))],
  ];
}
