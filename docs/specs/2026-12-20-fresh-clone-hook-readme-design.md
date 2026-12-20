# Say truthfully what the hook does before it is installed

**Status:** draft.

**Work item:** `2026-12-20-fresh-clone-hook-readme`, the owner's record of this work in yakshaver, the owner's work
tracker. It holds the brainstorm, this spec's approval and the validation. No issue.

**Amends:** [`docs/specs/2026-12-18-shared-commit-config-design.md`](2026-12-18-shared-commit-config-design.md)
(**the 1.0 spec**):

- its HOOK-2, which HOOK-30 here extends with a third refusal, for a Husky.Net hook whose `_/husky.sh` is missing. HOOK-2
  gives "a fresh .NET clone otherwise gives an unexplained crash" as its reason; in fact a fresh clone runs no hook at
  all, and the crash comes in a new worktree (see Intent).
- its risk "A missing install refuses every commit with a crash", which was true only where the hook is installed.

Its anti-goal "A hook that lets a commit through unchecked because the tools are missing" stands, with its note that
before the hook is installed nothing runs locally and the CI check is the backstop. This spec's README wording is built
on that note. The dated plan `docs/plans/2026-12-18-commit-config-package.md` keeps its copies of the old text and is not
rewritten.

"The session" is the AI coding session that wrote this spec with the owner. "Session's call" marks a choice it made, not
the owner.

## Intent

Under "The hook", the README says: "In a fresh clone, until `npm ci` has run, the hook refuses every commit with that one
line." It does not. Seen while moving another of the owner's repositories onto the package (1.2.0, husky 9.1.7): in a
fresh clone and in a new worktree, before `npm ci`, `git commit --allow-empty -m "Bad Message"` succeeded with no
warning; after `npm ci` it was refused. Someone who trusts the README commits unchecked messages and does not know it.

Why: husky's hook only runs once husky has set it up. Its `prepare` script, which `npm ci` runs, sets git's
`core.hooksPath` setting to `.husky/_` and writes that folder, which git ignores. A fresh clone has neither the setting
nor the folder, so git has no hook to run. A new worktree (a second checkout made with `git worktree add`) shares the
clone's settings, so it has the setting, but not the folder, so again git has no hook to run. The hook's own "commitlint
is not installed" line appears only where husky has been set up and `node_modules` has since gone missing.

Husky.Net was probed by the session in a scratch folder with Husky.Net 0.9.1 and the README's hook:

- **A fresh clone,** before `dotnet husky install`: no `core.hooksPath`, so git accepts any message, as with husky.
- **A new worktree:** `core.hooksPath` is `.husky`, a tracked folder, so the hook does run, but its first line sources
  the generated, git-ignored `.husky/_/husky.sh`, which the worktree lacks. Every commit is refused with
  `.husky/commit-msg: line 2: .husky/_/husky.sh: No such file or directory`, which does not say what to run.
- **After `dotnet tool restore` and `dotnet husky install` in that worktree,** the hook runs and gives the "commitlint is
  not installed" line until `npm ci` has run there.

The hook's header comment, in the README's two listings and in the three hook files, says "Where the tools are not
installed it refuses the commit, never letting it through unchecked". That is true only where the hook is installed.

## Goals, non-goals and anti-goals

**Goals:**

- The README says what happens before the hook is installed, in a fresh clone and in a new worktree, for husky and for
  Husky.Net, and what to run in each before the first commit there.
- The hook's comment says what is true.
- In a new Husky.Net worktree, the refusal says what to run (owner).

**Non-goals:**

- Making a fresh clone refuse a bad message. git cannot run a hook that is not installed; nothing in the hook can change
  that (session's call, from the brainstorm).
- A command that reports whether the hook is installed. The README names what to run, and the CI check is the backstop.
- Rewriting the 1.0 spec or its dated plan.

**Anti-goals,** failures even if it technically works:

- The README still promising a check that does not run, here or in a new place, such as "only the CI check catches it"
  when that job is optional and checks only pull requests.
- A Husky.Net hook that lets a message through unchecked where it used to refuse it.

## Requirements

### The hooks

- **HOOK-30** The Husky.Net hook (`examples/husky-net/commit-msg` and its README listing) first checks that `_/husky.sh`
  exists beside it, before sourcing it. Where it does not, the hook refuses the commit and prints one line saying that
  Husky.Net is not set up in this clone or worktree, and to run `dotnet tool restore` and `dotnet husky install` in its
  root, then commit again (owner). The check uses the same `"$(dirname "$0")"` path the sourcing line uses.
- **HOOK-31** The header comment of each hook says what is true: the hook runs only where it is installed, and where it
  runs but the tools are missing it refuses the commit with one line, never letting it through unchecked (owner: fix the
  comment too). The husky comment keeps "never runs npx, which could fetch a package". This covers the README's two
  listings, `.husky/commit-msg`, `examples/husky/commit-msg` and `examples/husky-net/commit-msg`; `.husky/commit-msg`
  stays identical to `examples/husky/commit-msg`.

### The README

- **DOC-30** Under "The hook", the false sentence about a fresh clone is replaced. The new text says:
  - the hook is installed by husky's `prepare` script, which `npm ci` runs, so `npm ci` runs in every clone and every
    worktree before the first commit there;
  - until then git has no hook to run and accepts any message with no warning: in a fresh clone because neither the
    `core.hooksPath` setting nor husky's git-ignored `.husky/_` folder exists, and in a new worktree because it shares
    the setting but not the folder;
  - the same holds where scripts are off: `npm ci --ignore-scripts`, npm's `ignore-scripts` setting, or `HUSKY=0`;
  - nothing on the machine checks such a commit; [the CI check](#the-ci-check) catches it in a pull request where the
    repository has added that job, and a commit pushed straight to a branch is not checked.
- **DOC-31** The README keeps saying when the hook's own lines appear: where the hook is installed but Node is not on
  the path, or `node_modules` holds no commitlint (as after it is deleted), the hook refuses with one line.
- **DOC-32** In the Husky.Net section, the install step says to run `npm ci`, `dotnet tool restore` and
  `dotnet husky install` on each machine, in each clone and each worktree, before the first commit there. It says that
  before then a fresh clone accepts any message unchecked, as with husky, and a new worktree refuses every commit with
  HOOK-30's line.

### Tests

- **TEST-30** In `test/hooks.test.mjs`, the comment on the bare repository ("as a fresh clone is") and the name of the
  test that uses it ("the hook with nothing installed") say what it is: a repository where the hook is installed and
  `node_modules` is missing. What the test does is unchanged.
- **TEST-31** A test runs the Husky.Net hook from `examples/husky-net/commit-msg` in a scratch repository whose hooks
  folder holds it with no `_/husky.sh`, and checks that a commit is refused, that the output names
  `dotnet husky install`, and that it does not say "No such file or directory". It needs no .NET SDK, so it runs on
  every CI runner, Linux and Windows.
- **TEST-32** The README test checks that the README holds the substance of DOC-30 to DOC-32: at least that it names
  every worktree, that git accepts any message before the hook is installed, and the Husky.Net install step for each
  worktree.

### The release

- **REL-30** The commit that changes the Husky.Net hook is a `fix`: the hook refuses nothing it did not refuse before,
  it only says why (session's call). release-please then makes a patch release, which puts the corrected README on npm.
  The README's pinned version in the .NET example's `package.json` stays as it is (session's call: the hooks are not in
  the package, so a consumer gains nothing by moving).
- **REL-31** The live check, the steps a person follows to see the change working, runs in a scratch folder with its
  own home folder:
  - **husky:** in a consumer repository with husky and the README's hook, a fresh clone and a new worktree each accept
    `Bad Message` before `npm ci`, as the README now says; after `npm ci` in each, `Bad Message` is refused and a good
    message commits.
  - **Husky.Net:** in a consumer with Husky.Net 0.9.1 and the README's hook, a fresh clone accepts `Bad Message` before
    the install, as the README now says; a new worktree refuses with HOOK-30's line; after `dotnet tool restore` and
    `dotnet husky install` there, it gives the "commitlint is not installed" line; after `npm ci`, `Bad Message` is
    refused and a good message commits.

## Alternatives considered

- **Only the README.** Rejected by the owner: the hook's comment makes the same false claim, and the Husky.Net worktree
  refusal does not say what to run.
- **Making a fresh clone refuse.** Not possible: git runs no hook that is not installed. A `post-checkout` hook or a git
  template has the same problem, since neither is in place in a fresh clone either.
- **Documenting the Husky.Net worktree error without changing the hook.** Rejected by the owner: a small check at the top
  of the hook says what to run, where the shell's error does not.
- **"Only the CI check catches it",** the wording first proposed. Rejected (session's call, from the idea review): the
  CI job is optional, runs only on pull requests, and does not see a commit pushed straight to a branch.
- **A command that reports whether the hook is installed.** Rejected (session's call): more to build and remember than
  the one line of the README it would replace.

## Risks

- **The new Husky.Net check refuses where the hook used to work.** It refuses only where `_/husky.sh` is missing, which
  is where the sourcing line already failed. TEST-31 covers the refusal, and the existing Husky.Net test
  (`test/husky-net.test.mjs`), where `_/husky.sh` is in place, still has to pass.
- **The check behaves differently on Windows.** Git for Windows runs hooks with its own `sh`, where `dirname "$0"` and
  `[ -f … ]` work as on Linux. TEST-31 runs on the Windows CI runner.
- **The README's listing and the example files drift apart.** The README test already checks that each listing equals
  its file, and the self test that `.husky/commit-msg` equals `examples/husky/commit-msg`.
- **The README's words are wrong again for another husky or Husky.Net version.** The live check runs the versions this
  repository tests (husky from its development dependencies, Husky.Net 0.9.1); the README does not promise more.

## Left to the builder

- The README's exact wording, and the hooks' comments, within DOC-30 to DOC-32 and HOOK-31.
- HOOK-30's exact line, so long as it names both commands and its root.
- Where TEST-31 lives (beside the husky tests in `test/hooks.test.mjs`, or in `test/husky-net.test.mjs` outside the
  test that needs the SDK), and the exact pieces TEST-32 checks.
- How the commits are split, so long as the hook change is a `fix` (REL-30).
