# @dabay6/commit-config

<!-- cspell:ignore cancelled colour mould moulds Geoff Kuenning Titze wordlist bindgen rustc titanc -->

Commit message rules and a spell check for dabay6 repositories, as one npm package: the rules, the git hooks that apply
them to each commit, and the check that applies them in CI. It runs [commitlint](https://commitlint.js.org/) and
[cspell](https://cspell.org/), which it brings itself.

A repository installs the package, runs one command, adds one step to CI, and edits one file, `commit-config.jsonc`. It
copies nothing else, so every repository has the same setup.

## What it checks

### A commit message

A commit message is `type(scope)!: subject`, then an optional body and footer, as
[Conventional Commits](https://www.conventionalcommits.org/) says.

- **The type** is one of `feat`, `fix`, `docs`, `style`, `refactor`, `perf`, `test`, `chore`, `ci`, `build`,
  `revert`, `wip` and `deps`.
- **The scope,** when there is one, is in kebab-case: `fix(some-scope): …`.
- **The subject** is from 4 to 72 characters, counted after `type(scope)!: `. It may be in sentence case, but not
  in PascalCase or upper case, and it ends in no period or space. The header as a whole has no limit.
- **Every body line** is empty or from 4 to 80 characters. Lines starting with `#`, which git writes as comments,
  are skipped, and so is everything from git's scissors line
  (`# ------------------------ >8 ------------------------`) down, which `git commit -v` writes above the diff.
- **The spelling** of every part is checked in American English, unless the repository accepts British spellings (see
  [Settings](#settings)). A word on the package's British
  list is refused, and the refusal names the American spelling: `colour (use color)`. The list holds most spellings
  with an "s" where Americans write a "z", and the common ones of other kinds. It does not hold every British spelling:
  any other word cspell does not know is refused by name, with the spelling to use only when cspell prefers one.
  Text in backticks, links, file paths and commit hashes are not checked.
- **Not checked at all:** merge commits, `fixup!`, `squash!` and `amend!` commits, git's own `Revert "…"`
  messages, and commits Dependabot makes, known by their `Signed-off-by: dependabot[bot] <support@github.com>`
  line.

A refused message names each rule it broke, such as `[type-enum]` or `[subject-max-length]`, with the limit, and
links to [Fixing a refused message](#fixing-a-refused-message).

### The files

Every file git tracks is spell-checked, its path included: the files in a commit as it is made, and all of them in CI.
The words refused are the same as in a message, but nothing is left out for being code, a link or a path.

- **Always skipped,** in any folder: `node_modules`, lockfiles (`package-lock.json`, `npm-shrinkwrap.json`, `yarn.lock`,
  `pnpm-lock.yaml`, `Cargo.lock`, `uv.lock`, `poetry.lock`), `CHANGELOG.md`, `.gitignore`, `*.DotSettings`, binary
  files, and `commit-config.jsonc` itself.
- **Always allowed:** GitHub's own `cancelled()` and `'cancelled'`, and `is_cancelled()`.
- **A comment in a file** can allow a word there, as cspell has it: `cspell:ignore` with the word. `cspell:disable`
  turns the check off for a passage, and is refused unless `cspell:enable` follows.

## Setup

The package needs Node 22.18 or later. In the repository's root:

1. **Install it,** and nothing else for this. In a repository without a `package.json`, such as a .NET one, npm makes
   one:

   ```sh
   npm install --save-dev --save-exact @dabay6/commit-config
   ```

2. **Run setup.** It writes the package's files, turns the hooks on, and ends with what is left to do:

   ```sh
   npx --no-install dabay6-commit-config setup
   ```

3. **Add the CI step,** in a job that runs on pull requests:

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

   A job that already checks out the code, sets up Node or installs does not repeat those steps, but its checkout needs
   `fetch-depth: 0`: the check reads the history of the pull request.
4. **Commit it all,** with `package.json` and `package-lock.json`.
5. **Make that job required** on the default branch, in the repository's settings on GitHub. Until it is, a pull request
   that fails the check can be merged.

Setup writes `.githooks/commit-msg`, `.githooks/pre-commit`, `.githooks/.gitattributes` and `cspell.config.mjs`. Don't
edit them: `check` refuses one that differs, and the next `setup` replaces it. A repository's other files in
`.githooks/` are its own. `cspell.config.mjs` is for cspell itself, and editors and tools that run it: it gives them the
same settings.

## Settings

`commit-config.jsonc`, at the repository's root, is the only file to edit. It is JSON that may hold comments and
trailing commas, and every setting may be left out:

| Setting           | Accepts              | Default                                  | Meaning                                                                                               |
| ----------------- | -------------------- | ---------------------------------------- | ----------------------------------------------------------------------------------------------------- |
| `helpUrl`         | a URL                | this README's "Fixing a refused message" | the link printed under a refused message                                                              |
| `allowBritish`    | `true` or `false`    | `false`                                  | `true` accepts British spellings                                                                      |
| `words`           | a list of words      | none                                     | the repository's own words, allowed in messages and files                                             |
| `britishWords`    | a list of words      | none                                     | words on the British list, or names that hold one, that it has to keep, allowed in messages and files |
| `skip`            | a list of paths      | none                                     | files not to spell-check, beside the common ones                                                      |
| `exceptions`      | a list of exceptions | none                                     | what only some files may contain                                                                      |
| `acceptedCommits` | a list of commit ids | none                                     | commits whose messages `check` accepts as they are                                                    |

An exception has `files`, a list of paths, and at least one of `words`, `britishWords` and `dictionaries` (dictionaries
that come with cspell, such as `rust`). It holds only in those files. For example:

```jsonc
{
  "$schema": "./node_modules/@dabay6/commit-config/settings.schema.json",
  "words": ["bindgen", "rustc"],
  // The name of a tool, so it cannot change.
  "britishWords": ["mould"],
  "skip": ["tests/fixtures/**"],
  "exceptions": [
    // Misspelled on purpose, to try the search.
    { "files": ["tests/search.test.ts"], "words": ["titanc"] },
    { "files": ["docs/plans/**"], "dictionaries": ["rust", "sql"] }
  ]
}
```

- **`words` or `britishWords`:** `words` does not allow a word on the British list, even when it already held it, so an
  update that lists more words can refuse one the repository had allowed. Write the American spelling, or put the word
  in `britishWords` when it cannot change.
- **A word in `britishWords`** is allowed in that form, in any case: a plural or a possessive needs an entry of its own.
  An entry with anything but letters and apostrophes in it, such as `!COLOUR` or `Main_Colour`, is a fixed name: exactly
  that is allowed, and nothing else.
- **Paths** are glob patterns from the root, with `/` on every system. `**` crosses folders and `*` does not.
  `notes.md` is the one at the root, `**/notes.md` every one, and a folder's name covers everything in it.
- **Messages** use `words` and `britishWords`, never `skip` or `exceptions`.
- **`acceptedCommits`** takes full commit ids, as `git rev-parse <commit>` prints them, each best with a comment saying
  why it cannot be reworded. It is for old commits only: the hook still checks every new message.

The package reads no other cspell or commitlint config, in the repository or in your home folder. An unknown setting or
a wrong value stops every command, with a line that says what is accepted.

## The commands

`npx --no-install dabay6-commit-config <command>`:

| Command          | Run by                              | What it does                                                |
| ---------------- | ----------------------------------- | ----------------------------------------------------------- |
| `setup`          | you, once, and after a major update | writes the package's files and says what is left to do      |
| `check`          | CI, or you                          | checks the setup, every file, and a pull request's messages |
| `message <file>` | the `commit-msg` hook               | checks the message being written                            |
| `staged`         | the `pre-commit` hook               | spell-checks the files in the commit being made             |
| `hooks`          | the `prepare` script, at `npm ci`   | tells git to use `.githooks/`                               |

They exit with 0 when all is well, 1 when something was refused, and 2 for wrong arguments.

## The hooks

git runs the hooks from `.githooks/`, through its `core.hooksPath` setting, which `npm ci` sets in its `prepare` script.
They judge what goes into the commit: a file as it is staged, and `commit-config.jsonc` as it is staged too, so stage a
word you add there. A commit takes about 3.4 seconds with both hooks, the median of twenty on a Linux machine.

- **In a fresh clone** nothing is checked until `npm ci` has run there, and git gives no warning.
- **In a new worktree,** a second checkout made with `git worktree add`, every commit is refused until `npm ci` has run
  there.
- **Where scripts are off,** with `npm ci --ignore-scripts`, no hook is turned on.
- **An install without development dependencies** (`npm ci --omit=dev`) fails, because `prepare` finds no such command:
  add `--ignore-scripts`.

CI catches what the hooks did not see, once it is in a pull request.

## The CI check

`check` always runs three parts, and fails when any of them does:

- **The setup:** the settings can be used, the written files are what this version writes, the hooks are executable in
  git, `prepare` turns them on, and there is no other cspell or commitlint config. On your own machine, also that this
  clone runs the hooks.
- **The files:** every file git tracks. It prints how many it checked and how many it skipped.
- **The messages** of each commit the pull request has and its base branch does not. On any other event there are none.
  It does not know GitHub's merge queue (`merge_group`).

You can run it before pushing. It checks messages then only when you name the commits:
`npx --no-install dabay6-commit-config check --from origin/main --to HEAD`.

## Fixing a refused message

Rewrite the message so it follows the rule the refusal names:

- **The last commit,** or a commit the hook refused: `git commit --amend`, or commit again with a new message.
- **An older commit** of a pull request: `git rebase -i origin/main`, mark the commit `reword`, and write its new
  message, then push with `git push --force-with-lease`.
- **A commit that cannot be rewritten,** because something outside git names it or a commit after it: add its full id to
  `acceptedCommits` in `commit-config.jsonc`.

For a refused word, in a message or a file:

- **It names an American spelling to use:** use it. For a word that cannot change, such as a tool's name or a stored
  value, add it to `britishWords`.
- **It names the word alone:** correct it, or add a name or a term to `words`.
- **Only some files need it:** add an exception for those files.

Other refusals:

- **"Node is needed" or "is not installed in this checkout":** install Node, or run `npm ci`, then commit again.
- **"is not what @dabay6/commit-config … writes":** run `setup`, and commit the result.
- **"has changes that are not staged":** stage `commit-config.jsonc`, then commit again.
- **"is not in this checkout":** the CI job's checkout needs `fetch-depth: 0`.

## Moving onto the package

For a repository on 1.x, or with its own cspell and commitlint configs. In this order: install the package, run `setup`,
move the settings by this table, delete the old setup, then run `check`, which fails while an old config is there.

| Before                                                                    | In 2.0                                                                                                                                      |
| ------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------- |
| the word list in `.cspell/`                                               | `words`                                                                                                                                     |
| `words`, and dictionaries of its own                                      | `words`, or an exception's `words` when only some files use them                                                                            |
| `ignoreWords`                                                             | `britishWords` for a word on the British list, `words` for any other                                                                        |
| `dictionaries` that come with cspell                                      | `dictionaries` in an exception, for the files that need it                                                                                  |
| `flagWords`                                                               | nothing: a word every repository should refuse goes on this package's list                                                                  |
| `ignorePaths`                                                             | `skip`, without what is always skipped, and written from the root: `notes.md` becomes `**/notes.md`                                         |
| `overrides`                                                               | `exceptions`                                                                                                                                |
| `ignoreRegExpList`                                                        | nothing, for the names always allowed; `britishWords` for a fixed name with a British word in it; otherwise `words`, or `skip` for the file |
| `helpUrl` in `commitlint.config.mjs`                                      | `helpUrl`                                                                                                                                   |
| the `spell` script, and the CI steps that ran it or `dabay6-commit-check` | the one CI step                                                                                                                             |
| Dependabot's exceptions for commitlint and cspell                         | nothing                                                                                                                                     |

**Delete** `.husky/`, `.cspell/`, the cspell and commitlint configs, and `husky`, `@commitlint/cli` and `cspell` in
`package.json`; in a .NET repository, Husky.Net as well.

**Old branches:** every worktree of a clone shares `core.hooksPath`, so `npm ci` on a branch from before the move points
it back at the old hooks, and commits in moved worktrees are then not checked. Run `npm ci` in a moved one to put it
right. A branch without `.githooks/` has no hooks until it is updated. CI checks the pull request either way.

## Versions and releases

Releases follow what they can refuse:

- **Major:** anything that can refuse a message that passed before: a new rule, a tighter limit, a narrower range in the
  CI check, a fix that tightens one of the package's rules, a major update of `cspell` or `cspell-lib`, or an update of
  `@commitlint/cli` or `@commitlint/config-conventional` that tightens a rule the config turns on. Also a release that
  changes a written file, or needs a change to a settings file or a CI step, and an update of cspell that drops a
  dictionary or makes `check` refuse more config files. After a major update, run `setup` and read the release's notes.
- **Minor:** a new British spelling on the list, a new setting, and a minor or patch update of `cspell` and
  `cspell-lib`. **A minor release can refuse text that passed before,** in messages and in files: a new British
  spelling, or a change in cspell's dictionaries or its fixes. It never needs `setup`.
- **Patch:** fixes that refuse nothing new, and updates that change no result.

Pin the exact version, as `--save-exact` does, and let Dependabot move it in a pull request. That pull request's CI
checks every file, so it shows what the update newly refuses in them. If a release refuses what it should not, pin the
version before it and open an issue.

Even with the version pinned, cspell's dictionaries come in by version range: the lockfile holds them still, so
install with `npm ci`.

## Windows and IDE Git clients

The hooks and the CI check run on Linux, macOS and Windows; this repository's CI tests them on Linux and Windows. A Git
client inside an IDE (Rider, Visual Studio, VS Code) runs the same hooks, but only finds `node` if it is on the path the
IDE was started with: when a commit from the IDE says Node is needed and the terminal commits fine, start the IDE from a
terminal, or add Node to the system path.

## License

[MIT](LICENSE)

### The British list's data

Most of the British list was selected and changed from VarCon, version 2020.12.07, the spelling-variant data in
[en-wl/wordlist](https://github.com/en-wl/wordlist). VarCon's notices:

```text
Copyright 2000-2019 by Kevin Atkinson

Permission to use, copy, modify, distribute and sell this array, the
associated software, and its documentation for any purpose is hereby
granted without fee, provided that the above copyright notice appears
in all copies and that both that copyright notice and this permission
notice appear in supporting documentation. Kevin Atkinson makes no
representations about the suitability of this array for any
purpose. It is provided "as is" without express or implied warranty.

Copyright 2016 by Benjamin Titze

Permission to use, copy, modify, distribute and sell this array, the
associated software, and its documentation for any purpose is hereby
granted without fee, provided that the above copyright notice appears
in all copies and that both that copyright notice and this permission
notice appear in supporting documentation. Benjamin Titze makes no
representations about the suitability of this array for any
purpose. It is provided "as is" without express or implied warranty.

Since the original words lists come from the Ispell distribution:

Copyright 1993, Geoff Kuenning, Granada Hills, CA
All rights reserved.

Redistribution and use in source and binary forms, with or without
modification, are permitted provided that the following conditions
are met:

1. Redistributions of source code must retain the above copyright
   notice, this list of conditions and the following disclaimer.
2. Redistributions in binary form must reproduce the above copyright
   notice, this list of conditions and the following disclaimer in the
   documentation and/or other materials provided with the distribution.
3. All modifications to the source code must be clearly marked as
   such.  Binary redistributions based on modified source code
   must be clearly marked as modified versions in the documentation
   and/or other materials provided with the distribution.
(clause 4 removed with permission from Geoff Kuenning)
5. The name of Geoff Kuenning may not be used to endorse or promote
   products derived from this software without specific prior
   written permission.

THIS SOFTWARE IS PROVIDED BY GEOFF KUENNING AND CONTRIBUTORS ``AS IS'' AND
ANY EXPRESS OR IMPLIED WARRANTIES, INCLUDING, BUT NOT LIMITED TO, THE
IMPLIED WARRANTIES OF MERCHANTABILITY AND FITNESS FOR A PARTICULAR PURPOSE
ARE DISCLAIMED.  IN NO EVENT SHALL GEOFF KUENNING OR CONTRIBUTORS BE LIABLE
FOR ANY DIRECT, INDIRECT, INCIDENTAL, SPECIAL, EXEMPLARY, OR CONSEQUENTIAL
DAMAGES (INCLUDING, BUT NOT LIMITED TO, PROCUREMENT OF SUBSTITUTE GOODS
OR SERVICES; LOSS OF USE, DATA, OR PROFITS; OR BUSINESS INTERRUPTION)
HOWEVER CAUSED AND ON ANY THEORY OF LIABILITY, WHETHER IN CONTRACT, STRICT
LIABILITY, OR TORT (INCLUDING NEGLIGENCE OR OTHERWISE) ARISING IN ANY WAY
OUT OF THE USE OF THIS SOFTWARE, EVEN IF ADVISED OF THE POSSIBILITY OF
SUCH DAMAGE.
```
