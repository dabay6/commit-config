// cspell:ignore exmaple qwxzt colour
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { after, test } from 'node:test';

import { checkFiles, readFromDisk } from '#lib/files.mjs';
import { parseSettings } from '#lib/settings.mjs';
import { adviceFor, assertDictionaries } from '#lib/spelling.mjs';

/** A folder for the files the tests check. */
const FOLDER = mkdtempSync(join(tmpdir(), 'commit-config-spelling-'));

after(() => {
  return rmSync(FOLDER, { force: true, recursive: true });
});

test('a dictionary cspell does not have is refused, and one it has is not (SET-7)', async () => {
  const using = (name) => {
    return assertDictionaries(parseSettings(`{ "exceptions": [{ "files": ["a"], "dictionaries": ["${name}"] }] }`));
  };

  await using('rust');
  await assert.rejects(using('exmaple'), /"exmaple" in "dictionaries" is not a dictionary that comes with cspell/u);
});

test('the advice is for the kinds of word refused, each once (SPELL-59)', () => {
  const settings = parseSettings('{ "words": ["Colour"] }');

  assert.deepEqual(adviceFor([], settings), []);
  assert.deepEqual(adviceFor(['qwxzt', 'qwxzt'], settings), [
    'Correct a misspelled word. A name or a term goes in "words" in commit-config.jsonc.',
  ]);
  assert.deepEqual(adviceFor(['colour'], settings), [
    'Write the American spelling. A British one that cannot change goes in "britishWords" in commit-config.jsonc.',
    '"words" does not allow a word on the British list: colour.',
  ]);
});

test('files are read in the encoding their first bytes name, and binary and missing ones skipped (SPELL-54, CI-51)', async () => {
  const text = 'One line.\nThe colour.\n';

  writeFileSync(join(FOLDER, 'plain.md'), text);
  writeFileSync(join(FOLDER, 'marked.md'), `\uFEFF${text}`);
  writeFileSync(join(FOLDER, 'wide.md'), Buffer.from(`\uFEFF${text}`, 'utf16le'));
  writeFileSync(join(FOLDER, 'binary'), 'colour\0');

  const files = ['plain.md', 'marked.md', 'wide.md', 'binary', 'missing.md'];
  const found = await checkFiles(FOLDER, parseSettings('{}'), files, readFromDisk);

  assert.deepEqual(found, {
    checked: 3,
    problems: ['plain.md', 'marked.md', 'wide.md'].map((path) => {
      return `${path}:2:5: colour (use color)`;
    }),
    refused: ['colour', 'colour', 'colour'],
    skipped: 2,
  });
});

test('a config that another user left in the shared temp folder is not read (SET-8)', () => {
  const planted = join(FOLDER, 'dabay6-commit-config', 'no-settings', 'cspell');
  const code = `
    const { cspell } = await import('#lib/cspell-lib.mjs');
    console.log(JSON.stringify(await cspell.getGlobalSettingsAsync()));
  `;

  mkdirSync(planted, { recursive: true });
  writeFileSync(join(planted, 'cspell.json'), '{ "words": ["qwxzt"] }');

  const settings = execFileSync(process.execPath, ['--input-type=module', '--eval', code], {
    cwd: import.meta.dirname,
    encoding: 'utf8',
    env: { ...process.env, TEMP: FOLDER, TMP: FOLDER, TMPDIR: FOLDER },
  });

  assert.doesNotMatch(settings, /qwxzt/u);
});
