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
const TURNED_OFF = /(\bc?spell(?:-?checker)?::?)\s*disable(?!-line|-next)\b(?!-)[\s\S]*?(?:(?<on>\1\s*enable\b)|$)/giu;

/** The errors of reading a file that is gone, a folder in its place or a file in its folder's included. */
const GONE = new Set(['EISDIR', 'ENOENT', 'ENOTDIR']);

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
    if (GONE.has(error.code)) {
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
  for (const { groups, index } of text.matchAll(TURNED_OFF)) {
    if (groups.on === undefined) {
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
