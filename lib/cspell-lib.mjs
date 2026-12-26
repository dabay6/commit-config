import { createRequire } from 'node:module';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';

/** The variables cspell finds a person's settings folder by, when it loads. */
const HOMES = ['APPDATA', 'HOME', 'XDG_CONFIG_HOME'];

/** A folder that cannot exist, being below this file, so nothing is found there and nobody can put a config there. */
const NOWHERE = join(fileURLToPath(import.meta.url), 'no-settings');

/**
 * Loads cspell's library so that it finds no config in the person's home folder: it adds that one to every check, and
 * a word allowed there would pass on one machine and fail in CI. It looks the folder up only while it loads. It is
 * loaded with `require`, which does not let other code run meanwhile and see the changed variables.
 *
 * @returns {typeof import('cspell-lib')} The library.
 */
const load = () => {
  const saved = HOMES.map((name) => {
    return [name, process.env[name]];
  });

  for (const name of HOMES) {
    process.env[name] = NOWHERE;
  }

  try {
    return createRequire(import.meta.url)(fileURLToPath(import.meta.resolve('cspell-lib')));
  } finally {
    for (const [name, value] of saved) {
      if (value === undefined) {
        delete process.env[name];
      } else {
        process.env[name] = value;
      }
    }
  }
};

/** cspell's library, without the home folder's config. Every module here takes it from this one. */
export const cspell = load();
