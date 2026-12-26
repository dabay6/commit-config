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
