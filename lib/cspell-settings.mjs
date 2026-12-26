// cspell:ignore cancelled COLOUR IDREF
import base from '#root/cspell-base.json' with { type: 'json' };
import commit from '#root/cspell-commit.json' with { type: 'json' };

/** The files no repository spell-checks: written by tools, or lists of odd words. */
const COMMON_SKIPS = [
  '**/node_modules/**',
  '**/package-lock.json',
  '**/npm-shrinkwrap.json',
  '**/yarn.lock',
  '**/pnpm-lock.yaml',
  '**/Cargo.lock',
  '**/uv.lock',
  '**/poetry.lock',
  '**/CHANGELOG.md',
  '**/.gitignore',
  '**/*.DotSettings',
  '/commit-config.jsonc',
];

/** GitHub's own spellings, allowed everywhere: its `cancelled()`, others' `is_cancelled()`, and its status value. */
const GITHUB_NAMES = [String.raw`/\b(?:is_)?cancelled\(\)/g`, "/'cancelled'/g"];

/** cspell's patterns that skip these attributes' values in HTML and Vue; each is made to match nothing. */
const CHECKED_ATTRIBUTES = ['HTML-class', 'HTML-id', 'HTML-IDREF-for'].map((name) => {
  return { name, pattern: '/(?!)/g' };
});

/** More places than any check finds, so that cspell reports every one. */
const EVERY_PLACE = 1_000_000;

/** The British list's words, in lower case. */
const BRITISH = new Set(
  base.flagWords.map((entry) => {
    return entry.split('->')[0];
  })
);

/**
 * Whether a word is on the British list.
 *
 * @param {string} word - The word, in any case.
 * @returns {boolean} Whether it is.
 */
export const isBritish = (word) => {
  return BRITISH.has(word.toLowerCase());
};

/**
 * Whether an entry of `britishWords` is a plain word, and not a fixed name such as `!COLOUR`.
 *
 * @param {string} entry - The entry.
 * @returns {boolean} Whether it holds only letters and apostrophes.
 */
const isPlain = (entry) => {
  return /^[\p{L}'’]+$/u.test(entry);
};

/**
 * The pattern that allows a fixed name exactly as written, and nothing it is only a part of.
 *
 * @param {string} name - The name.
 * @returns {string} The pattern, as cspell reads one.
 */
const exactly = (name) => {
  const escaped = name.replaceAll(/[$()*+./?[\\\]^{|}]/gu, String.raw`\$&`);

  return String.raw`/(?<!\w)${escaped}(?!\w)/g`;
};

/**
 * The cspell settings that allow British words a repository has to keep.
 *
 * @param {string[]} [entries] - The entries of a `britishWords`.
 * @returns {{ ignoreRegExpList: string[], ignoreWords: string[] }} The settings.
 */
const keeping = (entries = []) => {
  return {
    ignoreRegExpList: entries
      .filter((entry) => {
        return !isPlain(entry);
      })
      .map(exactly),
    ignoreWords: entries.filter(isPlain),
  };
};

/**
 * A path pattern of the settings file's as cspell takes one: from the repository's root, whatever folder it runs in.
 *
 * @param {string} root - The repository's root.
 * @returns {(pattern: string) => { glob: string, root: string }} What turns a pattern into cspell's form.
 */
const fromRoot = (root) => {
  return (pattern) => {
    return { glob: pattern.startsWith('/') ? pattern : `/${pattern}`, root };
  };
};

/**
 * The cspell settings both messages and files are checked with.
 *
 * @param {Record<string, any>} settings - The repository's settings.
 * @returns {Record<string, any>} The settings.
 */
const shared = ({ allowBritish, britishWords, words }) => {
  const kept = keeping(britishWords);

  return {
    flagWords: allowBritish ? [] : base.flagWords,
    ignoreRegExpList: [...GITHUB_NAMES, ...kept.ignoreRegExpList],
    ignoreWords: kept.ignoreWords,
    language: allowBritish ? 'en,en-GB' : base.language,
    maxDuplicateProblems: EVERY_PLACE,
    maxNumberOfProblems: EVERY_PLACE,
    version: base.version,
    words: [...base.words, ...words, ...(allowBritish ? BRITISH : [])],
  };
};

/**
 * The cspell settings a repository's files are checked with: the one place that says what a file may contain.
 *
 * @param {Record<string, any>} settings - The repository's settings.
 * @param {string} root - The repository's root.
 * @returns {Record<string, any>} The settings, as a cspell config holds them.
 */
export const fileSettings = (settings, root) => {
  return {
    ...shared(settings),
    ignorePaths: [...COMMON_SKIPS, ...settings.skip].map(fromRoot(root)),
    overrides: settings.exceptions.map(({ britishWords, dictionaries = [], files, words = [] }) => {
      return { ...keeping(britishWords), dictionaries, filename: files.map(fromRoot(root)), words };
    }),
    patterns: CHECKED_ATTRIBUTES,
  };
};

/**
 * The cspell settings a repository's commit messages are checked with: the same words, and the patterns that leave code,
 * links, paths and hashes unchecked.
 *
 * @param {Record<string, any>} settings - The repository's settings.
 * @returns {Record<string, any>} The settings.
 */
export const messageSettings = (settings) => {
  const common = shared(settings);

  return { ...common, ignoreRegExpList: [...common.ignoreRegExpList, ...commit.ignoreRegExpList] };
};
