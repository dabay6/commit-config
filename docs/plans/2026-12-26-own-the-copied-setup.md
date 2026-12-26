# Own the setup that repositories copy: implementation plan

**Goal:** A repository installs the package, runs `setup` once, adds one CI step and edits only `commit-config.jsonc`;
the package holds everything else.

**Architecture:** One command, `dabay6-commit-config`, with its code in `lib/`. The settings file is checked against one
JSON Schema and turned into cspell settings in one place, which the hooks, the CI check and cspell itself all use.
Messages still go through commitlint with the package's config, now the package's own commitlint in a process of its
own.

**Spec:** docs/specs/2026-12-26-own-the-copied-setup-design.md

**Implements:** PKG-50 to PKG-54, SET-1 to SET-9, SET-7a, SPELL-50 to SPELL-59, SPELL-53a, HOOK-50 to HOOK-56, SETUP-1 to SETUP-6, CI-50 to CI-54, SELF-1 to SELF-3, DOC-50 to DOC-52, REL-50, REL-51, LIVE-50

## Global constraints

- Node 22.18.0 or later; plain `.mjs` with JSDoc and no build step, on Linux and Windows.
- Every dependency is pinned to an exact version. commitlint's packages stay at 21.3.0 and cspell's at 10.7.0.
- The rules for messages do not change: the types, the limits and the British list stay.
- The package has no install script, never runs `npx` from a hook, and `setup` deletes nothing.
- Exit status: 0 when all is well, 1 when something was refused, 2 for wrong arguments.
- This repository is public: no file names a private repository or a computer.

## Decisions

Each is the session's call.

- **Three more dependencies.** `ajv` checks the settings against the schema, `jsonc-parser` reads JSON with comments and
  edits `package.json` without changing its layout, and `@commitlint/format` is commitlint's own output, which the
  advice goes under. The first and the last were already in the tree through commitlint.
- **Files go through cspell's library, messages through commitlint's command.** One process checks every file, so the
  largest repository takes about 18 seconds. commitlint runs as its own process, as it does today, so its output and the
  messages it leaves out stay the same.
- **`index.mjs`, `plugin.mjs` and `spell.mjs` stay where they are,** though nothing imports them from outside any more.
  New code goes in `lib/`, which the package's own files import as `#lib/…`.
- **cspell's library is loaded with the home folder's variables pointed at a folder that does not exist** (SET-8). It is
  loaded in one step that nothing else can run in the middle of: a first version waited for the load, and a test's npm
  then wrote into that folder.
- **`dabay` joins the package's own words,** since the written files name `@dabay6/commit-config` and every repository
  checks them.
- **The rest of `examples/` goes too** (Task 7), not only the husky ones SELF-2 names: DOC-50 drops the instructions
  that showed them, and `templates/` holds what `setup` writes.
- **A `commitlint` key in a `package.yaml` is not looked for.** commitlint reads one there, but npm has no such file and
  no repository uses one.
- **The CI job "Lint and spelling" becomes "Lint, spelling and commit messages",** and runs `check` in place of the
  `commits` job.
- **Task 3's commit is `feat!:` with a `BREAKING CHANGE` footer,** which makes the release 2.0.0 (REL-50). Pull requests
  here are merged with a merge commit, so release-please sees it.

All the code was run before this plan was submitted, in a throwaway clone on Linux: each task's tests failed before its
code and passed after it, and Biome, ESLint and the new `check` found nothing at the end. The tests of files,
commitlint, settings and lists also ran on Node 22.18.0. On copies of five repositories with their settings moved over,
`check` found the same words as in the spec's trial, and file names besides. A commit with both hooks took 3.4 seconds,
the median of twenty. Nothing was run on Windows; this pull request's CI is the first to do that.

## Review focus

Most likely first. Each has the test that pins it, or says that none does.

- **Windows:** hooks committed without their executable bit, `\r\n` in the written files, and links to folders. Pinned
  by `test/setup.test.mjs` and `test/check.test.mjs`, which CI runs there. The line that says to install Node is tested
  on Linux only, since on Windows the path that leaves Node out leaves out the hooks' `sh` too.
- **A hook that passes what it should refuse,** by reading the wrong copy of a file or of the settings. Pinned by the
  partly staged, `commit -a`, `commit <path>` and unstaged-settings tests in `test/hooks.test.mjs`.
- **`check` and cspell disagreeing on a file.** Pinned by `bothSay` in `test/files.test.mjs`, which asks both.
- **A concluded merge,** which is judged by every file it changes (HOOK-53). No test makes one: git gives the hook the
  same index as for any other commit.
- **A Node too old for the package.** No test: CI has one version. Tried by hand on Node 18.20.8, which got the one line
  that says what is needed.

## For whoever executes this

- **Installs:** Tasks 1 and 3 change the dependencies. After writing their code, run `npm ci --ignore-scripts`, then the
  tests.
- **Between Tasks 3 and 7 some old tests fail,** those a later task rewrites. The whole suite passes after Task 7.
- **The tests install the package several times,** about 8,000 files each. Where `/tmp` is short of room for files, set
  `TMPDIR` to a folder on disk.
- **Task 6 switches the hooks of the whole clone,** since `core.hooksPath` is shared: until this is merged, a checkout
  of `main` has no `.githooks/`, so its commits are not checked there.

### Task 1: Read the settings file

**Implements:** SET-1 to SET-3, SET-5 to SET-7, SET-7a

**Test:** `node --test test/settings.test.mjs`

`settings.schema.json` is the one description of the settings: the check, the defaults and the README's table (Task 7)
come from it. Two dependencies are added; the lockfile's edits are what npm wrote.

**Files:**

- Create: `test/settings.test.mjs`, `settings.schema.json`, `lib/git.mjs`, `lib/settings.mjs`
- Modify: `package.json`, `package-lock.json`

**Interfaces:**

- Consumes: nothing.
- Produces: `parseSettings(text)` and `readSettings(root, staged)`, which give every setting or throw a `SettingsError`;
  `hasUnstagedSettings(root)`; `SETTINGS_FILE`; `STAGED`, the variable Task 4 uses. From `lib/git.mjs`: `git`,
  `gitBytes` and `rootOf`.

- [ ] **Step 1: Write the failing tests**

```js path=test/settings.test.mjs
// cspell:ignore Britsh zorblax wrds colour
import assert from 'node:assert/strict';
import { test } from 'node:test';

import { parseSettings, SettingsError } from '#lib/settings.mjs';

/** Every setting's default. */
const DEFAULTS = {
  allowBritish: false,
  britishWords: [],
  exceptions: [],
  helpUrl: 'https://github.com/dabay6/commit-config#fixing-a-refused-message',
  skip: [],
  words: [],
};

/**
 * What the check of the settings says of a file.
 *
 * @param {string} text - The file's text.
 * @returns {string} The message of the refusal.
 */
const refusal = (text) => {
  let message;

  assert.throws(
    () => {
      parseSettings(text);
    },
    (error) => {
      message = error.message;

      return error instanceof SettingsError;
    }
  );

  return message;
};

test('every setting may be left out, and has a default (SET-2, SET-6)', () => {
  assert.deepEqual(parseSettings('{}'), DEFAULTS);
});

test('the file may hold comments, trailing commas and $schema (SET-1, SET-2)', () => {
  const text = '{\n  // Our own words.\n  "$schema": "./settings.schema.json",\n  "words": ["zorblax",],\n}\n';

  assert.deepEqual(parseSettings(text).words, ['zorblax']);
});

test('an unknown setting is refused, with the one it is close to and that a newer version may know it (SET-7)', () => {
  const close = refusal('{ "allowBritsh": true }');

  assert.ok(close.startsWith('commit-config.jsonc: "allowBritsh" is not a setting: did you mean "allowBritish"?'));
  assert.ok(close.includes('newer version'), close);

  const far = refusal('{ "maximumLength": 3 }');

  assert.ok(
    far.includes('the settings are $schema, helpUrl, allowBritish, words, britishWords, skip, exceptions'),
    far
  );
  assert.ok(refusal('{ "exceptions": [{ "files": ["a"], "wrds": ["b"] }] }').includes('did you mean "words"?'));
});

test('a wrong type or shape is refused by the name of its setting (SET-3, SET-7)', () => {
  for (const [text, piece] of [
    ['{ "words": "zorblax" }', '"words" must be array'],
    ['{ "words": [1] }', '"words.0" must be string'],
    ['{ "words": [""] }', '"words.0"'],
    ['{ "allowBritish": "yes" }', '"allowBritish" must be boolean'],
    ['{ "helpUrl": "help" }', '"helpUrl" must match pattern'],
    ['{ "skip": {} }', '"skip" must be array'],
    ['{ "exceptions": [{ "words": ["a"] }] }', '"exceptions.0" needs "files"'],
    ['{ "exceptions": [{ "files": [], "words": ["a"] }] }', '"exceptions.0.files"'],
    ['{ "exceptions": [{ "files": ["a"] }] }', 'needs at least one of "words", "britishWords" and "dictionaries"'],
    ['[]', 'the file must be object'],
  ]) {
    const message = refusal(text);

    assert.ok(message.includes(piece), `${text}: ${message}`);
  }
});

test('text that is not JSON is refused with its line (SET-7)', () => {
  assert.ok(refusal('{\n  "words": [\n').startsWith('commit-config.jsonc:3: this is not JSON'));
  assert.ok(refusal('').startsWith('commit-config.jsonc:1: this is not JSON'));
});

test('a word on the British list is no error in words, nor is any other word in britishWords (SET-7a, SPELL-53)', () => {
  assert.deepEqual(parseSettings('{ "words": ["colour"], "britishWords": ["zorblax"] }').words, ['colour']);
});
```

Run: `node --test test/settings.test.mjs`

Expected: the test file cannot be loaded, since `lib/settings.mjs` does not exist.

- [ ] **Step 2: Write the code**

```json path=settings.schema.json
{
  "$schema": "http://json-schema.org/draft-07/schema#",
  "title": "commit-config.jsonc: a repository's settings for @dabay6/commit-config",
  "type": "object",
  "additionalProperties": false,
  "properties": {
    "$schema": {
      "description": "This schema, for editors.",
      "type": "string"
    },
    "helpUrl": {
      "description": "the link printed under a refused message",
      "type": "string",
      "pattern": "^https?://",
      "default": "https://github.com/dabay6/commit-config#fixing-a-refused-message"
    },
    "allowBritish": {
      "description": "`true` accepts British spellings",
      "type": "boolean",
      "default": false
    },
    "words": {
      "description": "the repository's own words, allowed in messages and files",
      "$ref": "#/definitions/words",
      "default": []
    },
    "britishWords": {
      "description": "words on the British list, or names that hold one, that it has to keep, allowed in messages and files",
      "$ref": "#/definitions/words",
      "default": []
    },
    "skip": {
      "description": "files not to spell-check, beside the common ones",
      "$ref": "#/definitions/paths",
      "default": []
    },
    "exceptions": {
      "description": "what only some files may contain",
      "type": "array",
      "items": { "$ref": "#/definitions/exception" },
      "default": []
    }
  },
  "definitions": {
    "words": {
      "type": "array",
      "items": { "type": "string", "minLength": 1 }
    },
    "paths": {
      "type": "array",
      "items": { "type": "string", "minLength": 1 }
    },
    "exception": {
      "type": "object",
      "additionalProperties": false,
      "required": ["files"],
      "anyOf": [{ "required": ["words"] }, { "required": ["britishWords"] }, { "required": ["dictionaries"] }],
      "properties": {
        "files": {
          "description": "The files it is for.",
          "$ref": "#/definitions/paths",
          "minItems": 1
        },
        "words": {
          "description": "Words allowed in those files.",
          "$ref": "#/definitions/words"
        },
        "britishWords": {
          "description": "Words on the British list, or names that hold one, allowed in those files.",
          "$ref": "#/definitions/words"
        },
        "dictionaries": {
          "description": "Dictionaries that come with cspell, such as rust, for those files.",
          "$ref": "#/definitions/words"
        }
      }
    }
  }
}
```

```js path=lib/git.mjs
import { spawnSync } from 'node:child_process';
import { resolve } from 'node:path';

/** The most a git command may print, in bytes: more than any file or list of files here. */
const MOST = 1024 * 1024 * 1024;

/**
 * Runs git with no shell and keeps what it printed, as bytes.
 *
 * @param {string} folder - The folder it runs in.
 * @param {...string} args - git's arguments.
 * @returns {Buffer | undefined} What it printed, or nothing when it failed.
 */
export const gitBytes = (folder, ...args) => {
  const ran = spawnSync('git', args, { cwd: folder, maxBuffer: MOST, stdio: ['ignore', 'pipe', 'ignore'] });

  return ran.status === 0 ? ran.stdout : undefined;
};

/**
 * Runs git with no shell and keeps what it printed.
 *
 * @param {string} folder - The folder it runs in.
 * @param {...string} args - git's arguments.
 * @returns {string | undefined} What it printed, or nothing when it failed.
 */
export const git = (folder, ...args) => {
  return gitBytes(folder, ...args)?.toString('utf8');
};

/**
 * The root of the checkout a folder is in.
 *
 * @param {string} folder - The folder.
 * @returns {string | undefined} The root, or nothing outside a checkout.
 */
export const rootOf = (folder) => {
  const root = git(folder, 'rev-parse', '--show-toplevel')?.trim();

  return root === undefined ? undefined : resolve(root);
};
```

```js path=lib/settings.mjs
import { Ajv } from 'ajv';
import { parse, printParseErrorCode } from 'jsonc-parser';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';

import { git } from '#lib/git.mjs';
import schema from '#root/settings.schema.json' with { type: 'json' };

/** The one file a repository edits. */
export const SETTINGS_FILE = 'commit-config.jsonc';

/** The variable that tells the spell check, in commitlint's own process, to read the settings as staged. */
export const STAGED = 'DABAY6_COMMIT_CONFIG_STAGED';

/** A settings file no command can use: what is wrong with it, one line each. */
export class SettingsError extends Error {
  /**
   * @param {string[]} problems - What is wrong.
   * @param {ErrorOptions} [options] - What caused it.
   */
  constructor(problems, options) {
    super(problems.join('\n'), options);
    this.name = 'SettingsError';
  }
}

/** The schema's check, which also fills in the default of each setting left out. */
const validate = new Ajv({ allErrors: true, strictTypes: false, useDefaults: true }).compile(schema);

/**
 * How many letters have to be added, dropped or changed to turn one word into another.
 *
 * @param {string} from - The first word.
 * @param {string} to - The other word.
 * @returns {number} The number of letters.
 */
const distance = (from, to) => {
  let row = Array.from({ length: to.length + 1 }, (_, index) => {
    return index;
  });

  for (const [index, letter] of [...from].entries()) {
    const next = [index + 1];

    for (const [place, other] of [...to].entries()) {
      next.push(Math.min(next[place] + 1, row[place + 1] + 1, row[place] + (letter === other ? 0 : 1)));
    }

    row = next;
  }

  return row[to.length];
};

/**
 * Says that a name is no setting, with the setting it is closest to when one is close.
 *
 * @param {string} name - The name.
 * @param {string[]} known - The settings there are in its place.
 * @returns {string} The rest of the line.
 */
const unknown = (name, known) => {
  const [closest] = known.toSorted((one, other) => {
    return distance(name, one) - distance(name, other);
  });
  const hint = distance(name, closest) <= 3 ? `did you mean "${closest}"?` : `the settings are ${known.join(', ')}.`;

  return `"${name}" is not a setting: ${hint} Or it needs a newer version of the package.`;
};

/**
 * What one finding of the schema's check means to the person who wrote the file.
 *
 * @param {import('ajv').ErrorObject} error - The finding.
 * @returns {string | undefined} The rest of the line, or nothing for one that another finding already says.
 */
const explain = ({ instancePath, keyword, message, params }) => {
  const place = instancePath.slice(1).replaceAll('/', '.');
  const inException = /^exceptions\.\d+$/u.test(place);

  if (keyword === 'additionalProperties') {
    const { properties } = inException ? schema.definitions.exception : schema;

    return unknown(params.additionalProperty, Object.keys(properties));
  }

  if (keyword === 'anyOf') {
    return `"${place}" needs at least one of "words", "britishWords" and "dictionaries".`;
  }

  if (inException && keyword === 'required') {
    return params.missingProperty === 'files' ? `"${place}" needs "files".` : undefined;
  }

  return `${place === '' ? 'the file' : `"${place}"`} ${message}.`;
};

/**
 * Reads settings from a settings file's text, with the default of each one left out.
 *
 * @param {string} text - The text: JSON that may hold comments and trailing commas.
 * @returns {Record<string, any>} The settings.
 * @throws {SettingsError} When it is not such JSON, or holds something the schema does not accept.
 */
export const parseSettings = (text) => {
  const errors = [];
  const settings = parse(text, errors, { allowTrailingComma: true });
  const [error] = errors;

  if (error !== undefined) {
    const line = text.slice(0, error.offset).split('\n').length;

    throw new SettingsError([`${SETTINGS_FILE}:${line}: this is not JSON: ${printParseErrorCode(error.error)}.`]);
  }

  if (!validate(settings)) {
    const problems = validate.errors.map(explain).filter((problem) => {
      return problem !== undefined;
    });

    throw new SettingsError(
      [...new Set(problems)].map((problem) => {
        return `${SETTINGS_FILE}: ${problem}`;
      })
    );
  }

  return settings;
};

/**
 * The settings file's text on disk.
 *
 * @param {string} root - The repository's root.
 * @returns {string | undefined} The text, or nothing when there is no such file.
 */
const onDisk = (root) => {
  try {
    return readFileSync(join(root, SETTINGS_FILE), 'utf8');
  } catch (error) {
    if (error.code === 'ENOENT') {
      return undefined;
    }

    throw error;
  }
};

/**
 * The settings file's text in git's index, which holds what the commit being made will.
 *
 * @param {string} root - The repository's root.
 * @returns {string | undefined} The text, or nothing when the index does not hold the file.
 */
const inIndex = (root) => {
  return git(root, 'show', `:${SETTINGS_FILE}`);
};

/**
 * A repository's settings.
 *
 * @param {string} root - The repository's root.
 * @param {boolean} [staged] - Whether to read them as staged, as the hooks do; from disk when they are not in the index.
 * @returns {Record<string, any>} The settings.
 * @throws {SettingsError} When there is no settings file, or it is wrong.
 */
export const readSettings = (root, staged = false) => {
  const text = (staged ? inIndex(root) : undefined) ?? onDisk(root);

  if (text === undefined) {
    throw new SettingsError([
      `${SETTINGS_FILE} is missing: run \`npx --no-install dabay6-commit-config setup\` in the repository's root.`,
    ]);
  }

  return parseSettings(text);
};

/**
 * Whether the settings file on disk says something else than the one in git's index.
 *
 * @param {string} root - The repository's root.
 * @returns {boolean} Whether they differ. A file the index does not hold does not.
 */
export const hasUnstagedSettings = (root) => {
  return (git(root, 'diff', '--name-only', '--', SETTINGS_FILE) ?? '') !== '';
};
```

```json edit path=package.json
<<<<<<< find
  },
  "bin": {
=======
  },
  "imports": {
    "#lib/*": "./lib/*",
    "#root/*": "./*"
  },
  "bin": {
>>>>>>> replace
<<<<<<< find
    "cspell-lib": "10.7.0"
=======
    "ajv": "8.21.0",
    "cspell-lib": "10.7.0",
    "jsonc-parser": "3.3.1"
>>>>>>> replace
```

```json edit path=package-lock.json
<<<<<<< find
        "@commitlint/rules": "21.3.0",
        "cspell-lib": "10.7.0"
=======
        "@commitlint/rules": "21.3.0",
        "ajv": "8.21.0",
        "cspell-lib": "10.7.0",
        "jsonc-parser": "3.3.1"
      },
      "bin": {
        "dabay6-commit-check": "bin/dabay6-commit-check.mjs"
>>>>>>> replace
<<<<<<< find
    },
    "node_modules/@commitlint/config-validator/node_modules/ajv": {
      "version": "8.20.0",
      "resolved": "https://registry.npmjs.org/ajv/-/ajv-8.20.0.tgz",
      "integrity": "sha512-Thbli+OlOj+iMPYFBVBfJ3OmCAnaSyNn4M1vz9T6Gka5Jt9ba/HIR56joy65tY6kx/FCF5VXNB819Y7/GUrBGA==",
      "dev": true,
      "license": "MIT",
      "dependencies": {
        "fast-deep-equal": "^3.1.3",
        "fast-uri": "^3.0.1",
        "json-schema-traverse": "^1.0.0",
        "require-from-string": "^2.0.2"
      },
      "funding": {
        "type": "github",
        "url": "https://github.com/sponsors/epoberezkin"
      }
    },
    "node_modules/@commitlint/config-validator/node_modules/json-schema-traverse": {
      "version": "1.0.0",
      "resolved": "https://registry.npmjs.org/json-schema-traverse/-/json-schema-traverse-1.0.0.tgz",
      "integrity": "sha512-NM8/P9n3XjXhIZn1lLhkFaACTOURQXjWhV4BA/RnOv8xvgqtqpAX9IO4mRQxSx1Rlo4tqzeqb0sOlruaOy3dug==",
      "dev": true,
      "license": "MIT"
=======
>>>>>>> replace
<<<<<<< find
      "version": "6.15.0",
      "resolved": "https://registry.npmjs.org/ajv/-/ajv-6.15.0.tgz",
      "integrity": "sha512-fgFx7Hfoq60ytK2c7DhnF8jIvzYgOMxfugjLOSMHjLIPgenqa7S7oaagATUq99mV6IYvN2tRmC0wnTYX6iPbMw==",
      "dev": true,
      "license": "MIT",
      "dependencies": {
        "fast-deep-equal": "^3.1.1",
        "fast-json-stable-stringify": "^2.0.0",
        "json-schema-traverse": "^0.4.1",
        "uri-js": "^4.2.2"
=======
      "version": "8.21.0",
      "resolved": "https://registry.npmjs.org/ajv/-/ajv-8.21.0.tgz",
      "integrity": "sha512-Eyl0v5TPG03C86vR1zCZ0FWzVkgnLBKhjRcw9UgatB4nKgQtjdyJkfz2ZZtELcr8Mi/8hYgaHs8dDN5vRkwgTA==",
      "license": "MIT",
      "dependencies": {
        "fast-deep-equal": "^3.1.5",
        "fast-uri": "^3.0.1",
        "json-schema-traverse": "^1.0.0",
        "require-from-string": "^2.0.2"
>>>>>>> replace
<<<<<<< find
    },
    "node_modules/eslint/node_modules/eslint-visitor-keys": {
=======
    },
    "node_modules/eslint/node_modules/ajv": {
      "version": "6.15.1",
      "resolved": "https://registry.npmjs.org/ajv/-/ajv-6.15.1.tgz",
      "integrity": "sha512-mKs4JNcB+u0Oc33E0AWfBgLCy4SCWKhJHBgpwxem9SwAR4x7AOPWdz/3qhAOQdyNMDMgyE6TttQD7uacwzYj3w==",
      "dev": true,
      "license": "MIT",
      "dependencies": {
        "fast-deep-equal": "^3.1.1",
        "fast-json-stable-stringify": "^2.0.0",
        "json-schema-traverse": "^0.4.1",
        "uri-js": "^4.2.2"
      },
      "funding": {
        "type": "github",
        "url": "https://github.com/sponsors/epoberezkin"
      }
    },
    "node_modules/eslint/node_modules/eslint-visitor-keys": {
>>>>>>> replace
<<<<<<< find
        "url": "https://opencollective.com/eslint"
      }
    },
    "node_modules/eslint/node_modules/minimatch": {
=======
        "url": "https://opencollective.com/eslint"
      }
    },
    "node_modules/eslint/node_modules/json-schema-traverse": {
      "version": "0.4.1",
      "resolved": "https://registry.npmjs.org/json-schema-traverse/-/json-schema-traverse-0.4.1.tgz",
      "integrity": "sha512-xbbCH5dCYU5T8LcEhhuh7HJ88HXuW3qsI3Y0zOZFKfZEHcpWiHU/Jxzk629Brsab/mMiHQti9wMP+845RPe3Vg==",
      "dev": true,
      "license": "MIT"
    },
    "node_modules/eslint/node_modules/minimatch": {
>>>>>>> replace
<<<<<<< find
      "version": "3.1.3",
      "resolved": "https://registry.npmjs.org/fast-deep-equal/-/fast-deep-equal-3.1.3.tgz",
      "integrity": "sha512-f3qQ9oQy9j2AhBe/H9VC91wLmKBCCU/gDOnKNAYG5hswO7BLKj09Hc5HYNz9cGI++xlpDCIgDaitVs03ATR84Q==",
      "dev": true,
=======
      "version": "3.1.5",
      "resolved": "https://registry.npmjs.org/fast-deep-equal/-/fast-deep-equal-3.1.5.tgz",
      "integrity": "sha512-FtbypQDYF6ec2oKHa0VSv9i/6OLyorn5YhL0q72e4VVu8Inec6UaCbRBhvEVluXXr6JO3Y/612ajh9VnS1N2wQ==",
>>>>>>> replace
<<<<<<< find
      "integrity": "sha512-hS/0Wt3Ya043oKXs0sIxrMpKQITXhMLIrVAKKXi4gozGC9v7YRWVnXIZzjNPTO02M9BdxLCWqK1yRXgNziVyJQ==",
      "dev": true,
=======
      "integrity": "sha512-hS/0Wt3Ya043oKXs0sIxrMpKQITXhMLIrVAKKXi4gozGC9v7YRWVnXIZzjNPTO02M9BdxLCWqK1yRXgNziVyJQ==",
>>>>>>> replace
<<<<<<< find
    "node_modules/json-schema-traverse": {
      "version": "0.4.1",
      "resolved": "https://registry.npmjs.org/json-schema-traverse/-/json-schema-traverse-0.4.1.tgz",
      "integrity": "sha512-xbbCH5dCYU5T8LcEhhuh7HJ88HXuW3qsI3Y0zOZFKfZEHcpWiHU/Jxzk629Brsab/mMiHQti9wMP+845RPe3Vg==",
      "dev": true,
=======
    "node_modules/json-schema-traverse": {
      "version": "1.0.0",
      "resolved": "https://registry.npmjs.org/json-schema-traverse/-/json-schema-traverse-1.0.0.tgz",
      "integrity": "sha512-NM8/P9n3XjXhIZn1lLhkFaACTOURQXjWhV4BA/RnOv8xvgqtqpAX9IO4mRQxSx1Rlo4tqzeqb0sOlruaOy3dug==",
>>>>>>> replace
<<<<<<< find
      "integrity": "sha512-HUgH65KyejrUFPvHFPbqOY0rsFip3Bo5wb4ngvdi1EpCYWUQDC5V+Y7mZws+DLkr4M//zQJoanu1SP+87Dv1oQ==",
      "dev": true,
=======
      "integrity": "sha512-HUgH65KyejrUFPvHFPbqOY0rsFip3Bo5wb4ngvdi1EpCYWUQDC5V+Y7mZws+DLkr4M//zQJoanu1SP+87Dv1oQ==",
>>>>>>> replace
<<<<<<< find
      "integrity": "sha512-Xf0nWe6RseziFMu+Ap9biiUbmplq6S9/p+7w7YXP/JBHhrUDDUhwa+vANyubuqfZWTveU//DYVGsDG7RKL/vEw==",
      "dev": true,
=======
      "integrity": "sha512-Xf0nWe6RseziFMu+Ap9biiUbmplq6S9/p+7w7YXP/JBHhrUDDUhwa+vANyubuqfZWTveU//DYVGsDG7RKL/vEw==",
>>>>>>> replace
```

- [ ] **Step 3: Install what the lockfile now holds**

Run: `npm ci --ignore-scripts`

Expected: exit 0, and no change to `package-lock.json`.

- [ ] **Step 4: Run the tests**

Run: `node --test test/settings.test.mjs`

Expected: 6 tests pass.

- [ ] **Step 5: Commit**

Message: `feat: read a repository's settings from one file`

Expected: the commit is made, past the hook.

### Task 2: Spell-check files with those settings

**Implements:** SET-4, SET-7, SET-8, SET-9, SPELL-50 to SPELL-59, SPELL-53a, PKG-53

**Test:** `node --test test/spelling.test.mjs`

`lib/cspell-settings.mjs` is the one place that says what a file may contain (SPELL-50). A file's path is checked as a
line above its text, so the settings for that file apply to it (SPELL-58). These tests run in the process; Task 5 tests
the same code through the installed command, beside cspell itself.

**Files:**

- Create: `test/spelling.test.mjs`, `lib/cspell-lib.mjs`, `lib/cspell-settings.mjs`, `lib/spelling.mjs`,
  `lib/files.mjs`, `cspell.mjs`
- Modify: `cspell-base.json`

**Interfaces:**

- Consumes: `SettingsError`, `SETTINGS_FILE`, `readSettings` and `git` from Task 1.
- Produces: `fileSettings(settings, root)` and `messageSettings(settings)`, cspell settings; `issuesIn`, `describe`,
  `adviceFor` and `assertDictionaries`; `checkFiles(root, settings, files, read)`, `trackedFiles`, `stagedFiles`,
  `readFromDisk` and `readFromIndex`; `cspellConfig(root)`, which `cspell.config.mjs` loads.

- [ ] **Step 1: Write the failing tests**

```js path=test/spelling.test.mjs
// cspell:ignore exmaple qwxzt colour
import assert from 'node:assert/strict';
import { mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { after, test } from 'node:test';

import { checkFiles, readFromDisk } from '#lib/files.mjs';
import { parseSettings } from '#lib/settings.mjs';
import { adviceFor, assertDictionaries } from '#lib/spelling.mjs';

/** A folder for the files the tests check. */
const FOLDER = mkdtempSync(join(tmpdir(), 'commit-config-spelling-'));

after(() => {
  return rmSync(FOLDER, { force: true, recursive: true });
});

test('a dictionary cspell does not have is refused, and one it has is not (SET-7)', async () => {
  const using = (name) => {
    return assertDictionaries(parseSettings(`{ "exceptions": [{ "files": ["a"], "dictionaries": ["${name}"] }] }`));
  };

  await using('rust');
  await assert.rejects(using('exmaple'), /"exmaple" in "dictionaries" is not a dictionary that comes with cspell/u);
});

test('the advice is for the kinds of word refused, each once (SPELL-59)', () => {
  const settings = parseSettings('{ "words": ["Colour"] }');

  assert.deepEqual(adviceFor([], settings), []);
  assert.deepEqual(adviceFor(['qwxzt', 'qwxzt'], settings), [
    'Correct a misspelled word. A name or a term goes in "words" in commit-config.jsonc.',
  ]);
  assert.deepEqual(adviceFor(['colour'], settings), [
    'Write the American spelling. A British one that cannot change goes in "britishWords" in commit-config.jsonc.',
    '"words" does not allow a word on the British list: colour.',
  ]);
});

test('files are read in the encoding their first bytes name, and binary and missing ones skipped (SPELL-54, CI-51)', async () => {
  const text = 'One line.\nThe colour.\n';

  writeFileSync(join(FOLDER, 'plain.md'), text);
  writeFileSync(join(FOLDER, 'marked.md'), `\uFEFF${text}`);
  writeFileSync(join(FOLDER, 'wide.md'), Buffer.from(`\uFEFF${text}`, 'utf16le'));
  writeFileSync(join(FOLDER, 'binary'), 'colour\0');

  const files = ['plain.md', 'marked.md', 'wide.md', 'binary', 'missing.md'];
  const found = await checkFiles(FOLDER, parseSettings('{}'), files, readFromDisk);

  assert.deepEqual(found, {
    checked: 3,
    problems: ['plain.md', 'marked.md', 'wide.md'].map((path) => {
      return `${path}:2:5: colour (use color)`;
    }),
    refused: ['colour', 'colour', 'colour'],
    skipped: 2,
  });
});
```

Run: `node --test test/spelling.test.mjs`

Expected: the test file cannot be loaded, since `lib/files.mjs` does not exist.

- [ ] **Step 2: Write the code**

```js path=lib/cspell-lib.mjs
import { createRequire } from 'node:module';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';

/** The variables cspell finds a person's settings folder by, when it loads. */
const HOMES = ['APPDATA', 'HOME', 'XDG_CONFIG_HOME'];

/** A folder that does not exist, so nothing is found there. */
const NOWHERE = join(tmpdir(), 'dabay6-commit-config', 'no-settings');

/**
 * Loads cspell's library so that it finds no config in the person's home folder: it adds that one to every check, and
 * a word allowed there would pass on one machine and fail in CI. It looks the folder up only while it loads. It is
 * loaded with `require`, which does not let other code run meanwhile and see the changed variables.
 *
 * @returns {typeof import('cspell-lib')} The library.
 */
const load = () => {
  const saved = HOMES.map((name) => {
    return [name, process.env[name]];
  });

  for (const name of HOMES) {
    process.env[name] = NOWHERE;
  }

  try {
    return createRequire(import.meta.url)(fileURLToPath(import.meta.resolve('cspell-lib')));
  } finally {
    for (const [name, value] of saved) {
      if (value === undefined) {
        delete process.env[name];
      } else {
        process.env[name] = value;
      }
    }
  }
};

/** cspell's library, without the home folder's config. Every module here takes it from this one. */
export const cspell = load();
```

```js path=lib/cspell-settings.mjs
// cspell:ignore cancelled COLOUR IDREF
import base from '#root/cspell-base.json' with { type: 'json' };
import commit from '#root/cspell-commit.json' with { type: 'json' };

/** The files no repository spell-checks: written by tools, or lists of odd words. */
const COMMON_SKIPS = [
  '**/node_modules/**',
  '**/package-lock.json',
  '**/npm-shrinkwrap.json',
  '**/yarn.lock',
  '**/pnpm-lock.yaml',
  '**/Cargo.lock',
  '**/uv.lock',
  '**/poetry.lock',
  '**/CHANGELOG.md',
  '**/.gitignore',
  '**/*.DotSettings',
  '/commit-config.jsonc',
];

/** GitHub's own spellings, allowed everywhere: its `cancelled()`, others' `is_cancelled()`, and its status value. */
const GITHUB_NAMES = [String.raw`/\b(?:is_)?cancelled\(\)/g`, "/'cancelled'/g"];

/** cspell's patterns that skip these attributes' values in HTML and Vue; each is made to match nothing. */
const CHECKED_ATTRIBUTES = ['HTML-class', 'HTML-id', 'HTML-IDREF-for'].map((name) => {
  return { name, pattern: '/(?!)/g' };
});

/** More places than any check finds, so that cspell reports every one. */
const EVERY_PLACE = 1_000_000;

/** The British list's words, in lower case. */
const BRITISH = new Set(
  base.flagWords.map((entry) => {
    return entry.split('->')[0];
  })
);

/**
 * Whether a word is on the British list.
 *
 * @param {string} word - The word, in any case.
 * @returns {boolean} Whether it is.
 */
export const isBritish = (word) => {
  return BRITISH.has(word.toLowerCase());
};

/**
 * Whether an entry of `britishWords` is a plain word, and not a fixed name such as `!COLOUR`.
 *
 * @param {string} entry - The entry.
 * @returns {boolean} Whether it holds only letters and apostrophes.
 */
const isPlain = (entry) => {
  return /^[\p{L}'’]+$/u.test(entry);
};

/**
 * The pattern that allows a fixed name exactly as written, and nothing it is only a part of.
 *
 * @param {string} name - The name.
 * @returns {string} The pattern, as cspell reads one.
 */
const exactly = (name) => {
  const escaped = name.replaceAll(/[$()*+./?[\\\]^{|}]/gu, String.raw`\$&`);

  return String.raw`/(?<!\w)${escaped}(?!\w)/g`;
};

/**
 * The cspell settings that allow British words a repository has to keep.
 *
 * @param {string[]} [entries] - The entries of a `britishWords`.
 * @returns {{ ignoreRegExpList: string[], ignoreWords: string[] }} The settings.
 */
const keeping = (entries = []) => {
  return {
    ignoreRegExpList: entries
      .filter((entry) => {
        return !isPlain(entry);
      })
      .map(exactly),
    ignoreWords: entries.filter(isPlain),
  };
};

/**
 * A path pattern of the settings file's as cspell takes one: from the repository's root, whatever folder it runs in.
 *
 * @param {string} root - The repository's root.
 * @returns {(pattern: string) => { glob: string, root: string }} What turns a pattern into cspell's form.
 */
const fromRoot = (root) => {
  return (pattern) => {
    return { glob: pattern.startsWith('/') ? pattern : `/${pattern}`, root };
  };
};

/**
 * The cspell settings both messages and files are checked with.
 *
 * @param {Record<string, any>} settings - The repository's settings.
 * @returns {Record<string, any>} The settings.
 */
const shared = ({ allowBritish, britishWords, words }) => {
  const kept = keeping(britishWords);

  return {
    flagWords: allowBritish ? [] : base.flagWords,
    ignoreRegExpList: [...GITHUB_NAMES, ...kept.ignoreRegExpList],
    ignoreWords: kept.ignoreWords,
    language: allowBritish ? 'en,en-GB' : base.language,
    maxDuplicateProblems: EVERY_PLACE,
    maxNumberOfProblems: EVERY_PLACE,
    version: base.version,
    words: [...base.words, ...words, ...(allowBritish ? BRITISH : [])],
  };
};

/**
 * The cspell settings a repository's files are checked with: the one place that says what a file may contain.
 *
 * @param {Record<string, any>} settings - The repository's settings.
 * @param {string} root - The repository's root.
 * @returns {Record<string, any>} The settings, as a cspell config holds them.
 */
export const fileSettings = (settings, root) => {
  return {
    ...shared(settings),
    ignorePaths: [...COMMON_SKIPS, ...settings.skip].map(fromRoot(root)),
    overrides: settings.exceptions.map(({ britishWords, dictionaries = [], files, words = [] }) => {
      return { ...keeping(britishWords), dictionaries, filename: files.map(fromRoot(root)), words };
    }),
    patterns: CHECKED_ATTRIBUTES,
  };
};

/**
 * The cspell settings a repository's commit messages are checked with: the same words, and the patterns that leave code,
 * links, paths and hashes unchecked.
 *
 * @param {Record<string, any>} settings - The repository's settings.
 * @returns {Record<string, any>} The settings.
 */
export const messageSettings = (settings) => {
  const common = shared(settings);

  return { ...common, ignoreRegExpList: [...common.ignoreRegExpList, ...commit.ignoreRegExpList] };
};
```

```js path=lib/spelling.mjs
import { cspell } from '#lib/cspell-lib.mjs';
import { isBritish } from '#lib/cspell-settings.mjs';
import { SETTINGS_FILE, SettingsError } from '#lib/settings.mjs';

/** How every check runs: with the settings it is given alone, and no guesses at near spellings. */
const OPTIONS = { generateSuggestions: false, noConfigSearch: true };

/**
 * What cspell does not accept in a text.
 *
 * @param {{ languageId?: string, text: string, uri: string }} document - The text, and the name it is checked under.
 * @param {Record<string, any>} settings - The cspell settings.
 * @returns {Promise<Record<string, any>[]>} Each issue, in order.
 * @throws {Error} When cspell could not check it.
 */
export const issuesIn = async (document, settings) => {
  const { checked, errors, issues } = await cspell.spellCheckDocument(document, OPTIONS, settings);

  if (errors?.length || !checked) {
    throw new Error(`cspell could not check ${document.uri}: ${errors?.[0]?.message ?? 'it skipped the text'}`);
  }

  return issues;
};

/**
 * The spellings cspell prefers for a refused word, such as a British-list entry's American side.
 *
 * @param {{ suggestionsEx?: { isPreferred?: boolean, word: string, wordAdjustedToMatchCase?: string }[] }} issue - What
 * cspell reported.
 * @returns {string[]} The spellings, in the case the word was written in.
 */
const preferredFor = ({ suggestionsEx = [] }) => {
  return suggestionsEx
    .filter(({ isPreferred }) => {
      return isPreferred;
    })
    .map(({ word, wordAdjustedToMatchCase }) => {
      return wordAdjustedToMatchCase ?? word;
    });
};

/**
 * A refused word as a refusal names it: with the spelling cspell prefers, or alone when cspell prefers none. For a typo
 * cspell can prefer a British spelling the check refuses too: that one gives way to its own American side.
 *
 * @param {{ suggestionsEx?: object[], text: string }} issue - What cspell reported.
 * @param {{ languageId?: string, uri: string }} document - The document the word is in, without its text.
 * @param {Record<string, any>} settings - The cspell settings.
 * @returns {Promise<string>} The word, and what to write in its place, in the case it was written in.
 */
export const describe = async (issue, document, settings) => {
  const accepted = await Promise.all(
    preferredFor(issue).map(async (word) => {
      const issues = await issuesIn({ ...document, text: word }, settings);

      return issues.length === 0 ? word : issues.flatMap(preferredFor);
    })
  );
  const preferred = [...new Set(accepted.flat())];

  return preferred.length === 0 ? issue.text : `${issue.text} (use ${preferred.join(' or ')})`;
};

/**
 * How to fix what was refused, for the kinds of word refused.
 *
 * @param {Iterable<string>} refused - The refused words.
 * @param {Record<string, any>} settings - The repository's settings.
 * @returns {string[]} The advice, one line each.
 */
export const adviceFor = (refused, { words }) => {
  const british = [];
  const others = [];

  for (const word of new Set(refused)) {
    (isBritish(word) ? british : others).push(word);
  }

  const listed = new Set(
    words.map((word) => {
      return word.toLowerCase();
    })
  );
  const useless = british.filter((word) => {
    return listed.has(word.toLowerCase());
  });
  const lines = [];

  if (british.length > 0) {
    lines.push(
      `Write the American spelling. A British one that cannot change goes in "britishWords" in ${SETTINGS_FILE}.`
    );
  }

  if (useless.length > 0) {
    lines.push(`"words" does not allow a word on the British list: ${useless.join(', ')}.`);
  }

  if (others.length > 0) {
    lines.push(`Correct a misspelled word. A name or a term goes in "words" in ${SETTINGS_FILE}.`);
  }

  return lines;
};

/**
 * Refuses settings that name a dictionary cspell does not have: cspell itself says nothing about one.
 *
 * @param {Record<string, any>} settings - The repository's settings.
 * @throws {SettingsError} When there is such a name.
 */
export const assertDictionaries = async ({ exceptions }) => {
  const named = exceptions.flatMap(({ dictionaries = [] }) => {
    return dictionaries;
  });

  if (named.length === 0) {
    return;
  }

  const { dictionaryDefinitions } = await cspell.getDefaultBundledSettingsAsync();
  const known = new Set(
    dictionaryDefinitions.map(({ name }) => {
      return name;
    })
  );
  const wrong = [...new Set(named)].filter((name) => {
    return !known.has(name);
  });

  if (wrong.length > 0) {
    throw new SettingsError(
      wrong.map((name) => {
        return `${SETTINGS_FILE}: "${name}" in "dictionaries" is not a dictionary that comes with cspell.`;
      })
    );
  }
};
```

```js path=lib/files.mjs
// cspell:ignore feff fffe
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { pathToFileURL } from 'node:url';

import { cspell } from '#lib/cspell-lib.mjs';
import { fileSettings } from '#lib/cspell-settings.mjs';
import { git, gitBytes } from '#lib/git.mjs';
import { describe, issuesIn } from '#lib/spelling.mjs';

/** The modes git gives a plain file; a symbolic link and a submodule have others. */
const PLAIN = new Set(['100644', '100755']);

/**
 * A passage where the check is turned off, up to where the same words turn it back on or the text ends: cspell's own
 * pattern, which it does not export.
 */
const TURNED_OFF = /(\bc?spell(?:-?checker)?::?)\s*disable(?!-line|-next)\b(?!-)[\s\S]*?(?:\1\s*enable\b|$)/giu;

/** The end of a passage that is turned back on. */
const TURNED_ON = /enable$/iu;

/**
 * A list of paths git printed, each ended by a zero byte.
 *
 * @param {string | undefined} printed - What git printed.
 * @returns {string[]} The paths.
 */
const paths = (printed = '') => {
  return printed.split('\0').filter(Boolean);
};

/**
 * Every plain file git tracks.
 *
 * @param {string} root - The repository's root.
 * @returns {string[]} The paths from the root.
 */
export const trackedFiles = (root) => {
  return paths(git(root, 'ls-files', '--stage', '-z'))
    .filter((entry) => {
      return PLAIN.has(entry.slice(0, entry.indexOf(' ')));
    })
    .map((entry) => {
      return entry.slice(entry.indexOf('\t') + 1);
    });
};

/**
 * The plain files the commit being made adds, changes or renames.
 *
 * @param {string} root - The repository's root.
 * @returns {string[]} The paths from the root.
 */
export const stagedFiles = (root) => {
  const changed = new Set(paths(git(root, 'diff', '--cached', '--name-only', '--diff-filter=d', '-z')));

  return trackedFiles(root).filter((path) => {
    return changed.has(path);
  });
};

/**
 * A file as it is on disk.
 *
 * @param {string} root - The repository's root.
 * @param {string} path - Its path from the root.
 * @returns {Buffer | undefined} What it holds, or nothing when it is gone.
 */
export const readFromDisk = (root, path) => {
  try {
    return readFileSync(join(root, path));
  } catch (error) {
    if (error.code === 'ENOENT') {
      return undefined;
    }

    throw error;
  }
};

/**
 * A file as it is staged.
 *
 * @param {string} root - The repository's root.
 * @param {string} path - Its path from the root.
 * @returns {Buffer | undefined} What the commit being made will hold.
 */
export const readFromIndex = (root, path) => {
  return gitBytes(root, 'show', `:${path}`);
};

/**
 * A file's text, in the encoding its first bytes name, UTF-8 when they name none.
 *
 * @param {Buffer} bytes - What the file holds.
 * @returns {string} The text.
 */
const decode = (bytes) => {
  const mark = bytes.subarray(0, 2).toString('hex');
  const encoding = { feff: 'utf-16be', fffe: 'utf-16le' }[mark] ?? 'utf-8';

  return new TextDecoder(encoding).decode(bytes);
};

/**
 * Where a place in a text is.
 *
 * @param {string} text - The text.
 * @param {number} offset - The place.
 * @returns {{ column: number, line: number }} Its line and column, from 1.
 */
const locate = (text, offset) => {
  const before = text.slice(0, offset);

  return { column: offset - before.lastIndexOf('\n'), line: before.split('\n').length };
};

/**
 * Where a text turns the spell check off and never back on.
 *
 * @param {string} text - The text.
 * @returns {number | undefined} The place, or nothing.
 */
const turnedOff = (text) => {
  for (const { 0: passage, index } of text.matchAll(TURNED_OFF)) {
    if (!TURNED_ON.test(passage)) {
      return index;
    }
  }

  return undefined;
};

/**
 * Spell-checks files and their paths.
 *
 * @param {string} root - The repository's root.
 * @param {Record<string, any>} settings - The repository's settings.
 * @param {string[]} files - The files' paths from the root.
 * @param {(root: string, path: string) => Buffer | undefined} read - Reads a file, or nothing when it is gone.
 * @returns {Promise<{ checked: number, problems: string[], refused: string[], skipped: number }>} How many files were
 * checked and skipped, each refusal as a line, and the words refused.
 */
export const checkFiles = async (root, settings, files, read) => {
  const config = fileSettings(settings, root);
  const isSkipped = cspell.ExclusionHelper.generateExclusionFunctionForFiles(config.ignorePaths, root);
  const problems = [];
  const refused = [];
  let checked = 0;

  for (const path of files) {
    const file = join(root, path);
    const document = { uri: pathToFileURL(file).href };
    const bytes = isSkipped(file) ? undefined : read(root, path);
    const text = bytes === undefined ? undefined : decode(bytes);

    if (text === undefined || cspell.isBinaryFile(document.uri, undefined, text)) {
      continue;
    }

    checked += 1;

    const off = turnedOff(text);

    if (off !== undefined) {
      const { column, line } = locate(text, off);

      problems.push(`${path}:${line}:${column}: the spell check is turned off here and never back on (cspell:enable)`);
    }

    // The path goes in as a first line of its own, so that it is checked with the settings of its file.
    const whole = `${path}\n${text}`;

    for (const issue of await issuesIn({ ...document, text: whole }, config)) {
      const { column, line } = locate(whole, issue.offset);
      const word = await describe(issue, document, config);

      problems.push(line === 1 ? `${path}: ${word} in the file's name` : `${path}:${line - 1}:${column}: ${word}`);
      refused.push(issue.text);
    }
  }

  return { checked, problems, refused, skipped: files.length - checked };
};
```

```js path=cspell.mjs
import { fileSettings } from '#lib/cspell-settings.mjs';
import { readSettings } from '#lib/settings.mjs';
import { assertDictionaries } from '#lib/spelling.mjs';

/**
 * The cspell config of a repository, made from its settings file, for cspell itself and the tools that run it.
 *
 * @param {string} root - The repository's root.
 * @returns {Promise<Record<string, any>>} The config.
 * @throws {Error} When the settings file is missing or wrong, so that cspell stops and does not check with other rules.
 */
export const cspellConfig = async (root) => {
  const settings = readSettings(root);

  await assertDictionaries(settings);

  return fileSettings(settings, root);
};
```

```json edit path=cspell-base.json
<<<<<<< find
    "crystallizations",
=======
    "crystallizations",
    "dabay",
>>>>>>> replace
```

- [ ] **Step 3: Run the tests**

Run: `node --test test/spelling.test.mjs`

Expected: 3 tests pass.

- [ ] **Step 4: Commit**

Message: `feat: spell-check files and their names with one set of settings`

Expected: the commit is made, past the hook.

### Task 3: Set a repository up with one command

**Implements:** PKG-50, PKG-53, PKG-54, HOOK-50, HOOK-51, HOOK-54, HOOK-56, SETUP-1 to SETUP-6, CI-54, REL-50

**Test:** `node --test test/setup.test.mjs test/held-lists.test.mjs`

`setup` looks at everything first and writes last. `package.json` becomes what it is at the end of this plan, its
`prepare` included: the old one ran husky, which `npm pack` would start in the tests. `test/held-lists.test.mjs` holds
cspell's dictionaries and the config files `check` refuses, so that an update that changes either fails here first
(REL-51).

**Files:**

- Create: `test/held-lists.test.mjs`, `test/setup.test.mjs`, `bin/dabay6-commit-config.mjs`, `lib/main.mjs`,
  `lib/setup.mjs`, `lib/hooks.mjs`, `lib/written-files.mjs`, `lib/old-setup.mjs`, `templates/ci-steps.yml`,
  `templates/commit-msg`, `templates/cspell-config.mjs`, `templates/gitattributes`, `templates/pre-commit`,
  `scripts/link-self.mjs`
- Modify: `test/helpers.mjs`, `package.json`, `package-lock.json`
- Delete: `bin/dabay6-commit-check.mjs`

**Interfaces:**

- Consumes: `git`, `rootOf`, `SETTINGS_FILE` and `SettingsError` from Task 1; `cspell` from Task 2.
- Produces: the command `dabay6-commit-config`; `main(args)`; `WRITTEN_FILES`, `HOOKS`, `HOOKS_FOLDER`, `isCurrent` and
  `textOf`; `otherConfigs` and `CONFIG_FILES`; `hooksPath` and `turnsHooksOn`. `lib/main.mjs` already names the
  `message`, `staged` and `check` commands, whose code Tasks 4 and 5 bring; each is loaded only when it is run.
- For the tests: `install`, `makeConsumer`, `command`, `configure`, `lint` and `cspell` in `test/helpers.mjs`.

- [ ] **Step 1: Write the failing tests**

```js path=test/held-lists.test.mjs
// cspell:ignore monkeyc
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { dirname, join } from 'node:path';
import { test } from 'node:test';

import { cspell } from '#lib/cspell-lib.mjs';
import { CONFIG_FILES } from '#lib/old-setup.mjs';

/** The dictionaries that come with cspell, which a settings file may name: losing one is a major release. */
const DICTIONARIES = [
  'ada',
  'al',
  'aws',
  'bash',
  'coding-compound-terms',
  'companies',
  'computing-acronyms',
  'cpp',
  'cpp-compound-words',
  'cpp-legacy',
  'cpp-refined',
  'cryptocurrencies',
  'cryptocurrencies-legacy',
  'csharp',
  'css',
  'cuda',
  'dart',
  'data-science',
  'data-science-models',
  'data-science-tools',
  'django',
  'docker',
  'dotnet',
  'elixir',
  'en-common-misspellings',
  'en-gb',
  'en-gb-common-misspellings',
  'en-us-common-misspellings',
  'en_us',
  'filetypes',
  'flutter',
  'fonts',
  'fsharp',
  'fullstack',
  'game-development',
  'gaming-terms',
  'git',
  'golang',
  'google',
  'haskell',
  'html',
  'html-symbol-entities',
  'java',
  'julia',
  'k8s',
  'kotlin',
  'latex',
  'lorem-ipsum',
  'lua',
  'makefile',
  'monkeyc',
  'networking-terms',
  'node',
  'npm',
  'php',
  'posix-errno',
  'posix-signals',
  'powershell',
  'public-licenses',
  'python',
  'python-common',
  'r',
  'ruby',
  'ruby-gems',
  'rust',
  'rust-crates',
  'scala',
  'shellscript',
  'software-term-suggestions',
  'software-terms-alternative',
  'software-tools',
  'softwareTerms',
  'sql',
  'svelte',
  'swift',
  'terraform',
  'typescript',
  'web-services',
  'zig',
];

/** The config files `check` refuses: one more is a major release. */
const CONFIGS = [
  '.cSpell.json',
  '.commitlintrc',
  '.commitlintrc.cjs',
  '.commitlintrc.cts',
  '.commitlintrc.js',
  '.commitlintrc.json',
  '.commitlintrc.mjs',
  '.commitlintrc.mts',
  '.commitlintrc.ts',
  '.commitlintrc.yaml',
  '.commitlintrc.yml',
  '.config/.cSpell.json',
  '.config/.cspell.config.cjs',
  '.config/.cspell.config.cts',
  '.config/.cspell.config.js',
  '.config/.cspell.config.json',
  '.config/.cspell.config.jsonc',
  '.config/.cspell.config.mjs',
  '.config/.cspell.config.mts',
  '.config/.cspell.config.toml',
  '.config/.cspell.config.ts',
  '.config/.cspell.config.yaml',
  '.config/.cspell.config.yml',
  '.config/.cspell.json',
  '.config/.cspell.jsonc',
  '.config/cSpell.json',
  '.config/cspell.config.cjs',
  '.config/cspell.config.cts',
  '.config/cspell.config.js',
  '.config/cspell.config.json',
  '.config/cspell.config.jsonc',
  '.config/cspell.config.mjs',
  '.config/cspell.config.mts',
  '.config/cspell.config.toml',
  '.config/cspell.config.ts',
  '.config/cspell.config.yaml',
  '.config/cspell.config.yml',
  '.config/cspell.json',
  '.config/cspell.jsonc',
  '.config/cspell.yaml',
  '.config/cspell.yml',
  '.cspell.config.cjs',
  '.cspell.config.cts',
  '.cspell.config.js',
  '.cspell.config.json',
  '.cspell.config.jsonc',
  '.cspell.config.mjs',
  '.cspell.config.mts',
  '.cspell.config.toml',
  '.cspell.config.ts',
  '.cspell.config.yaml',
  '.cspell.config.yml',
  '.cspell.json',
  '.cspell.jsonc',
  '.cspell.yaml',
  '.cspell.yml',
  '.vscode/.cspell.json',
  '.vscode/cSpell.json',
  '.vscode/cspell.json',
  'cSpell.json',
  'commitlint.config.cjs',
  'commitlint.config.cts',
  'commitlint.config.js',
  'commitlint.config.mjs',
  'commitlint.config.mts',
  'commitlint.config.ts',
  'cspell.config.cjs',
  'cspell.config.cts',
  'cspell.config.js',
  'cspell.config.json',
  'cspell.config.jsonc',
  'cspell.config.mts',
  'cspell.config.toml',
  'cspell.config.ts',
  'cspell.config.yaml',
  'cspell.config.yml',
  'cspell.json',
  'cspell.jsonc',
  'cspell.yaml',
  'cspell.yml',
];

test("cspell's dictionaries are the ones held here (SELF-3, REL-51)", async () => {
  const { dictionaryDefinitions } = await cspell.getDefaultBundledSettingsAsync();
  const names = dictionaryDefinitions.map(({ name }) => {
    return name;
  });

  assert.deepEqual([...new Set(names)].sort(), DICTIONARIES);
});

test('the config files check refuses are the ones held here (SELF-3, REL-51)', () => {
  assert.deepEqual([...CONFIG_FILES].sort(), CONFIGS);
});

test("commitlint's own list of config files is all refused (CI-51)", () => {
  const cli = createRequire(import.meta.url).resolve('@commitlint/cli/package.json');
  const load = createRequire(cli).resolve('@commitlint/load');
  const source = readFileSync(join(dirname(load), 'utils', 'load-config.js'), 'utf8');
  const [, list] = /searchPlaces: \[([\s\S]*?)\],/u.exec(source);
  const names = [...list.matchAll(/^\s*["`](?<name>[^"`]+)["`],$/gmu)].map(({ groups }) => {
    return groups.name.replace('$' + '{moduleName}', 'commitlint');
  });

  assert.ok(names.length > 10, list);
  assert.deepEqual(
    names.filter((name) => {
      return !name.startsWith('package.') && !CONFIG_FILES.includes(name);
    }),
    []
  );
});
```

```js path=test/helpers.mjs
// cspell:ignore zorblax
import { spawnSync } from 'node:child_process';
import { mkdtempSync, readdirSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { stripVTControlCharacters } from 'node:util';

/** The repository's root, which is the package. */
export const ROOT = join(import.meta.dirname, '..');

/** Whether the tests run on Windows, where npm is a `.cmd` that needs a shell. */
const WINDOWS = process.platform === 'win32';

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

  return { output: `${ran.stdout}${ran.stderr}`, status: ran.status };
};

/**
 * Runs a command that must succeed.
 *
 * @param {string} command - The command.
 * @param {string[]} args - Its arguments.
 * @param {string} cwd - The folder it runs in.
 * @param {NodeJS.ProcessEnv} [env] - Its environment.
 * @returns {string} What it printed.
 */
export const must = (command, args, cwd, env = process.env) => {
  const ran = run(command, args, cwd, env);

  if (ran.status !== 0) {
    throw new Error(`${command} ${args.join(' ')} failed in ${cwd}:\n${ran.output}`);
  }

  return ran.output;
};

/** The test's environment without what CI, git and npm add to it, so that a command runs as at a person's terminal. */
export const LOCAL = Object.fromEntries(
  Object.entries(process.env).filter(([name]) => {
    return name !== 'CI' && !/^(?:git|github|npm)_/iu.test(name);
  })
);

/**
 * Packs the package into a folder, as a release does.
 *
 * @param {string} folder - The folder.
 * @returns {string} The tarball's name.
 */
export const pack = (folder) => {
  must('npm', ['pack', '--ignore-scripts', '--silent', '--pack-destination', folder], ROOT);

  return readdirSync(folder).find((name) => {
    return name.endsWith('.tgz');
  });
};

/**
 * Runs the installed package's command.
 *
 * @param {string} folder - The repository it runs in.
 * @param {string[]} args - Its arguments.
 * @param {NodeJS.ProcessEnv} [env] - Variables over a terminal's own.
 * @returns {{ status: number | null, output: string }} Its exit status, and its output without colors.
 */
export const command = (folder, args, env = {}) => {
  const file = join(folder, 'node_modules', '@dabay6', 'commit-config', 'bin', 'dabay6-commit-config.mjs');
  const { output, status } = run(process.execPath, [file, ...args], folder, { ...LOCAL, ...env });

  return { output: stripVTControlCharacters(output), status };
};

/**
 * Writes a repository's settings.
 *
 * @param {string} folder - The repository.
 * @param {object} settings - The settings.
 */
export const configure = (folder, settings) => {
  writeFileSync(join(folder, 'commit-config.jsonc'), JSON.stringify(settings));
};

/**
 * Makes a scratch repository on `main` with the packed package installed from its tarball, and nothing set up yet.
 *
 * @param {string[]} [extra] - More packages to install, as `name@version`.
 * @returns {string} Its folder.
 */
export const install = (extra = []) => {
  const folder = mkdtempSync(join(tmpdir(), 'commit-config-consumer-'));
  const tarball = pack(folder);

  must('git', ['init', '--quiet', '--initial-branch', 'main'], folder);
  writeFileSync(join(folder, 'package.json'), `${JSON.stringify({ private: true }, null, 2)}\n`);
  must(
    'npm',
    ['install', '--save-dev', '--no-audit', '--no-fund', '--prefer-offline', `./${tarball}`, ...extra],
    folder,
    LOCAL
  );

  return folder;
};

/**
 * Makes a scratch repository as the README sets one up, whose own words hold `zorblax`.
 *
 * @param {string[]} [extra] - More packages to install, as `name@version`.
 * @returns {string} Its folder.
 */
export const makeConsumer = (extra = []) => {
  const folder = install(extra);
  const { output, status } = command(folder, ['setup']);

  if (status !== 0) {
    throw new Error(`setup failed in ${folder}:\n${output}`);
  }

  configure(folder, { words: ['zorblax'] });

  return folder;
};

/**
 * Checks a message as the hook does, from the message file git writes.
 *
 * @param {string} folder - The repository.
 * @param {string} message - The message, as written.
 * @returns {{ passed: boolean, output: string }} Whether it passed, and what was printed.
 */
export const lint = (folder, message) => {
  const file = join(folder, '.git', 'COMMIT_EDITMSG');

  writeFileSync(file, message);

  const { output, status } = command(folder, ['message', file]);

  return { output, passed: status === 0 };
};

/**
 * Runs cspell itself on files, with the config the package writes.
 *
 * @param {string} folder - The repository.
 * @param {string[]} paths - The files' paths from the root.
 * @returns {{ passed: boolean, output: string }} Whether cspell found nothing, and what it printed.
 */
export const cspell = (folder, paths) => {
  const file = join(folder, 'node_modules', 'cspell', 'bin.mjs');
  const { output, status } = run(process.execPath, [file, '--no-progress', '--dot', ...paths], folder, LOCAL);

  return { output: stripVTControlCharacters(output), passed: status === 0 };
};
```

```js path=test/setup.test.mjs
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
```

Run: `node --test test/setup.test.mjs test/held-lists.test.mjs`

Expected: both test files fail: the packed package has no `dabay6-commit-config`, and `lib/old-setup.mjs` does not
exist.

- [ ] **Step 2: Write the code**

```js path=bin/dabay6-commit-config.mjs
#!/usr/bin/env node

/** The oldest Node the package runs on, as `engines` in its package.json has it. */
const OLDEST = [22, 18];

/**
 * Whether this Node is too old for the package. It is asked before anything else is loaded, since an old Node cannot
 * even read the rest.
 *
 * @returns {boolean} Whether it is.
 */
const isTooOld = () => {
  const [major, minor] = process.versions.node.split('.').map(Number);

  return major < OLDEST[0] || (major === OLDEST[0] && minor < OLDEST[1]);
};

if (isTooOld()) {
  console.error(`@dabay6/commit-config needs Node ${OLDEST.join('.')} or newer, and this is ${process.versions.node}.`);
  process.exitCode = 1;
} else {
  const { main } = await import('#lib/main.mjs');

  process.exitCode = await main(process.argv.slice(2));
}
```

```js path=lib/main.mjs
import { parseArgs } from 'node:util';

import { rootOf } from '#lib/git.mjs';
import { hooks } from '#lib/hooks.mjs';
import { SettingsError } from '#lib/settings.mjs';

/** The prefix of the command's own errors. */
const NAME = 'dabay6-commit-config';

/** How the command is used, printed for wrong arguments. */
const USAGE = `Usage: ${NAME} <command>
  setup                            write the package's files and say what is left to do
  check [--from <rev> --to <rev>]  check the setup, every file, and a pull request's messages, or a range's
  message <file>                   check the message in a file (the commit-msg hook)
  staged                           spell-check the files in the commit being made (the pre-commit hook)
  hooks                            tell git to run the hooks (the prepare script)`;

/** Wrong arguments. */
class UsageError extends Error {
  /**
   * @param {string} message - What is wrong with them.
   * @param {ErrorOptions} [options] - What caused it.
   */
  constructor(message, options) {
    super(message, options);
    this.name = 'UsageError';
  }
}

/**
 * Reads the arguments a command got.
 *
 * @param {string[]} args - The arguments after the command.
 * @param {string[]} options - The options it takes, each with a value.
 * @param {number} count - How many arguments it takes that are not options.
 * @returns {{ positionals: string[], values: Record<string, string> }} The arguments.
 * @throws {UsageError} When they are not what it takes.
 */
const read = (args, options, count) => {
  let parsed;

  try {
    parsed = parseArgs({
      allowPositionals: true,
      args,
      options: Object.fromEntries(
        options.map((name) => {
          return [name, { type: 'string' }];
        })
      ),
    });
  } catch (error) {
    throw new UsageError(error.message, { cause: error });
  }

  if (parsed.positionals.length !== count) {
    throw new UsageError(`expected ${count} arguments, got ${parsed.positionals.length}`);
  }

  return parsed;
};

/**
 * Each command: it takes the arguments after its name and the repository's root, and says whether all is well. Each
 * loads its own code, since every commit waits for two of them and cspell takes a while to load.
 */
const COMMANDS = {
  check: async (args, root) => {
    const { values } = read(args, ['from', 'to'], 0);

    if ((values.from === undefined) !== (values.to === undefined)) {
      throw new UsageError('give both --from and --to, or neither');
    }

    const { check } = await import('#lib/check.mjs');

    return check(root, values.from === undefined ? undefined : values);
  },
  message: async (args, root) => {
    const [file] = read(args, [], 1).positionals;
    const { checkMessage } = await import('#lib/messages.mjs');

    return checkMessage(root, file);
  },
  setup: async (args, root) => {
    read(args, [], 0);

    const { setup } = await import('#lib/setup.mjs');

    return setup(root);
  },
  staged: async (args, root) => {
    read(args, [], 0);

    const { checkStaged } = await import('#lib/staged.mjs');

    return checkStaged(root);
  },
};

/**
 * Runs the command.
 *
 * @param {string[]} args - Its arguments.
 * @returns {Promise<number>} The exit status: 0 when all is well, 1 when something was refused, 2 for wrong arguments.
 */
export const main = async ([command, ...args]) => {
  if (command === 'hooks' && args.length === 0) {
    return hooks();
  }

  if (!Object.hasOwn(COMMANDS, command ?? '')) {
    console.error(USAGE);

    return 2;
  }

  const root = rootOf(process.cwd());

  if (root === undefined) {
    console.error(`${NAME}: this is not a git checkout.`);

    return 1;
  }

  try {
    return (await COMMANDS[command](args, root)) ? 0 : 1;
  } catch (error) {
    if (error instanceof UsageError) {
      console.error(`${NAME}: ${error.message}.\n${USAGE}`);

      return 2;
    }

    if (error instanceof SettingsError) {
      console.error(error.message);

      return 1;
    }

    throw error;
  }
};
```

```js path=lib/setup.mjs
import { applyEdits, modify, parse } from 'jsonc-parser';
import { chmodSync, existsSync, mkdirSync, readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';

import { git } from '#lib/git.mjs';
import { turnOn, turnsHooksOn } from '#lib/hooks.mjs';
import { otherConfigs } from '#lib/old-setup.mjs';
import { SETTINGS_FILE } from '#lib/settings.mjs';
import { HOOKS, HOOKS_FOLDER, isCurrent, isForeign, template, textOf, WRITTEN_FILES } from '#lib/written-files.mjs';

/** The README's section for a repository that has an older setup. */
const MOVING = 'https://github.com/dabay6/commit-config#moving-onto-the-package';

/** What `prepare` runs. */
const PREPARE = 'dabay6-commit-config hooks';

/** The settings file of a repository that has none yet. */
const FIRST_SETTINGS = `{
  "$schema": "./node_modules/@dabay6/commit-config/settings.schema.json"
}
`;

/**
 * The line ending a text uses.
 *
 * @param {string} text - The text.
 * @returns {string} Windows' own when the text has one, a line feed otherwise.
 */
const lineEnd = (text) => {
  return text.includes('\r\n') ? '\r\n' : '\n';
};

/**
 * What a repository's `package.json` becomes, its own layout kept.
 *
 * @param {string} text - What it holds.
 * @returns {string | undefined} What it becomes, or nothing when its `prepare` is the repository's own.
 */
const withPrepare = (text) => {
  const prepare = parse(text)?.scripts?.prepare;

  if (prepare !== undefined && prepare !== 'husky') {
    return turnsHooksOn(prepare) ? text : undefined;
  }

  const [, indent = '  '] = /^([\t ]+)"/mu.exec(text) ?? [];
  const formattingOptions = { eol: lineEnd(text), insertSpaces: !indent.includes('\t'), tabSize: indent.length };

  return applyEdits(text, modify(text, ['scripts', 'prepare'], PREPARE, { formattingOptions }));
};

/**
 * What a repository's `.gitignore` becomes, so that git ignores what npm installs.
 *
 * @param {string} root - The repository's root.
 * @returns {string} What it becomes; what it holds, when that is enough.
 */
const withIgnored = (root) => {
  const text = textOf(root, '.gitignore') ?? '';

  if (git(root, 'check-ignore', '--quiet', 'node_modules/any') !== undefined) {
    return text;
  }

  const end = lineEnd(text);

  return `${text}${text === '' || text.endsWith('\n') ? '' : end}node_modules/${end}`;
};

/**
 * Marks the hooks executable, on disk and in git's index, which stages them.
 *
 * @param {string} root - The repository's root.
 * @returns {boolean} Whether that changed the index.
 * @throws {Error} When git could not stage them.
 */
const makeExecutable = (root) => {
  const before = git(root, 'ls-files', '--stage', '--', ...HOOKS);

  for (const path of HOOKS) {
    chmodSync(join(root, path), 0o755);
  }

  if (git(root, 'update-index', '--add', '--chmod=+x', '--', ...HOOKS) === undefined) {
    throw new Error(`git could not stage the hooks in ${HOOKS_FOLDER}.`);
  }

  return git(root, 'ls-files', '--stage', '--', ...HOOKS) !== before;
};

/**
 * Whether a workflow of the repository runs the check.
 *
 * @param {string} root - The repository's root.
 * @returns {boolean} Whether one does.
 */
const isInWorkflow = (root) => {
  const folder = join(root, '.github', 'workflows');

  return (
    existsSync(folder) &&
    readdirSync(folder).some((name) => {
      return /dabay6-commit-config(?:\.mjs)? check/u.test(readFileSync(join(folder, name), 'utf8'));
    })
  );
};

/**
 * What is left for a person, once setup has done its part.
 *
 * @param {string} root - The repository's root.
 * @param {string} manifest - The text of its `package.json`.
 * @param {string[]} changed - The files setup wrote or changed.
 * @returns {string[]} The lines.
 */
const remaining = (root, manifest, changed) => {
  const old = [...otherConfigs(root, manifest), ...(existsSync(join(root, '.husky')) ? ['.husky/'] : [])];
  const lines = ['', 'Left to do:'];

  if (changed.length > 0) {
    const others = changed.filter((path) => {
      return path !== 'package.json';
    });

    lines.push(`- Commit ${[...others, 'package.json', 'package-lock.json'].join(', ')}.`);
  }

  if (old.length > 0) {
    lines.push(`- Move the old setup (${old.join(', ')}) over, then delete it: ${MOVING}`);
  }

  if (!isInWorkflow(root)) {
    lines.push(
      '- Add these steps to a job that runs on pull requests. Leave out what the job already does, but its checkout',
      '  needs "fetch-depth: 0":',
      '',
      template('ci-steps.yml')
    );
  }

  lines.push('- On GitHub, make the job that runs the check a required check on the default branch.');

  return lines;
};

/**
 * The `setup` command: writes the package's files into a repository, turns its hooks on, and says what is left to do.
 * It looks at everything first and writes last, and deletes nothing.
 *
 * @param {string} root - The repository's root.
 * @returns {boolean} Whether it could.
 */
export const setup = (root) => {
  const manifest = textOf(root, 'package.json');

  if (manifest === undefined) {
    console.error(`There is no package.json in ${root}: install the package there first.`);

    return false;
  }

  const foreign = [...WRITTEN_FILES.keys()].filter((path) => {
    return isForeign(root, path);
  });

  if (foreign.length > 0) {
    console.error(
      `Nothing was changed. The package writes ${foreign.join(', ')}, and this repository has its own: move or delete it, then run setup again.`
    );

    return false;
  }

  const prepared = withPrepare(manifest);
  const wanted = new Map([
    ...WRITTEN_FILES,
    ['.gitignore', withIgnored(root)],
    ['package.json', prepared ?? manifest],
    [SETTINGS_FILE, textOf(root, SETTINGS_FILE) ?? FIRST_SETTINGS],
  ]);
  const changed = [...wanted.keys()].filter((path) => {
    return WRITTEN_FILES.has(path) ? !isCurrent(root, path) : (textOf(root, path) ?? '') !== wanted.get(path);
  });

  mkdirSync(join(root, HOOKS_FOLDER), { recursive: true });

  for (const path of changed) {
    writeFileSync(join(root, path), wanted.get(path));
  }

  const staged = makeExecutable(root);
  const turned = turnOn(root);

  console.info(
    [
      ...changed.map((path) => {
        return `Wrote ${path}.`;
      }),
      ...(staged ? [`Staged ${HOOKS.join(' and ')}, marked as executable.`] : []),
      ...(turned ? [`Turned the hooks on in this clone: git runs them from ${HOOKS_FOLDER}.`] : []),
      ...(changed.length === 0 && !staged && !turned ? ['Nothing to change: the setup is in place.'] : []),
      ...(prepared === undefined ? [`Add "${PREPARE}" to "prepare" in package.json, which runs something else.`] : []),
      ...remaining(root, manifest, changed),
    ].join('\n')
  );

  return true;
};
```

```js path=lib/hooks.mjs
import { git, rootOf } from '#lib/git.mjs';
import { HOOKS_FOLDER } from '#lib/written-files.mjs';

/** The npm commands that run `prepare` to make a package, and not to set a checkout up. */
const PACKING = new Set(['pack', 'publish']);

/**
 * The folder git runs a repository's hooks from.
 *
 * @param {string} root - The repository's root.
 * @returns {string | undefined} The folder, or nothing when git's own is used.
 */
export const hooksPath = (root) => {
  return git(root, 'config', '--get', 'core.hooksPath')?.trim();
};

/**
 * Tells git to run a repository's hooks from its hooks folder.
 *
 * @param {string} root - The repository's root.
 * @returns {boolean} Whether that changed anything.
 * @throws {Error} When git could not write its config.
 */
export const turnOn = (root) => {
  if (hooksPath(root) === HOOKS_FOLDER) {
    return false;
  }

  if (git(root, 'config', 'core.hooksPath', HOOKS_FOLDER) === undefined) {
    throw new Error(`git could not set core.hooksPath to ${HOOKS_FOLDER} in ${root}.`);
  }

  return true;
};

/**
 * Whether a `prepare` script turns the hooks on, by the command's name or by its file.
 *
 * @param {string} [prepare] - The script.
 * @returns {boolean} Whether it does.
 */
export const turnsHooksOn = (prepare = '') => {
  return /dabay6-commit-config(?:\.mjs)? hooks/u.test(prepare);
};

/**
 * The `hooks` command, run by a repository's `prepare` script: turns the hooks on for this clone.
 *
 * @returns {number} The exit status.
 */
export const hooks = () => {
  if (PACKING.has(process.env.npm_command)) {
    return 0;
  }

  const root = rootOf(process.cwd());

  if (root === undefined) {
    console.info('dabay6-commit-config: this is not a git checkout, so there are no hooks to turn on.');

    return 0;
  }

  turnOn(root);

  return 0;
};
```

```js path=lib/written-files.mjs
import { readFileSync } from 'node:fs';
import { join } from 'node:path';

/** What the first lines of a file the package writes say, which tells it from a repository's own file. */
const MARK = 'Written by @dabay6/commit-config';

/** The folder git runs the hooks from. */
export const HOOKS_FOLDER = '.githooks';

/** The two hooks, which git runs only when they are executable. */
export const HOOKS = [`${HOOKS_FOLDER}/commit-msg`, `${HOOKS_FOLDER}/pre-commit`];

/**
 * A text with one kind of line ending, so that a checkout with Windows' own compares as equal.
 *
 * @param {string} text - The text.
 * @returns {string} The text, each line ended by a line feed.
 */
const unify = (text) => {
  return text.replaceAll('\r\n', '\n');
};

/**
 * One of the package's templates.
 *
 * @param {string} name - Its file name.
 * @returns {string} What it holds.
 */
export const template = (name) => {
  return unify(readFileSync(join(import.meta.dirname, '..', 'templates', name), 'utf8'));
};

/**
 * Each file the package writes into a repository, by its path from the root, with what it holds. cspell's config has
 * another name among the templates, since cspell would take it for that folder's own.
 */
export const WRITTEN_FILES = new Map([
  ['cspell.config.mjs', template('cspell-config.mjs')],
  [`${HOOKS_FOLDER}/.gitattributes`, template('gitattributes')],
  [HOOKS[0], template('commit-msg')],
  [HOOKS[1], template('pre-commit')],
]);

/**
 * A file's text on disk.
 *
 * @param {string} root - The repository's root.
 * @param {string} path - The file's path from the root.
 * @returns {string | undefined} The text, or nothing when there is no such file.
 */
export const textOf = (root, path) => {
  try {
    return readFileSync(join(root, path), 'utf8');
  } catch (error) {
    if (error.code === 'ENOENT') {
      return undefined;
    }

    throw error;
  }
};

/**
 * Whether a file is there as this version writes it, line endings aside.
 *
 * @param {string} root - The repository's root.
 * @param {string} path - The path of a written file.
 * @returns {boolean} Whether it is.
 */
export const isCurrent = (root, path) => {
  return unify(textOf(root, path) ?? '') === WRITTEN_FILES.get(path);
};

/**
 * Whether a file of this path is there that the package did not write, in this version or another.
 *
 * @param {string} root - The repository's root.
 * @param {string} path - The path of a written file.
 * @returns {boolean} Whether its first lines lack the package's mark.
 */
export const isForeign = (root, path) => {
  const text = textOf(root, path);

  return text !== undefined && !text.split('\n', 3).join('\n').includes(MARK);
};
```

```js path=lib/old-setup.mjs
import { parse } from 'jsonc-parser';
import { existsSync } from 'node:fs';
import { join } from 'node:path';

import { cspell } from '#lib/cspell-lib.mjs';
import { WRITTEN_FILES } from '#lib/written-files.mjs';

/** The files commitlint finds a config in by itself; it does not export the list. A test holds it to commitlint's. */
const COMMITLINT_FILES = [
  ...['', '.json', '.yaml', '.yml', '.js', '.cjs', '.mjs', '.ts', '.cts', '.mts'].map((end) => {
    return `.commitlintrc${end}`;
  }),
  ...['.js', '.cjs', '.mjs', '.ts', '.cts', '.mts'].map((end) => {
    return `commitlint.config${end}`;
  }),
];

/** Every file cspell or commitlint finds a config in by itself, but for the one the package writes. */
export const CONFIG_FILES = [...cspell.defaultConfigFilenames, ...COMMITLINT_FILES].filter((name) => {
  return name !== 'package.json' && !WRITTEN_FILES.has(name);
});

/**
 * What a repository has that cspell or commitlint would read in place of the package's settings.
 *
 * @param {string} root - The repository's root.
 * @param {string} manifest - The text of its `package.json`.
 * @returns {string[]} Each one, named.
 */
export const otherConfigs = (root, manifest) => {
  const keys = ['cspell', 'commitlint'].filter((key) => {
    return parse(manifest)?.[key] !== undefined;
  });

  return [
    ...CONFIG_FILES.filter((name) => {
      return existsSync(join(root, name));
    }),
    ...keys.map((key) => {
      return `"${key}" in package.json`;
    }),
  ];
};
```

```yaml path=templates/ci-steps.yml
- uses: actions/checkout@v7
  with:
    fetch-depth: 0
    persist-credentials: false
- uses: actions/setup-node@v7
  with:
    node-version: 22
- run: npm ci --ignore-scripts
- run: npx --no-install dabay6-commit-config check
```

```sh path=templates/commit-msg
#!/bin/sh
# Written by @dabay6/commit-config, which replaces any change made here. Settings go in commit-config.jsonc.
check=node_modules/@dabay6/commit-config/bin/dabay6-commit-config.mjs

if ! command -v node >/dev/null 2>&1; then
  echo "Node is needed to check this commit: install Node, then commit again." >&2
  exit 1
fi

if [ ! -f "$check" ]; then
  echo "@dabay6/commit-config is not installed in this checkout: run \`npm ci\` in its root, then commit again." >&2
  exit 1
fi

exec node "$check" message "$1"
```

```js path=templates/cspell-config.mjs
// Written by @dabay6/commit-config, which replaces any change made here. Settings go in commit-config.jsonc.
import { cspellConfig } from '@dabay6/commit-config/cspell';

export default await cspellConfig(import.meta.dirname);
```

```text path=templates/gitattributes
# Written by @dabay6/commit-config, which replaces any change made here. Settings go in commit-config.jsonc.
commit-msg text eol=lf
pre-commit text eol=lf
```

```sh path=templates/pre-commit
#!/bin/sh
# Written by @dabay6/commit-config, which replaces any change made here. Settings go in commit-config.jsonc.
check=node_modules/@dabay6/commit-config/bin/dabay6-commit-config.mjs

if ! command -v node >/dev/null 2>&1; then
  echo "Node is needed to check this commit: install Node, then commit again." >&2
  exit 1
fi

if [ ! -f "$check" ]; then
  echo "@dabay6/commit-config is not installed in this checkout: run \`npm ci\` in its root, then commit again." >&2
  exit 1
fi

exec node "$check" staged
```

```js path=scripts/link-self.mjs
import { existsSync, mkdirSync, symlinkSync } from 'node:fs';
import { join } from 'node:path';

/** The repository's root, which is the package. */
const ROOT = join(import.meta.dirname, '..');

/** Where a repository that installs the package has it, and where the hooks look for it. */
const INSTALLED = join(ROOT, 'node_modules', '@dabay6', 'commit-config');

/** Whether npm runs this to pack or publish the package, which needs no link. */
const PACKING = process.env.npm_command === 'pack' || process.env.npm_command === 'publish';

if (!PACKING && !existsSync(INSTALLED)) {
  mkdirSync(join(INSTALLED, '..'), { recursive: true });
  // On Windows only a junction can be made without special rights; elsewhere its type is not looked at.
  symlinkSync(ROOT, INSTALLED, 'junction');
}
```

```text edit delete path=bin/dabay6-commit-check.mjs
```

```json path=package.json
{
  "name": "@dabay6/commit-config",
  "version": "1.2.3",
  "description": "Shared commit message and spelling checks for dabay6 repositories: Conventional Commits rules, American spelling, git hooks and a CI check, set up by one command.",
  "keywords": [
    "commitlint",
    "commitlint-config",
    "conventional-commits",
    "cspell",
    "spelling",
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
    "./cspell": "./cspell.mjs",
    "./package.json": "./package.json"
  },
  "imports": {
    "#lib/*": "./lib/*",
    "#root/*": "./*"
  },
  "bin": {
    "dabay6-commit-config": "bin/dabay6-commit-config.mjs"
  },
  "files": [
    "bin",
    "lib",
    "templates",
    "cspell.mjs",
    "index.mjs",
    "plugin.mjs",
    "spell.mjs",
    "cspell-base.json",
    "cspell-commit.json",
    "settings.schema.json"
  ],
  "scripts": {
    "lint": "biome check . && eslint .",
    "prepare": "node scripts/link-self.mjs && node bin/dabay6-commit-config.mjs hooks",
    "test": "node --test"
  },
  "dependencies": {
    "@commitlint/cli": "21.3.0",
    "@commitlint/config-conventional": "21.3.0",
    "@commitlint/format": "21.3.0",
    "ajv": "8.21.0",
    "cspell": "10.7.0",
    "cspell-lib": "10.7.0",
    "jsonc-parser": "3.3.1"
  },
  "devDependencies": {
    "@biomejs/biome": "2.6.11",
    "@dabay6/biome-config": "1.4.0",
    "@dabay6/eslint-config": "9.7.0",
    "eslint": "10.17.0"
  }
}
```

```json edit path=package-lock.json
<<<<<<< find
        "@commitlint/config-conventional": "21.3.0",
        "@commitlint/rules": "21.3.0",
        "ajv": "8.21.0",
=======
        "@commitlint/cli": "21.3.0",
        "@commitlint/config-conventional": "21.3.0",
        "@commitlint/format": "21.3.0",
        "ajv": "8.21.0",
        "cspell": "10.7.0",
>>>>>>> replace
<<<<<<< find
        "dabay6-commit-check": "bin/dabay6-commit-check.mjs"
=======
        "dabay6-commit-config": "bin/dabay6-commit-config.mjs"
>>>>>>> replace
<<<<<<< find
        "@commitlint/cli": "21.3.0",
        "@dabay6/biome-config": "1.4.0",
        "@dabay6/eslint-config": "9.7.0",
        "cspell": "10.7.0",
        "eslint": "10.17.0",
        "husky": "9.1.7"
=======
        "@dabay6/biome-config": "1.4.0",
        "@dabay6/eslint-config": "9.7.0",
        "eslint": "10.17.0"
>>>>>>> replace
<<<<<<< find
      },
      "peerDependencies": {
        "@commitlint/cli": ">=21.2.0 <22"
=======
>>>>>>> replace
<<<<<<< find
      "integrity": "sha512-ftjFDL2cqMzvvK/x59SijatQjZM4E3T3bPdE7SyLerjEKvoVwQ6KZHGNqadPM75GWCIWNf6oH5HhF+0zP1bVIA==",
      "dev": true,
=======
      "integrity": "sha512-ftjFDL2cqMzvvK/x59SijatQjZM4E3T3bPdE7SyLerjEKvoVwQ6KZHGNqadPM75GWCIWNf6oH5HhF+0zP1bVIA==",
>>>>>>> replace
<<<<<<< find
      "integrity": "sha512-k1kpe/n+l8pQW3pgxjRZQbnesfk1DSQpVV7pQ98VEe0EtK4LD79cFg576z6epzA/5WsKv5Gm866TD2tkH2+kvA==",
      "dev": true,
=======
      "integrity": "sha512-k1kpe/n+l8pQW3pgxjRZQbnesfk1DSQpVV7pQ98VEe0EtK4LD79cFg576z6epzA/5WsKv5Gm866TD2tkH2+kvA==",
>>>>>>> replace
<<<<<<< find
      "integrity": "sha512-64hJOwbVJJHG22QtHtJyyvksh9cvNN8fS6LhazEayjaR0vY20uug9RL5wMqyA7FV5sqfXC5PunyPMsxHqATRPA==",
      "dev": true,
=======
      "integrity": "sha512-64hJOwbVJJHG22QtHtJyyvksh9cvNN8fS6LhazEayjaR0vY20uug9RL5wMqyA7FV5sqfXC5PunyPMsxHqATRPA==",
>>>>>>> replace
<<<<<<< find
      "integrity": "sha512-7xpkUIhTOrkZAZ89Qdflb3FuZNFe1wFLF17qqxCUJUtw6X6jLZk1ziIj+fzAeW64KaMW/T5MHHa/KaQCoCghqw==",
      "dev": true,
=======
      "integrity": "sha512-7xpkUIhTOrkZAZ89Qdflb3FuZNFe1wFLF17qqxCUJUtw6X6jLZk1ziIj+fzAeW64KaMW/T5MHHa/KaQCoCghqw==",
>>>>>>> replace
<<<<<<< find
      "integrity": "sha512-RifH+FmImozKBE6mozhF4K3r2RRKP7SMi/Q/zLCmExtp5e05lhHOUYqGBlFBAGNHaZxU/WYw1XuugYK9jQzqnA==",
      "dev": true,
=======
      "integrity": "sha512-RifH+FmImozKBE6mozhF4K3r2RRKP7SMi/Q/zLCmExtp5e05lhHOUYqGBlFBAGNHaZxU/WYw1XuugYK9jQzqnA==",
>>>>>>> replace
<<<<<<< find
      "integrity": "sha512-iY/pqG9e+cgJoxN02oai+2iDzmCODrSOVn/C/ggDiEtUBRu+8jU+tvRz3ola+w7RNIPp9JPJNInQAkX77r9MiQ==",
      "dev": true,
=======
      "integrity": "sha512-iY/pqG9e+cgJoxN02oai+2iDzmCODrSOVn/C/ggDiEtUBRu+8jU+tvRz3ola+w7RNIPp9JPJNInQAkX77r9MiQ==",
>>>>>>> replace
<<<<<<< find
      "integrity": "sha512-YF13lm57pxSN++LklBZmrAMOPAJSm/jNm3ictyRoFw2Zro7d9cMRttQ4pLKPE+UVHzbUCq+hVrZKtH9hGKG9gw==",
      "dev": true,
=======
      "integrity": "sha512-YF13lm57pxSN++LklBZmrAMOPAJSm/jNm3ictyRoFw2Zro7d9cMRttQ4pLKPE+UVHzbUCq+hVrZKtH9hGKG9gw==",
>>>>>>> replace
<<<<<<< find
      "integrity": "sha512-SyuGd4clg7My/Z6+OKDIh9vYlwTjTGlePKkDp92pU28EE80WVnzShZCmjD00mMGMWkFB+LdzNFm+eX31+CPHaw==",
      "dev": true,
=======
      "integrity": "sha512-SyuGd4clg7My/Z6+OKDIh9vYlwTjTGlePKkDp92pU28EE80WVnzShZCmjD00mMGMWkFB+LdzNFm+eX31+CPHaw==",
>>>>>>> replace
<<<<<<< find
      "integrity": "sha512-1TBooVkFOEvvyf9cxpNTC9iBxtc6lPjzRjVVyaGywLjaRIdlUgeEZwxaSFCKGl2Vu35uAnO4eoeaCkfF8QXjpg==",
      "dev": true,
=======
      "integrity": "sha512-1TBooVkFOEvvyf9cxpNTC9iBxtc6lPjzRjVVyaGywLjaRIdlUgeEZwxaSFCKGl2Vu35uAnO4eoeaCkfF8QXjpg==",
>>>>>>> replace
<<<<<<< find
      "integrity": "sha512-y1gy51vLPxfpagSDZfHqOfkpbHZBFKYk6PIe2uN7Qc+rxOpTAp1NstQSjbJ8DxiMkfeMtlCMuGC1QOf+HGVdEQ==",
      "dev": true,
=======
      "integrity": "sha512-y1gy51vLPxfpagSDZfHqOfkpbHZBFKYk6PIe2uN7Qc+rxOpTAp1NstQSjbJ8DxiMkfeMtlCMuGC1QOf+HGVdEQ==",
>>>>>>> replace
<<<<<<< find
      "integrity": "sha512-lEmt2O8RQ9ywSmAI+HW/VbOXBmz+0KuVFhr38eqcr/bWRySTUu7kE6w/K370KPDlTHlv4XMYSaRp/n5WXt9soQ==",
      "dev": true,
=======
      "integrity": "sha512-lEmt2O8RQ9ywSmAI+HW/VbOXBmz+0KuVFhr38eqcr/bWRySTUu7kE6w/K370KPDlTHlv4XMYSaRp/n5WXt9soQ==",
>>>>>>> replace
<<<<<<< find
      "integrity": "sha512-YTRgtoB/0fLGK5lL1zN8RKe9PsKoh79qCnXUjocKhlbkLR16vwYLtkdWUFhj+UA4vQPEmJI4U1nJJHwlijUxIg==",
      "dev": true,
=======
      "integrity": "sha512-YTRgtoB/0fLGK5lL1zN8RKe9PsKoh79qCnXUjocKhlbkLR16vwYLtkdWUFhj+UA4vQPEmJI4U1nJJHwlijUxIg==",
>>>>>>> replace
<<<<<<< find
      "integrity": "sha512-Y5gmQ+KxzqCrBFJfLvFEPvvwD3LDiNZoTT2yeFBm96M8qhmqSzQc5DvX3rheAaAMjyIvMXOCLS/mWfdpONsjyQ==",
      "dev": true,
=======
      "integrity": "sha512-Y5gmQ+KxzqCrBFJfLvFEPvvwD3LDiNZoTT2yeFBm96M8qhmqSzQc5DvX3rheAaAMjyIvMXOCLS/mWfdpONsjyQ==",
>>>>>>> replace
<<<<<<< find
      "integrity": "sha512-sD/E0vzpkoDz/dqM1Hhv0ihC4KBw6RXjefeO8SG1XrX+wGkMxe1pKeedkKDPCtr2JjuhbuS9aJNgOvnT8hbeBw==",
      "dev": true,
=======
      "integrity": "sha512-sD/E0vzpkoDz/dqM1Hhv0ihC4KBw6RXjefeO8SG1XrX+wGkMxe1pKeedkKDPCtr2JjuhbuS9aJNgOvnT8hbeBw==",
>>>>>>> replace
<<<<<<< find
      "integrity": "sha512-37NaaMRDKgRK8C9AQkeULW7grKeOJaaminPfp76JNRygqqHtGXu6AWC2BismIkesBS3MudjSIT+/DTl8M3Bg5w==",
      "dev": true,
=======
      "integrity": "sha512-37NaaMRDKgRK8C9AQkeULW7grKeOJaaminPfp76JNRygqqHtGXu6AWC2BismIkesBS3MudjSIT+/DTl8M3Bg5w==",
>>>>>>> replace
<<<<<<< find
      "integrity": "sha512-cEuwn8r4NbEtkmC9uJlvXWn0sXw2dereWYdybD8z3sHt9npVvR/07tnwgZWBY/tnL1TN892tPqObd2FLdBe7OQ==",
      "dev": true,
=======
      "integrity": "sha512-cEuwn8r4NbEtkmC9uJlvXWn0sXw2dereWYdybD8z3sHt9npVvR/07tnwgZWBY/tnL1TN892tPqObd2FLdBe7OQ==",
>>>>>>> replace
<<<<<<< find
      "integrity": "sha512-dvNoRKLijXnD0XoJAz94pbNuB5GQgDr55UhpSPhffDkTT0Cmcqh9jSCOtwfT2d4H6MI9E7c4SgtMuJXZ6F3c6A==",
      "dev": true,
=======
      "integrity": "sha512-dvNoRKLijXnD0XoJAz94pbNuB5GQgDr55UhpSPhffDkTT0Cmcqh9jSCOtwfT2d4H6MI9E7c4SgtMuJXZ6F3c6A==",
>>>>>>> replace
<<<<<<< find
      "integrity": "sha512-ZXfg7MT3AT9ZOq/hgzbqNc01zVPG+PFkr+kbB2OHlMcNrtvK10ZPkNgy38MqTErjNeajh4VG1sSSv5zIyjOXxg==",
      "dev": true,
=======
      "integrity": "sha512-ZXfg7MT3AT9ZOq/hgzbqNc01zVPG+PFkr+kbB2OHlMcNrtvK10ZPkNgy38MqTErjNeajh4VG1sSSv5zIyjOXxg==",
>>>>>>> replace
<<<<<<< find
      "integrity": "sha512-XZ5apbzreCbXSKwPjJstu8R0zOi247w3XYwWxtwBXgpZrCyc1Ka7p9/xY0A9/diMewmHbEKz+FIraWaEWjlN5g==",
      "dev": true,
=======
      "integrity": "sha512-XZ5apbzreCbXSKwPjJstu8R0zOi247w3XYwWxtwBXgpZrCyc1Ka7p9/xY0A9/diMewmHbEKz+FIraWaEWjlN5g==",
>>>>>>> replace
<<<<<<< find
      "integrity": "sha512-8+9WqebbFzpX9OR+Wa6O29asIogeRMzcGtAINdpMHHyAg10f05aSFVBbcEqGf/PXw1EjAZ+q2/bEBg3DvurK3Q==",
      "dev": true,
=======
      "integrity": "sha512-8+9WqebbFzpX9OR+Wa6O29asIogeRMzcGtAINdpMHHyAg10f05aSFVBbcEqGf/PXw1EjAZ+q2/bEBg3DvurK3Q==",
>>>>>>> replace
<<<<<<< find
      "integrity": "sha512-P8BjAsXvZS+VIDUI11hHCQEv74YT67YUi5JJFNWIqL235sBmjX4+qx9Muvls5ivyNENctx46xQLQ3aTuE7ssaQ==",
      "dev": true,
=======
      "integrity": "sha512-P8BjAsXvZS+VIDUI11hHCQEv74YT67YUi5JJFNWIqL235sBmjX4+qx9Muvls5ivyNENctx46xQLQ3aTuE7ssaQ==",
>>>>>>> replace
<<<<<<< find
      "integrity": "sha512-/Ce6KNm3vIbWdMlNna6RVIZ/ICQxnJxCicet5LBKK9ZffBkqzDw0xh9EiKSljdRtiIQ1S1z4YgcscUUGzNCWrA==",
      "dev": true,
=======
      "integrity": "sha512-/Ce6KNm3vIbWdMlNna6RVIZ/ICQxnJxCicet5LBKK9ZffBkqzDw0xh9EiKSljdRtiIQ1S1z4YgcscUUGzNCWrA==",
>>>>>>> replace
<<<<<<< find
      "integrity": "sha512-KDt7oQ+LRF2VLFsTAZd76ZNCKQa8LuW7SZkNJMkriMzvlSNj6dI+S+f41mfK9oTtil49seHVyabtt1753sFL2w==",
      "dev": true,
=======
      "integrity": "sha512-KDt7oQ+LRF2VLFsTAZd76ZNCKQa8LuW7SZkNJMkriMzvlSNj6dI+S+f41mfK9oTtil49seHVyabtt1753sFL2w==",
>>>>>>> replace
<<<<<<< find
      "integrity": "sha512-7NzBL0rN6fMUW+f7A6Io4h40qQlG+xGmtMxfbnH/K7TAtt8JQWVQK+6g0UXKMeVJoyV5EkkNsErQ8pVD3bLHbA==",
      "dev": true,
=======
      "integrity": "sha512-7NzBL0rN6fMUW+f7A6Io4h40qQlG+xGmtMxfbnH/K7TAtt8JQWVQK+6g0UXKMeVJoyV5EkkNsErQ8pVD3bLHbA==",
>>>>>>> replace
<<<<<<< find
      "integrity": "sha512-k7ndgKhwoQveBL+/1tqGJYNz097I7WOvwbmmU2AR5+magtbjPWQTS1C5vzGkBC8Ym8UWRzfKUzUUqFLypY4Q+w==",
      "dev": true,
=======
      "integrity": "sha512-k7ndgKhwoQveBL+/1tqGJYNz097I7WOvwbmmU2AR5+magtbjPWQTS1C5vzGkBC8Ym8UWRzfKUzUUqFLypY4Q+w==",
>>>>>>> replace
<<<<<<< find
    "node_modules/cliui/node_modules/string-width": {
      "version": "7.2.0",
      "resolved": "https://registry.npmjs.org/string-width/-/string-width-7.2.0.tgz",
      "integrity": "sha512-tsaTIkKW9b4N+AEj+SVA+WhJzV7/zMhcSu78mLKWSk7cXMOSHsBKFWUs0fWwq8QyK3MgJBQRX6Gbi4kYbdvGkQ==",
      "dev": true,
      "license": "MIT",
      "dependencies": {
        "emoji-regex": "^10.3.0",
=======
    "node_modules/cliui/node_modules/string-width": {
      "version": "7.2.0",
      "resolved": "https://registry.npmjs.org/string-width/-/string-width-7.2.0.tgz",
      "integrity": "sha512-tsaTIkKW9b4N+AEj+SVA+WhJzV7/zMhcSu78mLKWSk7cXMOSHsBKFWUs0fWwq8QyK3MgJBQRX6Gbi4kYbdvGkQ==",
      "license": "MIT",
      "dependencies": {
        "emoji-regex": "^10.3.0",
>>>>>>> replace
<<<<<<< find
      "integrity": "sha512-cgnQ88TRrWcC7pVq46RzJVRMktu3W2RcbnoidnfBsl1bmDCBwJS/udcIZpKoCrbAYYaCqsz1yZCVIgbIaU3ddQ==",
      "dev": true,
=======
      "integrity": "sha512-cgnQ88TRrWcC7pVq46RzJVRMktu3W2RcbnoidnfBsl1bmDCBwJS/udcIZpKoCrbAYYaCqsz1yZCVIgbIaU3ddQ==",
>>>>>>> replace
<<<<<<< find
      "integrity": "sha512-sV9p9DTo6dC5dnzNaJfdGr+bn6FhIh2DDQJo5gEV8kgSnPNcKERrQj3hmx5lru37bANn3twXT+6qlAF9mUQ49Q==",
      "dev": true,
=======
      "integrity": "sha512-sV9p9DTo6dC5dnzNaJfdGr+bn6FhIh2DDQJo5gEV8kgSnPNcKERrQj3hmx5lru37bANn3twXT+6qlAF9mUQ49Q==",
>>>>>>> replace
<<<<<<< find
      "integrity": "sha512-gtTZxTDau1wL7Y7zifc2dd8jHSK/k6BTx/2Xp/BpdlAdnlYWFVt7qhJqgwi7637yRwRQ3qL4ZidbB4I8tA5VOg==",
      "dev": true,
=======
      "integrity": "sha512-gtTZxTDau1wL7Y7zifc2dd8jHSK/k6BTx/2Xp/BpdlAdnlYWFVt7qhJqgwi7637yRwRQ3qL4ZidbB4I8tA5VOg==",
>>>>>>> replace
<<<<<<< find
      "integrity": "sha512-+h1lkLKhZMTYjog1VEpJNG7NZJWcuc2DDk/qsqSTRRCOXiLjeQ1d1/udrUGhqMxUgAlwKNZ0cf2uqan5GLuS2A==",
      "dev": true,
=======
      "integrity": "sha512-+h1lkLKhZMTYjog1VEpJNG7NZJWcuc2DDk/qsqSTRRCOXiLjeQ1d1/udrUGhqMxUgAlwKNZ0cf2uqan5GLuS2A==",
>>>>>>> replace
<<<<<<< find
      "integrity": "sha512-TR3KfrTZTYLPB6jUjfx6MF9WcWrHL9su5TObK4ZkYgBdWKPOFoSoQIdEuTuR82pmtxH2spWG9h6etwfr1pLBqQ==",
      "dev": true,
=======
      "integrity": "sha512-TR3KfrTZTYLPB6jUjfx6MF9WcWrHL9su5TObK4ZkYgBdWKPOFoSoQIdEuTuR82pmtxH2spWG9h6etwfr1pLBqQ==",
>>>>>>> replace
<<<<<<< find
      "integrity": "sha512-pb/MYmXstAkysRFx8piNI1tGFNQIFA3vkE3Gq4EuA1dF6gHp/+vgZqsCGJapvy8N3Q+4o7FwvquPJcnZ7RYy4g==",
      "dev": true,
=======
      "integrity": "sha512-pb/MYmXstAkysRFx8piNI1tGFNQIFA3vkE3Gq4EuA1dF6gHp/+vgZqsCGJapvy8N3Q+4o7FwvquPJcnZ7RYy4g==",
>>>>>>> replace
<<<<<<< find
      "integrity": "sha512-FsWEEjv/96sm/s+B7rNyfpn75JR7Aj/T1NHmItKWh6+Tsw9WqWHfAAAT7wU3i7EoBFQnXU/3oQScdgen4maufg==",
      "dev": true,
=======
      "integrity": "sha512-FsWEEjv/96sm/s+B7rNyfpn75JR7Aj/T1NHmItKWh6+Tsw9WqWHfAAAT7wU3i7EoBFQnXU/3oQScdgen4maufg==",
>>>>>>> replace
<<<<<<< find
      "integrity": "sha512-J8BPtXesJH9rgdHbSVidmUi/D8QpXDGrX78dEJv504wuFWwYexu7tPaNKP2q2lhe0YNcN+3pkATLcIgbMQdLAw==",
      "dev": true,
=======
      "integrity": "sha512-J8BPtXesJH9rgdHbSVidmUi/D8QpXDGrX78dEJv504wuFWwYexu7tPaNKP2q2lhe0YNcN+3pkATLcIgbMQdLAw==",
>>>>>>> replace
<<<<<<< find
      "integrity": "sha512-toUI84YS5YmxW219erniWD0CIVOo46xGKColeNQRgOzDorgBi1v4D71/OFzgD9GO2UGKIv1C3Sp8DAn0+j5w7A==",
      "dev": true,
=======
      "integrity": "sha512-toUI84YS5YmxW219erniWD0CIVOo46xGKColeNQRgOzDorgBi1v4D71/OFzgD9GO2UGKIv1C3Sp8DAn0+j5w7A==",
>>>>>>> replace
<<<<<<< find
      "integrity": "sha512-sqQamAnR14VgCr1A618A3sGrygcpK+HEbenA/HiEAkkUwcZIIB/tgWqHFxWgOyDh4nB4JCRimh79dR5Ywc9MDQ==",
      "dev": true,
=======
      "integrity": "sha512-sqQamAnR14VgCr1A618A3sGrygcpK+HEbenA/HiEAkkUwcZIIB/tgWqHFxWgOyDh4nB4JCRimh79dR5Ywc9MDQ==",
>>>>>>> replace
<<<<<<< find
      "integrity": "sha512-WUj2qlxaQtO4g6Pq5c29GTcWGDyd8itL8zTlipgECz3JesAiiOKotd8JU6otB3PACgG6xkJUyVhboMS+bje/jA==",
      "dev": true,
=======
      "integrity": "sha512-WUj2qlxaQtO4g6Pq5c29GTcWGDyd8itL8zTlipgECz3JesAiiOKotd8JU6otB3PACgG6xkJUyVhboMS+bje/jA==",
>>>>>>> replace
<<<<<<< find
      "integrity": "sha512-tIbYtZbucOs0BRGqPJkshJUYdL+SDH7dVM8gjy+ERp3WAUjLEFJE+02kanyHtwjWOnwrKYBiwAmM0p4kLJAnXg==",
      "dev": true,
=======
      "integrity": "sha512-tIbYtZbucOs0BRGqPJkshJUYdL+SDH7dVM8gjy+ERp3WAUjLEFJE+02kanyHtwjWOnwrKYBiwAmM0p4kLJAnXg==",
>>>>>>> replace
<<<<<<< find
      "integrity": "sha512-y+dSAAo8rcx1/R6Z3XbZkNN2bou7nx+EhemVqSpklBZdLCxJbtCG4WnuGXrDanpFht8umbN0+4BLlf8wtDoLhg==",
      "dev": true,
=======
      "integrity": "sha512-y+dSAAo8rcx1/R6Z3XbZkNN2bou7nx+EhemVqSpklBZdLCxJbtCG4WnuGXrDanpFht8umbN0+4BLlf8wtDoLhg==",
>>>>>>> replace
<<<<<<< find
      "integrity": "sha512-DyFP3BM/3YHTQOCUL/w0OZHR0lpKeGrxotcHWcqNEdnltqFwXVfhEBQ94eIo34AfQpo0rGki4cyIiftY06h2Fg==",
      "dev": true,
=======
      "integrity": "sha512-DyFP3BM/3YHTQOCUL/w0OZHR0lpKeGrxotcHWcqNEdnltqFwXVfhEBQ94eIo34AfQpo0rGki4cyIiftY06h2Fg==",
>>>>>>> replace
<<<<<<< find
      "integrity": "sha512-XjH1AECxf0giL2V1aU8vKyRR2ppRUb5c0EvT7zuJTokQ74bNo52zOtghqdWIqrhUD79fo3x0WfKZdOqxF6LG1Q==",
      "dev": true,
=======
      "integrity": "sha512-XjH1AECxf0giL2V1aU8vKyRR2ppRUb5c0EvT7zuJTokQ74bNo52zOtghqdWIqrhUD79fo3x0WfKZdOqxF6LG1Q==",
>>>>>>> replace
<<<<<<< find
    "node_modules/husky": {
      "version": "9.1.7",
      "resolved": "https://registry.npmjs.org/husky/-/husky-9.1.7.tgz",
      "integrity": "sha512-5gs5ytaNjBrh5Ow3zrvdUUY+0VxIuWVL4i9irt6friV+BqdCfmV11CQTWMiBYWHbXhco+J1kHfTOUkePhCDvMA==",
      "dev": true,
      "license": "MIT",
      "bin": {
        "husky": "bin.js"
      },
      "engines": {
        "node": ">=18"
      },
      "funding": {
        "url": "https://github.com/sponsors/typicode"
      }
    },
=======
>>>>>>> replace
<<<<<<< find
      "integrity": "sha512-zz06S8t0ozoDXMG+ube26zeCTNXcKIPJZJi8hBrF4idCLms4CG9QtK7qBl1boi5ODzFpjswb5JPmHCbMpjaYzg==",
      "dev": true,
=======
      "integrity": "sha512-zz06S8t0ozoDXMG+ube26zeCTNXcKIPJZJi8hBrF4idCLms4CG9QtK7qBl1boi5ODzFpjswb5JPmHCbMpjaYzg==",
>>>>>>> replace
<<<<<<< find
      "integrity": "sha512-+Pgi+vMuUNkJyExiMBt5IlFoMyKnr5zhJ4Uspz58WOhBF5QoIZkFyNHIbBAtHwzVAgk5RtndVNsDRN61/mmDqg==",
      "dev": true,
=======
      "integrity": "sha512-+Pgi+vMuUNkJyExiMBt5IlFoMyKnr5zhJ4Uspz58WOhBF5QoIZkFyNHIbBAtHwzVAgk5RtndVNsDRN61/mmDqg==",
>>>>>>> replace
<<<<<<< find
      "integrity": "sha512-AC/7JofJvZGrrneWNaEnJeOLUx+JlGt7tNa0wZiRPT4MY1wmfKjt2+6O2p2uz2+skll8OZZmJMNqeke7kKbNgQ==",
      "dev": true,
=======
      "integrity": "sha512-AC/7JofJvZGrrneWNaEnJeOLUx+JlGt7tNa0wZiRPT4MY1wmfKjt2+6O2p2uz2+skll8OZZmJMNqeke7kKbNgQ==",
>>>>>>> replace
<<<<<<< find
      "integrity": "sha512-RdJUflcE3cUzKiMqQgsCu06FPu9UdIJO0beYbPhHN4k6apgJtifcoCtT9bcxOpYBtpD2kCM6Sbzg4CausW/PKQ==",
      "dev": true,
=======
      "integrity": "sha512-RdJUflcE3cUzKiMqQgsCu06FPu9UdIJO0beYbPhHN4k6apgJtifcoCtT9bcxOpYBtpD2kCM6Sbzg4CausW/PKQ==",
>>>>>>> replace
<<<<<<< find
      "integrity": "sha512-Ba8qCsNXxvfnGJyExbqwstn5IFwq8XC2HkzWmJasttDy0B+wDPhZ6CfwcSpSUcgjChic8VBPQG0yumFhofT0rQ==",
      "dev": true,
=======
      "integrity": "sha512-Ba8qCsNXxvfnGJyExbqwstn5IFwq8XC2HkzWmJasttDy0B+wDPhZ6CfwcSpSUcgjChic8VBPQG0yumFhofT0rQ==",
>>>>>>> replace
<<<<<<< find
      "integrity": "sha512-xyFwyhro/JEof6Ghe2iz2NcXoj2sloNsWr/XsERDK/oiPCfaNhl5ONfp+jQdAZRQQ0IJWNzH9zIZF7li91kh2w==",
      "dev": true,
=======
      "integrity": "sha512-xyFwyhro/JEof6Ghe2iz2NcXoj2sloNsWr/XsERDK/oiPCfaNhl5ONfp+jQdAZRQQ0IJWNzH9zIZF7li91kh2w==",
>>>>>>> replace
<<<<<<< find
      "integrity": "sha512-7ylylesZQ/PV29jhEDl3Ufjo6ZX7gCqJr5F7PKrqc93v7fzSymt1BpwEU8nAUXs8qzzvqhbjhK5QZg6Mt/HkBg==",
      "dev": true,
=======
      "integrity": "sha512-7ylylesZQ/PV29jhEDl3Ufjo6ZX7gCqJr5F7PKrqc93v7fzSymt1BpwEU8nAUXs8qzzvqhbjhK5QZg6Mt/HkBg==",
>>>>>>> replace
<<<<<<< find
      "integrity": "sha512-GQ2EWRpQV8/o+Aw8YqtfZZPfNRWZYkbidE9k5rpl/hC3vtHHBfGm2Ifi6qWV+coDGkrUKZAxE3Lot5kcsRlh+g==",
      "dev": true,
=======
      "integrity": "sha512-GQ2EWRpQV8/o+Aw8YqtfZZPfNRWZYkbidE9k5rpl/hC3vtHHBfGm2Ifi6qWV+coDGkrUKZAxE3Lot5kcsRlh+g==",
>>>>>>> replace
<<<<<<< find
      "integrity": "sha512-ayCKvm/phCGxOkYRSCM82iDwct8/EonSEgCSxWxD7ve6jHggsFl4fZVQBPRNgQoKiuV/odhFrGzQXZwbifC8Rg==",
      "dev": true,
=======
      "integrity": "sha512-ayCKvm/phCGxOkYRSCM82iDwct8/EonSEgCSxWxD7ve6jHggsFl4fZVQBPRNgQoKiuV/odhFrGzQXZwbifC8Rg==",
>>>>>>> replace
<<<<<<< find
      "integrity": "sha512-9lpSSU4Mly3mrtruwLs1eLK6+gzbzqeBFwRNjIjE+9LuDpWdYctrQlQ3ej1Ilgi7gknpsTRnPoLP8DpCHqHIJw==",
      "dev": true,
=======
      "integrity": "sha512-9lpSSU4Mly3mrtruwLs1eLK6+gzbzqeBFwRNjIjE+9LuDpWdYctrQlQ3ej1Ilgi7gknpsTRnPoLP8DpCHqHIJw==",
>>>>>>> replace
<<<<<<< find
      "integrity": "sha512-ZbmZM0JCihQN91dWnxoipT2KOEyHqEyfRXUyjuRhW8b/xnqPDoq4gWEVApTVa9db2wN8mmoikgFBbjh71+cGeQ==",
      "dev": true,
=======
      "integrity": "sha512-ZbmZM0JCihQN91dWnxoipT2KOEyHqEyfRXUyjuRhW8b/xnqPDoq4gWEVApTVa9db2wN8mmoikgFBbjh71+cGeQ==",
>>>>>>> replace
<<<<<<< find
      "integrity": "sha512-yDPMNjp4WyfYBkHnjIRLfca1i6KMyGCtsVgoKe/z1+6vukgaENdgGBZt+ZmKPc4gavvEZ5OgHfHdrazhgNyG7w==",
      "dev": true,
=======
      "integrity": "sha512-yDPMNjp4WyfYBkHnjIRLfca1i6KMyGCtsVgoKe/z1+6vukgaENdgGBZt+ZmKPc4gavvEZ5OgHfHdrazhgNyG7w==",
>>>>>>> replace
<<<<<<< find
      "integrity": "sha512-ncVVchJeBcLMSNzA59tp8kx2Z6KYoQxMexzwWxBAA5NctPBN2iJxAlfRAgIGAnnTCevY3MPO0MA2aPE070LYfw==",
      "dev": true,
=======
      "integrity": "sha512-ncVVchJeBcLMSNzA59tp8kx2Z6KYoQxMexzwWxBAA5NctPBN2iJxAlfRAgIGAnnTCevY3MPO0MA2aPE070LYfw==",
>>>>>>> replace
<<<<<<< find
      "integrity": "sha512-wXR/dYpcqKmfWpEdZjiKJOwCNFndD0DMnrW/cYjVGttEkBfVgcLFHoNrlj47mjOVic9yyNu65alsgF4NQyTa2g==",
      "dev": true,
=======
      "integrity": "sha512-wXR/dYpcqKmfWpEdZjiKJOwCNFndD0DMnrW/cYjVGttEkBfVgcLFHoNrlj47mjOVic9yyNu65alsgF4NQyTa2g==",
>>>>>>> replace
<<<<<<< find
      "integrity": "sha512-y2TvuxSZPDyQakkFRPZHKFm+KKVqIisdg9/CZwm9ftvKXLP8NRWj38/ODjNbr43SsoXqNuAisEf1GdCxqWcdBw==",
      "dev": true,
=======
      "integrity": "sha512-y2TvuxSZPDyQakkFRPZHKFm+KKVqIisdg9/CZwm9ftvKXLP8NRWj38/ODjNbr43SsoXqNuAisEf1GdCxqWcdBw==",
      "devOptional": true,
>>>>>>> replace
<<<<<<< find
      "integrity": "sha512-u4J1hr6Y+C/hit34GwL3eIcUf3wngT8TlYUjK7tk0jxydKLAq3sYvifjdTDA6U3KCKRcQCQDGf/srjxfZF3l7g==",
      "dev": true,
=======
      "integrity": "sha512-u4J1hr6Y+C/hit34GwL3eIcUf3wngT8TlYUjK7tk0jxydKLAq3sYvifjdTDA6U3KCKRcQCQDGf/srjxfZF3l7g==",
>>>>>>> replace
<<<<<<< find
      "integrity": "sha512-42AtmgqjV+X1VpdOfyTGOYRi0/zsoLqtXQckTmqTeybT+BDIbM/Guxo7x3pE2vtpr1ok6xRqM9OpBe+Jyoqyww==",
      "dev": true,
=======
      "integrity": "sha512-42AtmgqjV+X1VpdOfyTGOYRi0/zsoLqtXQckTmqTeybT+BDIbM/Guxo7x3pE2vtpr1ok6xRqM9OpBe+Jyoqyww==",
>>>>>>> replace
<<<<<<< find
      "integrity": "sha512-4Dj6M28JB+oAH8kFkTLUo+a2jwOFkuqb3yucU0CANcRRUbxS0cP0nZYCGjcc3BNXwRIsUVmDGgzawme7zvJHvg==",
      "dev": true,
=======
      "integrity": "sha512-4Dj6M28JB+oAH8kFkTLUo+a2jwOFkuqb3yucU0CANcRRUbxS0cP0nZYCGjcc3BNXwRIsUVmDGgzawme7zvJHvg==",
>>>>>>> replace
<<<<<<< find
      "integrity": "sha512-tsaTIkKW9b4N+AEj+SVA+WhJzV7/zMhcSu78mLKWSk7cXMOSHsBKFWUs0fWwq8QyK3MgJBQRX6Gbi4kYbdvGkQ==",
      "dev": true,
=======
      "integrity": "sha512-tsaTIkKW9b4N+AEj+SVA+WhJzV7/zMhcSu78mLKWSk7cXMOSHsBKFWUs0fWwq8QyK3MgJBQRX6Gbi4kYbdvGkQ==",
>>>>>>> replace
<<<<<<< find
      "integrity": "sha512-0pfFzegeDWJHJIAmTLRP2DwHjdF5s7jo9tuztdQxAhINCdvS+3nGINqPd00AphqJR/0LhANUS6/+7SCb98YOfA==",
      "dev": true,
=======
      "integrity": "sha512-0pfFzegeDWJHJIAmTLRP2DwHjdF5s7jo9tuztdQxAhINCdvS+3nGINqPd00AphqJR/0LhANUS6/+7SCb98YOfA==",
>>>>>>> replace
<<<<<<< find
      "integrity": "sha512-0jkW1G4tKoGBS83KX29iv8yjnnfWi2mpl/llURSvX+ldzzowcb7yfhGNWtoInymcYjRSqh1n/ZfcuJZoc/fZfQ==",
      "dev": true,
=======
      "integrity": "sha512-0jkW1G4tKoGBS83KX29iv8yjnnfWi2mpl/llURSvX+ldzzowcb7yfhGNWtoInymcYjRSqh1n/ZfcuJZoc/fZfQ==",
>>>>>>> replace
<<<<<<< find
      "integrity": "sha512-gkUDz4TQOR0uDZku22nSnyeaCEpfoKlTKLGH1T5dpNU25rDX185GjC0y2xupfLAX0V+cxwjAoqREmh9XWqv5vQ==",
      "dev": true,
=======
      "integrity": "sha512-gkUDz4TQOR0uDZku22nSnyeaCEpfoKlTKLGH1T5dpNU25rDX185GjC0y2xupfLAX0V+cxwjAoqREmh9XWqv5vQ==",
>>>>>>> replace
```

- [ ] **Step 3: Install what the lockfile now holds**

Run: `npm ci --ignore-scripts`

Expected: exit 0, and no change to `package-lock.json`.

- [ ] **Step 4: Run the tests**

Run: `node --test test/setup.test.mjs test/held-lists.test.mjs`

Expected: 15 tests pass.

- [ ] **Step 5: Commit**

Message: `feat!: set a repository up with one command`, with this footer:

```text
BREAKING CHANGE: a repository now installs only this package and runs
`npx --no-install dabay6-commit-config setup`. See "Moving onto the
package" in the README.
```

Expected: the commit is made, past the hook.

### Task 4: Check messages with the package's own commitlint

**Implements:** PKG-51, PKG-52, SET-3, SPELL-53, SPELL-59, HOOK-52, CI-51

**Test:** `node --test test/rules.test.mjs test/shipped-rules.test.mjs`

`commit-config.jsonc` comes in here, and not in Task 6, because this repository's present hook runs `index.mjs`, which
now reads it: without it no further commit could be made.

**Files:**

- Create: `lib/messages.mjs`, `lib/commitlint.mjs`, `lib/formatter.mjs`, `commit-config.jsonc`
- Modify: `test/rules.test.mjs`, `test/shipped-rules.test.mjs`, `spell.mjs`, `index.mjs`

**Interfaces:**

- Consumes: `readSettings`, `hasUnstagedSettings` and `STAGED` from Task 1; `messageSettings`, `issuesIn`, `describe`
  and `adviceFor` from Task 2.
- Produces: `checkMessage(root, file)`, the `message` command; `checkMessages(root, settings, range)`, the messages part
  of `check`; `UNSTAGED`, the line both hooks end with.

- [ ] **Step 1: Write the failing tests**

```js edit path=test/rules.test.mjs
<<<<<<< find
import { readFileSync, renameSync, rmSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { after, test } from 'node:test';
import { stripVTControlCharacters } from 'node:util';

import { lint, makeConsumer, run } from './helpers.mjs';

/** A scratch consumer with the package installed from its tarball and an `extends`-only config (TEST-1, TEST-2). */
=======
import { rmSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { after, test } from 'node:test';

import { configure, cspell, lint, makeConsumer } from './helpers.mjs';

/** A scratch repository with the package installed from its tarball and set up (SELF-3). */
>>>>>>> replace
<<<<<<< find
 * @returns {string} What commitlint printed, without the colors it adds in CI.
=======
 * @returns {string} What was printed.
>>>>>>> replace
<<<<<<< find
  return stripVTControlCharacters(output);
=======
  return output;
>>>>>>> replace
<<<<<<< find
 * Whether the consumer's own cspell accepts a text in a `.txt` file, as its file spell script would check it.
=======
 * Whether cspell itself accepts a text in a `.txt` file.
>>>>>>> replace
<<<<<<< find
  const ran = run(
    process.execPath,
    [join(FOLDER, 'node_modules', 'cspell', 'bin.mjs'), '--no-progress', '--no-summary', 'words.txt'],
    FOLDER
  );
=======
  const { passed } = cspell(FOLDER, ['words.txt']);
>>>>>>> replace
<<<<<<< find
  return ran.status === 0;
=======
  return passed;
>>>>>>> replace
<<<<<<< find
test("a word in the consumer's own list passes in a message (RULE-3, SPELL-2)", () => {
=======
test("a word in the repository's own words passes in a message (SET-2)", () => {
>>>>>>> replace
<<<<<<< find
test('a listed word passes through ignoreWords, not through the word list, in messages and files (DOC-11)', () => {
  const config = join(FOLDER, 'cspell.json');
  const words = join(FOLDER, '.cspell', 'project-words.txt');
  const savedConfig = readFileSync(config, 'utf8');
  const savedWords = readFileSync(words, 'utf8');

  try {
    writeFileSync(words, `${savedWords}colour\n`);
    refused('fix: fix the colour\n', 'cspell/subject');
    assert.equal(fileSpells('fix the colour'), false);

    writeFileSync(words, savedWords);
    writeFileSync(config, JSON.stringify({ ...JSON.parse(savedConfig), ignoreWords: ['colour'] }));
=======
test('a listed word passes through britishWords, not through words, in messages and files (SET-7a, SPELL-53)', () => {
  try {
    configure(FOLDER, { words: ['colour'] });

    const output = refused('fix: fix the colour\n', 'cspell/subject');

    assert.ok(output.includes('"words" does not allow a word on the British list: colour.'), output);
    assert.equal(fileSpells('fix the colour'), false);

    configure(FOLDER, { britishWords: ['colour'] });
>>>>>>> replace
<<<<<<< find
    writeFileSync(config, savedConfig);
    writeFileSync(words, savedWords);
=======
    configure(FOLDER, { words: ['zorblax'] });
>>>>>>> replace
<<<<<<< find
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
=======
test('a refused message ends with how to fix each kind of word, beside the help link (SPELL-59, HOOK-52)', () => {
  const british = refused('fix: fix the colour\n', 'cspell/subject');

  assert.ok(british.includes('Get help: https://github.com/dabay6/commit-config#fixing-a-refused-message'), british);
  assert.ok(british.includes('Write the American spelling.'), british);
  assert.ok(!british.includes('Correct a misspelled word.'), british);
  assert.ok(refused('fix: add the qwxzt\n', 'cspell/subject').includes('Correct a misspelled word.'));
  assert.ok(!refused('add the missing check\n', 'type-empty').includes('commit-config.jsonc'));
});

test('helpUrl changes the link under a refused message (SET-2)', () => {
  try {
    configure(FOLDER, { helpUrl: 'https://example.com/help' });

    const output = refused('Add the missing check\n', 'type-empty');

    assert.ok(output.includes('Get help: https://example.com/help'), output);
  } finally {
    configure(FOLDER, { words: ['zorblax'] });
>>>>>>> replace
<<<<<<< find
test("a message is refused when the consumer's cspell config cannot be loaded (RULE-3)", () => {
  const config = join(FOLDER, 'cspell.json');
  const saved = readFileSync(config, 'utf8');

  writeFileSync(config, '{ not json');

  try {
    const output = refused('fix: add the missing check\n', 'cspell/subject');

    assert.ok(output.includes('The spell check could not load the cspell config'), output);
  } finally {
    writeFileSync(config, saved);
  }
});

test("a message is refused when the consumer's cspell config skips it (RULE-3)", () => {
  const config = join(FOLDER, 'cspell.json');
  const saved = readFileSync(config, 'utf8');

  writeFileSync(config, JSON.stringify({ ...JSON.parse(saved), ignorePaths: ['COMMIT_EDITMSG'] }));

  try {
    const output = refused('fix: add the missing check\n', 'cspell/subject');

    assert.ok(output.includes("The repository's cspell config skips the commit message"), output);
  } finally {
    writeFileSync(config, saved);
  }
});
=======
test('a skip and an exception for every file change nothing for messages (SET-3)', () => {
  try {
    configure(FOLDER, { exceptions: [{ britishWords: ['colour'], files: ['**'], words: ['qwxzt'] }], skip: ['**'] });
    refused('fix: fix the colour\n', 'cspell/subject');
    refused('fix: add the qwxzt\n', 'cspell/subject');
    passes('fix: add the missing check\n');
  } finally {
    configure(FOLDER, { words: ['zorblax'] });
  }
});
>>>>>>> replace
```

```js path=test/shipped-rules.test.mjs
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
```

Run: `node --test test/rules.test.mjs test/shipped-rules.test.mjs`

Expected: all but one test fail: the `message` command has no code yet.

- [ ] **Step 2: Write the code**

```js path=lib/messages.mjs
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';

import { commitlint } from '#lib/commitlint.mjs';
import { git } from '#lib/git.mjs';
import { hasUnstagedSettings, readSettings, SETTINGS_FILE } from '#lib/settings.mjs';

/** What a refused commit's last line says when the settings on disk are not the ones it was checked with. */
export const UNSTAGED = `${SETTINGS_FILE} has changes that are not staged, so they were not used: stage it, then commit again.`;

/**
 * The `message` command, run by the commit-msg hook: checks the message being written.
 *
 * @param {string} root - The repository's root.
 * @param {string} file - The file git wrote the message to.
 * @returns {boolean} Whether it passed.
 */
export const checkMessage = (root, file) => {
  const passed = commitlint(root, readSettings(root, true), ['--edit', resolve(file)], true);

  if (!passed && hasUnstagedSettings(root)) {
    console.error(UNSTAGED);
  }

  return passed;
};

/**
 * The range a GitHub Actions pull request event asks to check: every commit its head has and the base branch, as
 * fetched, does not.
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
 * Checks the messages of a pull request's commits, or of the range given.
 *
 * @param {string} root - The repository's root.
 * @param {Record<string, any>} settings - The repository's settings.
 * @param {{ from: string, to: string } | undefined} given - The range given by hand.
 * @returns {boolean} Whether every message passed; also when there are none to check.
 */
export const checkMessages = (root, settings, given) => {
  const range = given ?? fromEvent();

  if (range === undefined) {
    console.info(`Messages: none to check on a ${process.env.GITHUB_EVENT_NAME ?? 'local'} run.`);

    return true;
  }

  const { from, to } = range;
  const known = git(root, 'rev-parse', '--verify', '--quiet', `${from}^{commit}`) !== undefined;

  if (!(known && git(root, 'merge-base', from, to) !== undefined)) {
    console.info(
      `Messages: ${from} or its history in common with ${to} is not in this checkout: check out the whole history (fetch-depth: 0).`
    );

    return false;
  }

  console.info(`Messages to check: ${git(root, 'rev-list', '--count', `${from}..${to}`)?.trim()}.`);

  return commitlint(root, settings, ['--from', from, '--to', to, '--verbose']);
};
```

```js path=lib/commitlint.mjs
import { spawnSync } from 'node:child_process';
import { createRequire } from 'node:module';
import { dirname, join } from 'node:path';

import { STAGED } from '#lib/settings.mjs';

/** The package's own commitlint, wherever npm put it: a repository may have another version. */
const CLI = join(dirname(createRequire(import.meta.url).resolve('@commitlint/cli/package.json')), 'cli.js');

/** The package's commitlint config. */
const CONFIG = join(import.meta.dirname, '..', 'index.mjs');

/**
 * Runs the package's commitlint, with its config, on a repository's messages.
 *
 * @param {string} root - The repository's root.
 * @param {Record<string, any>} settings - The repository's settings.
 * @param {string[]} args - commitlint's arguments that say which messages.
 * @param {boolean} [staged] - Whether the settings are the staged ones.
 * @returns {boolean} Whether every message passed.
 */
export const commitlint = (root, { helpUrl }, args, staged = false) => {
  const ran = spawnSync(process.execPath, [CLI, '--config', CONFIG, '--help-url', helpUrl, ...args], {
    cwd: root,
    env: { ...process.env, [STAGED]: staged ? '1' : '' },
    stdio: 'inherit',
  });

  return ran.status === 0;
};
```

```js path=lib/formatter.mjs
import format from '@commitlint/format';

import { adviceFor } from '#lib/spelling.mjs';
import { refusedWords } from '#root/spell.mjs';

/**
 * commitlint's own output, and under it how to fix each kind of word the spell check refused.
 *
 * @param {object} report - What commitlint found.
 * @param {object} options - How it prints.
 * @returns {string} The output.
 */
const formatter = (report, options) => {
  const { refused, settings } = refusedWords();

  return [format(report, options), ...(refused.length === 0 ? [] : [...adviceFor(refused, settings), ''])].join('\n');
};

export default formatter;
```

```js path=spell.mjs
import { join } from 'node:path';
import { pathToFileURL } from 'node:url';

import { messageSettings } from '#lib/cspell-settings.mjs';
import { rootOf } from '#lib/git.mjs';
import { readSettings, STAGED } from '#lib/settings.mjs';
import { describe, issuesIn } from '#lib/spelling.mjs';

/** The parts of a message the spell check reads, as commitlint parses them. */
const PARTS = ['type', 'scope', 'subject', 'header', 'body', 'footer'];

/** The name a message is checked under, in the repository's root. */
const MESSAGE_NAME = 'COMMIT_EDITMSG';

/** The words refused so far, in every message of the run. */
const REFUSED = [];

/** The repository's settings and what cspell takes from them, read once for every rule of a run. */
let context;

/**
 * Reads the repository's settings, the first time a rule asks.
 *
 * @returns {{ config: Record<string, any>, document: object, settings: Record<string, any> }} The cspell settings, the
 * document a message is checked as, and the repository's settings.
 */
const loadContext = () => {
  if (context === undefined) {
    const root = rootOf(process.cwd()) ?? process.cwd();
    const settings = readSettings(root, process.env[STAGED] === '1');

    context = {
      config: messageSettings(settings),
      document: { languageId: 'plaintext', uri: pathToFileURL(join(root, MESSAGE_NAME)).href },
      settings,
    };
  }

  return context;
};

/**
 * The words the spell check refused in this run, for the advice under commitlint's output.
 *
 * @returns {{ refused: string[], settings: Record<string, any> }} The words, and the repository's settings.
 */
export const refusedWords = () => {
  return { refused: REFUSED, settings: loadContext().settings };
};

/**
 * The words cspell does not accept in a part of the message.
 *
 * @param {string | null | undefined} text - The part of the message.
 * @returns {Promise<string[]>} Each word cspell refused, in order, as the refusal names it.
 * @throws {Error} When the text went unchecked.
 */
const misspelled = async (text) => {
  if (!text) {
    return [];
  }

  const { config, document } = loadContext();
  const issues = await issuesIn({ ...document, text }, config);

  for (const issue of issues) {
    REFUSED.push(issue.text);
  }

  return Promise.all(
    issues.map((issue) => {
      return describe(issue, document, config);
    })
  );
};

/**
 * A rule that spell-checks one part of the message.
 *
 * @param {string} part - The part, as commitlint parses it.
 * @returns {(parsed: Record<string, string | null>) => Promise<[boolean, string?]>} The rule.
 */
const rule = (part) => {
  return async (parsed) => {
    let words;

    try {
      words = await misspelled(parsed[part]);
    } catch (error) {
      return [false, error.message];
    }

    return words.length === 0 ? [true] : [false, `Spelling error found in ${part}: ${words.join(', ')}`];
  };
};

/** The spell check's rules, `cspell/<part>`, as a commitlint plugin. */
const plugin = {
  rules: Object.fromEntries(
    PARTS.map((part) => {
      return [`cspell/${part}`, rule(part)];
    })
  ),
};

export default plugin;
```

```js edit path=index.mjs
<<<<<<< find
import builtIn from '@commitlint/rules';
=======
import { join } from 'node:path';
>>>>>>> replace
<<<<<<< find
/** The README's section on fixing a refused message, which commitlint prints under each refusal. */
const HELP = 'https://github.com/dabay6/commit-config#fixing-a-refused-message';

/**
 * The commit config: Conventional Commits with the owner's rules, spell-checked. A consumer's
 * `commitlint.config.mjs` extends it and adds nothing.
 */
const config = {
  extends: ['@commitlint/config-conventional'],
  helpUrl: HELP,
=======
/** The commit config: Conventional Commits with the owner's rules, spell-checked. */
const config = {
  extends: ['@commitlint/config-conventional'],
  formatter: join(import.meta.dirname, 'lib', 'formatter.mjs'),
>>>>>>> replace
<<<<<<< find
  // commitlint keeps one plugin object, so every rule goes in together. commitlint's own rules are among them:
  // config-conventional turns them on by name, and a repository's commitlint may be too old to hold their code.
  plugins: [{ rules: { ...builtIn, ...spell.rules, ...local.rules } }],
=======
  // commitlint keeps one plugin object, so the package's rules go in together.
  plugins: [{ rules: { ...spell.rules, ...local.rules } }],
>>>>>>> replace
```

```jsonc path=commit-config.jsonc
{
  "$schema": "./settings.schema.json",
  "words": ["commitlintrc", "EDITMSG", "gpgsign", "lockfiles", "npmjs", "Pugh", "Remel", "toplevel"],
  // The British list itself, and documents that discuss the words it refuses.
  "skip": ["cspell-base.json", "docs/plans", "docs/specs"]
}
```

- [ ] **Step 3: Run the tests**

Run: `node --test test/rules.test.mjs test/shipped-rules.test.mjs`

Expected: 22 tests pass, in about two and a half minutes.

- [ ] **Step 4: Commit**

Message: `feat: check messages with the package's own commitlint`

Expected: the commit is made, past the hook.

### Task 5: Check staged files, and everything in CI

**Implements:** SET-3, SET-4, SET-7 to SET-9, SPELL-50 to SPELL-59, SPELL-53a, HOOK-53, HOOK-55, CI-51 to CI-54, SELF-2, SELF-3

**Test:** `node --test test/hooks.test.mjs test/files.test.mjs test/check.test.mjs`

The Husky.Net test goes here, with the hooks it tested (SELF-2, owner).

**Files:**

- Create: `test/files.test.mjs`, `lib/check.mjs`, `lib/staged.mjs`
- Modify: `test/check.test.mjs`, `test/hooks.test.mjs`
- Delete: `test/husky-net.test.mjs`

**Interfaces:**

- Consumes: Tasks 1 to 4.
- Produces: `checkStaged(root)`, the `staged` command, and `check(root, range)`, the `check` command.

- [ ] **Step 1: Write the failing tests**

```js edit path=test/check.test.mjs
<<<<<<< find
import assert from 'node:assert/strict';
import { rmSync, writeFileSync } from 'node:fs';
=======
// cspell:ignore colour
import assert from 'node:assert/strict';
import { mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
>>>>>>> replace
<<<<<<< find
import { IDENTITY, makeConsumer, must, run } from './helpers.mjs';

/** A scratch consumer, whose git history the tests build. */
=======
import { command, configure, IDENTITY, LOCAL, makeConsumer, must } from './helpers.mjs';

/** A scratch repository set up as the README says, whose git history the tests build. */
>>>>>>> replace
<<<<<<< find
/** The CI check as the consumer installs it. */
const BIN = join(FOLDER, 'node_modules', '@dabay6', 'commit-config', 'bin', 'dabay6-commit-check.mjs');

/**
 * Runs git in the consumer.
=======
/**
 * Runs git in the repository.
>>>>>>> replace
<<<<<<< find
  return must('git', [...IDENTITY, ...args], FOLDER);
=======
  return must('git', [...IDENTITY, ...args], FOLDER, LOCAL);
>>>>>>> replace
<<<<<<< find
 * Runs the CI check in the consumer.
 *
 * @param {string[]} args - Its arguments.
 * @param {NodeJS.ProcessEnv} [env] - Variables over the test's own.
 * @returns {{ status: number | null, output: string }} Its exit status and output.
 */
const check = (args, env = {}) => {
  return run(process.execPath, [BIN, ...args], FOLDER, { ...process.env, ...env });
=======
 * Runs `check` in the repository.
 *
 * @param {string[]} [args] - Its arguments.
 * @param {NodeJS.ProcessEnv} [env] - Variables over a terminal's own.
 * @returns {{ status: number | null, output: string }} Its exit status and output.
 */
const check = (args = [], env = {}) => {
  return command(FOLDER, ['check', ...args], env);
};

/**
 * Asserts that `check` fails, and says a text.
 *
 * @param {string} piece - The text.
 * @param {NodeJS.ProcessEnv} [env] - Variables over a terminal's own.
 */
const failsWith = (piece, env = {}) => {
  const { output, status } = check([], env);

  assert.equal(status, 1, output);
  assert.ok(output.includes(piece), output);
};

/**
 * Changes one of the repository's files for a test, and puts everything back after it.
 *
 * @param {string} path - The file, from the root.
 * @param {(text: string) => string} change - What it becomes.
 * @param {() => void} body - The test.
 */
const changing = (path, change, body) => {
  writeFileSync(join(FOLDER, path), change(readFileSync(join(FOLDER, path), 'utf8')));

  try {
    body();
  } finally {
    git('reset', '--hard', '--quiet');
  }
>>>>>>> replace
<<<<<<< find
before(() => {
=======
before(() => {
  git('add', '--all');
>>>>>>> replace
<<<<<<< find
  git('switch', '--quiet', '--orphan', 'lonely');
=======
  git('switch', '--quiet', '--orphan', 'lonely');
  git('checkout', 'topic', '--', '.');
>>>>>>> replace
<<<<<<< find
test('--from and --to check that range in any CI, and one without the other is refused (CHECK-4)', () => {
=======
test('--from and --to check that range in any CI, and one without the other is refused (CI-51, CI-54)', () => {
>>>>>>> replace
<<<<<<< find
  assert.equal(ranged.status, 0, ranged.output);
=======
  assert.equal(ranged.status, 0, ranged.output);
  assert.ok(ranged.output.includes('Messages to check: 2.'), ranged.output);
>>>>>>> replace
<<<<<<< find
  assert.equal(half.status, 2, half.output);
});
=======
  assert.equal(half.status, 2, half.output);
});

test('the three parts always all run, whatever the ones before found (CI-51)', () => {
  commit('Add the thing without a type');

  try {
    changing(
      '.githooks/pre-commit',
      (text) => {
        return `${text}# The colour.\n`;
      },
      () => {
        const { output, status } = check([], pullRequest('main', head()));

        assert.equal(status, 1, output);
        assert.ok(output.includes('Setup problems: 1.'), output);
        assert.ok(output.includes('(use color)'), output);
        assert.ok(output.includes('[type-empty]'), output);
      }
    );
  } finally {
    git('reset', '--hard', '--quiet', 'HEAD~1');
  }
});

test('a written file that differs is named with the version and what to run, line endings aside (CI-51, CI-52)', () => {
  const { version } = JSON.parse(
    readFileSync(join(FOLDER, 'node_modules', '@dabay6', 'commit-config', 'package.json'), 'utf8')
  );

  changing(
    'cspell.config.mjs',
    (text) => {
      return `${text}\n`;
    },
    () => {
      failsWith(
        `cspell.config.mjs is not what @dabay6/commit-config ${version} writes: run "npx --no-install dabay6-commit-config setup" and commit the result.`
      );
    }
  );
  changing(
    'cspell.config.mjs',
    (text) => {
      return text.replaceAll('\n', '\r\n');
    },
    () => {
      const { output, status } = check();

      assert.equal(status, 0, output);
    }
  );
});

test('a hook that is not executable in git, and a prepare that runs no hooks, fail the check (CI-51)', () => {
  git('update-index', '--chmod=-x', '.githooks/commit-msg');

  try {
    failsWith('.githooks/commit-msg is not an executable file in git');
  } finally {
    git('reset', '--hard', '--quiet');
  }

  changing(
    'package.json',
    (text) => {
      return text.replace('dabay6-commit-config hooks', 'npm run build');
    },
    () => {
      failsWith('"prepare" in package.json does not turn the hooks on');
    }
  );
  changing(
    'package.json',
    (text) => {
      return text.replace('dabay6-commit-config hooks', 'npm run build && node bin/dabay6-commit-config.mjs hooks');
    },
    () => {
      const { output, status } = check();

      assert.equal(status, 0, output);
    }
  );
});

test('another cspell or commitlint config fails the check, in package.json too (CI-51)', () => {
  mkdirSync(join(FOLDER, '.vscode'), { recursive: true });
  writeFileSync(join(FOLDER, '.vscode', 'cspell.json'), '{}\n');
  writeFileSync(join(FOLDER, 'commitlint.config.mjs'), 'export default {};\n');

  try {
    changing(
      'package.json',
      (text) => {
        return text.replace('{', '{ "cspell": {}, "commitlint": {},');
      },
      () => {
        const { output, status } = check();

        assert.equal(status, 1, output);

        for (const name of [
          '.vscode/cspell.json',
          'commitlint.config.mjs',
          '"cspell" in package.json',
          '"commitlint" in package.json',
        ]) {
          assert.ok(output.includes(`${name} is not read by @dabay6/commit-config`), output);
        }
      }
    );
  } finally {
    rmSync(join(FOLDER, '.vscode'), { force: true, recursive: true });
    rmSync(join(FOLDER, 'commitlint.config.mjs'));
  }
});

test('outside CI the check also asks whether this clone runs the hooks (CI-51)', () => {
  git('config', 'core.hooksPath', '.husky/_');

  try {
    failsWith('git does not run the hooks in .githooks in this clone');
    assert.equal(check([], { CI: 'true' }).status, 0);
  } finally {
    git('config', 'core.hooksPath', '.githooks');
  }
});

test('settings that cannot be used are a problem of the setup, and nothing is checked with them (CI-51, SET-7)', () => {
  configure(FOLDER, { skips: [] });

  try {
    failsWith('did you mean "skip"?');
    failsWith('Files and messages: not checked');
  } finally {
    git('reset', '--hard', '--quiet');
  }
});
>>>>>>> replace
```

```js path=test/files.test.mjs
// cspell:ignore qwxzt frobnak titanc moulds mould rustfmt colour colours COLOUR COLOURS organised neighbouring
// cspell:ignore cancelled Britsh theatre cacheinfo
import assert from 'node:assert/strict';
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { after, afterEach, before, test } from 'node:test';

import { command, configure, cspell, IDENTITY, makeConsumer, must } from './helpers.mjs';

/** A scratch repository set up as the README says, and committed. */
const FOLDER = makeConsumer();

/** A home folder whose own cspell config allows a word. */
const HOME = mkdtempSync(join(tmpdir(), 'commit-config-home-'));

/** Turns the check off, written in two parts so that it does not do so for this file. */
const OFF = `cspell:${'disable'}`;

/** Turns it back on. */
const ON = 'cspell:enable';

/**
 * Puts files in the repository and in git's index.
 *
 * @param {Record<string, string | Buffer>} files - Each file's content, by its path from the root.
 */
const put = (files) => {
  for (const [path, text] of Object.entries(files)) {
    mkdirSync(dirname(join(FOLDER, path)), { recursive: true });
    writeFileSync(join(FOLDER, path), text);
  }

  must('git', ['add', '--all'], FOLDER);
};

/**
 * Runs `check`, and keeps what it said of the files.
 *
 * @param {NodeJS.ProcessEnv} [env] - Variables over a terminal's own.
 * @returns {{ checked: number, output: string, problems: string[], skipped: number, status: number | null }} The
 * counts, the lines that name a problem, and the exit status.
 */
const check = (env = {}) => {
  const { output, status } = command(FOLDER, ['check'], env);
  const counts =
    /Files checked: (?<checked>\d+), skipped: (?<skipped>\d+), problems: \d+\.\n(?<rest>[\s\S]*)Messages:/u.exec(
      output
    );

  assert.ok(counts, output);

  const [problems] = counts.groups.rest.split('\n\n');

  return {
    checked: Number(counts.groups.checked),
    output,
    problems: problems.split('\n').filter(Boolean),
    skipped: Number(counts.groups.skipped),
    status,
  };
};

/**
 * Puts files in the repository and asserts that `check` and cspell itself both accept some and refuse the others, for
 * what they hold.
 *
 * @param {{ accepted?: Record<string, string>, refused?: Record<string, string> }} files - The files, by path.
 */
const bothSay = ({ accepted = {}, refused = {} }) => {
  put({ ...accepted, ...refused });

  const own = cspell(FOLDER, [...Object.keys(accepted), ...Object.keys(refused)]);

  for (const output of [check().output, own.output]) {
    for (const path of Object.keys(accepted)) {
      assert.ok(!output.includes(`${path}:`), `${path} was refused:\n${output}`);
    }

    for (const path of Object.keys(refused)) {
      assert.ok(output.includes(`${path}:`), `${path} was accepted:\n${output}`);
    }
  }
};

before(() => {
  must('git', ['add', '--all'], FOLDER);
  must('git', [...IDENTITY, 'commit', '--quiet', '--no-verify', '-m', 'chore: set the checks up'], FOLDER);
});

afterEach(() => {
  must('git', ['reset', '--hard', '--quiet'], FOLDER);
  must('git', ['clean', '-dfq'], FOLDER);
});

after(() => {
  rmSync(HOME, { force: true, recursive: true });
  rmSync(FOLDER, { force: true, recursive: true });
});

test('a repository just set up passes, its written files included (SETUP-1, CI-51)', () => {
  const { checked, problems, status } = check();

  assert.deepEqual(problems, []);
  assert.equal(status, 0);
  assert.ok(checked >= 5, `${checked}`);
});

test('every place a word is refused is reported, with its line, its column and the spelling to use (SPELL-57, SPELL-59)', () => {
  put({ 'note.md': `${'The colour.\n'.repeat(7)}A qwxzt.\n` });

  const { output, problems, status } = check();

  assert.equal(status, 1);
  assert.equal(problems.length, 8);
  assert.equal(problems[6], 'note.md:7:5: colour (use color)');
  assert.equal(problems[7], 'note.md:8:3: qwxzt');
  assert.ok(output.includes('Write the American spelling.'), output);
  assert.ok(output.includes('Correct a misspelled word.'), output);
});

test('allowBritish accepts the list and the dictionary, but no word neither knows (SPELL-51, SPELL-52)', () => {
  const british = { 'british.md': 'The colours, organised, of a neighbouring theatre.\n' };
  const unknown = { 'unknown.md': 'The qwxzt.\n' };

  configure(FOLDER, { allowBritish: true });
  bothSay({ accepted: british, refused: unknown });
  configure(FOLDER, { allowBritish: false });
  bothSay({ refused: { ...british, ...unknown } });
});

test('a plain word in britishWords allows that form only, in any case (SPELL-53)', () => {
  configure(FOLDER, { britishWords: ['mould'] });
  bothSay({ accepted: { 'one.md': 'Mould and mould.\n' }, refused: { 'many.md': 'The moulds.\n' } });
});

test('a fixed name in britishWords allows exactly that, and nothing it is a part of (SPELL-53a)', () => {
  const others = ['COLOUR', 'colour', '!colour', 'main_colour', '!COLOURS', 'Main_Colours'];

  configure(FOLDER, { britishWords: ['!COLOUR', 'Main_Colour'] });
  bothSay({
    accepted: { 'names.md': 'Read `0 !COLOUR Black` and Main_Colour.\n' },
    refused: Object.fromEntries(
      others.map((text, index) => {
        return [`other-${index}.md`, `Read ${text}.\n`];
      })
    ),
  });
});

test('an exception holds in its files alone, a folder covering all in it (SET-3, SET-4)', () => {
  configure(FOLDER, {
    exceptions: [
      { files: ['docs/plans'], words: ['titanc'] },
      { britishWords: ['colour'], files: ['docs/*.md'] },
      { dictionaries: ['rust'], files: ['docs/plans/**'] },
    ],
  });
  bothSay({
    accepted: { 'docs/british.md': 'The colour.\n', 'docs/plans/deep/note.md': 'The titanc, in rustfmt.\n' },
    refused: { 'docs/plans/british.md': 'The colour.\n', 'root.md': 'The titanc.\n' },
  });
});

test('skip leaves files out, by a folder, a name at the root or one in any folder (SET-4, CI-53)', () => {
  const text = 'The qwxzt.\n';

  configure(FOLDER, { skip: ['fixtures', '.hidden/**', 'root.md', '**/any.md'] });
  put({
    '.hidden/note.md': text,
    'any.md': text,
    'deep/any.md': text,
    'deep/root.md': text,
    'fixtures/deep/note.md': text,
    'root.md': text,
  });

  const { problems, skipped } = check();

  assert.deepEqual(problems, ['deep/root.md:1:5: qwxzt']);
  assert.ok(skipped >= 5, `${skipped}`);

  const { output } = cspell(FOLDER, ['fixtures/deep/note.md', '.hidden/note.md', 'root.md', 'deep/any.md']);

  assert.ok(output.includes('Files checked: 0'), output);
});

test('a skip that leaves no file to check is refused (CI-53)', () => {
  configure(FOLDER, { skip: ['**'] });
  put({});

  const { output, status } = check();

  assert.equal(status, 1);
  assert.ok(output.includes('leaves no file to check'), output);
});

test("lockfiles, changelogs, other tools' files and binary files are always skipped, in any folder (SPELL-54)", () => {
  const text = 'qwxzt\n';
  const names = ['npm-shrinkwrap.json', 'yarn.lock', 'pnpm-lock.yaml', 'Cargo.lock', 'uv.lock', 'poetry.lock'];
  const others = ['CHANGELOG.md', '.gitignore', 'a.DotSettings', 'node_modules/a.md'];
  const files = Object.fromEntries(
    [...names, ...others].flatMap((name) => {
      return [
        [`deep/${name}`, text],
        ...(name === '.gitignore' || name.startsWith('node_modules') ? [] : [[name, text]]),
      ];
    })
  );

  put({ ...files, 'image.png': text, unknown: Buffer.from('qwxzt\0') });
  must('git', ['add', '--force', '--all', 'deep'], FOLDER);
  assert.deepEqual(check().problems, []);
});

test("GitHub's own spellings are allowed, and the word by itself is not (SPELL-55)", () => {
  bothSay({
    accepted: { 'calls.yml': "if: cancelled() || is_cancelled() || needs.build.result == 'cancelled'\n" },
    refused: {
      'bare.yml': 'name: cancelled\n',
      'double.yml': 'name: "cancelled"\n',
      'phrase.yml': "name: 'cancelled run'\n",
    },
  });
});

test('class, id, for and v-for are checked in HTML and Vue (SPELL-56)', () => {
  const names = ['class', 'id', 'for', 'v-for'];

  bothSay({
    refused: Object.fromEntries(
      ['html', 'vue'].flatMap((end) => {
        return names.map((name) => {
          return [`with-${name}.${end}`, `<template><p ${name}="colour in list">Text</p></template>\n`];
        });
      })
    ),
  });
});

test("a file's path is checked, with the exceptions for that file (SPELL-58)", () => {
  put({ 'deep/colour-list.md': 'Text.\n' });
  assert.deepEqual(check().problems, ["deep/colour-list.md: colour (use color) in the file's name"]);
  configure(FOLDER, { exceptions: [{ britishWords: ['colour'], files: ['deep/**'] }] });
  put({});
  assert.deepEqual(check().problems, []);
});

test('a comment that turns the check off needs one that turns it back on (SET-9)', () => {
  put({ 'note.md': `Text.\n<!-- ${OFF} -->\nThe qwxzt.\n<!-- ${ON} -->\nText.\n` });
  assert.deepEqual(check().problems, []);
  put({ 'note.md': `Text.\n<!-- ${OFF} -->\nThe qwxzt.\n` });

  const { problems, status } = check();

  assert.equal(status, 1);
  assert.equal(problems.length, 1);
  assert.ok(problems[0].startsWith('note.md:2:6: the spell check is turned off here and never back on'), problems[0]);
  put({ 'note.md': `Text.\n<!-- ${OFF} -->\nThe qwxzt.\n<!-- spell-checker:enable -->\n` });
  assert.equal(check().problems.length, 1);
  put({ 'note.md': `The qwxzt. <!-- ${OFF}-line -->\n<!-- cspell:ignore frobnak -->\nThe frobnak.\n` });
  assert.deepEqual(check().problems, []);
});

test('a cspell config in the home folder allows nothing (SET-8)', () => {
  const config = JSON.stringify({ words: ['qwxzt'] });

  for (const path of ['.config/cspell', 'cspell/Config', 'Library/Preferences/cspell']) {
    mkdirSync(join(HOME, path), { recursive: true });
    writeFileSync(join(HOME, path, 'cspell.json'), config);
  }

  put({ 'note.md': 'The qwxzt.\n' });

  const { problems } = check({ APPDATA: HOME, HOME, XDG_CONFIG_HOME: join(HOME, '.config') });

  assert.deepEqual(problems, ['note.md:1:5: qwxzt']);
});

test('submodules, symbolic links and files deleted on disk are left out (CI-51)', () => {
  const { checked } = check();

  put({ 'gone.md': 'The qwxzt.\n' });

  const blob = must('git', ['hash-object', '-w', 'gone.md'], FOLDER).trim();
  const head = must('git', ['rev-parse', 'HEAD'], FOLDER).trim();

  must('git', ['update-index', '--add', '--cacheinfo', `120000,${blob},colour-link`], FOLDER);
  must('git', ['update-index', '--add', '--cacheinfo', `160000,${head},colour-module`], FOLDER);
  rmSync(join(FOLDER, 'gone.md'));

  const after = check();

  assert.deepEqual(after.problems, []);
  assert.equal(after.checked, checked);

  // Staged, the file that is gone from disk is still in the commit; the link and the submodule are not files to read.
  const { output } = command(FOLDER, ['staged']);

  assert.ok(output.includes('gone.md:1:5: qwxzt'), output);
  assert.ok(!output.includes('colour'), output);
});

test('settings that cannot be used stop every command, and cspell with them (SET-7)', () => {
  configure(FOLDER, { allowBritsh: true });
  put({});

  const message = join(FOLDER, '.git', 'COMMIT_EDITMSG');

  writeFileSync(message, 'fix: add the missing check\n');

  for (const args of [['check'], ['staged'], ['message', message]]) {
    const { output, status } = command(FOLDER, args);

    assert.equal(status, 1, output);
    assert.ok(output.includes('"allowBritsh" is not a setting'), output);
  }

  const own = cspell(FOLDER, ['package.json']);

  assert.equal(own.passed, false);
  assert.ok(own.output.includes('"allowBritsh" is not a setting'), own.output);
});
```

```js path=test/hooks.test.mjs
// cspell:ignore qwxzt frobnak colour
import assert from 'node:assert/strict';
import { mkdtempSync, realpathSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { after, afterEach, before, test } from 'node:test';

import { configure, IDENTITY, LOCAL, makeConsumer, must, run } from './helpers.mjs';

/** A scratch repository set up as the README says, and committed. */
const FOLDER = makeConsumer();

/** Where the second worktree goes. */
const WORKTREES = mkdtempSync(join(tmpdir(), 'commit-config-worktrees-'));

/** A message every rule accepts. */
const GOOD = 'fix: add the missing check';

/**
 * Runs git in a repository, through its hooks.
 *
 * @param {string[]} args - git's arguments.
 * @param {string} [folder] - The repository.
 * @returns {{ status: number | null, output: string }} git's exit status and output.
 */
const git = (args, folder = FOLDER) => {
  return run('git', [...IDENTITY, ...args], folder, LOCAL);
};

/**
 * Writes a file of the repository.
 *
 * @param {string} path - Its path from the root.
 * @param {string} text - Its text.
 */
const write = (path, text) => {
  writeFileSync(join(FOLDER, path), text);
};

/**
 * Asserts a commit was refused, with a text in what was printed.
 *
 * @param {{ status: number | null, output: string }} ran - The commit.
 * @param {string} piece - The text.
 */
const refusedWith = ({ output, status }, piece) => {
  assert.notEqual(status, 0, output);
  assert.ok(output.includes(piece), output);
};

/**
 * Asserts a commit was made.
 *
 * @param {{ status: number | null, output: string }} ran - The commit.
 */
const made = ({ output, status }) => {
  assert.equal(status, 0, output);
};

before(() => {
  must('git', ['add', '--all'], FOLDER);
  made(git(['commit', '--quiet', '-m', 'chore: set the checks up']));
});

afterEach(() => {
  must('git', ['reset', '--hard', '--quiet'], FOLDER);
  must('git', ['clean', '-dfq'], FOLDER);
});

after(() => {
  rmSync(WORKTREES, { force: true, recursive: true });
  rmSync(FOLDER, { force: true, recursive: true });
});

test('a good commit is made, and a bad message refused with its rule and the help link (HOOK-50, HOOK-52)', () => {
  made(git(['commit', '--allow-empty', '-m', GOOD]));

  const bad = git(['commit', '--allow-empty', '-m', 'Add the missing check']);

  refusedWith(bad, '[type-empty]');
  refusedWith(bad, '#fixing-a-refused-message');
});

test('a staged file and its name are checked, and the refusal says where and how to fix it (HOOK-53, SPELL-58, SPELL-59)', () => {
  write('note.md', 'One line.\nThe colour of it.\n');
  must('git', ['add', 'note.md'], FOLDER);

  const bad = git(['commit', '-m', GOOD]);

  refusedWith(bad, 'note.md:2:5: colour (use color)');
  refusedWith(bad, 'Write the American spelling.');
  must('git', ['reset', '--quiet'], FOLDER);
  write('colour.md', 'One line.\n');
  must('git', ['add', 'colour.md'], FOLDER);
  refusedWith(git(['commit', '-m', GOOD]), "colour.md: colour (use color) in the file's name");
});

test('a partly staged file is judged by its staged part (HOOK-53)', () => {
  write('part.md', 'One line.\n');
  must('git', ['add', 'part.md'], FOLDER);
  write('part.md', 'One line.\nThe colour of it.\n');
  made(git(['commit', '-m', GOOD]));
  must('git', ['add', 'part.md'], FOLDER);
  write('part.md', 'One line.\n');
  refusedWith(git(['commit', '-m', GOOD]), 'part.md:2:5: colour');
});

test('commit -a and commit <path> are judged by what they commit (HOOK-53)', () => {
  write('all.md', 'One line.\n');
  write('other.md', 'One line.\n');
  must('git', ['add', 'all.md', 'other.md'], FOLDER);
  made(git(['commit', '-m', GOOD]));
  write('all.md', 'The colour of it.\n');
  write('other.md', 'Another line.\n');
  refusedWith(git(['commit', '-a', '-m', GOOD]), 'all.md:1:5: colour');
  made(git(['commit', '-m', GOOD, 'other.md']));
  refusedWith(git(['commit', '-m', GOOD, 'all.md']), 'all.md:1:5: colour');
});

test('both hooks read the settings as staged, and say so when the file on disk differs (HOOK-53)', () => {
  configure(FOLDER, { words: ['qwxzt'] });
  refusedWith(
    git(['commit', '--allow-empty', '-m', 'fix: add the qwxzt']),
    'commit-config.jsonc has changes that are not staged'
  );
  write('note.md', 'The qwxzt.\n');
  must('git', ['add', 'note.md'], FOLDER);
  refusedWith(git(['commit', '-m', GOOD]), 'commit-config.jsonc has changes that are not staged');
  must('git', ['add', 'commit-config.jsonc'], FOLDER);
  made(git(['commit', '-m', 'fix: add the qwxzt']));
});

test('settings not yet in git are read from disk, and without any the commit is refused (HOOK-53)', () => {
  must('git', ['rm', '--cached', '--quiet', 'commit-config.jsonc'], FOLDER);
  configure(FOLDER, { words: ['frobnak'] });
  made(git(['commit', '-m', 'fix: add the frobnak check']));
  rmSync(join(FOLDER, 'commit-config.jsonc'));
  refusedWith(git(['commit', '--allow-empty', '-m', GOOD]), 'dabay6-commit-config setup');
  must('git', ['reset', '--hard', '--quiet', 'HEAD~1'], FOLDER);
});

test('a new worktree refuses commits until npm ci has run in it (HOOK-51, HOOK-55)', () => {
  const worktree = join(realpathSync(WORKTREES), 'second');

  must('git', ['worktree', 'add', '--quiet', worktree], FOLDER);
  refusedWith(git(['commit', '--allow-empty', '-m', GOOD], worktree), 'run `npm ci`');
  must('npm', ['ci', '--no-audit', '--no-fund', '--prefer-offline'], worktree, LOCAL);
  made(git(['commit', '--allow-empty', '-m', GOOD], worktree));
  refusedWith(git(['commit', '--allow-empty', '-m', 'Add the missing check'], worktree), '[type-empty]');
});

test('without Node on the path the hooks say to install it (HOOK-51)', {
  skip: process.platform === 'win32' ? 'the path there also holds the sh that runs the hooks' : false,
}, () => {
  for (const hook of ['commit-msg', 'pre-commit']) {
    refusedWith(run('/bin/sh', [join('.githooks', hook)], FOLDER, { PATH: WORKTREES }), 'install Node');
  }
});
```

Run: `node --test test/hooks.test.mjs test/files.test.mjs test/check.test.mjs`

Expected: all three test files fail: `staged` and `check` have no code yet.

- [ ] **Step 2: Write the code**

```js path=lib/check.mjs
import { parse } from 'jsonc-parser';

import { checkFiles, readFromDisk, trackedFiles } from '#lib/files.mjs';
import { git } from '#lib/git.mjs';
import { hooksPath, turnsHooksOn } from '#lib/hooks.mjs';
import { checkMessages } from '#lib/messages.mjs';
import { otherConfigs } from '#lib/old-setup.mjs';
import { readSettings, SettingsError } from '#lib/settings.mjs';
import { adviceFor, assertDictionaries } from '#lib/spelling.mjs';
import { HOOKS, HOOKS_FOLDER, isCurrent, textOf, WRITTEN_FILES } from '#lib/written-files.mjs';
import manifest from '#root/package.json' with { type: 'json' };

/** What a person runs to put the written files right. */
const SETUP = 'npx --no-install dabay6-commit-config setup';

/**
 * What is wrong with a repository's setup, beside its settings.
 *
 * @param {string} root - The repository's root.
 * @returns {string[]} Each problem, as a line.
 */
const setupProblems = (root) => {
  const problems = [];
  const own = textOf(root, 'package.json') ?? '{}';

  for (const path of WRITTEN_FILES.keys()) {
    if (!isCurrent(root, path)) {
      problems.push(
        `${path} is not what ${manifest.name} ${manifest.version} writes: run "${SETUP}" and commit the result.`
      );
    }
  }

  for (const path of HOOKS) {
    if (!git(root, 'ls-files', '--stage', '--', path)?.startsWith('100755 ')) {
      problems.push(`${path} is not an executable file in git: run "${SETUP}" and commit the result.`);
    }
  }

  if (!turnsHooksOn(parse(own)?.scripts?.prepare)) {
    problems.push('"prepare" in package.json does not turn the hooks on: add "dabay6-commit-config hooks" to it.');
  }

  for (const name of otherConfigs(root, own)) {
    problems.push(`${name} is not read by ${manifest.name}: move what it holds to commit-config.jsonc and delete it.`);
  }

  if (!process.env.CI && hooksPath(root) !== HOOKS_FOLDER) {
    problems.push(`git does not run the hooks in ${HOOKS_FOLDER} in this clone: run \`npm ci\`.`);
  }

  return problems;
};

/**
 * A repository's settings, when they can be used.
 *
 * @param {string} root - The repository's root.
 * @returns {Promise<{ problems: string[], settings?: Record<string, any> }>} The settings, or what is wrong with them.
 */
const usableSettings = async (root) => {
  try {
    const settings = readSettings(root);

    await assertDictionaries(settings);

    return { problems: [], settings };
  } catch (error) {
    if (error instanceof SettingsError) {
      return { problems: [error.message] };
    }

    throw error;
  }
};

/**
 * Spell-checks every file git tracks, and says how many it checked.
 *
 * @param {string} root - The repository's root.
 * @param {Record<string, any>} settings - The repository's settings.
 * @returns {Promise<boolean>} Whether they all passed.
 */
const checkEveryFile = async (root, settings) => {
  const files = trackedFiles(root);
  const { checked, problems, refused, skipped } = await checkFiles(root, settings, files, readFromDisk);

  console.info(`Files checked: ${checked}, skipped: ${skipped}, problems: ${problems.length}.`);

  if (checked === 0 && skipped > 0) {
    console.info('"skip" in commit-config.jsonc leaves no file to check, and the spell check is always on.');

    return false;
  }

  if (problems.length > 0) {
    console.info([...problems, '', ...adviceFor(refused, settings)].join('\n'));
  }

  return problems.length === 0;
};

/**
 * The `check` command, run in CI: checks the setup, every file, and a pull request's messages, always all three.
 *
 * @param {string} root - The repository's root.
 * @param {{ from: string, to: string } | undefined} range - The range of commits given by hand.
 * @returns {Promise<boolean>} Whether all is well.
 */
export const check = async (root, range) => {
  const { problems, settings } = await usableSettings(root);

  problems.push(...setupProblems(root));
  console.info([`Setup problems: ${problems.length}.`, ...problems].join('\n'));

  if (settings === undefined) {
    console.info('Files and messages: not checked, since the settings cannot be used.');

    return false;
  }

  const filesPassed = await checkEveryFile(root, settings);
  const messagesPassed = checkMessages(root, settings, range);

  return problems.length === 0 && filesPassed && messagesPassed;
};
```

```js path=lib/staged.mjs
import { checkFiles, readFromIndex, stagedFiles } from '#lib/files.mjs';
import { UNSTAGED } from '#lib/messages.mjs';
import { hasUnstagedSettings, readSettings } from '#lib/settings.mjs';
import { adviceFor, assertDictionaries } from '#lib/spelling.mjs';

/**
 * The `staged` command, run by the pre-commit hook: spell-checks the files in the commit being made, as staged.
 *
 * @param {string} root - The repository's root.
 * @returns {Promise<boolean>} Whether they all passed.
 */
export const checkStaged = async (root) => {
  const settings = readSettings(root, true);

  await assertDictionaries(settings);

  const { problems, refused } = await checkFiles(root, settings, stagedFiles(root), readFromIndex);

  if (problems.length === 0) {
    return true;
  }

  console.error([...problems, '', ...adviceFor(refused, settings)].join('\n'));

  if (hasUnstagedSettings(root)) {
    console.error(UNSTAGED);
  }

  return false;
};
```

```text edit delete path=test/husky-net.test.mjs
```

- [ ] **Step 3: Run the tests**

Run: `node --test test/hooks.test.mjs test/files.test.mjs test/check.test.mjs`

Expected: 36 tests pass, in about a minute.

- [ ] **Step 4: Commit**

Message: `feat: check staged files, and the whole repository in CI`

Expected: the commit is made, past the hook.

### Task 6: Move this repository onto its own setup

**Implements:** SELF-1, SELF-2, CI-50, REL-51

**Test:** `node --test test/self.test.mjs test/repository.test.mjs`

The four written files are what `setup` writes. A block cannot mark a file executable, so a step runs `setup`, which
does that, stages both hooks and turns them on.

**Files:**

- Create: `.githooks/.gitattributes`, `.githooks/commit-msg`, `.githooks/pre-commit`, `cspell.config.mjs`
- Modify: `test/repository.test.mjs`, `test/self.test.mjs`, `.github/dependabot.yml`, `.github/workflows/ci.yml`,
  `yak.json`
- Delete: `.cspell/project-words.txt`, `.husky/commit-msg`, `commitlint.config.mjs`, `cspell.json`

**Interfaces:**

- Consumes: the command from Tasks 3 to 5.
- Produces: this repository set up as every other one will be.

- [ ] **Step 1: Write the failing tests**

```js edit path=test/repository.test.mjs
<<<<<<< find
test("CI tests on Linux and Windows with .NET, lints, and checks commits with the package's command (TEST-5, CHECK-1)", () => {
=======
test('CI tests on Linux and Windows, lints, and runs the check on the whole history (SELF-1, SELF-3)', () => {
>>>>>>> replace
<<<<<<< find
    'actions/setup-dotnet',
=======
>>>>>>> replace
<<<<<<< find
    'node bin/dabay6-commit-check.mjs',
  ]);
=======
    'node bin/dabay6-commit-config.mjs check',
  ]);
});

test('every dependency is pinned to an exact version, and npm asks for nothing more (PKG-50, PKG-52)', () => {
  const { dependencies, peerDependencies } = JSON.parse(read('package.json'));

  for (const [name, version] of Object.entries(dependencies)) {
    assert.match(version, /^\d+\.\d+\.\d+$/u, name);
  }

  assert.ok('@commitlint/cli' in dependencies);
  assert.ok('cspell' in dependencies);
  assert.equal('@commitlint/rules' in dependencies, false);
  assert.equal(dependencies.cspell, dependencies['cspell-lib']);
  assert.equal(peerDependencies, undefined);
>>>>>>> replace
<<<<<<< find
test('Dependabot moves npm and GitHub Actions pins with chore(deps) commits (REL-3a)', () => {
  holds('.github/dependabot.yml', ['package-ecosystem: npm', 'package-ecosystem: github-actions', 'prefix: chore']);
=======
test('Dependabot moves npm and GitHub Actions pins with chore(deps) commits, cspell together (REL-3a, REL-51)', () => {
  holds('.github/dependabot.yml', [
    'package-ecosystem: npm',
    'package-ecosystem: github-actions',
    'prefix: chore',
    '- "cspell"\n          - "cspell-*"',
  ]);
>>>>>>> replace
```

```js path=test/self.test.mjs
// cspell:ignore colour
import assert from 'node:assert/strict';
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { after, test } from 'node:test';

import { LOCAL, ROOT, run } from './helpers.mjs';

/** A folder for the message files, outside the repository. */
const FOLDER = mkdtempSync(join(tmpdir(), 'commit-config-self-'));

/** The package's command, from the working tree. */
const COMMAND = join(ROOT, 'bin', 'dabay6-commit-config.mjs');

after(() => {
  return rmSync(FOLDER, { force: true, recursive: true });
});

/**
 * Checks a message with this repository's settings, as its hook does.
 *
 * @param {string} message - The message.
 * @returns {{ passed: boolean, output: string }} Whether it passed, and what was printed.
 */
const lint = (message) => {
  const file = join(FOLDER, 'COMMIT_EDITMSG');

  writeFileSync(file, message);

  const { output, status } = run(process.execPath, [COMMAND, 'message', file], ROOT, LOCAL);

  return { output, passed: status === 0 };
};

test("this repository's commits are checked with the package from the working tree (SELF-1)", () => {
  const good = lint('docs: describe the hook setup\n');

  assert.ok(good.passed, good.output);
  assert.ok(lint('Describe the hook setup\n').output.includes('[type-empty]'));
  assert.ok(lint('fix: fix the colour\n').output.includes('[cspell/subject]'));
});

test('this repository passes its own check (SELF-1)', () => {
  // As in CI, where no install turns the hooks on.
  const { output, status } = run(process.execPath, [COMMAND, 'check'], ROOT, { ...LOCAL, CI: 'true' });

  assert.equal(status, 0, output);
});

test('npm ci links the package to itself and turns the hooks on, but not to pack or publish (SELF-1)', () => {
  const { scripts } = JSON.parse(readFileSync(join(ROOT, 'package.json'), 'utf8'));

  assert.equal(scripts.prepare, 'node scripts/link-self.mjs && node bin/dabay6-commit-config.mjs hooks');
  assert.ok(readFileSync(join(ROOT, 'scripts', 'link-self.mjs'), 'utf8').includes("npm_command === 'pack'"));
});
```

Run: `node --test test/self.test.mjs test/repository.test.mjs`

Expected: 3 of the 9 tests fail: the setup is not there, and CI and Dependabot are the old ones.

- [ ] **Step 2: Write the code**

```text path=.githooks/.gitattributes
# Written by @dabay6/commit-config, which replaces any change made here. Settings go in commit-config.jsonc.
commit-msg text eol=lf
pre-commit text eol=lf
```

```sh path=.githooks/commit-msg
#!/bin/sh
# Written by @dabay6/commit-config, which replaces any change made here. Settings go in commit-config.jsonc.
check=node_modules/@dabay6/commit-config/bin/dabay6-commit-config.mjs

if ! command -v node >/dev/null 2>&1; then
  echo "Node is needed to check this commit: install Node, then commit again." >&2
  exit 1
fi

if [ ! -f "$check" ]; then
  echo "@dabay6/commit-config is not installed in this checkout: run \`npm ci\` in its root, then commit again." >&2
  exit 1
fi

exec node "$check" message "$1"
```

```sh path=.githooks/pre-commit
#!/bin/sh
# Written by @dabay6/commit-config, which replaces any change made here. Settings go in commit-config.jsonc.
check=node_modules/@dabay6/commit-config/bin/dabay6-commit-config.mjs

if ! command -v node >/dev/null 2>&1; then
  echo "Node is needed to check this commit: install Node, then commit again." >&2
  exit 1
fi

if [ ! -f "$check" ]; then
  echo "@dabay6/commit-config is not installed in this checkout: run \`npm ci\` in its root, then commit again." >&2
  exit 1
fi

exec node "$check" staged
```

```yaml edit path=.github/dependabot.yml
<<<<<<< find
          - "@commitlint/*"
=======
          - "@commitlint/*"
      # So are cspell's, and a repository's own cspell has to check as the package's does.
      cspell:
        patterns:
          - "cspell"
          - "cspell-*"
>>>>>>> replace
```

```yaml edit path=.github/workflows/ci.yml
<<<<<<< find
  # The tests install the package packed, as a consumer does, and commit through both documented hooks, on Linux
  # and on Windows (spec TEST-1, TEST-5).
=======
  # The tests install the package packed, as a repository does, and commit through its hooks, on Linux and on Windows
  # (spec SELF-3).
>>>>>>> replace
<<<<<<< find
      - uses: actions/setup-dotnet@0f4a354dd5547a28c70b7853dbd95d5b67886e73 # v6.1.0
        with:
          dotnet-version: 10.0.x
=======
>>>>>>> replace
<<<<<<< find
  lint:
    name: Lint and spelling
    runs-on: ubuntu-24.04
    steps:
      - uses: actions/checkout@3d3c42e5aac5ba805825da76410c181273ba90b1 # v7.0.1
        with:
          persist-credentials: false
      - uses: actions/setup-node@8fccf151e3ba8038c300f83b40c8fd1e94f9c5ce # v7.2.0
        with:
          node-version: 22.18.0
          package-manager-cache: false
      - run: npm ci --ignore-scripts
      - run: npm run lint

  # This repository's own commits, checked by the package's command from the working tree (spec TEST-6).
  commits:
    name: Commit messages
    if: github.event_name == 'pull_request'
=======
  # `check` holds this repository to its own setup, spelling and messages, by the command's file from the working tree
  # (spec SELF-1).
  lint:
    name: Lint, spelling and commit messages
>>>>>>> replace
<<<<<<< find
      - run: node bin/dabay6-commit-check.mjs
=======
      - run: npm run lint
      - run: node bin/dabay6-commit-config.mjs check
>>>>>>> replace
```

```js path=cspell.config.mjs
// Written by @dabay6/commit-config, which replaces any change made here. Settings go in commit-config.jsonc.
import { cspellConfig } from '@dabay6/commit-config/cspell';

export default await cspellConfig(import.meta.dirname);
```

```json path=yak.json
{
  "project": {
    "carry": ["!/node_modules/"]
  }
}
```

```text edit delete path=.cspell/project-words.txt
```

```text edit delete path=.husky/commit-msg
```

```text edit delete path=commitlint.config.mjs
```

```text edit delete path=cspell.json
```

- [ ] **Step 3: Mark the hooks executable and turn them on**

Run: `node scripts/link-self.mjs && node bin/dabay6-commit-config.mjs setup`

Expected: `Staged .githooks/commit-msg and .githooks/pre-commit, marked as executable.` and `Turned the hooks on in this
clone`, with no `Wrote` line: the files are already what `setup` writes.

- [ ] **Step 4: Run the tests**

Run: `node --test test/self.test.mjs test/repository.test.mjs`

Expected: 9 tests pass.

- [ ] **Step 5: Commit**

Message: `chore: move this repository onto its own setup`

Expected: the commit is made, past the hook.

### Task 7: Describe it in the README

**Implements:** CI-50, DOC-50 to DOC-52, REL-51

**Test:** `node --test test/readme.test.mjs`

"What it checks" on messages, the notices of the British list and most of the version policy stay as they were. The
tests hold the table of settings to the schema and the CI steps to what `setup` prints.

**Files:**

- Modify: `test/readme.test.mjs`, `README.md`
- Delete: `examples/commitlint.config.mjs`, `examples/consumer-cspell.json`, `examples/github-actions/commits.yml`,
  `examples/husky-net/commit-msg`, `examples/husky-net/task-runner.json`, `examples/husky/commit-msg`

**Interfaces:**

- Consumes: `settings.schema.json` from Task 1, and `templates/ci-steps.yml` from Task 3.
- Produces: the README, whose "Fixing a refused message" and "Moving onto the package" the commands link to.

- [ ] **Step 1: Write the failing tests**

```js path=test/readme.test.mjs
// cspell:ignore colour mould Titze Geoff Kuenning
import assert from 'node:assert/strict';
import { mkdtempSync, readFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { test } from 'node:test';

import { parseSettings } from '#lib/settings.mjs';

import { must, pack, ROOT } from './helpers.mjs';

/**
 * A file of the repository's.
 *
 * @param {string} path - Its path from the root.
 * @returns {string} Its text.
 */
const read = (path) => {
  return readFileSync(join(ROOT, path), 'utf8');
};

/** The README. */
const README = read('README.md');

/** The settings the schema describes, but for the editors' own `$schema`. */
const SETTINGS = Object.entries(JSON.parse(read('settings.schema.json')).properties).filter(([name]) => {
  return name !== '$schema';
});

test('the README and setup give the same CI steps (CI-50)', () => {
  const steps = read('templates/ci-steps.yml')
    .trimEnd()
    .split('\n')
    .map((line) => {
      return `   ${line}`;
    });

  assert.ok(README.includes(steps.join('\n')));
});

test("the README's table of settings is the schema's (SET-2, SET-5)", () => {
  const rows = README.split('\n')
    .map((line) => {
      return line.split('|').map((cell) => {
        return cell.trim();
      });
    })
    .filter((cells) => {
      return cells.length === 6 && cells[1].startsWith('`');
    });

  assert.equal(rows.length, SETTINGS.length);

  for (const [index, [name, { default: value, description }]] of SETTINGS.entries()) {
    const [, setting, , standard, meaning] = rows[index];

    assert.equal(setting, `\`${name}\``);
    assert.equal(meaning, description);

    // The help link's default is described there, and not repeated.
    if (typeof value !== 'string') {
      assert.equal(standard, Array.isArray(value) ? 'none' : `\`${value}\``);
    }
  }
});

test("the README's example of the settings can be used (SET-3)", () => {
  const [, example] = /```jsonc\n([\s\S]*?)```/u.exec(README);

  assert.deepEqual(parseSettings(example).britishWords, ['mould']);
});

test('the README has the sections the help link and setup name (SET-2, SETUP-6)', () => {
  const { default: helpUrl } = Object.fromEntries(SETTINGS).helpUrl;

  assert.ok(helpUrl.endsWith('#fixing-a-refused-message'));
  assert.ok(read('lib/setup.mjs').includes('#moving-onto-the-package'));
});

test('the README covers the setup, the hooks, the move and the version policy (DOC-50 to DOC-52, HOOK-54, HOOK-55, REL-51)', () => {
  const text = README.replaceAll(/\s+/gu, ' ');

  for (const piece of [
    'npm install --save-dev --save-exact @dabay6/commit-config',
    'npx --no-install dabay6-commit-config setup',
    '**Make that job required**',
    '`colour (use color)`',
    'It does not hold every British spelling',
    'nothing is checked until `npm ci` has run there',
    'every commit is refused until `npm ci`',
    '`npm ci --omit=dev`',
    '`notes.md` becomes `**/notes.md`',
    'points it back at the old hooks',
    'changes a written file',
    'the median of twenty',
  ]) {
    assert.ok(text.includes(piece), piece);
  }
});

test("the packed package's README carries the notices of the British list's data (DOC-13, TEST-13)", () => {
  const folder = mkdtempSync(join(tmpdir(), 'commit-config-pack-'));

  try {
    must('tar', ['-xf', pack(folder)], folder);

    const packed = readFileSync(join(folder, 'package', 'README.md'), 'utf8');

    for (const piece of [
      'Copyright 2000-2019 by Kevin Atkinson',
      'Copyright 2016 by Benjamin Titze',
      'Copyright 1993, Geoff Kuenning',
      'this permission\nnotice appear in supporting documentation',
      '5. The name of Geoff Kuenning may not be used',
      'EVEN IF ADVISED OF THE POSSIBILITY OF\nSUCH DAMAGE.',
    ]) {
      assert.ok(packed.includes(piece), piece);
    }
  } finally {
    rmSync(folder, { force: true, recursive: true });
  }
});

test('the README has each section, in the order a repository needs them (DOC-50, DOC-51)', () => {
  const headings = [
    '## What it checks',
    '## Setup',
    '## Settings',
    '## The commands',
    '## The hooks',
    '## The CI check',
    '## Fixing a refused message',
    '## Moving onto the package',
    '## Versions and releases',
    '## Windows and IDE Git clients',
  ];

  assert.deepEqual(
    README.split('\n').filter((line) => {
      return headings.includes(line);
    }),
    headings
  );
});
```

Run: `node --test test/readme.test.mjs`

Expected: 5 of the 7 tests fail.

- [ ] **Step 2: Write the code**

````markdown path=README.md
# @dabay6/commit-config

<!-- cspell:ignore cancelled colour mould moulds Geoff Kuenning Titze wordlist bindgen rustc titanc -->

Commit message rules and a spell check for dabay6 repositories, as one npm package: the rules, the git hooks that apply
them to each commit, and the check that applies them in CI. It runs [commitlint](https://commitlint.js.org/) and
[cspell](https://cspell.org/), which it brings itself.

A repository installs the package, runs one command, adds one step to CI, and edits one file, `commit-config.jsonc`. It
copies nothing else, so every repository has the same setup.

## What it checks

### A commit message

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
- **The spelling** of every part is checked in American English, unless the repository accepts British spellings (see
  [Settings](#settings)). A word on the package's British
  list is refused, and the refusal names the American spelling: `colour (use color)`. The list holds most spellings
  with an "s" where Americans write a "z", and the common ones of other kinds. It does not hold every British spelling:
  any other word cspell does not know is refused by name, with the spelling to use only when cspell prefers one.
  Text in backticks, links, file paths and commit hashes are not checked.
- **Not checked at all:** merge commits, `fixup!`, `squash!` and `amend!` commits, git's own `Revert "…"`
  messages, and commits Dependabot makes, known by their `Signed-off-by: dependabot[bot] <support@github.com>`
  line.

A refused message names each rule it broke, such as `[type-enum]` or `[subject-max-length]`, with the limit, and
links to [Fixing a refused message](#fixing-a-refused-message).

### The files

Every file git tracks is spell-checked, its path included: the files in a commit as it is made, and all of them in CI.
The words refused are the same as in a message, but nothing is left out for being code, a link or a path.

- **Always skipped,** in any folder: `node_modules`, lockfiles (`package-lock.json`, `npm-shrinkwrap.json`, `yarn.lock`,
  `pnpm-lock.yaml`, `Cargo.lock`, `uv.lock`, `poetry.lock`), `CHANGELOG.md`, `.gitignore`, `*.DotSettings`, binary
  files, and `commit-config.jsonc` itself.
- **Always allowed:** GitHub's own `cancelled()` and `'cancelled'`, and `is_cancelled()`.
- **A comment in a file** can allow a word there, as cspell has it: `cspell:ignore` with the word. `cspell:disable`
  turns the check off for a passage, and is refused unless `cspell:enable` follows.

## Setup

The package needs Node 22.18 or later. In the repository's root:

1. **Install it,** and nothing else for this. In a repository without a `package.json`, such as a .NET one, npm makes
   one:

   ```sh
   npm install --save-dev --save-exact @dabay6/commit-config
   ```

2. **Run setup.** It writes the package's files, turns the hooks on, and ends with what is left to do:

   ```sh
   npx --no-install dabay6-commit-config setup
   ```

3. **Add the CI step,** in a job that runs on pull requests:

   ```yaml
   - uses: actions/checkout@v7
     with:
       fetch-depth: 0
       persist-credentials: false
   - uses: actions/setup-node@v7
     with:
       node-version: 22
   - run: npm ci --ignore-scripts
   - run: npx --no-install dabay6-commit-config check
   ```

   A job that already checks out the code, sets up Node or installs does not repeat those steps, but its checkout needs
   `fetch-depth: 0`: the check reads the history of the pull request.
4. **Commit it all,** with `package.json` and `package-lock.json`.
5. **Make that job required** on the default branch, in the repository's settings on GitHub. Until it is, a pull request
   that fails the check can be merged.

Setup writes `.githooks/commit-msg`, `.githooks/pre-commit`, `.githooks/.gitattributes` and `cspell.config.mjs`. Don't
edit them: `check` refuses one that differs, and the next `setup` replaces it. A repository's other files in
`.githooks/` are its own. `cspell.config.mjs` is for cspell itself, and editors and tools that run it: it gives them the
same settings.

## Settings

`commit-config.jsonc`, at the repository's root, is the only file to edit. It is JSON that may hold comments and
trailing commas, and every setting may be left out:

| Setting        | Accepts              | Default                                  | Meaning                                                                                               |
| -------------- | -------------------- | ---------------------------------------- | ----------------------------------------------------------------------------------------------------- |
| `helpUrl`      | a URL                | this README's "Fixing a refused message" | the link printed under a refused message                                                              |
| `allowBritish` | `true` or `false`    | `false`                                  | `true` accepts British spellings                                                                      |
| `words`        | a list of words      | none                                     | the repository's own words, allowed in messages and files                                             |
| `britishWords` | a list of words      | none                                     | words on the British list, or names that hold one, that it has to keep, allowed in messages and files |
| `skip`         | a list of paths      | none                                     | files not to spell-check, beside the common ones                                                      |
| `exceptions`   | a list of exceptions | none                                     | what only some files may contain                                                                      |

An exception has `files`, a list of paths, and at least one of `words`, `britishWords` and `dictionaries` (dictionaries
that come with cspell, such as `rust`). It holds only in those files. For example:

```jsonc
{
  "$schema": "./node_modules/@dabay6/commit-config/settings.schema.json",
  "words": ["bindgen", "rustc"],
  // The name of a tool, so it cannot change.
  "britishWords": ["mould"],
  "skip": ["tests/fixtures/**"],
  "exceptions": [
    // Misspelled on purpose, to try the search.
    { "files": ["tests/search.test.ts"], "words": ["titanc"] },
    { "files": ["docs/plans/**"], "dictionaries": ["rust", "sql"] }
  ]
}
```

- **`words` or `britishWords`:** `words` does not allow a word on the British list, even when it already held it, so an
  update that lists more words can refuse one the repository had allowed. Write the American spelling, or put the word
  in `britishWords` when it cannot change.
- **A word in `britishWords`** is allowed in that form, in any case: a plural or a possessive needs an entry of its own.
  An entry with anything but letters and apostrophes in it, such as `!COLOUR` or `Main_Colour`, is a fixed name: exactly
  that is allowed, and nothing else.
- **Paths** are glob patterns from the root, with `/` on every system. `**` crosses folders and `*` does not.
  `notes.md` is the one at the root, `**/notes.md` every one, and a folder's name covers everything in it.
- **Messages** use `words` and `britishWords`, never `skip` or `exceptions`.

The package reads no other cspell or commitlint config, in the repository or in your home folder. An unknown setting or
a wrong value stops every command, with a line that says what is accepted.

## The commands

`npx --no-install dabay6-commit-config <command>`:

| Command          | Run by                              | What it does                                                |
| ---------------- | ----------------------------------- | ----------------------------------------------------------- |
| `setup`          | you, once, and after a major update | writes the package's files and says what is left to do      |
| `check`          | CI, or you                          | checks the setup, every file, and a pull request's messages |
| `message <file>` | the `commit-msg` hook               | checks the message being written                            |
| `staged`         | the `pre-commit` hook               | spell-checks the files in the commit being made             |
| `hooks`          | the `prepare` script, at `npm ci`   | tells git to use `.githooks/`                               |

They exit with 0 when all is well, 1 when something was refused, and 2 for wrong arguments.

## The hooks

git runs the hooks from `.githooks/`, through its `core.hooksPath` setting, which `npm ci` sets in its `prepare` script.
They judge what goes into the commit: a file as it is staged, and `commit-config.jsonc` as it is staged too, so stage a
word you add there. A commit takes about 3.4 seconds with both hooks, the median of twenty on a Linux machine.

- **In a fresh clone** nothing is checked until `npm ci` has run there, and git gives no warning.
- **In a new worktree,** a second checkout made with `git worktree add`, every commit is refused until `npm ci` has run
  there.
- **Where scripts are off,** with `npm ci --ignore-scripts`, no hook is turned on.
- **An install without development dependencies** (`npm ci --omit=dev`) fails, because `prepare` finds no such command:
  add `--ignore-scripts`.

CI catches what the hooks did not see, once it is in a pull request.

## The CI check

`check` always runs three parts, and fails when any of them does:

- **The setup:** the settings can be used, the written files are what this version writes, the hooks are executable in
  git, `prepare` turns them on, and there is no other cspell or commitlint config. On your own machine, also that this
  clone runs the hooks.
- **The files:** every file git tracks. It prints how many it checked and how many it skipped.
- **The messages** of each commit the pull request has and its base branch does not. On any other event there are none.
  It does not know GitHub's merge queue (`merge_group`).

You can run it before pushing. It checks messages then only when you name the commits:
`npx --no-install dabay6-commit-config check --from origin/main --to HEAD`.

## Fixing a refused message

Rewrite the message so it follows the rule the refusal names:

- **The last commit,** or a commit the hook refused: `git commit --amend`, or commit again with a new message.
- **An older commit** of a pull request: `git rebase -i origin/main`, mark the commit `reword`, and write its new
  message, then push with `git push --force-with-lease`.

For a refused word, in a message or a file:

- **It names an American spelling to use:** use it. For a word that cannot change, such as a tool's name or a stored
  value, add it to `britishWords`.
- **It names the word alone:** correct it, or add a name or a term to `words`.
- **Only some files need it:** add an exception for those files.

Other refusals:

- **"Node is needed" or "is not installed in this checkout":** install Node, or run `npm ci`, then commit again.
- **"is not what @dabay6/commit-config … writes":** run `setup`, and commit the result.
- **"has changes that are not staged":** stage `commit-config.jsonc`, then commit again.
- **"is not in this checkout":** the CI job's checkout needs `fetch-depth: 0`.

## Moving onto the package

For a repository on 1.x, or with its own cspell and commitlint configs. In this order: install the package, run `setup`,
move the settings by this table, delete the old setup, then run `check`, which fails while an old config is there.

| Before                                                                    | In 2.0                                                                                                                                      |
| ------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------- |
| the word list in `.cspell/`                                               | `words`                                                                                                                                     |
| `words`, and dictionaries of its own                                      | `words`, or an exception's `words` when only some files use them                                                                            |
| `ignoreWords`                                                             | `britishWords` for a word on the British list, `words` for any other                                                                        |
| `dictionaries` that come with cspell                                      | `dictionaries` in an exception, for the files that need it                                                                                  |
| `flagWords`                                                               | nothing: a word every repository should refuse goes on this package's list                                                                  |
| `ignorePaths`                                                             | `skip`, without what is always skipped, and written from the root: `notes.md` becomes `**/notes.md`                                         |
| `overrides`                                                               | `exceptions`                                                                                                                                |
| `ignoreRegExpList`                                                        | nothing, for the names always allowed; `britishWords` for a fixed name with a British word in it; otherwise `words`, or `skip` for the file |
| `helpUrl` in `commitlint.config.mjs`                                      | `helpUrl`                                                                                                                                   |
| the `spell` script, and the CI steps that ran it or `dabay6-commit-check` | the one CI step                                                                                                                             |
| Dependabot's exceptions for commitlint and cspell                         | nothing                                                                                                                                     |

**Delete** `.husky/`, `.cspell/`, the cspell and commitlint configs, and `husky`, `@commitlint/cli` and `cspell` in
`package.json`; in a .NET repository, Husky.Net as well.

**Old branches:** every worktree of a clone shares `core.hooksPath`, so `npm ci` on a branch from before the move points
it back at the old hooks, and commits in moved worktrees are then not checked. Run `npm ci` in a moved one to put it
right. A branch without `.githooks/` has no hooks until it is updated. CI checks the pull request either way.

## Versions and releases

Releases follow what they can refuse:

- **Major:** anything that can refuse a message that passed before: a new rule, a tighter limit, a narrower range in the
  CI check, a fix that tightens one of the package's rules, a major update of `cspell` or `cspell-lib`, or an update of
  `@commitlint/cli` or `@commitlint/config-conventional` that tightens a rule the config turns on. Also a release that
  changes a written file, or needs a change to a settings file or a CI step, and an update of cspell that drops a
  dictionary or makes `check` refuse more config files. After a major update, run `setup` and read the release's notes.
- **Minor:** a new British spelling on the list, a new setting, and a minor or patch update of `cspell` and
  `cspell-lib`. **A minor release can refuse text that passed before,** in messages and in files: a new British
  spelling, or a change in cspell's dictionaries or its fixes. It never needs `setup`.
- **Patch:** fixes that refuse nothing new, and updates that change no result.

Pin the exact version, as `--save-exact` does, and let Dependabot move it in a pull request. That pull request's CI
checks every file, so it shows what the update newly refuses in them. If a release refuses what it should not, pin the
version before it and open an issue.

Even with the version pinned, cspell's dictionaries come in by version range: the lockfile holds them still, so
install with `npm ci`.

## Windows and IDE Git clients

The hooks and the CI check run on Linux, macOS and Windows; this repository's CI tests them on Linux and Windows. A Git
client inside an IDE (Rider, Visual Studio, VS Code) runs the same hooks, but only finds `node` if it is on the path the
IDE was started with: when a commit from the IDE says Node is needed and the terminal commits fine, start the IDE from a
terminal, or add Node to the system path.

## License

[MIT](LICENSE)

### The British list's data

Most of the British list was selected and changed from VarCon, version 2020.12.07, the spelling-variant data in
[en-wl/wordlist](https://github.com/en-wl/wordlist). VarCon's notices:

```text
Copyright 2000-2019 by Kevin Atkinson

Permission to use, copy, modify, distribute and sell this array, the
associated software, and its documentation for any purpose is hereby
granted without fee, provided that the above copyright notice appears
in all copies and that both that copyright notice and this permission
notice appear in supporting documentation. Kevin Atkinson makes no
representations about the suitability of this array for any
purpose. It is provided "as is" without express or implied warranty.

Copyright 2016 by Benjamin Titze

Permission to use, copy, modify, distribute and sell this array, the
associated software, and its documentation for any purpose is hereby
granted without fee, provided that the above copyright notice appears
in all copies and that both that copyright notice and this permission
notice appear in supporting documentation. Benjamin Titze makes no
representations about the suitability of this array for any
purpose. It is provided "as is" without express or implied warranty.

Since the original words lists come from the Ispell distribution:

Copyright 1993, Geoff Kuenning, Granada Hills, CA
All rights reserved.

Redistribution and use in source and binary forms, with or without
modification, are permitted provided that the following conditions
are met:

1. Redistributions of source code must retain the above copyright
   notice, this list of conditions and the following disclaimer.
2. Redistributions in binary form must reproduce the above copyright
   notice, this list of conditions and the following disclaimer in the
   documentation and/or other materials provided with the distribution.
3. All modifications to the source code must be clearly marked as
   such.  Binary redistributions based on modified source code
   must be clearly marked as modified versions in the documentation
   and/or other materials provided with the distribution.
(clause 4 removed with permission from Geoff Kuenning)
5. The name of Geoff Kuenning may not be used to endorse or promote
   products derived from this software without specific prior
   written permission.

THIS SOFTWARE IS PROVIDED BY GEOFF KUENNING AND CONTRIBUTORS ``AS IS'' AND
ANY EXPRESS OR IMPLIED WARRANTIES, INCLUDING, BUT NOT LIMITED TO, THE
IMPLIED WARRANTIES OF MERCHANTABILITY AND FITNESS FOR A PARTICULAR PURPOSE
ARE DISCLAIMED.  IN NO EVENT SHALL GEOFF KUENNING OR CONTRIBUTORS BE LIABLE
FOR ANY DIRECT, INDIRECT, INCIDENTAL, SPECIAL, EXEMPLARY, OR CONSEQUENTIAL
DAMAGES (INCLUDING, BUT NOT LIMITED TO, PROCUREMENT OF SUBSTITUTE GOODS
OR SERVICES; LOSS OF USE, DATA, OR PROFITS; OR BUSINESS INTERRUPTION)
HOWEVER CAUSED AND ON ANY THEORY OF LIABILITY, WHETHER IN CONTRACT, STRICT
LIABILITY, OR TORT (INCLUDING NEGLIGENCE OR OTHERWISE) ARISING IN ANY WAY
OUT OF THE USE OF THIS SOFTWARE, EVEN IF ADVISED OF THE POSSIBILITY OF
SUCH DAMAGE.
```
````

```text edit delete path=examples/commitlint.config.mjs
```

```text edit delete path=examples/consumer-cspell.json
```

```text edit delete path=examples/github-actions/commits.yml
```

```text edit delete path=examples/husky-net/commit-msg
```

```text edit delete path=examples/husky-net/task-runner.json
```

```text edit delete path=examples/husky/commit-msg
```

- [ ] **Step 3: Run the tests**

Run: `node --test test/readme.test.mjs`

Expected: 7 tests pass.

- [ ] **Step 4: Run everything**

Run: `npm test`, `npm run lint` and `node bin/dabay6-commit-config.mjs check`

Expected: every test passes, and neither the lint nor the check finds a problem.

- [ ] **Step 5: Commit**

Message: `docs: describe the setup, the settings and the move`

Expected: the commit is made, past the hook.

### Task 8: See it working

**Implements:** LIVE-50

**Check:** In a scratch folder with a home folder of its own, on the packed package: (1) a new repository is installed and set up, and `setup` names the files it wrote and what is left to do; (2) a commit of a file with `colour` in it is refused naming `color`, then one with a bad message is refused, then a good one is made; (3) a commit in a new worktree is refused, saying to run `npm ci`; (4) after a hook is edited, `check` refuses it, saying to run `setup`; (5) in a copy of a real repository on 1.x, moved over by the README's table, `check` passes, or names only words that repository has to settle.

After the merge, one thing is left for the owner on GitHub: `main` has no required check today, so the job "Lint,
spelling and commit messages" has to be made required there.
