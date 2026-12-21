import assert from 'node:assert/strict';
import { chmodSync, copyFileSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { after, before, test } from 'node:test';

import { devVersion, IDENTITY, makeConsumer, must, ROOT, run } from './helpers.mjs';

/** A scratch consumer with husky installed, as a JavaScript repository has it. */
const FOLDER = makeConsumer([devVersion('husky')]);

/** A repository whose hook is set up but whose `node_modules` is missing, as after it is deleted. */
const BARE = mkdtempSync(join(tmpdir(), 'commit-config-bare-'));

/** A repository with the Husky.Net hook but no `.husky/_`, as a new worktree of a set-up repository is. */
const NET_BARE = mkdtempSync(join(tmpdir(), 'commit-config-net-bare-'));

after(() => {
  rmSync(FOLDER, { force: true, recursive: true });
  rmSync(BARE, { force: true, recursive: true });
  rmSync(NET_BARE, { force: true, recursive: true });
});

/** The test's environment, without the variable that turns husky's hooks off. */
const ENV = { ...process.env };

delete ENV.HUSKY;

/**
 * Commits in a repository through its hooks.
 *
 * @param {string} folder - The repository.
 * @param {string} message - The message.
 * @returns {{ status: number | null, output: string }} git's exit status and output.
 */
const commit = (folder, message) => {
  return run('git', [...IDENTITY, 'commit', '--allow-empty', '-m', message], folder, ENV);
};

before(() => {
  must(process.execPath, [join(FOLDER, 'node_modules', 'husky', 'bin.js')], FOLDER);
  copyFileSync(join(ROOT, 'examples', 'husky', 'commit-msg'), join(FOLDER, '.husky', 'commit-msg'));

  must('git', ['init', '--quiet', '--initial-branch', 'main'], BARE);
  mkdirSync(join(BARE, 'hooks'));
  // husky runs the file through its own wrapper; run bare, it needs the interpreter line Git for Windows looks for.
  writeFileSync(
    join(BARE, 'hooks', 'commit-msg'),
    `#!/bin/sh\n${readFileSync(join(ROOT, 'examples', 'husky', 'commit-msg'), 'utf8')}`
  );
  chmodSync(join(BARE, 'hooks', 'commit-msg'), 0o755);
  must('git', ['config', 'core.hooksPath', 'hooks'], BARE);

  must('git', ['init', '--quiet', '--initial-branch', 'main'], NET_BARE);
  mkdirSync(join(NET_BARE, '.husky'));
  copyFileSync(join(ROOT, 'examples', 'husky-net', 'commit-msg'), join(NET_BARE, '.husky', 'commit-msg'));
  chmodSync(join(NET_BARE, '.husky', 'commit-msg'), 0o755);
  must('git', ['config', 'core.hooksPath', '.husky'], NET_BARE);
});

test("husky's hook lets a good message commit (HOOK-1, TEST-5)", () => {
  const { output, status } = commit(FOLDER, 'fix: add the missing check');

  assert.equal(status, 0, output);
});

test("husky's hook refuses a bad message, with the rule and the help link (HOOK-1, TEST-5)", () => {
  const { output, status } = commit(FOLDER, 'Add the missing check');

  assert.notEqual(status, 0, output);
  assert.ok(output.includes('[type-empty]'), output);
  assert.ok(output.includes('#fixing-a-refused-message'), output);
});

test("Husky.Net's hook with no `.husky/_` refuses the commit with one line naming the setup (HOOK-30, TEST-31)", () => {
  const { output, status } = commit(NET_BARE, 'fix: add the missing check');

  assert.notEqual(status, 0, output);
  assert.ok(output.includes('`dotnet husky install`'), output);
  assert.ok(!output.includes('No such file or directory'), output);
});

test('the hook with no node_modules refuses the commit with one line saying to run npm ci (HOOK-2, TEST-30)', () => {
  const { output, status } = commit(BARE, 'fix: add the missing check');

  assert.notEqual(status, 0, output);
  assert.ok(output.includes('run `npm ci`'), output);
});
