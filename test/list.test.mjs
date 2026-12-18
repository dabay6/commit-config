// cspell:ignore armour mould moulded mise
import { readSettings, spellCheckDocument } from 'cspell-lib';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { test } from 'node:test';
import { pathToFileURL } from 'node:url';

import { ROOT } from './helpers.mjs';

/** The package's base settings, which hold the British list. */
const BASE = join(ROOT, 'cspell-base.json');

/** The British list's entries, as written. */
const ENTRIES = JSON.parse(readFileSync(BASE, 'utf8')).flagWords;

/** Each entry's British form and American spelling. */
const PAIRS = ENTRIES.map((entry) => {
  return entry.split('->');
});

/** The British forms alone. */
const BRITISH = PAIRS.map(([british]) => {
  return british;
});

/** Correct words that must never be on the list; the last three were wrong catches when it was first drafted. */
const CORRECT = ['dialogue', 'disc', 'axe', 'analogue', 'oversized', 'reprised', 'prev', 'ren', 'mise'];

/**
 * The words of a list that the package's base settings refuse.
 *
 * @param {string[]} words - The words.
 * @returns {Promise<string[]>} Those refused, in order.
 */
const refusedOf = async (words) => {
  const settings = await readSettings(pathToFileURL(BASE));
  const { checked, issues } = await spellCheckDocument(
    { languageId: 'plaintext', text: words.join('\n'), uri: pathToFileURL(join(ROOT, 'words.txt')).href },
    { generateSuggestions: false, noConfigSearch: true },
    { ...settings, maxDuplicateProblems: words.length, maxNumberOfProblems: words.length }
  );

  assert.ok(checked);

  return issues.map(({ text }) => {
    return text;
  });
};

test('every entry is british->american in lower case, once, in alphabetical order (LIST-6, LIST-7, TEST-10)', () => {
  for (const entry of ENTRIES) {
    assert.match(entry, /^[a-z]+->[a-z]+$/);
  }

  assert.deepEqual(BRITISH, [...new Set(BRITISH)].sort());
});

test('every British form is refused, and every American spelling passes (TEST-10)', async () => {
  const american = PAIRS.map(([, word]) => {
    return word;
  });

  assert.deepEqual(await refusedOf(BRITISH), BRITISH);
  assert.deepEqual(await refusedOf(american), []);
});

test('armour and mould are on the list, with their other forms (LIST-5)', () => {
  for (const entry of ['armour->armor', 'mould->mold', 'moulded->molded']) {
    assert.ok(ENTRIES.includes(entry), entry);
  }
});

test('correct words are off the list and pass (TEST-11)', async () => {
  assert.deepEqual(
    CORRECT.filter((word) => {
      return BRITISH.includes(word);
    }),
    []
  );
  assert.deepEqual(await refusedOf(CORRECT), []);
});
