import { join } from 'node:path';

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

/** The commit config: Conventional Commits with the owner's rules, spell-checked. */
const config = {
  extends: ['@commitlint/config-conventional'],
  formatter: join(import.meta.dirname, 'lib', 'formatter.mjs'),
  ignores: [
    (message) => {
      return DEPENDABOT.test(message);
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
