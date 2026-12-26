import { fileSettings } from '#lib/cspell-settings.mjs';
import { readSettings } from '#lib/settings.mjs';
import { assertDictionaries } from '#lib/spelling.mjs';

/**
 * The cspell config of a repository, made from its settings file, for cspell itself and the tools that run it.
 *
 * @param {string} root - The repository's root.
 * @returns {Promise<Record<string, any>>} The config.
 * @throws {Error} When the settings file is missing or wrong, so that cspell stops and does not check with other rules.
 */
export const cspellConfig = async (root) => {
  const settings = readSettings(root);

  await assertDictionaries(settings);

  return fileSettings(settings, root);
};
