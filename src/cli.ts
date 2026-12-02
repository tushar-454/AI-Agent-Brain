#!/usr/bin/env node
import { cancel, confirm, intro, isCancel, log, outro, select } from '@clack/prompts';
import { readFile } from 'node:fs/promises';
import { join } from 'node:path';
import { parseArgs } from 'node:util';
import { jsonObject } from './filesystem.js';
import { install, planInstallation, planReset, type Resolution } from './installer.js';
import { pythonOnPath, showConflicts, showNextSteps, terminalText } from './logger.js';
import { validateProject } from './project.js';
import { harnesses, packageRoot } from './registry.js';
import { countAssets, loadTemplate } from './templates.js';

const ids = harnesses.map(({ id }) => id).join(', ');
const question = 'Which coding harness do you use?';
const unchanged = 'Installation cancelled. Your project is unchanged.';

async function chooseResolution(project: Awaited<ReturnType<typeof validateProject>>): Promise<Resolution | undefined> {
  const selected = await select<Resolution['action'] | 'exit'>({
    message: 'How should AI Agent Brain resolve these conflicts?',
    initialValue: 'exit',
    options: [
      { value: 'keep', label: 'Keep current files', hint: 'Keep your configuration and install missing files that can coexist' },
      { value: 'incoming', label: 'Use incoming files', hint: 'Back up the conflicting paths and use the bundled versions' },
      { value: 'reset', label: 'Start fresh', hint: 'Back up all supported harness configuration and install the selected harness' },
      { value: 'exit', label: 'Exit without changes' },
    ],
  });
  if (isCancel(selected) || selected === 'exit') return;
  if (selected !== 'reset') return { action: selected };

  const paths = await planReset(project);
  const existing = paths.filter(({ stat }) => stat).map(({ path }) => `  ${terminalText(path)}`);
  log.warn(`Start fresh will move these paths to a backup, including any custom files in these directories.\n${existing.join('\n')}`);
  const proceed = await confirm({ message: 'Back up these paths and start fresh?', initialValue: false });
  if (proceed === true) return { action: 'reset', paths };
}

async function main(args: string[]): Promise<number> {
  // Package information is available from any directory.
  if (args.length === 1 && args[0] === '--help') {
    console.log(`AI Agent Brain installs project-local coding agent configuration.

Usage
  ai-agent-brain [--harness <id>] [--dry-run]
  ai-agent-brain --help
  ai-agent-brain --version

Harness IDs: ${ids}
Run from an existing project root containing package.json.
Use --harness in non-interactive environments. Dry runs show the plan without writing files.
When conflicts are found in a terminal, you can keep current files, use incoming
files, start fresh, or exit. Replaced configuration is saved under .ai-agent-brain-backup-*.`);
    return 0;
  }
  if (args.length === 1 && args[0] === '--version') {
    const manifest = jsonObject(await readFile(join(packageRoot, 'package.json')), 'Installer package.json');
    console.log(manifest.version);
    return 0;
  }

  const project = await validateProject(process.cwd());
  const { values } = parseArgs({
    args,
    options: {
      harness: { type: 'string' },
      'dry-run': { type: 'boolean', default: false },
    },
  });
  const canPrompt = process.stdin.isTTY && process.stdout.isTTY;
  let harness = harnesses.find(({ id }) => id === values.harness);
  if (values.harness !== undefined && !harness) {
    throw new Error(`Unknown harness ${JSON.stringify(values.harness)}. Supported IDs: ${ids}.`);
  }
  if (!harness && !canPrompt) throw new Error(`Use --harness <id> in a non-interactive terminal. Supported IDs: ${ids}.`);

  intro('AI Agent Brain');
  const projectName = terminalText(project.name).replace(/\s+/gu, ' ').slice(0, 120);
  log.success(`Existing project detected: ${projectName}${project.packageManager ? ` (${project.packageManager})` : ''}`);

  if (!harness) {
    const selected = await select({
      message: question,
      options: harnesses.map((entry) => ({ value: entry, label: entry.label })),
    });
    if (isCancel(selected)) {
      cancel(unchanged);
      return 0;
    }
    harness = selected;
  }

  log.success(`Selected harness: ${harness.label}`);
  const assets = await loadTemplate(harness);
  const plan = await planInstallation(project, harness, assets);
  const newFiles = plan.files.filter(({ state }) => state === 'new').length;
  const identical = plan.files.filter(({ state }) => state === 'identical').length;
  const conflicting = plan.files.length - newFiles - identical;
  const conflicts = plan.conflicts.length > 0;
  if (conflicts) showConflicts(plan.conflicts, values['dry-run'] || canPrompt ? plan.conflicts.length : 8);

  const details = countAssets(harness, assets)
    .filter(([, count]) => count > 0)
    .map(([label, count]) => `${count} ${label}${count === 1 ? '' : 's'}`).join(', ');
  if (values['dry-run']) {
    log.info(`Plan: ${newFiles} new, ${identical} identical, ${conflicting} conflicting template files.`);
    log.info(`Template contents: ${details}.`);
    outro(conflicts ? 'Dry run complete. Conflicts block installation.' : 'Dry run complete. Your project is unchanged.');
    return conflicts ? 1 : 0;
  }
  if (conflicts && !canPrompt) {
    outro('Installation blocked. Rerun in an interactive terminal to choose how to resolve conflicts. Use --dry-run for the full list.');
    return 1;
  }
  const resolution = conflicts ? await chooseResolution(project) : undefined;
  if (conflicts && !resolution) {
    cancel(unchanged);
    return 0;
  }

  const controller = new AbortController();
  const interrupt = () => controller.abort(new Error('Installation interrupted.'));
  process.on('SIGINT', interrupt);
  let result: Awaited<ReturnType<typeof install>>;
  try {
    if (newFiles || resolution) log.step(`Installing ${harness.label} configuration…`);
    result = await install(plan, controller.signal, resolution);
  } catch (error) {
    if (!controller.signal.aborted) throw error;
    console.error(terminalText(error instanceof Error ? error.message : String(error)));
    return 130;
  } finally {
    process.off('SIGINT', interrupt);
  }

  if (result.backup) log.success(`Backup saved at ${terminalText(result.backup)}`);
  if (resolution?.action === 'keep') {
    log.success(`${result.written} files installed, ${result.identical} identical files kept, ${result.skipped.length} template files skipped.`);
    if (result.skipped.length) {
      log.warn(`Skipped bundled configuration\n${result.skipped.map((path) => `  ${terminalText(path)}`).join('\n')}`);
    }
    outro('Finished with current configuration kept at conflicting paths.');
    return 0;
  }
  if (harness.pythonHook && !await pythonOnPath()) {
    log.warn('The Claude specialist permissions hook requires Python 3.9 or newer as python3 on PATH.');
  }
  log.success(`Configuration ready: ${details}.`);
  log.success(`${result.written} files installed, ${result.identical} identical files kept.`);
  showNextSteps(harness);
  outro(result.written ? 'Installation complete.' : 'Configuration already up to date.');
  return 0;
}

try {
  process.exitCode = await main(process.argv.slice(2));
} catch (error) {
  console.error(`AI Agent Brain: ${terminalText(error instanceof Error ? error.message : String(error))}`);
  process.exitCode = 1;
}
