import format from '@commitlint/format';

import { adviceFor } from '#lib/spelling.mjs';
import { refusedWords } from '#root/spell.mjs';

/**
 * commitlint's own output, and under it how to fix each kind of word the spell check refused.
 *
 * @param {object} report - What commitlint found.
 * @param {object} options - How it prints.
 * @returns {string} The output.
 */
const formatter = (report, options) => {
  const { refused, settings } = refusedWords();

  return [format(report, options), ...(refused.length === 0 ? [] : [...adviceFor(refused, settings), ''])].join('\n');
};

export default formatter;
