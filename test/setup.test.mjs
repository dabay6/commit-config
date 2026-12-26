// cspell:ignore chekc bindgen
import assert from 'node:assert/strict';
import {
  existsSync,
  mkdirSync,
  mkdtempSync,
  readFileSync,
  rmSync,
  statSync,
  symlinkSync,
  writeFileSync,
} from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { after, afterEach, beforeEach, test } from 'node:test';

import { command, install, must, run } from './helpers.mjs';

/** A scratch repository with the packed package installed and nothing set up. */
const INSTALLED = install();

/** The package as it is installed there; each test's own repository has a link to it. */
const PACKAGE = join(INSTALLED, 'node_modules', '@dabay6', 'commit-config');

/** The files setup writes. */
const WRITTEN = ['.githooks/commit-msg', '.githooks/pre-commit', '.githooks/.gitattributes', 'cspell.config.mjs'];

/** The repository of the test that runs. */
let folder;

/**
 * Reads a file of the repository.
 *
 * @param {string} path - Its path from the root.
 * @returns {string} Its text.
 */
const read = (path) => {
  return readFileSync(join(folder, path), 'utf8');
};

/**
 * Writes a file of the repository.
 *
 * @param {string} path - Its path from the root.
 * @param {string} text - Its text.
 */
const write = (path, text) => {
  mkdirSync(join(folder, path, '..'), { recursive: true });
  writeFileSync(join(folder, path), text);
};

/**
 * Runs setup, which must succeed.
 *
 * @returns {string} What it printed.
 */
const setup = () => {
  const { output, status } = command(folder, ['setup']);

  assert.equal(status, 0, output);

  return output;
};

beforeEach(() => {
  folder = mkdtempSync(join(tmpdir(), 'commit-config-setup-'));
  must('git', ['init', '--quiet', '--initial-branch', 'main'], folder);
  mkdirSync(join(folder, 'node_modules', '@dabay6'), { recursive: true });
  symlinkSync(PACKAGE, join(folder, 'node_modules', '@dabay6', 'commit-config'), 'junction');
  write('package.json', '{\n  "private": true\n}\n');
});

afterEach(() => {
  rmSync(folder, { force: true, recursive: true });
});

after(() => {
  rmSync(INSTALLED, { force: true, recursive: true });
});

test('the packed package brings the cspell command, its one command and its two exports (PKG-50, PKG-53, PKG-54)', () => {
  const { bin, exports, peerDependencies } = JSON.parse(readFileSync(join(PACKAGE, 'package.json'), 'utf8'));

  assert.ok(existsSync(join(INSTALLED, 'node_modules', '.bin', 'cspell')));
  assert.deepEqual(Object.keys(bin), ['dabay6-commit-config']);
  assert.deepEqual(Object.keys(exports), ['./cspell', './package.json']);
  assert.equal(peerDependencies, undefined);
});

test('setup in an empty repository writes the files, turns the hooks on and says what is left (SETUP-1 to SETUP-6)', () => {
  const output = setup();

  for (const path of WRITTEN) {
    assert.ok(read(path).split('\n', 3).join('\n').includes('Settings go in commit-config.jsonc'), path);
    assert.ok(output.includes(`Wrote ${path}.`), output);
  }

  assert.deepEqual(Object.keys(JSON.parse(read('commit-config.jsonc'))), ['$schema']);
  assert.equal(JSON.parse(read('package.json')).scripts.prepare, 'dabay6-commit-config hooks');
  assert.equal(must('git', ['config', 'core.hooksPath'], folder).trim(), '.githooks');
  assert.match(
    must('git', ['ls-files', '--stage', '.githooks'], folder),
    /^100755 .*commit-msg\n100755 .*pre-commit\n$/u
  );
  assert.ok(output.includes('Staged .githooks/commit-msg and .githooks/pre-commit'), output);
  assert.match(output, /- Commit .*commit-config\.jsonc.*package\.json, package-lock\.json\./u);
  assert.ok(output.includes('- run: npx --no-install dabay6-commit-config check'), output);
  assert.ok(output.includes('fetch-depth: 0'), output);
  assert.ok(output.includes('required check on the default branch'), output);
  assert.ok(!output.includes('#moving-onto-the-package'), output);

  if (process.platform !== 'win32') {
    assert.equal(statSync(join(folder, '.githooks', 'commit-msg')).mode & 0o111, 0o111);
  }
});

test('setup run again changes nothing and says so (SETUP-1)', () => {
  setup();

  const before = must('git', ['ls-files', '--stage'], folder);
  const output = setup();

  assert.ok(output.includes('Nothing to change'), output);
  assert.ok(!output.includes('- Commit '), output);
  assert.equal(must('git', ['ls-files', '--stage'], folder), before);
});

test('setup replaces its own older file, and leaves the settings alone (SETUP-2, SETUP-3)', () => {
  setup();

  const hook = read('.githooks/pre-commit');

  write('.githooks/pre-commit', hook.replace('exec node', 'node'));
  write('commit-config.jsonc', '{ "words": ["bindgen"] } // ours\n');

  assert.ok(setup().includes('Wrote .githooks/pre-commit.'));
  assert.equal(read('.githooks/pre-commit'), hook);
  assert.equal(read('commit-config.jsonc'), '{ "words": ["bindgen"] } // ours\n');
});

test('setup over a file it did not write changes nothing at all, and names it (SETUP-3)', () => {
  write('.githooks/pre-commit', '#!/bin/sh\necho ours\n');

  const { output, status } = command(folder, ['setup']);

  assert.equal(status, 1, output);
  assert.ok(output.includes('Nothing was changed'), output);
  assert.ok(output.includes('.githooks/pre-commit'), output);
  assert.equal(read('.githooks/pre-commit'), '#!/bin/sh\necho ours\n');
  assert.equal(existsSync(join(folder, 'cspell.config.mjs')), false);
  assert.equal(read('package.json'), '{\n  "private": true\n}\n');
  assert.equal(run('git', ['config', 'core.hooksPath'], folder).output, '');
});

test('setup over an old husky setup takes over prepare and points to the move (SETUP-5, SETUP-6)', () => {
  write('package.json', '{\n\t"private": true,\n\t"scripts": {\n\t\t"prepare": "husky"\n\t}\n}\n');
  write('.husky/commit-msg', 'echo old\n');
  write('cspell.json', '{}\n');
  write('.gitignore', 'dist/\nnode_modules\n');
  must('git', ['config', 'core.hooksPath', '.husky/_'], folder);

  const output = setup();

  assert.equal(
    read('package.json'),
    '{\n\t"private": true,\n\t"scripts": {\n\t\t"prepare": "dabay6-commit-config hooks"\n\t}\n}\n'
  );
  assert.equal(read('.gitignore'), 'dist/\nnode_modules\n');
  assert.equal(must('git', ['config', 'core.hooksPath'], folder).trim(), '.githooks');
  assert.ok(output.includes('cspell.json, .husky/'), output);
  assert.ok(output.includes('#moving-onto-the-package'), output);
  assert.equal(read('.husky/commit-msg'), 'echo old\n');
});

test("setup leaves a prepare of the repository's own, and says what to add to it (SETUP-5)", () => {
  write('package.json', '{\n  "scripts": { "prepare": "npm run build" }\n}\n');

  assert.ok(setup().includes('Add "dabay6-commit-config hooks" to "prepare" in package.json'));
  assert.equal(read('package.json'), '{\n  "scripts": { "prepare": "npm run build" }\n}\n');

  write('package.json', '{\n  "scripts": { "prepare": "npm run build && dabay6-commit-config hooks" }\n}\n');
  assert.ok(!setup().includes('Add "dabay6-commit-config hooks"'));
});

test("setup ignores node_modules, and keeps Windows' line endings in the files it edits (SETUP-5)", () => {
  write('package.json', '{\r\n  "private": true\r\n}\r\n');
  write('.gitignore', 'dist/');
  setup();
  assert.equal(read('.gitignore'), 'dist/\nnode_modules/\n');
  assert.equal(read('package.json').replaceAll('\r\n', '').includes('\n'), false);
});

test('setup leaves the CI steps out once a workflow runs the check (SETUP-6)', () => {
  write(
    '.github/workflows/ci.yml',
    'jobs:\n  a:\n    steps:\n      - run: npx --no-install dabay6-commit-config check\n'
  );

  const output = setup();

  assert.ok(!output.includes('Add these steps'), output);
  assert.ok(output.includes('required check on the default branch'), output);
});

test('setup passes over a folder among the workflows (SETUP-6)', () => {
  write('.github/workflows/archive/old.yml', 'jobs: {}\n');
  assert.ok(setup().includes('Add these steps'));
});

test('setup and the other commands need a git checkout, and setup a package.json (SETUP-1)', () => {
  rmSync(join(folder, 'package.json'));
  assert.ok(command(folder, ['setup']).output.includes('There is no package.json'));

  rmSync(join(folder, '.git'), { force: true, recursive: true });

  const { output, status } = command(folder, ['setup'], { GIT_CEILING_DIRECTORIES: tmpdir() });

  assert.equal(status, 1, output);
  assert.ok(output.includes('not a git checkout'), output);
});

test('hooks turns the hooks on, but not outside git nor when npm packs or publishes (HOOK-54)', () => {
  const path = () => {
    return run('git', ['config', 'core.hooksPath'], folder).output.trim();
  };

  for (const packing of ['pack', 'publish']) {
    assert.equal(command(folder, ['hooks'], { npm_command: packing }).status, 0);
    assert.equal(path(), '');
  }

  assert.equal(command(folder, ['hooks'], { npm_command: 'ci' }).status, 0);
  assert.equal(path(), '.githooks');

  rmSync(join(folder, '.git'), { force: true, recursive: true });

  const { output, status } = command(folder, ['hooks'], { GIT_CEILING_DIRECTORIES: tmpdir() });

  assert.equal(status, 0, output);
  assert.ok(output.includes('not a git checkout'), output);
});

test('wrong arguments print the usage and exit with 2 (CI-54)', () => {
  for (const args of [
    [],
    ['chekc'],
    ['message'],
    ['staged', 'more'],
    ['check', '--form', 'main'],
    ['check', '--from', 'main'],
  ]) {
    const { output, status } = command(folder, args);

    assert.equal(status, 2, `${args.join(' ')}: ${output}`);
    assert.ok(output.includes('Usage: dabay6-commit-config <command>'), output);
  }
});
