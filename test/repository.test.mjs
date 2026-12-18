import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { test } from 'node:test';

import { ROOT } from './helpers.mjs';

/**
 * A file of the repository's.
 *
 * @param {string} path - Its path from the root.
 * @returns {string} Its text.
 */
const read = (path) => {
  return readFileSync(join(ROOT, path), 'utf8');
};

/**
 * Asserts a file holds each piece of text.
 *
 * @param {string} path - The file.
 * @param {string[]} pieces - The text it must hold.
 */
const holds = (path, pieces) => {
  const text = read(path);

  for (const piece of pieces) {
    assert.ok(text.includes(piece), `${path} lacks ${piece}`);
  }
};

test("release-please releases the node package from the manifest's version, the first as 1.0.0 (REL-1, REL-1a)", () => {
  const config = JSON.parse(read('release-please-config.json'));

  assert.equal(config.packages['.']['release-type'], 'node');
  // The pin is there only until the first release (docs/go-public-checklist.md, step 6).
  assert.ok(['1.0.0', undefined].includes(config.packages['.']['release-as']));
  assert.deepEqual(JSON.parse(read('.release-please-manifest.json')), {
    '.': JSON.parse(read('package.json')).version,
  });
});

test("CI tests on Linux and Windows with .NET, lints, and checks commits with the package's command (TEST-5, CHECK-1)", () => {
  holds('.github/workflows/ci.yml', [
    'ubuntu-24.04',
    'windows-2025',
    'actions/setup-dotnet',
    'npm test',
    'npm run lint',
    'fetch-depth: 0',
    'node bin/dabay6-commit-check.mjs',
  ]);
});

test('releases publish through trusted publishing behind NPM_PUBLISH, with a token that gives the release pull request CI (REL-3, REL-3a)', () => {
  holds('.github/workflows/release.yml', [
    'RELEASE_PLEASE_TOKEN',
    'environment: release',
    'id-token: write',
    "vars.NPM_PUBLISH == 'true'",
    'npm publish',
  ]);
});

test('Dependabot moves npm and GitHub Actions pins with chore(deps) commits (REL-3a)', () => {
  holds('.github/dependabot.yml', ['package-ecosystem: npm', 'package-ecosystem: github-actions', 'prefix: chore']);
});

test('the go-public checklist covers the hand publish, trusted publishing and the repository page (REL-1a, REL-3, DOC-5)', () => {
  holds('docs/go-public-checklist.md', ['npm publish --dry-run', 'NPM_PUBLISH', 'release-as', 'gh repo edit']);
});
