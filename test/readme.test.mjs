import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { test } from 'node:test';

import { ROOT } from './helpers.mjs';

/**
 * A file of the repository's.
 *
 * @param {string} path - Its path from the root.
 * @returns {string} Its text.
 */
const read = (path) => {
  return readFileSync(join(ROOT, path), 'utf8');
};

/** The README. */
const README = read('README.md');

/** Each file the README tells a consumer to write, as the tests use it. */
const EXAMPLES = [
  'examples/commitlint.config.mjs',
  'examples/consumer-cspell.json',
  'examples/husky/commit-msg',
  'examples/husky-net/commit-msg',
  'examples/husky-net/task-runner.json',
  'examples/github-actions/commits.yml',
];

test('the README shows each example file exactly as the tests use it (DOC-1, HOOK-1)', () => {
  for (const file of EXAMPLES) {
    assert.ok(README.includes(read(file).trimEnd()), file);
  }
});

test('the README has the section the help link names (RULE-2, DOC-3)', () => {
  assert.ok(README.includes('\n## Fixing a refused message\n'));
  assert.ok(read('index.mjs').includes('#fixing-a-refused-message'));
});

test('the README covers each topic the spec asks of it (DOC-1 to DOC-4, HOOK-3)', () => {
  for (const heading of [
    '## What it checks',
    '## Install',
    '## Spelling',
    '## The hook',
    '### .NET repositories, with Husky.Net',
    '## The CI check',
    '## Fixing a refused message',
    '## Moving onto the package',
    '## Versions and releases',
    '## Windows and IDE Git clients',
  ]) {
    assert.ok(README.includes(`\n${heading}\n`), heading);
  }
});
