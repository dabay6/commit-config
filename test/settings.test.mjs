// cspell:ignore Britsh zorblax wrds colour
import assert from 'node:assert/strict';
import { test } from 'node:test';

import { parseSettings, SettingsError } from '#lib/settings.mjs';

/** Every setting's default. */
const DEFAULTS = {
  acceptedCommits: [],
  allowBritish: false,
  britishWords: [],
  exceptions: [],
  helpUrl: 'https://github.com/dabay6/commit-config#fixing-a-refused-message',
  skip: [],
  words: [],
};

/**
 * What the check of the settings says of a file.
 *
 * @param {string} text - The file's text.
 * @returns {string} The message of the refusal.
 */
const refusal = (text) => {
  let message;

  assert.throws(
    () => {
      parseSettings(text);
    },
    (error) => {
      message = error.message;

      return error instanceof SettingsError;
    }
  );

  return message;
};

test('every setting may be left out, and has a default (SET-2, SET-6)', () => {
  assert.deepEqual(parseSettings('{}'), DEFAULTS);
});

test('the file may hold comments, trailing commas and $schema (SET-1, SET-2)', () => {
  const text = '{\n  // Our own words.\n  "$schema": "./settings.schema.json",\n  "words": ["zorblax",],\n}\n';

  assert.deepEqual(parseSettings(text).words, ['zorblax']);
});

test('an unknown setting is refused, with the one it is close to and that a newer version may know it (SET-7)', () => {
  const close = refusal('{ "allowBritsh": true }');

  assert.ok(close.startsWith('commit-config.jsonc: "allowBritsh" is not a setting: did you mean "allowBritish"?'));
  assert.ok(close.includes('newer version'), close);

  const far = refusal('{ "maximumLength": 3 }');

  assert.ok(
    far.includes(
      'the settings are $schema, helpUrl, allowBritish, words, britishWords, skip, exceptions, acceptedCommits'
    ),
    far
  );
  assert.ok(refusal('{ "exceptions": [{ "files": ["a"], "wrds": ["b"] }] }').includes('did you mean "words"?'));
});

test('a wrong type or shape is refused by the name of its setting (SET-3, SET-7)', () => {
  for (const [text, piece] of [
    ['{ "words": "zorblax" }', '"words" must be array'],
    ['{ "words": [1] }', '"words.0" must be string'],
    ['{ "words": [""] }', '"words.0"'],
    ['{ "allowBritish": "yes" }', '"allowBritish" must be boolean'],
    ['{ "helpUrl": "help" }', '"helpUrl" must match pattern'],
    ['{ "skip": {} }', '"skip" must be array'],
    ['{ "exceptions": [{ "words": ["a"] }] }', '"exceptions.0" needs "files"'],
    ['{ "exceptions": [{ "files": [], "words": ["a"] }] }', '"exceptions.0.files"'],
    ['{ "exceptions": [{ "files": ["a"] }] }', 'needs at least one of "words", "britishWords" and "dictionaries"'],
    ['{ "acceptedCommits": ["432995e5"] }', '"acceptedCommits.0" must match pattern'],
    ['[]', 'the file must be object'],
  ]) {
    const message = refusal(text);

    assert.ok(message.includes(piece), `${text}: ${message}`);
  }
});

test('text that is not JSON is refused with its line (SET-7)', () => {
  assert.ok(refusal('{\n  "words": [\n').startsWith('commit-config.jsonc:3: this is not JSON'));
  assert.ok(refusal('').startsWith('commit-config.jsonc:1: this is not JSON'));
});

test('a word on the British list is no error in words, nor is any other word in britishWords (SET-7a, SPELL-53)', () => {
  assert.deepEqual(parseSettings('{ "words": ["colour"], "britishWords": ["zorblax"] }').words, ['colour']);
});
