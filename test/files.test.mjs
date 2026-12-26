// cspell:ignore qwxzt frobnak titanc moulds mould rustfmt colour colours COLOUR COLOURS organised neighbouring
// cspell:ignore cancelled Britsh theatre cacheinfo
import assert from 'node:assert/strict';
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { after, afterEach, before, test } from 'node:test';

import { command, configure, cspell, IDENTITY, makeConsumer, must } from './helpers.mjs';

/** A scratch repository set up as the README says, and committed. */
const FOLDER = makeConsumer();

/** A home folder whose own cspell config allows a word. */
const HOME = mkdtempSync(join(tmpdir(), 'commit-config-home-'));

/** Turns the check off, written in two parts so that it does not do so for this file. */
const OFF = `cspell:${'disable'}`;

/** Turns it back on. */
const ON = 'cspell:enable';

/**
 * Puts files in the repository and in git's index.
 *
 * @param {Record<string, string | Buffer>} files - Each file's content, by its path from the root.
 */
const put = (files) => {
  for (const [path, text] of Object.entries(files)) {
    mkdirSync(dirname(join(FOLDER, path)), { recursive: true });
    writeFileSync(join(FOLDER, path), text);
  }

  must('git', ['add', '--all'], FOLDER);
};

/**
 * Runs `check`, and keeps what it said of the files.
 *
 * @param {NodeJS.ProcessEnv} [env] - Variables over a terminal's own.
 * @returns {{ checked: number, output: string, problems: string[], skipped: number, status: number | null }} The
 * counts, the lines that name a problem, and the exit status.
 */
const check = (env = {}) => {
  const { output, status } = command(FOLDER, ['check'], env);
  const counts =
    /Files checked: (?<checked>\d+), skipped: (?<skipped>\d+), problems: \d+\.\n(?<rest>[\s\S]*)Messages:/u.exec(
      output
    );

  assert.ok(counts, output);

  const [problems] = counts.groups.rest.split('\n\n');

  return {
    checked: Number(counts.groups.checked),
    output,
    problems: problems.split('\n').filter(Boolean),
    skipped: Number(counts.groups.skipped),
    status,
  };
};

/**
 * Puts files in the repository and asserts that `check` and cspell itself both accept some and refuse the others, for
 * what they hold.
 *
 * @param {{ accepted?: Record<string, string>, refused?: Record<string, string> }} files - The files, by path.
 */
const bothSay = ({ accepted = {}, refused = {} }) => {
  put({ ...accepted, ...refused });

  const own = cspell(FOLDER, [...Object.keys(accepted), ...Object.keys(refused)]);

  for (const output of [check().output, own.output]) {
    for (const path of Object.keys(accepted)) {
      assert.ok(!output.includes(`${path}:`), `${path} was refused:\n${output}`);
    }

    for (const path of Object.keys(refused)) {
      assert.ok(output.includes(`${path}:`), `${path} was accepted:\n${output}`);
    }
  }
};

before(() => {
  must('git', ['add', '--all'], FOLDER);
  must('git', [...IDENTITY, 'commit', '--quiet', '--no-verify', '-m', 'chore: set the checks up'], FOLDER);
});

afterEach(() => {
  must('git', ['reset', '--hard', '--quiet'], FOLDER);
  must('git', ['clean', '-dfq'], FOLDER);
});

after(() => {
  rmSync(HOME, { force: true, recursive: true });
  rmSync(FOLDER, { force: true, recursive: true });
});

test('a repository just set up passes, its written files included (SETUP-1, CI-51)', () => {
  const { checked, problems, status } = check();

  assert.deepEqual(problems, []);
  assert.equal(status, 0);
  assert.ok(checked >= 5, `${checked}`);
});

test('every place a word is refused is reported, with its line, its column and the spelling to use (SPELL-57, SPELL-59)', () => {
  put({ 'note.md': `${'The colour.\n'.repeat(7)}A qwxzt.\n` });

  const { output, problems, status } = check();

  assert.equal(status, 1);
  assert.equal(problems.length, 8);
  assert.equal(problems[6], 'note.md:7:5: colour (use color)');
  assert.equal(problems[7], 'note.md:8:3: qwxzt');
  assert.ok(output.includes('Write the American spelling.'), output);
  assert.ok(output.includes('Correct a misspelled word.'), output);
});

test('allowBritish accepts the list and the dictionary, but no word neither knows (SPELL-51, SPELL-52)', () => {
  const british = { 'british.md': 'The colours, organised, of a neighbouring theatre.\n' };
  const unknown = { 'unknown.md': 'The qwxzt.\n' };

  configure(FOLDER, { allowBritish: true });
  bothSay({ accepted: british, refused: unknown });
  configure(FOLDER, { allowBritish: false });
  bothSay({ refused: { ...british, ...unknown } });
});

test('a plain word in britishWords allows that form only, in any case (SPELL-53)', () => {
  configure(FOLDER, { britishWords: ['mould'] });
  bothSay({ accepted: { 'one.md': 'Mould and mould.\n' }, refused: { 'many.md': 'The moulds.\n' } });
});

test('a fixed name in britishWords allows exactly that, and nothing it is a part of (SPELL-53a)', () => {
  const others = ['COLOUR', 'colour', '!colour', 'main_colour', '!COLOURS', 'Main_Colours'];

  configure(FOLDER, { britishWords: ['!COLOUR', 'Main_Colour'] });
  bothSay({
    accepted: { 'names.md': 'Read `0 !COLOUR Black` and Main_Colour.\n' },
    refused: Object.fromEntries(
      others.map((text, index) => {
        return [`other-${index}.md`, `Read ${text}.\n`];
      })
    ),
  });
});

test('an exception holds in its files alone, a folder covering all in it (SET-3, SET-4)', () => {
  configure(FOLDER, {
    exceptions: [
      { files: ['docs/plans'], words: ['titanc'] },
      { britishWords: ['colour'], files: ['docs/*.md'] },
      { dictionaries: ['rust'], files: ['docs/plans/**'] },
    ],
  });
  bothSay({
    accepted: { 'docs/british.md': 'The colour.\n', 'docs/plans/deep/note.md': 'The titanc, in rustfmt.\n' },
    refused: { 'docs/plans/british.md': 'The colour.\n', 'root.md': 'The titanc.\n' },
  });
});

test('skip leaves files out, by a folder, a name at the root or one in any folder (SET-4, CI-53)', () => {
  const text = 'The qwxzt.\n';

  configure(FOLDER, { skip: ['fixtures', '.hidden/**', 'root.md', '**/any.md'] });
  put({
    '.hidden/note.md': text,
    'any.md': text,
    'deep/any.md': text,
    'deep/root.md': text,
    'fixtures/deep/note.md': text,
    'root.md': text,
  });

  const { problems, skipped } = check();

  assert.deepEqual(problems, ['deep/root.md:1:5: qwxzt']);
  assert.ok(skipped >= 5, `${skipped}`);

  const { output } = cspell(FOLDER, ['fixtures/deep/note.md', '.hidden/note.md', 'root.md', 'deep/any.md']);

  assert.ok(output.includes('Files checked: 0'), output);
});

test('a skip that leaves no file to check is refused (CI-53)', () => {
  configure(FOLDER, { skip: ['**'] });
  put({});

  const { output, status } = check();

  assert.equal(status, 1);
  assert.ok(output.includes('leaves no file to check'), output);
});

test("lockfiles, changelogs, other tools' files and binary files are always skipped, in any folder (SPELL-54)", () => {
  const text = 'qwxzt\n';
  const names = ['npm-shrinkwrap.json', 'yarn.lock', 'pnpm-lock.yaml', 'Cargo.lock', 'uv.lock', 'poetry.lock'];
  const others = ['CHANGELOG.md', '.gitignore', 'a.DotSettings', 'node_modules/a.md'];
  const files = Object.fromEntries(
    [...names, ...others].flatMap((name) => {
      return [
        [`deep/${name}`, text],
        ...(name === '.gitignore' || name.startsWith('node_modules') ? [] : [[name, text]]),
      ];
    })
  );

  put({ ...files, 'image.png': text, unknown: Buffer.from('qwxzt\0') });
  must('git', ['add', '--force', '--all', 'deep'], FOLDER);
  assert.deepEqual(check().problems, []);
});

test("GitHub's own spellings are allowed, and the word by itself is not (SPELL-55)", () => {
  bothSay({
    accepted: { 'calls.yml': "if: cancelled() || is_cancelled() || needs.build.result == 'cancelled'\n" },
    refused: {
      'bare.yml': 'name: cancelled\n',
      'double.yml': 'name: "cancelled"\n',
      'phrase.yml': "name: 'cancelled run'\n",
    },
  });
});

test('class, id, for and v-for are checked in HTML and Vue (SPELL-56)', () => {
  const names = ['class', 'id', 'for', 'v-for'];

  bothSay({
    refused: Object.fromEntries(
      ['html', 'vue'].flatMap((end) => {
        return names.map((name) => {
          return [`with-${name}.${end}`, `<template><p ${name}="colour in list">Text</p></template>\n`];
        });
      })
    ),
  });
});

test("a file's path is checked, with the exceptions for that file (SPELL-58)", () => {
  put({ 'deep/colour-list.md': 'Text.\n' });
  assert.deepEqual(check().problems, ["deep/colour-list.md: colour (use color) in the file's name"]);
  configure(FOLDER, { exceptions: [{ britishWords: ['colour'], files: ['deep/**'] }] });
  put({});
  assert.deepEqual(check().problems, []);
});

test('a comment that turns the check off needs one that turns it back on (SET-9)', () => {
  put({ 'note.md': `Text.\n<!-- ${OFF} -->\nThe qwxzt.\n<!-- ${ON} -->\nText.\n` });
  assert.deepEqual(check().problems, []);
  put({ 'note.md': `Text.\n<!-- ${OFF} -->\nThe qwxzt.\n` });

  const { problems, status } = check();

  assert.equal(status, 1);
  assert.equal(problems.length, 1);
  assert.ok(problems[0].startsWith('note.md:2:6: the spell check is turned off here and never back on'), problems[0]);
  put({ 'note.md': `Text.\n<!-- ${OFF} -->\nThe qwxzt.\n<!-- spell-checker:enable -->\n` });
  assert.equal(check().problems.length, 1);
  // At the very end of a file, neither the plain word nor another prefix turns it back on.
  put({ 'note.md': `Text.\n${OFF}\nThe word enable`, 'other.md': `Text.\n${OFF}\nspell-checker:enable` });
  assert.equal(check().problems.length, 2);
  put({ 'note.md': `Text.\n${OFF}\nThe qwxzt.\n${ON}`, 'other.md': 'Text.\n' });
  assert.deepEqual(check().problems, []);
  put({ 'note.md': `The qwxzt. <!-- ${OFF}-line -->\n<!-- cspell:ignore frobnak -->\nThe frobnak.\n` });
  assert.deepEqual(check().problems, []);
});

test('a cspell config in the home folder allows nothing (SET-8)', () => {
  const config = JSON.stringify({ words: ['qwxzt'] });

  for (const path of ['.config/cspell', 'cspell/Config', 'Library/Preferences/cspell']) {
    mkdirSync(join(HOME, path), { recursive: true });
    writeFileSync(join(HOME, path, 'cspell.json'), config);
  }

  put({ 'note.md': 'The qwxzt.\n' });

  const { problems } = check({ APPDATA: HOME, HOME, XDG_CONFIG_HOME: join(HOME, '.config') });

  assert.deepEqual(problems, ['note.md:1:5: qwxzt']);
});

test('submodules, symbolic links and files deleted on disk are left out (CI-51)', () => {
  const { checked } = check();

  put({ 'gone.md': 'The qwxzt.\n', 'now-file/note.md': 'Text.\n', 'now-folder': 'Text.\n' });

  const blob = must('git', ['rev-parse', 'HEAD:package.json'], FOLDER).trim();
  const head = must('git', ['rev-parse', 'HEAD'], FOLDER).trim();

  must('git', ['update-index', '--add', '--cacheinfo', `120000,${blob},colour-link`], FOLDER);
  must('git', ['update-index', '--add', '--cacheinfo', `160000,${head},colour-module`], FOLDER);
  rmSync(join(FOLDER, 'gone.md'));
  rmSync(join(FOLDER, 'now-file'), { recursive: true });
  writeFileSync(join(FOLDER, 'now-file'), 'Text.\n');
  rmSync(join(FOLDER, 'now-folder'));
  mkdirSync(join(FOLDER, 'now-folder'));

  const after = check();

  assert.deepEqual(after.problems, []);
  assert.equal(after.checked, checked);

  // Staged, the file that is gone from disk is still in the commit; the link and the submodule are not files to read.
  const { output } = command(FOLDER, ['staged']);

  assert.ok(output.includes('gone.md:1:5: qwxzt'), output);
  assert.ok(!output.includes('colour'), output);
});

test('settings that cannot be used stop every command, and cspell with them (SET-7)', () => {
  configure(FOLDER, { allowBritsh: true });
  put({});

  const message = join(FOLDER, '.git', 'COMMIT_EDITMSG');

  writeFileSync(message, 'fix: add the missing check\n');

  for (const args of [['check'], ['staged'], ['message', message]]) {
    const { output, status } = command(FOLDER, args);

    assert.equal(status, 1, output);
    assert.ok(output.includes('"allowBritsh" is not a setting'), output);
  }

  const own = cspell(FOLDER, ['package.json']);

  assert.equal(own.passed, false);
  assert.ok(own.output.includes('"allowBritsh" is not a setting'), own.output);
});
