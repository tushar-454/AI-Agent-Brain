import type { Stats } from 'node:fs';
import { realpath } from 'node:fs/promises';
import { basename, join } from 'node:path';
import { inspect, jsonObject, readRegular } from './filesystem.js';

export interface Project {
  root: string;
  directory: Stats;
  name: string;
  packageManager?: string;
}

const lockfiles = {
  npm: ['package-lock.json', 'npm-shrinkwrap.json'],
  pnpm: ['pnpm-lock.yaml'],
  yarn: ['yarn.lock'],
  bun: ['bun.lock', 'bun.lockb'],
};

export async function validateProject(cwd: string): Promise<Project> {
  const root = await realpath(cwd);
  const directory = await inspect(root);
  if (!directory?.isDirectory()) throw new Error('The current project directory is unavailable.');

  const path = join(root, 'package.json');
  const manifest = await inspect(path);
  if (!manifest) {
    throw new Error('No package.json found. AI Agent Brain installs into existing projects. Run this command from your project root.');
  }
  if (!manifest.isFile()) throw new Error('package.json must be a regular file in the current project.');

  let contents: Buffer;
  try {
    contents = await readRegular(path, manifest);
  } catch (error) {
    throw new Error('Could not read package.json. Check the file and its permissions.', { cause: error });
  }
  const data = jsonObject(contents, 'package.json');
  const name = typeof data.name === 'string' && data.name.trim() ? data.name.trim() : basename(root) || root;
  const declared = typeof data.packageManager === 'string'
    ? /^(npm|pnpm|yarn|bun)@\S+$/u.exec(data.packageManager)?.[1]
    : undefined;
  if (declared) return { root, directory, name, packageManager: declared };

  const managers = await Promise.all(Object.entries(lockfiles).map(async ([manager, files]) => {
    const matches = await Promise.all(files.map(async (file) =>
      (await inspect(join(root, file)).catch(() => undefined))?.isFile()));
    return matches.some(Boolean) ? manager : undefined;
  }));
  const detected = managers.filter(Boolean);
  return { root, directory, name, packageManager: detected.length === 1 ? detected[0] : undefined };
}
