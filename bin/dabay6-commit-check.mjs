#!/usr/bin/env node
import { spawnSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { parseArgs } from 'node:util';

/** The prefix of every line the command prints itself. */
const NAME = 'dabay6-commit-check';

/**
 * Runs git with no shell.
 *
 * @param {...string} args - git's arguments.
 * @returns {number | null} git's exit status.
 */
const git = (...args) => {
  return spawnSync('git', args, { stdio: 'ignore' }).status;
};

/**
 * The range a GitHub Actions pull request event asks to check: every commit its head has and the base branch,
 * as fetched, does not.
 *
 * @returns {{ from: string, to: string } | undefined} The range, or nothing on any other event.
 */
const fromEvent = () => {
  if (process.env.GITHUB_EVENT_NAME !== 'pull_request') {
    return undefined;
  }

  const event = JSON.parse(readFileSync(process.env.GITHUB_EVENT_PATH ?? '', 'utf8'));

  return { from: `origin/${event.pull_request.base.ref}`, to: event.pull_request.head.sha };
};

/**
 * Checks each commit of a pull request, or of the range given, with the commitlint and the config of the folder
 * it runs in.
 *
 * @returns {number} The exit status: commitlint's, 0 with nothing to check, 1 when the range is not in the
 * checkout, 2 for a wrong argument.
 */
const main = () => {
  const { values } = parseArgs({ options: { from: { type: 'string' }, to: { type: 'string' } } });

  if ((values.from === undefined) !== (values.to === undefined)) {
    console.error(`${NAME}: give both --from and --to, or neither.`);

    return 2;
  }

  const range = values.from === undefined ? fromEvent() : { from: values.from, to: values.to };

  if (range === undefined) {
    console.info(`${NAME}: no pull request to check on a ${process.env.GITHUB_EVENT_NAME ?? 'local'} run.`);

    return 0;
  }

  const known = git('rev-parse', '--verify', '--quiet', `${range.from}^{commit}`) === 0;

  if (!(known && git('merge-base', range.from, range.to) === 0)) {
    console.error(
      `${NAME}: ${range.from} or its history in common with ${range.to} is not in this checkout: check out the whole history (fetch-depth: 0).`
    );

    return 1;
  }

  const cli = join(process.cwd(), 'node_modules', '@commitlint', 'cli', 'cli.js');
  const ran = spawnSync(process.execPath, [cli, '--from', range.from, '--to', range.to, '--verbose'], {
    stdio: 'inherit',
  });

  return ran.status ?? 1;
};

process.exitCode = main();
