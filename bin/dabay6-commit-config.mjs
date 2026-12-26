#!/usr/bin/env node

/** The oldest Node the package runs on, as `engines` in its package.json has it. */
const OLDEST = [22, 18];

/**
 * Whether this Node is too old for the package. It is asked before anything else is loaded, since an old Node cannot
 * even read the rest.
 *
 * @returns {boolean} Whether it is.
 */
const isTooOld = () => {
  const [major, minor] = process.versions.node.split('.').map(Number);

  return major < OLDEST[0] || (major === OLDEST[0] && minor < OLDEST[1]);
};

if (isTooOld()) {
  console.error(`@dabay6/commit-config needs Node ${OLDEST.join('.')} or newer, and this is ${process.versions.node}.`);
  process.exitCode = 1;
} else {
  const { main } = await import('#lib/main.mjs');

  process.exitCode = await main(process.argv.slice(2));
}
