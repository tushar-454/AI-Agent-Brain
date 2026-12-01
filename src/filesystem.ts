import { constants, type Stats } from 'node:fs';
import { lstat, open } from 'node:fs/promises';
import { join } from 'node:path';

export function hasCode(error: unknown, code: string): boolean {
  return error instanceof Error && 'code' in error && error.code === code;
}

export async function inspect(path: string): Promise<Stats | undefined> {
  try {
    return await lstat(path);
  } catch (error) {
    if (!hasCode(error, 'ENOENT')) throw error;
  }
}

export function sameEntry(left: Stats, right: Stats): boolean {
  return left.dev === right.dev && left.ino === right.ino;
}

export async function readRegular(path: string, expected: Stats): Promise<Buffer> {
  if (!expected.isFile()) throw new Error(`Expected a regular file at ${path}.`);

  // Verify the opened file's identity even where O_NOFOLLOW is unavailable.
  const file = await open(path, constants.O_RDONLY | (constants.O_NOFOLLOW ?? 0) | (constants.O_NONBLOCK ?? 0));
  try {
    const actual = await file.stat();
    if (!actual.isFile() || !sameEntry(actual, expected)) {
      throw new Error(`File changed while opening ${path}.`);
    }
    return await file.readFile();
  } finally {
    await file.close();
  }
}

export function projectPath(root: string, relative: string): string {
  const segments = relative.split('/');
  for (const part of segments) {
    if (
      !part || part === '.' || part === '..' || /[<>:"\\|?*\x00-\x1f]/u.test(part) ||
      /[. ]$/u.test(part) || /^(?:con|prn|aux|nul|com[0-9¹²³]|lpt[0-9¹²³])(?:\.|$)/iu.test(part)
    ) {
      throw new Error(`Unsafe relative path ${JSON.stringify(relative)}.`);
    }
  }
  return join(root, ...segments);
}

export function jsonObject(contents: Buffer, label: string): Record<string, unknown> {
  let value: unknown;
  try {
    value = JSON.parse(new TextDecoder('utf-8', { fatal: true }).decode(contents));
  } catch {
    throw new Error(`${label} contains invalid JSON.`);
  }
  if (typeof value !== 'object' || value === null || Array.isArray(value)) {
    throw new Error(`${label} must contain a JSON object.`);
  }
  return value as Record<string, unknown>;
}
