# Own the setup that repositories copy

**Status:** draft.

**Work item:** `2026-12-26-own-the-copied-setup`, the owner's record of this work in the owner's work tracker. It holds
the brainstorm, this spec's approval and the validation. No issue.

**Amends:** [`docs/specs/2026-12-18-shared-commit-config-design.md`](2026-12-18-shared-commit-config-design.md) (**the
1.0 spec**) and four later specs. [What this replaces](#what-this-replaces) lists the requirements that no longer hold.

"The session" is the AI coding session that wrote this spec with the owner. "Session's call" marks a choice it made;
"(owner)" marks one the owner made. "A repository" is one that uses this package. "The British list" is the package's
list of British spellings, each with the American one to write, in `cspell-base.json`.

## Intent

`@dabay6/commit-config` exists so that dabay6 repositories share one set of commit message and spelling rules. The
rules are shared. The setup around them is not: the README shows a hook, a CI job, a `cspell.json` and a
`commitlint.config.mjs`, and each repository copies them.

Six repositories have moved onto the package, each in a session of its own, and the copies have already drifted. Read on
2026-12-26:

- **The hook:** the four repositories that use husky (a tool that installs git hooks from npm) have four different
  texts. None of them needed a difference.
- **Spell-checking files:** the README mentions a command (`cspell --no-progress .`) but asks for none, so the six
  repositories have five different ones. One of them names no files, so it checks nothing.
- **The CI check:** a job of its own in four, a step of another job in two. In two of the six it does not block a merge.
- **What the check skips and allows:** each found the same lockfiles, changelogs and GitHub's `cancelled()` by itself.

Where a repository's problem was fixed in the package, the next one did not have it. Where it was fixed in the
repository, or the README left a choice open, the next session chose again.

The owner's aim: a repository that depends on the package needs a minimal amount of configuration to be up and running,
nothing is left to an agent's interpretation from one session to the next, and any difference a repository needs is an
option of the package.

So the package takes over the setup. A repository installs it, runs one command, puts one step in CI, and edits one
settings file.

## Goals, non-goals and anti-goals

**Goals:**

- One place, this package, holds the hooks' logic, the spell check of files, the CI check and the common exceptions.
- Every repository has the same setup, byte for byte, apart from its settings file.
- The spell check is always on: for the message and the files of a commit as it is made, and for every file in CI
  (owner). Refusing British spellings is the only part of it that a setting can turn off (owner).
- A new option is easy to add later (owner), and adding one changes nothing for a repository that does not use it.

**Non-goals:**

- Changing any repository but this one. After the release each moves in a pull request of its own.
- Changing the rules for messages: the types, the limits and the British list stay.
- Getting repositories onto one version (owner). They differ because the package is still changing.
- Turning a repository's old `cspell.json` into the new settings by a program. It happens once in each repository.
- Setting GitHub's required checks. The package says it must be done; a person does it.

**Anti-goals,** failures even if it technically works:

- A repository that has to edit a file the package wrote.
- A Dependabot pull request for a minor or patch release that fails because the setup is out of date.
- A setup step that a session has to work out from prose.

## Overview

A repository, once set up, holds:

| File | Whose | What it is |
|---|---|---|
| `commit-config.jsonc` | the repository's | the settings, the only file anyone edits |
| `.githooks/commit-msg`, `.githooks/pre-commit` | the package's | a few fixed lines that call the package |
| `.githooks/.gitattributes` | the package's | keeps the hooks' line endings as `sh` needs them, on Windows too |
| `cspell.config.mjs` | the package's | lets cspell itself, and tools that run it, use the same settings |
| `package.json` | the repository's | one development dependency, and a `prepare` script that turns the hooks on |
| a workflow in `.github/workflows/` | the repository's | one step that runs the check |

"The written files" below are the four that are the package's.

The package has one command, `dabay6-commit-config`:

| Command | Run by | What it does |
|---|---|---|
| `setup` | a person, once, and after a major update | writes the package's files and says what is left to do |
| `check` | CI, or a person | checks the setup, every file, and a pull request's messages |
| `message <file>` | the `commit-msg` hook | checks the message being written |
| `staged` | the `pre-commit` hook | spell-checks the files in the commit being made |
| `hooks` | the `prepare` script, at `npm ci` | tells git to use `.githooks/` |

## Requirements

### One install

- **PKG-50** `@commitlint/cli` and `cspell` become dependencies of the package, pinned to exact versions like the
  others. A repository installs `@dabay6/commit-config` and nothing else for this. The `@commitlint/cli` peer dependency
  goes. The `cspell` command is needed even if the package's own code uses only `cspell-lib`: tools outside the package,
  the owner's work tracker among them, run it from `node_modules/.bin` with the repository's cspell config. npm puts it
  there as long as the repository installs no other version of cspell; a test holds that on the packed package.
- **PKG-51** The package runs its own commitlint and cspell, found from its own folder, never from a fixed path in the
  repository's `node_modules`: npm puts them elsewhere when the repository has another version. Tried 2026-12-26: with
  `@commitlint/cli` 20.1.0 in the repository's own `package.json`, the package still ran its 21.3.0. The 1.0 spec kept
  commitlint out of the dependencies because the hooks ran it by such a path; they no longer do.
- **PKG-52** `@commitlint/rules` leaves the dependencies and the plugin object. It was added in 1.2.3 because a
  repository's own, older commitlint could lack the code of a rule; that commitlint is no longer used.
- **PKG-53** The package exports `./cspell` (what `cspell.config.mjs` loads) and `./package.json`. The default export
  and the two cspell settings files are no longer exported, since no repository imports them once it has moved.
- **PKG-54** `dabay6-commit-config` is the package's only command. `dabay6-commit-check` goes (session's call): a
  repository that takes 2.0.0 without moving fails in CI, and does not pass half set up.

### The settings file

- **SET-1** `commit-config.jsonc`, at the repository's root, is JSON that allows comments and trailing commas (session's
  call: two repositories explain their exceptions in comments).
- **SET-2** These are all the settings (session's call on names and shape). Every one may be left out:

  | Setting | Accepts | Default | Meaning |
  |---|---|---|---|
  | `helpUrl` | a URL | this README's "Fixing a refused message" | the link printed under a refused message |
  | `allowBritish` | `true` or `false` | `false` | `true` accepts British spellings (SPELL-52) |
  | `words` | a list of words | none | the repository's own words, allowed in messages and files |
  | `britishWords` | a list of words | none | words on the British list, or names that hold one, it has to keep, allowed in messages and files |
  | `skip` | a list of paths | none | files not to spell-check, beside the common ones (SPELL-54) |
  | `exceptions` | a list of exceptions (SET-3) | none | what only some files may contain |

  `$schema` is also accepted, for editors.
- **SET-3** An exception has `files`, a list of paths, and at least one of `words`, `britishWords` and `dictionaries`.
  Those apply only in the files named, never in commit messages, and nor does `skip`: messages have `words` and
  `britishWords`. `dictionaries` names dictionaries that come with cspell, such as `rust`, for documents that quote
  code. For example:

  ```jsonc
  {
    "$schema": "./node_modules/@dabay6/commit-config/settings.schema.json",
    "words": ["bindgen", "rustc"],
    // Stored in the database, so it cannot change.
    "britishWords": ["cancelled"],
    "skip": ["tests/fixtures/**"],
    "exceptions": [
      // Misspelled on purpose, to try the search.
      { "files": ["tests/search.test.ts"], "words": ["titanc"] },
      { "files": ["docs/plans/**"], "dictionaries": ["rust", "sql"] }
    ]
  }
  ```

- **SET-4** Paths in `skip` and `files` are glob patterns from the repository's root, with `/` on every system. `**`
  crosses folders, `*` does not, and both match names that start with a dot. `CHANGELOG.md` means the one at the root;
  `**/CHANGELOG.md` means every one. A pattern that matches a folder covers everything in it, as cspell has it (tried
  2026-12-26): `tests/fixtures` and `tests/fixtures/**` mean the same, and so do `docs/*` and `docs/**`, while
  `docs/*.md` covers only the Markdown files directly in `docs`.
- **SET-5** One file in the package, `settings.schema.json`, a JSON Schema, describes every setting: its name, what it
  accepts, its default and its meaning. The check of the settings file is made from it, editors read it through
  `$schema`, and a test holds the README's table to it. Adding an option is one entry there and the code that acts on it
  (owner: easy to extend).
- **SET-6** Every setting has a default, so a settings file written for an older version stays right when an option is
  added.
- **SET-7** Every command that reads the settings refuses a file with an unknown setting, a wrong type, a dictionary
  cspell does not have (cspell itself says nothing about one), or text that is not JSON. `cspell.config.mjs` fails in
  the same way, so that a tool that runs cspell stops and does not check with other rules. The message names the file,
  the setting and what is accepted, such as `commit-config.jsonc: "allowBritsh" is not a setting: did you mean
  "allowBritish"?` For a setting it does not know, it adds that a newer version of the package may be needed.
- **SET-7a** A word in `words` that is on the British list is no error in the file, and is not allowed by it either: it
  is refused where it is used, as today. So a release that adds a word to the list cannot make a settings file invalid
  and stop every commit.
- **SET-8** This is the only settings file. The package's commands do not read any other cspell or commitlint config, in
  the repository or in a person's home folder. cspell adds one from the home folder to every check unless it is kept
  from it (tried 2026-12-26), so that a word would pass on one machine and fail in CI.
- **SET-9** cspell's comments inside a file keep working, for that file: the six repositories hold over 200, nearly all
  of them naming the words (`cspell:ignore`, `cspell:words`) or the quoted phrase (`cspell:ignoreRegExp`) they allow.
  `cspell:disable`, which turns the check off, is allowed for a passage, when `cspell:enable` follows; `staged` and
  `check` refuse one that is never turned back on (owner). This stops an accident, not intent: a comment written to
  match everything would still turn the check off for its file, in plain sight in the diff (see [Risks](#risks)).

### The spell check

- **SPELL-50** What a file may contain is decided in one place: code that turns the settings file and the package's base
  settings into cspell settings. `staged`, `check` and `cspell.config.mjs` all use it, and the message check adds its
  patterns for code, links, paths and hashes to it, as today. Tried 2026-12-26 on copies of three repositories, the
  largest among them: cspell run with such a config, and the package's code, checked and refused the same files. This is
  about what files contain; cspell itself does not check their paths (SPELL-58).
- **SPELL-51** `allowBritish: false` is what the package does today: the British list is refused, with the American
  spelling named.
- **SPELL-52** `allowBritish: true` accepts British spellings in messages and in files: every word of the British list,
  and every word of cspell's British dictionary. It still refuses words no dictionary knows. Removing the list is not
  enough. Tried 2026-12-26 on its 4,281 words: with only the list removed 3,513 are still refused, with cspell's British
  dictionary added 538 are, and with the list's own words allowed as well none is.
- **SPELL-53** A word in `britishWords` is allowed in that form only, in upper or lower case: `mould` allows `Mould`,
  but not `moulds` or `mould's`, which need entries of their own. That is how `ignoreWords` works today, which it
  replaces. A word there that is not on the British list is allowed too, and is no error, so that the list can change
  without making a settings file invalid.
- **SPELL-53a** An entry in `britishWords` that holds anything but letters and apostrophes, such as `!COLOUR` or
  `Main_Colour`, is matched exactly as written, capitals included, and allows nothing else. It is for fixed names in a
  format or an interface. cspell's own `ignoreWords` cannot do this for `!COLOUR`: it does not see the `!`, and allowing
  `COLOUR` lets every "colour" pass (tried 2026-12-26). The names of LDraw, a file format for brick models, are the case
  at hand; the repositories that read it list them in their own settings (owner).
- **SPELL-54** These are always skipped: anything under `node_modules`, lockfiles (`package-lock.json`,
  `npm-shrinkwrap.json`, `yarn.lock`, `pnpm-lock.yaml`, `Cargo.lock`, `uv.lock`, `poetry.lock`), `CHANGELOG.md`,
  `.gitignore`, `*.DotSettings`, all of them in any folder, and the settings file itself. Binary files are skipped too,
  as cspell tells them: by the file's name when it knows the type, otherwise by the content.
- **SPELL-55** These are always allowed, since GitHub owns them and any repository with a workflow can meet them: calls
  of `cancelled()`, and the status value `'cancelled'` in single quotes. Calls of `is_cancelled()`, the same name in
  other projects' code, are allowed with them (session's call).
- **SPELL-56** The values of `class`, `id` and `for` are checked in HTML and Vue files, and so is `v-for`. cspell skips
  them by default, `v-for` only because it ends in `for`. One repository found three British spellings there, and the
  package never took the fix. Tried 2026-12-26 on its 225 Vue files: checking them refuses nothing today.
- **SPELL-57** Every place a word is refused is reported. cspell stops at five for each word and a hundred for each file
  by default.
- **SPELL-58** The path of each file checked is spell-checked too, with the settings that apply to that file, so an
  exception can allow a word in one path. A refused one is reported as `path: word in the file's name`, with the
  preferred spelling as in SPELL-59. One repository does this today, because the owner found a British spelling in a
  file name there; every repository gets it (session's call), now because adding it later would be a major release
  (REL-51). Tried 2026-12-26 on all six: five words in two of them are refused, one of them British.
- **SPELL-59** A refusal in a file is one line: `path:line:column: word`, with ` (use color)` when cspell prefers a
  spelling. After the last one comes how to fix it, for the kinds of word refused: for one on the British list, the
  American spelling, or `britishWords` when it cannot change, saying so also when the word is already in `words`, which
  does not allow it; for any other, the right spelling, or `words` for a name or a term. A refused message ends with the
  same advice, beside the help link.

### The hooks

- **HOOK-50** git runs the package's hooks directly from `.githooks/`, through its `core.hooksPath` setting. husky and
  Husky.Net are no longer used, in any repository, .NET included (owner). In all six repositories they only ran this
  package's check.
- **HOOK-51** Each hook only checks that `node` is on the path and that the package is installed, then starts the
  package's command from its fixed place, `node_modules/@dabay6/commit-config/`. When either is missing it refuses the
  commit with one line that says what to do: install Node, or run `npm ci`. It looks for the command's own file, so a
  worktree that still has 1.x installed gets that line too; the command itself says when Node is too old for it. It
  never runs `npx`, which could fetch a package. Everything else is in the package, so the hooks' text rarely changes.
- **HOOK-52** `commit-msg` runs `message`, which checks the message as today: the same rules, the same messages left
  unchecked (merges and Dependabot's, among others), and the same output but for SPELL-59's advice.
- **HOOK-53** `pre-commit` runs `staged`, which spell-checks the files the commit adds, changes or renames, and their
  paths (owner: only the files in that commit, in every repository, not an option). It reads each file as staged, not as
  it is on disk, so a commit of part of a file is judged by what goes into it. Both hooks read the settings file the
  same way, from git's index, so a word added there but not staged does not pass here and then fail in CI. When git's
  index does not hold the file yet, as right after `setup`, they read it from disk; when it is not there either, they
  refuse the commit and say to run `setup`. When a commit is refused and the file on disk differs from the one in the
  index, the refusal ends by saying so, and to stage it. It works for `git commit -a` and `git commit <path>`, for which
  git gives the hook a temporary index. A commit that concludes a merge is judged like any other, so by every file the
  merge changes on this branch.
- **HOOK-54** `hooks`, run by `prepare`, sets `core.hooksPath` to `.githooks`, replacing what husky left there. The
  setting is the clone's, shared by all its worktrees. Outside a git checkout it prints one line and succeeds. When npm
  packs or publishes a package, which also runs `prepare`, it does nothing: npm sets `npm_command` to `pack` or
  `publish` then (tried 2026-12-26). An install that leaves out development dependencies (`npm ci --omit=dev`) has no
  such command, and npm then fails, as it does with husky today: such an install needs `--ignore-scripts` too, and the
  README says so. None of the six repositories installs that way.
- **HOOK-55** What this gives, and the README says: a new clone checks nothing until `npm ci` has run there, as today. A
  new worktree (a second checkout made with `git worktree add`) refuses commits until `npm ci` has run in it, which with
  husky it did not. `npm ci --ignore-scripts` turns no hook on.
- **HOOK-56** Other files in `.githooks/` are the repository's own. A repository's own step inside the package's two
  hooks is not supported until one needs it; it would then be an option.

### Setup

- **SETUP-1** `npx --no-install dabay6-commit-config setup`, run at the repository's root after installing the package,
  writes the written files, and turns the hooks on (HOOK-54). Run again with nothing to change, it changes
  nothing and says so.
- **SETUP-2** When there is no `commit-config.jsonc`, it writes one with only `$schema`. It never changes an existing
  one.
- **SETUP-3** Each written file says in its first lines that the package writes it and that settings go in
  `commit-config.jsonc`. Setup replaces a file that has that mark. For a file of the same name without it, setup
  changes nothing at all, names the file, and exits with an error.
- **SETUP-4** It marks both hooks executable, on disk and in git's index, so that hooks committed from Windows run on
  Linux: git ignores a hook that is not executable. Marking them in the index also stages them, and setup says so.
- **SETUP-5** In `package.json` it sets `scripts.prepare` to `dabay6-commit-config hooks` when there is none or it is
  `husky`. When it holds something else, setup leaves it and prints what to add. There is always a `package.json` by
  then: `npm install` makes one where there was none, as in a .NET repository. When git does not ignore `node_modules`,
  it adds `node_modules/` to `.gitignore`. It changes no other file.
- **SETUP-6** It ends with what is left for a person, each only when it applies:
  - commit the files it wrote or changed, each named, with `package.json` and `package-lock.json`;
  - where there is an old cspell or commitlint config or a `.husky/` folder, a link to the README's "Moving onto the
    package" (DOC-51). It deletes nothing itself;
  - the CI steps (CI-50), when no file in `.github/workflows/` runs `dabay6-commit-config check`;
  - always, one line: the job that runs the check must be a required check on the default branch.

### The CI check

- **CI-50** The README and `setup` give the same fixed block. It goes into a job the default branch requires (owner: the
  check blocks merges in every repository), or is a job of its own that is then made required:

  ```yaml
  - uses: actions/checkout@v7
    with:
      fetch-depth: 0
      persist-credentials: false
  - uses: actions/setup-node@v7
    with:
      node-version: 22
  - run: npm ci --ignore-scripts
  - run: npx --no-install dabay6-commit-config check
  ```

  In a job that already checks out the code, sets up Node or installs, those steps are not repeated; the text beside the
  block says that the checkout needs `fetch-depth: 0`. The job must run on pull requests, and may run on pushes too.
- **CI-51** `check` runs three parts, always all of them, and fails when any does:
  1. **Setup:** the settings file is there and right (SET-7); each written file is what this version writes, line
     endings aside; both hooks are executable in git; `prepare` in `package.json` contains `dabay6-commit-config hooks`,
     or `dabay6-commit-config.mjs hooks`, which starts the same command by its file, alone or among other commands; and
     there is no other cspell or commitlint config for the repository, since people and tools would believe it: any file
     that cspell or commitlint finds by itself from the root, in `.vscode/` and `.config/` too, such as `cspell.json`,
     `.cspell.yaml`, `commitlint.config.mjs` or `.commitlintrc`, but for `cspell.config.mjs`. In `package.json`, which
     both also read, a `cspell` or `commitlint` key is refused in the same way. Outside CI it also checks that
     `core.hooksPath` is `.githooks` (see [Risks](#risks)).
  2. **Files:** every file git tracks, and its path, dot folders included, as it is on disk. Submodules, symbolic links
     and files deleted on disk are left out, by `staged` too.
  3. **Messages:** on a pull request, each commit the head has and the base branch does not, as `dabay6-commit-check`
     does today, with the same check that the history is there. On any other event it says in one line that there are no
     messages to check. `--from <rev> --to <rev>` gives a range by hand.
- **CI-52** A written file that differs is reported without guessing why: `.githooks/pre-commit is not what
  @dabay6/commit-config 2.0.0 writes: run "npx --no-install dabay6-commit-config setup" and commit the result.`
- **CI-53** For the files it prints how many were checked and how many skipped, so a `skip` that is too wide shows. A
  `skip` that leaves no file to check is refused, since the spell check is always on.
- **CI-54** A person can run the same command before pushing. It then checks the setup and the files, and messages only
  with `--from` and `--to`, such as `--from origin/main --to HEAD`. It exits with 0 when all is well, 1 when something
  was refused, and 2 for wrong arguments.

### This repository

- **SELF-1** This repository uses its own setup: a `commit-config.jsonc`, the written files, and `check` in CI, in place
  of `.husky/`, `commitlint.config.mjs`, `cspell.json`, `.cspell/` and the `commits` job. The hooks start the package
  from `node_modules/@dabay6/commit-config/`, so here `prepare` is a script of this repository's, which links that
  folder to the repository's root, followed by `node bin/dabay6-commit-config.mjs hooks`. The written files are then the
  ones every repository has, and this repository's lint holds `cspell.config.mjs` to the Biome and ESLint configs the
  owner's repositories share. CI installs without scripts, so there it runs the command's file with `node` from the
  working tree, as the `commits` job does now. The script, like `hooks`, does nothing when npm packs or publishes, as
  the tests and the release workflow have it do.
- **SELF-2** husky, the .NET setup in CI, and the examples and tests of the husky and Husky.Net hooks go (owner: drop
  both).
- **SELF-3** The tests install the packed package in scratch repositories, on Linux and Windows, as today. They cover at
  least:
  - setup in an empty repository, twice; setup over a file it did not write; and setup over an old husky setup;
  - a commit refused for its message, for a staged file, and for a file's name; a partly staged file, judged by the
    staged part; `git commit -a` and `git commit <path>`;
  - a new worktree refusing until `npm ci`, and hooks that say what to run when Node or the package is missing;
    - a name such as `!COLOUR` in `britishWords`, allowed while `COLOUR` and `colour` are refused;
  - each refusal of SET-7, `allowBritish` both ways, and an exception that applies only in its files;
  - `check` on a pull request, a push and a range, and each part of it failing;
  - the same verdicts on what files contain from `check` and from cspell run with `cspell.config.mjs`;
    - a repository that has another version of commitlint itself;
  - a pattern that names a folder, in `skip` and in an exception, with the same verdicts from `check` and cspell;
  - a broad exception and a broad `skip` that change nothing for messages;
    - `cspell:disable` with and without `cspell:enable`;
  - what SPELL-54 to SPELL-57 skip, allow, check and report;
  - a cspell config in the home folder that changes nothing;
  - the names of cspell's dictionaries and of the config files `check` refuses, held as a list in the test, so that an
    update that changes either fails here first (REL-51).

### Documentation

- **DOC-50** The README's setup is the whole of it, in order: install, run `setup`, add the CI step, commit it all, make
  the CI job required. Then the settings table, the commands, and what each refusal means. The instructions that ask a
  repository to copy a hook, a `cspell.json` or a `commitlint.config.mjs` go.
- **DOC-51** "Moving onto the package" gets a table for a repository on 1.x, saying where each part of its old setup
  goes:

  | Before | In 2.0 |
  |---|---|
  | the word list in `.cspell/` | `words` |
    | `words`, and dictionaries of its own | `words`, or an exception's `words` when only some files use them |
  | `ignoreWords` | `britishWords` for a word on the British list, `words` for any other |
    | `dictionaries` that come with cspell | `dictionaries` in an exception, for the files that need it. No repository has one for all its files today |
  | `flagWords` | nothing: a word every repository should refuse goes on this package's list |
    | `ignorePaths` | `skip`, without what SPELL-54 already skips, and written from the root: cspell matches a name without a `/` in any folder, so `notes.md` becomes `**/notes.md` |
  | `overrides` | `exceptions` |
  | `ignoreRegExpList` | nothing, for the names SPELL-55 allows; `britishWords` for a fixed name with a British word in it; otherwise `words`, or `skip` for the file |
  | `helpUrl` in `commitlint.config.mjs` | `helpUrl` |
  | the `spell` script, and the CI steps that ran it or `dabay6-commit-check` | the one CI step |
  | Dependabot's exceptions for commitlint and cspell | nothing |

  After it comes the order: install, run `setup`, move the settings by the table, delete the old setup, then run
  `check`, which fails while an old config is there. What to delete: `.husky/`, `.cspell/`, the cspell and commitlint
  configs, and `husky`, `@commitlint/cli` and `cspell` in `package.json`; in a .NET repository, Husky.Net as well.

- **DOC-52** The README gives the time a commit takes with both hooks, measured as today's figure was.

### Release

- **REL-50** This is released as 2.0.0, since every repository has to change its setup to take it (session's call, from
  the version policy).
- **REL-51** The version policy gets two lines. **Major** also covers a release that changes a written file, or needs a
  change to a settings file or a CI step. It covers as well an update of cspell that drops a dictionary, or one that
  makes `check` refuse more config files. So a minor or patch update never needs `setup`, and never fails the setup part
  of `check` (CI-51). A minor one can still refuse text, as today: a newly listed British spelling, or a change in
  cspell's dictionaries. Since `check` reads every file, that now shows in the update's own pull request. The policy for
  `cspell-lib` and the commitlint packages also covers `cspell` and `@commitlint/cli`, and Dependabot moves `cspell` and
  `cspell-lib` here together.
- **LIVE-50** The live check, the steps a person follows to see the change working, runs in a scratch folder with its
  own home folder, on the packed package:
  1. In a new repository, install and run `setup`; see what it writes and prints, and commit that.
  2. Commit a file with `colour` in it: refused, naming `color`. Fix it and commit with a bad message: refused. Fix
     that: accepted.
  3. Add a worktree and commit there: refused, saying to run `npm ci`.
  4. Edit a hook and run `check`: refused, saying to run `setup`.
  5. In a copy of a real repository that is on 1.x, move its settings over by DOC-51's table and run `check`.

## What this replaces

- In the 1.0 spec, whole: PKG-2, PKG-3 and SPELL-2 (what a repository imports and writes), HOOK-1 to HOOK-3, and TEST-6.
- In the 1.0 spec, in part:
  - PKG-4, on the peer dependency and on cspell. Exact pins stand.
  - RULE-3, on merging the repository's own cspell config and searching for it (now SET-8 and SPELL-50). Which parts of
    a message are checked stands.
  - SPELL-1, on exporting the two settings files. What they hold stands, with what SPELL-54 to SPELL-57 add.
  - CHECK-1 to CHECK-4 and CHECK-6, on the command's name, whose commitlint and config it runs, and its doing nothing
    else. Which commits it checks stands, and CHECK-5 whole.
  - TEST-1 to TEST-3 and TEST-5, on a consumer that installs commitlint and cspell, extends the package, has a
    `cspell.json`, and commits through husky and Husky.Net (now SELF-3). Testing the packed package, the rules' cases,
    and Linux and Windows stand.
  - DOC-1 and DOC-3, on the two configs, the two hooks and the word list (now DOC-50 and SPELL-59).
    - RULE-2, on setting `helpUrl` in a commitlint config (now SET-2).
  - REL-2 and REL-2a, which REL-51 adds to, and REL-4, on a repository's own spell script showing new findings: `check`
    does now.
- In the two British-list specs of 2026-12-18 and 2026-12-19: what DOC-11, DOC-12 and DOC-21 say about `ignoreWords` and
  the word list, which `britishWords` and `words` replace. The rest stands.
- PKG-5 stands: the package has no install scripts, and `prepare` is the repository's own.
- In [`2026-12-20-fresh-clone-hook-readme-design.md`](2026-12-20-fresh-clone-hook-readme-design.md): all of it, since
  both hooks it describes go.
- In [`2026-12-26-ship-commitlint-rules-design.md`](2026-12-26-ship-commitlint-rules-design.md): PKG-40, PKG-41, TEST-41
  to TEST-41b and REL-40. TEST-40 stands, against the commitlint the package brings.

## Alternatives considered

- **Keep `cspell.json` as the file a repository edits,** importing more from the package. In its favor: no new format,
  editors read it, and it can hold any exception. Rejected (session's call): it accepts every cspell setting, so each
  session can again solve the same problem its own way, and a repository could turn the check off, which the owner ruled
  out. The closed list was tried on the six repositories' real settings: it holds all of them but one, a pattern in one
  repository that matches two project names.
- **Keep the setup in the README and check it.** Smaller: a command that compares a repository with the README.
  Rejected (owner's aim): it finds drift, but each session still does the setup by hand.
- **Write a whole CI workflow, or publish a reusable one.** Nothing to paste. Rejected (session's call): one repository
  can only require a job it already has, so there the check must be a step; and Dependabot updates the actions in a
  workflow, which would then no longer be what the package wrote.
- **Keep husky and Husky.Net behind an option.** Rejected (owner): they only run this package's check, and two runners
  mean two hook texts and two sets of steps. What is given up: a person's own husky startup file is no longer read.
- **Point `core.hooksPath` at a folder inside the installed package.** No hook files in the repository, so nothing to
  write or compare. Rejected (session's call): in a new worktree that folder is missing until `npm ci`, and git then
  accepts any commit without a word. With the hooks in the repository, that worktree refuses (HOOK-55).
- **Leave the hooks' text in the README, as decided on 2026-12-20,** when the owner dropped a stub that calls the
  package. Reversed here: that was about one message in one hook; since then four repositories have been found with four
  texts.
- **Turn the hooks on from an install script of the package.** No `prepare` line would be needed. Rejected (session's
  call): changing a repository's git settings from a dependency's install script is a surprise, and many turn such
  scripts off.
- **Write a `cspell.json` generated from the settings.** Rejected (session's call): every added word would mean running
  `setup` again. `cspell.config.mjs` reads the settings when cspell loads it.
- **Write no cspell config at all.** Rejected (session's call): the owner's work tracker spell-checks plans and specs
  with the cspell config of the repository it is in, and would stop.
- **One list for `words` and `britishWords`.** Shorter. Rejected (session's call): a session that meets "colour" refused
  would add it as it adds any word, and the refusal would mean nothing.

## Risks

- **A bad release breaks commits in every repository that takes it.** Each pins an exact version. Within 2.x it gets out
  by pinning the one before, and taking out a setting that version does not have. From 2.0.0 back to 1.x it reverts the
  pull request of its move, since the hooks and the old configs changed with it.
- **Security.** `cspell.config.mjs` is code, and any tool that runs cspell in the repository runs it; the
  `commitlint.config.mjs` it takes the place of was code too. git runs what a checked-out branch has in `.githooks/`, as
  it did with husky, so a stranger's branch is to be read before it is checked out, as before. Nothing new is fetched or
  sent, and commitlint and cspell already ran on every commit.
- **Lost work.** `setup` overwrites only files with the package's mark, and edits only `package.json` and `.gitignore`,
  both in git. It looks at everything first and writes last, so it either refuses with nothing changed or can be run
  again. It never deletes.
- **An install on an old branch turns the hooks off.** `core.hooksPath` is shared by all worktrees of a clone, so `npm
  ci` on a branch from before the move points it back at husky's folder, and moved worktrees then accept commits
  unchecked. Running `npm ci` in a moved one puts it right; `check` on a person's machine reports it; CI checks the pull
  request in any case. It ends when a repository's last old branch does. The README's section on moving says so.
- **A commit takes longer.** Measured 2026-12-26 on Linux: about 1.9 seconds for the message and 1.4 for one staged
  file. Every file of the largest repository (2,885 checked) takes about 15 to 18 seconds in CI. Accepted: the owner
  wants both checks on every commit.
- **An existing misspelling stops an unrelated commit** that touches the same file. Each repository's move fixes or
  excepts all it has first; `check` shows them.
- **A repository needs something the settings do not hold.** It becomes a new option here (SET-5), or the file is
  skipped meanwhile.
- **A comment in a file turns the check off for it.** SET-9 refuses the plain case. The rest is left to whoever reads
  the pull request: telling a broad pattern from a narrow one by a program would be guesswork.
- **The CI step is missing, or its job is not required.** Nothing in the repository can stop that. `setup` says both,
  and each repository's move includes making the job required.
- **A branch from before a repository's move** has no `.githooks/`, so git finds no hook there and checks nothing until
  the branch is updated. CI still checks its pull request.
- **git clients on Windows.** The hooks need the `sh` that comes with Git for Windows, as husky's did. The tests run
  there (SELF-3).

## Left to the builder

- The JSONC parser, and how the settings are checked against the schema, within SET-5 and SET-7.
- Whether `staged` and `check` use cspell's library or its command, within SPELL-50. In the session's trial the library
  did not apply skipped paths to a text given to it, so with the library the code has to match those itself.
- How the message check gets the settings, and how files are shared between the commands.
- The exact wording of messages beyond those given here, and the order of the README's later sections.
