import { parseArgs } from 'node:util';

import { rootOf } from '#lib/git.mjs';
import { hooks } from '#lib/hooks.mjs';
import { hasUnstagedSettings, SettingsError, UNSTAGED } from '#lib/settings.mjs';

/** The prefix of the command's own errors. */
const NAME = 'dabay6-commit-config';

/** How the command is used, printed for wrong arguments. */
const USAGE = `Usage: ${NAME} <command>
  setup                            write the package's files and say what is left to do
  check [--from <rev> --to <rev>]  check the setup, every file, and a pull request's messages, or a range's
  message <file>                   check the message in a file (the commit-msg hook)
  staged                           spell-check the files in the commit being made (the pre-commit hook)
  hooks                            tell git to run the hooks (the prepare script)`;

/** Wrong arguments. */
class UsageError extends Error {
  /**
   * Says what is wrong with the arguments.
   *
   * @param {string} message - What is wrong with them.
   * @param {ErrorOptions} [options] - What caused it.
   */
  constructor(message, options) {
    super(message, options);
    this.name = 'UsageError';
  }
}

/**
 * Reads the arguments a command got.
 *
 * @param {string[]} args - The arguments after the command.
 * @param {string[]} options - The options it takes, each with a value.
 * @param {number} count - How many arguments it takes that are not options.
 * @returns {{ positionals: string[], values: Record<string, string> }} The arguments.
 * @throws {UsageError} When they are not what it takes.
 */
const read = (args, options, count) => {
  let parsed;

  try {
    parsed = parseArgs({
      allowPositionals: true,
      args,
      options: Object.fromEntries(
        options.map((name) => {
          return [name, { type: 'string' }];
        })
      ),
    });
  } catch (error) {
    throw new UsageError(error.message, { cause: error });
  }

  if (parsed.positionals.length !== count) {
    throw new UsageError(`expected ${count} arguments, got ${parsed.positionals.length}`);
  }

  return parsed;
};

/**
 * Each command: it takes the arguments after its name and the repository's root, and says whether all is well. Each
 * loads its own code, since every commit waits for two of them and cspell takes a while to load.
 */
const COMMANDS = {
  check: async (args, root) => {
    const { values } = read(args, ['from', 'to'], 0);

    if ((values.from === undefined) !== (values.to === undefined)) {
      throw new UsageError('give both --from and --to, or neither');
    }

    const { check } = await import('#lib/check.mjs');

    return check(root, values.from === undefined ? undefined : values);
  },
  message: async (args, root) => {
    const [file] = read(args, [], 1).positionals;
    const { checkMessage } = await import('#lib/messages.mjs');

    return checkMessage(root, file);
  },
  setup: async (args, root) => {
    read(args, [], 0);

    const { setup } = await import('#lib/setup.mjs');

    return setup(root);
  },
  staged: async (args, root) => {
    read(args, [], 0);

    const { checkStaged } = await import('#lib/staged.mjs');

    return checkStaged(root);
  },
};

/** The commands the hooks run, which read the settings as staged. */
const HOOK_COMMANDS = ['message', 'staged'];

/**
 * Runs the command.
 *
 * @param {string[]} args - Its arguments.
 * @returns {Promise<number>} The exit status: 0 when all is well, 1 when something was refused, 2 for wrong arguments.
 */
export const main = async ([command, ...args]) => {
  if (command === 'hooks' && args.length === 0) {
    return hooks();
  }

  if (!Object.hasOwn(COMMANDS, command ?? '')) {
    console.error(USAGE);

    return 2;
  }

  const root = rootOf(process.cwd());

  if (root === undefined) {
    console.error(`${NAME}: this is not a git checkout.`);

    return 1;
  }

  try {
    return (await COMMANDS[command](args, root)) ? 0 : 1;
  } catch (error) {
    if (error instanceof UsageError) {
      console.error(`${NAME}: ${error.message}.\n${USAGE}`);

      return 2;
    }

    if (error instanceof SettingsError) {
      console.error(error.message);

      if (HOOK_COMMANDS.includes(command) && hasUnstagedSettings(root)) {
        console.error(UNSTAGED);
      }

      return 1;
    }

    throw error;
  }
};
