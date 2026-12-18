# Shared commit config: @dabay6/commit-config

**Status:** draft.

**Work item:** `2026-12-18-shared-commit-config`. No issue.

**Builds from:** yak-analyzer's spec `docs/specs/2026-12-14-conventional-commits-check-design.md`
(**the yak-analyzer commits spec**), whose commit config was built to be lifted into a package, and
which calls this work "the extraction item". That spec is not amended: yak-analyzer's own change
(MOVE-1 to MOVE-4) happens in its own repository.

## Intent

Every dabay6 repository checks its commit messages with a copy of someone else's setup, and the
copies have drifted (session's reading of the checkouts, 2026-12-18):

- **JavaScript repositories** (yakshaver, yakshaver-pack, eslint-config, biome-config) each carry a
  near-identical `commitlint.config.mjs` with an older rule set: 11 types, a subject of at most 72
  characters, no minimum, no rule on body lines. Their cspell versions differ (10.0.1 to 10.3.3).
- **.NET repositories** (Dabay6.Libraries, bricklog) check commits with copied C# scripts under
  Husky.Net, a git hook runner for .NET: 13 types, a subject of 4 to 80 characters, body lines of 4
  to 80, and no spell check. Neither checks commits in CI.
- **The British-to-American spelling list** (cspell `flagWords`, such as `colour->color`) has 55
  entries in yakshaver, 50 in two others and none in eslint-config and biome-config.
- **The CI commit check** differs too: yak-analyzer checks the commits from the base branch to the
  head; eslint-config walks only first parents. One pull request can pass in one and fail in another.
- **yak-analyzer's `commit-config/` folder** is the newest rule set, a superset of both, written as a
  package-to-be (the yak-analyzer commits spec, "the extraction item").

The owner's why: stop copying commit and spelling config between projects, so it stops drifting
(owner). Every active dabay6 repository moves onto one published package, the .NET ones included
(owner). This item builds and publishes that package, `@dabay6/commit-config`, from this repository,
and moves yak-analyzer, the copy it comes from, onto it. Each other repository moves in its own work
item (owner). brick-design-core's guardrails item waits for this package rather than taking a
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

## Goals, non-goals and anti-goals

**Goals:**

- One published npm package, `@dabay6/commit-config`, holding the commit rules, the spelling
  settings with the British list, and the CI check, so a consumer copies no rule.
- A consumer's whole setup is a few lines: the dependencies, a one-line commitlint config, a
  cspell config that adds its own words, one hook line, one CI line.
- It works the same under npm husky and under Husky.Net, and its own commands run on Linux,
  macOS and Windows.
- A release policy that says which releases can refuse a message that passed before.
- yak-analyzer runs on the package, with its `commit-config/` folder gone.
- The repository carries full metadata and a README that explains everything (owner).

**Non-goals:**

- Moving yakshaver, yakshaver-pack, eslint-config, biome-config, brick-part-data, bricklog and
  Dabay6.Libraries onto the package: each is its own work item, queued when this spec is approved
  (owner; MOVE-5). brick-design-core's guardrails item already covers it.
- Changing the rules: they are yak-analyzer's, as its commits spec settled them with the owner.
- A hook runner of its own: husky and Husky.Net both run the package (spike).
- Testing IDE Git clients (Rider, Visual Studio, VS Code): documented, not tested (session's call;
  no dabay6 repository needs them today, owner).

**Anti-goals,** failures even if it technically works:

- Any rule, word list or range logic still copied into a consumer, so drift returns.
- A hook that lets a commit through unchecked because the tools are missing.
- A commit hook that needs the network (fetching a word list or a package at commit time).
- A minor or patch release that refuses messages for any reason other than a new British-list
  entry.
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
  `@commitlint/cli` is a peer dependency with the major range the tests run on (session's call: the
  consumer runs it, and the config's shape follows its major). cspell itself is not a dependency or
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
  the whole header; every body line 4 to 80 characters or empty, skipping `#` lines and everything
  from git's scissors line; the spell check of RULE-3; commitlint's default ignores (merge, `fixup!`,
  `squash!`, `amend!` and git's `Revert "…"` commits) and Dependabot's commits, known by their
  `Signed-off-by: dependabot[bot] <support@github.com>` line.
- **RULE-2** A refused message prints each broken rule's name and limit, and the length found and
  line number for the body-line rule, as yak-analyzer's does. Its help link (commitlint's
  `helpUrl`) points to the README's section on fixing a refused message (DOC-3), and survives a
  consumer config that only `extends` the package. A consumer may set its own `helpUrl` over it.
- **RULE-3** The spell check covers the type, scope, subject, header, body and footer, and uses
  the package's commit settings (SPELL-2) merged with the consumer's own cspell config, found from
  the folder commitlint runs in. The commit settings apply whatever the consumer's config imports,
  so the British list and the commit-only ignores always apply to messages, and a consumer's words,
  dictionaries and ignores add to them. (Session's call: `commitlint-plugin-cspell` reads only the
  consumer's config, so a consumer whose `cspell.json` imports the base settings for its file check
  would lose the commit-only ignores; the package's own spell rules, on `cspell-lib`, replace it.)

### Spelling settings

- **SPELL-1** The package exports two cspell settings files: **the base settings** (English, the
  British list, and the word `commitlint`) for any consumer's file spell script to import, and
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
- **CHECK-2** On a GitHub Actions `pull_request` or `pull_request_target` event, it reads the base
  branch's name and the head commit from the event (`GITHUB_EVENT_PATH`) and checks with the
  consumer's commitlint config every commit the head has and `origin/<base branch>` does not, as
  yak-analyzer's job does (session's call: walking first parents only, as eslint-config does, would
  let commits merged into the branch from another feature branch reach `main` unchecked). Merge
  commits are skipped by RULE-1's ignores.
- **CHECK-3** On any other event it prints one line saying there is no pull request to check and
  exits 0, so it can sit in a job that also runs on a push.
- **CHECK-4** `--from <rev> --to <rev>` checks that range instead, outside GitHub Actions or in any
  CI.
- **CHECK-5** When the base is missing from the checkout (a shallow clone), it fails with one line
  saying to check out the whole history, not git's or commitlint's error.
- **CHECK-6** It is a Node script that starts git and commitlint with Node's own process calls and
  no shell, so it runs the same on Windows. It exits non-zero when any commit is refused, and
  prints commitlint's output for each refused commit with its hash.

### The hook

- **HOOK-1** The package holds no hook. The README gives the hook for npm husky
  (`.husky/commit-msg`) and for Husky.Net (a `.husky/task-runner.json` task and `.husky/commit-msg`),
  each running the consumer's installed commitlint on the message file, never a command that could
  fetch a package from the registry.
- **HOOK-2** Both documented hooks fail closed: where Node or the installed commitlint is missing,
  they refuse the commit and print one line saying to run `npm ci` in that folder (session's call,
  from the idea review: a fresh .NET clone otherwise gives an unexplained crash).
- **HOOK-3** For a .NET repository the README gives the whole setup as one block: where the
  `package.json` goes (the repository root), what it holds, the install command, the Husky.Net task
  that replaces the existing C# commit-message tasks, and the note that an IDE's Git client must
  find `node` on its path.

### Tests

- **TEST-1** The package's tests install it the way a consumer does: packed with `npm pack` and
  installed from the tarball into a scratch consumer with `@commitlint/cli`, then run as a consumer
  runs them (spike: a folder link hides missing dependencies).
- **TEST-2** yak-analyzer's tests of the commit config (`commit-config/index.test.mjs` and the
  cases of its `commitlint.config.test.mjs` that are not about its own words or link) move here
  and pass against the installed package.
- **TEST-3** The tests check, in the scratch consumer: an `extends`-only config refuses with the
  package's help link (RULE-2); a word in the consumer's own word list passes in a message; a
  British spelling and an unknown word are refused; text in backticks in a message is not
  spell-checked while the same text in a file is, under the base settings (RULE-3, SPELL-1).
- **TEST-4** The CI check's tests run it against scratch git repositories: a pull request event
  with a refused commit fails and names it; a merge commit and a commit already on the base branch
  are not checked; a push event exits 0; a shallow checkout gives CHECK-5's line; `--from`/`--to`
  works.
- **TEST-5** CI runs the tests on Linux and on Windows (session's call; public users may commit from
  Windows, owner).
- **TEST-6** The package checks its own commits: this repository's hook and CI run the package from
  the working tree as a consumer would, with its CI job using `dabay6-commit-check`.

### Releases

- **REL-1** release-please opens release pull requests from the commit history (release type
  `node`), as eslint-config and biome-config do; the first release is 1.0.0 (session's call).
- **REL-2** The version policy (owner): a release that can refuse a message that passed before (a
  new rule, a tighter limit, a narrower range in the CI check) is major; a new British-list entry is
  minor; loosening and fixes are minor or patch. Commits say which with their type and `!`, so
  release-please picks the version.
- **REL-3** The first version is published by hand by the owner, then every later release publishes
  from CI through npm trusted publishing with provenance, gated by an `NPM_PUBLISH` repository
  variable, following eslint-config's `docs/go-public-checklist.md`; this repository gets its own
  checklist.
- **REL-4** Consumers pin an exact version and let Dependabot move it in a pull request, whose own
  CI check shows any new refusals before it lands; a bad release is escaped by pinning back (owner).

### Documentation

- **DOC-1** The README explains everything (owner): what the package is and why, installing it,
  the commitlint config, the cspell config (SPELL-2), the hook for husky and for Husky.Net
  (HOOK-1 to HOOK-3), the CI line (CHECK-1), the rules (RULE-1) in plain words, and the version
  policy (REL-2).
- **DOC-2** The README says that a minor release with a new British-list entry can refuse text
  that passed before, in messages and in files, and that the fix is the American spelling (owner).
- **DOC-3** The README has a section on fixing a refused message: amend the message
  (`git commit --amend` for the last commit, an interactive rebase for older ones), and, for a word
  that belongs to the project, add it to the word list the repository's `cspell.json` names. Its
  anchor is the help link of RULE-2.
- **DOC-4** The README has a section on moving onto the package, listing what changes from each old
  setup: for the .NET setup, a subject limit of 72 not 80, a scope in kebab-case, a subject not in
  PascalCase or upper case, and a spell check with the British list where there was none; for the
  older JavaScript setup, the types `wip` and `deps`, a subject minimum of 4, the body-line rule and
  the full British list.
- **DOC-5** The GitHub repository's description, website link and topics match the package's
  metadata. Setting them is an owner step at the go-public checklist unless the owner says the
  session may (session's call: it changes a public page).

### yak-analyzer moves onto the package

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
- **MOVE-5** When this spec is approved, the session queues one work item in each of yakshaver,
  yakshaver-pack, eslint-config, biome-config, brick-part-data, bricklog and Dabay6.Libraries, each
  titled to move that repository onto `@dabay6/commit-config` and citing this spec (owner: queued
  at once, so they are not forgotten as the extraction item was).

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
  call): npm links the `commitlint` command into a consumer's `node_modules/.bin` only for its direct
  dependencies, so the hook's command would be missing.
- **Moving every repository in this item.** Rejected (owner): each move is a pull request in its own
  repository with its own fallout.

## Risks

- **A bad release blocks commits everywhere.** Consumers pin an exact version and move by
  Dependabot pull request, whose CI check runs the new version first (REL-4); pinning back escapes.
- **A missing install refuses every commit with a crash.** The documented hooks check first and
  print one line naming `npm ci` (HOOK-2).
- **A new British entry refuses text that passed before** in a minor release. Accepted by the owner;
  the README says so (DOC-2) and Dependabot's pull request shows it first.
- **The spell rule's settings merge differs from cspell's own,** so a consumer's file check and its
  message check disagree on a word. TEST-3 runs the same word through both.
- **Supply chain:** the package runs in every commit hook. Exact-pinned dependencies (PKG-4), no
  install scripts (PKG-5), and provenance from trusted publishing after the first version (REL-3).
  The first version, published by hand, has no provenance.
- **Windows and IDE Git clients** are untested in the owner's repositories. The commands have no
  shell (CHECK-6), CI runs on Windows (TEST-5), and the README says an IDE must find `node` (HOOK-3).
- **Cost per commit:** each hook starts Node, commitlint and cspell-lib. The live check times a hook
  run and the README states it, so a slow hook is seen, not guessed.
- **yak-analyzer's move is a pull request in another repository** that this item's record does not
  track by branch. The session records its link on this item (`work_link`) and validation waits for
  it to merge.

## Left to the builder

- File names inside the package and the names of the two settings exports.
- How the spell rule loads and merges settings with `cspell-lib`, within RULE-3.
- How the documented hooks detect a missing install on Linux, macOS and Windows, within HOOK-2.
- The test runner (yak-analyzer uses `node:test`; keeping it is the default), lint and format
  tooling, following the sibling repositories.
- The CI workflow's layout, action pins and job names, and the go-public checklist's wording.
- The README's order and wording, within DOC-1 to DOC-4.
