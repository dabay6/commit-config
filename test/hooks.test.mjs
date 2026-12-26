// cspell:ignore qwxzt frobnak colour
import assert from 'node:assert/strict';
import { mkdtempSync, realpathSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { after, afterEach, before, test } from 'node:test';

import { command, configure, IDENTITY, lint, LOCAL, makeConsumer, must, run } from './helpers.mjs';

/** A scratch repository set up as the README says, and committed. */
const FOLDER = makeConsumer();

/** Where the second worktree goes. */
const WORKTREES = mkdtempSync(join(tmpdir(), 'commit-config-worktrees-'));

/** A message every rule accepts. */
const GOOD = 'fix: add the missing check';

/**
 * Runs git in a repository, through its hooks.
 *
 * @param {string[]} args - git's arguments.
 * @param {string} [folder] - The repository.
 * @returns {{ status: number | null, output: string }} git's exit status and output.
 */
const git = (args, folder = FOLDER) => {
  return run('git', [...IDENTITY, ...args], folder, LOCAL);
};

/**
 * Writes a file of the repository.
 *
 * @param {string} path - Its path from the root.
 * @param {string} text - Its text.
 */
const write = (path, text) => {
  writeFileSync(join(FOLDER, path), text);
};

/**
 * Asserts a commit was refused, with a text in what was printed.
 *
 * @param {{ status: number | null, output: string }} ran - The commit.
 * @param {string} piece - The text.
 */
const refusedWith = ({ output, status }, piece) => {
  assert.notEqual(status, 0, output);
  assert.ok(output.includes(piece), output);
};

/**
 * Asserts a commit was made.
 *
 * @param {{ status: number | null, output: string }} ran - The commit.
 */
const made = ({ output, status }) => {
  assert.equal(status, 0, output);
};

before(() => {
  must('git', ['add', '--all'], FOLDER);
  made(git(['commit', '--quiet', '-m', 'chore: set the checks up']));
});

afterEach(() => {
  must('git', ['reset', '--hard', '--quiet'], FOLDER);
  must('git', ['clean', '-dfq'], FOLDER);
});

after(() => {
  rmSync(WORKTREES, { force: true, recursive: true });
  rmSync(FOLDER, { force: true, recursive: true });
});

test('a good commit is made, and a bad message refused with its rule and the help link (HOOK-50, HOOK-52)', () => {
  made(git(['commit', '--allow-empty', '-m', GOOD]));

  const bad = git(['commit', '--allow-empty', '-m', 'Add the missing check']);

  refusedWith(bad, '[type-empty]');
  refusedWith(bad, '#fixing-a-refused-message');
});

test('a staged file and its name are checked, and the refusal says where and how to fix it (HOOK-53, SPELL-58, SPELL-59)', () => {
  write('note.md', 'One line.\nThe colour of it.\n');
  must('git', ['add', 'note.md'], FOLDER);

  const bad = git(['commit', '-m', GOOD]);

  refusedWith(bad, 'note.md:2:5: colour (use color)');
  refusedWith(bad, 'Write the American spelling.');
  must('git', ['reset', '--quiet'], FOLDER);
  write('colour.md', 'One line.\n');
  must('git', ['add', 'colour.md'], FOLDER);
  refusedWith(git(['commit', '-m', GOOD]), "colour.md: colour (use color) in the file's name");
});

test('a partly staged file is judged by its staged part (HOOK-53)', () => {
  write('part.md', 'One line.\n');
  must('git', ['add', 'part.md'], FOLDER);
  write('part.md', 'One line.\nThe colour of it.\n');
  made(git(['commit', '-m', GOOD]));
  must('git', ['add', 'part.md'], FOLDER);
  write('part.md', 'One line.\n');
  refusedWith(git(['commit', '-m', GOOD]), 'part.md:2:5: colour');
});

test('commit -a and commit <path> are judged by what they commit (HOOK-53)', () => {
  write('all.md', 'One line.\n');
  write('other.md', 'One line.\n');
  must('git', ['add', 'all.md', 'other.md'], FOLDER);
  made(git(['commit', '-m', GOOD]));
  write('all.md', 'The colour of it.\n');
  write('other.md', 'Another line.\n');
  refusedWith(git(['commit', '-a', '-m', GOOD]), 'all.md:1:5: colour');
  made(git(['commit', '-m', GOOD, 'other.md']));
  refusedWith(git(['commit', '-m', GOOD, 'all.md']), 'all.md:1:5: colour');
});

test('both hooks read the settings as staged, and say so when the file on disk differs (HOOK-53)', () => {
  configure(FOLDER, { words: ['qwxzt'] });
  refusedWith(
    git(['commit', '--allow-empty', '-m', 'fix: add the qwxzt']),
    'commit-config.jsonc has changes that are not staged'
  );
  write('note.md', 'The qwxzt.\n');
  must('git', ['add', 'note.md'], FOLDER);
  refusedWith(git(['commit', '-m', GOOD]), 'commit-config.jsonc has changes that are not staged');
  must('git', ['add', 'commit-config.jsonc'], FOLDER);
  made(git(['commit', '-m', 'fix: add the qwxzt']));
});

test('staged settings no hook can use are refused, and the refusal ends by saying the file on disk differs (HOOK-53)', () => {
  const unstaged =
    'commit-config.jsonc has changes that are not staged, so they were not used: stage it, then commit again.';
  const wrong = [
    [{ word: ['qwxzt'] }, '"word" is not a setting'],
    [{ exceptions: [{ dictionaries: ['qwxzt'], files: ['*.md'] }] }, '"qwxzt" in "dictionaries" is not a dictionary'],
  ];

  for (const [settings, problem] of wrong) {
    configure(FOLDER, settings);
    must('git', ['add', 'commit-config.jsonc'], FOLDER);

    const same = git(['commit', '-m', GOOD]);

    refusedWith(same, problem);
    assert.ok(!same.output.includes(unstaged), same.output);
    configure(FOLDER, { words: ['qwxzt'] });

    const differs = git(['commit', '-m', GOOD]);

    refusedWith(differs, problem);
    assert.ok(differs.output.trimEnd().endsWith(unstaged), differs.output);
  }

  configure(FOLDER, { word: ['qwxzt'] });
  must('git', ['add', 'commit-config.jsonc'], FOLDER);
  configure(FOLDER, { words: ['qwxzt'] });
  assert.ok(lint(FOLDER, GOOD).output.trimEnd().endsWith(unstaged));
  must('git', ['add', 'commit-config.jsonc'], FOLDER);
  configure(FOLDER, { word: ['qwxzt'] });

  const checked = command(FOLDER, ['check']);

  refusedWith(checked, '"word" is not a setting');
  assert.ok(!checked.output.includes(unstaged), checked.output);
});

test('settings not yet in git are read from disk, and without any the commit is refused (HOOK-53)', () => {
  must('git', ['rm', '--cached', '--quiet', 'commit-config.jsonc'], FOLDER);
  configure(FOLDER, { words: ['frobnak'] });
  made(git(['commit', '-m', 'fix: add the frobnak check']));
  rmSync(join(FOLDER, 'commit-config.jsonc'));
  refusedWith(git(['commit', '--allow-empty', '-m', GOOD]), 'dabay6-commit-config setup');
  must('git', ['reset', '--hard', '--quiet', 'HEAD~1'], FOLDER);
});

test('a new worktree refuses commits until npm ci has run in it (HOOK-51, HOOK-55)', () => {
  const worktree = join(realpathSync(WORKTREES), 'second');

  must('git', ['worktree', 'add', '--quiet', worktree], FOLDER);
  refusedWith(git(['commit', '--allow-empty', '-m', GOOD], worktree), 'run `npm ci`');
  must('npm', ['ci', '--no-audit', '--no-fund', '--prefer-offline'], worktree, LOCAL);
  made(git(['commit', '--allow-empty', '-m', GOOD], worktree));
  refusedWith(git(['commit', '--allow-empty', '-m', 'Add the missing check'], worktree), '[type-empty]');
});

test('without Node on the path the hooks say to install it (HOOK-51)', {
  skip: process.platform === 'win32' ? 'the path there also holds the sh that runs the hooks' : false,
}, () => {
  for (const hook of ['commit-msg', 'pre-commit']) {
    refusedWith(run('/bin/sh', [join('.githooks', hook)], FOLDER, { PATH: WORKTREES }), 'install Node');
  }
});
