// cspell:ignore colour
import assert from 'node:assert/strict';
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { after, test } from 'node:test';

import { ROOT, run } from './helpers.mjs';

/** A folder for the message files, outside the repository. */
const FOLDER = mkdtempSync(join(tmpdir(), 'commit-config-self-'));

after(() => {
  return rmSync(FOLDER, { force: true, recursive: true });
});

/**
 * Runs this repository's commitlint on a message from its root, as its hook does.
 *
 * @param {string} message - The message.
 * @returns {{ passed: boolean, output: string }} Whether it passed, and what commitlint printed.
 */
const lint = (message) => {
  const file = join(FOLDER, 'COMMIT_EDITMSG');

  writeFileSync(file, message);

  const ran = run(process.execPath, [join(ROOT, 'node_modules', '@commitlint', 'cli', 'cli.js'), '--edit', file], ROOT);

  return { output: ran.output, passed: ran.status === 0 };
};

test("this repository's commits are checked with the package from the working tree (TEST-6)", () => {
  const good = lint('docs: describe the hook setup\n');

  assert.ok(good.passed, good.output);
  assert.ok(lint('Describe the hook setup\n').output.includes('[type-empty]'));
  assert.ok(lint('fix: fix the colour\n').output.includes('[cspell/subject]'));
});

test("this repository's hook is the one the README gives (TEST-6)", () => {
  assert.equal(
    readFileSync(join(ROOT, '.husky', 'commit-msg'), 'utf8'),
    readFileSync(join(ROOT, 'examples', 'husky', 'commit-msg'), 'utf8')
  );
});
