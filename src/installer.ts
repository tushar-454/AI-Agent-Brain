import type { Stats } from 'node:fs';
import { link, mkdir, mkdtemp, open, rename, rmdir, unlink } from 'node:fs/promises';
import { basename, join } from 'node:path';
import { hasCode, inspect, projectPath, readRegular, sameEntry } from './filesystem.js';
import type { Project } from './project.js';
import { resetPaths, type Harness } from './registry.js';
import type { Asset } from './templates.js';

type State = 'new' | 'identical' | 'conflicting';

interface Conflict {
  path: string;
  reason: string;
  stat: Stats;
  alternate?: true;
}

interface Plan {
  project: Project;
  harness: Harness;
  files: Array<{ asset: Asset; state: State }>;
  conflicts: Conflict[];
}

type Destination = { path: string; stat?: Stats; parents: Stats[] } | { conflict: Conflict };
type ResetPath = { path: string; stat?: Stats };
export type Resolution = { action: 'keep' | 'incoming' } | { action: 'reset'; paths: ResetPath[] };

async function assertRoot(project: Project): Promise<void> {
  const current = await inspect(project.root);
  if (!current?.isDirectory() || !sameEntry(current, project.directory)) {
    throw new Error('The project directory changed during installation.');
  }
}

type DirectoryVisitor = (relative: string, absolute: string) => Promise<Stats | undefined>;

async function destination(
  root: string,
  relative: string,
  visit: DirectoryVisitor = (_, path) => inspect(path),
): Promise<Destination> {
  const path = projectPath(root, relative);
  const parts = relative.split('/');
  const parents: Stats[] = [];
  for (let index = 1; index < parts.length; index++) {
    const parent = parts.slice(0, index).join('/');
    const stat = await visit(parent, projectPath(root, parent));
    if (!stat) return { path, parents };
    if (!stat.isDirectory()) {
      return { conflict: { path: parent, reason: stat.isSymbolicLink() ? 'symbolic link' : 'expected a directory', stat } };
    }
    parents.push(stat);
  }
  return { path, stat: await inspect(path), parents };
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
    const target = await destination(project.root, asset.path);
    let conflict: Conflict | undefined;
    let state: State = 'new';
    if ('conflict' in target) {
      conflict = target.conflict;
    } else if (target.stat) {
      if (!target.stat.isFile()) {
        conflict = { path: asset.path, reason: target.stat.isSymbolicLink() ? 'symbolic link' : 'expected a regular file', stat: target.stat };
      } else if (await matches(asset, target.path, target.stat)) {
        state = 'identical';
      } else {
        conflict = { path: asset.path, reason: 'existing file differs', stat: target.stat };
      }
    }
    if (conflict) {
      conflicts.set(conflict.path, conflict);
      state = 'conflicting';
    }
    files.push({ asset, state });
  }

  for (const relative of harness.alternateSettings?.paths ?? []) {
    const target = await destination(project.root, relative);
    if ('conflict' in target) conflicts.set(target.conflict.path, target.conflict);
    else if (target.stat) conflicts.set(relative, { path: relative, reason: 'alternate settings file', stat: target.stat, alternate: true });
  }
  return { project, harness, files, conflicts: [...conflicts.values()] };
}

export async function planReset(project: Project): Promise<ResetPath[]> {
  await assertRoot(project);
  return Promise.all(resetPaths.map(async (path) => ({ path, stat: await inspect(projectPath(project.root, path)) })));
}

function unchanged(expected?: Stats, current?: Stats): boolean {
  if (!expected || !current) return expected === current;
  return sameEntry(expected, current) && expected.mode === current.mode && expected.size === current.size &&
    expected.mtimeMs === current.mtimeMs && expected.ctimeMs === current.ctimeMs;
}

function changedConflicts(previous: readonly Conflict[], current: readonly Conflict[]): string[] {
  const expected = new Map(previous.map((entry) => [entry.path, entry]));
  const changed: string[] = [];
  for (const { path, reason, stat } of current) {
    const before = expected.get(path);
    if (before?.reason !== reason || !unchanged(before.stat, stat)) changed.push(path);
    expected.delete(path);
  }
  return [...changed, ...expected.keys()];
}

function backupPaths(entries: readonly ResetPath[]): Array<{ path: string; stat: Stats }> {
  const existing = new Set(entries.filter(({ stat }) => stat).map(({ path }) => path));
  return entries.flatMap(({ path, stat }) => {
    if (!stat) return [];
    for (let slash = path.indexOf('/'); slash !== -1; slash = path.indexOf('/', slash + 1)) {
      if (existing.has(path.slice(0, slash))) return [];
    }
    return [{ path, stat }];
  });
}

interface Created {
  relative: string;
  stat: Stats;
  asset?: Asset;
}

interface InstallResult {
  written: number;
  identical: number;
  skipped: string[];
  backup?: string;
}

export async function install(plan: Plan, signal?: AbortSignal, resolution?: Resolution): Promise<InstallResult> {
  const { project, harness } = plan;
  if (plan.conflicts.length && !resolution) throw new Error('Resolve configuration conflicts before installing.');

  const created: Created[] = [];
  const stagingPath = join(project.root, '.ai-agent-brain-installing');
  const busy = 'Another install is running or .ai-agent-brain-installing is left over from an interruption. Check that path before retrying.';
  let staging: { path: string; stat: Stats } | undefined;
  const stagedFiles = new Map<string, Stats>();
  let backup: { path: string; stat: Stats } | undefined;
  const backupDirectories: Created[] = [];
  const moved: Array<{ relative: string; stat: Stats; parents: Stats[] }> = [];
  const assets = plan.files.map(({ asset }) => asset);

  async function assertDirectory(directory: { path: string; stat: Stats }, label: string): Promise<void> {
    await assertRoot(project);
    const current = await inspect(directory.path);
    if (!current?.isDirectory() || !sameEntry(current, directory.stat)) {
      throw new Error(`The ${label} directory changed.`);
    }
  }

  async function cleanStaging(): Promise<void> {
    if (!staging) return;
    await assertDirectory(staging, 'temporary installation');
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

  async function recheck(expected: readonly Conflict[]): Promise<Plan> {
    const refreshed = await planInstallation(project, harness, assets);
    const changed = changedConflicts(expected, refreshed.conflicts);
    if (changed.length) throw new Error(`Configuration changed after planning at ${changed.join(', ')}. Rerun to review it.`);
    signal?.throwIfAborted();
    return refreshed;
  }

  async function moveToBackup(entries: readonly ResetPath[]): Promise<void> {
    const paths = backupPaths(entries);
    if (!paths.length) return;
    const movedLinks = new Map<string, Stats>();

    await assertRoot(project);
    const timestamp = new Date().toISOString().replace(/[:.]/gu, '-');
    const path = await mkdtemp(join(project.root, `.ai-agent-brain-backup-${timestamp}-`));
    const stat = await inspect(path);
    if (!stat?.isDirectory()) throw new Error(`Could not verify backup directory at ${path}.`);
    backup = { path, stat };

    const ensureBackupDirectory: DirectoryVisitor = async (relative, absolute) => {
      const expected = backupDirectories.find((entry) => entry.relative === relative);
      if (expected) {
        await assertDirectory({ path: absolute, stat: expected.stat }, 'backup');
        return expected.stat;
      }
      await mkdir(absolute, { mode: 0o700 });
      const stat = await inspect(absolute);
      if (!stat?.isDirectory()) throw new Error(`Could not verify backup directory at ${absolute}.`);
      backupDirectories.push({ relative, stat });
      return stat;
    };

    for (const { path: relative, stat } of paths) {
      signal?.throwIfAborted();
      await assertDirectory(backup, 'backup');
      const target = await destination(backup.path, relative, ensureBackupDirectory);
      if ('conflict' in target || target.stat) throw new Error(`Backup destination changed at ${relative}.`);
      const source = await destination(project.root, relative);
      // Moving one name of a hard-linked file can change the timestamps of its other names.
      const linkKey = stat.nlink > 1 && !stat.isDirectory() ? `${stat.dev}:${stat.ino}` : undefined;
      const expected = (linkKey && movedLinks.get(linkKey)) || stat;
      if ('conflict' in source || !unchanged(expected, source.stat)) {
        throw new Error(`Configuration changed after planning at ${relative}. Rerun to review it.`);
      }
      await rename(source.path, target.path);
      moved.push({ relative, stat, parents: source.parents });
      if (linkKey) {
        const current = await inspect(target.path);
        if (!current || !sameEntry(stat, current) || current.mtimeMs !== stat.mtimeMs ||
          current.mode !== stat.mode || current.size !== stat.size) throw new Error(`Backup changed at ${relative}.`);
        movedLinks.set(linkKey, current);
      }
    }
  }

  async function restoreBackup(remaining: string[]): Promise<void> {
    if (!backup) return;
    let restored = true;
    for (const { relative, stat, parents } of [...moved].reverse()) {
      try {
        await assertDirectory(backup, 'backup');
        const original = await destination(backup.path, relative);
        const target = await destination(project.root, relative);
        if ('conflict' in original || !original.stat || !sameEntry(original.stat, stat) ||
          'conflict' in target || target.stat || target.parents.length !== parents.length ||
          !target.parents.every((parent, index) => sameEntry(parent, parents[index]!))) {
          throw new Error('Backup or restore destination changed.');
        }
        if (stat.isFile()) {
          await link(original.path, target.path);
          await unlink(original.path);
        } else {
          await rename(original.path, target.path);
        }
      } catch {
        remaining.push(relative);
        restored = false;
      }
    }
    if (!restored) return;
    try {
      await assertDirectory(backup, 'backup');
      for (const { relative, stat } of [...backupDirectories].reverse()) {
        const directory = await destination(backup.path, relative);
        if ('conflict' in directory || !directory.stat || !sameEntry(stat, directory.stat)) {
          throw new Error('Backup directory changed.');
        }
        await rmdir(directory.path);
      }
      await rmdir(backup.path);
      backup = undefined;
    } catch {
      // Keep the backup location in the error if cleanup could not finish.
    }
  }

  try {
    await assertRoot(project);
    if (await inspect(stagingPath)) throw new Error(busy);
    if (!resolution && plan.files.every(({ state }) => state === 'identical') &&
      (await recheck([])).files.every(({ state }) => state === 'identical')) {
      if (await inspect(stagingPath)) throw new Error(busy);
      return { written: 0, identical: plan.files.length, skipped: [] };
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
    let refreshed = await recheck(plan.conflicts);
    if (resolution?.action === 'reset') {
      const current = await planReset(project);
      const reviewed = resolution.paths;
      const changed = current.filter(({ path, stat }, index) =>
        reviewed[index]?.path !== path || !unchanged(reviewed[index]?.stat, stat));
      if (changed.length || reviewed.length !== current.length) {
        throw new Error(`Reset paths changed after review${changed.length ? ` at ${changed.map(({ path }) => path).join(', ')}` : ''}. Rerun to review them.`);
      }
      await moveToBackup(current);
      refreshed = await recheck([]);
    } else if (resolution?.action === 'incoming') {
      await moveToBackup(refreshed.conflicts);
      refreshed = await recheck([]);
    }

    const keep = resolution?.action === 'keep';
    const alternate = keep && refreshed.conflicts.some(({ alternate }) => alternate)
      ? harness.alternateSettings?.canonical : undefined;
    const conflictingSkills = new Set(refreshed.files.filter(({ asset, state }) =>
      keep && asset.firstPartySkill && state === 'conflicting').map(({ asset }) => asset.firstPartySkill));
    const skipped = new Set(refreshed.files.filter(({ asset, state }) =>
      keep && (state === 'conflicting' || (state === 'new' &&
        (asset.path === alternate || conflictingSkills.has(asset.firstPartySkill))))).map(({ asset }) => asset.path));
    const additions = refreshed.files.filter(({ asset, state }) => state === 'new' && !skipped.has(asset.path));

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
      await assertDirectory(staging, 'temporary installation');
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

      await assertDirectory(staging, 'temporary installation');
      const target = await destination(project.root, asset.path, ensureDirectory);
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

    const verified = await planInstallation(project, harness, assets);
    const incomplete = verified.files.find(({ asset, state }) => state !== 'identical' && !skipped.has(asset.path));
    const changed = changedConflicts(keep ? refreshed.conflicts : [], verified.conflicts);
    if (incomplete || changed.length) {
      throw new Error(`Configuration changed during installation at ${incomplete?.asset.path ?? changed[0]}.`);
    }
    signal?.throwIfAborted();
    await cleanStaging();
    const written = created.filter(({ asset }) => asset).length;
    return { written, identical: verified.files.length - written - skipped.size, skipped: [...skipped], backup: backup?.path };
  } catch (error) {
    const remaining: string[] = [];
    for (const { relative, stat, asset } of [...created].reverse()) {
      try {
        await assertRoot(project);
        const target = await destination(project.root, relative);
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
    await restoreBackup(remaining);
    try {
      await cleanStaging();
    } catch {
      if (staging) remaining.push(basename(staging.path));
    }

    const message = error instanceof Error ? error.message : String(error);
    const attempted = created.length ? `\nPaths created before the error: ${created.map(({ relative }) => relative).join(', ')}.` : '';
    const recovery = remaining.length
      ? `\nCheck paths left in place: ${remaining.join(', ')}.`
      : created.length || moved.length ? '\nChanges were rolled back.' : '';
    const backupLocation = backup ? `\nBackup retained at ${backup.path}.` : '';
    throw new Error(`Installation failed. ${message}${attempted}${recovery}${backupLocation}`, { cause: error });
  }
}
