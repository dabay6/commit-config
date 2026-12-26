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
