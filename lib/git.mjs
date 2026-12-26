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
