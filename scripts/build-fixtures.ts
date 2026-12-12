import { mkdirSync, rmSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildFixtures, errorStatuses } from './fixtureData.js';

/** Writes fixtures/ for the frontend mock API. Run with `npm run fixtures`. */
const root = join(dirname(fileURLToPath(import.meta.url)), '..', 'fixtures');
rmSync(root, { recursive: true, force: true });

const files = buildFixtures();
files.set('errors/statuses.json', errorStatuses);
for (const [path, body] of files) {
  const target = join(root, path);
  mkdirSync(dirname(target), { recursive: true });
  writeFileSync(target, `${JSON.stringify(body, null, 2)}\n`);
}
console.log(`Wrote ${files.size} fixture files to fixtures/`);
