# Say truthfully what the hook does before it is installed: implementation plan

**Goal:** Make the README and the hooks' comments say what really happens before a hook is set up, and make the
Husky.Net hook name what to run in a checkout that lacks its `.husky/_` folder.

**Architecture:** The package still ships no hook (HOOK-1 of the 1.0 spec). The Husky.Net example hook gains a
file-exists check before it sources `_/husky.sh`; the README's listings stay identical to the example files, which the
README test already enforces. The README's text under "The hook" and in the Husky.Net section is rewritten, and the
tests gain one hook test and one README test.

**Spec:** docs/specs/2026-12-20-fresh-clone-hook-readme-design.md

**Implements:** HOOK-30, HOOK-31, DOC-30 to DOC-33, TEST-30 to TEST-32, REL-30, REL-31

## Decisions

Each is the session's call.

- **The Husky.Net check comes first,** after the interpreter line and the header comment, and the sourcing line follows
  it. `husky.sh` runs the hook a second time with `sh -e`; the check then passes, since the file is there.
- **HOOK-30's line:** "Husky.Net is not set up in this checkout: run \`npm ci\`, \`dotnet tool restore\` and
  \`dotnet husky install\` in its top folder, then commit again."
- **TEST-31 lives in `test/hooks.test.mjs`,** beside the test of the husky hook with no `node_modules`, with its own
  scratch repository. It needs no .NET SDK, so it runs on Linux and Windows in CI.
- **TEST-30's new name** is "the hook with no node_modules refuses the commit with one line saying to run npm ci".
- **TEST-32's pieces** are four phrases of the new README text and the absence of the false sentence's words "the hook
  refuses every commit with that one line".
- **Two commits.** Task 1 is the `fix` REL-30 asks for, with the subject
  `fix: name what a new Husky.Net worktree needs, so copy the hook again`, since release-please puts only the subject in
  the release notes. Task 2 is `docs: say what happens before the hook is set up`.
- **The README's `HUSKY=0` text for Husky.Net** names both values husky.sh accepts, `0` and `false`.

## Global constraints

- The package ships no hook; each repository copies it from the README (1.0 spec, HOOK-1).
- Each README listing equals its file under `examples/`, and `.husky/commit-msg` equals `examples/husky/commit-msg`
  (`test/readme.test.mjs`, `test/self.test.mjs`).
- No hook ever lets a message through unchecked where it used to refuse it.
- The dated plan `docs/plans/2026-12-18-commit-config-package.md` and the 1.0 spec are not rewritten.
- release-please sets the version, so no task changes `package.json` or the README's pinned `1.2.0`.

## Review focus

- **The Husky.Net hook where `_/husky.sh` is in place,** which must still run commitlint: the existing test in
  `test/husky-net.test.mjs` (HOOK-1, HOOK-3), which needs the .NET SDK and runs in CI on Linux and Windows.
- **The check on Windows,** where Git for Windows runs the hook with its own `sh`: Task 1's test, on the Windows CI
  runner.
- **The README's claims about worktrees, scripts off and `HUSKY=0`,** which no automated test runs: Task 3's live check.

### Task 1: The Husky.Net hook names what to run

**Implements:** HOOK-30, HOOK-31, TEST-31, REL-30

**Test:** `node --test test/hooks.test.mjs`

**Files:** `test/hooks.test.mjs`, `examples/husky-net/commit-msg`, `README.md`

**Interfaces:**
- Consumes: `commit`, `ENV`, `must` and `ROOT` as `test/hooks.test.mjs` has them.
- Produces: the Husky.Net hook that Task 2's README text describes, and its README listing.

- [ ] **Step 1: Write the failing test**

```js edit path=test/hooks.test.mjs
<<<<<<< find
/** A repository with the hook but nothing installed, as a fresh clone is. */
const BARE = mkdtempSync(join(tmpdir(), 'commit-config-bare-'));

after(() => {
  rmSync(FOLDER, { force: true, recursive: true });
  rmSync(BARE, { force: true, recursive: true });
});
=======
/** A repository with the hook but nothing installed, as a fresh clone is. */
const BARE = mkdtempSync(join(tmpdir(), 'commit-config-bare-'));

/** A repository with the Husky.Net hook but no `.husky/_`, as a new worktree of a set-up repository is. */
const NET_BARE = mkdtempSync(join(tmpdir(), 'commit-config-net-bare-'));

after(() => {
  rmSync(FOLDER, { force: true, recursive: true });
  rmSync(BARE, { force: true, recursive: true });
  rmSync(NET_BARE, { force: true, recursive: true });
});
>>>>>>> replace
<<<<<<< find
  chmodSync(join(BARE, 'hooks', 'commit-msg'), 0o755);
  must('git', ['config', 'core.hooksPath', 'hooks'], BARE);
});
=======
  chmodSync(join(BARE, 'hooks', 'commit-msg'), 0o755);
  must('git', ['config', 'core.hooksPath', 'hooks'], BARE);

  must('git', ['init', '--quiet', '--initial-branch', 'main'], NET_BARE);
  mkdirSync(join(NET_BARE, '.husky'));
  copyFileSync(join(ROOT, 'examples', 'husky-net', 'commit-msg'), join(NET_BARE, '.husky', 'commit-msg'));
  chmodSync(join(NET_BARE, '.husky', 'commit-msg'), 0o755);
  must('git', ['config', 'core.hooksPath', '.husky'], NET_BARE);
});
>>>>>>> replace
<<<<<<< find
test('the hook with nothing installed refuses the commit with one line saying to run npm ci (HOOK-2)', () => {
=======
test("Husky.Net's hook with no `.husky/_` refuses the commit with one line naming the setup (HOOK-30, TEST-31)", () => {
  const { output, status } = commit(NET_BARE, 'fix: add the missing check');

  assert.notEqual(status, 0, output);
  assert.ok(output.includes('`dotnet husky install`'), output);
  assert.ok(!output.includes('No such file or directory'), output);
});

test('the hook with nothing installed refuses the commit with one line saying to run npm ci (HOOK-2)', () => {
>>>>>>> replace
```

- [ ] **Step 2: Run it and see it fail**

Run: `node --test test/hooks.test.mjs`
Expected: the new Husky.Net test fails: the output is the shell's `.husky/_/husky.sh: No such file or directory`, with
no `dotnet husky install` in it. The other tests pass.

- [ ] **Step 3: Write the check, the comment and the README listing**

```sh path=examples/husky-net/commit-msg
#!/bin/sh
# commit-msg, run by Husky.Net: @dabay6/commit-config checks the message being written. git runs it only where
# Husky.Net is set up (see "The hook" in the package's README); where it runs but the tools are missing, it refuses the
# commit with one line, never letting it through unchecked.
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

```md edit path=README.md
<<<<<<< find
#!/bin/sh
. "$(dirname "$0")/_/husky.sh"

# commit-msg, run by Husky.Net: @dabay6/commit-config checks the message being written. Where the tools are not
# installed it refuses the commit, never letting it through unchecked.
if ! command -v node >/dev/null 2>&1; then
=======
#!/bin/sh
# commit-msg, run by Husky.Net: @dabay6/commit-config checks the message being written. git runs it only where
# Husky.Net is set up (see "The hook" in the package's README); where it runs but the tools are missing, it refuses the
# commit with one line, never letting it through unchecked.
if [ ! -f "$(dirname "$0")/_/husky.sh" ]; then
  echo "Husky.Net is not set up in this checkout: run \`npm ci\`, \`dotnet tool restore\` and \`dotnet husky install\` in its top folder, then commit again." >&2
  exit 1
fi

. "$(dirname "$0")/_/husky.sh"

if ! command -v node >/dev/null 2>&1; then
>>>>>>> replace
```

- [ ] **Step 4: Run the tests and see them pass**

Run: `node --test test/hooks.test.mjs test/readme.test.mjs`
Expected: every test passes, the new Husky.Net one included; the README listing equals the example file.

- [ ] **Step 5: Commit**

```sh
git add test/hooks.test.mjs examples/husky-net/commit-msg README.md
git commit -m "fix: name what a new Husky.Net worktree needs, so copy the hook again"
```

Expected: the commit hook accepts the message and the commit is made.

### Task 2: The README says what happens before the hook is set up

**Implements:** HOOK-31, DOC-30 to DOC-33, TEST-30, TEST-32

**Test:** `node --test test/readme.test.mjs`

**Files:** `test/readme.test.mjs`, `test/hooks.test.mjs`, `README.md`, `examples/husky/commit-msg`, `.husky/commit-msg`

**Interfaces:**
- Consumes: Task 1's Husky.Net hook and its README listing; `README` and `read` as `test/readme.test.mjs` has them.
- Produces: the README text the live check (Task 3) checks against what git does.

- [ ] **Step 1: Write the failing tests**

```js edit path=test/readme.test.mjs
<<<<<<< find
test("the packed package's README carries the notices of the British list's data (DOC-13, TEST-13)", () => {
=======
test('the README says what happens before the hook is set up (DOC-30 to DOC-33, TEST-32)', () => {
  for (const piece of [
    'run `npm ci` yourself in every clone and every worktree',
    'accepts any message with no warning',
    'in each clone and each worktree',
    'copies it again',
  ]) {
    assert.ok(README.includes(piece), piece);
  }

  assert.ok(!README.includes('the hook refuses every commit with that one line'));
});

test("the packed package's README carries the notices of the British list's data (DOC-13, TEST-13)", () => {
>>>>>>> replace
```

```js edit path=test/hooks.test.mjs
<<<<<<< find
/** A repository with the hook but nothing installed, as a fresh clone is. */
=======
/** A repository whose hook is set up but whose `node_modules` is missing, as after it is deleted. */
>>>>>>> replace
<<<<<<< find
test('the hook with nothing installed refuses the commit with one line saying to run npm ci (HOOK-2)', () => {
=======
test('the hook with no node_modules refuses the commit with one line saying to run npm ci (HOOK-2, TEST-30)', () => {
>>>>>>> replace
```

- [ ] **Step 2: Run it and see it fail**

Run: `node --test test/readme.test.mjs`
Expected: the new README test fails on its first piece, `run \`npm ci\` yourself in every clone and every worktree`.

- [ ] **Step 3: Write the README text and the husky comment**

```sh path=examples/husky/commit-msg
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

```sh path=.husky/commit-msg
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

````md edit path=README.md
<<<<<<< find
# commit-msg, run by husky: @dabay6/commit-config checks the message being written. Where the tools are not
# installed it refuses the commit, never letting it through unchecked, and never runs npx, which could fetch a
# package.
=======
# commit-msg, run by husky: @dabay6/commit-config checks the message being written. git runs it only where husky is
# set up (see "The hook" in the package's README); where it runs but the tools are missing, it refuses the commit with
# one line, never letting it through unchecked. It never runs npx, which could fetch a package.
>>>>>>> replace
<<<<<<< find
In a fresh clone, until `npm ci` has run, the hook refuses every commit with that one line.
=======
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
>>>>>>> replace
<<<<<<< find
**Last,** on each machine, in each clone, install both:

```sh
npm ci
dotnet tool restore
dotnet husky install
```
=======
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
>>>>>>> replace
````

- [ ] **Step 4: Run the tests and see them pass**

Run: `node --test`
Expected: every test passes; the README listings equal the example files, and `.husky/commit-msg` equals
`examples/husky/commit-msg`.

- [ ] **Step 5: Commit**

```sh
git add test/readme.test.mjs test/hooks.test.mjs README.md examples/husky/commit-msg .husky/commit-msg
git commit -m "docs: say what happens before the hook is set up"
```

Expected: the commit hook accepts the message and the commit is made.

### Task 3: Live check

**Implements:** REL-31

**Check:** In a scratch folder with its own home folder, make two consumer repositories as the README says, one with
husky and this branch's `examples/husky/commit-msg`, one with Husky.Net 0.9.1 (`dotnet new tool-manifest`,
`dotnet tool install husky --version 0.9.1`, `dotnet husky install`) and this branch's `examples/husky-net/` files;
install each and commit its files. Then, for each:

- Clone it, and make a new worktree of the repository itself. Before any install, the husky clone and worktree each
  accept `git commit --allow-empty -m "Bad Message"`; after `npm ci` in each, `Bad Message` is refused and
  `fix: add the missing check` commits.
- The Husky.Net clone accepts `Bad Message` before its install. The Husky.Net worktree refuses with "Husky.Net is not
  set up in this checkout: run `npm ci`, `dotnet tool restore` and `dotnet husky install` in its top folder, then commit
  again."; after `dotnet tool restore` and `dotnet husky install` there, it gives the "commitlint is not installed"
  line; after `npm ci`, `Bad Message` is refused and the good message commits. The clone, after all three commands,
  does the same.
- In a second fresh clone of each, a worktree made before any install accepts `Bad Message`. After the install runs in
  that worktree only, the clone's first checkout accepts `Bad Message` for husky and refuses with the Husky.Net line
  above for Husky.Net.
- In an installed checkout of each, `HUSKY=0 git commit --allow-empty -m "Bad Message"` commits.
