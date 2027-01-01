// cspell:ignore colour
import assert from 'node:assert/strict';
import { mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { after, before, test } from 'node:test';

import { command, configure, IDENTITY, LOCAL, makeConsumer, must } from './helpers.mjs';

/** A scratch repository set up as the README says, whose git history the tests build. */
const FOLDER = makeConsumer();

after(() => {
  return rmSync(FOLDER, { force: true, recursive: true });
});

/**
 * Runs git in the repository.
 *
 * @param {...string} args - git's arguments.
 * @returns {string} What git printed.
 */
const git = (...args) => {
  return must('git', [...IDENTITY, ...args], FOLDER, LOCAL);
};

/**
 * Commits with a message and no change, skipping any hook.
 *
 * @param {string} message - The message.
 */
const commit = (message) => {
  git('commit', '--allow-empty', '--no-verify', '--quiet', '-m', message);
};

/** @returns {string} The commit checked out. */
const head = () => {
  return git('rev-parse', 'HEAD').trim();
};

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
};

before(() => {
  git('add', '--all');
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
  const { output, status } = check([], pullRequest('main', head()));

  assert.equal(status, 0, output);
});

test('a refused commit fails the check and is named in its output (CHECK-2, CHECK-6)', () => {
  commit('Add the thing without a type');

  try {
    const { output, status } = check([], pullRequest('main', head()));

    assert.notEqual(status, 0, output);
    assert.ok(output.includes('Add the thing without a type'), output);
    assert.ok(output.includes('[type-empty]'), output);
  } finally {
    git('reset', '--hard', '--quiet', 'HEAD~1');
  }
});

test('a commit in acceptedCommits passes as it is and is named, and any other refused commit still fails', () => {
  const start = head();

  commit('Add the old thing without a type\n\nIts body.');

  const old = head();

  try {
    configure(FOLDER, { acceptedCommits: [old] });

    const accepted = check([], pullRequest('main', head()));

    assert.equal(accepted.status, 0, accepted.output);
    assert.ok(accepted.output.includes(`by "acceptedCommits" in commit-config.jsonc: ${old}.`), accepted.output);

    commit('Add the new thing without a type');

    const { output, status } = check([], pullRequest('main', head()));

    assert.equal(status, 1, output);
    assert.ok(output.includes('Add the new thing without a type'), output);
    assert.match(output, /Add the old thing without a type\s+Its body\.\s+✔/u);
  } finally {
    git('reset', '--hard', '--quiet', start);
  }
});

test('an accepted commit outside the range checked accepts nothing in it', () => {
  const start = head();

  git('switch', '--quiet', '-c', 'elsewhere');
  commit('fix: make the next commit another one than the one on topic');
  commit('Add the thing without a type');

  const elsewhere = head();

  git('switch', '--quiet', 'topic');
  commit('Add the thing without a type');

  try {
    configure(FOLDER, { acceptedCommits: [elsewhere] });

    const { output, status } = check([], pullRequest('main', head()));

    assert.equal(status, 1, output);
    assert.ok(!output.includes('Accepted as they are'), output);
  } finally {
    git('reset', '--hard', '--quiet', start);
  }
});

test('any other event prints one line naming it and exits 0 (CHECK-3)', () => {
  const { output, status } = check([], { GITHUB_EVENT_NAME: 'push' });

  assert.equal(status, 0, output);
  assert.ok(output.includes('push'), output);
});

test('a base branch missing from the checkout fails with one line asking for the whole history (CHECK-5)', () => {
  const { output, status } = check([], pullRequest('gone', head()));

  assert.equal(status, 1, output);
  assert.ok(output.includes('fetch-depth: 0'), output);
});

test('a head with no history in common with the base fails the same way (CHECK-5)', () => {
  git('switch', '--quiet', '--orphan', 'lonely');
  git('checkout', 'topic', '--', '.');
  commit('fix: start a history of its own');

  try {
    const { output, status } = check([], pullRequest('main', head()));

    assert.equal(status, 1, output);
    assert.ok(output.includes('fetch-depth: 0'), output);
  } finally {
    git('switch', '--quiet', 'topic');
  }
});

test('--from and --to check that range in any CI, and one without the other is refused (CI-51, CI-54)', () => {
  const ranged = check(['--from', 'origin/main', '--to', 'topic'], { GITHUB_EVENT_NAME: 'push' });

  assert.equal(ranged.status, 0, ranged.output);
  assert.ok(ranged.output.includes('Messages to check: 2.'), ranged.output);

  const half = check(['--from', 'origin/main']);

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
      return text.replaceAll(/\r?\n/gu, '\r\n');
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
