import dabay6 from '@dabay6/eslint-config';

/** The plain-JavaScript preset, with the style rules Biome owns turned off. */
export default [...dabay6.configs.base, ...dabay6.configs.biomeCompat, { ignores: ['node_modules/**'] }];
