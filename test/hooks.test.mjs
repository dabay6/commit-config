import assert from 'node:assert/strict';
import { chmodSync, copyFileSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { after, before, test } from 'node:test';

import { devVersion, IDENTITY, makeConsumer, must, ROOT, run } from './helpers.mjs';

/** A scratch consumer with husky installed, as a JavaScript repository has it. */
const FOLDER = makeConsumer([devVersion('husky')]);

/** A repository with the hook but nothing installed, as a fresh clone is. */
const BARE = mkdtempSync(join(tmpdir(), 'commit-config-bare-'));

after(() => {
  rmSync(FOLDER, { force: true, recursive: true });
  rmSync(BARE, { force: true, recursive: true });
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

test('the hook with nothing installed refuses the commit with one line saying to run npm ci (HOOK-2)', () => {
  const { output, status } = commit(BARE, 'fix: add the missing check');

  assert.notEqual(status, 0, output);
  assert.ok(output.includes('run `npm ci`'), output);
});
