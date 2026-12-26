import { readFileSync } from 'node:fs';
import { join } from 'node:path';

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
