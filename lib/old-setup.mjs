import { parse } from 'jsonc-parser';
import { existsSync } from 'node:fs';
import { join } from 'node:path';

import { cspell } from '#lib/cspell-lib.mjs';
import { WRITTEN_FILES } from '#lib/written-files.mjs';

/** The files commitlint finds a config in by itself; it does not export the list. A test holds it to commitlint's. */
const COMMITLINT_FILES = [
  ...['', '.json', '.yaml', '.yml', '.js', '.cjs', '.mjs', '.ts', '.cts', '.mts'].map((end) => {
    return `.commitlintrc${end}`;
  }),
  ...['.js', '.cjs', '.mjs', '.ts', '.cts', '.mts'].map((end) => {
    return `commitlint.config${end}`;
  }),
];

/** Every file cspell or commitlint finds a config in by itself, but for the one the package writes. */
export const CONFIG_FILES = [...cspell.defaultConfigFilenames, ...COMMITLINT_FILES].filter((name) => {
  return name !== 'package.json' && !WRITTEN_FILES.has(name);
});

/**
 * What a repository has that cspell or commitlint would read in place of the package's settings.
 *
 * @param {string} root - The repository's root.
 * @param {string} manifest - The text of its `package.json`.
 * @returns {string[]} Each one, named.
 */
export const otherConfigs = (root, manifest) => {
  const keys = ['cspell', 'commitlint'].filter((key) => {
    return parse(manifest)?.[key] !== undefined;
  });

  // Where the disk takes `cspell.json` and `cSpell.json` for one file, it is there by both names.
  const files = new Map(
    CONFIG_FILES.filter((name) => {
      return existsSync(join(root, name));
    }).map((name) => {
      return [name.toLowerCase(), name];
    })
  );

  return [
    ...files.values(),
    ...keys.map((key) => {
      return `"${key}" in package.json`;
    }),
  ];
};
