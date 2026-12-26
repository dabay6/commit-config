import { checkFiles, readFromIndex, stagedFiles } from '#lib/files.mjs';
import { UNSTAGED } from '#lib/messages.mjs';
import { hasUnstagedSettings, readSettings } from '#lib/settings.mjs';
import { adviceFor, assertDictionaries } from '#lib/spelling.mjs';

/**
 * The `staged` command, run by the pre-commit hook: spell-checks the files in the commit being made, as staged.
 *
 * @param {string} root - The repository's root.
 * @returns {Promise<boolean>} Whether they all passed.
 */
export const checkStaged = async (root) => {
  const settings = readSettings(root, true);

  await assertDictionaries(settings);

  const { problems, refused } = await checkFiles(root, settings, stagedFiles(root), readFromIndex);

  if (problems.length === 0) {
    return true;
  }

  console.error([...problems, '', ...adviceFor(refused, settings)].join('\n'));

  if (hasUnstagedSettings(root)) {
    console.error(UNSTAGED);
  }

  return false;
};
