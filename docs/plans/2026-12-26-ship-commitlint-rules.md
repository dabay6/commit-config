# Ship the commitlint rules the config turns on: implementation plan

**Goal:** Make the package check messages on every commitlint its peer range allows, by shipping the code of the rules
its config turns on.

**Architecture:** `@commitlint/rules` becomes a dependency pinned like `@commitlint/config-conventional`, and `index.mjs`
spreads it into the one plugin object the config already carries, which commitlint reads before it looks for missing
rules. A new test file checks that no rule lacks code, and runs messages in a scratch repository whose commitlint is the
oldest one allowed.

**Spec:** docs/specs/2026-12-26-ship-commitlint-rules-design.md

**Implements:** PKG-40, PKG-41, TEST-40, TEST-41, TEST-41a, TEST-41b, REL-40, REL-41, LIVE-40

## Decisions

Each is the session's call.

- **Both tests live in a new file,** `test/shipped-rules.test.mjs`, so the slow install of the old commitlint runs beside
  the other test files and not after them.
- **`makeConsumer` takes a second parameter,** `old`: npm's arguments for the first install. When it is given, the
  second install is the packed package alone, as TEST-41 says. Its other callers do not change.
- **The test imports the package by its own name,** `@dabay6/commit-config`, which Node resolves to this repository
  through `exports`, so it reads the config as a consumer does.
- **The lockfile is edited by hand to what npm writes,** less one thing: npm would also add the package's `bin` entry to
  the lockfile, which it lacks today and which has nothing to do with this change.
- **Two commits.** Task 1 is the `fix` REL-41 asks for, with the subject
  `fix: ship the commitlint rules, so an older commitlint 21 checks messages`. Task 2 is a `docs` commit.

The code of Task 1 was run in a throwaway clone before this plan was submitted: all 57 tests, Biome, ESLint and cspell
passed on Linux. With the dependency added but not put in the plugin object, four of the five new tests failed; the fifth
checks only the installed versions.

## Global constraints

- The peer range stays `>=21.2.0 <22`, and the README's Install section and command stay as they are.
- Which messages pass does not change: the rules, their limits, the British list, the hooks and the CI check.
- `@commitlint/rules` is pinned to exactly `21.3.0`.
- release-please sets the version, so no task changes it, nor the README's pinned `1.2.0`.

## Review focus

- **The two-step install on Windows,** where npm runs through a shell: Task 1's tests, on the Windows CI runner.
- **The other test files after `makeConsumer` changes:** they still get the development versions of commitlint and
  cspell. The whole suite in Task 1, Step 4 covers it.
- **A real commit through the husky hook on the old commitlint,** which no test makes: Task 3's live check.

### Task 1: Ship the rules

**Implements:** PKG-40, PKG-41, TEST-40, TEST-41, TEST-41a, TEST-41b, REL-41

**Test:** `node --test test/shipped-rules.test.mjs`

**Files:** `test/shipped-rules.test.mjs` (new), `test/helpers.mjs`, `index.mjs`, `package.json`, `package-lock.json`

**Interfaces:**
- Consumes: `lint`, `must`, `devVersion` and `ROOT` as `test/helpers.mjs` has them.
- Produces: `makeConsumer(extra = [], old = [])`, and a config whose plugin object holds every rule `@commitlint/rules`
  exports.

- [ ] **Step 1: Write the failing tests**

```js path=test/shipped-rules.test.mjs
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
```

```js edit path=test/helpers.mjs
<<<<<<< find
 * @param {string[]} [extra] - More packages to install, as `name@version`.
 * @returns {string} The consumer's folder, a git repository on `main`.
 */
export const makeConsumer = (extra = []) => {
=======
 * @param {string[]} [extra] - More packages to install, as `name@version`.
 * @param {string[]} [old] - npm's arguments to install an older commitlint first; the package is then installed over
 *   it, without the commitlint and cspell the tests run on.
 * @returns {string} The consumer's folder, a git repository on `main`.
 */
export const makeConsumer = (extra = [], old = []) => {
>>>>>>> replace
<<<<<<< find
  writeFileSync(join(folder, 'package.json'), `${JSON.stringify({ private: true }, null, 2)}\n`);
  must(
    'npm',
    [
      'install',
      '--no-audit',
      '--no-fund',
      '--prefer-offline',
      `./${tarball}`,
      devVersion('@commitlint/cli'),
      devVersion('cspell'),
      ...extra,
    ],
    folder
  );
=======
  writeFileSync(join(folder, 'package.json'), `${JSON.stringify({ private: true }, null, 2)}\n`);

  const install = ['install', '--no-audit', '--no-fund', '--prefer-offline'];
  const tools = old.length > 0 ? [] : [devVersion('@commitlint/cli'), devVersion('cspell')];

  if (old.length > 0) {
    must('npm', [...install, ...old], folder);
  }

  must('npm', [...install, `./${tarball}`, ...tools, ...extra], folder);
>>>>>>> replace
```

- [ ] **Step 2: Run them and see them fail**

Run: `node --test test/shipped-rules.test.mjs`
Expected: four of the five tests fail: the first lists the rules with no code, and the three that check messages show
`RangeError: Found rules without implementation: header-breaking-change.` The test of the installed versions passes.

- [ ] **Step 3: Ship the rules**

```js edit path=index.mjs
<<<<<<< find
import local from './plugin.mjs';
=======
import builtIn from '@commitlint/rules';

import local from './plugin.mjs';
>>>>>>> replace
<<<<<<< find
  // commitlint keeps one plugin object, so the spell check's rules and the body-line rule go in together.
  plugins: [{ rules: { ...spell.rules, ...local.rules } }],
=======
  // commitlint keeps one plugin object, so every rule goes in together. commitlint's own rules are among them:
  // config-conventional turns them on by name, and a repository's commitlint may be too old to hold their code.
  plugins: [{ rules: { ...builtIn, ...spell.rules, ...local.rules } }],
>>>>>>> replace
```

```json edit path=package.json
<<<<<<< find
    "@commitlint/config-conventional": "21.3.0",
=======
    "@commitlint/config-conventional": "21.3.0",
    "@commitlint/rules": "21.3.0",
>>>>>>> replace
```

```json edit path=package-lock.json
<<<<<<< find
        "@commitlint/config-conventional": "21.3.0",
        "cspell-lib": "10.7.0"
=======
        "@commitlint/config-conventional": "21.3.0",
        "@commitlint/rules": "21.3.0",
        "cspell-lib": "10.7.0"
>>>>>>> replace
<<<<<<< find
      "integrity": "sha512-quMTkkqv/ESih+faPbSBW9guBEmSDXfJMtTYTQvV3iz5leLO6Wqes8q5N6TtLkF113pO9zu1soW09BdbTskcnQ==",
      "dev": true,
=======
      "integrity": "sha512-quMTkkqv/ESih+faPbSBW9guBEmSDXfJMtTYTQvV3iz5leLO6Wqes8q5N6TtLkF113pO9zu1soW09BdbTskcnQ==",
>>>>>>> replace
<<<<<<< find
      "integrity": "sha512-YxGoiXD/HXNXLJPrQwE5poXa+XH0CBEm+mdvbHQP0g6MV/dmJyUFCzPNzZbxL93GvZ70TmtTK0Z0/IBpAqHv8g==",
      "dev": true,
=======
      "integrity": "sha512-YxGoiXD/HXNXLJPrQwE5poXa+XH0CBEm+mdvbHQP0g6MV/dmJyUFCzPNzZbxL93GvZ70TmtTK0Z0/IBpAqHv8g==",
>>>>>>> replace
<<<<<<< find
      "integrity": "sha512-xq6eQIazhsJRvfXygKbrhDL0zlHQa0tfHtPW1t7+8LEAVMQ6ALpXdqUjvWWzwNUr0ydt0aCqSO1o+Dqa7f7pKA==",
      "dev": true,
=======
      "integrity": "sha512-xq6eQIazhsJRvfXygKbrhDL0zlHQa0tfHtPW1t7+8LEAVMQ6ALpXdqUjvWWzwNUr0ydt0aCqSO1o+Dqa7f7pKA==",
>>>>>>> replace
<<<<<<< find
      "integrity": "sha512-bd1BFII7p1EQZre9Kaj+kKaMFP3cFCdt21K7DItVux9XP5WjLgJ0/Uy1pJJh9aPwVJ6SKg62PxqlZaHI8hQAXw==",
      "dev": true,
=======
      "integrity": "sha512-bd1BFII7p1EQZre9Kaj+kKaMFP3cFCdt21K7DItVux9XP5WjLgJ0/Uy1pJJh9aPwVJ6SKg62PxqlZaHI8hQAXw==",
>>>>>>> replace
<<<<<<< find
      "integrity": "sha512-FJGi3boRWj37yPXkjLxSJnz0NZoDrBZbmWFz1EBu4bi57oeiOubUrucPwm4TEF4z5G4RIfD28utqMrXa/evTNQ==",
      "dev": true,
=======
      "integrity": "sha512-FJGi3boRWj37yPXkjLxSJnz0NZoDrBZbmWFz1EBu4bi57oeiOubUrucPwm4TEF4z5G4RIfD28utqMrXa/evTNQ==",
>>>>>>> replace
```

- [ ] **Step 4: Run the tests and see them pass**

Run: `npm ci`
Expected: npm accepts the lockfile and installs; `@commitlint/rules` is at 21.3.0.

Run: `node --test`
Expected: every test passes. It takes about two minutes.

Run: `npm run lint`
Expected: Biome, ESLint and cspell report no problem.

- [ ] **Step 5: Commit**

```sh
git add index.mjs package.json package-lock.json test/helpers.mjs test/shipped-rules.test.mjs
git commit -m "fix: ship the commitlint rules, so an older commitlint 21 checks messages"
```

Expected: the commit hook accepts the message and the commit is made.

### Task 2: The version policy names the shipped rules

**Implements:** REL-40

**Test:** `node --test test/readme.test.mjs`

**Files:** `test/readme.test.mjs`, `README.md`

**Interfaces:**
- Consumes: `README` as `test/readme.test.mjs` has it.
- Produces: nothing another task uses.

- [ ] **Step 1: Write the failing test**

```js edit path=test/readme.test.mjs
<<<<<<< find
test("the packed package's README carries
=======
test('the README counts an update of the shipped commitlint rules as it does one of their settings (REL-40)', () => {
  assert.ok(README.includes('`@commitlint/config-conventional` or `@commitlint/rules` that tightens a rule'));
});

test("the packed package's README carries
>>>>>>> replace
```

- [ ] **Step 2: Run it and see it fail**

Run: `node --test test/readme.test.mjs`
Expected: the new test fails, and the others pass.

- [ ] **Step 3: Write the README's line**

```md edit path=README.md
<<<<<<< find
  in the CI check, a fix that tightens one of the package's rules, a major update of `cspell-lib`, or an update of
  `@commitlint/config-conventional` that tightens a rule the package keeps.
=======
  in the CI check, a fix that tightens one of the package's rules, a major update of `cspell-lib`, or an update of
  `@commitlint/config-conventional` or `@commitlint/rules` that tightens a rule the config turns on.
>>>>>>> replace
```

- [ ] **Step 4: Run the test and see it pass**

Run: `node --test test/readme.test.mjs`
Expected: every test passes.

- [ ] **Step 5: Commit**

```sh
git add README.md test/readme.test.mjs
git commit -m "docs: count updates of the shipped rules in the version policy"
```

Expected: the commit hook accepts the message and the commit is made.

### Task 3: Live check

**Implements:** LIVE-40

**Check:** In a scratch folder with its own home folder, make a git repository with a name and email set, and install
commitlint as it stood at 21.2.0 (`npm install --save-exact --before=2026-07-01 @commitlint/cli@21.2.0
@commitlint/rules@21.2.0`), then `@dabay6/commit-config` 1.2.2 and husky, with the README's commitlint config, cspell
settings and hook. Then:

- With 1.2.2, `git commit --allow-empty -m "fix: add the missing check"` fails with
  `RangeError: Found rules without implementation: header-breaking-change.`
- Install this branch's `npm pack` tarball in its place. `npm ls @commitlint/rules` shows the repository's own copy
  still at 21.2.0, and 21.3.0 inside `@dabay6/commit-config`.
- The same commit now succeeds.
- `git commit --allow-empty -m "nope: add the missing check"` is refused with `[type-enum]`.
