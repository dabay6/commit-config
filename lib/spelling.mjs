import { cspell } from '#lib/cspell-lib.mjs';
import { isBritish } from '#lib/cspell-settings.mjs';
import { SETTINGS_FILE, SettingsError } from '#lib/settings.mjs';

/** How every check runs: with the settings it is given alone, and no guesses at near spellings. */
const OPTIONS = { generateSuggestions: false, noConfigSearch: true };

/**
 * What cspell does not accept in a text.
 *
 * @param {{ languageId?: string, text: string, uri: string }} document - The text, and the name it is checked under.
 * @param {Record<string, any>} settings - The cspell settings.
 * @returns {Promise<Record<string, any>[]>} Each issue, in order.
 * @throws {Error} When cspell could not check it.
 */
export const issuesIn = async (document, settings) => {
  const { checked, errors, issues } = await cspell.spellCheckDocument(document, OPTIONS, settings);

  if (errors?.length || !checked) {
    throw new Error(`cspell could not check ${document.uri}: ${errors?.[0]?.message ?? 'it skipped the text'}`);
  }

  return issues;
};

/**
 * The spellings cspell prefers for a refused word, such as a British-list entry's American side.
 *
 * @param {{ suggestionsEx?: { isPreferred?: boolean, word: string, wordAdjustedToMatchCase?: string }[] }} issue - What
 * cspell reported.
 * @returns {string[]} The spellings, in the case the word was written in.
 */
const preferredFor = ({ suggestionsEx = [] }) => {
  return suggestionsEx
    .filter(({ isPreferred }) => {
      return isPreferred;
    })
    .map(({ word, wordAdjustedToMatchCase }) => {
      return wordAdjustedToMatchCase ?? word;
    });
};

/**
 * A refused word as a refusal names it: with the spelling cspell prefers, or alone when cspell prefers none. For a typo
 * cspell can prefer a British spelling the check refuses too: that one gives way to its own American side.
 *
 * @param {{ suggestionsEx?: object[], text: string }} issue - What cspell reported.
 * @param {{ languageId?: string, uri: string }} document - The document the word is in, without its text.
 * @param {Record<string, any>} settings - The cspell settings.
 * @returns {Promise<string>} The word, and what to write in its place, in the case it was written in.
 */
export const describe = async (issue, document, settings) => {
  const accepted = await Promise.all(
    preferredFor(issue).map(async (word) => {
      const issues = await issuesIn({ ...document, text: word }, settings);

      return issues.length === 0 ? word : issues.flatMap(preferredFor);
    })
  );
  const preferred = [...new Set(accepted.flat())];

  return preferred.length === 0 ? issue.text : `${issue.text} (use ${preferred.join(' or ')})`;
};

/**
 * How to fix what was refused, for the kinds of word refused.
 *
 * @param {Iterable<string>} refused - The refused words.
 * @param {Record<string, any>} settings - The repository's settings.
 * @returns {string[]} The advice, one line each.
 */
export const adviceFor = (refused, { words }) => {
  const british = [];
  const others = [];

  for (const word of new Set(refused)) {
    (isBritish(word) ? british : others).push(word);
  }

  const listed = new Set(
    words.map((word) => {
      return word.toLowerCase();
    })
  );
  const useless = british.filter((word) => {
    return listed.has(word.toLowerCase());
  });
  const lines = [];

  if (british.length > 0) {
    lines.push(
      `Write the American spelling. A British one that cannot change goes in "britishWords" in ${SETTINGS_FILE}.`
    );
  }

  if (useless.length > 0) {
    lines.push(`"words" does not allow a word on the British list: ${useless.join(', ')}.`);
  }

  if (others.length > 0) {
    lines.push(`Correct a misspelled word. A name or a term goes in "words" in ${SETTINGS_FILE}.`);
  }

  return lines;
};

/**
 * Refuses settings that name a dictionary cspell does not have: cspell itself says nothing about one.
 *
 * @param {Record<string, any>} settings - The repository's settings.
 * @throws {SettingsError} When there is such a name.
 */
export const assertDictionaries = async ({ exceptions }) => {
  const named = exceptions.flatMap(({ dictionaries = [] }) => {
    return dictionaries;
  });

  if (named.length === 0) {
    return;
  }

  const { dictionaryDefinitions } = await cspell.getDefaultBundledSettingsAsync();
  const known = new Set(
    dictionaryDefinitions.map(({ name }) => {
      return name;
    })
  );
  const wrong = [...new Set(named)].filter((name) => {
    return !known.has(name);
  });

  if (wrong.length > 0) {
    throw new SettingsError(
      wrong.map((name) => {
        return `${SETTINGS_FILE}: "${name}" in "dictionaries" is not a dictionary that comes with cspell.`;
      })
    );
  }
};
