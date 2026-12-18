import { readSettings, spellCheckDocument } from 'cspell-lib';
import { spawnSync } from 'node:child_process';
import { join, resolve, sep } from 'node:path';
import { pathToFileURL } from 'node:url';

/** The parts of a message the spell check reads, as commitlint parses them. */
const PARTS = ['type', 'scope', 'subject', 'header', 'body', 'footer'];

/** The commit settings: the base settings, and the patterns that leave code, links, paths and hashes unchecked. */
const COMMIT_SETTINGS = new URL('./cspell-commit.json', import.meta.url);

/** The name a message is checked under, in the folder commitlint runs in, so cspell finds that folder's config. */
const MESSAGE_NAME = 'COMMIT_EDITMSG';

/** The commit settings and the place the config search stops, read once for every rule of a run. */
let context;

/**
 * The repository a folder is in, or the folder itself outside one: the consumer's config search stops there, so a
 * config above the repository never changes a verdict.
 *
 * @param {string} folder - The folder commitlint runs in.
 * @returns {string} The folder the search stops at.
 */
const searchRoot = (folder) => {
  const ran = spawnSync('git', ['rev-parse', '--show-toplevel'], { cwd: folder, encoding: 'utf8' });

  return ran.status === 0 ? resolve(ran.stdout.trim()) : folder;
};

/**
 * Reads the commit settings and finds where the config search stops, the first time a rule asks.
 *
 * @returns {Promise<{ folder: string, settings: object, stop: URL }>} The folder commitlint runs in, the
 * commit settings, and the folder the search stops at, as a URL.
 */
const loadContext = () => {
  if (context === undefined) {
    const folder = process.cwd();

    context = readSettings(COMMIT_SETTINGS).then((settings) => {
      return {
        folder,
        settings,
        stop: pathToFileURL(`${searchRoot(folder)}${sep}`),
      };
    });
  }

  return context;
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
 * What cspell does not accept in a text, with the commit settings merged under the consumer's own config.
 *
 * @param {string} text - The text.
 * @returns {Promise<object[]>} Each issue cspell reported, in order.
 * @throws {Error} When cspell could not load the config, or the consumer's config skips the message, so the text
 * went unchecked.
 */
const issuesIn = async (text) => {
  const { folder, settings, stop } = await loadContext();
  const { checked, errors, issues } = await spellCheckDocument(
    { languageId: 'plaintext', text, uri: pathToFileURL(join(folder, MESSAGE_NAME)).href },
    { generateSuggestions: false, stopConfigSearchAt: [stop] },
    settings
  );

  if (errors?.length) {
    throw new Error(`The spell check could not load the cspell config: ${errors[0].message}`);
  }

  if (!checked) {
    throw new Error("The repository's cspell config skips the commit message, so the spell check could not check it");
  }

  return issues;
};

/**
 * A refused word as the refusal names it: with the spelling cspell prefers, or alone when cspell prefers none. For a
 * typo cspell can prefer a British spelling the check refuses too: that one gives way to its own American side.
 *
 * @param {{ suggestionsEx?: object[], text: string }} issue - What cspell reported.
 * @returns {Promise<string>} The word, and what to write in its place, in the case it was written in.
 */
const describe = async (issue) => {
  const accepted = await Promise.all(
    preferredFor(issue).map(async (word) => {
      const issues = await issuesIn(word);

      return issues.length === 0 ? word : issues.flatMap(preferredFor);
    })
  );
  const preferred = [...new Set(accepted.flat())];

  return preferred.length === 0 ? issue.text : `${issue.text} (use ${preferred.join(' or ')})`;
};

/**
 * The words cspell does not accept in a part of the message.
 *
 * @param {string | null | undefined} text - The part of the message.
 * @returns {Promise<string[]>} Each word cspell refused, in order, as the refusal names it.
 * @throws {Error} When the text went unchecked.
 */
const misspelled = async (text) => {
  if (!text) {
    return [];
  }

  const issues = await issuesIn(text);

  return Promise.all(issues.map(describe));
};

/**
 * A rule that spell-checks one part of the message.
 *
 * @param {string} part - The part, as commitlint parses it.
 * @returns {(parsed: Record<string, string | null>) => Promise<[boolean, string?]>} The rule.
 */
const rule = (part) => {
  return async (parsed) => {
    let words;

    try {
      words = await misspelled(parsed[part]);
    } catch (error) {
      return [false, error.message];
    }

    return words.length === 0 ? [true] : [false, `Spelling error found in ${part}: ${words.join(', ')}`];
  };
};

/** The spell check's rules, `cspell/<part>`, as a commitlint plugin. */
const plugin = {
  rules: Object.fromEntries(
    PARTS.map((part) => {
      return [`cspell/${part}`, rule(part)];
    })
  ),
};

export default plugin;
