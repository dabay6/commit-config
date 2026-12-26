import conventional from '@commitlint/config-conventional';
import assert from 'node:assert/strict';
import { readFileSync, rmSync } from 'node:fs';
import { createRequire } from 'node:module';
import { join } from 'node:path';
import { after, test } from 'node:test';
import { pathToFileURL } from 'node:url';

import config from '#root/index.mjs';

import { lint, makeConsumer } from './helpers.mjs';

/** Another commitlint than the package's, one major version older. */
const OTHER = '20.1.0';

/** A scratch repository that has that commitlint itself. */
const FOLDER = makeConsumer([`@commitlint/cli@${OTHER}`]);

after(() => {
  return rmSync(FOLDER, { force: true, recursive: true });
});

/**
 * Where a package's own dependency is.
 *
 * @param {string} from - A file of the package.
 * @param {string} name - The dependency.
 * @returns {string} Its main file.
 */
const dependency = (from, name) => {
  return createRequire(from).resolve(name);
};

test('the commitlint the package brings has code for every rule its config names (PKG-52, TEST-40)', async () => {
  const cli = dependency(import.meta.url, '@commitlint/cli/package.json');
  const rules = dependency(dependency(cli, '@commitlint/lint'), '@commitlint/rules');
  const { default: builtIn } = await import(pathToFileURL(rules).href);
  const [plugin] = config.plugins;
  const missing = Object.keys({ ...conventional.rules, ...config.rules }).filter((name) => {
    return typeof { ...builtIn, ...plugin.rules }[name] !== 'function';
  });

  assert.deepEqual(missing, []);
});

test("a repository's own, older commitlint is not the one that checks (PKG-51)", () => {
  const { version } = JSON.parse(
    readFileSync(join(FOLDER, 'node_modules', '@commitlint', 'cli', 'package.json'), 'utf8')
  );

  assert.equal(version, OTHER);

  // commitlint 20 has no rule of this name, so only the package's own can refuse by it.
  const { output, passed } = lint(FOLDER, 'BREAKING CHANGE: drop the old reader\n');

  assert.equal(passed, false, output);
  assert.ok(output.includes('[header-breaking-change]'), output);
  assert.ok(lint(FOLDER, 'fix: add the missing check\n').passed);
});
