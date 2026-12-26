import { existsSync, mkdirSync, symlinkSync } from 'node:fs';
import { join } from 'node:path';

/** The repository's root, which is the package. */
const ROOT = join(import.meta.dirname, '..');

/** Where a repository that installs the package has it, and where the hooks look for it. */
const INSTALLED = join(ROOT, 'node_modules', '@dabay6', 'commit-config');

/** Whether npm runs this to pack or publish the package, which needs no link. */
const PACKING = process.env.npm_command === 'pack' || process.env.npm_command === 'publish';

if (!PACKING && !existsSync(INSTALLED)) {
  mkdirSync(join(INSTALLED, '..'), { recursive: true });
  // On Windows only a junction can be made without special rights; elsewhere its type is not looked at.
  symlinkSync(ROOT, INSTALLED, 'junction');
}
