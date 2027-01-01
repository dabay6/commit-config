import { join } from 'node:path';

import { git } from '#lib/git.mjs';
import { ACCEPTED } from '#lib/settings.mjs';

import local from './plugin.mjs';
import spell from './spell.mjs';

/** The commit types: Conventional Commits' own, and `wip` and `deps`. */
const TYPES = [
  'feat',
  'fix',
  'docs',
  'style',
  'refactor',
  'perf',
  'test',
  'chore',
  'ci',
  'build',
  'revert',
  'wip',
  'deps',
];

/** The sign-off GitHub writes on every commit Dependabot makes, whose body no one can change. */
const DEPENDABOT = /^Signed-off-by: dependabot\[bot\] <support@github\.com>$/mu;

/** The messages of the commits `check` accepts as they are: commitlint tells `ignores` a message, never its commit. */
const ACCEPTED_MESSAGES = (process.env[ACCEPTED] ?? '')
  .split(' ')
  .filter(Boolean)
  .map((commit) => {
    return git(process.cwd(), 'log', '-1', '--format=%B', commit)?.trim();
  });

/** The commit config: Conventional Commits with the owner's rules, spell-checked. */
const config = {
  extends: ['@commitlint/config-conventional'],
  formatter: join(import.meta.dirname, 'lib', 'formatter.mjs'),
  ignores: [
    (message) => {
      return DEPENDABOT.test(message);
    },
    (message) => {
      return ACCEPTED_MESSAGES.includes(message.trim());
    },
  ],
  // commitlint keeps one plugin object, so the package's rules go in together.
  plugins: [{ rules: { ...spell.rules, ...local.rules } }],
  rules: {
    'body-line-length': [2, 'always', [4, 80]],
    'cspell/body': [2, 'always'],
    'cspell/footer': [2, 'always'],
    'cspell/header': [2, 'always'],
    'cspell/scope': [2, 'always'],
    'cspell/subject': [2, 'always'],
    'cspell/type': [2, 'always'],
    'header-max-length': [0, 'always', 100],
    'scope-case': [2, 'always', 'kebab-case'],
    'subject-case': [2, 'never', ['pascal-case', 'upper-case']],
    'subject-full-stop': [2, 'never', '.'],
    'subject-max-length': [2, 'always', 72],
    'subject-min-length': [2, 'always', 4],
    'type-enum': [2, 'always', TYPES],
  },
};

export default config;
