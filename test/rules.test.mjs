// cspell:ignore chekc qwxzt zorbleflux frobnak colour colours zorblax gibberishx abbort cacelled programm
// cspell:ignore Behaviour's
import assert from 'node:assert/strict';
import { readFileSync, renameSync, rmSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { after, test } from 'node:test';
import { stripVTControlCharacters } from 'node:util';

import { lint, makeConsumer, run } from './helpers.mjs';

/** A scratch consumer with the package installed from its tarball and an `extends`-only config (TEST-1, TEST-2). */
const FOLDER = makeConsumer();

after(() => {
  return rmSync(FOLDER, { force: true, recursive: true });
});

/**
 * Asserts a message passes.
 *
 * @param {string} message - The message.
 */
const passes = (message) => {
  const { output, passed } = lint(FOLDER, message);

  assert.ok(passed, output);
};

/**
 * Asserts a message is refused by one rule, named in brackets as commitlint prints it.
 *
 * @param {string} message - The message.
 * @param {string} rule - The rule's name.
 * @returns {string} What commitlint printed, without the colors it adds in CI.
 */
const refused = (message, rule) => {
  const { output, passed } = lint(FOLDER, message);

  assert.ok(!passed, `${message} passed`);
  assert.ok(output.includes(`[${rule}]`), output);

  return stripVTControlCharacters(output);
};

/**
 * Whether the consumer's own cspell accepts a text in a `.txt` file, as its file spell script would check it.
 *
 * @param {string} text - The file's text.
 * @returns {boolean} Whether cspell found nothing.
 */
const fileSpells = (text) => {
  writeFileSync(join(FOLDER, 'words.txt'), `${text}\n`);

  const ran = run(
    process.execPath,
    [join(FOLDER, 'node_modules', 'cspell', 'bin.mjs'), '--no-progress', '--no-summary', 'words.txt'],
    FOLDER
  );

  rmSync(join(FOLDER, 'words.txt'));

  return ran.status === 0;
};

/** A subject of exactly 72 characters, of real words. */
const SUBJECT_72 = `${'checks '.repeat(10)}it`;

/** A body line of exactly 80 characters, of real words. */
const LINE_80 = `${'words '.repeat(12)}and some`;

test('a plain conventional message passes (RULE-1)', () => {
  passes('fix: add the missing check\n');
  passes('feat(reader): read the new files\n\nRead them as the others are read.\n');
});

test('the type is one of the thirteen, wip and deps among them (RULE-1)', () => {
  refused('feature: add the missing check\n', 'type-enum');
  passes('wip: park the work for now\n');
  passes('deps: move the parser pins\n');
  passes('revert: undo the last change\n');
});

test('the scope is in kebab-case (RULE-1)', () => {
  passes('fix(some-scope): add the missing check\n');
  refused('fix(SomeScope): add the missing check\n', 'scope-case');
});

test('the subject is from 4 to 72 characters after the type and scope, however long the scope (RULE-1)', () => {
  assert.equal(SUBJECT_72.length, 72);
  passes(`fix: ${SUBJECT_72}\n`);
  passes(`fix(a-scope-long-enough-to-push-the-header-past-a-hundred): ${SUBJECT_72}\n`);
  refused(`fix: ${SUBJECT_72}s\n`, 'subject-max-length');
  refused('fix: add\n', 'subject-min-length');
});

test('the subject may be in sentence case, not PascalCase or upper case, with no end period or space (RULE-1)', () => {
  passes('fix: Add the missing check\n');
  refused('fix: ADD THE MISSING CHECK\n', 'subject-case');
  refused('fix: AddTheMissingCheck\n', 'subject-case');
  refused('fix: add the missing check.\n', 'subject-full-stop');
  refused('fix: add the missing check \n', 'header-trim');
});

test("every body line is empty or 4 to 80 characters, git's comment lines and the scissors left out (RULE-1)", () => {
  assert.equal(LINE_80.length, 80);
  passes(`fix: add the missing check\n\n${LINE_80}\n`);
  refused(`fix: add the missing check\n\n${LINE_80}.\n`, 'body-line-length');
  refused('fix: add the missing check\n\nok\n', 'body-line-length');
  passes(`fix: add the missing check\n\nThe body.\n# ${LINE_80} and more\n#\n`);
  passes(
    `fix: add the missing check\n\nThe body.\n# ------------------------ >8 ------------------------\n${LINE_80} and more\nok\n`
  );
});

test('the spell check reads every part, but not code, links, paths or hashes (RULE-3, SPELL-1)', () => {
  refused('fix: add the chekc\n', 'cspell/subject');
  refused('fix(chekc): add the missing check\n', 'cspell/scope');
  refused('fix: add the missing check\n\nThe chekc is added.\n', 'cspell/body');
  refused('fix: fix the colour of the line\n', 'cspell/subject');
  passes('fix: read `qwxzt` before the rest\n');
  passes('fix: read the qwxzt/frobnak file first\n');
  passes('fix: add the missing check\n\nSee https://example.com/qwxzt/frobnak for why.\n');
  passes('fix: restore what 0a1b2c3d changed\n');
});

test('the spell check reads no comment line and nothing below the scissors (RULE-1, RULE-3)', () => {
  passes('fix: add the missing check\n\n# zorbleflux frobnak\n');
  passes('fix: add the missing check\n\n# ------------------------ >8 ------------------------\nzorbleflux frobnak\n');
});

test("merge commits and Dependabot's commits are not checked (RULE-1)", () => {
  passes('Merge pull request #12 from someone/some-branch\n\nAdd the check\n');
  passes("Merge remote-tracking branch 'origin/main' into some-branch\n");

  const dependabot = [
    'chore(deps): bump frobnak from 1.2.3 to 1.2.4',
    '',
    'Bumps [frobnak](https://example.com/someone/frobnak) from 1.2.3 to 1.2.4, a line well over eighty characters.',
    '---',
    'updated-dependencies:',
    '- dependency-name: frobnak',
    '...',
    '',
    'Signed-off-by: dependabot[bot] <support@github.com>',
    '',
  ].join('\n');

  passes(dependabot);
  assert.equal(
    lint(FOLDER, dependabot.replace('Signed-off-by: dependabot[bot] <support@github.com>\n', '')).passed,
    false
  );
});

test("a refusal names the rule and its limit, the body-line rule the line and length, and the package's help link (RULE-2)", () => {
  const long = refused(`fix: ${SUBJECT_72}s\n`, 'subject-max-length');

  assert.ok(long.includes('72'), long);
  assert.ok(long.includes('https://github.com/dabay6/commit-config#fixing-a-refused-message'), long);

  const body = refused(`fix: add the missing check\n\nThe body.\n${LINE_80}.\n`, 'body-line-length');

  assert.ok(body.includes('line 4'), body);
  assert.ok(body.includes('from 4 to 80'), body);
  assert.ok(body.includes('81'), body);
});

test("a word in the consumer's own list passes in a message (RULE-3, SPELL-2)", () => {
  passes('fix: add the zorblax check\n');
});

test('a word gets the same verdict from the message check and from cspell checking a file (TEST-3)', () => {
  for (const word of ['colour', 'gibberishx', 'zorblax']) {
    const message = lint(FOLDER, `fix: add the ${word} check\n`).passed;

    assert.equal(fileSpells(`add the ${word} check`), message, word);
  }
});

test('code in backticks is skipped in messages but checked in files under the base settings (SPELL-1)', () => {
  passes('fix: read `qwxzt` before the rest\n');
  assert.equal(fileSpells('read `qwxzt` before the rest'), false);
});

test('a refusal names the spelling to use, in the case written, when cspell prefers one (MSG-1, MSG-2)', () => {
  assert.ok(refused('fix: fix the colour\n', 'cspell/subject').includes('subject: colour (use color) ['));
  assert.ok(refused('fix: Colour the line\n', 'cspell/subject').includes('subject: Colour (use Color) ['));
  assert.ok(refused('fix: abbort the run\n', 'cspell/subject').includes('subject: abbort (use abort or abbot) ['));
  assert.ok(refused('fix: add the qwxzt\n', 'cspell/subject').includes('subject: qwxzt ['));
});

test('a possessive names its American spelling, and an American word cspell does not know passes (TEST-23)', () => {
  const output = refused("fix: check the Behaviour's name\n", 'cspell/subject');

  assert.ok(output.includes("subject: Behaviour's (use Behavior's) ["));
  passes('fix: save the image in grayscale\n');
});

test('a refusal never names a spelling the check itself refuses (MSG-1, MSG-2)', () => {
  assert.ok(refused('fix: handle a cacelled run\n', 'cspell/subject').includes('subject: cacelled (use canceled) ['));
  assert.ok(refused('fix: Cacelled the run\n', 'cspell/subject').includes('subject: Cacelled (use Canceled) ['));
  assert.ok(refused('fix: add the programm\n', 'cspell/subject').includes('subject: programm (use program) ['));
});

test('a listed word passes through ignoreWords, not through the word list, in messages and files (DOC-11)', () => {
  const config = join(FOLDER, 'cspell.json');
  const words = join(FOLDER, '.cspell', 'project-words.txt');
  const savedConfig = readFileSync(config, 'utf8');
  const savedWords = readFileSync(words, 'utf8');

  try {
    writeFileSync(words, `${savedWords}colour\n`);
    refused('fix: fix the colour\n', 'cspell/subject');
    assert.equal(fileSpells('fix the colour'), false);

    writeFileSync(words, savedWords);
    writeFileSync(config, JSON.stringify({ ...JSON.parse(savedConfig), ignoreWords: ['colour'] }));
    passes('fix: fix the colour\n');
    passes('fix: Colour the line\n');
    assert.equal(fileSpells('fix the colour'), true);
    refused('fix: fix the colours\n', 'cspell/subject');
  } finally {
    writeFileSync(config, savedConfig);
    writeFileSync(words, savedWords);
  }
});

test("without the consumer's config the commit settings apply alone (RULE-3)", () => {
  const config = join(FOLDER, 'cspell.json');
  const parked = join(FOLDER, 'cspell.parked');

  renameSync(config, parked);

  try {
    refused('fix: fix the colour of the line\n', 'cspell/subject');
    passes('fix: read `qwxzt` before the rest\n');
    refused('fix: add the zorblax check\n', 'cspell/subject');
  } finally {
    renameSync(parked, config);
  }
});

test("a message is refused when the consumer's cspell config cannot be loaded (RULE-3)", () => {
  const config = join(FOLDER, 'cspell.json');
  const saved = readFileSync(config, 'utf8');

  writeFileSync(config, '{ not json');

  try {
    const output = refused('fix: add the missing check\n', 'cspell/subject');

    assert.ok(output.includes('The spell check could not load the cspell config'), output);
  } finally {
    writeFileSync(config, saved);
  }
});

test("a message is refused when the consumer's cspell config skips it (RULE-3)", () => {
  const config = join(FOLDER, 'cspell.json');
  const saved = readFileSync(config, 'utf8');

  writeFileSync(config, JSON.stringify({ ...JSON.parse(saved), ignorePaths: ['COMMIT_EDITMSG'] }));

  try {
    const output = refused('fix: add the missing check\n', 'cspell/subject');

    assert.ok(output.includes("The repository's cspell config skips the commit message"), output);
  } finally {
    writeFileSync(config, saved);
  }
});
