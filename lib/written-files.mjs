import { readFileSync } from 'node:fs';
import { join } from 'node:path';

import { textOf } from '#lib/text-of.mjs';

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
