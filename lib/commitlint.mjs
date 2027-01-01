import { spawnSync } from 'node:child_process';
import { createRequire } from 'node:module';
import { dirname, join } from 'node:path';

import { ACCEPTED, STAGED } from '#lib/settings.mjs';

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
 * @param {{ accepted?: string[], staged?: boolean }} [options] - The commits whose messages pass as they are, and
 *   whether the settings are the staged ones.
 * @returns {boolean} Whether every message passed.
 */
export const commitlint = (root, { helpUrl }, args, { accepted = [], staged = false } = {}) => {
  const ran = spawnSync(process.execPath, [CLI, '--config', CONFIG, '--help-url', helpUrl, ...args], {
    cwd: root,
    env: { ...process.env, [ACCEPTED]: accepted.join(' '), [STAGED]: staged ? '1' : '' },
    stdio: 'inherit',
  });

  return ran.status === 0;
};
