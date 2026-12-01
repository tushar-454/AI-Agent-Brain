import { log, note } from '@clack/prompts';
import { constants } from 'node:fs';
import { access } from 'node:fs/promises';
import { delimiter, isAbsolute, join } from 'node:path';
import { stripVTControlCharacters } from 'node:util';
import type { Harness } from './registry.js';
import { inspect } from './filesystem.js';

export function terminalText(value: string): string {
  return stripVTControlCharacters(value).replace(/[\x00-\x09\x0b-\x1f\x7f-\x9f]/gu, '');
}

export function showConflicts(conflicts: readonly { path: string; reason: string }[], limit: number): void {
  const shown = conflicts.slice(0, limit).map(({ path, reason }) => `  ${terminalText(path)} (${reason})`);
  if (conflicts.length > shown.length) shown.push(`  … and ${conflicts.length - shown.length} more`);
  log.warn(`Configuration conflicts at ${conflicts.length} path(s)\n${shown.join('\n')}`);
}

export function showNextSteps(harness: Harness): void {
  note([
    'npx skills list',
    'npx skills find',
    'npx skills check',
    'npx skills update --project <upstream-skill-name>',
    `npx skills add owner/repo --agent ${harness.skillsAgent}`,
    '',
    `Upstream restore: npx skills experimental_install --agent ${harness.skillsAgent}`,
    'Run restore in a separate checkout to compare upstream copies. It can replace customized skills.',
    'Use selective updates for reviewed upstream skills. See the README for bundled skills and lockfile details.',
  ].join('\n'), 'Manage your skills');
  note(harness.launch, 'Start coding');
}

export async function pythonOnPath(): Promise<boolean> {
  const command = process.platform === 'win32' ? 'python3.exe' : 'python3';
  for (const directory of (process.env.PATH ?? '').split(delimiter)) {
    if (!isAbsolute(directory)) continue;
    const path = join(directory, command);
    try {
      const entry = await inspect(path);
      if (!entry?.isFile() && !entry?.isSymbolicLink()) continue;
      await access(path, constants.X_OK);
      return true;
    } catch {
      // Continue checking PATH without executing a program from the target project.
    }
  }
  return false;
}
