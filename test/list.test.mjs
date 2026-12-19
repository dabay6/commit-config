// cspell:ignore armour mould moulded mise paralyses apprise prise misadvise blowsy analyser prising previse surprisal
// cspell:ignore normalise serialise serialiser memoise tranquillise americanise neighbour licence greyscale travelling
// cspell:ignore behaviour behaviour's colour's defence offence colourful underutilise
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

/** Correct words that must never be on the list; `prev`, `ren` and `mise` were wrong catches when it was first drafted. */
const CORRECT = [
  'dialogue',
  'disc',
  'axe',
  'analogue',
  'oversized',
  'reprised',
  'prev',
  'ren',
  'mise',
  'analyses',
  'paralyses',
  'apprise',
  'prise',
  'misadvise',
  'blowsy',
];

/** Words that must stay off the list though cspell does not know them: correct words, and a browser API's name. */
const UNLISTED = ['analyser', 'prising', 'previse', 'surprisal'];

/** A sample of the words cspell refuses by itself, which are listed so that the refusal names the American spelling. */
const NAMED = [
  'americanise->americanize',
  'behaviour->behavior',
  "behaviour's->behavior's",
  "colour's->color's",
  'colourful->colorful',
  'defence->defense',
  'greyscale->grayscale',
  'licence->license',
  'memoise->memoize',
  'neighbour->neighbor',
  'normalise->normalize',
  'offence->offense',
  'serialise->serialize',
  'serialiser->serializer',
  'tranquillise->tranquilize',
  'travelling->traveling',
  'underutilise->underutilize',
];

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

test('every entry is british->american in lower case, once, in alphabetical order (LIST-6, WORD-7, TEST-20)', () => {
  for (const entry of ENTRIES) {
    assert.match(entry, /^[a-z]+(?<possessive>'s)?->[a-z]+\k<possessive>$/);
  }

  assert.deepEqual(BRITISH, [...new Set(BRITISH)].sort());
});

test('every possessive stands beside the entry it belongs to (WORD-4, TEST-20)', () => {
  const possessives = ENTRIES.filter((entry) => {
    return entry.includes("'s");
  });

  assert.notEqual(possessives.length, 0);

  for (const entry of possessives) {
    assert.ok(ENTRIES.includes(entry.replaceAll("'s", '')), entry);
  }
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

test('words cspell refuses by itself are listed with their American spelling (WORD-1 to WORD-5, TEST-22)', () => {
  for (const entry of NAMED) {
    assert.ok(ENTRIES.includes(entry), entry);
  }
});

test('correct words are off the list, and those cspell knows pass (TEST-11, TEST-21)', async () => {
  assert.deepEqual(
    [...CORRECT, ...UNLISTED].filter((word) => {
      return BRITISH.includes(word);
    }),
    []
  );
  assert.deepEqual(await refusedOf(CORRECT), []);
});
