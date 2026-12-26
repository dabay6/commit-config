// cspell:ignore colour
import assert from 'node:assert/strict';
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { after, test } from 'node:test';

import { LOCAL, ROOT, run } from './helpers.mjs';

/** A folder for the message files, outside the repository. */
const FOLDER = mkdtempSync(join(tmpdir(), 'commit-config-self-'));

/** The package's command, from the working tree. */
const COMMAND = join(ROOT, 'bin', 'dabay6-commit-config.mjs');

after(() => {
  return rmSync(FOLDER, { force: true, recursive: true });
});

/**
 * Checks a message with this repository's settings, as its hook does.
 *
 * @param {string} message - The message.
 * @returns {{ passed: boolean, output: string }} Whether it passed, and what was printed.
 */
const lint = (message) => {
  const file = join(FOLDER, 'COMMIT_EDITMSG');

  writeFileSync(file, message);

  const { output, status } = run(process.execPath, [COMMAND, 'message', file], ROOT, LOCAL);

  return { output, passed: status === 0 };
};

test("this repository's commits are checked with the package from the working tree (SELF-1)", () => {
  const good = lint('docs: describe the hook setup\n');

  assert.ok(good.passed, good.output);
  assert.ok(lint('Describe the hook setup\n').output.includes('[type-empty]'));
  assert.ok(lint('fix: fix the colour\n').output.includes('[cspell/subject]'));
});

test('this repository passes its own check (SELF-1)', () => {
  // As in CI, where no install turns the hooks on.
  const { output, status } = run(process.execPath, [COMMAND, 'check'], ROOT, { ...LOCAL, CI: 'true' });

  assert.equal(status, 0, output);
});

test('npm ci links the package to itself and turns the hooks on, but not to pack or publish (SELF-1)', () => {
  const { scripts } = JSON.parse(readFileSync(join(ROOT, 'package.json'), 'utf8'));

  assert.equal(scripts.prepare, 'node scripts/link-self.mjs && node bin/dabay6-commit-config.mjs hooks');
  assert.ok(readFileSync(join(ROOT, 'scripts', 'link-self.mjs'), 'utf8').includes("npm_command === 'pack'"));
});
