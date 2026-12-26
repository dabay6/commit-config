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

/**
 * A development dependency of the package, as `name@version` for `npm install`.
 *
 * @param {string} name - The package's name.
 * @returns {string} The name and the version the package pins.
 */
export const devVersion = (name) => {
  return `${name}@${PACKAGE.devDependencies[name]}`;
};

/**
 * Makes a scratch consumer, as the README sets one up: the package packed and installed from its tarball with
 * commitlint and cspell, the example commitlint and cspell configs, a word list holding `zorblax`, and git.
 *
 * @param {string[]} [extra] - More packages to install, as `name@version`.
 * @param {string[]} [old] - npm's arguments to install an older commitlint first; the package is then installed over
 *   it, without the commitlint and cspell the tests run on.
 * @returns {string} The consumer's folder, a git repository on `main`.
 */
export const makeConsumer = (extra = [], old = []) => {
  const folder = mkdtempSync(join(tmpdir(), 'commit-config-consumer-'));

  // npm pack runs `prepare` even with --ignore-scripts, and the test files pack at once: with husky on, they would
  // all write the repository's .husky/_ together, which fails on Windows (EBUSY).
  must('npm', ['pack', '--ignore-scripts', '--silent', '--pack-destination', folder], ROOT, {
    ...process.env,
    HUSKY: '0',
  });

  const tarball = readdirSync(folder).find((name) => {
    return name.endsWith('.tgz');
  });

  writeFileSync(join(folder, 'package.json'), `${JSON.stringify({ private: true }, null, 2)}\n`);

  const install = ['install', '--no-audit', '--no-fund', '--prefer-offline'];
  const tools = old.length > 0 ? [] : [devVersion('@commitlint/cli'), devVersion('cspell')];

  if (old.length > 0) {
    must('npm', [...install, ...old], folder);
  }

  must('npm', [...install, `./${tarball}`, ...tools, ...extra], folder);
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

  const ran = run(
    process.execPath,
    [join(folder, 'node_modules', '@commitlint', 'cli', 'cli.js'), '--edit', file],
    folder
  );

  return { output: ran.output, passed: ran.status === 0 };
};
