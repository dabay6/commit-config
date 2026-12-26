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
