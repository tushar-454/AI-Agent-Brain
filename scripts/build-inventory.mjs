import { chmod, writeFile } from 'node:fs/promises';
import { harnesses } from '../dist/registry.js';
import { assetHash, scanTemplate } from '../dist/templates.js';

const inventory = {};
for (const harness of harnesses) {
  const assets = await scanTemplate(harness);
  inventory[harness.id] = assets.map(({ path, contents, executable }) => [path, assetHash(contents), executable]);
}
await writeFile(new URL('../dist/template-inventory.json', import.meta.url), JSON.stringify(inventory) + '\n');
await chmod(new URL('../dist/cli.js', import.meta.url), 0o755);
