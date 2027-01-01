# Changelog

## [2.1.0](https://github.com/dabay6/commit-config/compare/commit-config-v2.0.0...commit-config-v2.1.0) (2027-01-01)


### Features

* accept the messages of listed old commits ([166868c](https://github.com/dabay6/commit-config/commit/166868cee33434e258cc8ffe9ad8a8f87a666079))
* accept the messages of listed old commits ([c72ada1](https://github.com/dabay6/commit-config/commit/c72ada1ad0e241887613f7c07531453a24a13e89))

## [2.0.0](https://github.com/dabay6/commit-config/compare/commit-config-v1.2.3...commit-config-v2.0.0) (2026-12-26)


### ⚠ BREAKING CHANGES

* a repository now installs only this package and runs `npx --no-install dabay6-commit-config setup`. See "Moving onto the package" in the README.

### Features

* check messages with the package's own commitlint ([6a46b74](https://github.com/dabay6/commit-config/commit/6a46b745e7c1495ddb221cfc9a6b7b366e177819))
* check staged files, and the whole repository in CI ([e908db6](https://github.com/dabay6/commit-config/commit/e908db6c1f9cfa8960753d377fd0497b6768f734))
* read a repository's settings from one file ([772aca1](https://github.com/dabay6/commit-config/commit/772aca1cc6f252018496de3d234c7df8746ccb11))
* set a repository up with one command ([c22c948](https://github.com/dabay6/commit-config/commit/c22c948cd6d190e3ec696d8b0b29953c1854e231))
* spell-check files and their names with one set of settings ([c818e0c](https://github.com/dabay6/commit-config/commit/c818e0cc87c2e21ea5de648714ddebe519f911b0))


### Bug Fixes

* finish setup when the workflows folder holds a folder ([7eb6976](https://github.com/dabay6/commit-config/commit/7eb697617cee2694c9a8401ce98961187e3f9c96))
* keep cspell from reading a config out of the shared temp folder ([a4e3ee7](https://github.com/dabay6/commit-config/commit/a4e3ee7a147d9e63cc40f793913cd8d0fec71324))
* leave out a tracked file whose path is now a folder ([acdc26b](https://github.com/dabay6/commit-config/commit/acdc26bc335d2f1445c22e25abc6b13f09245ec8))
* name an old config as the disk has it ([5f680b8](https://github.com/dabay6/commit-config/commit/5f680b896e205a19ba9b5392d43bb7abbcca9f53))
* name an old config once where the disk ignores case ([1308f0e](https://github.com/dabay6/commit-config/commit/1308f0ecf2adb2b96b65c1c5cd7b9566229f9b05))
* refuse a spell check turned off up to the word enable ([3751218](https://github.com/dabay6/commit-config/commit/375121867284377e686e7d17186bf03a39285edd))
* say when wrong staged settings differ from the file on disk ([13d48f8](https://github.com/dabay6/commit-config/commit/13d48f8bc4f900398aaec69cd894109314447424))

## [1.2.3](https://github.com/dabay6/commit-config/compare/commit-config-v1.2.2...commit-config-v1.2.3) (2026-12-26)


### Bug Fixes

* ship the commitlint rules, so an older commitlint 21 checks messages ([a28a459](https://github.com/dabay6/commit-config/commit/a28a4598c9478872d96eb5d19a2043c116f63718))
* ship the commitlint rules, so an older commitlint 21 checks messages ([a3fcfa9](https://github.com/dabay6/commit-config/commit/a3fcfa919b8713354b430ea6cab7239520ee4502))

## [1.2.2](https://github.com/dabay6/commit-config/compare/commit-config-v1.2.1...commit-config-v1.2.2) (2026-12-21)


### Bug Fixes

* name what a new Husky.Net worktree needs, so copy the hook again ([055d267](https://github.com/dabay6/commit-config/commit/055d267697991519ce29d94e4a7bc9a54bcc628a))
* say truthfully what the hook does before it is set up ([4aa02da](https://github.com/dabay6/commit-config/commit/4aa02da039515601c96aef8bbf1e0a25ce203101))

## [1.2.1](https://github.com/dabay6/commit-config/compare/commit-config-v1.2.0...commit-config-v1.2.1) (2026-12-20)


### Bug Fixes

* say what to run when Husky.Net is not set up ([5b06bf4](https://github.com/dabay6/commit-config/commit/5b06bf49ef630a8e0f61f7db6e8f9db60fb6f99f))
* say what to run when Husky.Net is not set up ([b0eb673](https://github.com/dabay6/commit-config/commit/b0eb673bbb2d47f0a273ef0972114c9a4524245a))

## [1.2.0](https://github.com/dabay6/commit-config/compare/commit-config-v1.1.0...commit-config-v1.2.0) (2026-12-19)


### Features

* refuse 3,701 more British spellings by their American name ([056e7d1](https://github.com/dabay6/commit-config/commit/056e7d1486f4b7a292f50512f7c822d54f229416))
* refuse 3,701 more British spellings by their American name ([af55b55](https://github.com/dabay6/commit-config/commit/af55b5574b6ebc4f7272c9612b8de982d30de783))


### Bug Fixes

* suggest empaneling, to match the entry for empaneled ([0b9d98a](https://github.com/dabay6/commit-config/commit/0b9d98a973281303da1a5973661ead021c669cd4))

## [1.1.0](https://github.com/dabay6/commit-config/compare/commit-config-v1.0.0...commit-config-v1.1.0) (2026-12-18)


### Features

* refuse 525 more everyday British spellings ([5b1d39a](https://github.com/dabay6/commit-config/commit/5b1d39a5a58dfed99ca38444833f9d8f17c17b14))
* refuse 525 more everyday British spellings ([963da09](https://github.com/dabay6/commit-config/commit/963da096136d9aa086b2919ab86d354a6ac5f79a))


### Bug Fixes

* name the American spelling in a refused message ([8536703](https://github.com/dabay6/commit-config/commit/85367039fb829f9a5dcb3794c325770661489265))
* never suggest a spelling the check refuses ([1565ff4](https://github.com/dabay6/commit-config/commit/1565ff43382b609f3fbcb476d71cd4eb0a975cfd))

## 1.0.0 (2026-12-18)


### Features

* add the husky and Husky.Net hook setups ([b9dbdc5](https://github.com/dabay6/commit-config/commit/b9dbdc528a9a80930351d0d99173b18ba346ac5f))
* add the pull request commit check ([d6c6ce0](https://github.com/dabay6/commit-config/commit/d6c6ce0d690a5a073ca94bb4392988b0379c7043))
* add the shared commit config package ([571a8f4](https://github.com/dabay6/commit-config/commit/571a8f43d44c1e6d61af1ce313f58099539653c6))
* add the shared commit rules and spelling settings ([a16c987](https://github.com/dabay6/commit-config/commit/a16c9871717b25eee66a863d42bbb06d716672fd))


### Bug Fixes

* keep line endings and the bare hook test working on Windows ([653ea56](https://github.com/dabay6/commit-config/commit/653ea56da47974e46822e394a45157b0df4b8552))
* refuse a message the spell check could not check ([9b9bbc1](https://github.com/dabay6/commit-config/commit/9b9bbc14031d61b14bf0fdd6abd8f24582f8ab7b))
