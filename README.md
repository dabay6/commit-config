# @dabay6/commit-config

<!-- cspell:ignore colour mould moulds Geoff Kuenning Titze wordlist -->

Shared commit message rules and American spelling for dabay6 repositories, as one npm package: a
[commitlint](https://commitlint.js.org/) config, [cspell](https://cspell.org/) settings with a British-to-American
list, and a command that checks every commit of a pull request in CI.

Every dabay6 repository used to carry its own copy of these settings, and the copies drifted: different types,
different limits, a British list of 55 words in one repository and none in another. Each repository now installs
this package and copies nothing.

## What it checks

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
- **The spelling** of every part is checked in American English. A word on the package's British
  list is refused, and the refusal names the American spelling: `colour (use color)`. The list holds most spellings
  with an "s" where Americans write a "z", and the common ones of other kinds. It does not hold every British spelling:
  any other word cspell does not know is refused by name, with the spelling to use only when cspell prefers one.
  Text in backticks, links, file paths and commit hashes are not checked.
- **Not checked at all:** merge commits, `fixup!`, `squash!` and `amend!` commits, git's own `Revert "…"`
  messages, and commits Dependabot makes, known by their `Signed-off-by: dependabot[bot] <support@github.com>`
  line.

A refused message names each rule it broke, such as `[type-enum]` or `[subject-max-length]`, with the limit, and
links to [Fixing a refused message](#fixing-a-refused-message).

## Install

The package needs Node 22.18 or later and commitlint 21, which the repository installs itself:

```sh
npm install --save-dev --save-exact @dabay6/commit-config @commitlint/cli
```

Pin the exact version, as `--save-exact` does, and let Dependabot move it (see
[Versions and releases](#versions-and-releases)). Install with `npm ci` from the committed lockfile, so every
machine checks with the same words.

Then add `commitlint.config.mjs` at the repository's root, with nothing else in it:

```js
export default { extends: ['@dabay6/commit-config'] };
```

## Spelling

The spell check of commit messages always uses the package's settings, with the British list, and adds the
repository's own `cspell.json` on top: its words, dictionaries and ignore patterns. The search for that file
starts in the repository's root and goes no higher.

Write `cspell.json` at the root, importing the package's base settings, with the repository's own word list:

```json
{
  "$schema": "https://raw.githubusercontent.com/streetsidesoftware/cspell/main/cspell.schema.json",
  "version": "0.2",
  "import": ["@dabay6/commit-config/cspell-base.json"],
  "dictionaries": ["project-words"],
  "dictionaryDefinitions": [
    {
      "name": "project-words",
      "path": "./.cspell/project-words.txt",
      "addWords": true
    }
  ],
  "ignorePaths": ["**/node_modules/**", "package-lock.json", ".cspell/**"]
}
```

`.cspell/project-words.txt` holds one word a line. A word added there passes both in commit messages and in the
repository's own spell check of its files, if it runs one (`cspell --no-progress .`).

A word on the British list is not allowed that way: cspell refuses it even when the word list already held it, so an
update that lists more words can refuse one the repository had allowed. Write the American spelling the refusal names.
When the word is right for the repository as it is, such as a tool's name or a stored value that cannot change, add it
to `ignoreWords` in `cspell.json`, beside the settings above:

```json
"ignoreWords": ["mould"]
```

That allows it in messages and in files, in any case, and in that exact form only:
a plural or a possessive needs an entry of its own.

The package exports two settings files:

- `@dabay6/commit-config/cspell-base.json`: English, the British list, and some words cspell does not know:
  `commitlint`, and American spellings such as `grayscale`. This is the one a repository's `cspell.json` imports.
- `@dabay6/commit-config/cspell-commit.json`: the base, plus the patterns that skip text in backticks, links, paths
  and hashes. Commit messages use it; a repository's files never should, since in files those patterns would hide
  real misspellings.

A repository that runs `cspell` on its files should keep it on the same major version as the package's
`cspell-lib`, 10 today, or a word can pass in files and fail in messages.

## The hook

A git `commit-msg` hook refuses a bad message before the commit exists. In a JavaScript repository it runs
through [husky](https://typicode.github.io/husky/): add `husky` to the development dependencies,
`"prepare": "husky"` to the scripts, and this as `.husky/commit-msg`:

```sh
# commit-msg, run by husky: @dabay6/commit-config checks the message being written. git runs it only where husky is
# set up (see "The hook" in the package's README); where it runs but the tools are missing, it refuses the commit with
# one line, never letting it through unchecked. It never runs npx, which could fetch a package.
if ! command -v node >/dev/null 2>&1; then
  echo "Node is needed to check this commit's message: install Node, then commit again." >&2
  exit 1
fi

if [ ! -f node_modules/@commitlint/cli/cli.js ]; then
  echo "commitlint is not installed in this repository: run \`npm ci\` in its root, then commit again." >&2
  exit 1
fi

node node_modules/@commitlint/cli/cli.js --edit "$1"
```

git runs the hook only where husky has set it up, and husky does that in its `prepare` script, which `npm ci` runs. So
run `npm ci` yourself in every clone and every worktree, before the first commit there. Until then git has no hook to
run, and accepts any message with no warning:

- **In a fresh clone,** neither git's `core.hooksPath` setting nor husky's `.husky/_` folder, which git ignores, exists
  yet.
- **In a new worktree,** a second checkout made with `git worktree add`, the setting is there, since every checkout of
  a repository shares it, but the folder is written only where `npm ci` runs.
- **Where scripts are off,** with `npm ci --ignore-scripts`, npm's `ignore-scripts` setting or `HUSKY=0`, husky sets
  nothing up. A commit made with `HUSKY=0` also skips the hook where it is set up.

Nothing on the machine checks such a commit. [The CI check](#the-ci-check) catches it in a pull request, where the
repository has added that job; a commit pushed straight to a branch is not checked.

Where the hook is set up but Node is not on the path, or `node_modules` holds no commitlint (as after it is deleted),
the hook refuses the commit with one line saying what to install.

### .NET repositories, with Husky.Net

A .NET repository runs the same check through [Husky.Net](https://alirezanet.github.io/Husky.Net/), with Node
beside the .NET SDK.

**First,** at the repository's root, add a `package.json` holding only the check, add `commitlint.config.mjs` and
`cspell.json` as above, and add `node_modules/` to `.gitignore`:

```json
{
  "private": true,
  "devDependencies": {
    "@commitlint/cli": "21.3.0",
    "@dabay6/commit-config": "1.2.0"
  }
}
```

**Then** replace the commit-message tasks in `.husky/task-runner.json` (the C# scripts under `.husky/csx/`) with one
task that runs commitlint with `node`. Husky.Net passes it the message file as `${args}`:

```json
{
  "$schema": "https://alirezanet.github.io/Husky.Net/schema.json",
  "tasks": [
    {
      "name": "commit-message",
      "command": "node",
      "args": ["node_modules/@commitlint/cli/cli.js", "--edit", "${args}"]
    }
  ]
}
```

**Then** make `.husky/commit-msg` check that the tools are installed, and run that task:

```sh
#!/bin/sh
# commit-msg, run by Husky.Net: @dabay6/commit-config checks the message being written. git runs it in every checkout
# once Husky.Net is set up in any of them (see "The hook" in the package's README); where `.husky/_` or the tools are
# missing, it refuses the commit with one line, never letting it through unchecked.
if [ ! -f "$(dirname "$0")/_/husky.sh" ]; then
  echo "Husky.Net is not set up in this checkout: run \`npm ci\`, \`dotnet tool restore\` and \`dotnet husky install\` in its top folder, then commit again." >&2
  exit 1
fi

. "$(dirname "$0")/_/husky.sh"

if ! command -v node >/dev/null 2>&1; then
  echo "Node is needed to check this commit's message: install Node, then commit again." >&2
  exit 1
fi

if [ ! -f node_modules/@commitlint/cli/cli.js ]; then
  echo "commitlint is not installed in this repository: run \`npm ci\` in its root, then commit again." >&2
  exit 1
fi

dotnet husky run --name commit-message --args "$1"
```

**Last,** on each machine, in each clone and each worktree, install both before the first commit there:

```sh
npm ci
dotnet tool restore
dotnet husky install
```

Until then, a fresh clone accepts any message unchecked, as with husky. A checkout without `.husky/_` in a repository
where Husky.Net is set up in another checkout, most often a new worktree, refuses every commit with one line naming
these three commands. Where Husky.Net is set up in no checkout, a new worktree accepts any message, as a fresh clone
does. A commit made with `HUSKY=0` or `HUSKY=false` skips the hook where it is set up.

A repository that copied `.husky/commit-msg` from an earlier version of this README copies it again: in a new
worktree the earlier hook refuses with the shell's "No such file or directory", without saying what to run. The hooks
are not in the package, so updating the package does not bring the new one.

The task runs `node` with commitlint's own script, not `node_modules/.bin/commitlint`, which on Windows is a
`.cmd` file that needs a shell.

## How long a check takes

Each commit waits for the check: about 1.8 seconds a commit through husky, the median of twenty commits on a Linux
machine that was busy with other work.

## The CI check

The hook does not run where it is not installed, after `git commit --no-verify`, or for a commit made on GitHub's
website, so CI checks every commit of a pull request too. The package's `dabay6-commit-check` command reads the
pull request from GitHub Actions' event and checks each commit its head has that the base branch does not, with
the repository's own `commitlint.config.mjs`. Add this job to the workflow's `jobs:`:

```yaml
commits:
  name: Commit messages
  if: github.event_name == 'pull_request'
  runs-on: ubuntu-24.04
  steps:
    - uses: actions/checkout@v7
      with:
        fetch-depth: 0
        persist-credentials: false
    - uses: actions/setup-node@v7
      with:
        node-version: 22
    - run: npm ci --ignore-scripts
    - run: npx --no-install dabay6-commit-check
```

It needs the whole history (`fetch-depth: 0`): without the base branch, or with no history in common, it fails
with one line saying so. On any event but `pull_request` it prints one line and passes, so it can sit in a job
that also runs on a push; it is not a check for GitHub's merge queue (`merge_group`). Outside GitHub Actions, give
the range yourself: `npx --no-install dabay6-commit-check --from origin/main --to HEAD`.

## Fixing a refused message

Rewrite the message so it follows the rule the refusal names:

- **The last commit,** or a commit the hook refused: `git commit --amend`, or commit again with a new message.
- **An older commit** of a pull request: `git rebase -i origin/main`, mark the commit `reword`, and write its new
  message, then push with `git push --force-with-lease`.

When the spell check refuses a word that is right for the repository, such as a tool's or a library's name, add
it on a line of its own to the word list the repository's `cspell.json` names (`.cspell/project-words.txt` in the
setup above), and commit that with the change.

When the refusal names an American spelling to use, use it. The word list does not allow a word on the British list;
for one that is right for the repository as it is, use `ignoreWords` (see [Spelling](#spelling)).

## Moving onto the package

A repository moving off its own copy of the rules gets these changes.

From the .NET setup (the C# scripts under `.husky/csx/`):

- the subject's limit is 72 characters, not 80;
- a scope must be in kebab-case;
- a subject in PascalCase or upper case is refused;
- every part of the message is spell-checked, with the British list, where nothing was before.

From the older JavaScript setup (`commitlint.config.mjs` with its own rules):

- the types `wip` and `deps` are allowed;
- a subject needs at least 4 characters;
- every body line must be 4 to 80 characters, or empty;
- the full British list applies, which some copies held only in part and some not at all.

Delete the old config, the old rule files and `commitlint-plugin-cspell` from the dependencies once the package's
check runs.

## Versions and releases

Releases follow what they can refuse:

- **Major:** anything that can refuse a message that passed before: a new rule, a tighter limit, a narrower range
  in the CI check, a fix that tightens one of the package's rules, a major update of `cspell-lib`, or an update of
  `@commitlint/config-conventional` or `@commitlint/rules` that tightens a rule the config turns on.
- **Minor:** a new British spelling on the list, and a minor or patch update of `cspell-lib`. **A minor release
  can refuse text that passed before,** in messages and in files: a new British spelling, or a change in cspell's
  dictionaries or its fixes. The fix is the spelling the refusal asks for, or, for a word that belongs to the
  repository, its word list, or `ignoreWords` when the word is on the British list (see [Spelling](#spelling)).
- **Patch:** fixes that refuse nothing new, and updates that change no result.

Pin the exact version and let Dependabot move it in a pull request. That pull request's CI shows new findings in
the repository's spell check of its files, if it runs one; its commit check sees only Dependabot's own commit,
which is not checked, so a new refusal in messages first shows on the next commit after the update lands. If a
release refuses what it should not, pin the version before it and open an issue.

Even with the version pinned, cspell's dictionaries come in by version range: the lockfile holds them still, so
install with `npm ci`.

## Windows and IDE Git clients

The hooks and the CI check run on Linux, macOS and Windows; this repository's CI tests both hooks on Linux and
Windows. A Git client inside an IDE (Rider, Visual Studio, VS Code) runs the same hook, but only finds `node` if
it is on the path the IDE was started with: when a commit from the IDE says Node is needed and the terminal
commits fine, start the IDE from a terminal, or add Node to the system path.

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
