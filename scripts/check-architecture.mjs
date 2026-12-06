import assert from 'node:assert/strict';
import {readdir, readFile} from 'node:fs/promises';
import {join} from 'node:path';

async function inspect(directory) {
  for (const entry of await readdir(directory, {withFileTypes: true})) {
    const path = join(directory, entry.name);
    if (entry.isDirectory()) {
      await inspect(path);
      continue;
    }
    const source = await readFile(path, 'utf8');
    if (path.endsWith('.vue')) {
      assert(!/<style\b/i.test(source), `${path}: use the global style system`);
      assert(
        !/\sstyle\s*=/.test(source),
        `${path}: use a shared class or measured CSS variable`,
      );
    }
    if (path.endsWith('.css') && entry.name !== 'motion.css') {
      assert(
        !/@keyframes|(?:^|[;{\s])(?:transition|animation)(?:-[\w-]+)?\s*:/m.test(
          source,
        ),
        `${path}: define motion in motion.css`,
      );
    }
  }
}
await inspect('src');
console.log('Global styles and motion boundaries verified.');
