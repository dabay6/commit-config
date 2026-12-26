import conventional from '@commitlint/config-conventional';
import assert from 'node:assert/strict';
import { readFileSync, rmSync } from 'node:fs';
import { join } from 'node:path';
import { after, test } from 'node:test';

import config from '@dabay6/commit-config';

import { lint, makeConsumer, ROOT } from './helpers.mjs';

/** The lowest commitlint the package's peer range allows. */
const LOWEST = '21.2.0';

/**
 * The npm arguments that install commitlint as it stood at that version. The date is after its release and before the
 * next one's, so npm takes every other commitlint package from that time too. `@commitlint/rules` is named because npm
 * would otherwise move it up to the version the package ships, and the tests would pass without the shipped rules.
 *
 * Whoever changes the lowest version in `peerDependencies` changes `LOWEST` and the date too; `npm view @commitlint/cli
 * time` lists the dates. The `[header-breaking-change]` test below proves that the shipped rules run only while the
 * lowest version lacks that rule: once it has it, use a newer rule there, or drop the test if there is none.
 */
const OLD = ['--save-exact', '--before=2026-07-01', `@commitlint/cli@${LOWEST}`, `@commitlint/rules@${LOWEST}`];

/** A scratch consumer whose commitlint is the oldest one allowed. */
const FOLDER = makeConsumer([], OLD);

after(() => {
  return rmSync(FOLDER, { force: true, recursive: true });
});

/**
 * Reads a `package.json`.
 *
 * @param {string} folder - The folder it is in.
 * @returns {Record<string, any>} What it holds.
 */
const manifest = (folder) => {
  return JSON.parse(readFileSync(join(folder, 'package.json'), 'utf8'));
};

/**
 * The version of a commitlint package at the top of the consumer's `node_modules`, not of a copy inside the package.
 *
 * @param {string} name - The package's name, without its scope.
 * @returns {string} Its version.
 */
const installed = (name) => {
  return manifest(join(FOLDER, 'node_modules', '@commitlint', name)).version;
};

test('the package ships code for every rule its config names, those turned off included (PKG-41, TEST-40)', () => {
  const [plugin] = config.plugins;
  const missing = Object.keys({ ...conventional.rules, ...config.rules }).filter((name) => {
    return typeof plugin.rules[name] !== 'function';
  });

  assert.deepEqual(missing, []);
});

test('the old consumer runs the lowest commitlint the peer range allows, and nothing newer (TEST-41a)', () => {
  assert.equal(manifest(ROOT).peerDependencies['@commitlint/cli'], `>=${LOWEST} <22`);
  assert.equal(installed('cli'), LOWEST);

  for (const name of ['lint', 'load', 'parse', 'resolve-extends', 'rules']) {
    const version = installed(name);

    assert.ok(version.localeCompare(LOWEST, 'en', { numeric: true }) <= 0, `${name} is at ${version}`);
  }
});

test('good messages pass on the lowest commitlint, with no warning (TEST-41a)', () => {
  for (const message of [
    'fix: add the missing check\n',
    'feat!: drop the old reader\n',
    'fix: add the missing check\n\nThe check was left out before.\n\nReviewed-by: Someone\n',
  ]) {
    const { output, passed } = lint(FOLDER, message);

    assert.ok(passed, output);
    assert.ok(!output.includes('warnings'), output);
  }
});

test('the shipped rules read the body and the footer the lowest commitlint parsed (TEST-41a)', () => {
  const body = lint(FOLDER, 'fix: add the missing check\nThe check was left out before.\n\nReviewed-by: Someone\n');
  const footer = lint(FOLDER, 'fix: add the missing check\n\nThe check was left out before.\nReviewed-by: Someone\n');

  assert.ok(body.output.includes('[body-leading-blank]'), body.output);
  assert.ok(footer.output.includes('[footer-leading-blank]'), footer.output);
});

test('bad messages are refused by name on the lowest commitlint, by a rule it lacks too (TEST-41a)', () => {
  const type = lint(FOLDER, 'nope: add the missing check\n');
  const header = lint(FOLDER, 'BREAKING CHANGE: drop the old reader\n');

  assert.ok(!type.passed, type.output);
  assert.ok(type.output.includes('[type-enum]'), type.output);
  assert.ok(!header.passed, header.output);
  assert.ok(header.output.includes('[header-breaking-change]'), header.output);
});
