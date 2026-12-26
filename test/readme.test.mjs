// cspell:ignore colour mould Titze Geoff Kuenning
import assert from 'node:assert/strict';
import { mkdtempSync, readFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { test } from 'node:test';

import { parseSettings } from '#lib/settings.mjs';

import { must, pack, ROOT } from './helpers.mjs';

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

/** The settings the schema describes, but for the editors' own `$schema`. */
const SETTINGS = Object.entries(JSON.parse(read('settings.schema.json')).properties).filter(([name]) => {
  return name !== '$schema';
});

test('the README and setup give the same CI steps (CI-50)', () => {
  const steps = read('templates/ci-steps.yml')
    .trimEnd()
    .split('\n')
    .map((line) => {
      return `   ${line}`;
    });

  assert.ok(README.includes(steps.join('\n')));
});

test("the README's table of settings is the schema's (SET-2, SET-5)", () => {
  const rows = README.split('\n')
    .map((line) => {
      return line.split('|').map((cell) => {
        return cell.trim();
      });
    })
    .filter((cells) => {
      return cells.length === 6 && cells[1].startsWith('`');
    });

  assert.equal(rows.length, SETTINGS.length);

  for (const [index, [name, { default: value, description }]] of SETTINGS.entries()) {
    const [, setting, , standard, meaning] = rows[index];

    assert.equal(setting, `\`${name}\``);
    assert.equal(meaning, description);

    // The help link's default is described there, and not repeated.
    if (typeof value !== 'string') {
      assert.equal(standard, Array.isArray(value) ? 'none' : `\`${value}\``);
    }
  }
});

test("the README's example of the settings can be used (SET-3)", () => {
  const [, example] = /```jsonc\n([\s\S]*?)```/u.exec(README);

  assert.deepEqual(parseSettings(example).britishWords, ['mould']);
});

test('the README has the sections the help link and setup name (SET-2, SETUP-6)', () => {
  const { default: helpUrl } = Object.fromEntries(SETTINGS).helpUrl;

  assert.ok(helpUrl.endsWith('#fixing-a-refused-message'));
  assert.ok(read('lib/setup.mjs').includes('#moving-onto-the-package'));
});

test('the README covers the setup, the hooks, the move and the version policy (DOC-50 to DOC-52, HOOK-54, HOOK-55, REL-51)', () => {
  const text = README.replaceAll(/\s+/gu, ' ');

  for (const piece of [
    'npm install --save-dev --save-exact @dabay6/commit-config',
    'npx --no-install dabay6-commit-config setup',
    '**Make that job required**',
    '`colour (use color)`',
    'It does not hold every British spelling',
    'nothing is checked until `npm ci` has run there',
    'every commit is refused until `npm ci`',
    '`npm ci --omit=dev`',
    '`notes.md` becomes `**/notes.md`',
    'points it back at the old hooks',
    'changes a written file',
    'the median of twenty',
  ]) {
    assert.ok(text.includes(piece), piece);
  }
});

test("the packed package's README carries the notices of the British list's data (DOC-13, TEST-13)", () => {
  const folder = mkdtempSync(join(tmpdir(), 'commit-config-pack-'));

  try {
    must('tar', ['-xf', pack(folder)], folder);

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

test('the README has each section, in the order a repository needs them (DOC-50, DOC-51)', () => {
  const headings = [
    '## What it checks',
    '## Setup',
    '## Settings',
    '## The commands',
    '## The hooks',
    '## The CI check',
    '## Fixing a refused message',
    '## Moving onto the package',
    '## Versions and releases',
    '## Windows and IDE Git clients',
  ];

  assert.deepEqual(
    README.split('\n').filter((line) => {
      return headings.includes(line);
    }),
    headings
  );
});
