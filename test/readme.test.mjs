// cspell:ignore colour mould Titze Geoff Kuenning
import assert from 'node:assert/strict';
import { mkdtempSync, readdirSync, readFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { test } from 'node:test';

import { must, ROOT } from './helpers.mjs';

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

test('the README says what a refusal names, and how to allow a listed word (DOC-10 to DOC-12)', () => {
  assert.ok(README.includes('`colour (use color)`'));
  assert.ok(README.includes('"ignoreWords": ["mould"]'));
  assert.ok(README.includes('use `ignoreWords` (see [Spelling](#spelling))'));
});

test('the README says what a longer list changes for a repository (DOC-20 to DOC-22, DOC-24, DOC-25)', () => {
  for (const piece of [
    'It does not hold every British spelling',
    'even when the word list already held it',
    'a plural or a possessive needs an entry of its own',
    'such as `grayscale`',
    '"@dabay6/commit-config": "1.2.0"',
  ]) {
    assert.ok(README.includes(piece), piece);
  }
});

test('the README says what happens before the hook is set up (DOC-30 to DOC-33, TEST-32)', () => {
  for (const piece of [
    'run `npm ci` yourself in every clone and every worktree',
    'accepts any message with no warning',
    'in each clone and each worktree',
    'copies it again',
  ]) {
    assert.ok(README.includes(piece), piece);
  }

  assert.ok(!README.includes('the hook refuses every commit with that one line'));
});

test('the README counts an update of the shipped commitlint rules as it does one of their settings (REL-40)', () => {
  assert.ok(README.includes('`@commitlint/config-conventional` or `@commitlint/rules` that tightens a rule'));
});

test("the packed package's README carries the notices of the British list's data (DOC-13, TEST-13)", () => {
  const folder = mkdtempSync(join(tmpdir(), 'commit-config-pack-'));

  try {
    // Husky off, as in makeConsumer: npm pack runs `prepare` even with --ignore-scripts.
    must('npm', ['pack', '--ignore-scripts', '--silent', '--pack-destination', folder], ROOT, {
      ...process.env,
      HUSKY: '0',
    });

    const tarball = readdirSync(folder).find((name) => {
      return name.endsWith('.tgz');
    });

    must('tar', ['-xf', tarball], folder);

    const packed = readFileSync(join(folder, 'package', 'README.md'), 'utf8');

    for (const piece of [
      'Copyright 2000-2019 by Kevin Atkinson',
      'Copyright 2016 by Benjamin Titze',
      'Copyright 1993, Geoff Kuenning',
      'this permission\nnotice appear in supporting documentation',
      '5. The name of Geoff Kuenning may not be used',
      'EVEN IF ADVISED OF THE POSSIBILITY OF\nSUCH DAMAGE.',
    ]) {
      assert.ok(packed.includes(piece), piece);
    }
  } finally {
    rmSync(folder, { force: true, recursive: true });
  }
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
