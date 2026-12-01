import type { Stats } from 'node:fs';
import { link, mkdir, open, rmdir, unlink } from 'node:fs/promises';
import { basename, join } from 'node:path';
import { hasCode, inspect, projectPath, readRegular, sameEntry } from './filesystem.js';
import type { Project } from './project.js';
import type { Harness } from './registry.js';
import type { Asset } from './templates.js';

type State = 'new' | 'identical' | 'conflicting';

interface Conflict {
  path: string;
  reason: string;
}

interface Plan {
  project: Project;
  harness: Harness;
  files: Array<{ asset: Asset; state: State }>;
  conflicts: Conflict[];
}

type Destination = { path: string; stat?: Stats } | { conflict: Conflict };

async function assertRoot(project: Project): Promise<void> {
  const current = await inspect(project.root);
  if (!current?.isDirectory() || !sameEntry(current, project.directory)) {
    throw new Error('The project directory changed during installation.');
  }
}

type DirectoryVisitor = (relative: string, absolute: string) => Promise<Stats | undefined>;

async function destination(
  project: Project,
  relative: string,
  visit: DirectoryVisitor = (_, path) => inspect(path),
): Promise<Destination> {
  const path = projectPath(project.root, relative);
  const parts = relative.split('/');
  for (let index = 1; index < parts.length; index++) {
    const parent = parts.slice(0, index).join('/');
    const stat = await visit(parent, projectPath(project.root, parent));
    if (!stat) return { path };
    if (!stat.isDirectory()) {
      return { conflict: { path: parent, reason: stat.isSymbolicLink() ? 'symbolic link' : 'expected a directory' } };
    }
  }
  return { path, stat: await inspect(path) };
}

async function matches(asset: Asset, path: string, stat: Stats): Promise<boolean> {
  if (stat.size !== asset.contents.length) return false;
  if (process.platform !== 'win32' && (stat.mode & asset.executable) !== asset.executable) return false;
  return (await readRegular(path, stat)).equals(asset.contents);
}

export async function planInstallation(project: Project, harness: Harness, assets: readonly Asset[]): Promise<Plan> {
  await assertRoot(project);
  const files: Plan['files'] = [];
  const conflicts = new Map<string, Conflict>();

  for (const asset of assets) {
    const target = await destination(project, asset.path);
    let conflict: Conflict | undefined;
    let state: State = 'new';
    if ('conflict' in target) {
      conflict = target.conflict;
    } else if (target.stat) {
      if (!target.stat.isFile()) {
        conflict = { path: asset.path, reason: target.stat.isSymbolicLink() ? 'symbolic link' : 'expected a regular file' };
      } else if (await matches(asset, target.path, target.stat)) {
        state = 'identical';
      } else {
        conflict = { path: asset.path, reason: 'existing file differs' };
      }
    }
    if (conflict) {
      conflicts.set(conflict.path, conflict);
      state = 'conflicting';
    }
    files.push({ asset, state });
  }

  for (const relative of harness.alternateSettings ?? []) {
    const target = await destination(project, relative);
    if ('conflict' in target) conflicts.set(target.conflict.path, target.conflict);
    else if (target.stat) conflicts.set(relative, { path: relative, reason: 'alternate settings file' });
  }
  return { project, harness, files, conflicts: [...conflicts.values()] };
}

interface Created {
  relative: string;
  stat: Stats;
  asset?: Asset;
}

export async function install(plan: Plan, signal?: AbortSignal): Promise<{ written: number; identical: number }> {
  const { project, harness } = plan;
  if (plan.conflicts.length) throw new Error('Resolve configuration conflicts before installing.');

  const created: Created[] = [];
  const stagingPath = join(project.root, '.ai-agent-brain-installing');
  const busy = 'Another install is running or .ai-agent-brain-installing is left over from an interruption. Check that path before retrying.';
  let staging: { path: string; stat: Stats } | undefined;
  const stagedFiles = new Map<string, Stats>();

  async function assertStaging(directory: { path: string; stat: Stats }): Promise<void> {
    await assertRoot(project);
    const current = await inspect(directory.path);
    if (!current?.isDirectory() || !sameEntry(current, directory.stat)) {
      throw new Error('The temporary installation directory changed.');
    }
  }

  async function cleanStaging(): Promise<void> {
    if (!staging) return;
    await assertStaging(staging);
    for (const [file, stat] of stagedFiles) {
      const current = await inspect(file);
      if (!current) continue;
      if (!sameEntry(current, stat)) throw new Error('A staged file changed.');
      await unlink(file);
    }
    await rmdir(staging.path);
    staging = undefined;
    stagedFiles.clear();
  }

  async function refreshPlan(): Promise<Plan['files']> {
    const refreshed = await planInstallation(project, harness, plan.files.map(({ asset }) => asset));
    if (refreshed.conflicts.length) {
      throw new Error(`Configuration changed after planning at ${refreshed.conflicts.map(({ path }) => path).join(', ')}.`);
    }
    signal?.throwIfAborted();
    return refreshed.files.filter(({ state }) => state === 'new');
  }

  try {
    await assertRoot(project);
    if (await inspect(stagingPath)) throw new Error(busy);
    if (plan.files.every(({ state }) => state === 'identical') && (await refreshPlan()).length === 0) {
      if (await inspect(stagingPath)) throw new Error(busy);
      return { written: 0, identical: plan.files.length };
    }

    // The staging directory also serializes installations that could roll back each other's inputs.
    await assertRoot(project);
    try {
      await mkdir(stagingPath, { mode: 0o700 });
    } catch (error) {
      if (hasCode(error, 'EEXIST')) throw new Error(busy, { cause: error });
      throw error;
    }
    const stagingStat = await inspect(stagingPath);
    if (!stagingStat?.isDirectory()) throw new Error('Could not verify the temporary installation directory.');
    staging = { path: stagingPath, stat: stagingStat };
    const additions = await refreshPlan();

    const ensureDirectory: DirectoryVisitor = async (relative, path) => {
      const existing = await inspect(path);
      if (existing) return existing;
      try {
        await mkdir(path);
      } catch (error) {
        if (!hasCode(error, 'EEXIST')) throw error;
        const concurrent = await inspect(path);
        if (concurrent) return concurrent;
        throw error;
      }
      const stat = await inspect(path);
      if (!stat?.isDirectory()) throw new Error(`Directory changed while creating ${relative}.`);
      created.push({ relative, stat });
      return stat;
    };

    for (const [index, { asset }] of additions.entries()) {
      signal?.throwIfAborted();
      await assertStaging(staging);
      const staged = join(staging.path, String(index));
      const mode = (0o666 & ~process.umask()) | asset.executable;
      const file = await open(staged, 'wx', mode);
      let stat: Stats;
      try {
        stat = await file.stat();
        stagedFiles.set(staged, stat);
        await file.writeFile(asset.contents);
        if (asset.executable && process.platform !== 'win32') await file.chmod(mode);
      } finally {
        await file.close();
      }

      await assertStaging(staging);
      const target = await destination(project, asset.path, ensureDirectory);
      if ('conflict' in target) throw new Error(`Unsafe destination at ${target.conflict.path}.`);
      if (target.stat?.isFile() && await matches(asset, target.path, target.stat)) continue;
      // A hard link publishes the complete file without replacing a path created by another process.
      try {
        await link(staged, target.path);
      } catch (error) {
        if (hasCode(error, 'EXDEV') || hasCode(error, 'ENOTSUP') || hasCode(error, 'EOPNOTSUPP')) {
          throw new Error(`Could not install ${asset.path}. The project and its configuration folders must share a filesystem that supports hard links.`, { cause: error });
        }
        throw error;
      }
      created.push({ relative: asset.path, stat, asset });
    }

    const verified = await planInstallation(project, harness, plan.files.map(({ asset }) => asset));
    const incomplete = verified.files.find(({ state }) => state !== 'identical');
    if (incomplete || verified.conflicts.length) {
      throw new Error(`Configuration changed during installation at ${incomplete?.asset.path ?? verified.conflicts[0]?.path}.`);
    }
    signal?.throwIfAborted();
    await cleanStaging();
    signal?.throwIfAborted();
    const written = created.filter(({ asset }) => asset).length;
    return { written, identical: verified.files.length - written };
  } catch (error) {
    const remaining: string[] = [];
    for (const { relative, stat, asset } of [...created].reverse()) {
      try {
        await assertRoot(project);
        const target = await destination(project, relative);
        if ('conflict' in target) throw new Error('Destination changed.');
        if (!target.stat) continue;
        if (!sameEntry(stat, target.stat)) throw new Error('Destination changed.');
        if (asset) {
          if (!target.stat.isFile() || !await matches(asset, target.path, target.stat)) throw new Error('File changed.');
          await unlink(target.path);
        } else {
          await rmdir(target.path);
        }
      } catch {
        remaining.push(relative);
      }
    }
    try {
      await cleanStaging();
    } catch {
      if (staging) remaining.push(basename(staging.path));
    }

    const message = error instanceof Error ? error.message : String(error);
    const attempted = created.length ? `\nPaths created before the error: ${created.map(({ relative }) => relative).join(', ')}.` : '';
    const recovery = remaining.length
      ? `\nCheck paths left in place: ${remaining.join(', ')}.`
      : created.length ? '\nInstaller-created changes were rolled back.' : '';
    throw new Error(`Installation failed. ${message}${attempted}${recovery}`, { cause: error });
  }
}
