# Build and publish @dabay6/commit-config: implementation plan

**Goal:** Build the `@dabay6/commit-config` package in this repository, with its rules, spelling settings,
CI check, documented hooks, tests, README and release pipeline, ready for its first release.

**Architecture:** The repository root is the package: plain ES modules with JSDoc and no build step. The rules
come from yak-analyzer's `commit-config/` folder, with `commitlint-plugin-cspell` replaced by the package's own
spell rules on `cspell-lib`. Every test installs the package packed, into a scratch consumer set up from the
`examples/` files the README shows, so the README's setup is the one tested.

**Spec:** docs/specs/2026-12-18-shared-commit-config-design.md

**Implements:** PKG-1 to PKG-6, RULE-1 to RULE-3, SPELL-1 to SPELL-3, CHECK-1 to CHECK-6, HOOK-1 to HOOK-3, TEST-1 to TEST-6, REL-1, REL-1a, REL-2, REL-2a, REL-3, REL-3a, REL-4, DOC-1 to DOC-5, MOVE-6

MOVE-1 to MOVE-4 are outside this plan (spec, "yak-analyzer moves onto the package"): they are one pull request
in yak-analyzer after REL-1a. MOVE-5 was done when the spec was approved.

## Global constraints

- Node 22.18.0 or later (`engines`); CI runs Node 22.18.0, the floor.
- Exact pins: `@commitlint/config-conventional` 21.3.0 and `cspell-lib` 10.7.0 as `dependencies`;
  `@commitlint/cli` as a peer, `>=21.2.0 <22`; no install scripts (PKG-4, PKG-5).
- The rules are yak-analyzer's unchanged: 13 types, kebab-case scope, subject 4 to 72, body lines 4 to 80
  or empty, spell check of every part, default ignores plus Dependabot (RULE-1).
- The help link is `https://github.com/dabay6/commit-config#fixing-a-refused-message` (RULE-2, DOC-3).
- The spell rule's config search stops at `git rev-parse --show-toplevel` (RULE-3).
- The CI check starts git and commitlint with no shell, commitlint as `process.execPath` with
  `node_modules/@commitlint/cli/cli.js`, and always passes `--verbose` (CHECK-6).
- Hooks never run `npx` or anything that could fetch a package (HOOK-1).
- The British list is yak-analyzer's 55 entries (SPELL-3).

## Decisions made here

- **commitlint 21.3.0** is the dev and tested version, the newest 21; the peer range starts at 21.2.0,
  yak-analyzer's, which the rules were written against (session's call).
- **The `examples/` folder** holds every file (its cspell config as `consumer-cspell.json`, so cspell does not
  take it as the config of the folder's own files) the README tells a consumer to write, and the tests copy them
  into each scratch consumer; `test/readme.test.mjs` holds the README to their exact text. The folder is not
  in the package's `files` (session's call: one copy of each, tested).
- **Husky.Net's fail-closed checks live in `.husky/commit-msg`,** the POSIX `sh` script git runs, before it
  calls `dotnet husky run`; the task itself only runs commitlint (session's call: a Husky.Net task cannot
  print HOOK-2's line when `node` is missing).
- **Tests** use `node:test`, as yak-analyzer's do. Each test file builds its own scratch consumer with
  `npm pack --ignore-scripts` and `npm install --prefer-offline`, so the tests need the npm registry or a warm
  cache. Husky.Net's test is skipped where `dotnet` is not installed; CI installs it on both systems.
- **The first release** is pinned with `"release-as": "1.0.0"` in `release-please-config.json`, removed by the
  first commit after the release; the go-public checklist says so (REL-1a).
- **The hook's measured time (DOC-4a)** goes into the README in the live-check task, as an amendment with
  its reason: the number exists only once measured.
- **Lint** is Biome with `@dabay6/biome-config/node` and ESLint with `@dabay6/eslint-config`'s `base` and
  `biomeCompat` presets (owner: the repository holds code, so it uses both, as its siblings do), then cspell on
  the repository's own files with the package's base settings and `.cspell/project-words.txt`. The `base`
  preset is the plain-JavaScript one; the package has no TypeScript. These are development dependencies only:
  eslint-config and biome-config will in turn take this package as a development dependency, and npm never
  installs a package's development dependencies for the packages that use it, so the three do not form an
  install loop.
  The repository's cspell check leaves out `docs/specs/` and `docs/plans/`: yakshaver lints those itself, and
  the approved spec, which cannot change, quotes a British spelling.
- **CI's release-please job** uses `secrets.RELEASE_PLEASE_TOKEN` in a `release` environment, as yak-analyzer's
  does, so the release pull request gets a CI run (REL-3a).

## Review focus

- **Windows paths in the spell rule's stop URL:** `git rev-parse --show-toplevel` prints `C:/...` on Windows;
  `resolve` and `sep` turn it into a folder URL. Pinned by `test/rules.test.mjs` running on `windows-2025` in CI
  (Task 1's tests, Task 6's matrix).
- **A consumer config whose `ignorePaths` matches `COMMIT_EDITMSG`** would skip the message's spell check. Not
  tested; the name is git's own and no dabay6 config ignores it.
- **A malformed `GITHUB_EVENT_PATH`** (no `pull_request`, unreadable file) makes the CI check throw, which
  fails the job with Node's error rather than one line. Accepted: GitHub writes that file, and the job still
  fails closed.
- **commitlint missing in CI** makes `node` fail on the missing `cli.js` with Node's error, closed still.

### Task 1: The rules, the spelling settings and the consumer test harness

**Implements:** PKG-1 to PKG-6, RULE-1 to RULE-3, SPELL-1 to SPELL-3, TEST-1 to TEST-3

**Test:** `node --test test/rules.test.mjs`

**Files:** `package.json`, `index.mjs`, `plugin.mjs`, `spell.mjs`, `cspell-base.json`, `cspell-commit.json`,
`examples/commitlint.config.mjs`, `examples/consumer-cspell.json`, `test/helpers.mjs`, `test/rules.test.mjs`,
`biome.json`, `eslint.config.mjs`, `cspell.json`, `.cspell/project-words.txt`, `.gitignore`, `LICENSE`, `package-lock.json`
(generated)

**Interfaces:**
- Consumes: yak-analyzer's `commit-config/index.mjs`, `plugin.mjs`, `cspell-settings.json` and
  `index.test.mjs`, as of 2026-12-18.
- Produces: the package's default export (the commitlint config), its `./cspell-base.json` and
  `./cspell-commit.json` exports; `test/helpers.mjs` exporting `ROOT`, `IDENTITY`, `run`, `must`,
  `devVersion`, `makeConsumer` and `lint`, which Tasks 2, 3 and 5 use.

- [ ] **Step 1: Write the failing test**

```js path=test/helpers.mjs
// cspell:ignore zorblax
import { spawnSync } from 'node:child_process';
import { copyFileSync, mkdirSync, mkdtempSync, readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

/** The repository's root, which is the package. */
export const ROOT = join(import.meta.dirname, '..');

/** Whether the tests run on Windows, where npm is a `.cmd` that needs a shell. */
const WINDOWS = process.platform === 'win32';

/** The package's own `package.json`, for the versions the tests install. */
const PACKAGE = JSON.parse(readFileSync(join(ROOT, 'package.json'), 'utf8'));

/** git options that let a test commit on any machine: a name, an email, and no signing. */
export const IDENTITY = [
  '-c',
  'user.name=Commit Config Tests',
  '-c',
  'user.email=tests@example.com',
  '-c',
  'commit.gpgsign=false',
];

/**
 * Runs a command and keeps what it printed.
 *
 * @param {string} command - The command.
 * @param {string[]} args - Its arguments.
 * @param {string} cwd - The folder it runs in.
 * @param {NodeJS.ProcessEnv} [env] - Its environment.
 * @returns {{ status: number | null, output: string }} Its exit status, and its output and errors together.
 */
export const run = (command, args, cwd, env = process.env) => {
  const ran = spawnSync(command, args, { cwd, encoding: 'utf8', env, shell: WINDOWS && command === 'npm' });

  return { status: ran.status, output: `${ran.stdout}${ran.stderr}` };
};

/**
 * Runs a command that must succeed.
 *
 * @param {string} command - The command.
 * @param {string[]} args - Its arguments.
 * @param {string} cwd - The folder it runs in.
 * @returns {string} What it printed.
 */
export const must = (command, args, cwd) => {
  const ran = run(command, args, cwd);

  if (ran.status !== 0) {
    throw new Error(`${command} ${args.join(' ')} failed in ${cwd}:\n${ran.output}`);
  }

  return ran.output;
};

/**
 * A development dependency of the package, as `name@version` for `npm install`.
 *
 * @param {string} name - The package's name.
 * @returns {string} The name and the version the package pins.
 */
export const devVersion = (name) => `${name}@${PACKAGE.devDependencies[name]}`;

/**
 * Makes a scratch consumer, as the README sets one up: the package packed and installed from its tarball with
 * commitlint and cspell, the example commitlint and cspell configs, a word list holding `zorblax`, and git.
 *
 * @param {string[]} [extra] - More packages to install, as `name@version`.
 * @returns {string} The consumer's folder, a git repository on `main`.
 */
export const makeConsumer = (extra = []) => {
  const folder = mkdtempSync(join(tmpdir(), 'commit-config-consumer-'));

  must('npm', ['pack', '--ignore-scripts', '--silent', '--pack-destination', folder], ROOT);

  const tarball = readdirSync(folder).find((name) => name.endsWith('.tgz'));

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
  copyFileSync(join(ROOT, 'examples', 'commitlint.config.mjs'), join(folder, 'commitlint.config.mjs'));
  copyFileSync(join(ROOT, 'examples', 'consumer-cspell.json'), join(folder, 'cspell.json'));
  mkdirSync(join(folder, '.cspell'));
  writeFileSync(join(folder, '.cspell', 'project-words.txt'), 'zorblax\n');
  must('git', ['init', '--quiet', '--initial-branch', 'main'], folder);

  return folder;
};

/**
 * Runs the consumer's commitlint on a message as a hook does, from the message file git writes.
 *
 * @param {string} folder - The consumer.
 * @param {string} message - The message, as written.
 * @returns {{ passed: boolean, output: string }} Whether it passed, and what commitlint printed.
 */
export const lint = (folder, message) => {
  const file = join(folder, '.git', 'COMMIT_EDITMSG');

  writeFileSync(file, message);

  const ran = run(process.execPath, [join(folder, 'node_modules', '@commitlint', 'cli', 'cli.js'), '--edit', file], folder);

  return { passed: ran.status === 0, output: ran.output };
};
```

```js path=test/rules.test.mjs
// cspell:ignore chekc qwxzt zorbleflux frobnak colour zorblax gibberishx
import assert from 'node:assert/strict';
import { renameSync, rmSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { after, test } from 'node:test';

import { lint, makeConsumer, run } from './helpers.mjs';

/** A scratch consumer with the package installed from its tarball and an `extends`-only config (TEST-1, TEST-2). */
const FOLDER = makeConsumer();

after(() => rmSync(FOLDER, { recursive: true, force: true }));

/**
 * Asserts a message passes.
 *
 * @param {string} message - The message.
 */
const passes = (message) => {
  const { passed, output } = lint(FOLDER, message);

  assert.ok(passed, output);
};

/**
 * Asserts a message is refused by one rule, named in brackets as commitlint prints it.
 *
 * @param {string} message - The message.
 * @param {string} rule - The rule's name.
 * @returns {string} What commitlint printed.
 */
const refused = (message, rule) => {
  const { passed, output } = lint(FOLDER, message);

  assert.ok(!passed, `${message} passed`);
  assert.ok(output.includes(`[${rule}]`), output);

  return output;
};

/**
 * Whether the consumer's own cspell accepts a text in a `.txt` file, as its file spell script would check it.
 *
 * @param {string} text - The file's text.
 * @returns {boolean} Whether cspell found nothing.
 */
const fileSpells = (text) => {
  writeFileSync(join(FOLDER, 'words.txt'), `${text}\n`);

  const ran = run(
    process.execPath,
    [join(FOLDER, 'node_modules', 'cspell', 'bin.mjs'), '--no-progress', '--no-summary', 'words.txt'],
    FOLDER
  );

  rmSync(join(FOLDER, 'words.txt'));

  return ran.status === 0;
};

/** A subject of exactly 72 characters, of real words. */
const SUBJECT_72 = `${'checks '.repeat(10)}it`;

/** A body line of exactly 80 characters, of real words. */
const LINE_80 = `${'words '.repeat(12)}and some`;

test('a plain conventional message passes (RULE-1)', () => {
  passes('fix: add the missing check\n');
  passes('feat(reader): read the new files\n\nRead them as the others are read.\n');
});

test('the type is one of the thirteen, wip and deps among them (RULE-1)', () => {
  refused('feature: add the missing check\n', 'type-enum');
  passes('wip: park the work for now\n');
  passes('deps: move the parser pins\n');
  passes('revert: undo the last change\n');
});

test('the scope is in kebab-case (RULE-1)', () => {
  passes('fix(some-scope): add the missing check\n');
  refused('fix(SomeScope): add the missing check\n', 'scope-case');
});

test('the subject is from 4 to 72 characters after the type and scope, however long the scope (RULE-1)', () => {
  assert.equal(SUBJECT_72.length, 72);
  passes(`fix: ${SUBJECT_72}\n`);
  passes(`fix(a-scope-long-enough-to-push-the-header-past-a-hundred): ${SUBJECT_72}\n`);
  refused(`fix: ${SUBJECT_72}s\n`, 'subject-max-length');
  refused('fix: add\n', 'subject-min-length');
});

test('the subject may be in sentence case, not PascalCase or upper case, with no end period or space (RULE-1)', () => {
  passes('fix: Add the missing check\n');
  refused('fix: ADD THE MISSING CHECK\n', 'subject-case');
  refused('fix: AddTheMissingCheck\n', 'subject-case');
  refused('fix: add the missing check.\n', 'subject-full-stop');
  refused('fix: add the missing check \n', 'header-trim');
});

test("every body line is empty or 4 to 80 characters, git's comment lines and the scissors left out (RULE-1)", () => {
  assert.equal(LINE_80.length, 80);
  passes(`fix: add the missing check\n\n${LINE_80}\n`);
  refused(`fix: add the missing check\n\n${LINE_80}.\n`, 'body-line-length');
  refused('fix: add the missing check\n\nok\n', 'body-line-length');
  passes(`fix: add the missing check\n\nThe body.\n# ${LINE_80} and more\n#\n`);
  passes(
    `fix: add the missing check\n\nThe body.\n# ------------------------ >8 ------------------------\n${LINE_80} and more\nok\n`
  );
});

test('the spell check reads every part, but not code, links, paths or hashes (RULE-3, SPELL-1)', () => {
  refused('fix: add the chekc\n', 'cspell/subject');
  refused('fix(chekc): add the missing check\n', 'cspell/scope');
  refused('fix: add the missing check\n\nThe chekc is added.\n', 'cspell/body');
  refused('fix: fix the colour of the line\n', 'cspell/subject');
  passes('fix: read `qwxzt` before the rest\n');
  passes('fix: read the qwxzt/frobnak file first\n');
  passes('fix: add the missing check\n\nSee https://example.com/qwxzt/frobnak for why.\n');
  passes('fix: restore what 0a1b2c3d changed\n');
});

test('the spell check reads no comment line and nothing below the scissors (RULE-1, RULE-3)', () => {
  passes('fix: add the missing check\n\n# zorbleflux frobnak\n');
  passes('fix: add the missing check\n\n# ------------------------ >8 ------------------------\nzorbleflux frobnak\n');
});

test("merge commits and Dependabot's commits are not checked (RULE-1)", () => {
  passes('Merge pull request #12 from someone/some-branch\n\nAdd the check\n');
  passes("Merge remote-tracking branch 'origin/main' into some-branch\n");

  const dependabot = [
    'chore(deps): bump frobnak from 1.2.3 to 1.2.4',
    '',
    'Bumps [frobnak](https://example.com/someone/frobnak) from 1.2.3 to 1.2.4, a line well over eighty characters.',
    '---',
    'updated-dependencies:',
    '- dependency-name: frobnak',
    '...',
    '',
    'Signed-off-by: dependabot[bot] <support@github.com>',
    '',
  ].join('\n');

  passes(dependabot);
  assert.equal(lint(FOLDER, dependabot.replace('Signed-off-by: dependabot[bot] <support@github.com>\n', '')).passed, false);
});

test("a refusal names the rule and its limit, the body-line rule the line and length, and the package's help link (RULE-2)", () => {
  const long = refused(`fix: ${SUBJECT_72}s\n`, 'subject-max-length');

  assert.ok(long.includes('72'), long);
  assert.ok(long.includes('https://github.com/dabay6/commit-config#fixing-a-refused-message'), long);

  const body = refused(`fix: add the missing check\n\nThe body.\n${LINE_80}.\n`, 'body-line-length');

  assert.ok(body.includes('line 4'), body);
  assert.ok(body.includes('from 4 to 80'), body);
  assert.ok(body.includes('81'), body);
});

test("a word in the consumer's own list passes in a message (RULE-3, SPELL-2)", () => {
  passes('fix: add the zorblax check\n');
});

test('a word gets the same verdict from the message check and from cspell checking a file (TEST-3)', () => {
  for (const word of ['colour', 'gibberishx', 'zorblax']) {
    const message = lint(FOLDER, `fix: add the ${word} check\n`).passed;

    assert.equal(fileSpells(`add the ${word} check`), message, word);
  }
});

test('code in backticks is skipped in messages but checked in files under the base settings (SPELL-1)', () => {
  passes('fix: read `qwxzt` before the rest\n');
  assert.equal(fileSpells('read `qwxzt` before the rest'), false);
});

test("without the consumer's config the commit settings apply alone (RULE-3)", () => {
  const config = join(FOLDER, 'cspell.json');
  const parked = join(FOLDER, 'cspell.parked');

  renameSync(config, parked);

  try {
    refused('fix: fix the colour of the line\n', 'cspell/subject');
    passes('fix: read `qwxzt` before the rest\n');
    refused('fix: add the zorblax check\n', 'cspell/subject');
  } finally {
    renameSync(parked, config);
  }
});
```

```js path=examples/commitlint.config.mjs
export default { extends: ['@dabay6/commit-config'] };
```

```json path=examples/consumer-cspell.json
{
  "$schema": "https://raw.githubusercontent.com/streetsidesoftware/cspell/main/cspell.schema.json",
  "version": "0.2",
  "import": ["@dabay6/commit-config/cspell-base.json"],
  "dictionaries": ["project-words"],
  "dictionaryDefinitions": [
    {
      "name": "project-words",
      "path": "./.cspell/project-words.txt",
      "addWords": true
    }
  ],
  "ignorePaths": ["**/node_modules/**", "package-lock.json", ".cspell/**"]
}
```

- [ ] **Step 2: Run the test to verify it fails**

```sh
node --test test/rules.test.mjs
```

Expected: FAIL: `npm pack` fails in `makeConsumer`, since the repository has no `package.json` yet.

- [ ] **Step 3: Write the package**

```json path=package.json
{
  "name": "@dabay6/commit-config",
  "version": "0.0.0",
  "description": "Shared commitlint and cspell config for dabay6 repositories: Conventional Commits rules, American spelling, and a pull request commit check.",
  "keywords": [
    "commitlint",
    "commitlint-config",
    "conventional-commits",
    "cspell",
    "spelling",
    "husky",
    "dabay6"
  ],
  "type": "module",
  "license": "MIT",
  "engines": {
    "node": ">=22.18.0"
  },
  "publishConfig": {
    "access": "public",
    "registry": "https://registry.npmjs.org/"
  },
  "repository": {
    "type": "git",
    "url": "git+https://github.com/dabay6/commit-config.git"
  },
  "homepage": "https://github.com/dabay6/commit-config#readme",
  "bugs": "https://github.com/dabay6/commit-config/issues",
  "exports": {
    ".": "./index.mjs",
    "./cspell-base.json": "./cspell-base.json",
    "./cspell-commit.json": "./cspell-commit.json",
    "./package.json": "./package.json"
  },
  "files": [
    "index.mjs",
    "plugin.mjs",
    "spell.mjs",
    "cspell-base.json",
    "cspell-commit.json"
  ],
  "scripts": {
    "lint": "biome check . && eslint . && cspell --no-progress .",
    "prepare": "husky",
    "test": "node --test"
  },
  "peerDependencies": {
    "@commitlint/cli": ">=21.2.0 <22"
  },
  "dependencies": {
    "@commitlint/config-conventional": "21.3.0",
    "cspell-lib": "10.7.0"
  },
  "devDependencies": {
    "@biomejs/biome": "2.6.11",
    "@commitlint/cli": "21.3.0",
    "@dabay6/biome-config": "1.4.0",
    "@dabay6/eslint-config": "9.7.0",
    "cspell": "10.7.0",
    "eslint": "10.17.0",
    "husky": "9.1.7"
  }
}
```

```js path=index.mjs
import local from './plugin.mjs';
import spell from './spell.mjs';

/** The commit types: Conventional Commits' own, and `wip` and `deps`. */
const TYPES = [
  'feat',
  'fix',
  'docs',
  'style',
  'refactor',
  'perf',
  'test',
  'chore',
  'ci',
  'build',
  'revert',
  'wip',
  'deps',
];

/** The sign-off GitHub writes on every commit Dependabot makes, whose body no one can change. */
const DEPENDABOT = /^Signed-off-by: dependabot\[bot\] <support@github\.com>$/mu;

/** The README's section on fixing a refused message, which commitlint prints under each refusal. */
const HELP = 'https://github.com/dabay6/commit-config#fixing-a-refused-message';

/**
 * The commit config: Conventional Commits with the owner's rules, spell-checked. A consumer's
 * `commitlint.config.mjs` extends it and adds nothing.
 */
const config = {
  extends: ['@commitlint/config-conventional'],
  helpUrl: HELP,
  // commitlint keeps one plugin object, so the spell check's rules and the body-line rule go in together.
  plugins: [{ rules: { ...spell.rules, ...local.rules } }],
  ignores: [(message) => DEPENDABOT.test(message)],
  rules: {
    'body-line-length': [2, 'always', [4, 80]],
    'cspell/body': [2, 'always'],
    'cspell/footer': [2, 'always'],
    'cspell/header': [2, 'always'],
    'cspell/scope': [2, 'always'],
    'cspell/subject': [2, 'always'],
    'cspell/type': [2, 'always'],
    'header-max-length': [0, 'always', 100],
    'scope-case': [2, 'always', 'kebab-case'],
    'subject-case': [2, 'never', ['pascal-case', 'upper-case']],
    'subject-full-stop': [2, 'never', '.'],
    'subject-max-length': [2, 'always', 72],
    'subject-min-length': [2, 'always', 4],
    'type-enum': [2, 'always', TYPES],
  },
};

export default config;
```

```js path=plugin.mjs
/** The line `git commit -v` writes above the diff it adds; git strips it and all below it. */
const SCISSORS = '# ------------------------ >8 ------------------------';

/**
 * The lines after a message's header that a person wrote: git's `#` lines, and everything from the
 * scissors line on, left out.
 *
 * @param {string} raw - The whole message, as written.
 * @returns {{ number: number, text: string }[]} Each line, with its number in the message, from 1.
 */
const writtenLines = (raw) => {
  const lines = raw.replaceAll('\r\n', '\n').split('\n');
  const scissors = lines.indexOf(SCISSORS);

  return lines
    .slice(1, scissors === -1 ? undefined : scissors)
    .map((text, index) => ({ number: index + 2, text }))
    .filter(({ text }) => !text.startsWith('#'));
};

/**
 * Whether a written line is not empty and has fewer or more characters than the rule allows.
 *
 * @param {string} text - The line.
 * @param {[number, number]} value - The least and the most characters.
 * @returns {boolean} Whether the line breaks the rule.
 */
const outOfRange = (text, [least, most]) => {
  return text.length > 0 && (text.length < least || text.length > most);
};

/**
 * Every line after the header is empty, or from the least to the most characters long.
 *
 * @param {{ raw?: string }} parsed - The parsed message; its `raw` is the whole message.
 * @param {string} [when] - `always`, or `never` to turn the rule around.
 * @param {[number, number]} [value] - The least and the most characters.
 * @returns {[boolean, string?]} Whether the message passes, and why not.
 */
const bodyLineLength = ({ raw = '' }, when = 'always', value = [4, 80]) => {
  const [least, most] = value;
  const wrong = writtenLines(raw).find(({ text }) => outOfRange(text, value));

  if (when === 'never') {
    return wrong === undefined ? [false, `a body line must be under ${least} or over ${most} characters`] : [true];
  }

  return wrong === undefined
    ? [true]
    : [
        false,
        `body line ${wrong.number} must be from ${least} to ${most} characters, current length is ${wrong.text.length}`,
      ];
};

/** The commit config's own rules, as a commitlint plugin. */
const plugin = {
  rules: {
    'body-line-length': bodyLineLength,
  },
};

export default plugin;
```

```js path=spell.mjs
import { spawnSync } from 'node:child_process';
import { join, resolve, sep } from 'node:path';
import { pathToFileURL } from 'node:url';

import { readSettings, spellCheckDocument } from 'cspell-lib';

/** The parts of a message the spell check reads, as commitlint parses them. */
const PARTS = ['type', 'scope', 'subject', 'header', 'body', 'footer'];

/** The commit settings: the base settings, and the patterns that leave code, links, paths and hashes unchecked. */
const COMMIT_SETTINGS = new URL('./cspell-commit.json', import.meta.url);

/** The name a message is checked under, in the folder commitlint runs in, so cspell finds that folder's config. */
const MESSAGE_NAME = 'COMMIT_EDITMSG';

/** The commit settings and the place the config search stops, read once for every rule of a run. */
let context;

/**
 * The repository a folder is in, or the folder itself outside one: the consumer's config search stops there, so a
 * config above the repository never changes a verdict.
 *
 * @param {string} folder - The folder commitlint runs in.
 * @returns {string} The folder the search stops at.
 */
const searchRoot = (folder) => {
  const ran = spawnSync('git', ['rev-parse', '--show-toplevel'], { cwd: folder, encoding: 'utf8' });

  return ran.status === 0 ? resolve(ran.stdout.trim()) : folder;
};

/**
 * Reads the commit settings and finds where the config search stops, the first time a rule asks.
 *
 * @returns {Promise<{ folder: string, settings: object, stop: URL }>} The folder commitlint runs in, the
 * commit settings, and the folder the search stops at, as a URL.
 */
const loadContext = () => {
  if (context === undefined) {
    const folder = process.cwd();

    context = readSettings(COMMIT_SETTINGS).then((settings) => ({
      folder,
      settings,
      stop: pathToFileURL(`${searchRoot(folder)}${sep}`),
    }));
  }

  return context;
};

/**
 * The words cspell does not accept in a text, with the commit settings merged under the consumer's own config.
 *
 * @param {string | null | undefined} text - The part of the message.
 * @returns {Promise<string[]>} Each word cspell refused, in order.
 */
const misspelled = async (text) => {
  if (!text) {
    return [];
  }

  const { folder, settings, stop } = await loadContext();
  const { issues } = await spellCheckDocument(
    { uri: pathToFileURL(join(folder, MESSAGE_NAME)).href, text, languageId: 'plaintext' },
    { generateSuggestions: false, stopConfigSearchAt: [stop] },
    settings
  );

  return issues.map((issue) => issue.text);
};

/**
 * A rule that spell-checks one part of the message.
 *
 * @param {string} part - The part, as commitlint parses it.
 * @returns {(parsed: Record<string, string | null>) => Promise<[boolean, string?]>} The rule.
 */
const rule = (part) => async (parsed) => {
  const words = await misspelled(parsed[part]);

  return words.length === 0 ? [true] : [false, `Spelling error found in ${part}: ${words.join(', ')}`];
};

/** The spell check's rules, `cspell/<part>`, as a commitlint plugin. */
const plugin = {
  rules: Object.fromEntries(PARTS.map((part) => [`cspell/${part}`, rule(part)])),
};

export default plugin;
```

<!-- cspell:disable -->

```json path=cspell-base.json
{
  "$schema": "https://raw.githubusercontent.com/streetsidesoftware/cspell/main/cspell.schema.json",
  "version": "0.2",
  "language": "en",
  "words": ["commitlint"],
  "flagWords": [
    "acknowledgement->acknowledgment",
    "amongst->among",
    "artefact->artifact",
    "artefacts->artifacts",
    "calibre->caliber",
    "cancelled->canceled",
    "cancelling->canceling",
    "catalogue->catalog",
    "centre->center",
    "centred->centered",
    "centres->centers",
    "colour->color",
    "coloured->colored",
    "colours->colors",
    "colourway->colorway",
    "colourways->colorways",
    "dreamt->dreamed",
    "endeavour->endeavor",
    "enrol->enroll",
    "favour->favor",
    "favoured->favored",
    "favourite->favorite",
    "favours->favors",
    "fibre->fiber",
    "flavour->flavor",
    "fulfil->fulfill",
    "grey->gray",
    "harbour->harbor",
    "honour->honor",
    "honoured->honored",
    "honours->honors",
    "instal->install",
    "judgement->judgment",
    "labelled->labeled",
    "labelling->labeling",
    "labour->labor",
    "learnt->learned",
    "litre->liter",
    "metre->meter",
    "metres->meters",
    "modelled->modeled",
    "modelling->modeling",
    "plough->plow",
    "programme->program",
    "rumour->rumor",
    "signalled->signaled",
    "signalling->signaling",
    "spelt->spelled",
    "storey->story",
    "synthesise->synthesize",
    "synthesised->synthesized",
    "theatre->theater",
    "totalling->totaling",
    "tyre->tire",
    "whilst->while"
  ]
}
```

<!-- cspell:enable -->

```json path=cspell-commit.json
{
  "$schema": "https://raw.githubusercontent.com/streetsidesoftware/cspell/main/cspell.schema.json",
  "version": "0.2",
  "import": ["./cspell-base.json"],
  "ignoreRegExpList": [
    "/`[^`\\n]*`/g",
    "/\\bhttps?:\\/\\/\\S+/gi",
    "/(?:\\.{0,2}\\/)?[\\w.@-]+(?:\\/[\\w.@*-]+)+\\/?/g",
    "/\\b[0-9a-f]{7,40}\\b/g"
  ]
}
```

```json path=biome.json
{
  "$schema": "https://biomejs.dev/schemas/2.6.11/schema.json",
  "root": true,
  "extends": ["@dabay6/biome-config/node"],
  "vcs": {
    "clientKind": "git",
    "enabled": true,
    "useIgnoreFile": true
  }
}
```

```js path=eslint.config.mjs
import dabay6 from '@dabay6/eslint-config';

/** The plain-JavaScript preset, with the style rules Biome owns turned off. */
export default [...dabay6.configs.base, ...dabay6.configs.biomeCompat, { ignores: ['node_modules/**'] }];
```

```json path=cspell.json
{
  "$schema": "https://raw.githubusercontent.com/streetsidesoftware/cspell/main/cspell.schema.json",
  "version": "0.2",
  "import": ["./cspell-base.json"],
  "dictionaries": ["commit-config"],
  "dictionaryDefinitions": [
    {
      "name": "commit-config",
      "path": "./.cspell/project-words.txt",
      "addWords": true
    }
  ],
  "ignorePaths": [
    "**/node_modules/**",
    "package-lock.json",
    "CHANGELOG.md",
    ".cspell/**",
    "cspell-base.json",
    "docs/specs/**",
    "docs/plans/**"
  ]
}
```

```text path=.cspell/project-words.txt
bricklog
dabay
EDITMSG
gpgsign
npmjs
Pugh
Remel
toplevel
```

```text path=.gitignore
node_modules/
*.tgz
```

```text path=LICENSE
MIT License

Copyright (c) 2026 Remel Pugh

Permission is hereby granted, free of charge, to any person obtaining a copy
of this software and associated documentation files (the "Software"), to deal
in the Software without restriction, including without limitation the rights
to use, copy, modify, merge, publish, distribute, sublicense, and/or sell
copies of the Software, and to permit persons to whom the Software is
furnished to do so, subject to the following conditions:

The above copyright notice and this permission notice shall be included in all
copies or substantial portions of the Software.

THE SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND, EXPRESS OR
IMPLIED, INCLUDING BUT NOT LIMITED TO THE WARRANTIES OF MERCHANTABILITY,
FITNESS FOR A PARTICULAR PURPOSE AND NONINFRINGEMENT. IN NO EVENT SHALL THE
AUTHORS OR COPYRIGHT HOLDERS BE LIABLE FOR ANY CLAIM, DAMAGES OR OTHER
LIABILITY, WHETHER IN AN ACTION OF CONTRACT, TORT OR OTHERWISE, ARISING FROM,
OUT OF OR IN CONNECTION WITH THE SOFTWARE OR THE USE OR OTHER DEALINGS IN THE
SOFTWARE.
```

- [ ] **Step 4: Install the development dependencies, which writes the lockfile**

```sh
npm install --ignore-scripts --no-audit --no-fund
```

Expected: `added <n> packages`, and a new `package-lock.json`, committed with this task.

- [ ] **Step 5: Run the test to verify it passes**

```sh
node --test test/rules.test.mjs
```

Expected: PASS, every test.

- [ ] **Step 6: Commit**

```sh
git add -A && git commit -m "feat: add the shared commit rules and spelling settings"
```

Expected: one commit on `feat/shared-commit-config`.

### Task 2: The CI check

**Implements:** CHECK-1 to CHECK-6, TEST-4

**Test:** `node --test test/check.test.mjs`

**Files:** `bin/dabay6-commit-check.mjs`, `test/check.test.mjs`, `package.json`

**Interfaces:**
- Consumes: `test/helpers.mjs` (Task 1); the consumer's `node_modules/@commitlint/cli/cli.js` and
  commitlint config; `GITHUB_EVENT_NAME` and `GITHUB_EVENT_PATH`.
- Produces: the `dabay6-commit-check` command (`bin`), which Task 6's CI job runs.

- [ ] **Step 1: Write the failing test**

```js path=test/check.test.mjs
import assert from 'node:assert/strict';
import { rmSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { after, before, test } from 'node:test';

import { IDENTITY, makeConsumer, must, run } from './helpers.mjs';

/** A scratch consumer, whose git history the tests build. */
const FOLDER = makeConsumer();

after(() => rmSync(FOLDER, { recursive: true, force: true }));

/** The CI check as the consumer installs it. */
const BIN = join(FOLDER, 'node_modules', '@dabay6', 'commit-config', 'bin', 'dabay6-commit-check.mjs');

/**
 * Runs git in the consumer.
 *
 * @param {...string} args - git's arguments.
 * @returns {string} What git printed.
 */
const git = (...args) => must('git', [...IDENTITY, ...args], FOLDER);

/**
 * Commits with a message and no change, skipping any hook.
 *
 * @param {string} message - The message.
 */
const commit = (message) => {
  git('commit', '--allow-empty', '--no-verify', '--quiet', '-m', message);
};

/** @returns {string} The commit checked out. */
const head = () => git('rev-parse', 'HEAD').trim();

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
const check = (args, env = {}) => run(process.execPath, [BIN, ...args], FOLDER, { ...process.env, ...env });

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
  const { status, output } = check([], pullRequest('main', head()));

  assert.equal(status, 0, output);
});

test('a refused commit fails the check and is named in its output (CHECK-2, CHECK-6)', () => {
  commit('Add the thing without a type');

  try {
    const { status, output } = check([], pullRequest('main', head()));

    assert.notEqual(status, 0, output);
    assert.ok(output.includes('Add the thing without a type'), output);
    assert.ok(output.includes('[type-empty]'), output);
  } finally {
    git('reset', '--hard', '--quiet', 'HEAD~1');
  }
});

test('any other event prints one line naming it and exits 0 (CHECK-3)', () => {
  const { status, output } = check([], { GITHUB_EVENT_NAME: 'push' });

  assert.equal(status, 0, output);
  assert.ok(output.includes('push'), output);
});

test('a base branch missing from the checkout fails with one line asking for the whole history (CHECK-5)', () => {
  const { status, output } = check([], pullRequest('gone', head()));

  assert.equal(status, 1, output);
  assert.ok(output.includes('fetch-depth: 0'), output);
});

test('a head with no history in common with the base fails the same way (CHECK-5)', () => {
  git('switch', '--quiet', '--orphan', 'lonely');
  commit('fix: start a history of its own');

  try {
    const { status, output } = check([], pullRequest('main', head()));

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
```

- [ ] **Step 2: Run the test to verify it fails**

```sh
node --test test/check.test.mjs
```

Expected: FAIL: the installed package has no `bin/dabay6-commit-check.mjs`, so `node` cannot find it.

- [ ] **Step 3: Write the command**

```js path=bin/dabay6-commit-check.mjs
#!/usr/bin/env node
import { spawnSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { parseArgs } from 'node:util';

/** The prefix of every line the command prints itself. */
const NAME = 'dabay6-commit-check';

/**
 * Runs git with no shell.
 *
 * @param {...string} args - git's arguments.
 * @returns {number | null} git's exit status.
 */
const git = (...args) => spawnSync('git', args, { stdio: 'ignore' }).status;

/**
 * The range a GitHub Actions pull request event asks to check: every commit its head has and the base branch,
 * as fetched, does not.
 *
 * @returns {{ from: string, to: string } | undefined} The range, or nothing on any other event.
 */
const fromEvent = () => {
  if (process.env.GITHUB_EVENT_NAME !== 'pull_request') {
    return undefined;
  }

  const event = JSON.parse(readFileSync(process.env.GITHUB_EVENT_PATH ?? '', 'utf8'));

  return { from: `origin/${event.pull_request.base.ref}`, to: event.pull_request.head.sha };
};

/**
 * Checks each commit of a pull request, or of the range given, with the commitlint and the config of the folder
 * it runs in.
 *
 * @returns {number} The exit status: commitlint's, 0 with nothing to check, 1 when the range is not in the
 * checkout, 2 for a wrong argument.
 */
const main = () => {
  const { values } = parseArgs({ options: { from: { type: 'string' }, to: { type: 'string' } } });

  if ((values.from === undefined) !== (values.to === undefined)) {
    console.error(`${NAME}: give both --from and --to, or neither.`);

    return 2;
  }

  const range = values.from === undefined ? fromEvent() : { from: values.from, to: values.to };

  if (range === undefined) {
    console.info(`${NAME}: no pull request to check on a ${process.env.GITHUB_EVENT_NAME ?? 'local'} run.`);

    return 0;
  }

  const known = git('rev-parse', '--verify', '--quiet', `${range.from}^{commit}`) === 0;

  if (!(known && git('merge-base', range.from, range.to) === 0)) {
    console.error(
      `${NAME}: ${range.from} or its history in common with ${range.to} is not in this checkout: check out the whole history (fetch-depth: 0).`
    );

    return 1;
  }

  const cli = join(process.cwd(), 'node_modules', '@commitlint', 'cli', 'cli.js');
  const ran = spawnSync(process.execPath, [cli, '--from', range.from, '--to', range.to, '--verbose'], {
    stdio: 'inherit',
  });

  return ran.status ?? 1;
};

process.exitCode = main();
```

```json edit path=package.json
<<<<<<< find
  "files": [
    "index.mjs",
=======
  "bin": {
    "dabay6-commit-check": "bin/dabay6-commit-check.mjs"
  },
  "files": [
    "bin",
    "index.mjs",
>>>>>>> replace
```

- [ ] **Step 4: Run the test to verify it passes**

```sh
node --test test/check.test.mjs
```

Expected: PASS, every test.

- [ ] **Step 5: Commit**

```sh
git add -A && git commit -m "feat: add the pull request commit check"
```

Expected: one commit.

### Task 3: The documented hooks, under husky and Husky.Net

**Implements:** HOOK-1 to HOOK-3, TEST-5

**Test:** `node --test test/hooks.test.mjs test/husky-net.test.mjs`

**Files:** `examples/husky/commit-msg`, `examples/husky-net/commit-msg`, `examples/husky-net/task-runner.json`,
`test/hooks.test.mjs`, `test/husky-net.test.mjs`

**Interfaces:**
- Consumes: `test/helpers.mjs` (Task 1); husky 9.1.7 from the package's dev dependencies; Husky.Net 0.9.1,
  Dabay6.Libraries' version, from NuGet.
- Produces: the hook files the README shows (Task 4) and this repository's hook copies (Task 5).

- [ ] **Step 1: Write the failing test**

```js path=test/hooks.test.mjs
import assert from 'node:assert/strict';
import { chmodSync, copyFileSync, mkdirSync, mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { after, before, test } from 'node:test';

import { devVersion, IDENTITY, makeConsumer, must, ROOT, run } from './helpers.mjs';

/** A scratch consumer with husky installed, as a JavaScript repository has it. */
const FOLDER = makeConsumer([devVersion('husky')]);

/** A repository with the hook but nothing installed, as a fresh clone is. */
const BARE = mkdtempSync(join(tmpdir(), 'commit-config-bare-'));

after(() => {
  rmSync(FOLDER, { recursive: true, force: true });
  rmSync(BARE, { recursive: true, force: true });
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
const commit = (folder, message) => run('git', [...IDENTITY, 'commit', '--allow-empty', '-m', message], folder, ENV);

before(() => {
  must(process.execPath, [join(FOLDER, 'node_modules', 'husky', 'bin.js')], FOLDER);
  copyFileSync(join(ROOT, 'examples', 'husky', 'commit-msg'), join(FOLDER, '.husky', 'commit-msg'));

  must('git', ['init', '--quiet', '--initial-branch', 'main'], BARE);
  mkdirSync(join(BARE, 'hooks'));
  copyFileSync(join(ROOT, 'examples', 'husky', 'commit-msg'), join(BARE, 'hooks', 'commit-msg'));
  chmodSync(join(BARE, 'hooks', 'commit-msg'), 0o755);
  must('git', ['config', 'core.hooksPath', 'hooks'], BARE);
});

test("husky's hook lets a good message commit (HOOK-1, TEST-5)", () => {
  const { status, output } = commit(FOLDER, 'fix: add the missing check');

  assert.equal(status, 0, output);
});

test("husky's hook refuses a bad message, with the rule and the help link (HOOK-1, TEST-5)", () => {
  const { status, output } = commit(FOLDER, 'Add the missing check');

  assert.notEqual(status, 0, output);
  assert.ok(output.includes('[type-empty]'), output);
  assert.ok(output.includes('#fixing-a-refused-message'), output);
});

test('the hook with nothing installed refuses the commit with one line saying to run npm ci (HOOK-2)', () => {
  const { status, output } = commit(BARE, 'fix: add the missing check');

  assert.notEqual(status, 0, output);
  assert.ok(output.includes('run `npm ci`'), output);
});
```

```js path=test/husky-net.test.mjs
import assert from 'node:assert/strict';
import { chmodSync, copyFileSync, rmSync } from 'node:fs';
import { join } from 'node:path';
import { test } from 'node:test';

import { IDENTITY, makeConsumer, must, ROOT, run } from './helpers.mjs';

/** The Husky.Net version Dabay6.Libraries and bricklog run. */
const HUSKY_NET = '0.9.1';

/** Whether the .NET SDK is here; CI installs it on Linux and Windows. */
const DOTNET = run('dotnet', ['--version'], ROOT).status === 0;

test(
  "Husky.Net's documented hook lets a good message commit and refuses a bad one (HOOK-1, HOOK-3, TEST-5)",
  { skip: DOTNET ? false : 'the .NET SDK is not installed' },
  () => {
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
    } finally {
      rmSync(folder, { recursive: true, force: true });
    }
  }
);
```

- [ ] **Step 2: Run the test to verify it fails**

```sh
node --test test/hooks.test.mjs test/husky-net.test.mjs
```

Expected: FAIL: `examples/husky/commit-msg` and the Husky.Net files do not exist, so the copies throw.

- [ ] **Step 3: Write the hooks**

```sh path=examples/husky/commit-msg
# commit-msg, run by husky: @dabay6/commit-config checks the message being written. Where the tools are not
# installed it refuses the commit, never letting it through unchecked, and never runs npx, which could fetch a
# package.
if ! command -v node >/dev/null 2>&1; then
  echo "Node is needed to check this commit's message: install Node, then commit again." >&2
  exit 1
fi

if [ ! -f node_modules/@commitlint/cli/cli.js ]; then
  echo "commitlint is not installed in this repository: run \`npm ci\` in its root, then commit again." >&2
  exit 1
fi

node node_modules/@commitlint/cli/cli.js --edit "$1"
```

```sh path=examples/husky-net/commit-msg
#!/bin/sh
. "$(dirname "$0")/_/husky.sh"

# commit-msg, run by Husky.Net: @dabay6/commit-config checks the message being written. Where the tools are not
# installed it refuses the commit, never letting it through unchecked.
if ! command -v node >/dev/null 2>&1; then
  echo "Node is needed to check this commit's message: install Node, then commit again." >&2
  exit 1
fi

if [ ! -f node_modules/@commitlint/cli/cli.js ]; then
  echo "commitlint is not installed in this repository: run \`npm ci\` in its root, then commit again." >&2
  exit 1
fi

dotnet husky run --name commit-message --args "$1"
```

```json path=examples/husky-net/task-runner.json
{
  "$schema": "https://alirezanet.github.io/Husky.Net/schema.json",
  "tasks": [
    {
      "name": "commit-message",
      "command": "node",
      "args": ["node_modules/@commitlint/cli/cli.js", "--edit", "${args}"]
    }
  ]
}
```

- [ ] **Step 4: Run the test to verify it passes**

```sh
node --test test/hooks.test.mjs test/husky-net.test.mjs
```

Expected: PASS; the Husky.Net test is skipped only where `dotnet --version` fails.

- [ ] **Step 5: Commit**

```sh
git add -A && git commit -m "feat: add the husky and Husky.Net hook setups"
```

Expected: one commit.

### Task 4: The README

**Implements:** DOC-1 to DOC-4, REL-2, REL-2a, REL-4, HOOK-3

**Test:** `node --test test/readme.test.mjs`

**Files:** `README.md`, `examples/github-actions/commits.yml`, `test/readme.test.mjs`

**Interfaces:**
- Consumes: the `examples/` files of Tasks 1 and 3; the help link in `index.mjs`.
- Produces: the README every consumer follows, with the section `## Fixing a refused message` the help link
  names.

- [ ] **Step 1: Write the failing test**

```js path=test/readme.test.mjs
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
const read = (path) => readFileSync(join(ROOT, path), 'utf8');

/** The README. */
const README = read('README.md');

/** Each file the README tells a consumer to write, as the tests use it. */
const EXAMPLES = [
  'examples/commitlint.config.mjs',
  'examples/consumer-cspell.json',
  'examples/husky/commit-msg',
  'examples/husky-net/commit-msg',
  'examples/husky-net/task-runner.json',
  'examples/github-actions/commits.yml',
];

test('the README shows each example file exactly as the tests use it (DOC-1, HOOK-1)', () => {
  for (const file of EXAMPLES) {
    assert.ok(README.includes(read(file).trimEnd()), file);
  }
});

test('the README has the section the help link names (RULE-2, DOC-3)', () => {
  assert.ok(README.includes('\n## Fixing a refused message\n'));
  assert.ok(read('index.mjs').includes('#fixing-a-refused-message'));
});

test('the README covers each topic the spec asks of it (DOC-1 to DOC-4, HOOK-3)', () => {
  for (const heading of [
    '## What it checks',
    '## Install',
    '## Spelling',
    '## The hook',
    '### .NET repositories, with Husky.Net',
    '## The CI check',
    '## Fixing a refused message',
    '## Moving onto the package',
    '## Versions and releases',
    '## Windows and IDE Git clients',
  ]) {
    assert.ok(README.includes(`\n${heading}\n`), heading);
  }
});
```

```yaml path=examples/github-actions/commits.yml
  commits:
    name: Commit messages
    if: github.event_name == 'pull_request'
    runs-on: ubuntu-24.04
    steps:
      - uses: actions/checkout@v7
        with:
          fetch-depth: 0
          persist-credentials: false
      - uses: actions/setup-node@v7
        with:
          node-version: 22
      - run: npm ci --ignore-scripts
      - run: npx --no-install dabay6-commit-check
```

- [ ] **Step 2: Run the test to verify it fails**

```sh
node --test test/readme.test.mjs
```

Expected: FAIL: the README holds one line, none of the examples and none of the headings.

- [ ] **Step 3: Write the README**

````markdown path=README.md
# @dabay6/commit-config

Shared commit message rules and American spelling for dabay6 repositories, as one npm package: a
[commitlint](https://commitlint.js.org/) config, [cspell](https://cspell.org/) settings with a British-to-American
list, and a command that checks every commit of a pull request in CI.

Every dabay6 repository used to carry its own copy of these settings, and the copies drifted: different types,
different limits, a British list of 55 words in one repository and none in another. Each repository now installs
this package and copies nothing.

## What it checks

A commit message is `type(scope)!: subject`, then an optional body and footer, as
[Conventional Commits](https://www.conventionalcommits.org/) says.

- **The type** is one of `feat`, `fix`, `docs`, `style`, `refactor`, `perf`, `test`, `chore`, `ci`, `build`,
  `revert`, `wip` and `deps`.
- **The scope,** when there is one, is in kebab-case: `fix(some-scope): …`.
- **The subject** is from 4 to 72 characters, counted after `type(scope)!: `. It may be in sentence case, but not
  in PascalCase or upper case, and it ends in no period or space. The header as a whole has no limit.
- **Every body line** is empty or from 4 to 80 characters. Lines starting with `#`, which git writes as comments,
  are skipped, and so is everything from git's scissors line
  (`# ------------------------ >8 ------------------------`) down, which `git commit -v` writes above the diff.
- **The spelling** of every part is checked in American English. A British spelling is refused, and the
  refusal names the American one. Text in backticks, links, file paths and commit hashes are not checked.
- **Not checked at all:** merge commits, `fixup!`, `squash!` and `amend!` commits, git's own `Revert "…"`
  messages, and commits Dependabot makes, known by their `Signed-off-by: dependabot[bot] <support@github.com>`
  line.

A refused message names each rule it broke, such as `[type-enum]` or `[subject-max-length]`, with the limit, and
links to [Fixing a refused message](#fixing-a-refused-message).

## Install

The package needs Node 22.18 or later and commitlint 21, which the repository installs itself:

```sh
npm install --save-dev --save-exact @dabay6/commit-config @commitlint/cli
```

Pin the exact version, as `--save-exact` does, and let Dependabot move it (see
[Versions and releases](#versions-and-releases)). Install with `npm ci` from the committed lockfile, so every
machine checks with the same words.

Then add `commitlint.config.mjs` at the repository's root, with nothing else in it:

```js
export default { extends: ['@dabay6/commit-config'] };
```

## Spelling

The spell check of commit messages always uses the package's settings, with the British list, and adds the
repository's own `cspell.json` on top: its words, dictionaries and ignore patterns. The search for that file
starts in the repository's root and goes no higher.

Write `cspell.json` at the root, importing the package's base settings, with the repository's own word list:

```json
{
  "$schema": "https://raw.githubusercontent.com/streetsidesoftware/cspell/main/cspell.schema.json",
  "version": "0.2",
  "import": ["@dabay6/commit-config/cspell-base.json"],
  "dictionaries": ["project-words"],
  "dictionaryDefinitions": [
    {
      "name": "project-words",
      "path": "./.cspell/project-words.txt",
      "addWords": true
    }
  ],
  "ignorePaths": ["**/node_modules/**", "package-lock.json", ".cspell/**"]
}
```

`.cspell/project-words.txt` holds one word a line. A word added there passes both in commit messages and in the
repository's own spell check of its files, if it runs one (`cspell --no-progress .`).

The package exports two settings files:

- `@dabay6/commit-config/cspell-base.json`: English, the British list and the word `commitlint`. This is the one a
  repository's `cspell.json` imports.
- `@dabay6/commit-config/cspell-commit.json`: the base, plus the patterns that skip text in backticks, links, paths
  and hashes. Commit messages use it; a repository's files never should, since in files those patterns would hide
  real misspellings.

A repository that runs `cspell` on its files should keep it on the same major version as the package's
`cspell-lib`, 10 today, or a word can pass in files and fail in messages.

## The hook

A git `commit-msg` hook refuses a bad message before the commit exists. In a JavaScript repository it runs
through [husky](https://typicode.github.io/husky/): add `husky` to the development dependencies,
`"prepare": "husky"` to the scripts, and this as `.husky/commit-msg`:

```sh
# commit-msg, run by husky: @dabay6/commit-config checks the message being written. Where the tools are not
# installed it refuses the commit, never letting it through unchecked, and never runs npx, which could fetch a
# package.
if ! command -v node >/dev/null 2>&1; then
  echo "Node is needed to check this commit's message: install Node, then commit again." >&2
  exit 1
fi

if [ ! -f node_modules/@commitlint/cli/cli.js ]; then
  echo "commitlint is not installed in this repository: run \`npm ci\` in its root, then commit again." >&2
  exit 1
fi

node node_modules/@commitlint/cli/cli.js --edit "$1"
```

In a fresh clone, until `npm ci` has run, the hook refuses every commit with that one line.

### .NET repositories, with Husky.Net

A .NET repository runs the same check through [Husky.Net](https://alirezanet.github.io/Husky.Net/), with Node
beside the .NET SDK.

**First,** at the repository's root, add a `package.json` holding only the check, add `commitlint.config.mjs` and
`cspell.json` as above, and add `node_modules/` to `.gitignore`:

```json
{
  "private": true,
  "devDependencies": {
    "@commitlint/cli": "21.3.0",
    "@dabay6/commit-config": "1.0.0"
  }
}
```

**Then** replace the commit-message tasks in `.husky/task-runner.json` (the C# scripts under `.husky/csx/`) with one
task that runs commitlint with `node`. Husky.Net passes it the message file as `${args}`:

```json
{
  "$schema": "https://alirezanet.github.io/Husky.Net/schema.json",
  "tasks": [
    {
      "name": "commit-message",
      "command": "node",
      "args": ["node_modules/@commitlint/cli/cli.js", "--edit", "${args}"]
    }
  ]
}
```

**Then** make `.husky/commit-msg` check that the tools are installed, and run that task:

```sh
#!/bin/sh
. "$(dirname "$0")/_/husky.sh"

# commit-msg, run by Husky.Net: @dabay6/commit-config checks the message being written. Where the tools are not
# installed it refuses the commit, never letting it through unchecked.
if ! command -v node >/dev/null 2>&1; then
  echo "Node is needed to check this commit's message: install Node, then commit again." >&2
  exit 1
fi

if [ ! -f node_modules/@commitlint/cli/cli.js ]; then
  echo "commitlint is not installed in this repository: run \`npm ci\` in its root, then commit again." >&2
  exit 1
fi

dotnet husky run --name commit-message --args "$1"
```

**Last,** on each machine, in each clone, install both:

```sh
npm ci
dotnet tool restore
dotnet husky install
```

The task runs `node` with commitlint's own script, not `node_modules/.bin/commitlint`, which on Windows is a
`.cmd` file that needs a shell.

## The CI check

The hook does not run where it is not installed, after `git commit --no-verify`, or for a commit made on GitHub's
website, so CI checks every commit of a pull request too. The package's `dabay6-commit-check` command reads the
pull request from GitHub Actions' event and checks each commit its head has that the base branch does not, with
the repository's own `commitlint.config.mjs`. Add this job to the workflow's `jobs:`:

```yaml
  commits:
    name: Commit messages
    if: github.event_name == 'pull_request'
    runs-on: ubuntu-24.04
    steps:
      - uses: actions/checkout@v7
        with:
          fetch-depth: 0
          persist-credentials: false
      - uses: actions/setup-node@v7
        with:
          node-version: 22
      - run: npm ci --ignore-scripts
      - run: npx --no-install dabay6-commit-check
```

It needs the whole history (`fetch-depth: 0`): without the base branch, or with no history in common, it fails
with one line saying so. On any event but `pull_request` it prints one line and passes, so it can sit in a job
that also runs on a push; it is not a check for GitHub's merge queue (`merge_group`). Outside GitHub Actions, give
the range yourself: `npx --no-install dabay6-commit-check --from origin/main --to HEAD`.

## Fixing a refused message

Rewrite the message so it follows the rule the refusal names:

- **The last commit,** or a commit the hook refused: `git commit --amend`, or commit again with a new message.
- **An older commit** of a pull request: `git rebase -i origin/main`, mark the commit `reword`, and write its new
  message, then push with `git push --force-with-lease`.

When the spell check refuses a word that is right for the repository, such as a tool's or a library's name, add
it on a line of its own to the word list the repository's `cspell.json` names (`.cspell/project-words.txt` in the
setup above), and commit that with the change. A British spelling is never added: use the American one the
refusal names.

## Moving onto the package

A repository moving off its own copy of the rules gets these changes.

From the .NET setup (the C# scripts under `.husky/csx/`):

- the subject's limit is 72 characters, not 80;
- a scope must be in kebab-case;
- a subject in PascalCase or upper case is refused;
- every part of the message is spell-checked, with the British list, where nothing was before.

From the older JavaScript setup (`commitlint.config.mjs` with its own rules):

- the types `wip` and `deps` are allowed;
- a subject needs at least 4 characters;
- every body line must be 4 to 80 characters, or empty;
- the full British list applies, which some copies held only in part and some not at all.

Delete the old config, the old rule files and `commitlint-plugin-cspell` from the dependencies once the package's
check runs.

## Versions and releases

Releases follow what they can refuse:

- **Major:** anything that can refuse a message that passed before: a new rule, a tighter limit, a narrower range
  in the CI check, a fix that tightens one of the package's rules, a major update of `cspell-lib`, or an update of
  `@commitlint/config-conventional` that tightens a rule the package keeps.
- **Minor:** a new British spelling on the list, and a minor or patch update of `cspell-lib`. **A minor release
  can refuse text that passed before,** in messages and in files: a new British spelling, or a change in cspell's
  dictionaries or its fixes. The fix is the spelling the refusal asks for, or, for a word that belongs to the
  repository, its word list.
- **Patch:** fixes that refuse nothing new, and updates that change no result.

Pin the exact version and let Dependabot move it in a pull request. That pull request's CI shows new findings in
the repository's spell check of its files, if it runs one; its commit check sees only Dependabot's own commit,
which is not checked, so a new refusal in messages first shows on the next commit after the update lands. If a
release refuses what it should not, pin the version before it and open an issue.

Even with the version pinned, cspell's dictionaries come in by version range: the lockfile holds them still, so
install with `npm ci`.

## Windows and IDE Git clients

The hooks and the CI check run on Linux, macOS and Windows; this repository's CI tests both hooks on Linux and
Windows. A Git client inside an IDE (Rider, Visual Studio, VS Code) runs the same hook, but only finds `node` if
it is on the path the IDE was started with: when a commit from the IDE says Node is needed and the terminal
commits fine, start the IDE from a terminal, or add Node to the system path.

## License

[MIT](LICENSE)
````

- [ ] **Step 4: Run the test to verify it passes**

```sh
node --test test/readme.test.mjs
```

Expected: PASS, every test.

- [ ] **Step 5: Commit**

```sh
git add -A && git commit -m "docs: write the README"
```

Expected: one commit.

### Task 5: This repository checks its own commits

**Implements:** TEST-6

**Test:** `node --test test/self.test.mjs`

**Files:** `commitlint.config.mjs`, `.husky/commit-msg`, `yak.json`, `test/self.test.mjs`

**Interfaces:**
- Consumes: `index.mjs` (Task 1), `examples/husky/commit-msg` (Task 3), the root's installed
  `@commitlint/cli` and husky.
- Produces: the hook this repository's commits run, and the config Task 6's CI job checks with.

- [ ] **Step 1: Write the failing test**

```js path=test/self.test.mjs
// cspell:ignore colour
import assert from 'node:assert/strict';
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { after, test } from 'node:test';

import { ROOT, run } from './helpers.mjs';

/** A folder for the message files, outside the repository. */
const FOLDER = mkdtempSync(join(tmpdir(), 'commit-config-self-'));

after(() => rmSync(FOLDER, { recursive: true, force: true }));

/**
 * Runs this repository's commitlint on a message from its root, as its hook does.
 *
 * @param {string} message - The message.
 * @returns {{ passed: boolean, output: string }} Whether it passed, and what commitlint printed.
 */
const lint = (message) => {
  const file = join(FOLDER, 'COMMIT_EDITMSG');

  writeFileSync(file, message);

  const ran = run(process.execPath, [join(ROOT, 'node_modules', '@commitlint', 'cli', 'cli.js'), '--edit', file], ROOT);

  return { passed: ran.status === 0, output: ran.output };
};

test("this repository's commits are checked with the package from the working tree (TEST-6)", () => {
  const good = lint('docs: describe the hook setup\n');

  assert.ok(good.passed, good.output);
  assert.ok(lint('Describe the hook setup\n').output.includes('[type-empty]'));
  assert.ok(lint('fix: fix the colour\n').output.includes('[cspell/subject]'));
});

test("this repository's hook is the one the README gives (TEST-6)", () => {
  assert.equal(
    readFileSync(join(ROOT, '.husky', 'commit-msg'), 'utf8'),
    readFileSync(join(ROOT, 'examples', 'husky', 'commit-msg'), 'utf8')
  );
});
```

- [ ] **Step 2: Run the test to verify it fails**

```sh
node --test test/self.test.mjs
```

Expected: FAIL: commitlint finds no config at the root, and `.husky/commit-msg` does not exist.

- [ ] **Step 3: Write the config, the hook and the worktree carry list**

```js path=commitlint.config.mjs
/** This repository's own commits, checked with the package from the working tree (spec TEST-6). */
export default { extends: ['./index.mjs'] };
```

```sh path=.husky/commit-msg
# commit-msg, run by husky: @dabay6/commit-config checks the message being written. Where the tools are not
# installed it refuses the commit, never letting it through unchecked, and never runs npx, which could fetch a
# package.
if ! command -v node >/dev/null 2>&1; then
  echo "Node is needed to check this commit's message: install Node, then commit again." >&2
  exit 1
fi

if [ ! -f node_modules/@commitlint/cli/cli.js ]; then
  echo "commitlint is not installed in this repository: run \`npm ci\` in its root, then commit again." >&2
  exit 1
fi

node node_modules/@commitlint/cli/cli.js --edit "$1"
```

```json path=yak.json
{
  "project": {
    "carry": ["/.husky/_/", "!/node_modules/"]
  }
}
```

- [ ] **Step 4: Install husky's hooks in this clone**

```sh
npx --no-install husky
```

Expected: no output; `git config core.hooksPath` prints `.husky/_`.

- [ ] **Step 5: Run the test to verify it passes**

```sh
node --test test/self.test.mjs
```

Expected: PASS, both tests.

- [ ] **Step 6: Commit, through the new hook**

```sh
git add -A && git commit -m "build: check this repository's commits with the package"
```

Expected: the hook runs and the commit is made.

### Task 6: CI, Dependabot, release-please and the go-public checklist

**Implements:** REL-1, REL-1a, REL-3, REL-3a, DOC-5, TEST-5, CHECK-1

**Test:** `node --test test/repository.test.mjs`

**Files:** `.github/workflows/ci.yml`, `.github/workflows/release.yml`, `.github/dependabot.yml`,
`release-please-config.json`, `.release-please-manifest.json`, `docs/go-public-checklist.md`,
`test/repository.test.mjs`

**Interfaces:**
- Consumes: `npm test`, `npm run lint` and `bin/dabay6-commit-check.mjs` (Tasks 1, 2); the owner's
  `RELEASE_PLEASE_TOKEN` secret in a `release` environment, and the `NPM_PUBLISH` variable, both set by the
  owner from the checklist.
- Produces: CI on pull requests and `main`, release pull requests, the publish job, and the owner's checklist
  for REL-1a.

- [ ] **Step 1: Write the failing test**

```js path=test/repository.test.mjs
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
const read = (path) => readFileSync(join(ROOT, path), 'utf8');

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

test('release-please releases the node package, the first release as 1.0.0 (REL-1, REL-1a)', () => {
  const config = JSON.parse(read('release-please-config.json'));

  assert.equal(config.packages['.']['release-type'], 'node');
  assert.equal(config.packages['.']['release-as'], '1.0.0');
  assert.deepEqual(JSON.parse(read('.release-please-manifest.json')), { '.': '0.0.0' });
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

test("Dependabot moves npm and GitHub Actions pins with chore(deps) commits (REL-3a)", () => {
  holds('.github/dependabot.yml', ['package-ecosystem: npm', 'package-ecosystem: github-actions', 'prefix: chore']);
});

test('the go-public checklist covers the hand publish, trusted publishing and the repository page (REL-1a, REL-3, DOC-5)', () => {
  holds('docs/go-public-checklist.md', ['npm publish --dry-run', 'NPM_PUBLISH', 'release-as', 'gh repo edit']);
});
```

- [ ] **Step 2: Run the test to verify it fails**

```sh
node --test test/repository.test.mjs
```

Expected: FAIL: none of the files exist.

- [ ] **Step 3: Write CI, release, Dependabot and the checklist**

```yaml path=.github/workflows/ci.yml
name: CI

on:
  push:
    branches: [main]
  pull_request:

# A new push to the same ref cancels the run it replaces.
concurrency:
  group: ci-${{ github.ref }}
  cancel-in-progress: true

permissions:
  contents: read

jobs:
  # The tests install the package packed, as a consumer does, and commit through both documented hooks, on Linux
  # and on Windows (spec TEST-1, TEST-5).
  test:
    name: Tests (${{ matrix.os }})
    strategy:
      fail-fast: false
      matrix:
        os: [ubuntu-24.04, windows-2025]
    runs-on: ${{ matrix.os }}
    steps:
      - uses: actions/checkout@3d3c42e5aac5ba805825da76410c181273ba90b1 # v7.0.1
        with:
          persist-credentials: false
      # The oldest Node the package supports (spec PKG-1).
      - uses: actions/setup-node@949feb2413d6458794dcd2491c4babbbce0c15c1 # v7.1.0
        with:
          node-version: 22.18.0
          package-manager-cache: false
      - uses: actions/setup-dotnet@0f4a354dd5547a28c70b7853dbd95d5b67886e73 # v6.1.0
        with:
          dotnet-version: 10.0.x
      - run: npm ci --ignore-scripts
      - run: npm test

  lint:
    name: Lint and spelling
    runs-on: ubuntu-24.04
    steps:
      - uses: actions/checkout@3d3c42e5aac5ba805825da76410c181273ba90b1 # v7.0.1
        with:
          persist-credentials: false
      - uses: actions/setup-node@949feb2413d6458794dcd2491c4babbbce0c15c1 # v7.1.0
        with:
          node-version: 22.18.0
          package-manager-cache: false
      - run: npm ci --ignore-scripts
      - run: npm run lint

  # This repository's own commits, checked by the package's command from the working tree (spec TEST-6).
  commits:
    name: Commit messages
    if: github.event_name == 'pull_request'
    runs-on: ubuntu-24.04
    steps:
      - uses: actions/checkout@3d3c42e5aac5ba805825da76410c181273ba90b1 # v7.0.1
        with:
          fetch-depth: 0
          persist-credentials: false
      - uses: actions/setup-node@949feb2413d6458794dcd2491c4babbbce0c15c1 # v7.1.0
        with:
          node-version: 22.18.0
          package-manager-cache: false
      - run: npm ci --ignore-scripts
      - run: node bin/dabay6-commit-check.mjs
```

```yaml path=.github/workflows/release.yml
name: Release

on:
  push:
    branches: [main]

permissions:
  contents: read

jobs:
  # Keeps the release pull request up to date, and makes the tag and the GitHub release when it is merged. It uses
  # a token of the owner's, kept in an environment only main can use, so that the release pull request gets a CI
  # run of its own (spec REL-3a).
  release-please:
    name: The release pull request and the tag
    runs-on: ubuntu-24.04
    environment: release
    outputs:
      release_created: ${{ steps.rp.outputs.release_created }}
    steps:
      - uses: googleapis/release-please-action@45996ed1f6d02564a971a2fa1b5860e934307cf7 # v5.0.0
        id: rp
        with:
          token: ${{ secrets.RELEASE_PLEASE_TOKEN }}
          config-file: release-please-config.json
          manifest-file: .release-please-manifest.json

  # Publishes to npmjs through trusted publishing, with provenance and no npm token. It waits for the NPM_PUBLISH
  # repository variable, which stays off until npm has a trusted publisher for the package
  # (docs/go-public-checklist.md, spec REL-3).
  publish:
    name: Publish to npm
    needs: release-please
    if: ${{ needs.release-please.outputs.release_created == 'true' && vars.NPM_PUBLISH == 'true' }}
    runs-on: ubuntu-24.04
    permissions:
      contents: read
      id-token: write
    steps:
      - uses: actions/checkout@3d3c42e5aac5ba805825da76410c181273ba90b1 # v7.0.1
        with:
          persist-credentials: false
      - uses: actions/setup-node@949feb2413d6458794dcd2491c4babbbce0c15c1 # v7.1.0
        with:
          node-version: 22.18.0
          package-manager-cache: false
          registry-url: https://registry.npmjs.org
      # Trusted publishing needs npm 11.5.1 or later; Node 22 bundles npm 10.
      - run: npm install -g npm@11
      - run: npm ci --ignore-scripts
      - run: npm publish
```

```yaml path=.github/dependabot.yml
# Pull requests that move each pin, as chore(deps) commits, which release-please does not release by themselves
# (spec REL-2a, REL-3a).
version: 2
updates:
  - package-ecosystem: npm
    directory: /
    schedule:
      interval: weekly
    commit-message:
      prefix: chore
      include: scope
    # commitlint's packages are released together, so they move in one pull request.
    groups:
      commitlint:
        patterns:
          - "@commitlint/*"
  - package-ecosystem: github-actions
    directory: /
    schedule:
      interval: weekly
    commit-message:
      prefix: chore
      include: scope
```

```json path=release-please-config.json
{
  "$schema": "https://raw.githubusercontent.com/googleapis/release-please/main/schemas/config.json",
  "changelog-sections": [
    { "type": "feat", "section": "Features" },
    { "type": "fix", "section": "Bug Fixes" },
    { "type": "perf", "section": "Performance Improvements" },
    { "type": "revert", "section": "Reverts" },
    { "type": "deps", "section": "Dependencies" },
    { "type": "chore", "section": "Miscellaneous Chores", "hidden": true },
    { "type": "docs", "section": "Documentation", "hidden": true },
    { "type": "style", "section": "Styles", "hidden": true },
    { "type": "refactor", "section": "Code Refactoring", "hidden": true },
    { "type": "test", "section": "Tests", "hidden": true },
    { "type": "build", "section": "Build System", "hidden": true },
    { "type": "ci", "section": "Continuous Integration", "hidden": true }
  ],
  "packages": {
    ".": {
      "release-type": "node",
      "package-name": "@dabay6/commit-config",
      "release-as": "1.0.0"
    }
  }
}
```

```json path=.release-please-manifest.json
{
  ".": "0.0.0"
}
```

```markdown path=docs/go-public-checklist.md
# Go-public checklist: the first release

Run these in order, once (spec REL-1a). The repository is already public, so it needs no make-public step. The
first npm version is published by hand, because npm sets up a trusted publisher from a package's settings page,
so the package has to exist first. Every release after that publishes from CI through trusted publishing, with
provenance and no npm token.

## 1. Set up the release token

In the repository's settings, create an environment named `release` that only `main` can deploy to, and give it a
secret `RELEASE_PLEASE_TOKEN`: a fine-grained token of yours with contents and pull requests write access to this
repository. release-please opens the release pull request with it, so that pull request gets a CI run. Leave the
`NPM_PUBLISH` repository variable unset.

## 2. Merge this branch's pull request

release-please then opens a release pull request for 1.0.0, from the `release-as` in
`release-please-config.json`.

## 3. Merge the release pull request

It makes the tag and the GitHub release. With `NPM_PUBLISH` unset, CI skips the publish.

## 4. Publish 1.0.0 by hand

You need publish rights in the `dabay6` organization on npmjs, with two-factor authentication on.

    git fetch --tags
    git checkout <the release's tag>
    npm ci --ignore-scripts
    npm login
    npm publish --dry-run

Check the dry run: it publishes to `https://registry.npmjs.org/`; the name is `@dabay6/commit-config`, the
version 1.0.0, the access public; the files are `bin/`, `index.mjs`, `plugin.mjs`, `spell.mjs`, the two
`cspell-*.json` files, and what npm always adds (`package.json`, `README.md`, `LICENSE`). If it names another
registry, a user `.npmrc` maps `@dabay6` elsewhere: remove that line for the publish. Then:

    npm publish

This one version has no provenance, since it is not published from CI.

## 5. Turn on trusted publishing

On npmjs, in the package's settings, add a trusted publisher: GitHub Actions, repository `dabay6/commit-config`,
workflow `release.yml`, environment left empty. Then set the repository variable `NPM_PUBLISH` to `true`.

## 6. Drop the first release's pin

On a new branch, remove `"release-as": "1.0.0"` from `release-please-config.json`, or every later release would
ask for 1.0.0 again, and merge it with a `chore:` commit.

## 7. The repository's page

Make its description, website and topics match `package.json`:

    gh repo edit dabay6/commit-config \
      --description "Shared commitlint and cspell config for dabay6 repositories: Conventional Commits rules, American spelling, and a pull request commit check." \
      --homepage "https://www.npmjs.com/package/@dabay6/commit-config" \
      --add-topic commitlint --add-topic commitlint-config --add-topic conventional-commits \
      --add-topic cspell --add-topic spelling --add-topic husky

## 8. Then

Open yak-analyzer's pull request that moves it onto the package (spec MOVE-1 to MOVE-4).
```

- [ ] **Step 4: Run the test to verify it passes**

```sh
node --test test/repository.test.mjs
```

Expected: PASS, every test.

- [ ] **Step 5: Run the whole suite and the lint**

```sh
npm test && npm run lint
```

Expected: every test passes (Husky.Net's skipped only without `dotnet`); Biome, ESLint and cspell report nothing.

- [ ] **Step 6: Commit**

```sh
git add -A && git commit -m "ci: add CI, Dependabot and the release pipeline"
```

Expected: one commit, through the hook.

### Task 7: Live check

**Implements:** MOVE-6, DOC-4a

**Check:** On this branch, pack the package with `npm pack` and, in two scratch git repositories outside the
owner's own, install it from the tarball with commitlint (and husky in the first), set each up exactly as the
README says: one with npm husky, one with Husky.Net 0.9.1. In each, `git commit --allow-empty -m "fix: add the
missing check"` commits, and `git commit --allow-empty -m "Add the missing check"` is refused with `[type-empty]`
and the help link. With `node_modules` removed, a commit is refused with the one line saying to run `npm ci`;
with `node` taken off the path (`PATH` set to git's own folder only), with the one line saying Node is needed.
Time ten good commits through the husky hook (`time` around a loop) and divide by ten: that time goes into the
README, under a `## How long a check takes` section, as an amendment with its reason (DOC-4a). Then the owner
carries out REL-1a from `docs/go-public-checklist.md`; the work item is validated once yak-analyzer's pull
request (MOVE-1 to MOVE-4) has merged and its CI check passes on it.
