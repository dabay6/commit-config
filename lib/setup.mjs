import { applyEdits, modify, parse } from 'jsonc-parser';
import { chmodSync, existsSync, mkdirSync, readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';

import { git } from '#lib/git.mjs';
import { turnOn, turnsHooksOn } from '#lib/hooks.mjs';
import { otherConfigs } from '#lib/old-setup.mjs';
import { SETTINGS_FILE } from '#lib/settings.mjs';
import { textOf } from '#lib/text-of.mjs';
import { HOOKS, HOOKS_FOLDER, isCurrent, isForeign, template, WRITTEN_FILES } from '#lib/written-files.mjs';

/** The README's section for a repository that has an older setup. */
const MOVING = 'https://github.com/dabay6/commit-config#moving-onto-the-package';

/** What `prepare` runs. */
const PREPARE = 'dabay6-commit-config hooks';

/** The settings file of a repository that has none yet. */
const FIRST_SETTINGS = `{
  "$schema": "./node_modules/@dabay6/commit-config/settings.schema.json"
}
`;

/**
 * The line ending a text uses.
 *
 * @param {string} text - The text.
 * @returns {string} Windows' own when the text has one, a line feed otherwise.
 */
const lineEnd = (text) => {
  return text.includes('\r\n') ? '\r\n' : '\n';
};

/**
 * What a repository's `package.json` becomes, its own layout kept.
 *
 * @param {string} text - What it holds.
 * @returns {string | undefined} What it becomes, or nothing when its `prepare` is the repository's own.
 */
const withPrepare = (text) => {
  const prepare = parse(text)?.scripts?.prepare;

  if (prepare !== undefined && prepare !== 'husky') {
    return turnsHooksOn(prepare) ? text : undefined;
  }

  const [, indent = '  '] = /^([\t ]+)"/mu.exec(text) ?? [];
  const formattingOptions = { eol: lineEnd(text), insertSpaces: !indent.includes('\t'), tabSize: indent.length };

  return applyEdits(text, modify(text, ['scripts', 'prepare'], PREPARE, { formattingOptions }));
};

/**
 * What a repository's `.gitignore` becomes, so that git ignores what npm installs.
 *
 * @param {string} root - The repository's root.
 * @returns {string} What it becomes; what it holds, when that is enough.
 */
const withIgnored = (root) => {
  const text = textOf(root, '.gitignore') ?? '';

  if (git(root, 'check-ignore', '--quiet', 'node_modules/any') !== undefined) {
    return text;
  }

  const end = lineEnd(text);

  return `${text}${text === '' || text.endsWith('\n') ? '' : end}node_modules/${end}`;
};

/**
 * Marks the hooks executable, on disk and in git's index, which stages them.
 *
 * @param {string} root - The repository's root.
 * @returns {boolean} Whether that changed the index.
 * @throws {Error} When git could not stage them.
 */
const makeExecutable = (root) => {
  const before = git(root, 'ls-files', '--stage', '--', ...HOOKS);

  for (const path of HOOKS) {
    chmodSync(join(root, path), 0o755);
  }

  if (git(root, 'update-index', '--add', '--chmod=+x', '--', ...HOOKS) === undefined) {
    throw new Error(`git could not stage the hooks in ${HOOKS_FOLDER}.`);
  }

  return git(root, 'ls-files', '--stage', '--', ...HOOKS) !== before;
};

/**
 * Whether a workflow of the repository runs the check.
 *
 * @param {string} root - The repository's root.
 * @returns {boolean} Whether one does.
 */
const isInWorkflow = (root) => {
  const folder = join(root, '.github', 'workflows');

  return (
    existsSync(folder) &&
    readdirSync(folder, { withFileTypes: true }).some((entry) => {
      return (
        entry.isFile() && /dabay6-commit-config(?:\.mjs)? check/u.test(readFileSync(join(folder, entry.name), 'utf8'))
      );
    })
  );
};

/**
 * What is left for a person, once setup has done its part.
 *
 * @param {string} root - The repository's root.
 * @param {string} manifest - The text of its `package.json`.
 * @param {string[]} changed - The files setup wrote or changed.
 * @returns {string[]} The lines.
 */
const remaining = (root, manifest, changed) => {
  const old = [...otherConfigs(root, manifest), ...(existsSync(join(root, '.husky')) ? ['.husky/'] : [])];
  const lines = ['', 'Left to do:'];

  if (changed.length > 0) {
    const others = changed.filter((path) => {
      return path !== 'package.json';
    });

    lines.push(`- Commit ${[...others, 'package.json', 'package-lock.json'].join(', ')}.`);
  }

  if (old.length > 0) {
    lines.push(`- Move the old setup (${old.join(', ')}) over, then delete it: ${MOVING}`);
  }

  if (!isInWorkflow(root)) {
    lines.push(
      '- Add these steps to a job that runs on pull requests. Leave out what the job already does, but its checkout',
      '  needs "fetch-depth: 0":',
      '',
      template('ci-steps.yml')
    );
  }

  lines.push('- On GitHub, make the job that runs the check a required check on the default branch.');

  return lines;
};

/**
 * The `setup` command: writes the package's files into a repository, turns its hooks on, and says what is left to do.
 * It looks at everything first and writes last, and deletes nothing.
 *
 * @param {string} root - The repository's root.
 * @returns {boolean} Whether it could.
 */
export const setup = (root) => {
  const manifest = textOf(root, 'package.json');

  if (manifest === undefined) {
    console.error(`There is no package.json in ${root}: install the package there first.`);

    return false;
  }

  const foreign = [...WRITTEN_FILES.keys()].filter((path) => {
    return isForeign(root, path);
  });

  if (foreign.length > 0) {
    console.error(
      `Nothing was changed. The package writes ${foreign.join(', ')}, and this repository has its own: move or delete it, then run setup again.`
    );

    return false;
  }

  const prepared = withPrepare(manifest);
  const wanted = new Map([
    ...WRITTEN_FILES,
    ['.gitignore', withIgnored(root)],
    ['package.json', prepared ?? manifest],
    [SETTINGS_FILE, textOf(root, SETTINGS_FILE) ?? FIRST_SETTINGS],
  ]);
  const changed = [...wanted.keys()].filter((path) => {
    return WRITTEN_FILES.has(path) ? !isCurrent(root, path) : (textOf(root, path) ?? '') !== wanted.get(path);
  });

  mkdirSync(join(root, HOOKS_FOLDER), { recursive: true });

  for (const path of changed) {
    writeFileSync(join(root, path), wanted.get(path));
  }

  const staged = makeExecutable(root);
  const turned = turnOn(root);

  console.info(
    [
      ...changed.map((path) => {
        return `Wrote ${path}.`;
      }),
      ...(staged ? [`Staged ${HOOKS.join(' and ')}, marked as executable.`] : []),
      ...(turned ? [`Turned the hooks on in this clone: git runs them from ${HOOKS_FOLDER}.`] : []),
      ...(changed.length === 0 && !staged && !turned ? ['Nothing to change: the setup is in place.'] : []),
      ...(prepared === undefined ? [`Add "${PREPARE}" to "prepare" in package.json, which runs something else.`] : []),
      ...remaining(root, manifest, changed),
    ].join('\n')
  );

  return true;
};
