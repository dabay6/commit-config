import { parse } from 'jsonc-parser';

import { checkFiles, readFromDisk, trackedFiles } from '#lib/files.mjs';
import { git } from '#lib/git.mjs';
import { hooksPath, turnsHooksOn } from '#lib/hooks.mjs';
import { checkMessages } from '#lib/messages.mjs';
import { otherConfigs } from '#lib/old-setup.mjs';
import { readSettings, SettingsError } from '#lib/settings.mjs';
import { adviceFor, assertDictionaries } from '#lib/spelling.mjs';
import { textOf } from '#lib/text-of.mjs';
import { HOOKS, HOOKS_FOLDER, isCurrent, WRITTEN_FILES } from '#lib/written-files.mjs';
import manifest from '#root/package.json' with { type: 'json' };

/** What a person runs to put the written files right. */
const SETUP = 'npx --no-install dabay6-commit-config setup';

/**
 * What is wrong with a repository's setup, beside its settings.
 *
 * @param {string} root - The repository's root.
 * @returns {string[]} Each problem, as a line.
 */
const setupProblems = (root) => {
  const problems = [];
  const own = textOf(root, 'package.json') ?? '{}';

  for (const path of WRITTEN_FILES.keys()) {
    if (!isCurrent(root, path)) {
      problems.push(
        `${path} is not what ${manifest.name} ${manifest.version} writes: run "${SETUP}" and commit the result.`
      );
    }
  }

  for (const path of HOOKS) {
    if (!git(root, 'ls-files', '--stage', '--', path)?.startsWith('100755 ')) {
      problems.push(`${path} is not an executable file in git: run "${SETUP}" and commit the result.`);
    }
  }

  if (!turnsHooksOn(parse(own)?.scripts?.prepare)) {
    problems.push('"prepare" in package.json does not turn the hooks on: add "dabay6-commit-config hooks" to it.');
  }

  for (const name of otherConfigs(root, own)) {
    problems.push(`${name} is not read by ${manifest.name}: move what it holds to commit-config.jsonc and delete it.`);
  }

  if (!process.env.CI && hooksPath(root) !== HOOKS_FOLDER) {
    problems.push(`git does not run the hooks in ${HOOKS_FOLDER} in this clone: run \`npm ci\`.`);
  }

  return problems;
};

/**
 * A repository's settings, when they can be used.
 *
 * @param {string} root - The repository's root.
 * @returns {Promise<{ problems: string[], settings?: Record<string, any> }>} The settings, or what is wrong with them.
 */
const usableSettings = async (root) => {
  try {
    const settings = readSettings(root);

    await assertDictionaries(settings);

    return { problems: [], settings };
  } catch (error) {
    if (error instanceof SettingsError) {
      return { problems: [error.message] };
    }

    throw error;
  }
};

/**
 * Spell-checks every file git tracks, and says how many it checked.
 *
 * @param {string} root - The repository's root.
 * @param {Record<string, any>} settings - The repository's settings.
 * @returns {Promise<boolean>} Whether they all passed.
 */
const checkEveryFile = async (root, settings) => {
  const files = trackedFiles(root);
  const { checked, problems, refused, skipped } = await checkFiles(root, settings, files, readFromDisk);

  console.info(`Files checked: ${checked}, skipped: ${skipped}, problems: ${problems.length}.`);

  if (checked === 0 && skipped > 0) {
    console.info('"skip" in commit-config.jsonc leaves no file to check, and the spell check is always on.');

    return false;
  }

  if (problems.length > 0) {
    console.info([...problems, '', ...adviceFor(refused, settings)].join('\n'));
  }

  return problems.length === 0;
};

/**
 * The `check` command, run in CI: checks the setup, every file, and a pull request's messages, always all three.
 *
 * @param {string} root - The repository's root.
 * @param {{ from: string, to: string } | undefined} range - The range of commits given by hand.
 * @returns {Promise<boolean>} Whether all is well.
 */
export const check = async (root, range) => {
  const { problems, settings } = await usableSettings(root);

  problems.push(...setupProblems(root));
  console.info([`Setup problems: ${problems.length}.`, ...problems].join('\n'));

  if (settings === undefined) {
    console.info('Files and messages: not checked, since the settings cannot be used.');

    return false;
  }

  const filesPassed = await checkEveryFile(root, settings);
  const messagesPassed = checkMessages(root, settings, range);

  return problems.length === 0 && filesPassed && messagesPassed;
};
