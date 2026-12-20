import assert from 'node:assert/strict';
import { chmodSync, copyFileSync, rmSync } from 'node:fs';
import { join } from 'node:path';
import { test } from 'node:test';

import { IDENTITY, makeConsumer, must, ROOT, run } from './helpers.mjs';

/** The Husky.Net version Dabay6.Libraries and bricklog run. */
const HUSKY_NET = '0.9.1';

/** Whether the .NET SDK is here; CI installs it on Linux and Windows. */
const DOTNET = run('dotnet', ['--version'], ROOT).status === 0;

test("Husky.Net's documented hook lets a good message commit and refuses a bad one (HOOK-1, HOOK-3, TEST-5)", {
  skip: DOTNET ? false : 'the .NET SDK is not installed',
}, () => {
  const folder = makeConsumer();

  try {
    must('dotnet', ['new', 'tool-manifest'], folder);
    must('dotnet', ['tool', 'install', 'husky', '--version', HUSKY_NET], folder);
    must('dotnet', ['husky', 'install'], folder);
    copyFileSync(join(ROOT, 'examples', 'husky-net', 'task-runner.json'), join(folder, '.husky', 'task-runner.json'));
    copyFileSync(join(ROOT, 'examples', 'husky-net', 'commit-msg'), join(folder, '.husky', 'commit-msg'));
    chmodSync(join(folder, '.husky', 'commit-msg'), 0o755);

    const good = run('git', [...IDENTITY, 'commit', '--allow-empty', '-m', 'fix: add the missing check'], folder);

    assert.equal(good.status, 0, good.output);

    const bad = run('git', [...IDENTITY, 'commit', '--allow-empty', '-m', 'Add the missing check'], folder);

    assert.notEqual(bad.status, 0, bad.output);
    assert.ok(bad.output.includes('[type-empty]'), bad.output);

    // A new worktree has the hook but not the files `dotnet husky install` generates.
    rmSync(join(folder, '.husky', '_'), { force: true, recursive: true });

    const notSetUp = run('git', [...IDENTITY, 'commit', '--allow-empty', '-m', 'fix: add the missing check'], folder);

    assert.notEqual(notSetUp.status, 0, notSetUp.output);
    assert.ok(notSetUp.output.includes('Husky.Net is not set up in this checkout'), notSetUp.output);
  } finally {
    rmSync(folder, { force: true, recursive: true });
  }
});
