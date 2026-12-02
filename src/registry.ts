import { fileURLToPath } from 'node:url';

export interface Harness {
  id: string;
  label: string;
  template: string;
  rootFiles: readonly string[];
  directory: string;
  lockfile: string;
  entryPoints: readonly string[];
  alternateSettings?: { canonical: string; paths: readonly string[] };
  skillsAgent: string;
  launch: string;
  pythonHook?: string;
}

export const packageRoot = fileURLToPath(new URL('../', import.meta.url));

export const harnesses: readonly Harness[] = [
  {
    id: 'opencode',
    label: 'OpenCode',
    template: 'opencode',
    rootFiles: ['AGENTS.md'],
    directory: '.opencode',
    lockfile: 'skills-lock.json',
    entryPoints: ['.opencode/opencode.json'],
    alternateSettings: {
      canonical: '.opencode/opencode.json',
      paths: ['opencode.json', 'opencode.jsonc', '.opencode/opencode.jsonc'],
    },
    skillsAgent: 'opencode',
    launch: 'Run opencode from your project root.',
  },
  {
    id: 'claude',
    label: 'Claude Code',
    template: 'claude',
    rootFiles: ['AGENTS.md', 'CLAUDE.md', '.mcp.json'],
    directory: '.claude',
    lockfile: 'skills-lock.json',
    entryPoints: ['.claude/settings.json', '.claude/mcp.json'],
    skillsAgent: 'claude-code',
    launch: 'Run claude from your project root and review the workspace trust prompt.',
    pythonHook: '.claude/hooks/specialist-permissions.py',
  },
  {
    id: 'cursor',
    label: 'Cursor',
    template: 'cursor',
    rootFiles: ['AGENTS.md'],
    directory: '.cursor',
    lockfile: 'skills-lock.json',
    entryPoints: ['.cursor/mcp.json'],
    skillsAgent: 'cursor',
    launch: 'Open the project folder in Cursor and start a new Agent session.',
  },
  {
    id: 'antigravity',
    label: 'Google Antigravity',
    template: 'antigravity',
    rootFiles: ['AGENTS.md'],
    directory: '.agents',
    lockfile: 'skills-lock.json',
    entryPoints: ['.agents/mcp_config.json'],
    skillsAgent: 'antigravity',
    launch: 'Open the project folder in the Antigravity App, or run agy from the project root.',
  },
];

export const resetPaths = [...new Set(harnesses.flatMap((harness) => [
  ...harness.rootFiles, harness.directory, harness.lockfile, ...(harness.alternateSettings?.paths ?? []),
]))].filter((path) => !harnesses.some(({ directory }) => path.startsWith(`${directory}/`))).sort();
