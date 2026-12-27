# Shared commit config: @dabay6/commit-config

**Status:** draft.

**Work item:** `2026-12-18-shared-commit-config`, the owner's record of this work in the
owner's work tracker, which holds the brainstorm, this spec's approval and the validation. No issue.

**Builds from:** yak-analyzer's spec
[`docs/specs/2026-12-14-conventional-commits-check-design.md`](https://github.com/dabay6/yak-analyzer/blob/main/docs/specs/2026-12-14-conventional-commits-check-design.md)
(**the yak-analyzer commits spec**), in the public repository `dabay6/yak-analyzer`, whose commit config was built to be lifted into a package, and
which calls this work "the extraction item". That spec is not amended: yak-analyzer's own change
(MOVE-1 to MOVE-4) happens in its own repository.

## Intent

Every dabay6 repository checks its commit messages with a copy of someone else's setup, and the
copies have drifted (the session's reading of the checkouts, 2026-12-18; "the session" is the AI coding
session that wrote this spec with the owner, and "session's call" marks a choice it made, not the
owner):

- **JavaScript repositories** (eslint-config, biome-config, the owner's work tracker and its companion) each carry a
  near-identical `commitlint.config.mjs` with an older rule set: 11 types, a subject of at most 72
  characters, no minimum, no rule on body lines. Their cspell versions differ (10.0.1 to 10.3.3).
- **.NET repositories** (two, both private) check commits with copied C# scripts under
  Husky.Net, a git hook runner for .NET: 13 types, a subject of 4 to 80 characters, body lines of 4
  to 80, and no spell check. Neither checks commits in CI.
- **The British-to-American spelling list** (cspell `flagWords`, such as `colour->color`) has 55
  entries in the work tracker, 50 in two others and none in eslint-config and biome-config.
- **The CI commit check** differs too: yak-analyzer checks the commits from the base branch to the
  head; eslint-config walks only first parents. One pull request can pass in one and fail in another.
- **yak-analyzer's [`commit-config/`](https://github.com/dabay6/yak-analyzer/blob/main/commit-config) folder** is the newest rule set, a superset of both, written as a
  package-to-be (the yak-analyzer commits spec, "the extraction item").

The owner's why: stop copying commit and spelling config between projects, so it stops drifting
(owner). Every active dabay6 repository moves onto one published package, the .NET ones included
(owner). This item builds and publishes that package, `@dabay6/commit-config`, from this repository,
and moves yak-analyzer, the copy it comes from, onto it (owner, in the item's description and again
when the work was split). Each other repository moves in its own work item (owner). One more private repository has a work item adding commit and lint
checks (its guardrails item), which waits for this package rather than taking a
short-lived copy (owner).

A throwaway spike on 2026-12-18 (session's) proved the shape: yak-analyzer's folder, packed and
installed from the tarball into a scratch repository with Husky.Net 0.9.1 and a `package.json`
holding only commitlint, cspell and the package, refused an untyped message, a British spelling, an
unknown word, a short subject and a long body line, and let good messages and a project word
through. It also showed that the package must carry its own dependencies (a `file:` link could not
find `commitlint-plugin-cspell`), that Husky.Net refuses the commit when commitlint crashes, and that
a refusal's help link otherwise points to commitlint's own site.

Terms:

- **Consumer:** a repository that installs `@dabay6/commit-config` to check its commit messages.
- **The hook:** a consumer's git `commit-msg` hook, run by husky (npm) in a JavaScript repository
  or by Husky.Net in a .NET one, which refuses a message before the commit exists.
- **The CI check:** the command this package ships (CHECK-1) that a consumer's CI runs on a pull
  request to check every commit in it.
- **The British list:** the `flagWords` entries that refuse a British spelling and name the
  American one.
- **Header, subject, body lines, merge commit:** as the yak-analyzer commits spec defines them: the
  first line `type(scope)!: subject`; what follows `type(scope)!: `; every line after the header;
  a commit git or GitHub writes to join two branches.
- **Body, footer:** as Conventional Commits parses a message: the footer is the trailing block of
  `Token: value` lines (such as `Signed-off-by:` or `BREAKING CHANGE:`), the body the text between
  the header and the footer. Both are made of body lines.
- **The idea review:** three fresh readers' review of the idea before this spec was written, on
  the work item's record.
- **The live check:** what a person does to see the change working before the owner validates the
  work item; here, MOVE-6 says what it covers.

## Goals, non-goals and anti-goals

**Goals:**

- One published npm package, `@dabay6/commit-config`, holding the commit rules, the spelling
  settings with the British list, and the CI check, so a consumer copies no rule.
- A consumer's whole setup is a few lines: the dependencies, a one-line commitlint config, a
  cspell config that adds its own words, one hook line, one CI line.
- It works the same under npm husky and under Husky.Net, and its own commands run on Linux and
  Windows, both tested, and on macOS, untested but with nothing platform-specific (CHECK-6).
- A release policy that says which releases can refuse a message that passed before.
- yak-analyzer runs on the package, with its `commit-config/` folder gone.
- The repository carries full metadata and a README that explains everything (owner).

**Non-goals:**

- Moving the owner's work tracker, its companion repository, eslint-config, biome-config, brick-part-data (a JavaScript
  repository with its own copied cspell setup) and the two .NET repositories onto the package: each is its own work item, queued when this spec is approved
  (owner; MOVE-5). The repository with the guardrails item is already covered by that item.
- Changing the rules: they are yak-analyzer's, as its commits spec settled them with the owner.
- A hook runner of its own: husky and Husky.Net both run the package (spike).
- Testing IDE Git clients (Rider, Visual Studio, VS Code): documented, not tested (session's call;
  no dabay6 repository needs them today, owner).

**Anti-goals,** failures even if it technically works:

- Any rule, word list or range logic still copied into a consumer, so drift returns.
- A hook that lets a commit through unchecked because the tools are missing. (Before the hook is
  installed at all, in a fresh clone or an install with `--ignore-scripts`, nothing runs locally;
  the CI check is the backstop there.)
- A commit hook that needs the network (fetching a word list or a package at commit time).
- A minor or patch release that refuses messages for any reason other than a new British-list
  entry or a minor or patch `cspell-lib` update (owner, REL-2a).
- The repository's commit-only spelling ignores (code in backticks, URLs, paths, hashes) weakening a
  consumer's spell check of its own files.

## Requirements

### The package

- **PKG-1** The package is `@dabay6/commit-config`, published to npmjs with public access, MIT
  licensed (session's call, as its siblings), ES modules only, plain JavaScript with JSDoc and no
  build step (session's call: yak-analyzer's files are plain JavaScript), on Node 22.18.0 or later
  (`engines`, as eslint-config).
- **PKG-2** Its default export is the commitlint config: a consumer's `commitlint.config.mjs` is
  `export default { extends: ['@dabay6/commit-config'] };` and nothing else.
- **PKG-3** It exports its spelling settings as files a consumer's `cspell.json` names in `import`
  by package path (SPELL-1), declared in `exports`.
- **PKG-4** `@commitlint/config-conventional`, `cspell-lib` and anything else its code imports are
  `dependencies` pinned to exact versions, so a consumer installs them with the package (spike).
  `@commitlint/cli` is a peer dependency on major 21, the version the tests run on (session's call:
  the consumer runs it, and the config's shape follows its major). cspell itself is not a dependency or
  a peer: a consumer installs it only for its own file spell script, if it has one.
- **PKG-5** The package has no install scripts (`preinstall`, `install`, `postinstall`) and its
  `files` list holds only what it runs and the settings it exports, plus what npm always adds.
- **PKG-6** `package.json` carries `description`, `keywords`, `repository`, `homepage`, `bugs`,
  `license`, `engines`, `publishConfig` and `exports` (owner: as much metadata as possible).

### The rules

- **RULE-1** The commit config carries yak-analyzer's rules unchanged, the yak-analyzer commits
  spec's RULE-1 to RULE-8: config-conventional's rules; the types `feat`, `fix`, `docs`, `style`,
  `refactor`, `perf`, `test`, `chore`, `ci`, `build`, `revert`, `wip`, `deps`; a kebab-case scope; a
  subject of 4 to 72 characters, not PascalCase or upper case, with no trailing period; no limit on
  the whole header; every body line 4 to 80 characters or empty (the package's own
  `body-line-length` rule, in place of commitlint's), skipping `#` lines and everything from git's
  scissors line (`# ------------------------ >8 ------------------------`, which `git commit -v`
  writes above the diff it shows in the editor); the spell check of RULE-3; commitlint's default ignores (merge, `fixup!`,
  `squash!`, `amend!` and git's `Revert "…"` commits) and Dependabot's commits, known by their
  `Signed-off-by: dependabot[bot] <support@github.com>` line.
- **RULE-2** A refused message prints each broken rule's name and limit, and the length found and
  line number for the body-line rule, as yak-analyzer's does. Its help link (commitlint's
  `helpUrl`) points to the README's section on fixing a refused message (DOC-3), on GitHub at
  `https://github.com/dabay6/commit-config#<that section's anchor>` (the repository is already
  public, checked 2026-12-18, so the link works and CI releases get provenance; the checklist
  needs no make-public step), and survives a
  consumer config that only `extends` the package: commitlint 21 keeps an extended config's
  `helpUrl` (the session checked it with 21.2.0 on 2026-12-18; the spike's link was commitlint's
  own because its package set none), and TEST-3 holds it to that. A consumer may set its own `helpUrl` over it.
- **RULE-3** The spell check covers the type, scope, subject, header, body and footer, and uses
  the package's commit settings (SPELL-1) merged with the consumer's own cspell config. The
  consumer's config is found as cspell's own command line finds it (`cspell-lib`'s config search:
  `cspell.json`, `.cspell.json`, `cspell.config.*` and the other names cspell reads, from the folder
  commitlint runs in, upward, stopping at the repository's root (`git rev-parse --show-toplevel`;
  session's call, so a config above the repository, such as one in the home folder or an enclosing
  checkout, never changes a verdict); when none is found the commit settings apply alone. The merge is the
  one cspell makes when a config imports another: the consumer's config as if it imported the
  commit settings, so lists (`words`, `flagWords`, `ignoreRegExpList`, `dictionaries`,
  `dictionaryDefinitions`) add together and a single value the consumer sets (`language`) wins.
  So the British list and the commit-only ignores always apply to messages, whatever the
  consumer's config imports. Each part is checked as language ID `plaintext` with the merged
  settings' `language` (`en` unless the consumer sets another), as the old plugin did. (Session's call: `commitlint-plugin-cspell` reads only the
  consumer's config, so a consumer whose `cspell.json` imports the base settings for its file check
  would lose the commit-only ignores; the package's own spell rules, on `cspell-lib`, replace it.)
  The rules keep the names `cspell/type`, `cspell/scope`, `cspell/subject`, `cspell/header`,
  `cspell/body` and `cspell/footer`, so refusals read as they do in yak-analyzer today, and sit in
  the one plugin object with the body-line rule, as yak-analyzer's config registers its rules
  (session's call).

### Spelling settings

- **SPELL-1** The package exports two cspell settings files: **the base settings** (cspell's
  `language: "en"`, its American English dictionary, the British list, and the word `commitlint`) for any consumer's file spell script to import, and
  **the commit settings**, the base plus the ignore patterns for text in backticks, URLs, paths and
  hashes, which the spell rule uses for messages (session's call). A consumer's file check never
  takes the commit-only ignores.
- **SPELL-2** The README gives the exact `cspell.json` a consumer writes: the base settings by its
  package path in `import`, and the consumer's own word list. A word the consumer adds there passes
  both its file check and its commit messages.
- **SPELL-3** The British list starts as yak-analyzer's 55 entries.

### The CI check

- **CHECK-1** The package ships a command, `dabay6-commit-check` (`bin`; session's call on the
  name), that a consumer's CI runs as one line, `npx --no-install dabay6-commit-check`, after
  installing its dependencies, with the repository's whole history checked out (`fetch-depth: 0`).
  It runs the commitlint installed in the folder it runs from, with that folder's commitlint config.
- **CHECK-2** On a GitHub Actions `pull_request` event, it reads the base branch's name and the
  head commit from the event (`GITHUB_EVENT_PATH`) and runs the consumer's commitlint with
  `--from origin/<base branch> --to <head>`, which checks every commit the head has and the base
  branch does not, as yak-analyzer's job does (session's call: walking first parents only, as eslint-config does, would
  let commits merged into the branch from another feature branch reach `main` unchecked). Merge
  commits are skipped by RULE-1's ignores.
- **CHECK-3** On any other event it prints one line naming the event and saying there is no pull
  request to check, and exits 0, so it can sit in a job that also runs on a push. The README says
  it checks pull requests only, so it is not a merge-queue (`merge_group`) check.
- **CHECK-4** Given `--from <rev> --to <rev>`, it passes them to commitlint in place of the event's
  range, for any other CI. CHECK-5's check applies to the given range too: `--from` must resolve
  and share a merge base with `--to`.
- **CHECK-5** Before running commitlint it checks that `origin/<base branch>` resolves to a commit
  and that git finds a merge base between it and the head. When either fails, as in a shallow
  clone or a checkout without the base branch, it fails with one line saying to check out the
  whole history (`fetch-depth: 0`), not git's or commitlint's error.
- **CHECK-6** It is a Node script that starts git and commitlint with Node's own process calls and
  no shell, so it runs the same on Windows: commitlint as `process.execPath` with
  `@commitlint/cli`'s `cli.js`, never the `.bin` shim. It always passes `--verbose`, exits with commitlint's
  status and leaves the output to commitlint; it adds only reading the event, CHECK-3's line and CHECK-5's.

### The hook

- **HOOK-1** The package holds no hook. The README gives the hook for npm husky
  (`.husky/commit-msg`) and for Husky.Net (a `.husky/task-runner.json` task and `.husky/commit-msg`),
  each running the consumer's installed commitlint on the message file, never a command that could
  fetch a package from the registry. The Husky.Net task's command is `node` with commitlint's own
  script (`node_modules/@commitlint/cli/cli.js --edit ${args}`), not the `node_modules/.bin`
  shim, which on Windows is a `.cmd` that needs a shell.
- **HOOK-2** Both documented hooks fail closed (session's call, from the idea review: a fresh .NET
  clone otherwise gives an unexplained crash). Where `node` is not on the path, they refuse the
  commit and print one line saying Node is needed; where Node is there but the repository's
  `node_modules` holds no commitlint, one line saying to run `npm ci` in the repository's root,
  where its `package.json` is.
- **HOOK-3** For a .NET repository the README gives the whole setup as one block: where the
  `package.json` goes (the repository root), what it holds, the install commands (`npm ci` for the
  Node tools, `dotnet tool restore` and `dotnet husky install` for Husky.Net), the Husky.Net task
  that replaces the existing C# commit-message tasks (it receives the message file's path as
  Husky.Net's `${args}`, from `.husky/commit-msg`'s `--args "$1"`, as the spike ran it), and the
  note that an IDE's Git client must find `node` on its path.

### Tests

- **TEST-1** The package's tests install it the way a consumer does: packed with `npm pack` and
  installed from the tarball into a scratch consumer with `@commitlint/cli` 21 and `cspell` 10 (the
  major of the package's `cspell-lib`, for TEST-3's file checks), then run as a consumer runs them (spike: a folder link hides missing dependencies).
- **TEST-2** yak-analyzer's tests of the commit config (`commit-config/index.test.mjs` and the
  cases of its `commitlint.config.test.mjs` that are not about its own words or link) move here
  and pass against the installed package, run through a consumer config that only `extends` the
  package (PKG-2), not by passing the entry file to `--config`, so the Dependabot ignore and the
  rules' plugin are proven as consumers load them. They leave yak-analyzer with its `commit-config/` folder
  in MOVE-1; the cases left in its `commitlint.config.test.mjs` are those about its own words and
  help link.
- **TEST-3** The tests check, in the scratch consumer: an `extends`-only config refuses with the
  package's help link (RULE-2); a word in the consumer's own word list passes in a message; a
  British spelling and an unknown word are refused; text in backticks in a message is not
  spell-checked while the same text in a file is, under the base settings (RULE-3, SPELL-1); and a
  word, British, unknown and in the consumer's list in turn, gets the same verdict from the message
  check and from the consumer's `cspell` checking a `.txt` file that holds it.
- **TEST-4** The CI check's tests run it against scratch git repositories: a pull request event
  with a refused commit fails and names it; a merge commit and a commit already on the base branch
  are not checked; a push event exits 0; a shallow checkout gives CHECK-5's line; `--from`/`--to`
  works.
- **TEST-5** CI runs the tests on Linux and on Windows (session's call; public users may commit from
  Windows, owner). On both it also commits in a scratch consumer through each documented hook, npm
  husky and Husky.Net (with the .NET SDK), a good message passing and a bad one refused, since the
  .NET repositories are the likeliest to be used from Windows.
- **TEST-6** The package checks its own commits: this repository's root `commitlint.config.mjs`
  extends the package's entry file by relative path, its `devDependencies` hold `@commitlint/cli`
  and husky, its hook runs the installed commitlint as yak-analyzer's does, and its CI job runs the
  bin's file with `node` from the working tree, since a package cannot install itself by name. This checks only this repository's
  commits; it is not a consumer test, which TEST-1 covers.

### Releases

- **REL-1** release-please opens release pull requests from the commit history (release type
  `node`), as eslint-config and biome-config do (eslint-config's
  [`release-please-config.json`](https://github.com/dabay6/eslint-config/blob/main/release-please-config.json) and
  [`.github/workflows/release.yml`](https://github.com/dabay6/eslint-config/blob/main/.github/workflows/release.yml): a release-please job, then a
  publish job that runs only when a release was made); the first release is 1.0.0 (session's call).
- **REL-1a** The order to the first release: this branch's pull request merges; release-please
  opens the 1.0.0 release pull request; the owner merges it with `NPM_PUBLISH` unset, which tags
  and makes the GitHub release; the owner publishes 1.0.0 by hand; the owner adds the npm trusted
  publisher and sets `NPM_PUBLISH`; then MOVE-1's pull request in yak-analyzer is opened.
  release-please makes the first release 1.0.0 from its manifest or a `release-as`, the builder's
  choice.
- **REL-2** The version policy (owner): a release that can refuse a message that passed before (a
  new rule, a tighter limit, a narrower range in the CI check) is major; a new British-list entry is
  minor; loosening and fixes are minor or patch, except a fix that tightens one of the package's
  own rules, which is major (owner). Commits say which with their type and `!`, so
  release-please picks the version.
- **REL-2a** Updating a pinned dependency follows the same policy: a
  `@commitlint/config-conventional` update that tightens a rule the package keeps is major, one
  that loosens it minor, and any other a patch (session's call); a major `cspell-lib` update is
  major, and a minor or patch one is minor, like a British-list entry, since its dictionaries and
  fixes (word splitting, ignores, config merging) can change which words pass (owner). The tests run on
  every dependency update; they catch a changed result only for the words and messages their
  cases hold, not every word. Dependabot's own commits are `chore(deps)`, which release-please does
  not release; when an update should ship, a following commit of the right type (`fix(deps):` for
  a patch, `feat(deps):` for a minor, a `!` for a major) releases it.
- **REL-3** The first version is published by hand by the owner, then every later release publishes
  from CI through npm trusted publishing with provenance, gated by an `NPM_PUBLISH` repository
  variable, following eslint-config's [`docs/go-public-checklist.md`](https://github.com/dabay6/eslint-config/blob/main/docs/go-public-checklist.md)
  (merge the release pull request with `NPM_PUBLISH` unset, publish that tag by hand after a
  `npm publish --dry-run` shows npmjs, the name, version, public access and the file list, then add
  the trusted publisher on npmjs and set `NPM_PUBLISH`); this repository gets its own checklist.
- **REL-3a** This repository has a Dependabot config for npm and GitHub Actions, as its siblings,
  so the exact pins of PKG-4 move by pull request with Dependabot's `chore(deps)` commits that
  REL-2a relies on. Its release-please job uses a token that lets the release pull request get a
  CI run, as yak-analyzer's does (eslint-config's default token gives it none); which token is the
  builder's choice within that.
- **REL-4** Consumers pin an exact version and let Dependabot move it in a pull request; a bad
  release is escaped by pinning back (owner). That pull request's CI shows new findings only in a
  consumer's file spell script: its commit check sees only Dependabot's own commit, which RULE-1
  skips, so a new refusal in messages first shows on the next commit after the update lands. The
  README says so.

### Documentation

- **DOC-1** The README explains everything (owner): what the package is and why, installing it,
  the commitlint config, the cspell config (SPELL-2), the hook for husky and for Husky.Net
  (HOOK-1 to HOOK-3), the CI line (CHECK-1), the rules (RULE-1) in plain words, and the version
  policy (REL-2).
- **DOC-2** The README says that a minor release can refuse text that passed before, in messages
  and in files, from a new British-list entry (the fix is the American spelling) or from a
  `cspell-lib` update's dictionaries and fixes (the fix is the spelling cspell asks for, or the
  word in the repository's list) (owner).
- **DOC-3** The README has a section on fixing a refused message: amend the message
  (`git commit --amend` for the last commit, an interactive rebase for older ones), and, for a word
  that belongs to the project, add it to the word list the repository's `cspell.json` names. Its
  anchor is the help link of RULE-2.
- **DOC-4** The README has a section on moving onto the package, listing what changes from each old
  setup: for the .NET setup, a subject limit of 72 not 80, a scope in kebab-case, a subject not in
  PascalCase or upper case, and a spell check with the British list where there was none; for the
  older JavaScript setup, the types `wip` and `deps`, a subject minimum of 4, the body-line rule and
  the full British list.
- **DOC-4a** The README states how long a hook run takes, as the live check measured it (MOVE-6).
- **DOC-5** The GitHub repository's description, website link and topics match the package's
  metadata. Setting them is an owner step at the go-public checklist unless the owner says the
  session may (session's call: it changes a public page).

### yak-analyzer moves onto the package

This item's plan covers this repository only, through MOVE-6's live check. MOVE-1 to MOVE-4 are
done after REL-1a, outside that plan, as one pull request on a branch in yak-analyzer, built from
these requirements with no plan of its own, and that pull request is linked on this item's record
(session's call: the plan's tasks run on this item's branch, and the change can start only once
1.0.0 is on npm).


- **MOVE-1** Once 1.0.0 is on npm, a pull request in yak-analyzer replaces its `commit-config/`
  folder with `@dabay6/commit-config` pinned to an exact version: its `commitlint.config.mjs`
  extends the package and keeps its own `helpUrl` into its `CONTRIBUTING.md` (session's call: that
  guide names yak-analyzer's word list), its `cspell.json` imports the package's base settings in
  place of the folder's file, and `commitlint-plugin-cspell` and the config-conventional dependency
  leave its `package.json`.
- **MOVE-2** Its `Commit messages` CI job runs `dabay6-commit-check` in place of its own commitlint
  line, and its `test:commits` script runs only `commitlint.config.test.mjs`, which still passes.
- **MOVE-3** Its hook stays as it is: it already runs the installed commitlint and fails closed.
- **MOVE-4** Its `CONTRIBUTING.md` and `CLAUDE.md`, where they name the `commit-config/` folder,
  name the package instead.
- **MOVE-5** When this spec is approved, the session queues one work item in each of the owner's
  work tracker, its companion repository, eslint-config, biome-config, brick-part-data and the two .NET repositories, each
  titled to move that repository onto `@dabay6/commit-config` and citing this spec (owner: queued
  at once, so they are not forgotten as the extraction item was).
- **MOVE-6** The live check, run on this branch before it is handed over for validation: in a
  scratch git repository with npm husky and in one with Husky.Net, each with the package installed
  from this branch's `npm pack` tarball (it is not on npm yet), a good message commits and a bad one is refused; the
  hook with no `node_modules`, and with no `node` on its path, prints each of HOOK-2's lines; a hook run is timed (DOC-4a), and the time goes
  into the README on this branch. The steps of REL-1a then run in order; the work item is validated
  once MOVE-1's pull request has merged and yak-analyzer's CI check passes on it.

## Alternatives considered

- **Keep `commitlint-plugin-cspell`, one settings file.** Simpler: the plugin reads the consumer's
  `cspell.json`, which imports a single settings file holding the British list and the commit-only
  ignores, as yak-analyzer does today. Rejected (session's call): the plugin finds the consumer's
  config only, so the commit-only ignores would apply to the consumer's file check too, and a
  consumer that forgets the import gets no British list in messages, with nothing to tell it.
- **Fetch the British list at commit time from a URL,** so a list change needs no release.
  Rejected (session's): every commit hook would need the network and fail offline, and a repository's
  result would change with nothing changed in it, which is the drift this item ends.
- **A separate word-list package.** Still needs a release for every change; it only adds a second
  package to pin.
- **Every British-list entry as a major release.** Rejected (owner): the list may be the main thing
  that changes after launch, so majors would pile up and the version would stop meaning much.
- **A hook runner or C# port for .NET.** Rejected: the spike showed Husky.Net runs commitlint, and
  Node in a .NET repository is acceptable (owner).
- **Each repository keeps writing its own CI commit job.** Rejected (owner): that logic has already
  drifted.
- **CI check walking first parents only** (eslint-config's). Rejected (session's call): it skips
  commits merged into the branch from another branch, which then reach `main` unchecked. eslint-config
  adopted it after importing another project's history; that history is now on `main`, so
  `origin/main..head` excludes it.
- **Making `@commitlint/cli` a dependency** so a consumer installs one package. Rejected (session's
  call): as a peer, the consumer's own `@commitlint/cli` sits at `node_modules/@commitlint/cli`,
  the path the hooks (HOOK-1) and the CI check (CHECK-6) run, and its version is the consumer's
  to pin; a transitive dependency's place in `node_modules` depends on npm's hoisting.
- **Moving every repository in this item.** Rejected (owner): each move is a pull request in its own
  repository with its own fallout.

## Risks

- **A bad release blocks commits everywhere.** Consumers pin an exact version and move by
  Dependabot pull request; pinning back escapes (REL-4). A new message refusal shows on the first
  commit after the update, not in Dependabot's pull request.
- **A missing install refuses every commit with a crash.** The documented hooks check first and
  print one line naming `npm ci` (HOOK-2).
- **A new British entry refuses text that passed before** in a minor release. Accepted by the owner;
  the README says so (DOC-2). Dependabot's pull request shows it first only in files (REL-4).
- **The spell rule's settings merge differs from cspell's own,** so a consumer's file check and its
  message check disagree on a word. TEST-3 runs the same word through both.
- **Supply chain:** the package runs in every commit hook. Exact-pinned dependencies (PKG-4), no
  install scripts (PKG-5), and provenance from trusted publishing after the first version (REL-3).
  The first version, published by hand, has no provenance.
- **Dictionaries move under an exact pin:** `cspell-lib`'s bundled dictionaries take their word
  lists by caret range (`@cspell/dict-en_us ^4.4.43` under 10.7.0), which the package cannot pin.
  A consumer's lockfile freezes the whole tree, so its words change only when its lockfile does,
  a change in the repository that review sees; the README tells consumers to install with
  `npm ci`. Without a lockfile, words can change with no release.
- **The Dependabot skip can be typed by anyone:** a message that ends with Dependabot's exact
  `Signed-off-by` line skips the hook and the CI check. Accepted, as in yak-analyzer (owner, its
  commits spec RULE-8): it is a deliberate skip like `git commit --no-verify`, and shows in the
  history.
- **Two cspell versions:** the package's pinned `cspell-lib` and a consumer's own `cspell` can
  differ, so a word can pass in files and fail in messages. The README tells consumers to keep
  their `cspell` on the major the package's `cspell-lib` uses (10 today), and Dependabot moves both.
- **Windows and IDE Git clients** are untested in the owner's repositories. The commands have no
  shell (CHECK-6), CI runs both documented hooks on Windows (TEST-5), and the README says an IDE
  must find `node` (HOOK-3). IDE Git clients stay untested.
- **Cost per commit:** each hook starts Node, commitlint and cspell-lib. The live check times a hook
  run and the README states it (DOC-4a), so a slow hook is seen, not guessed. No budget is set
  (deferred: the owner has not named one, and the measurement comes first).
- **yak-analyzer's move is a pull request in another repository** that this item's record does not
  track by branch. The session links that pull request on this item's record and validation waits for
  it to merge.

## Left to the builder

- File names inside the package and the names of the two settings exports.
- Which `cspell-lib` calls the spell rule uses to search and merge settings, within RULE-3.
- How the documented hooks detect a missing install on Linux, macOS and Windows, within HOOK-2.
- The test runner (yak-analyzer uses `node:test`; keeping it is the default), lint and format
  tooling, following the sibling repositories.
- The CI workflow's layout, action pins and job names, and the go-public checklist's wording.
- The README's order and wording, within DOC-1 to DOC-4.
