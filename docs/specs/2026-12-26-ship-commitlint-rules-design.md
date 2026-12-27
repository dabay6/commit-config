# Ship the commitlint rules the config turns on

**Status:** draft.

**Work item:** `2026-12-25-require-commitlint-21-3`, the owner's record of this work in the owner's work
tracker. It holds the brainstorm, this spec's approval and the validation. Its title names the fix first planned,
requiring commitlint 21.3.0, which this spec replaces (see Alternatives considered). No issue.

**Amends:** [`docs/specs/2026-12-18-shared-commit-config-design.md`](2026-12-18-shared-commit-config-design.md)
(**the 1.0 spec**): its REL-2a, the policy for updating a pinned dependency, which REL-40 here extends to
`@commitlint/rules`. The rest of it stands: PKG-4 already says that what the package's code imports is a dependency
pinned to an exact version, and RULE-3 that the package's rules sit in one plugin object.

"The session" is the AI coding session that wrote this spec with the owner. "Session's call" marks a choice it made;
"(owner)" marks one the owner made.

## Intent

A repository that installs `@dabay6/commit-config` 1.2.2 while its lockfile holds commitlint 21.2.x cannot commit at
all. Every message, good or bad, ends in a crash:

```text
RangeError: Found rules without implementation: header-breaking-change.
```

It was found while moving eslint-config onto the package. Three more of the owner's repositories are about to move
(the owner's work tracker, its companion repository and biome-config), so it is fixed first.

Why it happens. In commitlint, a rule's setting and its code live in different packages:

- `@commitlint/config-conventional` turns rules on, by name. This package pins it, at 21.3.0, and extends it.
- `@commitlint/rules` holds the code of commitlint's built-in rules. It comes with the commitlint that each repository
  installs (`@commitlint/cli` brings `@commitlint/lint`, which brings `@commitlint/rules`), at whatever version the
  repository's lockfile holds.

config-conventional 21.3.0 turns on `header-breaking-change`, a rule new in 21.3.0. The package allows any
`@commitlint/cli` from 21.2.0 up to 22 (its peer range, `>=21.2.0 <22`), and `@commitlint/rules` 21.2.x has no code for
that rule, so commitlint stops before it checks anything. The next config-conventional that turns on a new rule would
break repositories the same way.

What the session measured, with the published 1.2.2:

- With cli, lint and rules all at 21.2.0, or all at 21.2.4, a good and a bad message both end in the `RangeError`.
- A fresh install of cli 21.2.0 alone works, because npm brings in lint and rules 21.3.0 with it. The package's
  tests install the newest commitlint, so they never saw the crash; a test that only installed the oldest cli would
  not have seen it either.
- With `@commitlint/rules` 21.3.0 placed by hand inside the installed package and added to its plugin object, the same
  21.2.0 and 21.2.4 installs pass good messages and refuse a bad one with `[type-enum]`. This was not yet tried as a
  real dependency; TEST-41 does.
- An otherwise empty package that depends on `@commitlint/rules` 21.3.0, installed beside cli 21.2.0: where only the
  lockfile kept the repository's `@commitlint/rules` at 21.2.0, npm moved it to 21.3.0; where the repository's
  `package.json` pinned it at 21.2.0, npm left it there and put 21.3.0 inside the depending package.

A commitlint plugin is an object of rules that a config carries. commitlint adds a plugin's rules to its built-in ones
before it looks for missing code, and a plugin's rule wins over a built-in one of the same name. That is what makes the
fix possible.

## Goals, non-goals and anti-goals

**Goals:**

- Every commitlint the peer range allows checks messages, whatever versions of commitlint's own packages the
  repository's lockfile holds.
- A repository does nothing but update the package: no install is refused and no other version has to move.
- An update that turns on a rule whose code the package lacks fails this repository's tests, before a release.

**Non-goals:**

- Changing which messages pass. The rules, their limits, the British list, the hooks and the CI check stay as they are.
- Changing the peer range, or the README's Install section and its command.
- Moving the owner's work tracker, its companion repository or biome-config onto the package. Each has its own work item.
- Moving the `1.2.0` in the README's .NET example (session's call): it sits beside `@commitlint/cli` 21.3.0,
  which works.

**Anti-goals,** failures even if it technically works:

- A repository that must install, pin or override a commitlint package itself to get a working check.
- A test that passes only because npm brought in newer commitlint packages than the ones it means to test.

## Requirements

### The package

- **PKG-40** `@commitlint/rules` is a dependency of the package, pinned to an exact version, 21.3.0, the version
  config-conventional is pinned to (owner). The two numbers need not stay equal, since commitlint does not release every
  package at every version; what must hold is TEST-40.
- **PKG-41** The config's one plugin object in `index.mjs` holds every rule `@commitlint/rules` exports, beside the
  spell-check rules (`spell.mjs`) and the package's own `body-line-length` rule (`plugin.mjs`) (owner). The package's own
  rules win if a name is ever in both (session's call). The dependency alone is not enough, as
  the session measured. Where only the lockfile keeps `@commitlint/rules` at 21.2.0, npm moves it up to 21.3.0 to satisfy
  the package, which would end the crash by itself. Where the repository's own `package.json` pins `@commitlint/rules`
  at 21.2.0, npm leaves it and installs a second copy inside this package, which commitlint sees only through the
  plugin object.

### Tests

- **TEST-40** A test checks that every rule named in config-conventional's settings or in the package's own has code in
  the package's plugin object, and names each rule that has none. Rules that are turned off count too, since commitlint
  also stops on those. It reads the two pinned versions installed in this repository, so when a Dependabot pull request
  moves them to a pair that does not match, that pull request's CI fails.
- **TEST-41** A test runs the packed package in **the old repository**: a scratch repository set up as the other tests set
  one up (`makeConsumer` in `test/helpers.mjs`), except that its commitlint is the one that stood at the lowest version
  the peer range allows (**the lowest version**, 21.2.0 today). It is made in two steps, which the session ran:
  1. `npm install --save-exact --before=2026-07-01 @commitlint/cli@21.2.0 @commitlint/rules@21.2.0`. `--before` makes npm
     take only versions published by that date, which is after 21.2.0 and before 21.2.1 (2026-07-08), so every other
     commitlint package is of that time too. Naming `@commitlint/rules` keeps npm from moving it (PKG-41); without that
     the test would pass even if the plugin object did not hold the rules.
  2. A plain `npm install` of the packed package, and of nothing else: the messages below need no `cspell` in the
     repository, since the package brings its own `cspell-lib`.
- **TEST-41a** In the old repository, after both steps, the test checks that:
  - `@commitlint/cli` is at the lowest version, read from this package's `package.json`, and none of `@commitlint/lint`,
    `load`, `parse`, `resolve-extends` and `rules`, the packages that load the config, read the message and hold the
    rules, is newer than that, read from the repository's top-level `node_modules/@commitlint/`, not from
    the copy inside this package. npm may move the others, as it does `types`;
  - a good message passes, and so does one with a `!`, such as `feat!: drop the old reader`, since
    `header-breaking-change` is about breaking changes and must not refuse the right way to mark one;
  - a good message with a body and a footer passes with no warning, and the same message without the blank line before its
    body, or before its footer, gives the warning `[body-leading-blank]` or `[footer-leading-blank]`: these shipped rules
    read more of what the old commitlint parsed than the header;
  - a message with an unknown type is refused with `[type-enum]`;
  - a message starting `BREAKING CHANGE:` is refused with `[header-breaking-change]`, which shows the shipped rule runs.
- **TEST-41b** The date and the two versions stand together in the test, with a comment saying that whoever changes the
  peer range's lowest version changes them too, and that `npm view @commitlint/cli time` lists the publish dates. The
  first check of TEST-41a fails until they do. The comment also says that the `[header-breaking-change]` check proves
  that the shipped code runs only while the lowest version lacks that rule: once it has it, the check is to use a newer
  rule, or go if there is none.

### Releases

- **REL-40** An update of `@commitlint/rules` follows the 1.0 spec's REL-2a as config-conventional does (session's
  call): one that tightens a rule the config turns on is major, one that loosens such a rule minor, and any other, such as
  a change to a rule the config never turns on, a patch. The README's
  "Versions and releases" section names it beside `@commitlint/config-conventional`. Dependabot already moves both in
  one pull request, through the `@commitlint/*` group in `.github/dependabot.yml`.
- **REL-41** This change is released as a patch, from a `fix` commit (session's call): it refuses no message that passed
  before. 21.3.0 is the newest commitlint (checked 2026-12-26), so no repository runs newer rules than the package
  ships.

### The live check

- **LIVE-40** The live check, the steps a person follows to see the change working, runs in a scratch folder with its
  own home folder, and needs Node, git and network access to npm. A git name and email are set in the
  repository, since that home has none. It makes the old repository by TEST-41's two steps, with the published 1.2.2 in
  the second, and adds husky and the README's config, cspell settings and hook. Committing
  `fix: add the missing check` there fails with the `RangeError`. Then this branch's packed package is installed in place
  of 1.2.2. `npm ls @commitlint/rules` shows the repository's own copy still at 21.2.0, the same commit succeeds, and
  `nope: add the missing check` is refused with `[type-enum]`.

## Alternatives considered

- **Raising the peer range to `>=21.3.0 <22`,** the fix first planned. Replaced (owner). npm would refuse the install
  wherever an older commitlint is pinned exactly, and its error suggests flags (`--force`, `--legacy-peer-deps`) that
  lead back to the crash. It would also fix only this rule: the range would have to rise again for the next one.
- **Demanding exactly one commitlint version.** Rejected (owner): every commitlint update in every repository would wait
  for a release of this package.
- **Turning `header-breaking-change` off in the package's config.** Not possible: commitlint stops on a rule with no
  code even when it is off.
- **Adding the dependency without the plugin object.** Rejected (session's call): the fix would then depend on where the
  package manager puts the copies. It works only where the repository's own copy gets replaced (PKG-41).
- **Shipping only the code of the rules the config turns on.** In its favor, a repository that turns on another of
  commitlint's rules itself would keep its own commitlint's code for that one. Rejected (session's call): picking the
  rules out takes more code, and serves only repositories that add rules of their own, which the README tells them not
  to do.
- **Leaving `header-breaking-change` out of the settings the package passes on,** or going back to
  config-conventional 21.2.x, which lacks it. Smaller, and no message would get through that is refused today: a header
  starting `BREAKING CHANGE:` has no type, so `[type-empty]` refuses it too, and only the clearer wording would be lost.
  Rejected (session's call) because it settles this one rule by hand and leaves the cause: each later rule
  config-conventional turns on would need the same decision, and could never be used while the peer range allows a
  commitlint without it. Shipping the code settles all of them at once, at the cost of the first risk below.

## Risks

- **The package's copy of the built-in rules replaces the repository's own.** A fix in a newer `@commitlint/rules`
  reaches repositories only with a release of this package. Accepted (owner). Dependabot opens the update here, but its
  commits release nothing by themselves: as the 1.0 spec's REL-2a says, a `fix(deps):` or `feat(deps):` commit after it
  does.
- **A newer commitlint runs the package's older rules,** in a repository that updates `@commitlint/cli` first. No test
  covers that mix ahead of time. Accepted (session's call): the peer range keeps it within major 21, and the same
  Dependabot group updates commitlint here, where the tests then run both at the new version.
- **A shipped rule meets an older commitlint.** The rules run on the message as the repository's commitlint parsed it.
  If a later rule needs something an older one does not provide, it could misjudge messages. TEST-41 runs the
  shipped rules on the lowest commitlint allowed, its parser included; if it fails after an update, that is when the
  peer range has to rise.
- **The shipped rules' own helpers are not pinned.** `@commitlint/rules` takes `@commitlint/ensure`, `message`,
  `to-lines` and `types` by caret range, so a new version of one could change a verdict with no release of this package.
  Accepted (session's call), as the 1.0 spec accepts it for cspell's dictionaries: a repository's lockfile holds them,
  and the README already says to install with `npm ci`.
- **The two pins drift apart.** Dependabot moves them together, and TEST-40 fails if the config names a rule the shipped
  code lacks.
- **TEST-41 stops testing the lowest version,** because npm brings in newer packages. TEST-41a checks the installed
  versions first.
- **Security and data loss:** none new. `@commitlint/rules` is already installed in every repository that uses the
  package, from the same publisher; this adds a second copy only where the versions differ.

## Left to the builder

- Whether `makeConsumer` takes a parameter for the old repository, and which test files the two tests go in.
- The README's wording, within REL-40.
- The comment on the plugin object in `index.mjs`.
