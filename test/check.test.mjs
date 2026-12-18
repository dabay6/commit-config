import assert from 'node:assert/strict';
import { rmSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { after, before, test } from 'node:test';

import { IDENTITY, makeConsumer, must, run } from './helpers.mjs';

/** A scratch consumer, whose git history the tests build. */
const FOLDER = makeConsumer();

after(() => {
  return rmSync(FOLDER, { force: true, recursive: true });
});

/** The CI check as the consumer installs it. */
const BIN = join(FOLDER, 'node_modules', '@dabay6', 'commit-config', 'bin', 'dabay6-commit-check.mjs');

/**
 * Runs git in the consumer.
 *
 * @param {...string} args - git's arguments.
 * @returns {string} What git printed.
 */
const git = (...args) => {
  return must('git', [...IDENTITY, ...args], FOLDER);
};

/**
 * Commits with a message and no change, skipping any hook.
 *
 * @param {string} message - The message.
 */
const commit = (message) => {
  git('commit', '--allow-empty', '--no-verify', '--quiet', '-m', message);
};

/** @returns {string} The commit checked out. */
const head = () => {
  return git('rev-parse', 'HEAD').trim();
};

/** Points `origin/main` at `main`, as a fetch would. */
const fetchMain = () => {
  git('update-ref', 'refs/remotes/origin/main', 'main');
};

/**
 * The environment of a pull request event, its file written as GitHub writes it.
 *
 * @param {string} base - The base branch's name.
 * @param {string} sha - The head commit.
 * @returns {NodeJS.ProcessEnv} The event's variables.
 */
const pullRequest = (base, sha) => {
  const file = join(FOLDER, '.git', 'event.json');

  writeFileSync(file, JSON.stringify({ pull_request: { base: { ref: base }, head: { sha } } }));

  return { GITHUB_EVENT_NAME: 'pull_request', GITHUB_EVENT_PATH: file };
};

/**
 * Runs the CI check in the consumer.
 *
 * @param {string[]} args - Its arguments.
 * @param {NodeJS.ProcessEnv} [env] - Variables over the test's own.
 * @returns {{ status: number | null, output: string }} Its exit status and output.
 */
const check = (args, env = {}) => {
  return run(process.execPath, [BIN, ...args], FOLDER, { ...process.env, ...env });
};

before(() => {
  commit('Change main before the check, with no type');
  fetchMain();
  git('switch', '--quiet', '-c', 'topic');
  commit('fix: add the missing check');
  git('switch', '--quiet', 'main');
  commit('Change main again, with no type');
  fetchMain();
  git('switch', '--quiet', 'topic');
  git('merge', '--quiet', '--no-ff', '--no-edit', 'main');
});

test("a pull request's own good commits pass; a merge, and commits already on the base, are not checked (CHECK-2)", () => {
  const { output, status } = check([], pullRequest('main', head()));

  assert.equal(status, 0, output);
});

test('a refused commit fails the check and is named in its output (CHECK-2, CHECK-6)', () => {
  commit('Add the thing without a type');

  try {
    const { output, status } = check([], pullRequest('main', head()));

    assert.notEqual(status, 0, output);
    assert.ok(output.includes('Add the thing without a type'), output);
    assert.ok(output.includes('[type-empty]'), output);
  } finally {
    git('reset', '--hard', '--quiet', 'HEAD~1');
  }
});

test('any other event prints one line naming it and exits 0 (CHECK-3)', () => {
  const { output, status } = check([], { GITHUB_EVENT_NAME: 'push' });

  assert.equal(status, 0, output);
  assert.ok(output.includes('push'), output);
});

test('a base branch missing from the checkout fails with one line asking for the whole history (CHECK-5)', () => {
  const { output, status } = check([], pullRequest('gone', head()));

  assert.equal(status, 1, output);
  assert.ok(output.includes('fetch-depth: 0'), output);
});

test('a head with no history in common with the base fails the same way (CHECK-5)', () => {
  git('switch', '--quiet', '--orphan', 'lonely');
  commit('fix: start a history of its own');

  try {
    const { output, status } = check([], pullRequest('main', head()));

    assert.equal(status, 1, output);
    assert.ok(output.includes('fetch-depth: 0'), output);
  } finally {
    git('switch', '--quiet', 'topic');
  }
});

test('--from and --to check that range in any CI, and one without the other is refused (CHECK-4)', () => {
  const ranged = check(['--from', 'origin/main', '--to', 'topic'], { GITHUB_EVENT_NAME: 'push' });

  assert.equal(ranged.status, 0, ranged.output);

  const half = check(['--from', 'origin/main']);

  assert.equal(half.status, 2, half.output);
});
