// cspell:ignore monkeyc
import assert from 'node:assert/strict';
import { mkdtempSync, readdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { test } from 'node:test';

import { cspell } from '#lib/cspell-lib.mjs';
import { CONFIG_FILES, otherConfigs } from '#lib/old-setup.mjs';

/** The dictionaries that come with cspell, which a settings file may name: losing one is a major release. */
const DICTIONARIES = [
  'ada',
  'al',
  'aws',
  'bash',
  'coding-compound-terms',
  'companies',
  'computing-acronyms',
  'cpp',
  'cpp-compound-words',
  'cpp-legacy',
  'cpp-refined',
  'cryptocurrencies',
  'cryptocurrencies-legacy',
  'csharp',
  'css',
  'cuda',
  'dart',
  'data-science',
  'data-science-models',
  'data-science-tools',
  'django',
  'docker',
  'dotnet',
  'elixir',
  'en-common-misspellings',
  'en-gb',
  'en-gb-common-misspellings',
  'en-us-common-misspellings',
  'en_us',
  'filetypes',
  'flutter',
  'fonts',
  'fsharp',
  'fullstack',
  'game-development',
  'gaming-terms',
  'git',
  'golang',
  'google',
  'haskell',
  'html',
  'html-symbol-entities',
  'java',
  'julia',
  'k8s',
  'kotlin',
  'latex',
  'lorem-ipsum',
  'lua',
  'makefile',
  'monkeyc',
  'networking-terms',
  'node',
  'npm',
  'php',
  'posix-errno',
  'posix-signals',
  'powershell',
  'public-licenses',
  'python',
  'python-common',
  'r',
  'ruby',
  'ruby-gems',
  'rust',
  'rust-crates',
  'scala',
  'shellscript',
  'software-term-suggestions',
  'software-terms-alternative',
  'software-tools',
  'softwareTerms',
  'sql',
  'svelte',
  'swift',
  'terraform',
  'typescript',
  'web-services',
  'zig',
];

/** The config files `check` refuses: one more is a major release. */
const CONFIGS = [
  '.cSpell.json',
  '.commitlintrc',
  '.commitlintrc.cjs',
  '.commitlintrc.cts',
  '.commitlintrc.js',
  '.commitlintrc.json',
  '.commitlintrc.mjs',
  '.commitlintrc.mts',
  '.commitlintrc.ts',
  '.commitlintrc.yaml',
  '.commitlintrc.yml',
  '.config/.cSpell.json',
  '.config/.cspell.config.cjs',
  '.config/.cspell.config.cts',
  '.config/.cspell.config.js',
  '.config/.cspell.config.json',
  '.config/.cspell.config.jsonc',
  '.config/.cspell.config.mjs',
  '.config/.cspell.config.mts',
  '.config/.cspell.config.toml',
  '.config/.cspell.config.ts',
  '.config/.cspell.config.yaml',
  '.config/.cspell.config.yml',
  '.config/.cspell.json',
  '.config/.cspell.jsonc',
  '.config/cSpell.json',
  '.config/cspell.config.cjs',
  '.config/cspell.config.cts',
  '.config/cspell.config.js',
  '.config/cspell.config.json',
  '.config/cspell.config.jsonc',
  '.config/cspell.config.mjs',
  '.config/cspell.config.mts',
  '.config/cspell.config.toml',
  '.config/cspell.config.ts',
  '.config/cspell.config.yaml',
  '.config/cspell.config.yml',
  '.config/cspell.json',
  '.config/cspell.jsonc',
  '.config/cspell.yaml',
  '.config/cspell.yml',
  '.cspell.config.cjs',
  '.cspell.config.cts',
  '.cspell.config.js',
  '.cspell.config.json',
  '.cspell.config.jsonc',
  '.cspell.config.mjs',
  '.cspell.config.mts',
  '.cspell.config.toml',
  '.cspell.config.ts',
  '.cspell.config.yaml',
  '.cspell.config.yml',
  '.cspell.json',
  '.cspell.jsonc',
  '.cspell.yaml',
  '.cspell.yml',
  '.vscode/.cspell.json',
  '.vscode/cSpell.json',
  '.vscode/cspell.json',
  'cSpell.json',
  'commitlint.config.cjs',
  'commitlint.config.cts',
  'commitlint.config.js',
  'commitlint.config.mjs',
  'commitlint.config.mts',
  'commitlint.config.ts',
  'cspell.config.cjs',
  'cspell.config.cts',
  'cspell.config.js',
  'cspell.config.json',
  'cspell.config.jsonc',
  'cspell.config.mts',
  'cspell.config.toml',
  'cspell.config.ts',
  'cspell.config.yaml',
  'cspell.config.yml',
  'cspell.json',
  'cspell.jsonc',
  'cspell.yaml',
  'cspell.yml',
];

test("cspell's dictionaries are the ones held here (SELF-3, REL-51)", async () => {
  const { dictionaryDefinitions } = await cspell.getDefaultBundledSettingsAsync();
  const names = dictionaryDefinitions.map(({ name }) => {
    return name;
  });

  assert.deepEqual([...new Set(names)].sort(), DICTIONARIES);
});

test('the config files check refuses are the ones held here (SELF-3, REL-51)', () => {
  assert.deepEqual([...CONFIG_FILES].sort(), CONFIGS);
});

test('a config is named as the disk has it, whether or not the disk ignores case (CI-51)', () => {
  const folder = mkdtempSync(join(tmpdir(), 'commit-config-case-'));

  try {
    writeFileSync(join(folder, 'cSpell.json'), '{}');
    assert.deepEqual(otherConfigs(folder, '{}'), ['cSpell.json']);

    // A second file where case matters, the same one where it does not.
    writeFileSync(join(folder, 'cspell.json'), '{}');
    assert.deepEqual(otherConfigs(folder, '{}').sort(), readdirSync(folder).sort());
  } finally {
    rmSync(folder, { force: true, recursive: true });
  }
});

test("commitlint's own list of config files is all refused (CI-51)", () => {
  const cli = createRequire(import.meta.url).resolve('@commitlint/cli/package.json');
  const load = createRequire(cli).resolve('@commitlint/load');
  const source = readFileSync(join(dirname(load), 'utils', 'load-config.js'), 'utf8');
  const [, list] = /searchPlaces: \[([\s\S]*?)\],/u.exec(source);
  const names = [...list.matchAll(/^\s*["`](?<name>[^"`]+)["`],$/gmu)].map(({ groups }) => {
    return groups.name.replace('$' + '{moduleName}', 'commitlint');
  });

  assert.ok(names.length > 10, list);
  assert.deepEqual(
    names.filter((name) => {
      return !name.startsWith('package.') && !CONFIG_FILES.includes(name);
    }),
    []
  );
});
