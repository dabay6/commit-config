# Go-public checklist: the first release

Run these in order, once (spec REL-1a). The repository is already public, so it needs no make-public step. The
first npm version is published by hand, because npm sets up a trusted publisher from a package's settings page,
so the package has to exist first. Every release after that publishes from CI through trusted publishing, with
provenance and no npm token.

## 1. Set up the release token

In the repository's settings, create an environment named `release` that only `main` can deploy to, and give it a
secret `RELEASE_PLEASE_TOKEN`: a fine-grained token of yours with contents and pull requests write access to this
repository. release-please opens the release pull request with it, so that pull request gets a CI run. Leave the
`NPM_PUBLISH` repository variable unset.

## 2. Merge this branch's pull request

release-please then opens a release pull request for 1.0.0, from the `release-as` in
`release-please-config.json`.

## 3. Merge the release pull request

It makes the tag and the GitHub release. With `NPM_PUBLISH` unset, CI skips the publish.

## 4. Publish 1.0.0 by hand

You need publish rights in the `dabay6` organization on npmjs, with two-factor authentication on.

    git fetch --tags
    git checkout <the release's tag>
    npm ci --ignore-scripts
    npm login
    npm publish --dry-run

Check the dry run: it publishes to `https://registry.npmjs.org/`; the name is `@dabay6/commit-config`, the
version 1.0.0, the access public; the files are `bin/`, `index.mjs`, `plugin.mjs`, `spell.mjs`, the two
`cspell-*.json` files, and what npm always adds (`package.json`, `README.md`, `LICENSE`). If it names another
registry, a user `.npmrc` maps `@dabay6` elsewhere: remove that line for the publish. Then:

    npm publish

With a passkey and no one-time codes, run `npm login --auth-type=web` and `npm publish --auth-type=web` in a terminal
of your own, and approve each in the browser. npm then reviews the new package: its page shows 1.0.0 as `Validating`
beside a `0.0.0-stage` placeholder, and 1.0.0 can be installed once that review ends. Don't publish again meanwhile.

This one version has no provenance, since it is not published from CI.

## 5. Turn on trusted publishing

Do this just before the next release is merged, not sooner: a new trusted publisher has to complete its first publish
within 2 days, or npm drops it. On npmjs, in the package's settings, add a trusted publisher: GitHub Actions,
repository `dabay6/commit-config`, workflow `release.yml`, environment left empty. Under its allowed actions, allow
`npm publish`, which the workflow runs: a new trusted publisher allows only `npm stage publish` by default. Then set
the repository variable `NPM_PUBLISH` to `true`.

## 6. Drop the first release's pin

On a new branch, remove `"release-as": "1.0.0"` from `release-please-config.json`, or every later release would
ask for 1.0.0 again, and merge it with a `chore:` commit.

## 7. The repository's page

Make its description, website and topics match `package.json`:

    gh repo edit dabay6/commit-config \
      --description "Shared commitlint and cspell config for dabay6 repositories: Conventional Commits rules, American spelling, and a pull request commit check." \
      --homepage "https://www.npmjs.com/package/@dabay6/commit-config" \
      --add-topic commitlint --add-topic commitlint-config --add-topic conventional-commits \
      --add-topic cspell --add-topic spelling --add-topic husky

## 8. Then

Open yak-analyzer's pull request that moves it onto the package (spec MOVE-1 to MOVE-4).
