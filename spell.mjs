import { join } from 'node:path';
import { pathToFileURL } from 'node:url';

import { messageSettings } from '#lib/cspell-settings.mjs';
import { rootOf } from '#lib/git.mjs';
import { readSettings, STAGED } from '#lib/settings.mjs';
import { describe, issuesIn } from '#lib/spelling.mjs';

/** The parts of a message the spell check reads, as commitlint parses them. */
const PARTS = ['type', 'scope', 'subject', 'header', 'body', 'footer'];

/** The name a message is checked under, in the repository's root. */
const MESSAGE_NAME = 'COMMIT_EDITMSG';

/** The words refused so far, in every message of the run. */
const REFUSED = [];

/** The repository's settings and what cspell takes from them, read once for every rule of a run. */
let context;

/**
 * Reads the repository's settings, the first time a rule asks.
 *
 * @returns {{ config: Record<string, any>, document: object, settings: Record<string, any> }} The cspell settings, the
 * document a message is checked as, and the repository's settings.
 */
const loadContext = () => {
  if (context === undefined) {
    const root = rootOf(process.cwd()) ?? process.cwd();
    const settings = readSettings(root, process.env[STAGED] === '1');

    context = {
      config: messageSettings(settings),
      document: { languageId: 'plaintext', uri: pathToFileURL(join(root, MESSAGE_NAME)).href },
      settings,
    };
  }

  return context;
};

/**
 * The words the spell check refused in this run, for the advice under commitlint's output.
 *
 * @returns {{ refused: string[], settings: Record<string, any> }} The words, and the repository's settings.
 */
export const refusedWords = () => {
  return { refused: REFUSED, settings: loadContext().settings };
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

  const { config, document } = loadContext();
  const issues = await issuesIn({ ...document, text }, config);

  for (const issue of issues) {
    REFUSED.push(issue.text);
  }

  return Promise.all(
    issues.map((issue) => {
      return describe(issue, document, config);
    })
  );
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
