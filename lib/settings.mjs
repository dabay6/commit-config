import { Ajv } from 'ajv';
import { parse, printParseErrorCode } from 'jsonc-parser';

import { git } from '#lib/git.mjs';
import { textOf } from '#lib/text-of.mjs';
import schema from '#root/settings.schema.json' with { type: 'json' };

/** The one file a repository edits. */
export const SETTINGS_FILE = 'commit-config.jsonc';

/** The variable that tells the spell check, in commitlint's own process, to read the settings as staged. */
export const STAGED = 'DABAY6_COMMIT_CONFIG_STAGED';

/** The variable that tells the config, in commitlint's own process, the commits whose messages `check` accepts. */
export const ACCEPTED = 'DABAY6_COMMIT_CONFIG_ACCEPTED';

/** What a refused commit's last line says when the settings on disk are not the ones it was checked with. */
export const UNSTAGED = `${SETTINGS_FILE} has changes that are not staged, so they were not used: stage it, then commit again.`;

/** A settings file no command can use: what is wrong with it, one line each. */
export class SettingsError extends Error {
  /**
   * Puts the problems together as the error's message.
   *
   * @param {string[]} problems - What is wrong.
   * @param {ErrorOptions} [options] - What caused it.
   */
  constructor(problems, options) {
    super(problems.join('\n'), options);
    this.name = 'SettingsError';
  }
}

/** The schema's check, which also fills in the default of each setting left out. */
const validate = new Ajv({ allErrors: true, strictTypes: false, useDefaults: true }).compile(schema);

/**
 * How many letters have to be added, dropped or changed to turn one word into another.
 *
 * @param {string} from - The first word.
 * @param {string} to - The other word.
 * @returns {number} The number of letters.
 */
const distance = (from, to) => {
  let row = Array.from({ length: to.length + 1 }, (_, index) => {
    return index;
  });

  for (const [index, letter] of [...from].entries()) {
    const next = [index + 1];

    for (const [place, other] of [...to].entries()) {
      next.push(Math.min(next[place] + 1, row[place + 1] + 1, row[place] + (letter === other ? 0 : 1)));
    }

    row = next;
  }

  return row[to.length];
};

/**
 * Says that a name is no setting, with the setting it is closest to when one is close.
 *
 * @param {string} name - The name.
 * @param {string[]} known - The settings there are in its place.
 * @returns {string} The rest of the line.
 */
const unknown = (name, known) => {
  const [closest] = known.toSorted((one, other) => {
    return distance(name, one) - distance(name, other);
  });
  const hint = distance(name, closest) <= 3 ? `did you mean "${closest}"?` : `the settings are ${known.join(', ')}.`;

  return `"${name}" is not a setting: ${hint} Or it needs a newer version of the package.`;
};

/**
 * What one finding of the schema's check means to the person who wrote the file.
 *
 * @param {import('ajv').ErrorObject} error - The finding.
 * @returns {string | undefined} The rest of the line, or nothing for one that another finding already says.
 */
const explain = ({ instancePath, keyword, message, params }) => {
  const place = instancePath.slice(1).replaceAll('/', '.');
  const inException = /^exceptions\.\d+$/u.test(place);

  if (keyword === 'additionalProperties') {
    const { properties } = inException ? schema.definitions.exception : schema;

    return unknown(params.additionalProperty, Object.keys(properties));
  }

  if (keyword === 'anyOf') {
    return `"${place}" needs at least one of "words", "britishWords" and "dictionaries".`;
  }

  if (inException && keyword === 'required') {
    return params.missingProperty === 'files' ? `"${place}" needs "files".` : undefined;
  }

  return `${place === '' ? 'the file' : `"${place}"`} ${message}.`;
};

/**
 * Reads settings from a settings file's text, with the default of each one left out.
 *
 * @param {string} text - The text: JSON that may hold comments and trailing commas.
 * @returns {Record<string, any>} The settings.
 * @throws {SettingsError} When it is not such JSON, or holds something the schema does not accept.
 */
export const parseSettings = (text) => {
  const errors = [];
  const settings = parse(text, errors, { allowTrailingComma: true });
  const [error] = errors;

  if (error !== undefined) {
    const line = text.slice(0, error.offset).split('\n').length;

    throw new SettingsError([`${SETTINGS_FILE}:${line}: this is not JSON: ${printParseErrorCode(error.error)}.`]);
  }

  if (!validate(settings)) {
    const problems = validate.errors.map(explain).filter((problem) => {
      return problem !== undefined;
    });

    throw new SettingsError(
      [...new Set(problems)].map((problem) => {
        return `${SETTINGS_FILE}: ${problem}`;
      })
    );
  }

  return settings;
};

/**
 * The settings file's text in git's index, which holds what the commit being made will.
 *
 * @param {string} root - The repository's root.
 * @returns {string | undefined} The text, or nothing when the index does not hold the file.
 */
const inIndex = (root) => {
  return git(root, 'show', `:${SETTINGS_FILE}`);
};

/**
 * A repository's settings.
 *
 * @param {string} root - The repository's root.
 * @param {boolean} [staged] - Whether to read them as staged, as the hooks do; from disk when they are not in the index.
 * @returns {Record<string, any>} The settings.
 * @throws {SettingsError} When there is no settings file, or it is wrong.
 */
export const readSettings = (root, staged = false) => {
  const text = (staged ? inIndex(root) : undefined) ?? textOf(root, SETTINGS_FILE);

  if (text === undefined) {
    throw new SettingsError([
      `${SETTINGS_FILE} is missing: run \`npx --no-install dabay6-commit-config setup\` in the repository's root.`,
    ]);
  }

  return parseSettings(text);
};

/**
 * Whether the settings file on disk says something else than the one in git's index.
 *
 * @param {string} root - The repository's root.
 * @returns {boolean} Whether they differ. A file the index does not hold does not.
 */
export const hasUnstagedSettings = (root) => {
  return (git(root, 'diff', '--name-only', '--', SETTINGS_FILE) ?? '') !== '';
};
